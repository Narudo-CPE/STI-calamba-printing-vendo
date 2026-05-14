"""
RASPBERRY PI MASTER BACKEND
Hardware: Raspberry Pi 4
OS: Raspberry Pi OS (Standard)
Dependencies: pip install flask flask-cors pyserial
Printer: Epson L360 (Configured via CUPS)
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import subprocess
import qrcode
import socket
import serial
import time
import os
import threading

app = Flask(__name__)
CORS(app)

# --- NEW: TUNNEL & QR LOGIC ---
KIOSK_PUBLIC_URL = "Initializing..."

def start_tunnel():
    global KIOSK_PUBLIC_URL
    try:
        # Start localtunnel on port 3000 (The Vite/React app)
        subdomain = f"vending-kiosk-{int(time.time()) % 10000}" 
        process = subprocess.Popen(['lt', '--port', '3000', '--subdomain', subdomain], 
                                 stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        
        for line in process.stdout:
            if "your url is:" in line:
                KIOSK_PUBLIC_URL = line.split("is:")[1].strip()
                print(f"PI IS PUBLIC AT: {KIOSK_PUBLIC_URL}")
                # Generate QR Code
                qr = qrcode.QRCode(version=1, box_size=10, border=5)
                qr.add_data(KIOSK_PUBLIC_URL)
                qr.make(fit=True)
                img = qr.make_image(fill_color="black", back_color="white")
                img.save("static/kiosk_qr.png")
                break
    except Exception as e:
        print(f"Tunnel Error: {e}")

# Create static directory if not exists
if not os.path.exists('static'):
    os.makedirs('static')

# Start tunnel in background
threading.Thread(target=start_tunnel, daemon=True).start()

@app.route('/api/kiosk-info', methods=['GET'])
def kiosk_info():
    return jsonify({
        "url": KIOSK_PUBLIC_URL,
        "qr_path": "/static/kiosk_qr.png"
    })

# --- NEW: QR Ph (EMVCo) GENERATOR ---

def compute_crc(data):
    """Standard CRC-CCITT (0xFFFF) for EMVCo."""
    crc = 0xFFFF
    for i in range(len(data)):
        crc ^= ord(data[i]) << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = (crc << 1) ^ 0x1021
            else:
                crc <<= 1
        crc &= 0xFFFF
    return f"{crc:04X}"

def generate_qrph_string(amount):
    """Generates a valid QR Ph string for the Philippines."""
    # Tag-Length-Value (TLV) helper
    def tlv(tag, value):
        return f"{tag:02d}{len(str(value)):02d}{value}"

    # Basic Payload Info
    payload = ""
    payload += tlv(0, "01")          # Payload Format Indicator
    payload += tlv(1, "12")          # Point of Initiation: 12 (Dynamic/Amount included)
    
    # Merchant Account Info (Tag 26 - QR Ph standard)
    # Using dummy merchant ID for example, but keeps structural integrity
    merchant_info = tlv(0, "0010ph.com.qrph") + tlv(1, "1234567890")
    payload += tlv(26, merchant_info)
    
    payload += tlv(52, "0000")       # MCC (Merchant Category Code)
    payload += tlv(53, "608")        # Transaction Currency (PHP: 608)
    payload += tlv(54, f"{amount:.2f}") # Transaction Amount (CRITICAL TAG)
    payload += tlv(58, "PH")         # Country Code
    payload += tlv(59, "PastelPrint Kiosk") # Merchant Name
    payload += tlv(60, "Calamba")    # Merchant City
    
    # Checksum (Tag 63)
    payload += "6304" 
    crc = compute_crc(payload)
    return payload + crc

@app.route('/api/generate-payment-qr', methods=['GET'])
def get_payment_qr():
    amount_str = request.args.get('amount', '0.00')
    try:
        amount = float(amount_str)
    except ValueError:
        amount = 0.00
        
    qr_str = generate_qrph_string(amount)
    
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(qr_str)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    
    filename = f"payment_{int(time.time())}.png"
    filepath = os.path.join('static', filename)
    img.save(filepath)
    
    return jsonify({
        "qr_string": qr_str,
        "qr_path": f"/static/{filename}"
    })

# SERIAL CONFIGURATION (Adjust /dev/ttyUSB0 as needed)
try:
    ser = serial.Serial('/dev/ttyUSB0', 115200, timeout=1)
    print("ESP32 Connected")
except:
    ser = None
    print("ESP32 NOT FOUND - Running in Mock Mode")

UPLOAD_FOLDER = 'uploads'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

total_inserted = 0

def serial_listener():
    global total_inserted
    while True:
        if ser and ser.in_waiting > 0:
            line = ser.readline().decode('utf-8').strip()
            if line.startswith("INSERTED:"):
                amount = int(line.split(":")[1])
                total_inserted += amount
                print(f"Total Inserted: {total_inserted}")
        time.sleep(0.1)

# Start Serial Listener
threading.Thread(target=serial_listener, daemon=True).start()

@app.route('/api/payment-status', methods=['GET'])
def get_status():
    return jsonify({"totalInserted": total_inserted})

@app.route('/api/reset-payment', methods=['POST'])
def reset():
    global total_inserted
    total_inserted = 0
    return jsonify({"success": True})

@app.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({"error": "No file"}), 400
    file = request.files['file']
    filename = f"{int(time.time())}_{file.filename}"
    filepath = os.path.join(UPLOAD_FOLDER, filename)
    file.save(filepath)
    return jsonify({"fileId": filename})

@app.route('/api/process-transaction', methods=['POST'])
def process():
    global total_inserted
    data = request.json
    file_id = data.get('fileId')
    copies = data.get('copies', 1)
    change = data.get('change', 0)
    
    filepath = os.path.join(UPLOAD_FOLDER, file_id)
    
    # 1. TRIGGER PRINT
    try:
        # -o fit-to-page ensures content fits within printable area
        subprocess.run(['lp', '-d', 'Epson_L360', '-o', 'fit-to-page', '-n', str(copies), filepath], check=True)
    except Exception as e:
        return jsonify({"error": f"Print failed: {str(e)}"}), 500

    # 2. DISPENSE CHANGE
    if ser:
        p5 = change // 5
        p1 = change % 5
        ser.write(f"DISPENSE_5:{p5}\n".encode())
        time.sleep(0.5)
        ser.write(f"DISPENSE_1:{p1}\n".encode())
        
    return jsonify({"success": True})

# Cleanup task: Deletes files older than 1 hour
def cleanup_files():
    while True:
        now = time.time()
        for f in os.listdir(UPLOAD_FOLDER):
            fp = os.path.join(UPLOAD_FOLDER, f)
            if os.stat(fp).st_mtime < now - 3600:
                os.remove(fp)
        time.sleep(600)

threading.Thread(target=cleanup_files, daemon=True).start()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
