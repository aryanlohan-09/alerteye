"""
Automobile Driver Drowsiness Detection System
Main Flask Application Entry Point
Author: MCA Project
"""

from flask import Flask
from routes import register_routes
from config import Config

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    register_routes(app)
    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, host='0.0.0.0', port=5000)
