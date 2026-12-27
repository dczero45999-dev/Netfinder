import React, { useState, useEffect } from 'react';
import { Wifi, Battery, Signal, Zap } from 'lucide-react';

interface PhoneFrameProps {
  children: React.ReactNode;
  carrierName?: string;
  is5G?: boolean;
}

export const PhoneFrame: React.FC<PhoneFrameProps> = ({
  children,
  carrierName = 'Jio',
  is5G = true,
}) => {
  const [time, setTime] = useState('09:41');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const minutes = now.getMinutes().toString().padStart(2, '0');
      setTime(`${hours}:${minutes}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[420px] h-[840px] bg-black rounded-[48px] p-3 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),0_0_0_8px_#27272a,0_0_0_12px_#3f3f46] flex flex-col overflow-hidden border border-zinc-700/60 select-none">
      {/* Top Camera Punch Hole & Android Status Bar */}
      <div className="relative z-30 h-10 w-full px-7 flex items-center justify-between text-white text-xs font-semibold bg-[#211F26] shrink-0">
        {/* Time */}
        <span className="font-mono text-xs text-zinc-200 tracking-tight">{time}</span>

        {/* Center Punch Hole Camera */}
        <div className="absolute left-1/2 -translate-x-1/2 top-2.5 w-3.5 h-3.5 rounded-full bg-black border border-zinc-800 flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-950/80" />
        </div>

        {/* Right Status Icons: 5G, Signal, Wifi, Battery */}
        <div className="flex items-center gap-1.5 text-zinc-200">
          {is5G && (
            <span className="text-[10px] font-black font-mono text-emerald-400 bg-emerald-950/60 px-1 py-0.2 rounded">
              5G
            </span>
          )}
          <Signal className="w-3.5 h-3.5 fill-current" />
          <Wifi className="w-3.5 h-3.5" />
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-mono">98%</span>
            <Battery className="w-4 h-4 fill-current text-zinc-100" />
          </div>
        </div>
      </div>

      {/* Internal Screen Content */}
      <div className="relative flex-1 w-full overflow-hidden rounded-[36px] bg-[#141218]">
        {children}
      </div>

      {/* Bottom Android Gesture Navigation Bar */}
      <div className="h-6 w-full flex items-center justify-center bg-[#141218] shrink-0">
        <div className="w-32 h-1 bg-zinc-500/70 rounded-full" />
      </div>
    </div>
  );
};
