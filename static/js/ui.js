/**
 * ui.js
 * 
 * UI Update Functions
 * Handles all DOM manipulation and visual feedback.
 * Separated from detection logic for clean code structure.
 */


// ============================================================
// METRIC CARD UPDATERS
// ============================================================

/**
 * Update EAR (Eye Aspect Ratio) card.
 * @param {number} ear - Current EAR value
 */
function updateEARCard(ear) {
    const val = document.getElementById('earValue');
    const bar = document.getElementById('earBar');
    const status = document.getElementById('earStatus');
    const card = document.getElementById('earCard');

    val.textContent = ear.toFixed(3);

    // Bar fill: EAR 0 = fully closed, 0.4+ = fully open
    const pct = Math.min((ear / 0.4) * 100, 100);
    bar.style.width = pct + '%';

    if (ear < THRESHOLDS.EAR) {
        setCardState(card, bar, 'danger');
        status.textContent = '🚨 EYES CLOSED';
    } else if (ear < THRESHOLDS.EAR + 0.05) {
        setCardState(card, bar, 'warning');
        status.textContent = '⚠ Drooping';
    } else {
        setCardState(card, bar, 'safe');
        status.textContent = '✓ Eyes Open';
    }
}

/**
 * Update MAR (Mouth Aspect Ratio) card.
 * @param {number} mar - Current MAR value
 */
function updateMARCard(mar) {
    const val = document.getElementById('marValue');
    const bar = document.getElementById('marBar');
    const status = document.getElementById('marStatus');
    const card = document.getElementById('marCard');

    val.textContent = mar.toFixed(3);

    const pct = Math.min((mar / 1.0) * 100, 100);
    bar.style.width = pct + '%';

    if (mar > THRESHOLDS.MAR) {
        setCardState(card, bar, 'danger');
        status.textContent = '😮 YAWNING';
    } else if (mar > THRESHOLDS.MAR - 0.1) {
        setCardState(card, bar, 'warning');
        status.textContent = '⚠ Mouth Opening';
    } else {
        setCardState(card, bar, 'safe');
        status.textContent = '✓ Mouth Closed';
    }
}

/**
 * Update PERCLOS card.
 * @param {number} perclos - PERCLOS value (0-1)
 */
function updatePERCLOSCard(perclos) {
    const val = document.getElementById('perclosValue');
    const bar = document.getElementById('perclosBar');
    const status = document.getElementById('perclosStatus');
    const card = document.getElementById('perclosCard');

    const pct = (perclos * 100).toFixed(1);
    val.textContent = pct + '%';
    bar.style.width = pct + '%';

    if (perclos > 0.15) {
        setCardState(card, bar, 'danger');
        status.textContent = '🚨 Drowsy (>15%)';
    } else if (perclos > 0.08) {
        setCardState(card, bar, 'warning');
        status.textContent = '⚠ Elevated';
    } else {
        setCardState(card, bar, 'safe');
        status.textContent = '✓ Normal';
    }
}

/**
 * Update Head Tilt card.
 * @param {number} tilt - Head tilt in degrees
 */
function updateTiltCard(tilt) {
    const val = document.getElementById('tiltValue');
    const bar = document.getElementById('tiltBar');
    const status = document.getElementById('tiltStatus');
    const card = document.getElementById('tiltCard');

    val.textContent = tilt.toFixed(1) + '°';

    const pct = Math.min((tilt / 45) * 100, 100);
    bar.style.width = pct + '%';

    if (tilt > THRESHOLDS.HEAD_TILT) {
        setCardState(card, bar, 'danger');
        status.textContent = '🚨 Nodding!';
    } else if (tilt > 15) {
        setCardState(card, bar, 'warning');
        status.textContent = '⚠ Tilting';
    } else {
        setCardState(card, bar, 'safe');
        status.textContent = '✓ Upright';
    }
}

/**
 * Helper to set card and bar CSS state class.
 */
function setCardState(card, bar, state) {
    card.className = (state === 'safe') ? 'metric-card' : 'metric-card ' + state;
    bar.className = (state === 'safe') ? 'metric-bar' : 'metric-bar ' + state;
}


// ============================================================
// ALERT CARD
// ============================================================

/**
 * Update the big alert status card.
 * @param {Object} result - Detection result from processFrame()
 */
function updateAlertCard(result) {
    const card = document.getElementById('alertCard');
    const icon = document.getElementById('alertCardIcon');
    const title = document.getElementById('alertCardTitle');
    const sub = document.getElementById('alertCardSub');
    const overlay = document.getElementById('alertOverlay');
    const alertText = document.getElementById('alertText');

    if (result.drowsyAlert) {
        card.className = 'alert-card danger';
        icon.textContent = '🚨';
        title.textContent = 'Drowsiness Detected!';
        sub.textContent = 'Eyes closed too long — please stop driving';
        overlay.classList.add('visible');
        alertText.textContent = 'DROWSINESS DETECTED!';
        playAlarm();
    } else if (result.yawnAlert) {
        card.className = 'alert-card warning';
        icon.textContent = '😮';
        title.textContent = 'Yawning Detected';
        sub.textContent = 'Consider taking a break soon';
        overlay.classList.remove('visible');
        stopAlarm();
    } else {
        card.className = 'alert-card';
        icon.textContent = '✓';
        title.textContent = 'Driver Alert';
        sub.textContent = 'System monitoring active';
        overlay.classList.remove('visible');
        stopAlarm();
    }
}


// ============================================================
// STATS
// ============================================================

/**
 * Update session statistics panel.
 */
function updateStats(result) {
    document.getElementById('blinkCount').textContent = result.totalBlinks;
    document.getElementById('yawnCount').textContent = result.totalYawns;
    document.getElementById('alertCount').textContent = result.totalAlerts;
}


// ============================================================
// CANVAS DRAWING
// ============================================================

/**
 * Draw facial landmark overlays on the canvas.
 * Shows eye contours, mouth, and status indicators.
 * 
 * @param {CanvasRenderingContext2D} ctx 
 * @param {Object} result - Detection result with landmark points
 * @param {number} w - Canvas width
 * @param {number} h - Canvas height
 */
function drawOverlay(ctx, result, w, h) {
    ctx.clearRect(0, 0, w, h);

    if (!result.leftEyePts) return;

    // Choose color based on alert state
    let eyeColor = result.eyesClosed ? '#ff3a3a' : '#00ff88';
    let mouthColor = result.yawning ? '#ffaa00' : '#00d4ff';

    // Draw left eye
    drawEyeContour(ctx, result.leftEyePts, eyeColor);

    // Draw right eye (mirrored: negate x offset since canvas is mirrored via CSS)
    drawEyeContour(ctx, result.rightEyePts, eyeColor);

    // Draw mouth
    drawMouthContour(ctx, result.mouthPts, mouthColor);

    // EAR text label
    ctx.font = '14px Inter, sans-serif';
    ctx.fillStyle = eyeColor;
    ctx.fillText(`EAR: ${result.ear.toFixed(3)}`, 10, 25);
    ctx.fillStyle = mouthColor;
    ctx.fillText(`MAR: ${result.mar.toFixed(3)}`, 10, 45);
    ctx.fillStyle = '#00d4ff';
    ctx.fillText(`PERCLOS: ${(result.perclos * 100).toFixed(1)}%`, 10, 65);
}

/**
 * Draw a polygon connecting eye landmark points.
 */
function drawEyeContour(ctx, pts, color) {
    if (!pts || pts.length < 6) return;

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color + '22';
    ctx.fill();
}

/**
 * Draw mouth outline.
 */
function drawMouthContour(ctx, pts, color) {
    if (!pts) return;

    // Draw vertical line (opening)
    ctx.beginPath();
    ctx.moveTo(pts.top.x, pts.top.y);
    ctx.lineTo(pts.bottom.x, pts.bottom.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw horizontal line (width)
    ctx.beginPath();
    ctx.moveTo(pts.left.x, pts.left.y);
    ctx.lineTo(pts.right.x, pts.right.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Corner dots
    [pts.top, pts.bottom, pts.left, pts.right].forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    });
}


// ============================================================
// SYSTEM STATUS
// ============================================================

function setSystemOnline() {
    document.getElementById('systemStatus').className = 'status-dot online';
    document.getElementById('statusText').textContent = 'Online';
    document.getElementById('recIndicator').classList.add('active');
}

function setSystemOffline() {
    document.getElementById('systemStatus').className = 'status-dot';
    document.getElementById('statusText').textContent = 'Offline';
    document.getElementById('recIndicator').classList.remove('active');
}

function showNoFace(show) {
    document.getElementById('noFaceOverlay').style.display = show ? 'flex' : 'none';
}


// ============================================================
// ALARM
// ============================================================
let alarmPlaying = false;

function playAlarm() {
    if (alarmPlaying) return;
    const alarm = document.getElementById('alarmSound');
    if (alarm) {
        alarm.play().catch(() => {
            // Browser autoplay policy — alarm may not play without user interaction
            console.warn('Alarm audio blocked by browser policy');
        });
        alarmPlaying = true;
    }
}

function stopAlarm() {
    if (!alarmPlaying) return;
    const alarm = document.getElementById('alarmSound');
    if (alarm) {
        alarm.pause();
        alarm.currentTime = 0;
    }
    alarmPlaying = false;
}


// ============================================================
// THRESHOLD UI
// ============================================================

function updateThreshold(type, value) {
    // Update display value
    if (type === 'ear') document.getElementById('earThresholdVal').textContent = parseFloat(value).toFixed(2);
    if (type === 'mar') document.getElementById('marThresholdVal').textContent = parseFloat(value).toFixed(2);
    if (type === 'frames') document.getElementById('frameThresholdVal').textContent = parseInt(value);

    // Update detection engine
    updateDetectionThreshold(type, value);
}
