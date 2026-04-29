# AlertEye - Driver Drowsiness Detection System
## MCA Mini Project

A real-time driver drowsiness detection system using facial landmark analysis.
Detects eye closure, yawning, and head nodding to prevent accidents.

---

## Project Structure

```
drowsiness_detector/
├── app.py              ← Flask app factory (entry point)
├── config.py           ← All configuration / thresholds
├── routes.py           ← HTTP route handlers
├── detector.py         ← Core detection logic (Python reference)
├── requirements.txt    ← Python dependencies
├── Procfile            ← For deployment (Render/Railway)
├── render.yaml         ← Render.com config
├── generate_alarm.py   ← Script to generate alarm WAV
│
├── templates/
│   ├── index.html      ← Main dashboard UI
│   └── about.html      ← About / How it works page
│
└── static/
    ├── css/
    │   └── style.css   ← All styling
    ├── js/
    │   ├── landmarks.js ← MediaPipe landmark indices
    │   ├── detector.js  ← EAR, MAR, PERCLOS algorithms
    │   ├── ui.js        ← DOM/UI update functions
    │   └── main.js      ← App entry, MediaPipe setup
    └── sounds/
        └── alarm.wav    ← Alert sound
```

---

## How to Run Locally

### Step 1 – Clone / Download project
```bash
cd drowsiness_detector
```

### Step 2 – Create virtual environment
```bash
python3 -m venv venv
source venv/bin/activate      # Mac/Linux
venv\Scripts\activate         # Windows
```

### Step 3 – Install dependencies
```bash
pip install -r requirements.txt
```

### Step 4 – Generate alarm sound (if needed)
```bash
python generate_alarm.py
```

### Step 5 – Run the app
```bash
python app.py
```

### Step 6 – Open browser
```
http://localhost:5000
```

---

## Deploy on Render.com (Free)

1. Create account at https://render.com
2. Click **New → Web Service**
3. Connect your GitHub repo
4. Settings:
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn "app:create_app()" --bind 0.0.0.0:$PORT`
   - **Python Version:** 3.10
5. Click **Deploy**
6. Your app will be live at: `https://your-app-name.onrender.com`

---

## Deploy on Railway.app (Alternative)

1. Go to https://railway.app
2. Click **Deploy from GitHub**
3. Select your repo
4. Railway auto-detects Python and uses Procfile
5. Done!

---

## How Detection Works

| Metric | Formula | Threshold | Meaning |
|--------|---------|-----------|---------|
| EAR | (v1+v2)/(2×h) | < 0.25 | Eye closed |
| MAR | vertical/horizontal | > 0.60 | Yawning |
| PERCLOS | closed_frames/total | > 15% | Drowsy |
| Head Tilt | atan2(dy,dx) | > 25° | Nodding |

---

## Technologies

- **Python + Flask** — Backend server
- **MediaPipe Face Mesh** — 468 facial landmark detection
- **HTML5 Canvas + WebRTC** — Live webcam capture and overlay
- **Vanilla JavaScript** — Detection algorithms in browser
- **CSS3** — Industrial HUD-style UI
