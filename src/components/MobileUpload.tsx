import { useState, useRef, ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  FileText, 
  CheckCircle2, 
  ArrowLeft, 
  Loader2, 
  Printer,
  X
} from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { KioskSettings } from '../types';

interface MobileUploadProps {
  settings: KioskSettings;
}

export default function MobileUpload({ settings }: MobileUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<'upload' | 'sending' | 'success'>('upload');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      if (selected.size > 20 * 1024 * 1024) {
        setError('File too large (max 20MB)');
        return;
      }
      setFile(selected);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setStep('sending');
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        setStep('success');
      } else {
        setError('Upload failed. Please try again.');
        setStep('upload');
      }
    } catch (err) {
      setError('Connection error. Check your signal.');
      setStep('upload');
    }
  };

  return (
    <div className="min-h-screen bg-[#f0f9f4] font-sans text-[#2d4f41] p-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border border-[#a7d7c5] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#74b49b] p-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="bg-white/20 p-2 rounded-lg">
                <Printer className="h-6 w-6" />
             </div>
             <div>
                <h1 className="font-black text-lg leading-tight uppercase tracking-tight">PastelPrint</h1>
                <p className="text-[10px] uppercase font-bold opacity-80 tracking-widest">Mobile Connect</p>
             </div>
          </div>
          <div className="bg-white/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest whitespace-nowrap">
             ID: {settings.kioskId.split('-')[1]}
          </div>
        </div>

        <div className="p-8 flex-1 flex flex-col">
          <AnimatePresence mode="wait">
            {step === 'upload' && (
              <motion.div 
                key="upload"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {!file ? (
                  <div className="text-center space-y-4">
                    <div className="p-12 border-4 border-dashed border-[#def2e6] rounded-3xl flex flex-col items-center gap-4 group hover:border-[#74b49b] transition-colors cursor-pointer"
                         onClick={() => fileInputRef.current?.click()}>
                      <div className="bg-[#f0f9f4] p-4 rounded-2xl text-[#74b49b]">
                        <Upload className="h-10 w-10" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-black text-[#2d4f41] uppercase tracking-tight">Select File to Print</p>
                        <p className="text-xs text-[#5c8a74]">PDF, JPG, or PNG (Max 20MB)</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-[#f0f9f4] p-4 rounded-2xl border border-[#a7d7c5] flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="bg-white p-2 rounded-lg text-[#74b49b]">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="flex flex-col truncate">
                          <span className="font-bold text-sm truncate leading-tight">{file.name}</span>
                          <span className="text-[10px] text-[#5c8a74] uppercase font-black uppercase">{(file.size / 1024).toFixed(1)} KB</span>
                        </div>
                      </div>
                      <button onClick={() => setFile(null)} className="text-[#5c8a74] hover:text-red-500">
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <Button 
                      className="w-full h-14 bg-[#74b49b] hover:bg-[#5c8a74] text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-lg shadow-[#74b49b]/20"
                      onClick={handleUpload}
                    >
                      Send to Kiosk
                    </Button>
                  </div>
                )}

                {error && (
                  <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-[10px] font-black uppercase tracking-widest text-center">
                    {error}
                  </div>
                )}

                <div className="bg-[#f0f9f4] p-4 rounded-2xl text-center space-y-1">
                  <p className="text-[10px] font-black text-[#5c8a74] uppercase tracking-widest">Pricing Notice</p>
                  <p className="text-[11px] text-[#2d4f41]">PHP 1.00 per page + ink usage. Final price calculated on kiosk screen.</p>
                </div>
              </motion.div>
            )}

            {step === 'sending' && (
              <motion.div 
                key="sending"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-12 flex flex-col items-center justify-center text-center gap-6"
              >
                <div className="relative">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                    className="w-24 h-24 border-4 border-[#def2e6] border-t-[#74b49b] rounded-full"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="h-8 w-8 text-[#74b49b] animate-spin" />
                  </div>
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-black uppercase tracking-tight">Sending File...</h2>
                  <p className="text-xs text-[#5c8a74]">Talking to Station {settings.kioskId.split('-')[1]} via bridge.</p>
                </div>
              </motion.div>
            )}

            {step === 'success' && (
              <motion.div 
                key="success"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-8 flex flex-col items-center justify-center text-center gap-8"
              >
                <div className="bg-green-100 p-6 rounded-full text-green-600 relative">
                  <motion.div 
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", damping: 12 }}
                  >
                    <CheckCircle2 className="h-20 w-20" />
                  </motion.div>
                  <motion.div 
                    animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.1, 0.3] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute inset-0 bg-green-400 rounded-full"
                  />
                </div>
                <div className="space-y-3">
                  <h2 className="text-2xl font-black uppercase tracking-tight">File Sent!</h2>
                  <p className="text-sm text-[#5c8a74] max-w-xs mx-auto">
                    Look at the <b>kiosk screen</b> now. Your file should appear automatically for preview.
                  </p>
                </div>
                
                <div className="w-full pt-4">
                  <Button 
                    variant="outline" 
                    className="w-full border-[#a7d7c5] text-[#5c8a74] font-black uppercase tracking-widest text-xs"
                    onClick={() => {
                      setFile(null);
                      setStep('upload');
                    }}
                  >
                    Send another file
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          onChange={handleFileChange}
          accept=".pdf,.jpg,.jpeg,.png"
        />

        <div className="bg-[#f0f9f4] p-4 text-center border-t border-[#a7d7c5]">
          <p className="text-[9px] uppercase tracking-widest font-black text-[#5c8a74] opacity-60">
            Powered by PastelPrint Kiosk Protocol v2.4
          </p>
        </div>
      </div>
    </div>
  );
}
