export type OnixStepId =
  | 'hood'
  | 'ignition'
  | 'turbo'
  | 'acoustic'
  | 'controls'
  | 'explode'
  | 'reassemble';

export type GearMode = 'P' | 'R' | 'N' | 'D';

export type DrivingMode = 'eco' | 'normal' | 'sport';

export type EngineStatus = 'off' | 'cranking' | 'running';

export interface OnixColorOption {
  id: string;
  name: string;
  hex: string;
  metallic: number;
  roughness: number;
  clearcoat: number;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface OnixStep {
  id: OnixStepId;
  number: number;
  label: string;
  shortAction: string;
  description: string;
  camera: CameraPreset;
}

export interface OnixSimulationState {
  activeStep: OnixStepId;
  engineStatus: EngineStatus;
  rpm: number;
  targetThrottle: number; // 0..1
  boostBar: number; // 0..1.15 bar
  hoodOpen: boolean;
  explodeFactor: number; // 0..1
  gear: GearMode;
  currentGearNumber: number; // 1..6 when in D
  speedKmh: number;
  drivingMode: DrivingMode;
  avgFuelKmL: number;
  instantFuelKmL: number;
  torqueKgfm: number;
  engineTempC: number;
  batteryPercent: number;
  odometerKm: number;
  headlightsOn: boolean;
  hazardsOn: boolean;
  cabinIsolation: boolean; // true = inside cabin (61 dB), false = outside/hood (78 dB)
  showIdentifiers: boolean;
  selectedColor: OnixColorOption;
  muted: boolean;
}

export type PartIdentifierId =
  | 'hood'
  | 'engine'
  | 'transmission'
  | 'exhaust'
  | 'body'
  | 'interior'
  | 'lights'
  | 'wheels';
