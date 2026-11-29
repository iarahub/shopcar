import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { PART_IDENTIFIERS } from '../data/onixData';
import { CameraPreset, OnixSimulationState, PartIdentifierId } from '../types/car';
import { createOnixModel, OnixSceneHandles } from './onixModel';

interface OnixStage3DProps {
  simState: OnixSimulationState;
  cameraPreset: CameraPreset;
  cameraTriggerId: number;
  hazardPhaseOn: boolean;
  selectedPart: PartIdentifierId | null;
  onSelectPart: (part: PartIdentifierId | null) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _scratchVec = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const OnixStage3D: React.FC<OnixStage3DProps> = ({
  simState,
  cameraPreset,
  cameraTriggerId,
  hazardPhaseOn,
  selectedPart,
  onSelectPart,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const simStateRef = useRef(simState);
  const hazardPhaseRef = useRef(hazardPhaseOn);
  const selectedPartRef = useRef<PartIdentifierId | null>(selectedPart);
  const hoveredPartRef = useRef<PartIdentifierId | null>(null);
  const stageSizeRef = useRef({ w: 900, h: 530 });

  const lineRefs = useRef<Partial<Record<PartIdentifierId, SVGPolylineElement | null>>>({});
  const ringRefs = useRef<Partial<Record<PartIdentifierId, SVGCircleElement | null>>>({});
  const dotRefs = useRef<Partial<Record<PartIdentifierId, SVGCircleElement | null>>>({});

  const [hoveredPart, setHoveredPart] = useState<PartIdentifierId | null>(null);
  const [webglError, setWebglError] = useState(false);

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({
    active: true,
    pos: cameraPreset.position,
    target: cameraPreset.target,
  });

  useEffect(() => {
    simStateRef.current = simState;
  }, [simState]);

  useEffect(() => {
    hazardPhaseRef.current = hazardPhaseOn;
  }, [hazardPhaseOn]);

  useEffect(() => {
    selectedPartRef.current = selectedPart;
  }, [selectedPart]);

  useEffect(() => {
    hoveredPartRef.current = hoveredPart;
  }, [hoveredPart]);

  useEffect(() => {
    cameraGoalRef.current = {
      active: true,
      pos: cameraPreset.position,
      target: cameraPreset.target,
    };
  }, [cameraPreset, cameraTriggerId]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = mountEl.clientWidth || 900;
    const initH = mountEl.clientHeight || 530;
    stageSizeRef.current = { w: initW, h: initH };
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfaf7f0);
    scene.fog = new THREE.Fog(0xfaf7f0, 12, 26);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 60);
    camera.position.set(...cameraPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.4;
    controls.maxDistance = 9.5;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.set(...cameraPreset.target);
    controls.update();

    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xe7dfd1, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(5.5, 7.5, 5.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 4.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.85);
    rimLight.position.set(-5.0, 4.0, -4.5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xffffff, 2.8, 4.5, 2.2);
      softboxTop.position.set(0, 4.2, 0.6);
      softboxTop.lookAt(0, 0.5, 0);
      scene.add(softboxTop);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const onix: OnixSceneHandles = createOnixModel(
      simStateRef.current.selectedColor,
      isSoftwareGl,
      maxAniso,
    );
    scene.add(onix.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let hoodAngle = 0;
    let explodeCurrent = 0;
    let engineSpinAngle = 0;
    let wheelSpinAngle = 0;
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    const resizeObserver = new ResizeObserver(() => {
      if (!mountEl || disposed) return;
      const w = mountEl.clientWidth;
      const h = mountEl.clientHeight;
      if (w > 0 && h > 0) {
        stageSizeRef.current = { w, h };
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(mountEl);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateCalloutLeaderLines(show: boolean) {
      const { w, h } = stageSizeRef.current;
      if (!show || w < 640) return;

      const labelWidth = w >= 1024 ? 196 : 164;
      const marginX = 18;

      for (let i = 0; i < PART_IDENTIFIERS.length; i++) {
        const meta = PART_IDENTIFIERS[i];
        const anchor = onix.anchorTargets[meta.id];
        const polyEl = lineRefs.current[meta.id];
        const ringEl = ringRefs.current[meta.id];
        const dotEl = dotRefs.current[meta.id];
        if (!anchor || !polyEl || !ringEl || !dotEl) continue;

        anchor.getWorldPosition(_projVec);
        _projVec.project(camera);

        if (_projVec.z > 1) {
          polyEl.style.opacity = '0';
          ringEl.style.opacity = '0';
          dotEl.style.opacity = '0';
          continue;
        }

        const ax = (_projVec.x * 0.5 + 0.5) * w;
        const ay = (-_projVec.y * 0.5 + 0.5) * h;

        const labelY = meta.topPct * h + 21;
        const startX = meta.side === 'left' ? marginX : w - marginX;
        const elbowX = meta.side === 'left' ? marginX + labelWidth : w - marginX - labelWidth;

        polyEl.setAttribute(
          'points',
          `${startX.toFixed(1)},${labelY.toFixed(1)} ${elbowX.toFixed(1)},${labelY.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)}`,
        );
        ringEl.setAttribute('cx', ax.toFixed(1));
        ringEl.setAttribute('cy', ay.toFixed(1));
        dotEl.setAttribute('cx', ax.toFixed(1));
        dotEl.setAttribute('cy', ay.toFixed(1));

        polyEl.style.opacity = '1';
        ringEl.style.opacity = '1';
        dotEl.style.opacity = '1';
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = now * 0.001;

      const s = simStateRef.current;

      // 1. Update paint color dynamically
      onix.paintMaterial.color.set(s.selectedColor.hex);
      onix.paintMaterial.metalness = s.selectedColor.metallic;
      onix.paintMaterial.roughness = s.selectedColor.roughness;

      // 2. Smoothly damp Hood angle (0 .. 42 deg)
      const targetHoodRad = s.hoodOpen ? THREE.MathUtils.degToRad(42) : 0;
      hoodAngle = THREE.MathUtils.damp(hoodAngle, targetHoodRad, 7, dt);
      onix.hoodGroup.rotation.z = hoodAngle;

      // 3. Smoothly damp Exploded View separation
      explodeCurrent = THREE.MathUtils.damp(explodeCurrent, s.explodeFactor, 5.5, dt);
      onix.explodedOffsets.forEach((offset, obj) => {
        const base = onix.basePositions.get(obj);
        if (base) {
          _scratchVec.copy(offset).multiplyScalar(explodeCurrent);
          obj.position.copy(base).add(_scratchVec);
        }
      });

      // 4. Engine vibration, pulley spin & exhaust pulses
      const engineBase = onix.basePositions.get(onix.engineGroup)!;
      const engineOffset = onix.explodedOffsets.get(onix.engineGroup)!;
      if (s.engineStatus === 'cranking') {
        const crankShake = Math.sin(elapsed * 29) * 0.008;
        onix.engineGroup.position.y =
          engineBase.y + engineOffset.y * explodeCurrent + crankShake;
        onix.engineGroup.rotation.x = Math.sin(elapsed * 28) * 0.03;
        engineSpinAngle += dt * 12;
        onix.pulleyGroup.rotation.z = -engineSpinAngle;
      } else if (s.engineStatus === 'running') {
        const rpmRatio = s.rpm / 6500;
        const vibAmp = 0.002 + rpmRatio * 0.0045;
        const vibFreq = (s.rpm / 60) * 1.5 * Math.PI;
        onix.engineGroup.position.y =
          engineBase.y +
          engineOffset.y * explodeCurrent +
          Math.sin(elapsed * vibFreq) * vibAmp;
        onix.engineGroup.rotation.x =
          Math.sin(elapsed * vibFreq * 0.5) * (0.005 + s.targetThrottle * 0.025);
        engineSpinAngle += dt * (10 + rpmRatio * 65);
        onix.pulleyGroup.rotation.z = -engineSpinAngle;
      } else {
        onix.engineGroup.rotation.x = THREE.MathUtils.damp(onix.engineGroup.rotation.x, 0, 8, dt);
      }

      // 5. Wheel spin when Gear is in D or R and engine running
      if (s.engineStatus === 'running' && (s.gear === 'D' || s.gear === 'R')) {
        const dir = s.gear === 'R' ? -1 : 1;
        const speedRad = s.speedKmh / 3.6 / 0.3;
        wheelSpinAngle += dir * Math.max(speedRad, 1.8) * dt;
      }
      onix.wheels.forEach((w) => {
        w.rotation.z = -wheelSpinAngle;
      });

      // 6. Lighting emissive states
      const isAccOn = s.engineStatus !== 'off';
      onix.drlMaterial.emissiveIntensity = isAccOn || s.headlightsOn ? 2.4 : 0.15;
      onix.headlightBulbMaterial.emissiveIntensity = s.headlightsOn ? 3.5 : isAccOn ? 0.45 : 0.08;
      onix.taillightMaterial.emissiveIntensity = s.headlightsOn ? 2.2 : isAccOn ? 0.7 : 0.18;
      onix.brakeLightMaterial.emissiveIntensity =
        s.gear === 'P' || s.targetThrottle < 0.03 ? 1.8 : 0.4;
      onix.turnSignalMaterial.emissiveIntensity =
        s.hazardsOn && hazardPhaseRef.current ? 3.4 : 0.0;

      // 7. Exhaust pulses
      onix.exhaustParticles.forEach((p, idx) => {
        const mat = p.material as THREE.MeshBasicMaterial;
        if (s.engineStatus !== 'running') {
          mat.opacity = 0;
          return;
        }
        const cycle = (elapsed * (1.2 + (s.rpm / 6500) * 3.5) + idx / 6) % 1;
        p.position.x = -1.98 - cycle * 1.15;
        p.scale.setScalar(0.65 + cycle * 1.65);
        mat.opacity = (1 - cycle) * (0.14 + s.targetThrottle * 0.28);
      });

      // 8. Acoustic NVH Visualization (Step 4)
      const showAcoustic = s.activeStep === 'acoustic';
      onix.acousticGroup.visible = showAcoustic;
      if (showAcoustic) {
        onix.acousticOuterRings.forEach((ring, idx) => {
          const phase = (elapsed * 1.6 + idx * 0.28) % 1;
          const side = idx < 3 ? 1 : -1;
          ring.position.z = side * (1.55 - phase * 0.72);
          const m = ring.material as THREE.MeshBasicMaterial;
          m.opacity = (1 - phase) * (s.cabinIsolation ? 0.85 : 0.55);
        });
        const shieldMat = onix.acousticShield.material as THREE.MeshBasicMaterial;
        shieldMat.opacity = s.cabinIsolation ? 0.18 + Math.sin(elapsed * 3) * 0.04 : 0.04;
      }

      // 9. CAD Signal-Orange Part Highlight (ÉPURE effect)
      const activeHighlightId = hoveredPartRef.current ?? selectedPartRef.current;
      (Object.keys(onix.highlightLines) as PartIdentifierId[]).forEach((partId) => {
        const shouldShow = s.showIdentifiers && activeHighlightId === partId;
        const lines = onix.highlightLines[partId];
        for (let i = 0; i < lines.length; i++) {
          lines[i].visible = shouldShow;
        }
      });

      // 10. Smooth Camera Preset Interpolation
      if (cameraGoalRef.current.active) {
        _camTargetPos.set(...cameraGoalRef.current.pos);
        _camTargetLook.set(...cameraGoalRef.current.target);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 4.8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 4.8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 4.8, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, 4.8, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, 4.8, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, 4.8, dt);

        if (
          camera.position.distanceTo(_camTargetPos) < 0.015 &&
          controls.target.distanceTo(_camTargetLook) < 0.015
        ) {
          cameraGoalRef.current.active = false;
        }
      }

      controls.update();
      onix.carGroup.updateMatrixWorld(true);
      updateCalloutLeaderLines(s.showIdentifiers);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      onix.carGroup.updateMatrixWorld(true);
      updateCalloutLeaderLines(simStateRef.current.showIdentifiers);
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      onix.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#FAF7F0] p-8 text-center">
        <div className="max-w-md border border-[#D6D0C4] bg-[#F3EFE6] p-6">
          <p className="font-display text-base font-semibold text-[#1C1B18]">
            Renderização 3D indisponível neste navegador
          </p>
          <p className="mt-2 text-sm text-[#57534E]">
            Os controles de partida e áudio real do motor 1.0 Turbo continuam ativos na barra inferior.
          </p>
        </div>
      </div>
    );
  }

  const activeHighlight = hoveredPart ?? selectedPart;

  return (
    <div className="relative h-full w-full select-none">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Visualizador 3D interativo do Chevrolet Onix 2024"
      />

      {/* ÉPURE-Style Technical Blueprint Identifiers Overlay */}
      {simState.showIdentifiers && (
        <div className="pointer-events-none absolute inset-0 z-10 hidden sm:block overflow-hidden">
          {/* Subtle Architectural Corner Registration Marks */}
          <span className="absolute top-3 left-3 h-3 w-3 border-t border-l border-[#9C9588]" />
          <span className="absolute top-3 right-3 h-3 w-3 border-t border-r border-[#9C9588]" />
          <span className="absolute bottom-3 left-3 h-3 w-3 border-b border-l border-[#9C9588]" />
          <span className="absolute bottom-3 right-3 h-3 w-3 border-b border-r border-[#9C9588]" />

          {/* SVG Leader Lines & Anchor Dots */}
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {PART_IDENTIFIERS.map((item) => {
              const isHighlighted = activeHighlight === item.id;
              const isDimmed = activeHighlight !== null && !isHighlighted;
              const strokeColor = isHighlighted ? '#E85D2F' : '#57534E';

              return (
                <g
                  key={item.id}
                  style={{
                    opacity: isDimmed ? 0.32 : 1,
                    transition: 'opacity 160ms ease',
                  }}
                >
                  <polyline
                    ref={(el) => {
                      lineRefs.current[item.id] = el;
                    }}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isHighlighted ? 1.5 : 1}
                  />
                  <circle
                    ref={(el) => {
                      ringRefs.current[item.id] = el;
                    }}
                    r={isHighlighted ? 5.5 : 4}
                    fill="#FAF7F0"
                    stroke={strokeColor}
                    strokeWidth={1.35}
                  />
                  <circle
                    ref={(el) => {
                      dotRefs.current[item.id] = el;
                    }}
                    r={isHighlighted ? 2.4 : 1.8}
                    fill={strokeColor}
                  />
                </g>
              );
            })}
          </svg>

          {/* Left & Right Numbered Callout Labels */}
          {PART_IDENTIFIERS.map((item) => {
            const isHighlighted = activeHighlight === item.id;
            const isDimmed = activeHighlight !== null && !isHighlighted;
            const isLeft = item.side === 'left';

            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setHoveredPart(item.id)}
                onMouseLeave={() => setHoveredPart(null)}
                onFocus={() => setHoveredPart(item.id)}
                onBlur={() => setHoveredPart(null)}
                onClick={() => onSelectPart(selectedPart === item.id ? null : item.id)}
                style={{
                  top: `${item.topPct * 100}%`,
                  opacity: isDimmed ? 0.42 : 1,
                }}
                className={`pointer-events-auto absolute w-[164px] lg:w-[196px] cursor-pointer transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-[#E85D2F] ${
                  isLeft ? 'left-[18px] text-left' : 'right-[18px] text-right'
                }`}
              >
                <div
                  className={`font-mono-tabular text-[11px] font-semibold tracking-wider whitespace-nowrap transition-colors ${
                    isHighlighted ? 'text-[#E85D2F]' : 'text-[#1C1B18]'
                  }`}
                >
                  <span>{item.code}</span>
                  <span className="ml-1.5">{item.title}</span>
                </div>
                <div className="mt-1.5 font-mono-tabular text-[9px] tracking-wide text-[#6B675E] whitespace-nowrap truncate">
                  {item.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
