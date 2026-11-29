import React from 'react';
import { Power } from 'lucide-react';
import { EngineStatus, OnixStep, OnixStepId } from '../types/car';

interface StepRailProps {
  steps: OnixStep[];
  activeStep: OnixStepId;
  engineStatus: EngineStatus;
  onSelectStep: (stepId: OnixStepId) => void;
  onToggleIgnition: () => void;
}

export const StepRail: React.FC<StepRailProps> = ({
  steps,
  activeStep,
  engineStatus,
  onSelectStep,
  onToggleIgnition,
}) => {
  const isRunning = engineStatus === 'running';
  const isCranking = engineStatus === 'cranking';

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#D6D0C4] bg-[#F5F1E8] p-5 lg:w-[272px] lg:border-r lg:border-b-0">
      <div>
        <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-medium tracking-wider text-[#6B675E] uppercase">
          <span>FIG. 24</span>
          <span aria-hidden="true">·</span>
          <span>CHEVROLET TURBO</span>
        </div>

        <h1 className="font-display mt-1.5 text-[22px] font-bold tracking-tight text-[#1C1B18]">
          Onix 2024 Premier
        </h1>

        <nav aria-label="Etapas interativas do Onix 2024" className="mt-5 flex flex-col gap-1.5">
          {steps.map((step) => {
            const isActive = step.id === activeStep;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B18] ${
                  isActive
                    ? 'border border-[#7BC496] bg-[#BCE7CA] font-semibold text-[#13291B]'
                    : 'border border-transparent text-[#44403C] hover:bg-[#EAE4D7] hover:text-[#1C1B18]'
                }`}
              >
                <span
                  className={`font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF7F0]'
                      : 'border-[#B8B1A3] bg-[#FAF7F0] text-[#44403C] group-hover:border-[#1C1B18]'
                  }`}
                >
                  {step.number}
                </span>
                <span className="truncate whitespace-nowrap">{step.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-5 border-t border-[#D6D0C4] pt-4">
        <button
          type="button"
          onClick={onToggleIgnition}
          disabled={isCranking}
          className={`flex w-full items-center justify-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1B18] ${
            isRunning
              ? 'border-[#B91C1C] bg-[#FEE2E2] text-[#7F1D1D] hover:bg-[#FECACA]'
              : isCranking
                ? 'border-[#D97706] bg-[#FEF3C7] text-[#78350F] cursor-wait'
                : 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF7F0] hover:bg-[#33312B]'
          }`}
        >
          <Power className="h-4 w-4 shrink-0" />
          <span>
            {isCranking
              ? 'Dando partida...'
              : isRunning
                ? 'Desligar motor'
                : 'Ligar motor real'}
          </span>
        </button>

        <p className="mt-2.5 text-[11px] leading-relaxed text-[#6B675E]">
          Arraste sobre o carro para girar em 360° e use a roda do mouse para dar zoom.
        </p>
      </div>
    </aside>
  );
};
