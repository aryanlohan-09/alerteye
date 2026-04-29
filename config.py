"""
Configuration Settings for Drowsiness Detection System
"""

class Config:
    SECRET_KEY = 'drowsiness_detector_mca_project_2024'
    DEBUG = False
    TESTING = False

    # Detection Thresholds
    EAR_THRESHOLD = 0.25          # Eye Aspect Ratio below this = closed eyes
    MAR_THRESHOLD = 0.6           # Mouth Aspect Ratio above this = yawning
    EAR_CONSEC_FRAMES = 20        # Frames eyes must be closed to trigger alert
    YAWN_CONSEC_FRAMES = 15       # Frames mouth must be open to trigger alert
    HEAD_TILT_THRESHOLD = 25      # Degrees of head tilt to trigger alert

    # Alarm Settings
    ALARM_SOUND = 'static/sounds/alarm.mp3'
