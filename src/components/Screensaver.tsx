import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Printer, Upload, QrCode, Usb, Bluetooth } from 'lucide-react';

const COLORS = [
  'text-[#74b49b]', // Original Green
  'text-blue-400',
  'text-purple-400',
  'text-orange-400',
  'text-pink-400',
  'text-yellow-400',
  'text-red-400',
  'text-cyan-400'
];

const Screensaver: React.FC = () => {
  const [pos, setPos] = useState({ x: 100, y: 100 });
  const [colorIndex, setColorIndex] = useState(0);
  const [hintIndex, setHintIndex] = useState(0);
  
  const vel = useRef({ x: 1.2, y: 1.2 });
  const boxRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(0);

  const hints = [
    { text: "TAP ANYWHERE TO START", icon: <Printer className="w-10 h-10" /> },
    { text: "PRINT FROM USB DRIVE", icon: <Usb className="w-10 h-10" /> },
    { text: "SCAN TO UPLOAD", icon: <QrCode className="w-10 h-10" /> },
    { text: "BLUETOOTH TRANSFER", icon: <Bluetooth className="w-10 h-10" /> },
    { text: "PROFESSIONAL PRINTS", icon: <Upload className="w-10 h-10" /> }
  ];

  const animate = () => {
    if (!boxRef.current) return;

    setPos((prev) => {
      let nextX = prev.x + vel.current.x;
      let nextY = prev.y + vel.current.y;

      const rect = boxRef.current!.getBoundingClientRect();
      const winW = window.innerWidth;
      const winH = window.innerHeight;

      let collided = false;

      if (nextX <= 0 || nextX + rect.width >= winW) {
        vel.current.x = -vel.current.x;
        collided = true;
      }
      if (nextY <= 0 || nextY + rect.height >= winH) {
        vel.current.y = -vel.current.y;
        collided = true;
      }

      if (collided) {
        setColorIndex((c) => (c + 1) % COLORS.length);
        setHintIndex((h) => (h + 1) % hints.length);
      }

      return { x: nextX, y: nextY };
    });

    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef.current);
  }, []);

  return (
    <div className="fixed inset-0 z-[9999] bg-[#1a2e26] overflow-hidden cursor-pointer">
      {/* Background Ambience */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(116,180,155,0.05)_0%,transparent_70%)]" />

      {/* The Bouncing Box */}
      <div 
        ref={boxRef}
        style={{ 
          transform: `translate(${pos.x}px, ${pos.y}px)`,
          position: 'absolute',
          left: 0,
          top: 0,
        }}
        className={`flex flex-col items-center gap-4 p-8 transition-colors duration-300 ${COLORS[colorIndex]}`}
      >
        <div className="p-6 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 shadow-2xl">
          {hints[hintIndex].icon}
        </div>
        
        <div className="text-center">
            <h2 className="text-2xl font-black tracking-tighter mb-1 uppercase">
                {hints[hintIndex].text}
            </h2>
            <p className="font-black uppercase tracking-[0.2em] text-[8px] opacity-40">
                Self-Service Printing Kiosk
            </p>
        </div>

        <motion.div 
          animate={{ opacity: [0.2, 0.6, 0.2] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="px-4 py-1.5 border border-current rounded-full font-black text-[9px] uppercase tracking-widest"
        >
          Tap to start
        </motion.div>
      </div>

      {/* Static corner logo to show brand always */}
      <div className="absolute bottom-6 right-8 opacity-20 flex items-center gap-2 pointer-events-none">
        <div className="w-6 h-6 bg-white rounded flex items-center justify-center text-[#2d4f41] font-bold text-xs">P</div>
        <span className="text-white font-black uppercase tracking-widest text-sm">PastelPrint</span>
      </div>
    </div>
  );
};

export default Screensaver;
