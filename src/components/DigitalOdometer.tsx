import React from 'react';
import { RotateCcw } from 'lucide-react';

interface DigitalOdometerProps {
  distanceKm: number;
  onReset: () => void;
}

export const DigitalOdometer: React.FC<DigitalOdometerProps> = ({ distanceKm, onReset }) => {
  const formatted = distanceKm.toFixed(2).replace('.', ',').padStart(6, '0');

  return (
    <div className="flex items-center gap-2" aria-label="Odômetro digital">
      <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
        Odômetro:
      </span>

      <div className="flex items-center gap-1 rounded-md border border-[#C8C1B4] bg-[#1C1B18] px-2 py-0.5 text-[#E7F7EC]">
        <span className="font-mono-tabular text-xs font-semibold tracking-wider">
          {formatted}
        </span>
        <span className="font-mono-tabular text-[10px] text-[#94A3B8]">km</span>
      </div>

      <button
        type="button"
        onClick={onReset}
        title="Zerar odômetro"
        aria-label="Zerar odômetro"
        className="flex items-center gap-1 rounded border border-[#C8C1B4] bg-[#FAF7F0] px-1.5 py-0.5 text-[11px] font-medium text-[#44403C] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EAE4D7] hover:text-[#1C1B18]"
      >
        <RotateCcw className="h-3 w-3" />
        <span>Zerar</span>
      </button>
    </div>
  );
};
