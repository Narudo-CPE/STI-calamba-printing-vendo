import express from "express";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import path from "path";
import fs from "fs";
import { exec } from "child_process";
import { fileURLToPath } from 'url';
import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Setup storage
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage });

app.use(express.json());

// --- HARDWARE INTEGRATION ---
let totalInserted = 0;
let hardwarePort: any = null;

// Usually /dev/ttyUSB0 on Pi
const SERIAL_PATH = process.env.SERIAL_PORT || '/dev/ttyUSB0';

try {
  hardwarePort = new SerialPort({
    path: SERIAL_PATH,
    baudRate: 9600,
    autoOpen: true
  });

  const parser = hardwarePort.pipe(new ReadlineParser({ delimiter: '\r\n' }));

  parser.on('data', (data: string) => {
    console.log('[HARDWARE]:', data);
    const trimmed = data.trim();
    if (trimmed.startsWith('CREDIT_ADDED:')) {
      const val = parseInt(trimmed.split(':')[1]);
      console.log(`Pulse Received: ${val}`);
    }
    if (trimmed.startsWith('TOTAL:')) {
      const total = parseInt(trimmed.split(':')[1]);
      totalInserted = total;
      console.log(`Hardware Credit Sync: Total is now ₱${totalInserted}`);
    }
    if (trimmed.startsWith('RESET_CONFIRMED')) {
       totalInserted = 0;
       console.log('Hardware credits cleared.');
    }
    if (trimmed.startsWith('DISPENSE_COMPLETE')) {
       console.log('Hopper confirmed dispensing complete');
    }
  });

  hardwarePort.on('error', (err: Error) => {
    console.warn('[SERIAL WARNING]: Hardware port not active. Using simulation mode.');
  });
} catch (e) {
  console.warn('Physical Serial Port not found. Running in simulation mode.');
}

// Cleanup logic: Delete files older than 1 hour
setInterval(() => {
  const now = Date.now();
  const ONE_HOUR = 60 * 60 * 1000;
  
  fs.readdir(uploadDir, (err, files) => {
    if (err) return;
    files.forEach(file => {
      const filePath = path.join(uploadDir, file);
      fs.stat(filePath, (err, stats) => {
        if (err) return;
        if (now - stats.birthtimeMs > ONE_HOUR) {
          fs.unlink(filePath, () => console.log(`Deleted old file: ${file}`));
        }
      });
    });
  });
}, 5 * 60 * 1000); // Check every 5 mins

// --- API ROUTES ---

// 0. Browse Local Storage (Temporal uploads + Persistent storage)
const localKioskDir = path.join(__dirname, 'kiosk_storage');
if (!fs.existsSync(localKioskDir)) {
  fs.mkdirSync(localKioskDir);
}

app.get("/api/payment-status", (req, res) => {
  res.json({ totalInserted });
});

app.get("/api/local-files", (req, res) => {
  // Read both directories
  const readStorage = new Promise<any[]>((resolve) => {
    fs.readdir(localKioskDir, (err, files) => {
      if (err) resolve([]);
      resolve(files.map(file => {
        const stats = fs.statSync(path.join(localKioskDir, file));
        return {
          name: file,
          size: stats.size,
          type: path.extname(file).toLowerCase().includes('pdf') ? 'application/pdf' : 'image/jpeg',
          mtime: stats.mtime,
          source: 'storage'
        };
      }));
    });
  });

  const readUploads = new Promise<any[]>((resolve) => {
    fs.readdir(uploadDir, (err, files) => {
      if (err) resolve([]);
      resolve(files.map(file => {
        const stats = fs.statSync(path.join(uploadDir, file));
        // Strip the unique suffix for display if it matches our pattern (timestamp-random-)
        let displayName = file;
        const parts = file.split('-');
        if (parts.length >= 3 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
          displayName = parts.slice(2).join('-');
        }
        
        return {
          name: file,
          displayName: displayName,
          size: stats.size,
          type: path.extname(file).toLowerCase().includes('pdf') ? 'application/pdf' : 'image/jpeg',
          mtime: stats.mtime,
          source: 'uploads'
        };
      }));
    });
  });

  Promise.all([readStorage, readUploads]).then(([storageFiles, uploadFiles]) => {
    const allFiles = [...storageFiles, ...uploadFiles]
      .filter(f => f.name !== '.DS_Store' && !fs.lstatSync(path.join(f.source === 'storage' ? localKioskDir : uploadDir, f.name)).isDirectory())
      .sort((a, b) => new Date(b.mtime).getTime() - new Date(a.mtime).getTime());
    
    res.json(allFiles);
  });
});

// Serve local kiosk files for preview
app.use('/storage', express.static(localKioskDir));
app.use('/uploads', express.static(uploadDir));

// --- HARDWARE DETECTION (PI 4 SPECIFIC) ---

const USB_MOUNT_PATH = process.platform === 'linux' ? '/media/pi' : path.join(__dirname, 'usb_mock');
const BLUETOOTH_INBOX = process.platform === 'linux' ? '/home/pi/bluetooth' : path.join(__dirname, 'bluetooth_mock');

// Ensure mock dirs exist if not on Pi
[USB_MOUNT_PATH, BLUETOOTH_INBOX].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// 8. Detect USB Files
app.get("/api/hardware/usb", (req, res) => {
  // Check if any USB is mounted (look into USB_MOUNT_PATH subdirectories)
  fs.readdir(USB_MOUNT_PATH, (err, entries) => {
    if (err) return res.json({ connected: false, files: [] });
    
    let allFiles: any[] = [];
    entries.forEach(entry => {
      const entryPath = path.join(USB_MOUNT_PATH, entry);
      const isDir = fs.lstatSync(entryPath).isDirectory();
      
      if (isDir) {
        const files = fs.readdirSync(entryPath);
        files.forEach(f => {
          if (f.startsWith('.')) return;
          const stats = fs.statSync(path.join(entryPath, f));
          allFiles.push({
            name: f,
            path: path.join(entry, f),
            size: stats.size,
            drive: entry
          });
        });
      }
    });

    res.json({ 
      connected: entries.length > 0, 
      files: allFiles 
    });
  });
});

// 9. Bluetooth File Poll
app.get("/api/hardware/bluetooth", (req, res) => {
  fs.readdir(BLUETOOTH_INBOX, (err, files) => {
    if (err) return res.json({ status: 'off', files: [] });
    
    const bluetoothFiles = files.filter(f => !f.startsWith('.')).map(f => {
      const stats = fs.statSync(path.join(BLUETOOTH_INBOX, f));
      return { name: f, size: stats.size, receivedAt: stats.mtime };
    });

    res.json({ 
      status: 'active',
      pairingName: 'PASTELPRINT-B4C2',
      files: bluetoothFiles 
    });
  });
});

// API to serve hardware files
app.get("/api/hardware/file/:type/:drive/:name", (req, res) => {
    const { type, drive, name } = req.params;
    let base = type === 'usb' ? USB_MOUNT_PATH : BLUETOOTH_INBOX;
    const filePath = type === 'usb' ? path.join(base, drive, name) : path.join(base, name);
    
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).send('File not found');
    }
});

// 10. Hardware Simulation (Admin Only)
app.post("/api/admin/simulate-hardware", (req, res) => {
    const { action, type, filename } = req.body;
    
    if (action === 'plug_usb') {
        const drivePath = path.join(USB_MOUNT_PATH, 'KINGSTON_USB');
        if (!fs.existsSync(drivePath)) fs.mkdirSync(drivePath);
        fs.writeFileSync(path.join(drivePath, filename || 'Document_From_USB.pdf'), 'Mock PDF Content');
        return res.json({ success: true, message: 'USB plugged in with file' });
    }
    
    if (action === 'unplug_usb') {
        if (fs.existsSync(USB_MOUNT_PATH)) {
            // Be careful not to delete real media pi in prod, but for our app it's fine
            const drives = fs.readdirSync(USB_MOUNT_PATH);
            drives.forEach(d => {
                const p = path.join(USB_MOUNT_PATH, d);
                if (fs.lstatSync(p).isDirectory()) {
                    fs.rmSync(p, { recursive: true, force: true });
                }
            });
        }
        return res.json({ success: true, message: 'USB removed' });
    }

    if (action === 'send_bluetooth') {
        fs.writeFileSync(path.join(BLUETOOTH_INBOX, filename || 'Photo_From_Phone.jpg'), 'Mock Image Content');
        return res.json({ success: true, message: 'Bluetooth file received' });
    }

    res.status(400).json({ error: 'Unknown simulation action' });
});

// 11. Check for latest upload (Polling for kiosk)
app.get("/api/check-latest-upload", (req, res) => {
    fs.readdir(uploadDir, (err, files) => {
        if (err || files.length === 0) return res.json({ file: null });
        
        // Sort by creation time
        const sorted = files.map(file => {
            const stats = fs.statSync(path.join(uploadDir, file));
            return { name: file, mtime: stats.mtimeMs };
        }).sort((a, b) => b.mtime - a.mtime);

        res.json({ file: sorted[0] });
    });
});

// 1. Upload PDF
app.post("/api/upload", upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ 
    success: true, 
    fileId: req.file.filename,
    originalName: req.file.originalname 
  });
});


// 3. Reset Payment (For simulation/new transactions)
app.post("/api/reset-payment", (req, res) => {
  totalInserted = 0;
  res.json({ success: true });
});

// 4. Inject Pulse (For simulation from a debug panel or during dev)
app.post("/api/inject-pulse", (req, res) => {
  const { amount } = req.body;
  totalInserted += amount;
  res.json({ totalInserted });
});

// 5. Kiosk Info
app.get("/api/kiosk-info", (req, res) => {
  // In a real app, this would be your production URL or tunnel URL
  res.json({ 
    url: process.env.APP_URL || "http://localhost:3000",
    id: "KIOSK-001",
    status: "online"
  });
});

// 6. Generate Payment QR (Mock for QR Ph)
app.get("/api/generate-payment-qr", (req, res) => {
  const { amount } = req.query;
  // This would ideally return a base64 of a real QR Ph code
  // For demo, we just return a placeholder that the frontend might use OR just use the amount info.
  // In the real hardware kiosk, this might interact with a payment gateway.
  res.json({ 
    qr_path: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=PAYMENT_FOR_PHP_${amount}`
  });
});

// 7. Print & Dispense
app.post("/api/process-transaction", (req, res) => {
  const { fileId, totalCost, pages, copies, change } = req.body;
  
  if (totalInserted < totalCost) {
    return res.status(400).json({ error: 'Insufficient funds' });
  }

  const filePath = path.join(uploadDir, fileId);

  // TRIGGER EPSON L360 PRINT
  // In your real Pi, this runs standard CUPS command
  const printCommand = `lp -d Epson_L360 -o fit-to-page -n ${copies} ${filePath}`;
  console.log(`Executing: ${printCommand}`);
  
  // exec(printCommand, (error, stdout, stderr) => {
  //   if (error) console.error(`Print Error: ${error.message}`);
  // });

  // COMMAND ESP32 TO DISPENSE CHANGE
  if (hardwarePort && hardwarePort.isOpen) {
    hardwarePort.write(`DISPENSE:${change}\n`);
    // Also reset the internal counter after successful job
    setTimeout(() => {
        hardwarePort.write(`RESET\n`);
        totalInserted = 0;
    }, 1000);
    console.log(`Sent DISPENSE:${change} and RESET to hardware`);
  } else {
    // Logic: dispense 5s first, then 1s (Simulated)
    const p5 = Math.floor(change / 5);
    const p1 = change % 5;
    console.log(`[SIMULATION] Sending to ESP32: DISPENSE_5:${p5},DISPENSE_1:${p1}`);
  }

  res.json({ 
    success: true, 
    message: 'Print job sent successfully',
    dispensed: change
  });
});

// --- VITE MIDDLEWARE ---
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer();
