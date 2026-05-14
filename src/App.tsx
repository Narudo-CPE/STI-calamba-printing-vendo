/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Printer, 
  Settings, 
  History, 
  LayoutDashboard, 
  Upload, 
  QrCode, 
  Wifi,
  Coins,
  Banknote,
  Navigation,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { 
  db, 
  auth, 
  handleFirestoreError, 
  OperationType,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut
} from './lib/firebase';
import { localStore } from './lib/mockStore';
// import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Separator } from './components/ui/separator';
import { DEFAULT_SETTINGS } from './constants';
import { KioskSettings, PrinterStatus } from './types';
import UserKiosk from './components/UserKiosk';
import AdminPanel from './components/AdminPanel';
import MobileUpload from './components/MobileUpload';
import Screensaver from './components/Screensaver';

export default function App() {
  const [view, setView] = useState<'user' | 'admin' | 'mobile'>('user');
  const [isAdmin, setIsAdmin] = useState(true); // Default to true for now so you can access admin panel easily
  const [settings, setSettings] = useState<KioskSettings>(localStore.settings);
  const [loading, setLoading] = useState(false);
  const [showScreensaver, setShowScreensaver] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());

  const INACTIVITY_TIMEOUT = 10000; // 10 seconds

  useEffect(() => {
    // Check for mobile mode in URL
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'mobile') {
      setView('mobile');
    }
  }, []);

  useEffect(() => {
    if (view === 'mobile') return;

    const resetTimer = () => {
      setLastActivity(Date.now());
      if (showScreensaver) {
        setShowScreensaver(false);
      }
    };

    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(name => document.addEventListener(name, resetTimer, true));

    const interval = setInterval(() => {
      const now = Date.now();
      if (now - lastActivity > INACTIVITY_TIMEOUT && !showScreensaver && view === 'user') {
        setShowScreensaver(true);
      }
    }, 1000);

    return () => {
      events.forEach(name => document.removeEventListener(name, resetTimer, true));
      clearInterval(interval);
    };
  }, [lastActivity, showScreensaver, view]);

  useEffect(() => {
    const unsubscribe = localStore.subscribe(() => {
      setSettings(localStore.settings);
    });
    return () => unsubscribe();
  }, []);

  const toggleAdmin = () => {
    setView(view === 'user' ? 'admin' : 'user');
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="flex flex-col items-center gap-4"
        >
          <Printer className="h-12 w-12 text-primary" />
          <p className="text-muted-foreground font-medium">Starting PastelPrint...</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-[#f0f9f4] font-sans text-[#2d4f41] flex flex-col overflow-hidden">
      {/* Top Status Bar - High Density Theme */}
      <header className="bg-white border-b border-[#a7d7c5] px-6 py-3 flex justify-between items-center shrink-0 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-[#74b49b] rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-sm">P</div>
          <div>
            <h1 className="text-lg font-bold leading-tight flex items-center">
              PastelPrint Kiosk 
              <span className="text-[10px] font-normal bg-[#def2e6] px-2 py-0.5 rounded ml-2 border border-[#a7d7c5] text-[#5c8a74] uppercase tracking-wider">
                Station #{settings.kioskId.split('-')[1] || '001'}
              </span>
            </h1>
            <p className="text-[10px] text-[#5c8a74] uppercase tracking-widest font-bold">
              Ready to Print • Online
            </p>
          </div>
        </div>
        
        <div className="flex gap-6 items-center">
          <div className="text-right hidden sm:block">
            <p className="text-[9px] text-[#5c8a74] uppercase font-bold tracking-tighter">Printer Status</p>
            <p className={`text-xs font-bold ${settings.status === 'online' ? 'text-green-600' : 'text-red-500'}`}>
              ● Status: {settings.status.toUpperCase()} • Ink: OK
            </p>
          </div>
          <div className="h-8 w-px bg-[#a7d7c5] hidden sm:block"></div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              <p className="text-xs font-mono font-bold">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
              <p className="text-[10px] text-[#5c8a74]">May 01, 2026</p>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={toggleAdmin}
              className={`ml-2 ${view === 'admin' ? 'bg-[#74b49b] text-white hover:bg-[#5c8a74]' : 'text-[#74b49b] hover:bg-[#def2e6]'}`}
            >
              <Settings className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {view === 'mobile' ? (
            <motion.div
              key="mobile"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full w-full bg-white"
            >
              <MobileUpload settings={settings} />
            </motion.div>
          ) : view === 'user' ? (
            <motion.div
              key="user"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="h-full w-full"
            >
              <UserKiosk settings={settings} />
            </motion.div>
          ) : (
            <motion.div
              key="admin"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="h-full w-full"
            >
              <AdminPanel settings={settings} onClose={() => setView('user')} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Kiosk Footer */}
      <footer className="bg-white border-t border-[#a7d7c5] px-6 py-2 flex justify-between items-center text-[11px] text-[#5c8a74] shrink-0">
        <div className="flex gap-4">
          <span className="flex items-center gap-1"><Wifi className="h-3 w-3" /> Hotspot: <b>PastelPrint_Guest</b></span>
          <span className="hidden sm:inline">Pass: <b>12345678</b></span>
          <span className="text-gray-300 hidden sm:inline">|</span>
          <span className="hidden sm:inline">IP: <b>192.168.4.1</b></span>
        </div>
        <div className="flex gap-3 items-center">
          <span className="bg-[#f0f9f4] px-2 py-0.5 rounded border border-[#a7d7c5]">Offline Mode Ready</span>
          <div className="flex items-center gap-1 font-medium">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span>CPU Temp: 42°C</span>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {showScreensaver && view === 'user' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999]"
            onClick={() => setShowScreensaver(false)}
          >
            <Screensaver />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
