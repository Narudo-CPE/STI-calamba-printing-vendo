import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  QrCode, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Minus, 
  Check,
  CreditCard,
  FileText,
  Scan,
  Smartphone,
  Loader2,
  Banknote,
  CheckCircle2,
  AlertCircle,
  Bluetooth,
  Usb,
  Palmtree,
  CloudUpload
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { localStore } from '../lib/mockStore';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { analyzeImageDensity, analyzePdfDensity } from '../lib/pixelAnalyzer';
import { KioskSettings, PrintJob, PrintMode, PaperSize } from '../types';

interface UserKioskProps {
  settings: KioskSettings;
}

type Step = 'landing' | 'preview' | 'payment' | 'confirm' | 'success';

export default function UserKiosk({ settings }: UserKioskProps) {
  const [step, setStep] = useState<Step>('landing');
  const [file, setFile] = useState<File | null>(null);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [densities, setDensities] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(0);

  const togglePageSelection = (idx: number) => {
    const newSelected = new Set(selectedPages);
    if (newSelected.has(idx)) {
      newSelected.delete(idx);
    } else {
      newSelected.add(idx);
    }
    setSelectedPages(newSelected);
  };

  const selectAllPages = () => {
    setSelectedPages(new Set(previewUrls.map((_, i) => i)));
  };

  const deselectAllPages = () => {
    setSelectedPages(new Set());
  };
  const [copies, setCopies] = useState(1);
  const [collated, setCollated] = useState(true);
  const [printMode, setPrintMode] = useState<PrintMode>('grayscale');
  const [paperSize, setPaperSize] = useState<PaperSize>('a4');
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadMethod, setUploadMethod] = useState<'none' | 'file' | 'qr' | 'bluetooth' | 'usb'>('none');
  const [paymentMethod, setPaymentMethod] = useState<'coins' | 'bills' | 'qr' | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [receiptId, setReceiptId] = useState('');
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [fileId, setFileId] = useState<string | null>(null);
  const [insertedAmount, setInsertedAmount] = useState(0);

  const [isProcessing, setIsProcessing] = useState(false);
  const [kioskUrl, setKioskUrl] = useState<string | null>(null);
  const [qrLoaded, setQrLoaded] = useState(false);
  const [paymentQrPath, setPaymentQrPath] = useState<string | null>(null);
  const [localFiles, setLocalFiles] = useState<any[]>([]);
  const [usbFiles, setUsbFiles] = useState<any[]>([]);
  const [bluetoothFiles, setBluetoothFiles] = useState<any[]>([]);
  const [usbConnected, setUsbConnected] = useState(false);
  const [loadingLocal, setLoadingLocal] = useState(false);

  // Poll for hardware (USB/Bluetooth) updates
  useEffect(() => {
    let interval: any;
    if (uploadMethod === 'usb' || uploadMethod === 'bluetooth') {
      const endpoint = uploadMethod === 'usb' ? '/api/hardware/usb' : '/api/hardware/bluetooth';
      const poll = async () => {
        try {
          const res = await fetch(endpoint);
          const data = await res.json();
          if (uploadMethod === 'usb') {
            setUsbFiles(data.files || []);
            setUsbConnected(data.connected);
          } else {
            setBluetoothFiles(data.files || []);
          }
        } catch (e) {
          console.error("Hardware poll failed:", e);
        }
      };
      
      poll();
      interval = setInterval(poll, 3000);
    }
    return () => clearInterval(interval);
  }, [uploadMethod]);

  // Handle selecting hardware file (USB/Bluetooth)
  const handleSelectHardwareFile = async (name: string, drive: string = '') => {
    setAnalyzing(true);
    setStep('preview');
    
    try {
      const type = uploadMethod === 'usb' ? 'usb' : 'bluetooth';
      const url = `/api/hardware/file/${type}/${drive || 'none'}/${name}`;
      const response = await fetch(url);
      const blob = await response.blob();
      const mockFile = new File([blob], name, { type: name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg' });
      
      setFile(mockFile);
      setFileId(name);

      if (mockFile.type === 'application/pdf') {
        const result = await analyzePdfDensity(mockFile);
        setDensities(result.densities);
        setPreviewUrls(result.previews);
        setSelectedPages(new Set(result.densities.map((_, i) => i)));
      } else {
        const density = await analyzeImageDensity(mockFile);
        setDensities([density]);
        setPreviewUrls([URL.createObjectURL(mockFile)]);
        setSelectedPages(new Set([0]));
      }
    } catch (err) {
      console.error("Hardware file selection failed:", err);
    } finally {
      setAnalyzing(false);
    }
  };

  // Fetch local files from Pi 4 storage
  useEffect(() => {
    if (uploadMethod === 'file') {
      setLoadingLocal(true);
      fetch('/api/local-files')
        .then(res => res.json())
        .then(data => {
          setLocalFiles(data);
          setLoadingLocal(false);
        })
        .catch(err => {
          console.error("Failed to fetch local files:", err);
          setLoadingLocal(false);
        });
    }
  }, [uploadMethod]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch Payment QR Ph when step is payment and method is QR
  useEffect(() => {
    if (step === 'payment' && paymentMethod === 'qr') {
      const amount = calculateTotal();
      fetch(`/api/generate-payment-qr?amount=${amount}`)
        .then(res => res.json())
        .then(data => setPaymentQrPath(data.qr_path))
        .catch(err => console.error("QR Ph generation failed:", err));
    }
  }, [step, paymentMethod]);

  // Fetch Kiosk Public Info for QR
  useEffect(() => {
    const fetchInfo = async () => {
      try {
        const res = await fetch('/api/kiosk-info');
        const data = await res.json();
        setKioskUrl(`${data.url}?mode=mobile&kioskId=${settings.kioskId}`);
        setQrLoaded(true);
      } catch (err) {
        console.error("Failed to fetch kiosk info:", err);
      }
    };
    fetchInfo();
  }, []);

  // Poll for external uploads (from phone)
  useEffect(() => {
    let interval: NodeJS.Timeout;
    let lastSeenMtime = Date.now();

    if (step === 'landing') {
      interval = setInterval(async () => {
        try {
          const res = await fetch('/api/check-latest-upload');
          const data = await res.json();
          
          if (data.file && data.file.mtime > lastSeenMtime) {
             // New file detected!
             handleSelectExternalFile(data.file.name);
          }
        } catch (e) {}
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [step]);


  const handleSelectLocalFile = async (fileName: string, source: 'storage' | 'uploads' = 'storage') => {
    setAnalyzing(true);
    setStep('preview');
    setFile(null); // Clear manual file if any
    
    try {
      const endpoint = source === 'uploads' ? 'uploads' : 'storage';
      const response = await fetch(`/${endpoint}/${fileName}`);
      const blob = await response.blob();
      const mockFile = new File([blob], fileName, { type: fileName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg' });
      
      setFile(mockFile);
      setFileId(fileName);

      if (mockFile.type === 'application/pdf') {
        const result = await analyzePdfDensity(mockFile);
        setDensities(result.densities);
        setPreviewUrls(result.previews);
        setSelectedPages(new Set(result.densities.map((_, i) => i)));
      } else {
        const density = await analyzeImageDensity(mockFile);
        setDensities([density]);
        setPreviewUrls([URL.createObjectURL(mockFile)]);
        setSelectedPages(new Set([0]));
      }
    } catch (err) {
      console.error("Local file selection failed:", err);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSelectExternalFile = async (fileName: string) => {
    setAnalyzing(true);
    setStep('preview');
    setFile(null);
    
    try {
      const response = await fetch(`/uploads/${fileName}`);
      const blob = await response.blob();
      const mockFile = new File([blob], fileName, { type: fileName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg' });
      
      setFile(mockFile);
      setFileId(fileName);

      if (mockFile.type === 'application/pdf') {
        const result = await analyzePdfDensity(mockFile);
        setDensities(result.densities);
        setPreviewUrls(result.previews);
        setSelectedPages(new Set(result.densities.map((_, i) => i)));
      } else {
        const density = await analyzeImageDensity(mockFile);
        setDensities([density]);
        setPreviewUrls([URL.createObjectURL(mockFile)]);
        setSelectedPages(new Set([0]));
      }
    } catch (err) {
      console.error("External file selection failed:", err);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setAnalyzing(true);
      setStep('preview');
      setCurrentPage(0);

      try {
        // Upload to backend
        const formData = new FormData();
        formData.append('file', selectedFile);
        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData
        });
        const uploadData = await uploadRes.json();
        setFileId(uploadData.fileId);

        // Analysis logic (stays client-side for immediate visual)
        if (selectedFile.type === 'application/pdf') {
          const result = await analyzePdfDensity(selectedFile);
          setDensities(result.densities);
          setPreviewUrls(result.previews);
          setSelectedPages(new Set(result.previews.map((_, i) => i)));
        } else if (selectedFile.type.startsWith('image/')) {
          const density = await analyzeImageDensity(selectedFile);
          setDensities([density]);
          setPreviewUrls([URL.createObjectURL(selectedFile)]);
          setSelectedPages(new Set([0]));
        }
      } catch (err) {
        console.error("Analysis failed:", err);
      } finally {
        setAnalyzing(false);
      }
    }
  };

  const calculateTotal = () => {
    const rawTotal = getInkCost() + getPaperCost() + (settings.transactionFee || 0);
    // Round to nearest peso for cash payments to simplify physical change dispensing
    if (paymentMethod === 'coins' || paymentMethod === 'bills') {
      return Math.round(rawTotal);
    }
    return rawTotal;
  };

  const getInkCost = () => {
    const pagesList = Array.from(selectedPages);
    const inkRate = printMode === 'color' ? (settings.inkCostFullColor || 0) : (settings.inkCostFullBlack || 0);
    let total = 0;
    pagesList.forEach(idx => {
      total += (densities[idx] || 0) * inkRate;
    });
    return total * copies;
  };

  const getPaperCost = () => {
    const paperRate = paperSize === 'long' ? 1.50 : 1.00;
    return selectedPages.size * paperRate * copies;
  };

  const getPixelCount = () => {
    let totalDensity = 0;
    Array.from(selectedPages).forEach(idx => {
      totalDensity += (densities[idx] || 0);
    });
    return totalDensity * 8.7 * copies;
  };

  const getChangeDue = () => {
    const total = calculateTotal();
    return Math.max(0, insertedAmount - total);
  };

  const handlePayment = async () => {
    if (!paymentMethod || selectedPages.size === 0 || !fileId) return;

    const total = calculateTotal();
    const change = Math.max(0, insertedAmount - total);
    
    setIsProcessing(true);
    try {
      // 1. Send print command to Pi / ESP32
      const res = await fetch('/api/process-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileId,
          totalCost: total,
          pages: Array.from(selectedPages),
          copies,
          printMode,
          change
        })
      });

      if (!res.ok) throw new Error("Transaction failed");

      // 2. Save records
      const job = localStore.addJob({
        fileName: file?.name || 'document',
        fileUrl: fileId, // Use the server fileId
        fileType: file?.type || 'application/pdf',
        pages: selectedPages.size,
        copies,
        printMode,
        paperSize,
        collated,
        density: Array.from(selectedPages).map(i => densities[i]).reduce((a, b) => a + b, 0) / (selectedPages.size || 1),
        totalCost: total,
        status: 'paid',
        userId: 'kiosk-user',
        createdAt: Date.now()
      });

      localStore.addTransaction({
        printJobId: job.id,
        amount: total - settings.transactionFee,
        fee: settings.transactionFee,
        total,
        method: paymentMethod,
        timestamp: Date.now(),
        status: 'success'
      });

      setReceiptId(`TX-${Date.now().toString().slice(-6)}`);
      setStep('success');
      
      // Reset physical payment counter for next user
      await fetch('/api/reset-payment', { method: 'POST' });
    } catch (err) {
      console.error("Local save failed:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreviewUrls([]);
    setDensities([]);
    setStep('landing');
    setPaymentMethod(null);
    setConfirmed(false);
    setCopies(1);
    setIsCustomizing(false);
  };

  // Global poll for hardware credits to show balance everywhere
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch('/api/payment-status');
        if (response.ok) {
          const data = await response.json();
          setInsertedAmount(data.totalInserted);
        }
      } catch (error) {
        // Silent error for global poll
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="h-full w-full bg-transparent flex flex-col overflow-hidden relative">
      {/* Global Balance Badge */}
      <div className="absolute top-4 right-6 z-50 pointer-events-none">
        <motion.div 
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-white/90 backdrop-blur-md px-4 py-2 rounded-2xl shadow-xl border-2 border-[#74b49b] flex items-center gap-3"
        >
          <div className="p-1.5 bg-[#74b49b] rounded-lg text-white">
            <Banknote className="h-4 w-4" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[9px] font-black text-[#5c8a74] uppercase tracking-widest">Balance</span>
            <span className="text-sm font-black text-[#2d4f41]">₱{insertedAmount.toFixed(2)}</span>
          </div>
        </motion.div>
      </div>

      <div className="w-full h-full p-6 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
        {step === 'landing' && (
          <motion.div
            key="landing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-5xl h-full flex flex-col justify-center"
          >
            <AnimatePresence mode="wait">
              {uploadMethod === 'none' ? (
                <motion.div
                  key="selection"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="w-full"
                >
                  <div className="text-center mb-10">
                    <h1 className="text-4xl font-black text-[#2d4f41] mb-2 text-balance leading-tight">Welcome to PastelPrint</h1>
                    <p className="text-[#5c8a74] font-bold uppercase tracking-[0.2em] text-xs">Choose how you want to upload your files</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[
                      { id: 'usb', title: 'Flash Drive', icon: <Usb className="h-8 w-8" />, color: 'bg-blue-500', desc: 'Plug into USB port' },
                      { id: 'qr', title: 'Scan to Upload', icon: <QrCode className="h-8 w-8" />, color: 'bg-purple-500', desc: 'Secure phone sync' },
                      { id: 'bluetooth', title: 'Bluetooth', icon: <Bluetooth className="h-8 w-8" />, color: 'bg-green-500', desc: 'Pair & Send files' },
                      { id: 'file', title: 'Internal Storage', icon: <CloudUpload className="h-8 w-8" />, color: 'bg-orange-500', desc: 'Browse Pi 4 Files' },
                    ].map((m) => (
                      <Card 
                        key={m.id}
                        className="border-2 border-transparent bg-white shadow-sm transition-all cursor-pointer group hover:scale-[1.02] hover:border-[#74b49b] active:scale-95"
                        onClick={() => setUploadMethod(m.id as any)}
                      >
                        <CardContent className="flex flex-col items-center justify-center p-8 text-center h-full">
                          <div className={`h-16 w-16 rounded-2xl ${m.color} text-white flex items-center justify-center mb-4 shadow-lg group-hover:rotate-6 transition-transform`}>
                            {m.icon}
                          </div>
                          <h3 className="font-black text-[#2d4f41] mb-1">{m.title}</h3>
                          <p className="text-[10px] text-[#5c8a74] font-bold uppercase tracking-wider">{m.desc}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="method-view"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="w-full"
                >
                  <Card className="border-none shadow-2xl overflow-hidden bg-white/90 backdrop-blur-md max-w-4xl mx-auto border border-[#74b49b]/20">
                    <CardHeader className="bg-[#f0f9f4] border-b border-[#a7d7c5] p-6 flex flex-row items-center justify-between space-y-0">
                      <div className="flex items-center gap-4">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => setUploadMethod('none')}
                          className="rounded-full hover:bg-white text-[#5c8a74]"
                        >
                          <ChevronLeft className="h-6 w-6" />
                        </Button>
                        <div>
                          <CardTitle className="text-xl font-black uppercase tracking-tight">
                            {uploadMethod === 'usb' && 'USB Transfer'}
                            {uploadMethod === 'qr' && 'Smartphone Connect'}
                            {uploadMethod === 'bluetooth' && 'Bluetooth Pairing'}
                            {uploadMethod === 'file' && 'Kiosk Storage'}
                          </CardTitle>
                          <CardDescription className="text-[10px] uppercase font-black tracking-widest text-[#5c8a74]">
                            Follow the instructions to start printing
                          </CardDescription>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {uploadMethod === 'usb' && <Usb className="h-5 w-5 text-[#74b49b]" />}
                        {uploadMethod === 'qr' && <QrCode className="h-5 w-5 text-[#74b49b]" />}
                        {uploadMethod === 'bluetooth' && <Bluetooth className="h-5 w-5 text-[#74b49b]" />}
                        {uploadMethod === 'file' && <CloudUpload className="h-5 w-5 text-[#74b49b]" />}
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      {uploadMethod === 'usb' && (
                        <div className="p-12 flex flex-col items-center gap-8">
                           <div className="flex flex-col items-center gap-4 text-center">
                            <motion.div 
                              animate={usbConnected ? { scale: [1, 1.1, 1] } : { y: [0, -10, 0] }}
                              transition={{ repeat: Infinity, duration: 2 }}
                              className={`${usbConnected ? 'bg-[#74b49b]/20 text-[#74b49b]' : 'bg-blue-100 text-blue-600'} p-8 rounded-full transition-colors`}
                            >
                              <Usb className="h-16 w-16" />
                            </motion.div>
                            <div>
                              <h2 className="text-2xl font-black mb-1">
                                {usbConnected ? 'Flash Drive Ready' : 'Awaiting USB Connection'}
                              </h2>
                              <p className="text-[#5c8a74] max-w-sm mx-auto">
                                {usbConnected ? `${usbFiles.length} files found. Please select documents to print.` : 'Please insert your USB drive into the kiosk\'s front port (near the coin slot).'}
                              </p>
                            </div>
                           </div>

                          {!usbConnected ? (
                            <div className="bg-blue-50 px-8 py-4 rounded-full flex items-center gap-4 animate-pulse border border-blue-100">
                              <div className="w-3 h-3 bg-blue-500 rounded-full" />
                              <span className="text-sm font-black text-blue-600 uppercase tracking-widest leading-none">Scanning hardware ports...</span>
                            </div>
                          ) : (
                            <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#a7d7c5] shadow-inner overflow-hidden">
                              <div className="bg-[#f0f9f4] px-5 py-3 border-b border-[#a7d7c5] flex justify-between text-[11px] font-black text-[#5c8a74] uppercase tracking-widest">
                                <span>Contents of {usbFiles[0]?.drive || 'Removable Drive'}</span>
                                <span>Size</span>
                              </div>
                              <ScrollArea className="h-72">
                                <div className="divide-y divide-gray-50">
                                  {usbFiles.length > 0 ? (
                                    usbFiles.map((f, i) => (
                                      <button 
                                        key={i}
                                        onClick={() => handleSelectHardwareFile(f.name, f.drive)}
                                        className="w-full px-5 py-5 flex justify-between items-center hover:bg-[#f0f9f4] transition-colors group"
                                      >
                                        <div className="flex items-center gap-4">
                                          <div className={`p-2.5 rounded-xl ${f.name.toLowerCase().endsWith('.pdf') ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                                            <FileText className="h-5 w-5" />
                                          </div>
                                          <div className="flex flex-col items-start">
                                            <span className="text-base font-black text-[#2d4f41] group-hover:text-[#74b49b]">{f.name}</span>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase">{f.drive}</span>
                                          </div>
                                        </div>
                                        <span className="text-xs text-gray-400 font-mono font-bold">{(f.size / 1024).toFixed(1)} KB</span>
                                      </button>
                                    ))
                                  ) : (
                                    <div className="p-20 text-center flex flex-col items-center gap-4">
                                      <Palmtree className="h-12 w-12 text-gray-200" />
                                      <p className="text-xs font-black text-gray-300 uppercase tracking-widest italic">No printable files found (.pdf, .jpg, .png)</p>
                                    </div>
                                  )}
                                </div>
                              </ScrollArea>
                            </div>
                          )}

                          <Button 
                            onClick={() => fileInputRef.current?.click()} 
                            variant="ghost" 
                            className="text-[11px] uppercase font-black tracking-widest text-gray-400 hover:text-[#74b49b] hover:bg-transparent"
                          >
                            Trouble detecting? Tap to browse manually
                          </Button>
                        </div>
                      )}

                      {uploadMethod === 'qr' && (
                        <div className="p-16 flex flex-col md:flex-row items-center gap-12">
                          <div className="bg-white p-8 rounded-3xl shadow-xl border-4 border-[#f0f9f4] shrink-0">
                            {kioskUrl ? (
                              <QRCodeSVG value={kioskUrl} size={220} />
                            ) : (
                              <div className="w-[220px] h-[220px] flex flex-col items-center justify-center gap-4">
                                <Loader2 className="h-10 w-10 animate-spin text-[#74b49b]" />
                                <span className="text-xs font-black text-[#5c8a74] uppercase tracking-widest">Generating Tunnel...</span>
                              </div>
                            )}
                          </div>
                          <div className="text-center md:text-left space-y-4">
                            <h2 className="text-3xl font-black text-[#2d4f41] leading-tight">Fast Mobile Upload</h2>
                            <p className="text-[#5c8a74] text-lg">Scan this secure code with your phone to pick files from your <b>Gallery</b> or <b>Storage</b>.</p>
                            <div className="flex flex-wrap gap-3 justify-center md:justify-start pt-2">
                              <span className="bg-[#def2e6] text-[#74b49b] px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-widest shadow-sm">No App Needed</span>
                              <span className="bg-[#def2e6] text-[#74b49b] px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-widest shadow-sm">Encrypted Connection</span>
                            </div>
                            <div className="pt-6 border-t border-gray-100 flex items-center gap-3">
                               <div className="h-2 w-2 bg-[#74b49b] rounded-full animate-pulse" />
                               <span className="text-[10px] font-black text-[#5c8a74] uppercase tracking-widest">Waiting for phone signal...</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {uploadMethod === 'bluetooth' && (
                        <div className="p-12 flex flex-col items-center gap-8">
                           <div className="relative">
                            <motion.div 
                              animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.1, 0.3] }}
                              transition={{ repeat: Infinity, duration: 2 }}
                              className="absolute inset-0 bg-green-100 rounded-full" 
                            />
                            <div className="relative bg-green-100 p-8 rounded-full border-4 border-white shadow-lg">
                              <Bluetooth className="h-16 w-16 text-green-600" />
                            </div>
                           </div>
                           <div className="text-center space-y-2">
                            <h2 className="text-2xl font-black text-[#2d4f41] uppercase tracking-tight">Bluetooth Pairing Ready</h2>
                            <p className="text-[#5c8a74] text-lg">Enable Bluetooth on your device to send files.</p>
                          </div>
                          
                          <div className="bg-green-600 p-6 rounded-2xl w-full max-w-sm shadow-xl shadow-green-600/20">
                            <p className="text-[11px] font-black text-white/70 text-center uppercase tracking-widest mb-2">Device Name to Pair</p>
                            <p className="text-xl font-black text-center text-white tracking-widest">PASTELPRINT-B4C2</p>
                          </div>

                          <div className="w-full max-w-2xl mt-4">
                            <div className="bg-white rounded-2xl border-2 border-green-50 shadow-sm overflow-hidden">
                               <div className="bg-green-50/50 px-5 py-3 border-b border-green-50 text-[11px] font-black text-green-600 uppercase tracking-widest">
                                Received Files Queue
                               </div>
                               <ScrollArea className="h-60">
                                  <div className="divide-y divide-gray-50">
                                    {bluetoothFiles.length > 0 ? (
                                      bluetoothFiles.map((f, i) => (
                                        <button 
                                          key={i}
                                          onClick={() => handleSelectHardwareFile(f.name)}
                                          className="w-full px-5 py-5 flex justify-between items-center hover:bg-green-50/30 transition-colors group"
                                        >
                                          <div className="flex items-center gap-4">
                                            <div className="p-2.5 bg-green-100 rounded-xl">
                                              <FileText className="h-5 w-5 text-green-600" />
                                            </div>
                                            <span className="text-base font-black text-gray-700">{f.name}</span>
                                          </div>
                                          <div className="flex items-center gap-6">
                                            <span className="text-[11px] text-gray-400 font-mono font-bold">{(f.size / 1024).toFixed(1)} KB</span>
                                            <Button size="sm" className="h-9 px-6 text-[10px] bg-green-600 hover:bg-green-700 font-black rounded-lg uppercase tracking-widest">USE FILE</Button>
                                          </div>
                                        </button>
                                      ))
                                    ) : (
                                      <div className="p-16 text-center flex flex-col items-center gap-4">
                                        <Loader2 className="h-8 w-8 animate-spin text-green-200" />
                                        <p className="text-[11px] font-black text-gray-300 uppercase tracking-widest italic">Awaiting incoming file transfer...</p>
                                      </div>
                                    )}
                                  </div>
                               </ScrollArea>
                            </div>
                          </div>
                        </div>
                      )}

                      {uploadMethod === 'file' && (
                        <div className="p-12 flex flex-col items-center">
                          {loadingLocal ? (
                            <div className="flex flex-col items-center gap-5 py-20">
                              <div className="relative">
                                <Loader2 className="h-14 w-14 animate-spin text-[#74b49b]" />
                              </div>
                              <span className="text-sm font-black text-[#5c8a74] uppercase tracking-widest animate-pulse">Accessing Secure Storage...</span>
                            </div>
                          ) : (
                            <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#a7d7c5] shadow-inner overflow-hidden">
                              <div className="bg-gray-50 px-5 py-3 border-b border-gray-100 flex justify-between text-[11px] font-black text-[#5c8a74] uppercase tracking-widest">
                                <span>Recent System Files</span>
                                <span>Memory Size</span>
                              </div>
                              <ScrollArea className="h-80">
                                <div className="divide-y divide-gray-50">
                                  {localFiles.length > 0 ? (
                                    localFiles.map((f, i) => (
                                      <button 
                                        key={f.name}
                                        onClick={() => handleSelectLocalFile(f.name, f.source)}
                                        className="w-full px-5 py-5 flex justify-between items-center hover:bg-[#f0f9f4] transition-colors group"
                                      >
                                        <div className="flex items-center gap-4">
                                          <div className={`p-2.5 rounded-xl ${f.type.includes('pdf') ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                                            <FileText className="h-5 w-5" />
                                          </div>
                                          <div className="flex flex-col items-start">
                                            <span className="text-base font-black text-[#2d4f41] group-hover:text-[#74b49b] truncate max-w-[200px]">{f.displayName || f.name}</span>
                                            {f.source === 'uploads' && (
                                              <span className="text-[9px] font-black text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded leading-none uppercase tracking-tighter">Temporal File • Auto-deletes soon</span>
                                            )}
                                          </div>
                                        </div>
                                        <span className="text-xs text-gray-400 font-mono font-bold">{(f.size / 1024).toFixed(1)} KB</span>
                                      </button>
                                    ))
                                  ) : (
                                    <div className="p-24 text-center flex flex-col items-center gap-4">
                                      <Palmtree className="h-12 w-12 text-gray-200" />
                                      <p className="text-xs font-black text-gray-300 uppercase tracking-widest italic">No cached files found in local partition</p>
                                    </div>
                                  )}
                                </div>
                              </ScrollArea>
                              <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-center">
                                <Button 
                                  variant="outline" 
                                  size="lg" 
                                  onClick={() => fileInputRef.current?.click()}
                                  className="text-[11px] h-12 px-10 font-black border-[#74b49b] text-[#74b49b] bg-white uppercase tracking-widest hover:bg-[#74b49b] hover:text-white transition-all shadow-md active:scale-95"
                                >
                                  + Browse SD Card Reader
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="application/pdf,image/*"
              onChange={handleFileUpload}
            />
          </motion.div>
        )}

        {step === 'preview' && (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full h-full flex flex-col gap-4 overflow-hidden"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 h-full overflow-hidden pb-4">
              {/* Left: File Preview (8 columns) */}
              <section className="md:col-span-8 flex flex-col gap-4 h-full min-h-0">
                <div className="bg-white rounded-xl border border-[#a7d7c5] flex flex-col shadow-sm overflow-hidden h-full">
                  <div className="p-4 border-b border-[#f0f9f4] flex justify-between items-center bg-white z-20 shadow-sm shrink-0">
                    <div className="flex flex-col">
                      <span className="text-sm font-black flex items-center gap-2">
                        <FileText className="h-5 w-5 text-[#74b49b]" /> 
                        {file?.name}
                      </span>
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest px-7">
                        {selectedPages.size} of {densities.length} pages selected
                      </span>
                    </div>
                    {isCustomizing && (
                      <div className="flex gap-2">
                         <Button variant="ghost" size="sm" onClick={selectAllPages} className="text-[10px] font-black uppercase text-[#74b49b] hover:bg-[#def2e6]">All</Button>
                         <Button variant="ghost" size="sm" onClick={deselectAllPages} className="text-[10px] font-black uppercase text-red-400 hover:bg-red-50">None</Button>
                      </div>
                    )}
                  </div>
                  
                  <ScrollArea className="flex-1 bg-gray-100 min-h-0">
                    <div className="p-8 flex flex-col items-center gap-12">
                      {analyzing ? (
                        <div className="py-40 flex flex-col items-center justify-center gap-3">
                          <div className="relative">
                            <Loader2 className="h-10 w-10 animate-spin text-[#74b49b]" />
                            <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black">{Math.round((previewUrls.length / (densities.length || 1)) * 100)}%</div>
                          </div>
                          <p className="text-sm font-bold text-[#5c8a74] animate-pulse uppercase tracking-tighter">Scanning Document Content...</p>
                        </div>
                      ) : (
                        <>
                          {previewUrls.map((url, idx) => (
                            <motion.div
                              key={idx}
                              initial={{ opacity: 0, y: 20 }}
                              whileInView={{ opacity: 1, y: 0 }}
                              viewport={{ once: true }}
                              className={`relative group w-full flex justify-center transition-all duration-300 ${isCustomizing ? 'cursor-pointer' : 'cursor-default'} ${selectedPages.has(idx) || !isCustomizing ? 'scale-100' : 'opacity-40 grayscale scale-[0.98]'}`}
                              id={`page-${idx}`}
                              onClick={() => isCustomizing && togglePageSelection(idx)}
                            >
                              {isCustomizing && (
                                <div className={`absolute -top-4 -left-4 z-10 w-10 h-10 rounded-full flex items-center justify-center border-4 border-white shadow-lg transition-colors ${selectedPages.has(idx) ? 'bg-[#74b49b] text-white' : 'bg-gray-300 text-gray-500'}`}>
                                  {selectedPages.has(idx) ? <CheckCircle2 className="h-6 w-6" /> : <div className="text-xs font-black">OFF</div>}
                                </div>
                              )}
                              <img 
                                src={url} 
                                className={`w-full max-w-full rounded shadow-[0_20px_50px_rgba(0,0,0,0.15)] border-[12px] border-white transition-all duration-300 ${selectedPages.has(idx) ? 'ring-8 ring-[#74b49b]/20' : ''}`} 
                                alt={`Page ${idx + 1}`}
                              />
                              <div className="absolute top-4 right-4 bg-black/60 text-white text-[10px] px-3 py-1.5 rounded-full font-black backdrop-blur-md border border-white/20 shadow-lg group-hover:bg-[#74b49b] transition-colors">
                                PAGE {idx + 1}
                              </div>
                              
                              {!selectedPages.has(idx) && (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/5 rounded-xl pointer-events-none">
                                  <span className="bg-white/80 backdrop-blur-md px-4 py-2 rounded-full text-xs font-black text-gray-400 uppercase tracking-widest shadow-sm">Excluded from print</span>
                                </div>
                              )}
                            </motion.div>
                          ))}
                        </>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </section>

              {/* Right: Settings & Order Summary (4 columns) */}
              <section className="md:col-span-4 flex flex-col gap-6 h-full overflow-y-auto pb-10 pr-2 min-h-0">
                {/* Print Configuration Card */}
                <div className="bg-white p-5 rounded-xl border border-[#a7d7c5] shadow-sm flex flex-col gap-5">
                  <h3 className="text-xs font-bold text-[#5c8a74] uppercase tracking-widest">Order Settings</h3>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Copies</span>
                      <div className="flex items-center border border-[#a7d7c5] rounded-lg overflow-hidden bg-[#f0f9f4]/30">
                        <button 
                          className="w-10 h-10 flex border-r border-[#a7d7c5] items-center justify-center font-bold hover:bg-white"
                          onClick={() => {
                            setCopies(Math.max(1, copies - 1));
                          }}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-10 text-center font-bold">{copies}</span>
                        <button 
                          className="w-10 h-10 border-l border-[#a7d7c5] flex items-center justify-center font-bold hover:bg-white"
                          onClick={() => {
                            setCopies(copies + 1);
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-3">
                       <span className="text-sm font-medium">Paper Size</span>
                       <div className="grid grid-cols-3 gap-2">
                          {(['a4', 'short', 'long'] as PaperSize[]).map((size) => (
                            <button 
                              key={size}
                              onClick={() => setPaperSize(size)}
                              className={`px-2 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
                                paperSize === size
                                ? 'bg-[#74b49b] text-white border-[#74b49b] shadow-md' 
                                : 'bg-[#f0f9f4]/30 text-[#5c8a74] border-[#a7d7c5] hover:bg-white'
                              }`}
                            >
                               {size === 'long' ? 'Long' : size === 'short' ? 'Short' : 'A4'}
                            </button>
                          ))}
                       </div>
                       <p className="text-[9px] text-[#5c8a74] uppercase font-bold text-center tracking-tighter italic">
                        {paperSize === 'long' ? '★ Long (8.5x13) costs ₱1.50 per page' : `★ ${paperSize.toUpperCase()} costs ₱1.00 per page`}
                       </p>
                    </div>

                    <div className="flex justify-between items-center pr-2">
                       <span className="text-sm font-medium">Collated</span>
                       <button 
                        onClick={() => setCollated(!collated)}
                        className={`w-10 h-5 rounded-full p-1 transition-colors ${collated ? 'bg-[#74b49b]' : 'bg-gray-200'}`}
                       >
                         <div className={`bg-white w-3 h-3 rounded-full transition-transform ${collated ? 'translate-x-5' : 'translate-x-0'}`} />
                       </button>
                    </div>

                    <Separator className="bg-[#a7d7c5]/30 my-1" />
                    
                    <div className="flex flex-col gap-3">
                       <span className="text-sm font-medium">Print Mode</span>
                       <div className="grid grid-cols-2 gap-2">
                          <button 
                            onClick={() => setPrintMode('grayscale')}
                            className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
                              printMode === 'grayscale' 
                              ? 'bg-[#74b49b] text-white border-[#74b49b] shadow-md' 
                              : 'bg-[#f0f9f4]/30 text-[#5c8a74] border-[#a7d7c5] hover:bg-white'
                            }`}
                          >
                             Greyscale
                          </button>
                          <button 
                            onClick={() => setPrintMode('color')}
                            className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
                              printMode === 'color' 
                              ? 'bg-[#74b49b] text-white border-[#74b49b] shadow-md' 
                              : 'bg-[#f0f9f4]/30 text-[#5c8a74] border-[#a7d7c5] hover:bg-white'
                            }`}
                          >
                             Colored
                          </button>
                       </div>
                       <p className="text-[9px] text-[#5c8a74] uppercase font-bold text-center tracking-tighter italic">
                        {printMode === 'grayscale' ? '★ Grayscale is PHP 2.00 cheaper per page' : '★ High Fidelity Full Color mode'}
                       </p>
                    </div>
                  </div>

                {/* Print Summary Card */}
                <div className="bg-[#fbfcfa] p-5 rounded-xl border border-dashed border-[#a7d7c5] shadow-inner flex flex-col gap-4">
                  <div>
                    <h3 className="text-xs font-bold text-[#5c8a74] uppercase tracking-widest mb-4">Print Summary</h3>
                    <div className="space-y-2 text-[11px] font-mono">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Pages:</span>
                        <span className="font-bold">{selectedPages.size} Item(s)</span>
                      </div>
                      <div className="flex justify-between items-center pt-3 border-t border-[#a7d7c5]/20">
                        <span className="text-sm font-black text-[#2d4f41]">Est. Total</span>
                        <span className="text-2xl font-black text-[#74b49b]">₱{calculateTotal().toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button 
                      variant={isCustomizing ? "default" : "outline"}
                      className={`font-black w-full h-12 uppercase tracking-widest text-[10px] h-12 px-6 ${
                        isCustomizing ? 'bg-[#74b49b] hover:bg-[#5c8a74] text-white border-none' : 'border-[#74b49b] text-[#74b49b] hover:bg-[#def2e6]'
                      }`}
                      onClick={() => setIsCustomizing(!isCustomizing)}
                    >
                        {isCustomizing ? 'SAVE SELECTION' : 'CUSTOMIZE PAGES'}
                    </Button>

                    <Button 
                      className={`font-black w-full h-14 shadow-lg text-lg rounded-xl transition-all ${
                        selectedPages.size > 0 
                        ? 'bg-[#2d4f41] hover:bg-black text-white scale-[1.02] active:scale-95' 
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                      disabled={selectedPages.size === 0}
                      onClick={() => {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                        setStep('payment');
                      }}
                    >
                      PROCEED TO PAYMENT
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        )}

        {step === 'payment' && (
          <motion.div
            key="payment"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-2xl bg-white border border-[#a7d7c5] rounded-2xl shadow-xl overflow-hidden flex flex-col"
          >
            <div className="bg-[#f0f9f4] p-6 border-b border-[#a7d7c5] flex justify-between items-center shrink-0">
               <div className="flex items-center gap-4">
                  <Button variant="ghost" size="icon" onClick={() => setStep('preview')} className="rounded-full hover:bg-white text-[#5c8a74]">
                    <ChevronLeft className="h-6 w-6" />
                  </Button>
                  <h2 className="text-2xl font-black tracking-tight">Choose Method</h2>
               </div>
               <div className="text-right">
                  <p className="text-[10px] text-[#5c8a74] uppercase font-bold">Total Payable</p>
                  <p className="text-2xl font-black">₱{calculateTotal().toFixed(2)}</p>
               </div>
            </div>

            <div className="bg-[#74b49b] p-10">
               {/* Simulation Pulse Button (DEBUG ONLY) */}
               <div className="mb-4 flex gap-2">
                 <button 
                  onClick={() => fetch('/api/inject-pulse', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({amount: 5}) })}
                  className="px-2 py-1 bg-white/20 text-[8px] text-white rounded"
                 >+₱5 SIM</button>
                 <button 
                  onClick={() => fetch('/api/inject-pulse', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({amount: 20}) })}
                  className="px-2 py-1 bg-white/20 text-[8px] text-white rounded"
                 >+₱20 SIM</button>
               </div>

               <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  {[
                    { id: 'coins', label: 'Coins', icon: <Banknote className="h-6 w-6" /> },
                    { id: 'bills', label: 'Bills', icon: <CreditCard className="h-6 w-6" /> },
                    { id: 'qr', label: 'Digital', icon: <Smartphone className="h-6 w-6" /> },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setPaymentMethod(m.id as any)}
                      className={`flex flex-col items-center justify-center p-6 rounded-xl border-4 transition-all ${
                        paymentMethod === m.id 
                        ? 'bg-white text-[#74b49b] border-white scale-105 shadow-2xl' 
                        : 'bg-[#5c8a74]/30 border-transparent hover:bg-[#5c8a74]/50 text-white'
                      }`}
                    >
                      <span className="mb-3">{m.icon}</span>
                      <span className="text-xs font-black uppercase tracking-widest">{m.label}</span>
                    </button>
                  ))}
               </div>

                {paymentMethod === 'qr' && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }} 
                    animate={{ opacity: 1, scale: 1 }} 
                    className="mt-8 bg-white/10 p-6 rounded-xl border border-white/20 backdrop-blur-md flex items-center gap-6"
                  >
                    <div className="bg-white p-2 rounded shadow-lg relative min-w-[80px] min-h-[80px] flex items-center justify-center">
                      {paymentQrPath ? (
                        <img src={paymentQrPath} alt="QR Ph Payment" className="w-[80px] h-[80px]" />
                      ) : (
                        <Loader2 className="h-6 w-6 animate-spin text-[#74b49b]" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-black text-white/80 uppercase tracking-widest mb-1">Scan to Pay (QR Ph)</p>
                      <p className="text-xl font-bold text-white">GCash, Maya, or any Banking App</p>
                    </div>
                  </motion.div>
                )}

               <div className="mt-8 bg-black/10 p-5 rounded-xl text-white">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-black uppercase opacity-60">Physical Cash Inserted</span>
                    <span className="text-2xl font-black">₱{insertedAmount.toFixed(2)}</span>
                  </div>
                  {getChangeDue() > 0 && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="flex justify-between items-center mb-2 pt-2 border-t border-white/10"
                    >
                      <span className="text-[10px] font-black uppercase text-blue-200 tracking-widest">Change to Receive</span>
                      <span className="text-lg font-black text-blue-200">₱{getChangeDue().toFixed(2)}</span>
                    </motion.div>
                  )}
                  <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                    <motion.div 
                      className="bg-white h-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (insertedAmount / calculateTotal()) * 100)}%` }}
                    />
                  </div>
               </div>

               <Button 
                className={`w-full mt-6 h-16 text-lg font-black rounded-xl transition-all ${
                  paymentMethod && (paymentMethod === 'qr' || insertedAmount >= calculateTotal()) 
                  ? 'bg-white text-[#74b49b] hover:bg-[#def2e6] shadow-xl' 
                  : 'bg-white/20 text-white/40 cursor-not-allowed'
                }`}
                disabled={!paymentMethod || (paymentMethod !== 'qr' && insertedAmount < calculateTotal())}
                onClick={() => setStep('confirm')}
               >
                 {paymentMethod !== 'qr' && insertedAmount < calculateTotal() 
                   ? `INSERT ₱${(calculateTotal() - insertedAmount).toFixed(2)} MORE` 
                   : 'REVIEW FINAL ORDER'}
               </Button>
            </div>
          </motion.div>
        )}

        {step === 'confirm' && (
          <motion.div
            key="confirm"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-5xl bg-white border border-[#a7d7c5] rounded-2xl shadow-xl overflow-hidden flex flex-col md:flex-row"
          >
            {/* Left side: Confirmation Preview (Scrollable Grid) */}
            <div className="flex-1 p-8 bg-gray-50 border-r border-[#a7d7c5]">
               <div className="flex items-center gap-3 mb-6">
                 <div className="p-2 bg-[#74b49b] rounded-lg">
                    <Scan className="h-5 w-5 text-white" />
                 </div>
                 <h2 className="text-xl font-black text-[#2d4f41]">Verify Selected Pages</h2>
               </div>

                <ScrollArea className="h-[60vh] pr-4">
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 pb-20">
                     {Array.from(selectedPages).sort((a: number, b: number) => a - b).map((idx) => (
                       <div key={idx} className="relative group">
                         <img 
                           src={previewUrls[idx]} 
                           className="w-full rounded border-2 border-white shadow-md transition-transform group-hover:scale-[1.03]" 
                           alt={`Page ${Number(idx) + 1}`}
                         />
                         <div className="absolute top-2 right-2 bg-[#2d4f41] text-white text-[9px] font-black px-2 py-1 rounded">
                           PAGE {Number(idx) + 1}
                         </div>
                       </div>
                     ))}
                  </div>
                </ScrollArea>
            </div>

            {/* Right side: Final Review & Checkout */}
            <div className="w-full md:w-[380px] p-8 flex flex-col bg-white">
               <div className="flex-1">
                  <h3 className="text-xs font-black text-[#5c8a74] uppercase tracking-widest mb-6">Final Order Review</h3>
                  
                  <div className="space-y-4 mb-8">
                     <div className="bg-[#f0f9f4] p-4 rounded-xl border border-[#a7d7c5]/50">
                        <p className="text-[10px] font-black text-[#5c8a74] uppercase tracking-widest mb-2">Print Job Details</p>
                        <div className="flex justify-between text-sm font-bold text-[#2d4f41]">
                           <span>{selectedPages.size} Selective Page(s)</span>
                           <span>×{copies} Copies</span>
                        </div>
                        <p className="text-[10px] font-bold text-[#74b49b] mt-1 italic uppercase flex justify-between">
                          <span>Size: {paperSize === 'long' ? '8.5x13' : paperSize.toUpperCase()}</span>
                          <span>{collated ? 'Collated' : 'Uncollated'}</span>
                        </p>
                     </div>

                     <div className="space-y-3 px-1">
                        <div className="flex justify-between text-[11px] font-mono">
                           <span className="text-gray-400 uppercase">Paper Cost ({selectedPages.size} sheets)</span>
                           <span className="font-bold">₱{getPaperCost().toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] font-mono">
                           <span className="text-gray-400 uppercase">Ink Consumption ({printMode})</span>
                           <span className="font-bold text-blue-600">₱{getInkCost().toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] font-mono">
                           <span className="text-gray-400 uppercase tracking-tighter">Convenience Fee</span>
                           <span className="font-bold">₱{settings.transactionFee.toFixed(2)}</span>
                        </div>
                        <Separator className="my-2" />
                        <div className="flex justify-between items-center py-2">
                           <span className="text-sm font-black text-[#2d4f41]">TOTAL DUE</span>
                           <span className="text-3xl font-black text-[#74b49b] tracking-tighter">₱{calculateTotal().toFixed(2)}</span>
                        </div>
                     </div>

                     <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-xl flex gap-3">
                        <AlertCircle className="h-5 w-5 text-yellow-600 shrink-0" />
                        <p className="text-[11px] text-yellow-800 leading-tight">
                           <b>Are these the correct pages?</b> Once the printing process begins, it cannot be canceled or refunded.
                        </p>
                     </div>
                  </div>
               </div>

               <div className="flex flex-col gap-4 mt-auto">
                  <div 
                    onClick={() => setConfirmed(!confirmed)}
                    className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      confirmed 
                      ? 'bg-[#f0f9f4] border-[#74b49b]' 
                      : 'bg-red-50 border-red-100 hover:border-red-200'
                    }`}
                  >
                    <div className={`mt-0.5 h-5 w-5 rounded border-2 flex items-center justify-center transition-colors ${
                      confirmed ? 'bg-[#74b49b] border-[#74b49b]' : 'bg-white border-red-300'
                    }`}>
                      {confirmed && <span className="text-white text-[10px] font-black">✓</span>}
                    </div>
                    <div className="flex-1">
                      <p className={`text-[11px] font-black leading-tight uppercase tracking-tight ${confirmed ? 'text-[#2d4f41]' : 'text-red-600'}`}>
                        I have verified the pages and settings
                      </p>
                      <p className="text-[9px] text-[#5c8a74] font-bold mt-0.5 uppercase">
                        I understand that prints are final and non-refundable.
                      </p>
                    </div>
                  </div>

                  <Button 
                    className={`w-full h-16 text-white text-lg font-black rounded-xl shadow-xl transition-all active:scale-95 ${
                      confirmed && !isProcessing 
                      ? 'bg-[#2d4f41] hover:bg-black' 
                      : 'bg-gray-300 cursor-not-allowed opacity-50'
                    }`}
                    disabled={isProcessing || !confirmed}
                    onClick={handlePayment}
                  >
                    {isProcessing ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      'CONFIRM & PRINT NOW'
                    )}
                  </Button>
                  <Button 
                    variant="ghost" 
                    className="w-full h-12 text-[#5c8a74] font-bold uppercase tracking-widest text-[10px]"
                    onClick={() => {
                      setStep('preview');
                      setConfirmed(false);
                    }}
                  >
                    Go Back to Settings
                  </Button>
               </div>
            </div>
          </motion.div>
        )}

        {step === 'success' && (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
             className="w-full max-w-lg"
          >
            <Card className="border-none shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary to-accent" />
              <CardContent className="flex flex-col items-center pt-12 pb-8">
                <div className="h-24 w-24 rounded-full bg-green-100 flex items-center justify-center mb-6">
                  <CheckCircle2 className="h-12 w-12 text-green-600" />
                </div>
                <h2 className="text-3xl font-black mb-2">Payment Success!</h2>
                <p className="text-muted-foreground mb-8">Your printing job has been added to queue.</p>
                
                <div className="w-full bg-[#fbfcfa] rounded-xl p-8 border border-dashed border-[#a7d7c5] flex flex-col gap-3 font-mono shadow-inner">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] uppercase text-[#5c8a74] font-black tracking-widest">Transaction Record</span>
                    <span className="text-[10px] font-black bg-[#def2e6] px-2 py-0.5 rounded border border-[#a7d7c5]">{receiptId}</span>
                  </div>
                  
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#5c8a74]">Document:</span>
                      <span className="text-right truncate max-w-[150px] font-bold">{file?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5c8a74]">Paper ({paperSize === 'long' ? '8.5x13 - ₱1.50' : paperSize.toUpperCase() + ' - ₱1.00'}):</span>
                      <span className="font-bold">₱{getPaperCost().toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5c8a74]">Ink Consumption:</span>
                      <span className="font-bold text-blue-600">₱{getInkCost().toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5c8a74]">Print Mode:</span>
                      <span className="font-bold uppercase text-[9px] px-2 py-0.5 bg-gray-100 rounded">{printMode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5c8a74]">Total Non-White Pixels (Est):</span>
                      <span className="font-bold text-blue-600">{getPixelCount().toFixed(2)} Million</span>
                    </div>
                  </div>

                  <Separator className="bg-[#a7d7c5]/30 my-1" />
                  
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#5c8a74]">Print Subtotal:</span>
                      <span className="font-bold italic">₱{((calculateTotal() - settings.transactionFee)).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5c8a74]">Kiosk Service Fee:</span>
                      <span className="font-bold italic">₱{settings.transactionFee.toFixed(2)}</span>
                    </div>
                    {getChangeDue() > 0 && (
                      <div className="flex justify-between bg-blue-50/50 -mx-2 px-2 py-1 rounded border border-blue-100/50 my-1">
                        <span className="text-blue-700 font-bold uppercase text-[9px] tracking-widest flex items-center">
                          Change Returned:
                        </span>
                        <span className="font-black text-blue-700">₱{getChangeDue().toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center bg-[#def2e6] -mx-8 px-8 py-3 my-2 border-y border-[#a7d7c5]/50">
                      <span className="text-sm font-black uppercase text-[#2d4f41]">Total Paid:</span>
                      <span className="text-2xl font-black text-[#2d4f41]">₱{calculateTotal().toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="mt-2 text-center">
                    <p className="text-[9px] text-[#5c8a74] uppercase font-bold tracking-tighter">Paid via {paymentMethod?.toUpperCase()} • {new Date().toLocaleTimeString()}</p>
                  </div>
                </div>

                <div className="mt-12 w-full grid grid-cols-2 gap-4">
                  <Button variant="outline" className="h-12" onClick={reset}>
                    Close
                  </Button>
                  <Button className="h-12" onClick={() => window.print()}>
                    Download Receipt
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}

function CreditsIcon(props: any) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      {...props}
    >
      <circle cx="8" cy="8" r="6" />
      <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
      <path d="M7 6h1v4" />
      <path d="m16.71 13.88.07.41a.5.5 0 0 0 .39.39l.41.07a.5.5 0 0 0 .39-.39l.07-.41a.5.5 0 0 0 .39-.39l.41-.07a.5.5 0 0 0 .39-.39l-.07-.41a.5.5 0 0 0-.39-.39l-.41-.07a.5.5 0 0 0-.39.39l-.07.41a.5.5 0 0 0-.39.39l-.41.07a.5.5 0 0 0-.39.39Z" />
    </svg>
  );
}
