"""
Generate a simple beep alarm sound (WAV → MP3 alternative)
This creates a simple alarm tone without needing audio files.
"""
import struct
import wave
import math
import os

def generate_alarm(filename, duration=2.0, frequency=880, sample_rate=44100):
    """Generate a simple beeping alarm sound."""
    os.makedirs(os.path.dirname(filename), exist_ok=True)
    
    num_samples = int(sample_rate * duration)
    
    with wave.open(filename.replace('.mp3', '.wav'), 'w') as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(sample_rate)
        
        data = []
        beep_length = int(sample_rate * 0.3)
        gap_length = int(sample_rate * 0.1)
        
        for i in range(num_samples):
            cycle_pos = i % (beep_length + gap_length)
            if cycle_pos < beep_length:
                # Beep tone with envelope
                t = cycle_pos / sample_rate
                envelope = min(cycle_pos, beep_length - cycle_pos, 1000) / 1000
                sample = int(32000 * envelope * math.sin(2 * math.pi * frequency * t))
            else:
                sample = 0
            data.append(sample)
        
        raw = struct.pack(f'<{num_samples}h', *data)
        wav_file.writeframes(raw)
    
    print(f"Alarm WAV generated: {filename.replace('.mp3', '.wav')}")

if __name__ == '__main__':
    generate_alarm('static/sounds/alarm.mp3')
