import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { onixAudio } from './audio/engineAudio';
import { ControlDock } from './components/ControlDock';
import { DigitalOdometer } from './components/DigitalOdometer';
import { StepRail } from './components/StepRail';
import { ONIX_COLORS, ONIX_STEPS } from './data/onixData';
import { OnixStage3D } from './scene/OnixStage3D';
import {
  DrivingMode,
  GearMode,
  OnixColorOption,
  OnixSimulationState,
  OnixStepId,
  PartIdentifierId,
} from './types/car';

export default function App() {
  const [simState, setSimState] = useState<OnixSimulationState>({
    activeStep: 'hood',
    engineStatus: 'off',
    rpm: 0,
    targetThrottle: 0,
    boostBar: 0,
    hoodOpen: true,
    explodeFactor: 0,
    gear: 'P',
    currentGearNumber: 1,
    speedKmh: 0,
    drivingMode: 'normal',
    avgFuelKmL: 13.8,
    instantFuelKmL: 13.8,
    torqueKgfm: 0,
    engineTempC: 26,
    batteryPercent: 98,
    odometerKm: 0,
    headlightsOn: true,
    hazardsOn: false,
    cabinIsolation: false,
    showIdentifiers: true,
    selectedColor: ONIX_COLORS[0],
    muted: false,
  });

  const [cameraTriggerId, setCameraTriggerId] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hazardPhaseOn, setHazardPhaseOn] = useState(false);
  const [selectedPart, setSelectedPart] = useState<PartIdentifierId | null>(null);
  const [torqueBars, setTorqueBars] = useState<number[]>(() => Array(12).fill(0));
  const [gearShiftPulse, setGearShiftPulse] = useState<{
    id: number;
    dir: 'up' | 'down';
  } | null>(null);
  const lastBarSampleRef = useRef(0);
  const shiftClearTimerRef = useRef<number | null>(null);

  const stateRef = useRef(simState);
  useEffect(() => {
    stateRef.current = simState;
  }, [simState]);

  const activeStepObj = useMemo(
    () => ONIX_STEPS.find((s) => s.id === simState.activeStep) ?? ONIX_STEPS[0],
    [simState.activeStep],
  );

  // Physics & Audio real-time loop for RPM, Turbo Boost, Gear Shifts & Speed
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const s = stateRef.current;

      if (s.engineStatus === 'running') {
        const modeThrottleScale =
          s.drivingMode === 'eco' ? 0.82 : s.drivingMode === 'sport' ? 1.12 : 1.0;
        const effectiveThrottle = Math.min(1, s.targetThrottle * modeThrottleScale);

        const idleRpm = s.drivingMode === 'sport' ? 950 : 850;
        const maxRpm = s.gear === 'P' || s.gear === 'N' ? 6200 : 6500;
        const desiredRpm = idleRpm + effectiveThrottle * (maxRpm - idleRpm);

        // Faster rev climb when stepping on gas, natural engine braking on release
        const revRate =
          desiredRpm > s.rpm
            ? s.drivingMode === 'sport'
              ? 6.4
              : s.drivingMode === 'eco'
                ? 4.1
                : 5.2
            : 2.6;
        let nextRpm = s.rpm + (desiredRpm - s.rpm) * (1 - Math.exp(-revRate * dt));

        // Automatic 6-speed gearshift simulation in Drive
        let nextGearNum = s.currentGearNumber;
        let nextSpeed = s.speedKmh;

        const upshiftRpm =
          s.drivingMode === 'eco' ? 3450 : s.drivingMode === 'sport' ? 6050 : 5200;
        const downshiftRpm =
          s.drivingMode === 'eco' ? 1450 : s.drivingMode === 'sport' ? 2350 : 1700;

        if (s.gear === 'D') {
          const targetSpeed = effectiveThrottle * 188;
          nextSpeed = s.speedKmh + (targetSpeed - s.speedKmh) * (1 - Math.exp(-0.9 * dt));
          if (nextSpeed < 2 && s.targetThrottle < 0.02) nextSpeed = 0;

          if (nextRpm > upshiftRpm && nextGearNum < 6 && s.targetThrottle > 0.25) {
            nextGearNum += 1;
            nextRpm -= 1250;
            onixAudio.playGearShift();
            setGearShiftPulse({ id: now, dir: 'up' });
            if (shiftClearTimerRef.current) window.clearTimeout(shiftClearTimerRef.current);
            shiftClearTimerRef.current = window.setTimeout(() => setGearShiftPulse(null), 360);
          } else if (nextRpm < downshiftRpm && nextGearNum > 1) {
            nextGearNum -= 1;
            onixAudio.playGearShift();
            setGearShiftPulse({ id: now, dir: 'down' });
            if (shiftClearTimerRef.current) window.clearTimeout(shiftClearTimerRef.current);
            shiftClearTimerRef.current = window.setTimeout(() => setGearShiftPulse(null), 360);
          }
        } else if (s.gear === 'R') {
          const targetSpeed = effectiveThrottle * 38;
          nextSpeed = s.speedKmh + (targetSpeed - s.speedKmh) * (1 - Math.exp(-1.4 * dt));
          if (nextSpeed < 1 && s.targetThrottle < 0.02) nextSpeed = 0;
          nextGearNum = 1;
        } else {
          nextSpeed = s.speedKmh * Math.exp(-3.0 * dt);
          if (nextSpeed < 0.5) nextSpeed = 0;
          nextGearNum = 1;
        }

        // Turbo boost pressure builds smoothly above 2,100 RPM under throttle
        const boostTarget =
          effectiveThrottle > 0.15 && nextRpm > 1950
            ? Math.min(1.15, ((nextRpm - 1800) / 4200) * effectiveThrottle * 1.2)
            : 0;
        const boostRate = boostTarget > s.boostBar ? 3.8 : 7.5;
        const nextBoost = s.boostBar + (boostTarget - s.boostBar) * (1 - Math.exp(-boostRate * dt));

        // Real-time fuel consumption model (km/l) based on throttle, gear & driving mode
        const modeFuelFactor =
          s.drivingMode === 'eco' ? 0.84 : s.drivingMode === 'sport' ? 1.24 : 1.0;
        const gearEffTable = [0.68, 0.82, 0.96, 1.08, 1.18, 1.28];
        const gearEfficiency =
          s.gear === 'D'
            ? (gearEffTable[Math.min(5, Math.max(0, nextGearNum - 1))] ?? 1.0)
            : s.gear === 'R'
              ? 0.52
              : 0.35;

        // Instantaneous target km/l
        let targetInstantKmL: number;
        if (s.gear === 'P' || s.gear === 'N') {
          // Stationary: burning fuel with zero distance drops economy proportional to RPM/throttle
          const idlePenalty = 6.2 - s.targetThrottle * 4.4 - (nextRpm / 6500) * 1.4;
          const modeIdleBonus =
            s.drivingMode === 'eco' ? 1.4 : s.drivingMode === 'sport' ? -1.1 : 0;
          targetInstantKmL = Math.max(1.2, Math.min(9.5, idlePenalty + modeIdleBonus));
        } else if (s.gear === 'R') {
          const revLoad = 1 + s.targetThrottle * 1.4 + nextBoost * 0.7;
          targetInstantKmL = Math.max(3.2, Math.min(10.5, (12.8 * gearEfficiency) / (revLoad * modeFuelFactor)));
        } else {
          // Drive (D1-D6): high gear + light throttle = high km/l; low gear + full boost = low km/l
          const baseEconomy = 14.4 * gearEfficiency;
          const loadPenalty = 1 + Math.pow(s.targetThrottle, 1.15) * 1.55 + nextBoost * 0.65;
          const rpmOverhead = 1 + Math.max(0, nextRpm - 2400) / 7200;
          const rawKmL = baseEconomy / (loadPenalty * rpmOverhead * modeFuelFactor);
          targetInstantKmL = Math.max(3.8, Math.min(22.4, rawKmL));
        }

        const nextInstantKmL =
          s.instantFuelKmL + (targetInstantKmL - s.instantFuelKmL) * (1 - Math.exp(-3.2 * dt));
        // Rolling trip average adapts smoothly so user clearly observes changes in real time
        const nextAvgKmL =
          s.avgFuelKmL + (nextInstantKmL - s.avgFuelKmL) * (1 - Math.exp(-0.55 * dt));

        // Real-time torque curve (kgfm) driven by throttle load, volumetric efficiency & turbo boost
        const rpmNorm = Math.min(1, Math.max(0, (nextRpm - 850) / 5650));
        const veCurve = 0.78 + 0.22 * Math.sin(Math.min(1, rpmNorm * 1.25) * Math.PI);
        const naTorque = effectiveThrottle * 7.6 * veCurve;
        const turboTorque = (nextBoost / 1.15) * 7.4 * (0.85 + 0.15 * veCurve);
        const targetTorque = Math.min(16.8, Math.max(1.8, 2.2 + naTorque + turboTorque));
        const nextTorque = s.torqueKgfm + (targetTorque - s.torqueKgfm) * (1 - Math.exp(-6.5 * dt));

        if (now - lastBarSampleRef.current >= 95) {
          lastBarSampleRef.current = now;
          setTorqueBars((prev) => [...prev.slice(1), nextTorque]);
        }

        // Real-time engine coolant temperature (°C): warms up from 26°C to ~90°C and fluctuates with load
        const loadHeat =
          (nextTorque / 16.8) * 10.5 +
          effectiveThrottle * 5.5 +
          (s.drivingMode === 'sport' ? 2.5 : s.drivingMode === 'eco' ? -1.5 : 0) -
          (s.hoodOpen ? 3.0 : 0);
        const targetTempC = Math.min(108, Math.max(85, 89.5 + loadHeat));
        // Faster warm-up rate while cold so user sees temperature climb clearly after ignition, then smooth thermal inertia
        const tempRate = s.engineTempC < 82 ? 0.11 + effectiveThrottle * 0.14 : 0.28;
        const nextTempC =
          s.engineTempC + (targetTempC - s.engineTempC) * (1 - Math.exp(-tempRate * dt));

        // Real-time 12V battery charge (%) with alternator output vs headlights & hazards draw
        const electricalDraw = (s.headlightsOn ? 3.5 : 0) + (s.hazardsOn ? 2.5 : 0);
        const alternatorBoost = Math.min(1.5, ((nextRpm - 850) / 4000) * 1.5);
        const targetBattery = Math.min(100, Math.max(72, 98.5 + alternatorBoost - electricalDraw));
        const batteryRate = targetBattery < s.batteryPercent ? 0.9 : 0.45;
        const nextBattery =
          s.batteryPercent + (targetBattery - s.batteryPercent) * (1 - Math.exp(-batteryRate * dt));

        // Accumulate distance (km) from speed (km/h) and elapsed time (s)
        const nextOdometerKm = s.odometerKm + (nextSpeed / 3600) * dt;

        onixAudio.updateEngineParams(nextRpm, s.targetThrottle, nextBoost, s.hoodOpen);

        if (
          Math.abs(nextRpm - s.rpm) > 1.5 ||
          Math.abs(nextBoost - s.boostBar) > 0.004 ||
          Math.abs(nextSpeed - s.speedKmh) > 0.1 ||
          Math.abs(nextAvgKmL - s.avgFuelKmL) > 0.02 ||
          Math.abs(nextTorque - s.torqueKgfm) > 0.04 ||
          Math.abs(nextTempC - s.engineTempC) > 0.05 ||
          Math.abs(nextBattery - s.batteryPercent) > 0.05 ||
          Math.floor(nextOdometerKm * 100) !== Math.floor(s.odometerKm * 100) ||
          nextSpeed > 0.5 ||
          nextGearNum !== s.currentGearNumber
        ) {
          setSimState((prev) => ({
            ...prev,
            rpm: nextRpm,
            boostBar: nextBoost,
            speedKmh: nextSpeed,
            currentGearNumber: nextGearNum,
            instantFuelKmL: nextInstantKmL,
            avgFuelKmL: nextAvgKmL,
            torqueKgfm: nextTorque,
            engineTempC: nextTempC,
            batteryPercent: nextBattery,
            odometerKm: nextOdometerKm,
          }));
        }
      } else if (s.engineStatus === 'cranking') {
        const nextRpm = s.rpm + (290 - s.rpm) * (1 - Math.exp(-8 * dt));
        const nextAvgKmL = s.avgFuelKmL + (7.5 - s.avgFuelKmL) * (1 - Math.exp(-0.35 * dt));
        const nextTorque = s.torqueKgfm + (3.4 - s.torqueKgfm) * (1 - Math.exp(-7 * dt));
        const nextTempC = s.engineTempC + (32 - s.engineTempC) * (1 - Math.exp(-0.18 * dt));
        const nextBattery = s.batteryPercent + (84 - s.batteryPercent) * (1 - Math.exp(-3.5 * dt));
        if (now - lastBarSampleRef.current >= 95) {
          lastBarSampleRef.current = now;
          setTorqueBars((prev) => [...prev.slice(1), nextTorque]);
        }
        if (Math.abs(nextRpm - s.rpm) > 1) {
          setSimState((prev) => ({
            ...prev,
            rpm: nextRpm,
            avgFuelKmL: nextAvgKmL,
            torqueKgfm: nextTorque,
            engineTempC: nextTempC,
            batteryPercent: nextBattery,
          }));
        }
      } else {
        const offLoadDrop = (s.headlightsOn ? 7.5 : 0) + (s.hazardsOn ? 4.5 : 0);
        const targetOffBattery = Math.max(68, 97 - offLoadDrop);
        const batteryNeedUpdate = Math.abs(targetOffBattery - s.batteryPercent) > 0.08;

        if (
          s.rpm > 0.5 ||
          s.boostBar > 0.005 ||
          s.speedKmh > 0.1 ||
          s.torqueKgfm > 0.05 ||
          s.engineTempC > 26.2 ||
          batteryNeedUpdate
        ) {
          const nextRpm = s.rpm * Math.exp(-5.5 * dt);
          const nextBoost = s.boostBar * Math.exp(-8 * dt);
          const nextSpeed = s.speedKmh * Math.exp(-2.5 * dt);
          const nextOdometerKm = s.odometerKm + (nextSpeed / 3600) * dt;
          const nextTorque = s.torqueKgfm * Math.exp(-7.0 * dt);
          const nextTempC = 26 + (s.engineTempC - 26) * Math.exp(-0.06 * dt);
          const batRate = targetOffBattery < s.batteryPercent ? 0.85 : 0.3;
          const nextBattery =
            s.batteryPercent + (targetOffBattery - s.batteryPercent) * (1 - Math.exp(-batRate * dt));
          if (now - lastBarSampleRef.current >= 95 && (s.torqueKgfm > 0.05 || s.rpm > 10)) {
            lastBarSampleRef.current = now;
            setTorqueBars((prev) => [...prev.slice(1), nextTorque < 0.05 ? 0 : nextTorque]);
          }
          setSimState((prev) => ({
            ...prev,
            rpm: nextRpm < 10 ? 0 : nextRpm,
            boostBar: nextBoost < 0.005 ? 0 : nextBoost,
            speedKmh: nextSpeed < 0.2 ? 0 : nextSpeed,
            torqueKgfm: nextTorque < 0.05 ? 0 : nextTorque,
            engineTempC: nextTempC < 26.15 ? 26 : nextTempC,
            batteryPercent: nextBattery,
            odometerKm: nextOdometerKm,
          }));
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Turn signal relay interval (750ms cycle -> 375ms half-period)
  useEffect(() => {
    if (!simState.hazardsOn) {
      setHazardPhaseOn(false);
      return;
    }
    let phase = true;
    setHazardPhaseOn(true);
    onixAudio.playTurnSignalTick(true);

    const id = window.setInterval(() => {
      phase = !phase;
      setHazardPhaseOn(phase);
      onixAudio.playTurnSignalTick(phase);
    }, 375);

    return () => window.clearInterval(id);
  }, [simState.hazardsOn]);

  const startEngine = useCallback(() => {
    if (stateRef.current.engineStatus !== 'off') return;
    setSimState((prev) => ({
      ...prev,
      engineStatus: 'cranking',
      rpm: 240,
      headlightsOn: true,
    }));

    onixAudio.playStarterCrank(() => {
      setSimState((prev) => ({
        ...prev,
        engineStatus: 'running',
        rpm: 2150,
        boostBar: 0.22,
      }));
    });
  }, []);

  const stopEngine = useCallback(() => {
    onixAudio.stopEngineSound();
    setSimState((prev) => ({
      ...prev,
      engineStatus: 'off',
      targetThrottle: 0,
      boostBar: 0,
    }));
  }, []);

  const handleToggleIgnition = useCallback(() => {
    if (stateRef.current.engineStatus === 'off') {
      startEngine();
    } else if (stateRef.current.engineStatus === 'running') {
      stopEngine();
    }
  }, [startEngine, stopEngine]);

  const handleDemoRev = useCallback(() => {
    if (stateRef.current.engineStatus === 'off') {
      startEngine();
      window.setTimeout(() => {
        setSimState((prev) => ({ ...prev, targetThrottle: 0.92 }));
        window.setTimeout(() => {
          setSimState((prev) => ({ ...prev, targetThrottle: 0 }));
        }, 1200);
      }, 1150);
    } else {
      setSimState((prev) => ({ ...prev, targetThrottle: 0.94 }));
      window.setTimeout(() => {
        setSimState((prev) => ({ ...prev, targetThrottle: 0 }));
      }, 1100);
    }
  }, [startEngine]);

  const handleSelectStep = useCallback(
    (stepId: OnixStepId) => {
      setCameraTriggerId((n) => n + 1);

      if (stepId === 'hood') {
        const nextOpen = true;
        if (!stateRef.current.hoodOpen) {
          onixAudio.playHoodLatch(true);
        }
        onixAudio.setCabinIsolation(false);
        setSimState((prev) => ({
          ...prev,
          activeStep: stepId,
          hoodOpen: nextOpen,
          explodeFactor: 0,
          cabinIsolation: false,
        }));
      } else if (stepId === 'ignition') {
        onixAudio.setCabinIsolation(false);
        setSimState((prev) => ({
          ...prev,
          activeStep: stepId,
          hoodOpen: true,
          explodeFactor: 0,
          cabinIsolation: false,
        }));
        if (stateRef.current.engineStatus === 'off') {
          startEngine();
        }
      } else if (stepId === 'turbo') {
        onixAudio.setCabinIsolation(false);
        setSimState((prev) => ({
          ...prev,
          activeStep: stepId,
          hoodOpen: false,
          explodeFactor: 0,
          cabinIsolation: false,
        }));
        if (stateRef.current.engineStatus === 'off') {
          startEngine();
        }
      } else if (stepId === 'acoustic') {
        const nextIso = true;
        onixAudio.setCabinIsolation(nextIso);
        setSimState((prev) => ({
          ...prev,
          activeStep: stepId,
          hoodOpen: false,
          explodeFactor: 0,
          cabinIsolation: nextIso,
        }));
        if (stateRef.current.engineStatus === 'off') {
          startEngine();
        }
      } else if (stepId === 'controls') {
        onixAudio.setCabinIsolation(false);
        setSimState((prev) => ({
          ...prev,
          activeStep: stepId,
          hoodOpen: false,
          explodeFactor: 0,
          headlightsOn: true,
          cabinIsolation: false,
        }));
      } else if (stepId === 'explode') {
        onixAudio.playMechanicalAssemble(true);
        onixAudio.setCabinIsolation(false);
        setSimState((prev) => ({
          ...prev,
          activeStep: stepId,
          hoodOpen: false,
          explodeFactor: 1,
          cabinIsolation: false,
        }));
      } else if (stepId === 'reassemble') {
        onixAudio.playMechanicalAssemble(false);
        onixAudio.setCabinIsolation(false);
        setSimState((prev) => ({
          ...prev,
          activeStep: stepId,
          hoodOpen: false,
          explodeFactor: 0,
          cabinIsolation: false,
        }));
      }
    },
    [startEngine],
  );

  const handleStepInlineAction = useCallback(() => {
    switch (simState.activeStep) {
      case 'hood': {
        const next = !simState.hoodOpen;
        onixAudio.playHoodLatch(next);
        setSimState((prev) => ({ ...prev, hoodOpen: next }));
        break;
      }
      case 'ignition':
        handleToggleIgnition();
        break;
      case 'turbo':
        handleDemoRev();
        break;
      case 'acoustic': {
        const nextIso = !simState.cabinIsolation;
        onixAudio.setCabinIsolation(nextIso);
        setSimState((prev) => ({ ...prev, cabinIsolation: nextIso }));
        break;
      }
      case 'controls':
        setSimState((prev) => ({
          ...prev,
          hazardsOn: !prev.hazardsOn,
          headlightsOn: true,
        }));
        break;
      case 'explode': {
        const nextEx = simState.explodeFactor > 0.5 ? 0 : 1;
        onixAudio.playMechanicalAssemble(nextEx > 0.5);
        setSimState((prev) => ({ ...prev, explodeFactor: nextEx }));
        break;
      }
      case 'reassemble':
        onixAudio.playMechanicalAssemble(false);
        setSimState((prev) => ({ ...prev, explodeFactor: 0, hoodOpen: false }));
        if (simState.engineStatus === 'off') startEngine();
        break;
    }
  }, [simState, handleToggleIgnition, handleDemoRev, startEngine]);

  const handleRevStart = useCallback(() => {
    if (stateRef.current.engineStatus === 'off') {
      startEngine();
    }
    setSimState((prev) => ({ ...prev, targetThrottle: 1.0 }));
  }, [startEngine]);

  const handleRevEnd = useCallback(() => {
    setSimState((prev) => ({ ...prev, targetThrottle: 0 }));
  }, []);

  const handleThrottleChange = useCallback(
    (val: number) => {
      if (val > 0.05 && stateRef.current.engineStatus === 'off') {
        startEngine();
      }
      setSimState((prev) => ({ ...prev, targetThrottle: val }));
    },
    [startEngine],
  );

  const handleGearChange = useCallback((gear: GearMode) => {
    onixAudio.playGearShift();
    setSimState((prev) => ({ ...prev, gear }));
  }, []);

  const handleDrivingModeChange = useCallback((drivingMode: DrivingMode) => {
    onixAudio.playTurnSignalTick(true);
    setSimState((prev) => ({ ...prev, drivingMode }));
  }, []);

  const handleToggleHeadlights = useCallback(() => {
    onixAudio.playTurnSignalTick(true);
    setSimState((prev) => ({ ...prev, headlightsOn: !prev.headlightsOn }));
  }, []);

  const handleToggleHazards = useCallback(() => {
    setSimState((prev) => ({ ...prev, hazardsOn: !prev.hazardsOn }));
  }, []);

  const handleToggleCabinIsolation = useCallback(() => {
    const nextIso = !stateRef.current.cabinIsolation;
    onixAudio.setCabinIsolation(nextIso);
    setSimState((prev) => ({ ...prev, cabinIsolation: nextIso }));
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !stateRef.current.muted;
    onixAudio.setMuted(nextMuted);
    setSimState((prev) => ({ ...prev, muted: nextMuted }));
  }, []);

  const handleColorSelect = useCallback((color: OnixColorOption) => {
    setSimState((prev) => ({ ...prev, selectedColor: color }));
  }, []);

  const handleResetOdometer = useCallback(() => {
    onixAudio.playTurnSignalTick(true);
    setSimState((prev) => ({ ...prev, odometerKm: 0 }));
  }, []);

  const handleToggleIdentifiers = useCallback(() => {
    onixAudio.playTurnSignalTick(true);
    setSimState((prev) => ({ ...prev, showIdentifiers: !prev.showIdentifiers }));
  }, []);

  const handleSelectPart = useCallback((part: PartIdentifierId | null) => {
    onixAudio.playTurnSignalTick(true);
    setSelectedPart(part);
  }, []);

  const noiseDb =
    simState.engineStatus === 'off'
      ? 34
      : simState.cabinIsolation
        ? Math.round(58 + (simState.rpm / 6500) * 11)
        : Math.round(72 + (simState.rpm / 6500) * 19 + (simState.hoodOpen ? 4 : 0));

  return (
    <div className="min-h-screen w-full bg-[#EFECE4] p-3 sm:p-5 lg:p-6">
      <div className="mx-auto flex w-full max-w-[1380px] flex-col overflow-hidden rounded-2xl border border-[#C8C1B4] bg-[#FAF7F0] shadow-[0_8px_30px_rgba(28,27,24,0.06)]">
        {/* Main Split Diagram Area */}
        <div className="flex flex-col lg:flex-row">
          <StepRail
            steps={ONIX_STEPS}
            activeStep={simState.activeStep}
            engineStatus={simState.engineStatus}
            onSelectStep={handleSelectStep}
            onToggleIgnition={handleToggleIgnition}
          />

          {/* Right Stage Column */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Top Instruction Bar (matching video caption + inline trigger) */}
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E0DAD0] bg-[#FAF7F0] px-5 py-3.5">
              <div className="max-w-2xl">
                <p className="text-[14px] leading-relaxed text-[#292524]">
                  {activeStepObj.description}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleStepInlineAction}
                  className="flex items-center gap-1.5 rounded-md border border-[#1C1B18] bg-[#1C1B18] px-3 py-1.5 text-xs font-semibold text-[#FAF7F0] whitespace-nowrap shrink-0 transition-colors hover:bg-[#33312B]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{activeStepObj.shortAction}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleIdentifiers}
                  title="Exibir ou ocultar identificadores técnicos das peças"
                  className={`hidden sm:flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    simState.showIdentifiers
                      ? 'border-[#E85D2F] bg-[#FFF0EA] text-[#9A3412]'
                      : 'border-[#C8C1B4] bg-[#F3EFE6] text-[#44403C] hover:bg-[#EAE4D7]'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>Identificadores</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCameraTriggerId((n) => n + 1)}
                  title="Recentralizar câmera"
                  className="flex items-center gap-1 rounded-md border border-[#C8C1B4] bg-[#F3EFE6] px-2.5 py-1.5 text-xs font-medium text-[#44403C] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EAE4D7] hover:text-[#1C1B18]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Câmera</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={simState.muted ? 'Ativar áudio' : 'Silenciar áudio'}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    simState.muted
                      ? 'border-[#DC2626] bg-[#FEE2E2] text-[#7F1D1D]'
                      : 'border-[#C8C1B4] bg-[#F3EFE6] text-[#44403C] hover:bg-[#EAE4D7]'
                  }`}
                >
                  {simState.muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{simState.muted ? 'Mudo' : 'Som ativo'}</span>
                </button>
              </div>
            </header>

            {/* Unobstructed 3D Viewport */}
            <main className="relative h-[430px] w-full bg-[#FAF7F0] sm:h-[490px] lg:h-[530px]">
              <OnixStage3D
                simState={simState}
                cameraPreset={activeStepObj.camera}
                cameraTriggerId={cameraTriggerId}
                hazardPhaseOn={hazardPhaseOn}
                selectedPart={selectedPart}
                onSelectPart={handleSelectPart}
              />

              <ControlDock
                simState={simState}
                collapsed={dockCollapsed}
                onToggleCollapse={() => setDockCollapsed((c) => !c)}
                onToggleIgnition={handleToggleIgnition}
                onRevStart={handleRevStart}
                onRevEnd={handleRevEnd}
                onThrottleChange={handleThrottleChange}
                onGearChange={handleGearChange}
                onDrivingModeChange={handleDrivingModeChange}
                onToggleHeadlights={handleToggleHeadlights}
                onToggleHazards={handleToggleHazards}
                onHornStart={() => onixAudio.startHorn()}
                onHornStop={() => onixAudio.stopHorn()}
                onToggleCabinIsolation={handleToggleCabinIsolation}
                onExplodeChange={(val) =>
                  setSimState((prev) => ({ ...prev, explodeFactor: val }))
                }
              />
            </main>
          </div>
        </div>

        {/* Bottom Technical Telemetry Strip + Color Swatches (Video Footer Strip) */}
        <div className="border-t border-[#D6D0C4] bg-[#F5F1E8] px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Spec cells */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Motor:
                </span>
                <span className="font-mono-tabular font-semibold text-[#1C1B18]">
                  1.0 Turbo Flex 116 cv
                </span>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Rotação:
                </span>
                <span className="font-mono-tabular font-semibold text-[#1C1B18]">
                  {Math.round(simState.rpm)} rpm
                </span>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Pressão Turbo:
                </span>
                <span className="font-mono-tabular font-semibold text-[#1C1B18]">
                  {simState.boostBar.toFixed(2)} bar
                </span>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Ruído ({simState.cabinIsolation ? 'cabine' : 'externo'}):
                </span>
                <span className="font-mono-tabular font-semibold text-[#1C1B18]">
                  {noiseDb} dB
                </span>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Câmbio:
                </span>
                <span
                  key={gearShiftPulse ? gearShiftPulse.id : 'static-gear'}
                  className={`font-mono-tabular inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-[#1C1B18] ${
                    gearShiftPulse ? 'animate-gear-shift' : ''
                  }`}
                >
                  <span>
                    {simState.gear === 'D' ? `D${simState.currentGearNumber}` : simState.gear}
                  </span>
                  {gearShiftPulse && (
                    <span className="text-[11px] font-bold text-[#14532D]" aria-hidden="true">
                      {gearShiftPulse.dir === 'up' ? '▲' : '▼'}
                    </span>
                  )}
                  <span className="text-[#57534E] font-medium">· 6 marchas AT</span>
                </span>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              <div className="flex items-center gap-2" aria-label="Medidor de consumo médio de combustível">
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Consumo médio:
                </span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    simState.engineStatus === 'off'
                      ? 'text-[#57534E]'
                      : simState.avgFuelKmL >= 13
                        ? 'text-[#15803D]'
                        : simState.avgFuelKmL >= 8.5
                          ? 'text-[#B45309]'
                          : 'text-[#B91C1C]'
                  }`}
                >
                  {simState.avgFuelKmL.toFixed(1).replace('.', ',')} km/l
                </span>
                <span className="font-mono-tabular text-[11px] text-[#6B675E]">
                  ({simState.drivingMode === 'eco' ? 'Eco' : simState.drivingMode === 'sport' ? 'Sport' : 'Normal'})
                </span>
                <div
                  className="hidden sm:block h-1.5 w-14 overflow-hidden rounded-full bg-[#DED8CC]"
                  title={`Consumo instantâneo: ${simState.instantFuelKmL.toFixed(1).replace('.', ',')} km/l`}
                >
                  <div
                    className={`h-full transition-all duration-150 ${
                      simState.avgFuelKmL >= 13
                        ? 'bg-[#16A34A]'
                        : simState.avgFuelKmL >= 8.5
                          ? 'bg-[#D97706]'
                          : 'bg-[#DC2626]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(8, (simState.avgFuelKmL / 22) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              {/* Dynamic Torque Bar Chart (kgfm) */}
              <div
                className="flex items-center gap-2.5"
                aria-label="Gráfico de barras dinâmico de torque em tempo real"
              >
                <div className="flex flex-col leading-tight">
                  <span className="font-mono-tabular text-[10px] text-[#6B675E] uppercase">
                    Torque
                  </span>
                  <span className="font-mono-tabular text-xs font-semibold text-[#1C1B18]">
                    {simState.torqueKgfm.toFixed(1).replace('.', ',')} kgfm
                  </span>
                </div>

                <div
                  className="flex h-7 items-end gap-[3px] rounded-md border border-[#D6D0C4] bg-[#FAF7F0] px-1.5 py-1"
                  role="img"
                  aria-label={`Torque atual ${simState.torqueKgfm.toFixed(1).replace('.', ',')} de 16,8 kgfm`}
                >
                  {torqueBars.map((val, idx) => {
                    const pct = Math.min(100, Math.max(6, (val / 16.8) * 100));
                    const isPeak = val >= 12.5;
                    const isMid = val >= 6.5 && val < 12.5;
                    return (
                      <div
                        key={idx}
                        className={`w-1.5 rounded-t-[2px] transition-[height,background-color] duration-100 ${
                          val < 0.2
                            ? 'bg-[#D6D0C4]'
                            : isPeak
                              ? 'bg-[#C2410C]'
                              : isMid
                                ? 'bg-[#15803D]'
                                : 'bg-[#57534E]'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    );
                  })}
                </div>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              {/* Dynamic Engine Temperature Indicator (°C) */}
              <div
                className="flex items-center gap-2"
                aria-label="Indicador dinâmico de temperatura do motor"
              >
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Temp. motor:
                </span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    simState.engineTempC >= 100
                      ? 'text-[#B91C1C]'
                      : simState.engineTempC >= 70
                        ? 'text-[#15803D]'
                        : 'text-[#0369A1]'
                  }`}
                >
                  {Math.round(simState.engineTempC)} °C
                </span>
                <span className="font-mono-tabular text-[11px] text-[#6B675E]">
                  ({simState.engineTempC >= 100 ? 'Alta carga' : simState.engineTempC >= 70 ? 'Ideal' : 'Frio'})
                </span>
                <div
                  className="hidden sm:block h-1.5 w-12 overflow-hidden rounded-full bg-[#DED8CC]"
                  title={`Temperatura do líquido de arrefecimento: ${simState.engineTempC.toFixed(1).replace('.', ',')} °C`}
                >
                  <div
                    className={`h-full transition-all duration-150 ${
                      simState.engineTempC >= 100
                        ? 'bg-[#DC2626]'
                        : simState.engineTempC >= 70
                          ? 'bg-[#16A34A]'
                          : 'bg-[#0284C7]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(8, ((simState.engineTempC - 20) / 95) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              {/* Visual Battery Charge Indicator (%) */}
              <div
                className="flex items-center gap-2"
                aria-label="Indicador visual de carga da bateria"
              >
                <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                  Bateria:
                </span>
                <div className="flex items-center gap-1.5">
                  {/* Battery visual icon with dynamic fill */}
                  <div
                    className="relative flex h-3.5 w-6 items-center rounded-[3px] border border-[#57534E] bg-[#FAF7F0] p-[1.5px]"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-[1px] transition-all duration-200 ${
                        simState.batteryPercent >= 90
                          ? 'bg-[#16A34A]'
                          : simState.batteryPercent >= 80
                            ? 'bg-[#D97706]'
                            : 'bg-[#DC2626]'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(8, simState.batteryPercent))}%`,
                      }}
                    />
                    <div className="absolute -right-[3px] top-1/2 h-1.5 w-[2px] -translate-y-1/2 rounded-r-[1px] bg-[#57534E]" />
                  </div>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      simState.batteryPercent >= 90
                        ? 'text-[#15803D]'
                        : simState.batteryPercent >= 80
                          ? 'text-[#B45309]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {Math.round(simState.batteryPercent)}%
                  </span>
                  {(simState.headlightsOn || simState.hazardsOn) && (
                    <span className="font-mono-tabular text-[11px] text-[#6B675E]">
                      (Em uso)
                    </span>
                  )}
                </div>
              </div>

              <span className="text-[#C8C1B4]" aria-hidden="true">
                |
              </span>

              <DigitalOdometer
                distanceKm={simState.odometerKm}
                onReset={handleResetOdometer}
              />
            </div>

            {/* Paint Color Swatches (like video bottom-right) */}
            <div className="flex items-center gap-2.5">
              <span className="font-mono-tabular text-[11px] text-[#6B675E] uppercase">
                Cor: <strong className="font-semibold text-[#1C1B18]">{simState.selectedColor.name}</strong>
              </span>
              <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Cor da carroceria">
                {ONIX_COLORS.map((color) => {
                  const selected = color.id === simState.selectedColor.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={color.name}
                      title={color.name}
                      onClick={() => handleColorSelect(color)}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        selected
                          ? 'scale-115 border-2 border-[#1C1B18] ring-2 ring-[#BCE7CA]'
                          : 'border-[#9C9588] hover:scale-110'
                      }`}
                      style={{ backgroundColor: color.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Editorial Bottom Explanation */}
          <div className="mt-3 border-t border-[#E0DAD0] pt-3 text-[13px] leading-relaxed text-[#44403C]">
            <strong className="font-semibold text-[#1C1B18]">A engenharia por trás:</strong> O
            Chevrolet Onix 2024 combina um bloco 1.0 turbo de 3 cilindros com correia dentada
            banhada a óleo, entregando 16,8 kgfm de torque já a 2.000 rpm. A carroceria sobre a
            plataforma GEM usa aços de alta resistência e isolamento acústico reforçado no
            para-brisa e cofre para manter o interior silencioso mesmo em rotações elevadas.
          </div>
        </div>
      </div>
    </div>
  );
}
