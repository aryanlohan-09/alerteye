/**
 * detector.js
 * 
 * Core Drowsiness Detection Algorithms
 * Implements EAR, MAR, PERCLOS, and Head Tilt calculations.
 * Mirrors the Python logic in detector.py but runs in browser.
 */


// ============================================================
// THRESHOLDS (fetched from server, can be updated at runtime)
// ============================================================
let THRESHOLDS = {
    EAR: 0.25,       // Below this = eye closed
    MAR: 0.60,       // Above this = yawning
    EAR_FRAMES: 20,  // Consecutive closed-eye frames for alert
    MAR_FRAMES: 15,  // Consecutive yawn frames for alert
    HEAD_TILT: 25,   // Degrees
};

// State counters
const STATE = {
    eyeClosedFrames: 0,
    yawnFrames: 0,
    totalBlinks: 0,
    totalYawns: 0,
    totalAlerts: 0,
    drowsyAlert: false,
    yawnAlert: false,
    eyeStateHistory: [],   // true=open, false=closed
    MAX_HISTORY: 90,       // ~3 seconds at 30fps
};


// ============================================================
// MATH UTILITIES
// ============================================================

/**
 * Euclidean distance between two 2D points.
 * @param {{x,y}} a 
 * @param {{x,y}} b 
 * @returns {number}
 */
function euclideanDistance(a, b) {
    return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
}


// ============================================================
// EAR - Eye Aspect Ratio
// ============================================================

/**
 * Calculate Eye Aspect Ratio from 6 eye landmark points.
 * 
 * Formula: EAR = (||P2-P6|| + ||P3-P5||) / (2 * ||P1-P4||)
 * 
 * Normal open eye EAR ~ 0.25 to 0.35
 * Closed eye EAR ~ 0.0
 * 
 * Reference: Soukupova & Cech, "Real-Time Eye Blink Detection
 *            using Facial Landmarks" (2016)
 * 
 * @param {Array} eyePoints - Array of 6 {x,y} points
 * @returns {number} EAR value
 */
function calculateEAR(eyePoints) {
    const [P1, P2, P3, P4, P5, P6] = eyePoints;

    const verticalA = euclideanDistance(P2, P6);
    const verticalB = euclideanDistance(P3, P5);
    const horizontal = euclideanDistance(P1, P4);

    if (horizontal === 0) return 0;

    const ear = (verticalA + verticalB) / (2.0 * horizontal);
    return ear;
}


// ============================================================
// MAR - Mouth Aspect Ratio
// ============================================================

/**
 * Calculate Mouth Aspect Ratio for yawn detection.
 * 
 * MAR = vertical mouth gap / horizontal mouth width
 * 
 * High MAR = mouth wide open = yawning
 * 
 * @param {{ top, bottom, left, right }} mouthPts
 * @returns {number} MAR value
 */
function calculateMAR(mouthPts) {
    const vertical = euclideanDistance(mouthPts.top, mouthPts.bottom);
    const horizontal = euclideanDistance(mouthPts.left, mouthPts.right);

    if (horizontal === 0) return 0;

    return vertical / horizontal;
}


// ============================================================
// PERCLOS - Percentage of Eye Closure
// ============================================================

/**
 * PERCLOS = fraction of frames where eyes were closed,
 * over a rolling time window.
 * 
 * PERCLOS > 0.15 (15%) is the research threshold for drowsiness.
 * Used by NHTSA and transport safety bodies.
 * 
 * @returns {number} Value between 0.0 and 1.0
 */
function calculatePERCLOS() {
    if (STATE.eyeStateHistory.length === 0) return 0;

    const closedCount = STATE.eyeStateHistory.filter(open => !open).length;
    return closedCount / STATE.eyeStateHistory.length;
}


// ============================================================
// HEAD TILT
// ============================================================

/**
 * Calculate head tilt by measuring angle between eyes.
 * A person nodding off will have an extreme tilt angle.
 * 
 * @param {{x,y}} leftEye 
 * @param {{x,y}} rightEye 
 * @returns {number} Angle in degrees
 */
function calculateHeadTilt(leftEye, rightEye) {
    const dx = rightEye.x - leftEye.x;
    const dy = rightEye.y - leftEye.y;
    return Math.abs(Math.atan2(dy, dx) * (180 / Math.PI));
}


// ============================================================
// MAIN UPDATE FUNCTION - called every frame
// ============================================================

/**
 * Process one frame's landmarks and update detection state.
 * 
 * @param {Array} landmarks - MediaPipe face landmarks for current frame
 * @param {number} canvasW - Canvas width
 * @param {number} canvasH - Canvas height
 * @returns {Object} Detection results for this frame
 */
function processFrame(landmarks, canvasW, canvasH) {
    // Get eye points
    const leftEyePts  = getEyePoints(landmarks, 'LEFT', canvasW, canvasH);
    const rightEyePts = getEyePoints(landmarks, 'RIGHT', canvasW, canvasH);
    const mouthPts    = getMouthPoints(landmarks, canvasW, canvasH);

    // Calculate ratios
    const leftEAR  = calculateEAR(leftEyePts);
    const rightEAR = calculateEAR(rightEyePts);
    const avgEAR   = (leftEAR + rightEAR) / 2.0;  // Average both eyes
    const mar      = calculateMAR(mouthPts);

    // Head tilt
    const leftOuterEye  = getLandmarkPoint(landmarks, LANDMARKS.LEFT_EYE_OUTER, canvasW, canvasH);
    const rightOuterEye = getLandmarkPoint(landmarks, LANDMARKS.RIGHT_EYE_OUTER, canvasW, canvasH);
    const headTilt      = calculateHeadTilt(leftOuterEye, rightOuterEye);

    // ---- Eye state ----
    const eyesClosed = avgEAR < THRESHOLDS.EAR;

    STATE.eyeStateHistory.push(!eyesClosed);
    if (STATE.eyeStateHistory.length > STATE.MAX_HISTORY) {
        STATE.eyeStateHistory.shift();
    }

    if (eyesClosed) {
        STATE.eyeClosedFrames++;
    } else {
        if (STATE.eyeClosedFrames > 3) STATE.totalBlinks++;
        STATE.eyeClosedFrames = 0;
        STATE.drowsyAlert = false;
    }

    if (STATE.eyeClosedFrames >= THRESHOLDS.EAR_FRAMES) {
        if (!STATE.drowsyAlert) STATE.totalAlerts++;
        STATE.drowsyAlert = true;
    }

    // ---- Mouth state ----
    const yawning = mar > THRESHOLDS.MAR;

    if (yawning) {
        STATE.yawnFrames++;
    } else {
        if (STATE.yawnAlert) STATE.totalYawns++;
        STATE.yawnFrames = 0;
        STATE.yawnAlert = false;
    }

    if (STATE.yawnFrames >= THRESHOLDS.MAR_FRAMES) {
        STATE.yawnAlert = true;
    }

    // ---- PERCLOS ----
    const perclos = calculatePERCLOS();

    return {
        ear: avgEAR,
        mar: mar,
        headTilt: headTilt,
        perclos: perclos,
        eyesClosed: eyesClosed,
        yawning: yawning,
        drowsyAlert: STATE.drowsyAlert,
        yawnAlert: STATE.yawnAlert,
        totalBlinks: STATE.totalBlinks,
        totalYawns: STATE.totalYawns,
        totalAlerts: STATE.totalAlerts,
        eyeClosedFrames: STATE.eyeClosedFrames,
        // Pass landmark points for drawing
        leftEyePts,
        rightEyePts,
        mouthPts
    };
}


/**
 * Reset all counters (start new session).
 */
function resetDetectionState() {
    STATE.eyeClosedFrames = 0;
    STATE.yawnFrames = 0;
    STATE.totalBlinks = 0;
    STATE.totalYawns = 0;
    STATE.totalAlerts = 0;
    STATE.drowsyAlert = false;
    STATE.yawnAlert = false;
    STATE.eyeStateHistory = [];
}


/**
 * Update detection thresholds at runtime.
 * @param {string} type - 'ear', 'mar', or 'frames'
 * @param {number} value
 */
function updateDetectionThreshold(type, value) {
    switch (type) {
        case 'ear':    THRESHOLDS.EAR = parseFloat(value); break;
        case 'mar':    THRESHOLDS.MAR = parseFloat(value); break;
        case 'frames': THRESHOLDS.EAR_FRAMES = parseInt(value); break;
    }

    // Also sync to server
    fetch('/api/update-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            ear_threshold: THRESHOLDS.EAR,
            mar_threshold: THRESHOLDS.MAR,
            ear_consec_frames: THRESHOLDS.EAR_FRAMES
        })
    }).catch(err => console.warn('Config sync failed:', err));
}
