/**
 * landmarks.js
 * 
 * MediaPipe Face Mesh Landmark Indices
 * MediaPipe gives us 468 facial landmark points.
 * We pick specific indices for eyes, mouth, nose etc.
 * 
 * Reference: https://mediapipe.dev/solutions/face_mesh
 */

const LANDMARKS = {

    // ---- LEFT EYE (6 points for EAR calculation) ----
    // Following the Soukupova & Cech (2016) paper on EAR
    LEFT_EYE: {
        P1: 362,   // Outer corner
        P2: 385,   // Upper lid, outer
        P3: 387,   // Upper lid, inner
        P4: 263,   // Inner corner
        P5: 373,   // Lower lid, inner
        P6: 380,   // Lower lid, outer
    },

    // ---- RIGHT EYE ----
    RIGHT_EYE: {
        P1: 33,    // Outer corner
        P2: 160,   // Upper lid, outer
        P3: 158,   // Upper lid, inner
        P4: 133,   // Inner corner
        P5: 153,   // Lower lid, inner
        P6: 144,   // Lower lid, outer
    },

    // ---- MOUTH (for MAR / yawn detection) ----
    MOUTH: {
        TOP: 13,          // Upper lip center
        BOTTOM: 14,       // Lower lip center
        LEFT: 61,         // Left mouth corner
        RIGHT: 291,       // Right mouth corner
        UPPER_INNER: 82,  // Inner upper lip
        LOWER_INNER: 87,  // Inner lower lip
    },

    // ---- HEAD POSE ----
    NOSE_TIP: 1,
    CHIN: 152,
    LEFT_EYE_OUTER: 263,
    RIGHT_EYE_OUTER: 33,
    LEFT_EAR: 234,
    RIGHT_EAR: 454,
};


/**
 * Extracts XY coordinates of a landmark from MediaPipe result.
 * MediaPipe returns normalized [0,1] coordinates.
 * 
 * @param {Array} landmarks - Array of MediaPipe landmark objects
 * @param {number} index - Landmark index
 * @param {number} width - Canvas width for denormalization
 * @param {number} height - Canvas height for denormalization
 * @returns {{ x: number, y: number }}
 */
function getLandmarkPoint(landmarks, index, width, height) {
    const lm = landmarks[index];
    return {
        x: lm.x * width,
        y: lm.y * height
    };
}


/**
 * Extract all 6 eye landmark points for EAR calculation.
 * 
 * @param {Array} landmarks - MediaPipe landmarks
 * @param {string} eye - 'LEFT' or 'RIGHT'
 * @param {number} w - width
 * @param {number} h - height
 * @returns {Array} Array of 6 {x,y} points
 */
function getEyePoints(landmarks, eye, w, h) {
    const indices = LANDMARKS[`${eye}_EYE`];
    return [
        getLandmarkPoint(landmarks, indices.P1, w, h),
        getLandmarkPoint(landmarks, indices.P2, w, h),
        getLandmarkPoint(landmarks, indices.P3, w, h),
        getLandmarkPoint(landmarks, indices.P4, w, h),
        getLandmarkPoint(landmarks, indices.P5, w, h),
        getLandmarkPoint(landmarks, indices.P6, w, h),
    ];
}


/**
 * Extract mouth landmark points for MAR calculation.
 * 
 * @param {Array} landmarks - MediaPipe landmarks
 * @param {number} w - width
 * @param {number} h - height
 * @returns {Object} { top, bottom, left, right }
 */
function getMouthPoints(landmarks, w, h) {
    return {
        top: getLandmarkPoint(landmarks, LANDMARKS.MOUTH.TOP, w, h),
        bottom: getLandmarkPoint(landmarks, LANDMARKS.MOUTH.BOTTOM, w, h),
        left: getLandmarkPoint(landmarks, LANDMARKS.MOUTH.LEFT, w, h),
        right: getLandmarkPoint(landmarks, LANDMARKS.MOUTH.RIGHT, w, h),
    };
}
