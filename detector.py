"""
Drowsiness Detection Core Module
Uses facial landmarks to calculate Eye Aspect Ratio (EAR), 
Mouth Aspect Ratio (MAR), and head pose estimation.

This module contains the mathematical algorithms for detection.
All detection runs in the browser via MediaPipe (JavaScript),
but this file documents the Python-equivalent logic for reference
and for any server-side processing needs.
"""

import math


class FacialMetrics:
    """
    Calculates facial metrics from landmark coordinates.
    EAR (Eye Aspect Ratio) - detects eye closure
    MAR (Mouth Aspect Ratio) - detects yawning
    Head Pose - detects nodding/tilting
    """

    @staticmethod
    def euclidean_distance(point_a, point_b):
        """
        Calculate straight-line distance between two 2D points.
        Used as building block for EAR and MAR calculations.
        """
        x_diff = point_a[0] - point_b[0]
        y_diff = point_a[1] - point_b[1]
        return math.sqrt((x_diff ** 2) + (y_diff ** 2))

    @staticmethod
    def eye_aspect_ratio(eye_landmarks):
        """
        Calculate Eye Aspect Ratio (EAR) from 6 eye landmark points.

        EAR = (||p2-p6|| + ||p3-p5||) / (2 * ||p1-p4||)

        Where:
        - p1, p4 = horizontal eye corners
        - p2, p3, p5, p6 = vertical eye measurements

        EAR ~ 0.3 when eye is open
        EAR ~ 0.0 when eye is closed

        Args:
            eye_landmarks: List of 6 (x,y) coordinate tuples

        Returns:
            float: EAR value between 0 and ~0.5
        """
        p1, p2, p3, p4, p5, p6 = eye_landmarks

        # Vertical distances
        vertical_1 = FacialMetrics.euclidean_distance(p2, p6)
        vertical_2 = FacialMetrics.euclidean_distance(p3, p5)

        # Horizontal distance
        horizontal = FacialMetrics.euclidean_distance(p1, p4)

        # EAR formula
        ear = (vertical_1 + vertical_2) / (2.0 * horizontal)
        return ear

    @staticmethod
    def mouth_aspect_ratio(mouth_landmarks):
        """
        Calculate Mouth Aspect Ratio (MAR) to detect yawning.

        MAR = vertical mouth opening / horizontal mouth width

        A high MAR value indicates the mouth is open wide (yawning).

        Args:
            mouth_landmarks: List of mouth landmark (x,y) coordinates

        Returns:
            float: MAR value (higher = more open)
        """
        # Top and bottom lip points
        top_lip = mouth_landmarks[0]
        bottom_lip = mouth_landmarks[1]
        left_corner = mouth_landmarks[2]
        right_corner = mouth_landmarks[3]

        vertical = FacialMetrics.euclidean_distance(top_lip, bottom_lip)
        horizontal = FacialMetrics.euclidean_distance(left_corner, right_corner)

        if horizontal == 0:
            return 0

        mar = vertical / horizontal
        return mar

    @staticmethod
    def calculate_head_tilt(nose_tip, chin, left_eye_corner, right_eye_corner):
        """
        Estimate head tilt angle using facial landmarks.
        Uses the angle between eye line and horizontal.

        Args:
            nose_tip: (x,y) coordinates of nose
            chin: (x,y) coordinates of chin
            left_eye_corner: outer left eye corner
            right_eye_corner: outer right eye corner

        Returns:
            float: Tilt angle in degrees
        """
        # Vector from left to right eye
        eye_dx = right_eye_corner[0] - left_eye_corner[0]
        eye_dy = right_eye_corner[1] - left_eye_corner[1]

        # Calculate angle from horizontal
        angle = math.degrees(math.atan2(eye_dy, eye_dx))
        return angle

    @staticmethod
    def calculate_perclos(eye_closed_frames, total_frames, window=60):
        """
        Calculate PERCLOS - Percentage of Eye Closure over time window.
        PERCLOS > 0.15 (15%) is considered drowsy by research standards.

        Args:
            eye_closed_frames: Number of frames where eyes were closed
            total_frames: Total frames in the time window
            window: Frame window size (default 60 frames ~ 2 seconds)

        Returns:
            float: PERCLOS value between 0 and 1
        """
        if total_frames == 0:
            return 0.0
        return eye_closed_frames / min(total_frames, window)


class DrowsinessState:
    """
    Tracks the state of drowsiness detection over time.
    Maintains counters and history for alert triggering.
    """

    def __init__(self, ear_threshold=0.25, mar_threshold=0.6,
                 ear_frames=20, yawn_frames=15):
        self.ear_threshold = ear_threshold
        self.mar_threshold = mar_threshold
        self.ear_consec_frames = ear_frames
        self.yawn_consec_frames = yawn_frames

        # Counters
        self.eye_closed_counter = 0
        self.yawn_counter = 0
        self.total_blinks = 0
        self.total_yawns = 0

        # Alerts
        self.drowsy_alert = False
        self.yawn_alert = False

        # History for PERCLOS
        self.eye_state_history = []  # True = open, False = closed
        self.max_history = 300       # ~10 seconds at 30fps

    def update(self, ear_value, mar_value):
        """
        Update state with new frame measurements.

        Args:
            ear_value: Current EAR reading
            mar_value: Current MAR reading

        Returns:
            dict: Current alert status and metrics
        """
        # --- Eye State ---
        eyes_closed = ear_value < self.ear_threshold

        self.eye_state_history.append(not eyes_closed)
        if len(self.eye_state_history) > self.max_history:
            self.eye_state_history.pop(0)

        if eyes_closed:
            self.eye_closed_counter += 1
        else:
            if self.eye_closed_counter > 3:  # Was a valid blink
                self.total_blinks += 1
            self.eye_closed_counter = 0
            self.drowsy_alert = False

        # Trigger drowsiness alert
        if self.eye_closed_counter >= self.ear_consec_frames:
            self.drowsy_alert = True

        # --- Yawn State ---
        yawning = mar_value > self.mar_threshold

        if yawning:
            self.yawn_counter += 1
        else:
            if self.yawn_alert:
                self.total_yawns += 1
            self.yawn_counter = 0
            self.yawn_alert = False

        if self.yawn_counter >= self.yawn_consec_frames:
            self.yawn_alert = True

        # Calculate PERCLOS
        metrics = FacialMetrics()
        closed_count = self.eye_state_history.count(False)
        perclos = FacialMetrics.calculate_perclos(closed_count, len(self.eye_state_history))

        return {
            'ear': round(ear_value, 3),
            'mar': round(mar_value, 3),
            'eyes_closed': eyes_closed,
            'yawning': yawning,
            'drowsy_alert': self.drowsy_alert,
            'yawn_alert': self.yawn_alert,
            'eye_closed_frames': self.eye_closed_counter,
            'total_blinks': self.total_blinks,
            'total_yawns': self.total_yawns,
            'perclos': round(perclos, 3)
        }

    def reset(self):
        """Reset all counters (e.g., when driver changes)"""
        self.__init__(self.ear_threshold, self.mar_threshold,
                      self.ear_consec_frames, self.yawn_consec_frames)
