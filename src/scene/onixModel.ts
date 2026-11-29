import * as THREE from 'three';
import { OnixColorOption, PartIdentifierId } from '../types/car';

export interface OnixSceneHandles {
  root: THREE.Group;
  carGroup: THREE.Group;
  bodyGroup: THREE.Group;
  hoodGroup: THREE.Group;
  engineGroup: THREE.Group;
  pulleyGroup: THREE.Group;
  transmissionGroup: THREE.Group;
  lightsGroup: THREE.Group;
  interiorGroup: THREE.Group;
  glassGroup: THREE.Group;
  exhaustGroup: THREE.Group;
  suspensionGroup: THREE.Group;
  wheels: THREE.Group[];
  wheelAssemblies: THREE.Group[];
  brakeDiscs: THREE.Group[];
  acousticGroup: THREE.Group;
  acousticOuterRings: THREE.Mesh[];
  acousticShield: THREE.Mesh;
  exhaustParticles: THREE.Mesh[];
  paintMaterial: THREE.MeshPhysicalMaterial;
  drlMaterial: THREE.MeshStandardMaterial;
  headlightBulbMaterial: THREE.MeshStandardMaterial;
  taillightMaterial: THREE.MeshStandardMaterial;
  turnSignalMaterial: THREE.MeshStandardMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  explodedOffsets: Map<THREE.Object3D, THREE.Vector3>;
  basePositions: Map<THREE.Object3D, THREE.Vector3>;
  anchorTargets: Record<PartIdentifierId, THREE.Object3D>;
  highlightLines: Record<PartIdentifierId, THREE.LineSegments[]>;
  dispose: () => void;
}

function createStudioMatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d')!;

  // Soft mint-sage desk mat background matching video aesthetic
  ctx.fillStyle = '#D5E1D6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(28, 27, 24, 0.055)';
  ctx.lineWidth = 2;
  const step = 80;
  for (let x = step; x < canvas.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x, canvas.height - 40);
    ctx.stroke();
  }
  for (let y = step; y < canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(canvas.width - 40, y);
    ctx.stroke();
  }

  // Outer perimeter technical border
  ctx.strokeStyle = 'rgba(28, 27, 24, 0.2)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);

  // Wheelbase ruler ticks along center
  ctx.strokeStyle = 'rgba(28, 27, 24, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(420, 1080);
  ctx.lineTo(1628, 1080);
  ctx.stroke();
  for (let x = 420; x <= 1628; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 1068);
    ctx.lineTo(x, 1092);
    ctx.stroke();
  }

  // Technical labels
  ctx.fillStyle = 'rgba(28, 27, 24, 0.62)';
  ctx.font = '600 34px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('ONIX 2024 · PLATAFORMA GEM', canvas.width - 78, canvas.height - 80);

  ctx.textAlign = 'left';
  ctx.font = '500 26px "IBM Plex Mono", monospace';
  ctx.fillText('ENTRE-EIXOS 2.551 MM · TURBO FLEX', 78, canvas.height - 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 128, 25, 256, 128, 240);
  grad.addColorStop(0, 'rgba(20, 22, 20, 0.55)');
  grad.addColorStop(0.55, 'rgba(20, 22, 20, 0.28)');
  grad.addColorStop(1, 'rgba(20, 22, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLicensePlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F7F8F9';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#003399';
  ctx.fillRect(0, 0, 512, 34);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BRASIL · MERCOSUL', 256, 23);

  ctx.fillStyle = '#141414';
  ctx.font = 'bold 68px "IBM Plex Mono", monospace';
  ctx.fillText('ONX2E24', 256, 122);

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createEngineCoverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#24272B';
  ctx.fillRect(0, 0, 512, 256);

  // Brushed aluminum ribs
  ctx.fillStyle = '#363A40';
  for (let y = 24; y < 232; y += 36) {
    ctx.fillRect(24, y, 464, 14);
  }

  ctx.fillStyle = '#E6E8EB';
  ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TURBO 1.0 FLEX', 256, 124);

  ctx.fillStyle = '#D4A843';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText('CSS PRIME · 3 CILINDROS', 256, 168);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTireBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#262626';
  for (let x = 0; x < 256; x += 16) {
    ctx.fillRect(x, 6, 6, 22);
    ctx.fillRect(x + 8, 36, 6, 22);
  }
  ctx.fillRect(0, 29, 256, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  return tex;
}

function createMyLinkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F1722';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle MyLink UI tiles
  ctx.fillStyle = '#1E3A5F';
  ctx.fillRect(28, 36, 210, 184);
  ctx.fillStyle = '#1B4332';
  ctx.fillRect(256, 36, 110, 86);
  ctx.fillStyle = '#5B3A1B';
  ctx.fillRect(380, 36, 104, 86);
  ctx.fillStyle = '#27303F';
  ctx.fillRect(256, 134, 228, 86);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('MyLink 8"', 46, 80);
  ctx.font = '18px monospace';
  ctx.fillStyle = '#93C5FD';
  ctx.fillText('ONIX PREMIER', 46, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildSideFlankGeometry(): THREE.ExtrudeGeometry {
  // Side profile of Onix 2024 flank with real front & rear wheel arch cutouts
  // Coordinates: X = car length (-1.94 rear .. +1.98 front), Y = height above ground
  const s = new THREE.Shape();

  // Start behind rear bumper bottom
  s.moveTo(-1.86, 0.25);
  // Rear wheel arch cutout (center at X = -1.25, radius = 0.365)
  s.lineTo(-1.62, 0.25);
  s.absarc(-1.25, 0.3, 0.37, Math.PI, 0, true);
  // Rocker sill between wheels
  s.lineTo(0.88, 0.24);
  // Front wheel arch cutout (center at X = +1.25, radius = 0.365)
  s.absarc(1.25, 0.3, 0.37, Math.PI, 0, true);
  // Front lower bumper lip
  s.lineTo(1.9, 0.23);
  s.lineTo(1.96, 0.44);
  // Nose & front fender peak (stops at hood line)
  s.lineTo(1.88, 0.72);
  s.lineTo(1.52, 0.82);
  // Beltline toward A-pillar base
  s.lineTo(0.72, 0.87);
  // Lower beltline along doors up to C-pillar
  s.lineTo(-1.05, 0.94);
  s.lineTo(-1.74, 0.88);
  // Rear hatch corner down to bumper
  s.lineTo(-1.92, 0.56);
  s.lineTo(-1.86, 0.25);

  const geo = new THREE.ExtrudeGeometry(s, {
    steps: 2,
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geo.computeVertexNormals();
  return geo;
}

function buildRoofPillarGeometry(): THREE.ExtrudeGeometry {
  // Sculpted upper greenhouse frame (A-pillar, roof arc, C-pillar)
  const s = new THREE.Shape();
  s.moveTo(-1.72, 0.88);
  s.lineTo(-1.42, 1.37);
  s.quadraticCurveTo(-0.55, 1.47, 0.22, 1.38);
  s.lineTo(0.74, 0.87);
  s.lineTo(0.56, 0.87);
  s.lineTo(0.14, 1.31);
  s.quadraticCurveTo(-0.52, 1.38, -1.18, 1.29);
  s.lineTo(-1.38, 0.9);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    steps: 1,
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.computeVertexNormals();
  return geo;
}

function buildHoodGeometry(): THREE.ExtrudeGeometry {
  // Hood profile from cowl (X=0.76) to front nose (X=1.88), translated so hinge is at X=0
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.56, -0.05);
  s.quadraticCurveTo(0.95, -0.1, 1.12, -0.18);
  s.lineTo(1.1, -0.22);
  s.quadraticCurveTo(0.88, -0.14, 0.54, -0.09);
  s.lineTo(0, -0.04);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    steps: 2,
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.62);
  geo.computeVertexNormals();
  return geo;
}

export function createOnixModel(
  initialColor: OnixColorOption,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): OnixSceneHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const carGroup = new THREE.Group();
  root.add(carGroup);

  const explodedOffsets = new Map<THREE.Object3D, THREE.Vector3>();
  const basePositions = new Map<THREE.Object3D, THREE.Vector3>();

  const registerExplodable = (obj: THREE.Object3D, offset: [number, number, number]) => {
    basePositions.set(obj, obj.position.clone());
    explodedOffsets.set(obj, new THREE.Vector3(...offset));
  };

  // --- Shared PBR Materials ---
  const paintMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialColor.hex),
      metalness: initialColor.metallic,
      roughness: initialColor.roughness,
      clearcoat: initialColor.clearcoat,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
    }),
  );

  const trimBlackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b1d20,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );

  const glossBlackMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x111214,
      roughness: 0.14,
      metalness: 0.25,
      clearcoat: 1.0,
    }),
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6eaee,
      metalness: 0.96,
      roughness: 0.12,
    }),
  );

  const goldBowtieMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9a838,
      metalness: 0.82,
      roughness: 0.24,
    }),
  );

  const aluminumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbac2ca,
      metalness: 0.82,
      roughness: 0.34,
    }),
  );

  const castIronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x45494e,
      metalness: 0.65,
      roughness: 0.58,
    }),
  );

  const tireBumpTex = track(createTireBumpTexture());
  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x191a1c,
      roughness: 0.86,
      metalness: 0.04,
      bumpMap: tireBumpTex,
      bumpScale: 0.015,
    }),
  );

  const alloyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd7dde4,
      metalness: 0.92,
      roughness: 0.18,
    }),
  );

  const caliperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8242b,
      metalness: 0.4,
      roughness: 0.32,
    }),
  );

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbe7ef,
      metalness: 0.05,
      roughness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 0.88,
      ior: 1.52,
      thickness: 0.08,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );

  const drlMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe6f2ff,
      emissiveIntensity: 0.25,
      roughness: 0.15,
    }),
  );

  const headlightBulbMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xeaf4ff,
      emissive: 0xdbeeff,
      emissiveIntensity: 0.15,
      roughness: 0.1,
    }),
  );

  const taillightMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0x991118,
      emissive: 0xd91c24,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    }),
  );

  const brakeLightMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0xef4444,
      emissiveIntensity: 0.2,
      roughness: 0.2,
    }),
  );

  const turnSignalMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
      roughness: 0.25,
    }),
  );

  // --- 0. STUDIO DESK MAT & CONTACT SHADOW ---
  const matTex = track(createStudioMatTexture(maxAnisotropy));
  const studioMatGeo = track(new THREE.BoxGeometry(5.6, 0.025, 3.4));
  const studioMatMat = track(
    new THREE.MeshStandardMaterial({
      map: matTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const studioMatMesh = new THREE.Mesh(studioMatGeo, studioMatMat);
  studioMatMesh.position.set(0, -0.014, 0);
  studioMatMesh.receiveShadow = true;
  root.add(studioMatMesh);

  const shadowTex = track(createContactShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(4.5, 2.3));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.004, 0);
  root.add(shadowPlane);

  // --- 1. BODY SHELL GROUP ---
  const bodyGroup = new THREE.Group();
  carGroup.add(bodyGroup);
  registerExplodable(bodyGroup, [0, 0.85, 0]);

  const flankGeo = track(buildSideFlankGeometry());
  const rightFlank = new THREE.Mesh(flankGeo, paintMaterial);
  rightFlank.position.set(0, 0, 0.66);
  rightFlank.castShadow = true;
  rightFlank.receiveShadow = true;
  bodyGroup.add(rightFlank);

  const leftFlank = new THREE.Mesh(flankGeo, paintMaterial);
  leftFlank.position.set(0, 0, -0.8);
  leftFlank.castShadow = true;
  leftFlank.receiveShadow = true;
  bodyGroup.add(leftFlank);

  // Door shut lines / subtle black rocker skirts
  const rockerGeo = track(new THREE.BoxGeometry(1.78, 0.08, 1.62));
  const rocker = new THREE.Mesh(rockerGeo, trimBlackMat);
  rocker.position.set(0.0, 0.25, 0);
  rocker.castShadow = true;
  bodyGroup.add(rocker);

  // Under-cabin floorpan
  const floorGeo = track(new THREE.BoxGeometry(2.5, 0.06, 1.36));
  const floorPan = new THREE.Mesh(floorGeo, trimBlackMat);
  floorPan.position.set(-0.22, 0.28, 0);
  floorPan.receiveShadow = true;
  bodyGroup.add(floorPan);

  // Front radiator support & bumper core (leaves engine bay open above!)
  const frontApronGeo = track(new THREE.BoxGeometry(0.28, 0.42, 1.54));
  const frontApron = new THREE.Mesh(frontApronGeo, paintMaterial);
  frontApron.position.set(1.82, 0.44, 0);
  frontApron.castShadow = true;
  bodyGroup.add(frontApron);

  const frontSplitterGeo = track(new THREE.BoxGeometry(0.32, 0.07, 1.56));
  const frontSplitter = new THREE.Mesh(frontSplitterGeo, trimBlackMat);
  frontSplitter.position.set(1.84, 0.23, 0);
  bodyGroup.add(frontSplitter);

  // Rear tailgate + bumper
  const rearTailgateGeo = track(new THREE.BoxGeometry(0.32, 0.56, 1.48));
  const rearTailgate = new THREE.Mesh(rearTailgateGeo, paintMaterial);
  rearTailgate.position.set(-1.74, 0.62, 0);
  rearTailgate.rotation.z = -0.18;
  rearTailgate.castShadow = true;
  bodyGroup.add(rearTailgate);

  const rearBumperGeo = track(new THREE.BoxGeometry(0.24, 0.24, 1.58));
  const rearBumper = new THREE.Mesh(rearBumperGeo, trimBlackMat);
  rearBumper.position.set(-1.82, 0.34, 0);
  bodyGroup.add(rearBumper);

  // Roof panel & sculpted spoiler
  const roofGeo = track(new THREE.BoxGeometry(1.52, 0.055, 1.36));
  const roofPanel = new THREE.Mesh(roofGeo, paintMaterial);
  roofPanel.position.set(-0.48, 1.4, 0);
  roofPanel.castShadow = true;
  bodyGroup.add(roofPanel);

  const spoilerGeo = track(new THREE.BoxGeometry(0.28, 0.06, 1.32));
  const spoiler = new THREE.Mesh(spoilerGeo, glossBlackMat);
  spoiler.position.set(-1.38, 1.38, 0);
  spoiler.rotation.z = 0.14;
  bodyGroup.add(spoiler);

  // Side greenhouse pillar arches
  const pillarGeo = track(buildRoofPillarGeometry());
  const rightPillar = new THREE.Mesh(pillarGeo, paintMaterial);
  rightPillar.position.set(0, 0, 0.65);
  rightPillar.castShadow = true;
  bodyGroup.add(rightPillar);

  const leftPillar = new THREE.Mesh(pillarGeo, paintMaterial);
  leftPillar.position.set(0, 0, -0.74);
  leftPillar.castShadow = true;
  bodyGroup.add(leftPillar);

  // B-Pillar gloss black trim
  const bPillarGeo = track(new THREE.BoxGeometry(0.11, 0.44, 1.44));
  const bPillar = new THREE.Mesh(bPillarGeo, glossBlackMat);
  bPillar.position.set(-0.22, 1.12, 0);
  bodyGroup.add(bPillar);

  // Side mirrors + turn indicator strips
  const mirrorArmGeo = track(new THREE.BoxGeometry(0.1, 0.06, 0.16));
  const mirrorCapGeo = track(new THREE.BoxGeometry(0.14, 0.09, 0.18));
  const mirrorBlinkGeo = track(new THREE.BoxGeometry(0.03, 0.025, 0.14));

  [-1, 1].forEach((side) => {
    const mirror = new THREE.Group();
    mirror.position.set(0.55, 0.92, side * 0.84);
    const arm = new THREE.Mesh(mirrorArmGeo, trimBlackMat);
    arm.position.set(0, -0.02, -side * 0.05);
    const cap = new THREE.Mesh(mirrorCapGeo, paintMaterial);
    cap.castShadow = true;
    const blink = new THREE.Mesh(mirrorBlinkGeo, turnSignalMaterial);
    blink.position.set(0.06, 0, side * 0.01);
    mirror.add(arm, cap, blink);
    bodyGroup.add(mirror);
  });

  // Door handles
  const handleGeo = track(new THREE.BoxGeometry(0.16, 0.035, 0.04));
  [-1, 1].forEach((side) => {
    [0.12, -0.58].forEach((hx) => {
      const handle = new THREE.Mesh(handleGeo, chromeMat);
      handle.position.set(hx, 0.81, side * 0.81);
      bodyGroup.add(handle);
    });
  });

  // License plates
  const plateTex = track(createLicensePlateTexture(maxAnisotropy));
  const plateGeo = track(new THREE.BoxGeometry(0.02, 0.12, 0.42));
  const plateMat = track(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.4,
      metalness: 0.1,
    }),
  );
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(1.975, 0.36, 0);
  bodyGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(-1.94, 0.38, 0);
  bodyGroup.add(rearPlate);

  // --- 2. ARTICULATED HOOD GROUP ---
  const hoodGroup = new THREE.Group();
  hoodGroup.position.set(0.76, 0.89, 0); // Pivot at windshield cowl!
  carGroup.add(hoodGroup);
  registerExplodable(hoodGroup, [0.35, 1.45, 0]);

  const hoodGeo = track(buildHoodGeometry());
  const hoodMesh = new THREE.Mesh(hoodGeo, paintMaterial);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  hoodGroup.add(hoodMesh);

  // Hood acoustic insulation mat underneath
  const hoodPadGeo = track(new THREE.BoxGeometry(0.86, 0.02, 1.02));
  const hoodPad = new THREE.Mesh(hoodPadGeo, trimBlackMat);
  hoodPad.position.set(0.5, -0.09, 0);
  hoodPad.rotation.z = -0.11;
  hoodGroup.add(hoodPad);

  // --- 3. 1.0 TURBO FLEX 3-CYLINDER ENGINE BAY GROUP ---
  const engineGroup = new THREE.Group();
  engineGroup.position.set(1.32, 0.56, 0);
  carGroup.add(engineGroup);
  registerExplodable(engineGroup, [0.85, 0.8, -0.55]);

  // Engine block
  const blockGeo = track(new THREE.BoxGeometry(0.46, 0.34, 0.34));
  const blockMesh = new THREE.Mesh(blockGeo, castIronMat);
  blockMesh.castShadow = true;
  engineGroup.add(blockMesh);

  // Ribbed Aluminum Valve Cover with "TURBO 1.0 FLEX" decal
  const coverTex = track(createEngineCoverTexture(maxAnisotropy));
  const valveCoverGeo = track(new THREE.BoxGeometry(0.42, 0.1, 0.3));
  const valveCoverMat = track(
    new THREE.MeshStandardMaterial({
      map: coverTex,
      roughness: 0.38,
      metalness: 0.65,
    }),
  );
  const valveCover = new THREE.Mesh(valveCoverGeo, valveCoverMat);
  valveCover.position.set(0, 0.21, 0);
  valveCover.castShadow = true;
  engineGroup.add(valveCover);

  // 3 Ignition Coils (3-cylinder signature!)
  const coilGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 16));
  [-0.12, 0, 0.12].forEach((cx) => {
    const coil = new THREE.Mesh(coilGeo, trimBlackMat);
    coil.position.set(cx, 0.27, -0.04);
    engineGroup.add(coil);
  });

  // Turbocharger snail housing + chrome compressor pipe
  const turboSnailGeo = track(new THREE.TorusGeometry(0.075, 0.035, 12, 24));
  const turboSnail = new THREE.Mesh(turboSnailGeo, aluminumMat);
  turboSnail.position.set(0.24, 0.05, 0.12);
  turboSnail.rotation.y = Math.PI / 2;
  engineGroup.add(turboSnail);

  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, 0.09, 0.12),
    new THREE.Vector3(0.32, 0.16, 0.22),
    new THREE.Vector3(0.14, 0.22, 0.24),
    new THREE.Vector3(-0.08, 0.16, 0.18),
  ]);
  const chargePipeGeo = track(new THREE.TubeGeometry(pipeCurve, 24, 0.026, 12, false));
  const chargePipe = new THREE.Mesh(chargePipeGeo, chromeMat);
  engineGroup.add(chargePipe);

  // Battery 60Ah + Air Filter Box + Coolant Tank
  const batteryGeo = track(new THREE.BoxGeometry(0.24, 0.2, 0.18));
  const battery = new THREE.Mesh(batteryGeo, trimBlackMat);
  battery.position.set(-0.18, 0.04, -0.38);
  engineGroup.add(battery);

  const posTermGeo = track(new THREE.BoxGeometry(0.04, 0.03, 0.04));
  const posTerm = new THREE.Mesh(posTermGeo, caliperMat);
  posTerm.position.set(-0.12, 0.15, -0.34);
  engineGroup.add(posTerm);

  const airboxGeo = track(new THREE.BoxGeometry(0.22, 0.18, 0.2));
  const airbox = new THREE.Mesh(airboxGeo, glossBlackMat);
  airbox.position.set(0.16, 0.05, -0.36);
  engineGroup.add(airbox);

  // Rotating Crankshaft / Alternator Pulleys
  const pulleyGroup = new THREE.Group();
  pulleyGroup.position.set(0.0, 0.04, 0.2);
  engineGroup.add(pulleyGroup);

  const pulleyWheelGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.03, 20));
  const pulleySpokeGeo = track(new THREE.BoxGeometry(0.11, 0.014, 0.036));
  const crankPulley = new THREE.Group();
  const pw = new THREE.Mesh(pulleyWheelGeo, aluminumMat);
  pw.rotation.x = Math.PI / 2;
  const ps1 = new THREE.Mesh(pulleySpokeGeo, trimBlackMat);
  const ps2 = new THREE.Mesh(pulleySpokeGeo, trimBlackMat);
  ps2.rotation.z = Math.PI / 2;
  crankPulley.add(pw, ps1, ps2);
  pulleyGroup.add(crankPulley);

  // --- 4. 6-SPEED AUTOMATIC TRANSMISSION GROUP ---
  const transmissionGroup = new THREE.Group();
  transmissionGroup.position.set(1.12, 0.44, 0.24);
  carGroup.add(transmissionGroup);
  registerExplodable(transmissionGroup, [0.45, 0.55, 0.72]);

  const transGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 18));
  const transMesh = new THREE.Mesh(transGeo, aluminumMat);
  transMesh.rotation.x = Math.PI / 2;
  transMesh.castShadow = true;
  transmissionGroup.add(transMesh);

  // --- 5. GRILLE, BADGES & LED LIGHTING GROUP ---
  const lightsGroup = new THREE.Group();
  carGroup.add(lightsGroup);
  registerExplodable(lightsGroup, [1.05, 0.25, 0]);

  // Dual-port Chevrolet Hexagonal Grille
  const upperGrilleGeo = track(new THREE.BoxGeometry(0.05, 0.12, 0.72));
  const upperGrille = new THREE.Mesh(upperGrilleGeo, glossBlackMat);
  upperGrille.position.set(1.94, 0.62, 0);
  lightsGroup.add(upperGrille);

  const lowerGrilleGeo = track(new THREE.BoxGeometry(0.05, 0.16, 0.98));
  const lowerGrille = new THREE.Mesh(lowerGrilleGeo, trimBlackMat);
  lowerGrille.position.set(1.955, 0.41, 0);
  lightsGroup.add(lowerGrille);

  // Chrome split bar + Gold Bowtie Emblem
  const chromeBarGeo = track(new THREE.BoxGeometry(0.06, 0.025, 0.78));
  const chromeBar = new THREE.Mesh(chromeBarGeo, chromeMat);
  chromeBar.position.set(1.95, 0.62, 0);
  lightsGroup.add(chromeBar);

  const bowtieMainGeo = track(new THREE.BoxGeometry(0.065, 0.045, 0.14));
  const bowtieCrossGeo = track(new THREE.BoxGeometry(0.065, 0.075, 0.055));
  const bowtie1 = new THREE.Mesh(bowtieMainGeo, goldBowtieMat);
  bowtie1.position.set(1.96, 0.62, 0);
  const bowtie2 = new THREE.Mesh(bowtieCrossGeo, goldBowtieMat);
  bowtie2.position.set(1.96, 0.62, 0);
  lightsGroup.add(bowtie1, bowtie2);

  // Headlights + LED DRL Blades + Front Turn Indicators
  const headlampHousingGeo = track(new THREE.BoxGeometry(0.18, 0.12, 0.34));
  const projectorGeo = track(new THREE.SphereGeometry(0.04, 16, 16));
  const drlBarGeo = track(new THREE.BoxGeometry(0.16, 0.024, 0.28));
  const frontBlinkGeo = track(new THREE.BoxGeometry(0.1, 0.035, 0.12));

  [-1, 1].forEach((side) => {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(1.86, 0.67, side * 0.56);
    hlGroup.rotation.y = -side * 0.22;

    const housing = new THREE.Mesh(headlampHousingGeo, glossBlackMat);
    const bulb = new THREE.Mesh(projectorGeo, headlightBulbMaterial);
    bulb.position.set(0.06, 0.01, -side * 0.04);
    const drl = new THREE.Mesh(drlBarGeo, drlMaterial);
    drl.position.set(0.04, -0.04, 0);
    const blink = new THREE.Mesh(frontBlinkGeo, turnSignalMaterial);
    blink.position.set(0.05, 0.03, side * 0.1);

    hlGroup.add(housing, bulb, drl, blink);
    lightsGroup.add(hlGroup);
  });

  // Rear LED Taillights
  const tailGeo = track(new THREE.BoxGeometry(0.12, 0.15, 0.34));
  const rearBlinkGeo = track(new THREE.BoxGeometry(0.06, 0.04, 0.16));
  [-1, 1].forEach((side) => {
    const tl = new THREE.Mesh(tailGeo, taillightMaterial);
    tl.position.set(-1.86, 0.82, side * 0.56);
    tl.rotation.y = side * 0.18;
    const brakeBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.13, 0.04, 0.28)),
      brakeLightMaterial,
    );
    brakeBar.position.set(-1.87, 0.85, side * 0.56);
    brakeBar.rotation.y = side * 0.18;
    const rBlink = new THREE.Mesh(rearBlinkGeo, turnSignalMaterial);
    rBlink.position.set(-1.88, 0.76, side * 0.6);
    lightsGroup.add(tl, brakeBar, rBlink);
  });

  // --- 6. INTERIOR CABIN GROUP (SEATS, STEERING WHEEL, MYLINK 8") ---
  const interiorGroup = new THREE.Group();
  carGroup.add(interiorGroup);
  registerExplodable(interiorGroup, [0, 0.42, 0]);

  const seatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a2d32,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );

  const seatBaseGeo = track(new THREE.BoxGeometry(0.46, 0.12, 0.44));
  const seatBackGeo = track(new THREE.BoxGeometry(0.12, 0.54, 0.42));
  const headrestGeo = track(new THREE.BoxGeometry(0.09, 0.15, 0.22));

  [-0.36, 0.36].forEach((sz) => {
    const base = new THREE.Mesh(seatBaseGeo, seatMat);
    base.position.set(-0.08, 0.44, sz);
    const back = new THREE.Mesh(seatBackGeo, seatMat);
    back.position.set(-0.28, 0.72, sz);
    back.rotation.z = 0.2;
    const head = new THREE.Mesh(headrestGeo, seatMat);
    head.position.set(-0.34, 1.05, sz);
    interiorGroup.add(base, back, head);
  });

  // Rear bench
  const rearBenchGeo = track(new THREE.BoxGeometry(0.44, 0.14, 1.18));
  const rearBackGeo = track(new THREE.BoxGeometry(0.14, 0.48, 1.18));
  const rearBench = new THREE.Mesh(rearBenchGeo, seatMat);
  rearBench.position.set(-0.88, 0.46, 0);
  const rearBack = new THREE.Mesh(rearBackGeo, seatMat);
  rearBack.position.set(-1.08, 0.72, 0);
  rearBack.rotation.z = 0.22;
  interiorGroup.add(rearBench, rearBack);

  // Dashboard + MyLink 8" Screen + Steering Wheel
  const dashGeo = track(new THREE.BoxGeometry(0.38, 0.26, 1.32));
  const dash = new THREE.Mesh(dashGeo, trimBlackMat);
  dash.position.set(0.48, 0.74, 0);
  interiorGroup.add(dash);

  const myLinkTex = track(createMyLinkTexture(maxAnisotropy));
  const screenGeo = track(new THREE.BoxGeometry(0.03, 0.14, 0.26));
  const screenMat = track(
    new THREE.MeshStandardMaterial({
      map: myLinkTex,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    }),
  );
  const myLinkScreen = new THREE.Mesh(screenGeo, screenMat);
  myLinkScreen.position.set(0.32, 0.92, 0);
  myLinkScreen.rotation.z = -0.18;
  interiorGroup.add(myLinkScreen);

  const steeringGeo = track(new THREE.TorusGeometry(0.14, 0.02, 12, 24));
  const steeringWheel = new THREE.Mesh(steeringGeo, trimBlackMat);
  steeringWheel.position.set(0.24, 0.84, -0.36);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = 0.35;
  interiorGroup.add(steeringWheel);

  // --- 7. OPTICAL GLASS GROUP ---
  const glassGroup = new THREE.Group();
  carGroup.add(glassGroup);
  registerExplodable(glassGroup, [0, 1.48, 0]);

  const windshieldGeo = track(new THREE.PlaneGeometry(0.76, 1.24));
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0.47, 1.14, 0);
  windshield.rotation.y = Math.PI / 2;
  windshield.rotation.x = -0.78;
  windshield.renderOrder = 5;
  glassGroup.add(windshield);

  const rearGlassGeo = track(new THREE.PlaneGeometry(0.6, 1.16));
  const rearGlass = new THREE.Mesh(rearGlassGeo, glassMat);
  rearGlass.position.set(-1.54, 1.13, 0);
  rearGlass.rotation.y = -Math.PI / 2;
  rearGlass.rotation.x = -0.68;
  rearGlass.renderOrder = 5;
  glassGroup.add(rearGlass);

  const sideWinGeo = track(new THREE.PlaneGeometry(1.75, 0.38));
  [-1, 1].forEach((side) => {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(-0.34, 1.1, side * 0.72);
    if (side < 0) sw.rotation.y = Math.PI;
    sw.renderOrder = 5;
    glassGroup.add(sw);
  });

  // --- 8. EXHAUST & TAILPIPE GROUP ---
  const exhaustGroup = new THREE.Group();
  carGroup.add(exhaustGroup);
  registerExplodable(exhaustGroup, [-0.55, -0.35, 0.45]);

  const exCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.1, 0.32, 0.08),
    new THREE.Vector3(0.4, 0.22, 0.08),
    new THREE.Vector3(-0.9, 0.22, 0.16),
    new THREE.Vector3(-1.52, 0.24, 0.38),
    new THREE.Vector3(-1.92, 0.24, 0.42),
  ]);
  const exPipeGeo = track(new THREE.TubeGeometry(exCurve, 32, 0.032, 12, false));
  const exPipe = new THREE.Mesh(exPipeGeo, aluminumMat);
  exhaustGroup.add(exPipe);

  const mufflerGeo = track(new THREE.BoxGeometry(0.42, 0.14, 0.22));
  const muffler = new THREE.Mesh(mufflerGeo, castIronMat);
  muffler.position.set(-1.58, 0.24, 0.38);
  exhaustGroup.add(muffler);

  const tipGeo = track(new THREE.CylinderGeometry(0.044, 0.044, 0.14, 20, 1, true));
  const tip = new THREE.Mesh(tipGeo, chromeMat);
  tip.rotation.z = Math.PI / 2;
  tip.position.set(-1.94, 0.24, 0.42);
  exhaustGroup.add(tip);

  // Exhaust pulse rings for throttle visual feedback
  const exhaustParticles: THREE.Mesh[] = [];
  const pulseRingGeo = track(new THREE.TorusGeometry(0.06, 0.012, 8, 24));
  for (let i = 0; i < 6; i++) {
    const pMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x9ca3af,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const pMesh = new THREE.Mesh(pulseRingGeo, pMat);
    pMesh.rotation.y = Math.PI / 2;
    pMesh.position.set(-2.05 - i * 0.22, 0.24, 0.42);
    exhaustGroup.add(pMesh);
    exhaustParticles.push(pMesh);
  }

  // --- 9. SUSPENSION & AXLES GROUP ---
  const suspensionGroup = new THREE.Group();
  carGroup.add(suspensionGroup);
  registerExplodable(suspensionGroup, [0, -0.35, 0]);

  const axleGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 1.54, 12));
  const frontAxle = new THREE.Mesh(axleGeo, castIronMat);
  frontAxle.rotation.x = Math.PI / 2;
  frontAxle.position.set(1.25, 0.3, 0);
  const rearAxle = new THREE.Mesh(axleGeo, castIronMat);
  rearAxle.rotation.x = Math.PI / 2;
  rearAxle.position.set(-1.25, 0.3, 0);
  suspensionGroup.add(frontAxle, rearAxle);

  // Struts
  const strutGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 12));
  [1.25, -1.25].forEach((ax) => {
    [-0.62, 0.62].forEach((az) => {
      const strut = new THREE.Mesh(strutGeo, caliperMat);
      strut.position.set(ax, 0.46, az);
      suspensionGroup.add(strut);
    });
  });

  // --- 10. 4x WHEELS & BRAKE DISCS ---
  const wheels: THREE.Group[] = [];
  const wheelAssemblies: THREE.Group[] = [];
  const brakeDiscs: THREE.Group[] = [];

  const tireGeo = track(new THREE.CylinderGeometry(0.3, 0.3, 0.21, 36));
  const sidewallGeo = track(new THREE.TorusGeometry(0.225, 0.075, 14, 36));
  const rimBarrelGeo = track(new THREE.CylinderGeometry(0.21, 0.21, 0.18, 28));
  const spokeGeo = track(new THREE.BoxGeometry(0.034, 0.38, 0.025));
  const hubCapGeo = track(new THREE.CylinderGeometry(0.048, 0.048, 0.21, 16));
  const rotorGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.026, 24));
  const caliperGeo = track(new THREE.BoxGeometry(0.08, 0.12, 0.06));

  const wheelPositions: Array<[number, number, number, [number, number, number]]> = [
    [1.25, 0.3, 0.78, [0.4, -0.1, 0.75]],
    [1.25, 0.3, -0.78, [0.4, -0.1, -0.75]],
    [-1.25, 0.3, 0.78, [-0.4, -0.1, 0.75]],
    [-1.25, 0.3, -0.78, [-0.4, -0.1, -0.75]],
  ];

  wheelPositions.forEach(([wx, wy, wz, exOffset]) => {
    const side = wz > 0 ? 1 : -1;
    const wAssembly = new THREE.Group();
    wAssembly.position.set(wx, wy, wz);
    carGroup.add(wAssembly);
    wheelAssemblies.push(wAssembly);
    registerExplodable(wAssembly, exOffset);

    const spinGroup = new THREE.Group();
    wAssembly.add(spinGroup);
    wheels.push(spinGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    spinGroup.add(tire);

    const sidewall = new THREE.Mesh(sidewallGeo, tireMat);
    sidewall.position.z = side * 0.04;
    spinGroup.add(sidewall);

    const rimBarrel = new THREE.Mesh(rimBarrelGeo, glossBlackMat);
    rimBarrel.rotation.x = Math.PI / 2;
    spinGroup.add(rimBarrel);

    // 5-twin-spoke diamond cut alloy wheel
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      spoke.rotation.z = (s * Math.PI) / 5;
      spoke.position.z = side * 0.092;
      spinGroup.add(spoke);
    }

    const hub = new THREE.Mesh(hubCapGeo, goldBowtieMat);
    hub.rotation.x = Math.PI / 2;
    spinGroup.add(hub);

    // Brake disc & caliper (stationary inside wheel)
    const brakeGroup = new THREE.Group();
    const rotor = new THREE.Mesh(rotorGeo, chromeMat);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.z = -side * 0.03;
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(0.09, 0.06, -side * 0.03);
    brakeGroup.add(rotor, caliper);
    wAssembly.add(brakeGroup);
    brakeDiscs.push(brakeGroup);
  });

  // --- 11. ACOUSTIC NVH WAVES GROUP (STEP 4) ---
  const acousticGroup = new THREE.Group();
  acousticGroup.visible = false;
  carGroup.add(acousticGroup);

  const acousticOuterRings: THREE.Mesh[] = [];
  const waveRingGeo = track(new THREE.TorusGeometry(0.45, 0.016, 10, 40, Math.PI * 0.75));
  for (let i = 0; i < 6; i++) {
    const wMat = track(
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xe05246 : 0xea8c3a,
        transparent: true,
        opacity: 0.75,
      }),
    );
    const ring = new THREE.Mesh(waveRingGeo, wMat);
    const side = i < 3 ? 1 : -1;
    ring.position.set(0.2 - (i % 3) * 0.4, 0.78, side * (1.15 + (i % 3) * 0.28));
    ring.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    ring.rotation.z = -Math.PI * 0.375;
    acousticGroup.add(ring);
    acousticOuterRings.push(ring);
  }

  // Acoustic Cabin Shield Bubble
  const shieldGeo = track(new THREE.SphereGeometry(0.95, 28, 20));
  shieldGeo.scale(1.35, 0.72, 0.85);
  const shieldMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.14,
      wireframe: true,
    }),
  );
  const acousticShield = new THREE.Mesh(shieldGeo, shieldMat);
  acousticShield.position.set(-0.28, 0.88, 0);
  acousticGroup.add(acousticShield);

  // --- 12. PART IDENTIFIER ANCHORS & CAD EDGE HIGHLIGHTS (ÉPURE EFFECT) ---
  const highlightEdgeMat = track(
    new THREE.LineBasicMaterial({
      color: 0xe85d2f,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
    }),
  );

  const attachCadHighlights = (targetGroup: THREE.Object3D): THREE.LineSegments[] => {
    const lines: THREE.LineSegments[] = [];
    const meshesToWrap: THREE.Mesh[] = [];
    targetGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        meshesToWrap.push(child as THREE.Mesh);
      }
    });
    meshesToWrap.forEach((m) => {
      const edgesGeo = track(new THREE.EdgesGeometry(m.geometry, 24));
      const segs = new THREE.LineSegments(edgesGeo, highlightEdgeMat);
      segs.scale.setScalar(1.003);
      segs.visible = false;
      segs.renderOrder = 12;
      m.add(segs);
      lines.push(segs);
    });
    return lines;
  };

  const makeAnchor = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => {
    const node = new THREE.Object3D();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  };

  const anchorTargets: Record<PartIdentifierId, THREE.Object3D> = {
    hood: makeAnchor(hoodGroup, 0.62, -0.04, 0.0),
    engine: makeAnchor(engineGroup, 0.0, 0.27, 0.0),
    transmission: makeAnchor(transmissionGroup, 0.0, 0.14, 0.12),
    exhaust: makeAnchor(exhaustGroup, -1.65, 0.28, 0.38),
    body: makeAnchor(bodyGroup, -0.45, 1.42, 0.32),
    interior: makeAnchor(interiorGroup, 0.24, 0.92, 0.0),
    lights: makeAnchor(lightsGroup, 1.9, 0.67, 0.56),
    wheels: makeAnchor(wheelAssemblies[0], 0.0, 0.0, 0.13),
  };

  const highlightLines: Record<PartIdentifierId, THREE.LineSegments[]> = {
    hood: attachCadHighlights(hoodGroup),
    engine: attachCadHighlights(engineGroup),
    transmission: attachCadHighlights(transmissionGroup),
    exhaust: attachCadHighlights(exhaustGroup),
    body: attachCadHighlights(bodyGroup),
    interior: attachCadHighlights(interiorGroup),
    lights: attachCadHighlights(lightsGroup),
    wheels: attachCadHighlights(wheelAssemblies[0]),
  };

  return {
    root,
    carGroup,
    bodyGroup,
    hoodGroup,
    engineGroup,
    pulleyGroup,
    transmissionGroup,
    lightsGroup,
    interiorGroup,
    glassGroup,
    exhaustGroup,
    suspensionGroup,
    wheels,
    wheelAssemblies,
    brakeDiscs,
    acousticGroup,
    acousticOuterRings,
    acousticShield,
    exhaustParticles,
    paintMaterial,
    drlMaterial,
    headlightBulbMaterial,
    taillightMaterial,
    turnSignalMaterial,
    brakeLightMaterial,
    explodedOffsets,
    basePositions,
    anchorTargets,
    highlightLines,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
