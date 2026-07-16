import React from 'react';

const formatTime = (ms: number) => {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

// A single clock chip, meant to sit next to a player's name (far right).
// `active` = it's this player's turn ; `low` styling kicks in under 10s.
export const TimerChip: React.FC<{ time: number; active: boolean }> = ({
  time,
  active,
}) => {
  const low = time <= 10_000;

  return (
    <span
      className={`font-mono tabular-nums text-lg sm:text-xl px-3 py-1 rounded-md border transition-colors ${
        low
          ? 'text-red-400 border-red-500/50 bg-red-950/30'
          : active
            ? 'text-white border-white/50 bg-white/15'
            : 'text-white/70 border-white/15 bg-white/5'
      }`}
    >
      {formatTime(time)}
    </span>
  );
};
