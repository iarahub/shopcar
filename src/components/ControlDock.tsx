import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Gauge,
  Lightbulb,
  Power,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react';
import { DrivingMode, GearMode, OnixSimulationState } from '../types/car';

interface ControlDockProps {
  simState: OnixSimulationState;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onToggleIgnition: () => void;
  onRevStart: () => void;
  onRevEnd: () => void;
  onThrottleChange: (val: number) => void;
  onGearChange: (gear: GearMode) => void;
  onDrivingModeChange: (mode: DrivingMode) => void;
  onToggleHeadlights: () => void;
  onToggleHazards: () => void;
  onHornStart: () => void;
  onHornStop: () => void;
  onToggleCabinIsolation: () => void;
  onExplodeChange: (val: number) => void;
}

const GEARS: GearMode[] = ['P', 'R', 'N', 'D'];
const DRIVING_MODES: Array<{ id: DrivingMode; label: string }> = [
  { id: 'eco', label: 'Eco' },
  { id: 'normal', label: 'Normal' },
  { id: 'sport', label: 'Sport' },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  simState,
  collapsed,
  onToggleCollapse,
  onToggleIgnition,
  onRevStart,
  onRevEnd,
  onThrottleChange,
  onGearChange,
  onDrivingModeChange,
  onToggleHeadlights,
  onToggleHazards,
  onHornStart,
  onHornStop,
  onToggleCabinIsolation,
  onExplodeChange,
}) => {
  const isRunning = simState.engineStatus === 'running';
  const isCranking = simState.engineStatus === 'cranking';

  return (
    <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex flex-col items-center">
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-md border border-[#C8C1B4] bg-[#FAF7F0] px-3 py-1 text-[11px] font-medium text-[#44403C] shadow-xs transition-colors hover:bg-[#EFECE4] hover:text-[#1C1B18] whitespace-nowrap shrink-0"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Mostrar painel do carro</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Ocultar painel</span>
          </>
        )}
      </button>

      {!collapsed && (
        <div className="pointer-events-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C8C1B4] bg-[#FAF7F0]/95 px-3.5 py-2.5 shadow-sm">
          {/* Start/Stop + Live RPM */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleIgnition}
              disabled={isCranking}
              aria-label="Ignição Start/Stop"
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                isRunning
                  ? 'border-[#166534] bg-[#BCE7CA] text-[#13291B]'
                  : isCranking
                    ? 'border-[#D97706] bg-[#FEF3C7] text-[#78350F]'
                    : 'border-[#1C1B18] bg-[#1C1B18] text-[#FAF7F0] hover:bg-[#33312B]'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>{isCranking ? 'Partida...' : isRunning ? 'Ligado' : 'Partida'}</span>
            </button>

            <div className="flex flex-col leading-tight">
              <span className="font-mono-tabular text-xs font-semibold text-[#1C1B18]">
                {Math.round(simState.rpm)} rpm
              </span>
              <span className="font-mono-tabular text-[10px] text-[#6B675E]">
                {simState.boostBar.toFixed(2)} bar · {Math.round(simState.speedKmh)} km/h
              </span>
            </div>
          </div>

          {/* Throttle Pedal & Slider */}
          <div className="flex items-center gap-2 border-l border-[#E0DAD0] pl-2">
            <button
              type="button"
              onPointerDown={onRevStart}
              onPointerUp={onRevEnd}
              onPointerLeave={onRevEnd}
              onPointerCancel={onRevEnd}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#B8B1A3] bg-[#F3EFE6] px-2.5 text-xs font-semibold text-[#1C1B18] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E7E1D3] active:bg-[#1C1B18] active:text-[#FAF7F0]"
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>Acelerar</span>
            </button>

            <div className="hidden sm:flex items-center gap-1.5">
              <label htmlFor="throttle-slider" className="text-[11px] font-medium text-[#57534E] whitespace-nowrap">
                Pedal
              </label>
              <input
                id="throttle-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(simState.targetThrottle * 100)}
                onChange={(e) => onThrottleChange(Number(e.target.value) / 100)}
                className="onix-range w-16"
              />
            </div>
          </div>

          {/* Gear Selector */}
          <div className="flex items-center gap-0.5 rounded-lg border border-[#D6D0C4] bg-[#F3EFE6] p-0.5" role="group" aria-label="Câmbio">
            {GEARS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onGearChange(g)}
                className={`font-mono-tabular h-7 w-7 rounded-md text-xs font-semibold transition-colors ${
                  simState.gear === g
                    ? 'bg-[#1C1B18] text-[#FAF7F0]'
                    : 'text-[#57534E] hover:bg-[#E7E1D3] hover:text-[#1C1B18]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Driving Mode Selector */}
          <div className="flex items-center gap-0.5 rounded-lg border border-[#D6D0C4] bg-[#F3EFE6] p-0.5" role="group" aria-label="Modo de condução">
            {DRIVING_MODES.map((m) => {
              const active = simState.drivingMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onDrivingModeChange(m.id)}
                  className={`h-7 rounded-md px-2 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? m.id === 'eco'
                        ? 'bg-[#BCE7CA] text-[#13291B]'
                        : m.id === 'sport'
                          ? 'bg-[#FECACA] text-[#7F1D1D]'
                          : 'bg-[#1C1B18] text-[#FAF7F0]'
                      : 'text-[#57534E] hover:bg-[#E7E1D3] hover:text-[#1C1B18]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Lights, Hazards, Horn, Cabin NVH, Explode */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleHeadlights}
              title="Faróis LED"
              className={`flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                simState.headlightsOn
                  ? 'border-[#CA8A04] bg-[#FEF9C3] text-[#713F12]'
                  : 'border-[#D6D0C4] bg-[#F3EFE6] text-[#44403C] hover:bg-[#EAE4D7]'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Farol</span>
            </button>

            <button
              type="button"
              onClick={onToggleHazards}
              title="Pisca-alerta / Setas"
              className={`flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                simState.hazardsOn
                  ? 'border-[#D97706] bg-[#FEF3C7] text-[#78350F]'
                  : 'border-[#D6D0C4] bg-[#F3EFE6] text-[#44403C] hover:bg-[#EAE4D7]'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Seta</span>
            </button>

            <button
              type="button"
              onPointerDown={onHornStart}
              onPointerUp={onHornStop}
              onPointerLeave={onHornStop}
              onPointerCancel={onHornStop}
              title="Buzina bitonal"
              className="flex h-8 items-center gap-1 rounded-md border border-[#D6D0C4] bg-[#F3EFE6] px-2.5 text-xs font-medium text-[#1C1B18] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EAE4D7] active:bg-[#1C1B18] active:text-[#FAF7F0]"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Buzina</span>
            </button>

            <button
              type="button"
              onClick={onToggleCabinIsolation}
              title="Alternar acústica cabine fechada vs externa"
              className={`hidden md:flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                simState.cabinIsolation
                  ? 'border-[#047857] bg-[#D1FAE5] text-[#064E3B]'
                  : 'border-[#D6D0C4] bg-[#F3EFE6] text-[#44403C] hover:bg-[#EAE4D7]'
              }`}
            >
              {simState.cabinIsolation ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>{simState.cabinIsolation ? 'Cabine 61 dB' : 'Externo 78 dB'}</span>
            </button>

            <div className="hidden xl:flex items-center gap-1.5 border-l border-[#E0DAD0] pl-2">
              <label htmlFor="explode-slider" className="text-[11px] font-medium text-[#57534E] whitespace-nowrap">
                Explodir
              </label>
              <input
                id="explode-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(simState.explodeFactor * 100)}
                onChange={(e) => onExplodeChange(Number(e.target.value) / 100)}
                className="onix-range w-16"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
