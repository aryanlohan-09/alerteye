/**
 * main.js
 * 
 * Application Entry Point
 * Initializes MediaPipe Face Mesh, sets up webcam,
 * and runs the main detection loop.
 */

// ============================================================
// GLOBAL REFERENCES
// ============================================================

let faceMesh = null;      // MediaPipe FaceMesh instance
let camera = null;        // MediaPipe Camera utility
let isRunning = false;    // Detection state flag
let sessionTimer = null;  // Session time interval
let sessionSeconds = 0;   // Elapsed session seconds
let noFaceFrames = 0;     // Consecutive frames without a face


// ============================================================
// MEDIAPIPE SETUP
// ============================================================

/**
 * Initialize MediaPipe FaceMesh.
 * FaceMesh detects 468 facial landmarks from webcam video.
 * We use these landmarks to calculate EAR, MAR, etc.
 */
function initFaceMesh() {
    faceMesh = new FaceMesh({
        locateFile: (file) => {
            // Load MediaPipe WASM files from CDN
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
        }
    });

    // Configuration options
    faceMesh.setOptions({
        maxNumFaces: 1,              // Only detect one face (the driver)
        refineLandmarks: true,       // More precise iris tracking
        minDetectionConfidence: 0.5, // Minimum confidence to detect a face
        minTrackingConfidence: 0.5,  // Minimum confidence to track
    });

    // Register result callback — fires every frame
    faceMesh.onResults(onFaceMeshResults);

    console.log('[AlertEye] FaceMesh initialized');
}


// ============================================================
// START / STOP
// ============================================================

/**
 * Start detection — request webcam access, begin loop.
 */
async function startDetection() {
    if (isRunning) return;

    try {
        const video = document.getElementById('videoFeed');
        const canvas = document.getElementById('overlayCanvas');

        // Request webcam
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { 
                width: { ideal: 1280 }, 
                height: { ideal: 720 },
                facingMode: 'user'
            }
        });

        video.srcObject = stream;
        video.style.display = 'block';

        // Wait for video to be ready
        await new Promise(resolve => { video.onloadedmetadata = resolve; });
        await video.play();

        // Match canvas size to video
        canvas.width  = video.videoWidth;
        canvas.height = video.videoHeight;

        // Initialize MediaPipe if not done already
        if (!faceMesh) initFaceMesh();

        // Use MediaPipe Camera utility for frame-by-frame processing
        camera = new Camera(video, {
            onFrame: async () => {
                if (isRunning) {
                    await faceMesh.send({ image: video });
                }
            },
            width: video.videoWidth,
            height: video.videoHeight
        });

        camera.start();
        isRunning = true;

        // Update UI state
        document.getElementById('startBtn').disabled = true;
        document.getElementById('stopBtn').disabled = false;
        setSystemOnline();
        showNoFace(false);

        // Start session timer
        sessionSeconds = 0;
        sessionTimer = setInterval(updateSessionTimer, 1000);

        console.log('[AlertEye] Detection started');

    } catch (err) {
        console.error('[AlertEye] Camera error:', err);
        alert('Camera access denied. Please allow webcam permissions and try again.\n\nError: ' + err.message);
    }
}


/**
 * Stop detection — release camera, clear state.
 */
function stopDetection() {
    if (!isRunning) return;

    isRunning = false;

    // Stop MediaPipe camera loop
    if (camera) {
        camera.stop();
        camera = null;
    }

    // Release webcam stream
    const video = document.getElementById('videoFeed');
    if (video.srcObject) {
        video.srcObject.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }
    video.style.display = 'none';

    // Clear canvas
    const canvas = document.getElementById('overlayCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Stop alarm if playing
    stopAlarm();

    // Update UI
    document.getElementById('startBtn').disabled = false;
    document.getElementById('stopBtn').disabled = true;
    setSystemOffline();
    showNoFace(false);
    document.getElementById('alertOverlay').classList.remove('visible');

    // Clear timer
    if (sessionTimer) {
        clearInterval(sessionTimer);
        sessionTimer = null;
    }

    console.log('[AlertEye] Detection stopped');
}


/**
 * Reset session statistics.
 */
function resetStats() {
    resetDetectionState();
    sessionSeconds = 0;
    document.getElementById('blinkCount').textContent = '0';
    document.getElementById('yawnCount').textContent = '0';
    document.getElementById('alertCount').textContent = '0';
    document.getElementById('sessionTime').textContent = '00:00';

    // Reset metric cards
    ['earValue','marValue','perclosValue','tiltValue'].forEach(id => {
        document.getElementById(id).textContent = '--';
    });

    // Reset bars
    ['earBar','marBar','perclosBar','tiltBar'].forEach(id => {
        document.getElementById(id).style.width = '0%';
    });

    console.log('[AlertEye] Stats reset');
}


// ============================================================
// FACE MESH CALLBACK — runs every frame
// ============================================================

/**
 * Called by MediaPipe every frame with face detection results.
 * This is the heart of the application.
 * 
 * @param {Object} results - MediaPipe FaceMesh results
 */
function onFaceMeshResults(results) {
    const canvas = document.getElementById('overlayCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // Clear previous frame
    ctx.clearRect(0, 0, w, h);

    // Check if any face was detected
    if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
        noFaceFrames++;

        // Show "no face" overlay after a few frames (avoid flicker)
        if (noFaceFrames > 10) {
            showNoFace(true);
            stopAlarm();
        }
        return;
    }

    // Face detected — reset counter and hide overlay
    noFaceFrames = 0;
    showNoFace(false);

    // Get landmarks for first (and only) detected face
    const landmarks = results.multiFaceLandmarks[0];

    // Run detection algorithms
    const result = processFrame(landmarks, w, h);

    // Update all UI components
    updateEARCard(result.ear);
    updateMARCard(result.mar);
    updatePERCLOSCard(result.perclos);
    updateTiltCard(result.headTilt);
    updateAlertCard(result);
    updateStats(result);
    drawOverlay(ctx, result, w, h);
}


// ============================================================
// SESSION TIMER
// ============================================================

function updateSessionTimer() {
    sessionSeconds++;
    const mins = Math.floor(sessionSeconds / 60).toString().padStart(2, '0');
    const secs = (sessionSeconds % 60).toString().padStart(2, '0');
    document.getElementById('sessionTime').textContent = `${mins}:${secs}`;
}


// ============================================================
// INIT ON PAGE LOAD
// ============================================================

window.addEventListener('DOMContentLoaded', async () => {
    // Fetch config from server and apply thresholds
    try {
        const res = await fetch('/api/config');
        const config = await res.json();
        THRESHOLDS.EAR    = config.ear_threshold;
        THRESHOLDS.MAR    = config.mar_threshold;
        THRESHOLDS.EAR_FRAMES = config.ear_consec_frames;
        THRESHOLDS.MAR_FRAMES = config.yawn_consec_frames;
        THRESHOLDS.HEAD_TILT  = config.head_tilt_threshold;

        // Sync slider values
        document.getElementById('earThreshold').value = THRESHOLDS.EAR;
        document.getElementById('marThreshold').value = THRESHOLDS.MAR;
        document.getElementById('frameThreshold').value = THRESHOLDS.EAR_FRAMES;
        document.getElementById('earThresholdVal').textContent = THRESHOLDS.EAR.toFixed(2);
        document.getElementById('marThresholdVal').textContent = THRESHOLDS.MAR.toFixed(2);
        document.getElementById('frameThresholdVal').textContent = THRESHOLDS.EAR_FRAMES;

        console.log('[AlertEye] Config loaded from server:', config);
    } catch (err) {
        console.warn('[AlertEye] Could not fetch server config, using defaults:', err);
    }

    // Pre-initialize FaceMesh so first start is faster
    initFaceMesh();

    console.log('[AlertEye] Application ready. Click START DETECTION to begin.');
});
