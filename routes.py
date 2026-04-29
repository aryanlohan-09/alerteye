"""
Flask Routes - Handles all HTTP endpoints
"""

from flask import render_template, jsonify, request
import json


def register_routes(app):

    @app.route('/')
    def index():
        """Main dashboard page"""
        return render_template('index.html')

    @app.route('/about')
    def about():
        """About page explaining the project"""
        return render_template('about.html')

    @app.route('/api/config', methods=['GET'])
    def get_config():
        """Returns detection thresholds to frontend"""
        return jsonify({
            'ear_threshold': app.config['EAR_THRESHOLD'],
            'mar_threshold': app.config['MAR_THRESHOLD'],
            'ear_consec_frames': app.config['EAR_CONSEC_FRAMES'],
            'yawn_consec_frames': app.config['YAWN_CONSEC_FRAMES'],
            'head_tilt_threshold': app.config['HEAD_TILT_THRESHOLD']
        })

    @app.route('/api/update-config', methods=['POST'])
    def update_config():
        """Update detection thresholds at runtime"""
        data = request.get_json()
        try:
            if 'ear_threshold' in data:
                app.config['EAR_THRESHOLD'] = float(data['ear_threshold'])
            if 'mar_threshold' in data:
                app.config['MAR_THRESHOLD'] = float(data['mar_threshold'])
            if 'ear_consec_frames' in data:
                app.config['EAR_CONSEC_FRAMES'] = int(data['ear_consec_frames'])
            return jsonify({'status': 'success', 'message': 'Configuration updated'})
        except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 400

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': 'Route not found'}), 404
