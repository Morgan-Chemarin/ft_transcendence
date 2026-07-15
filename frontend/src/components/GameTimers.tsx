import React from 'react';
import { useGameClock } from '../timer/useGameClock';

const formatTime = (ms: number) => {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

export const GameTimers: React.FC = () => {
  const { whiteTime, blackTime, activeColor } = useGameClock();

  return (
    <div className="flex flex-col gap-4 p-4 bg-primary text-secondary-foreground rounded-lg w-48 shadow-lg border border-secondary-foreground/20">
      <div 
        className={`flex items-center justify-between p-3 rounded-md transition-colors ${
          activeColor === 'b' ? 'bg-primary-foreground/20 border border-primary-foreground' : 'bg-secondary'
        }`}
      >
        <span className="font-bold">Black</span>
        <span className={`font-mono text-xl ${whiteTime === 0 || blackTime === 0 ? 'text-red-500' : ''}`}>
          {formatTime(blackTime)}
        </span>
      </div>
      <div className="h-px w-full bg-secondary-foreground/10" />
      <div 
        className={`flex items-center justify-between p-3 rounded-md transition-colors ${
          activeColor === 'w' ? 'bg-primary-foreground/20 border border-primary-foreground' : 'bg-secondary'
        }`}
      >
        <span className="font-bold text-white">White</span>
        <span className={`font-mono text-xl ${whiteTime === 0 || blackTime === 0 ? 'text-red-500' : ''}`}>
          {formatTime(whiteTime)}
        </span>
      </div>

    </div>
  );
};