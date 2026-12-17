import * as THREE from 'three';
import { clamp } from './config';
import type { RoadProfile } from './RoadPhysics';
import type {
  CameraMode,
  ChallengeSpec,
  GraphicsQuality,
  VehicleSpec,
  VehicleState,
} from './types';

function createRoadAsphaltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Rich weathered slate asphalt base
  ctx.fillStyle = '#333a44';
  ctx.fillRect(0, 0, 256, 256);

  // Batched asphalt aggregate grain (2 passes instead of per-pixel fillStyle strings)
  ctx.fillStyle = '#3e4247';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 1, 1);
  }
  ctx.fillStyle = '#2a2e33';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect((i * 79 + 13) % 256, (i * 131 + 7) % 256, 1, 1);
  }

  // Subtle tire wear wheel paths in lane
  const wear = ctx.createLinearGradient(0, 0, 256, 0);
  wear.addColorStop(0.0, 'rgba(20,24,30,0)');
  wear.addColorStop(0.24, 'rgba(18,22,28,0.22)');
  wear.addColorStop(0.38, 'rgba(20,24,30,0)');
  wear.addColorStop(0.62, 'rgba(20,24,30,0)');
  wear.addColorStop(0.76, 'rgba(18,22,28,0.22)');
  wear.addColorStop(1.0, 'rgba(20,24,30,0)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, 256, 256);

  // Outer amber/white edge lines matching scenic highway reference
  ctx.fillStyle = '#e8b339';
  ctx.fillRect(7, 0, 4, 256);
  ctx.fillRect(245, 0, 4, 256);

  ctx.fillStyle = '#edf2f7';
  ctx.fillRect(15, 0, 4, 256);
  ctx.fillRect(237, 0, 4, 256);

  // Center dashed lane divider
  ctx.fillStyle = '#e5ebf2';
  for (let y = 10; y < 256; y += 64) {
    ctx.fillRect(125, y, 5, 34);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e7c38';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#5c8c42';
  for (let i = 0; i < 240; i++) {
    ctx.fillRect((i * 29) % 128, (i * 61) % 128, 2, 2);
  }
  ctx.fillStyle = '#436e30';
  for (let i = 0; i < 240; i++) {
    ctx.fillRect((i * 43 + 9) % 128, (i * 83 + 5) % 128, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#2a6bb0');
  grad.addColorStop(0.36, '#6ab3e8');
  grad.addColorStop(0.68, '#d4ecfa');
  grad.addColorStop(0.88, '#fae7cd');
  grad.addColorStop(1.0, '#e3d0b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ClutchMasterRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sunLight: THREE.DirectionalLight;

  private readonly trackGroup = new THREE.Group();
  private readonly carRoot = new THREE.Group();
  private readonly chassisGroup = new THREE.Group();
  private readonly wheelPivots: THREE.Group[] = [];
  private readonly wheelSpinGroups: THREE.Group[] = [];
  private steeringWheelMesh: THREE.Group | null = null;
  private bodyPaintMat: THREE.MeshStandardMaterial | null = null;
  private brakeLightMat: THREE.MeshStandardMaterial | null = null;
  private reverseLightMat: THREE.MeshStandardMaterial | null = null;
  private exhaustFlashMat: THREE.MeshBasicMaterial | null = null;
  private exhaustFlashes: THREE.Mesh[] = [];
  private exhaustFlashTimer = 0;
  private shadowQuad: THREE.Mesh | null = null;

  private asphaltTex: THREE.CanvasTexture;
  private grassTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;

  private camPos = new THREE.Vector3(0, 1.85, 5.2);
  private camLook = new THREE.Vector3(0, 0.85, -14);
  private smoothedAccelLag = 0;
  private timeAccum = 0;
  private quality: GraphicsQuality = 'high';
  private reducedMotion = false;
  private activeRoad: RoadProfile | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, quality: GraphicsQuality, reducedMotion: boolean) {
    this.canvas = canvas;
    this.quality = quality;
    this.reducedMotion = reducedMotion;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality === 'high' || quality === 'medium',
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.shadowMap.enabled = quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#cde3f2', 0.0018);

    this.camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.12, 850);

    this.asphaltTex = createRoadAsphaltTexture();
    this.grassTex = createGrassTexture();
    this.skyTex = createSkyTexture();

    // Sunlit atmospheric sky dome
    const skyGeo = new THREE.SphereGeometry(520, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({ map: this.skyTex, side: THREE.BackSide, fog: false });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Distant warm sun disc
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(28, 24),
      new THREE.MeshBasicMaterial({ color: '#fff8de', fog: false })
    );
    sunDisc.position.set(-140, 125, -360);
    sunDisc.lookAt(0, 0, 0);
    this.scene.add(sunDisc);

    // Three-point outdoor lighting matching bright scenic valley
    const hemi = new THREE.HemisphereLight('#cce8ff', '#5f8f45', 1.26);
    this.scene.add(hemi);

    const fillLight = new THREE.DirectionalLight('#e0f2fe', 0.92);
    fillLight.position.set(22, 26, 48);
    this.scene.add(fillLight);

    this.sunLight = new THREE.DirectionalLight('#fff4db', 2.35);
    this.sunLight.position.set(-45, 65, -28);
    this.sunLight.castShadow = quality === 'high';
    this.sunLight.shadow.mapSize.width = quality === 'high' ? 1024 : 512;
    this.sunLight.shadow.mapSize.height = quality === 'high' ? 1024 : 512;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 180;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.scene.add(this.trackGroup);
    this.buildVehicleMesh('#c8232c', '#1d2430', '#cfd7e3');
    this.scene.add(this.carRoot);

    this.applyQuality(quality, reducedMotion);
  }

  public applyQuality(quality: GraphicsQuality, reducedMotion: boolean): void {
    this.quality = quality;
    this.reducedMotion = reducedMotion;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const cap = quality === 'high' ? 2.0 : quality === 'medium' ? 1.5 : 1.0;
    this.renderer.setPixelRatio(Math.min(dpr, cap));
    this.renderer.shadowMap.enabled = quality === 'high';
    this.sunLight.castShadow = quality === 'high';
    this.resize();
  }

  public resize(): void {
    if (this.disposed) return;
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect?.width || this.canvas.clientWidth || 960));
    const h = Math.max(180, Math.floor(rect?.height || this.canvas.clientHeight || 540));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public updateVehicleSpecAppearance(spec: VehicleSpec): void {
    if (this.bodyPaintMat) {
      this.bodyPaintMat.color.set(spec.bodyColorHex);
    }
  }

  private buildVehicleMesh(bodyHex: string, trimHex: string, wheelHex: string): void {
    this.carRoot.clear();
    this.chassisGroup.clear();
    this.wheelPivots.length = 0;
    this.wheelSpinGroups.length = 0;

    this.bodyPaintMat = new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.25,
      metalness: 0.42,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.58,
      metalness: 0.25,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#22364a',
      roughness: 0.08,
      metalness: 0.78,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: '#181c22',
      roughness: 0.85,
      metalness: 0.08,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: wheelHex,
      roughness: 0.28,
      metalness: 0.82,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#fff4d6',
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: '#991b1b',
      emissive: '#ff3b30',
      emissiveIntensity: 0.8,
      roughness: 0.18,
    });
    this.reverseLightMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: '#ffffff',
      emissiveIntensity: 0.0,
      roughness: 0.2,
    });

    // Grounded soft contact shadow under car
    const shadowGeo = new THREE.PlaneGeometry(2.15, 4.35);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#08101a',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.shadowQuad = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowQuad.position.y = 0.025;
    this.carRoot.add(this.shadowQuad);

    // Sculpted Two-Zone European Hot-Hatch Body: Lower muscular shoulder hull + tapered glasshouse cabin
    const lowerProfile = new THREE.Shape();
    lowerProfile.moveTo(-1.90, 0.25);
    lowerProfile.lineTo(-1.95, 0.78);
    lowerProfile.lineTo(-1.42, 0.84);
    lowerProfile.lineTo(0.92, 0.84);
    lowerProfile.lineTo(1.86, 0.70);
    lowerProfile.lineTo(1.96, 0.36);
    lowerProfile.lineTo(1.86, 0.25);
    lowerProfile.closePath();

    const lowerGeo = new THREE.ExtrudeGeometry(lowerProfile, {
      depth: 1.56,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 4,
    });
    lowerGeo.translate(0, 0, -0.78);
    lowerGeo.rotateY(Math.PI / 2);
    const lowerMesh = new THREE.Mesh(lowerGeo, this.bodyPaintMat);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    this.chassisGroup.add(lowerMesh);

    // Tinted panoramic cabin greenhouse resting clearly on beltline with raked front & rear hatch glass
    const cabinProfile = new THREE.Shape();
    cabinProfile.moveTo(-1.82, 0.81);
    cabinProfile.lineTo(-1.26, 1.24);
    cabinProfile.lineTo(0.28, 1.24);
    cabinProfile.lineTo(0.88, 0.81);
    cabinProfile.closePath();

    const glassGeo = new THREE.ExtrudeGeometry(cabinProfile, {
      depth: 1.44,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    glassGeo.translate(0, 0, -0.72);
    glassGeo.rotateY(Math.PI / 2);
    const cabinGlass = new THREE.Mesh(glassGeo, glassMat);
    cabinGlass.castShadow = true;
    this.chassisGroup.add(cabinGlass);

    // Body-painted Roof Cap & Sculpted Side C-Pillars / A-Pillars framing the glasshouse
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 1.58), this.bodyPaintMat);
    roofCap.position.set(0, 1.27, 0.49);
    roofCap.castShadow = true;
    this.chassisGroup.add(roofCap);

    [-0.70, 0.70].forEach((px) => {
      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.22), this.bodyPaintMat!);
      cPillar.position.set(px, 1.02, 1.54);
      cPillar.rotation.x = -0.88;
      cPillar.castShadow = true;
      this.chassisGroup.add(cPillar);

      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.54, 0.14), this.bodyPaintMat!);
      aPillar.position.set(px, 1.02, -0.58);
      aPillar.rotation.x = 0.88;
      this.chassisGroup.add(aPillar);
    });

    // Gloss black rear hatch spoiler lip & roof shark-fin antenna
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.07, 0.24), trimMat);
    spoiler.position.set(0, 1.32, 1.34);
    spoiler.rotation.x = -0.14;
    this.chassisGroup.add(spoiler);

    const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.18), trimMat);
    sharkFin.position.set(0, 1.37, 0.86);
    sharkFin.rotation.x = 0.28;
    this.chassisGroup.add(sharkFin);

    // Side wing mirrors
    [-0.96, 0.96].forEach((mx) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.16), this.bodyPaintMat!);
      mirror.position.set(mx, 0.86, -0.58);
      this.chassisGroup.add(mirror);
    });

    // Lower dark aero splitter, side skirts, wheel-arch flares & rear diffuser
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.11, 3.88), trimMat);
    skirt.position.set(0, 0.23, -0.02);
    this.chassisGroup.add(skirt);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.15, 0.12), trimMat);
    diffuser.position.set(0, 0.28, 1.98);
    this.chassisGroup.add(diffuser);

    // Sculpted wheel arch flare trims framing each wheel well
    const archGeo = new THREE.TorusGeometry(0.36, 0.045, 6, 14, Math.PI);
    archGeo.rotateY(Math.PI / 2);
    [
      [-0.86, 0.34, -1.24],
      [0.86, 0.34, -1.24],
      [-0.86, 0.34, 1.24],
      [0.86, 0.34, 1.24],
    ].forEach(([ax, ay, az]) => {
      const arch = new THREE.Mesh(archGeo, trimMat);
      arch.position.set(ax, ay, az);
      this.chassisGroup.add(arch);
    });

    // Recessed rear license plate
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.10, 0.025),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 })
    );
    plate.position.set(0, 0.44, 2.02);
    this.chassisGroup.add(plate);

    // Dual chrome exhaust tips protruding from rear diffuser + subtle upshift exhaust pop flashes
    this.exhaustFlashes.length = 0;
    this.exhaustFlashMat = new THREE.MeshBasicMaterial({
      color: '#ffb547',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const flashGeo = new THREE.ConeGeometry(0.055, 0.24, 8);
    flashGeo.rotateX(Math.PI / 2);
    [-0.48, 0.48].forEach((ex) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 12), rimMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.22, 2.04);
      this.chassisGroup.add(pipe);

      const flash = new THREE.Mesh(flashGeo, this.exhaustFlashMat!);
      flash.position.set(ex, 0.22, 2.18);
      flash.visible = false;
      this.chassisGroup.add(flash);
      this.exhaustFlashes.push(flash);
    });

    // Iconic Halo LED Twin Tail Lamps per side
    [-0.68, -0.49, 0.49, 0.68].forEach((tx) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.018, 8, 18), this.brakeLightMat!);
      ring.position.set(tx, 0.64, 2.02);
      this.chassisGroup.add(ring);
    });

    // Reverse White Indicators
    [-0.28, 0.28].forEach((rx) => {
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.025), this.reverseLightMat!);
      rev.position.set(rx, 0.56, 2.02);
      this.chassisGroup.add(rev);
    });

    // Front Headlights & Honeycomb Grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.04), trimMat);
    grille.position.set(0, 0.44, -2.02);
    this.chassisGroup.add(grille);
    [-0.64, 0.64].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.04), headlightMat);
      hl.position.set(hx, 0.56, -2.01);
      this.chassisGroup.add(hl);
    });

    // Cockpit dashboard & movable steering wheel (for Driver Cockpit Camera!)
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.20, 0.34), trimMat);
    dash.position.set(0, 0.78, -0.52);
    this.chassisGroup.add(dash);

    this.steeringWheelMesh = new THREE.Group();
    this.steeringWheelMesh.position.set(-0.34, 0.89, -0.34);
    this.steeringWheelMesh.rotation.x = -0.32;
    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.018, 8, 24), trimMat);
    const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), rimMat);
    swHub.rotation.x = Math.PI / 2;
    const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.016), rimMat);
    this.steeringWheelMesh.add(swRim, swHub, swSpoke);
    this.chassisGroup.add(this.steeringWheelMesh);

    this.carRoot.add(this.chassisGroup);

    // 4 Independent Rotating & Steering Alloy Wheels
    const wheelRadius = 0.305;
    const wheelCoords: [number, number, number][] = [
      [-0.86, wheelRadius, -1.24], // Front Left
      [0.86, wheelRadius, -1.24],  // Front Right
      [-0.86, wheelRadius, 1.24],  // Rear Left
      [0.86, wheelRadius, 1.24],   // Rear Right
    ];

    const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.22, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const alloyGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.23, 14);
    alloyGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.236, 0.04, 0.34);

    wheelCoords.forEach(([wx, wy, wz]) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      const spin = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const alloy = new THREE.Mesh(alloyGeo, rimMat);
      const s1 = new THREE.Mesh(spokeGeo, tireMat);
      const s2 = new THREE.Mesh(spokeGeo, tireMat);
      s2.rotation.x = Math.PI / 2;
      spin.add(tire, alloy, s1, s2);
      pivot.add(spin);
      this.carRoot.add(pivot);
      this.wheelPivots.push(pivot);
      this.wheelSpinGroups.push(spin);
    });
  }

  public buildChallengeTrack(spec: ChallengeSpec, road: RoadProfile): void {
    this.activeRoad = road;

    // Dispose prior track meshes & geometries cleanly
    this.trackGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (m && m !== this.bodyPaintMat) m.dispose();
        });
      }
    });
    this.trackGroup.clear();

    const samples = road.samples;
    if (samples.length < 2) return;

    const roadHalfW = 3.7;
    const terrainSpan = 56;

    // 1. Extruded Asphalt Highway Ribbon & Green Roadside Hillside Skirts
    const roadPositions: number[] = [];
    const roadNormals: number[] = [];
    const roadUvs: number[] = [];
    const roadIndices: number[] = [];

    const hillPositions: number[] = [];
    const hillNormals: number[] = [];
    const hillUvs: number[] = [];
    const hillIndices: number[] = [];

    let totalLen = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (i > 0) {
        totalLen += samples[i].distanceM - samples[i - 1].distanceM;
      }
      const rx = Math.cos(s.yawRad);
      const rz = Math.sin(s.yawRad);

      // Road quad strip vertices (Left, Right)
      roadPositions.push(
        s.worldX - rx * roadHalfW, s.elevationM + 0.01, s.worldZ - rz * roadHalfW,
        s.worldX + rx * roadHalfW, s.elevationM + 0.01, s.worldZ + rz * roadHalfW
      );
      roadNormals.push(0, 1, 0, 0, 1, 0);
      roadUvs.push(0, totalLen * 0.175, 1, totalLen * 0.175);

      // Undulating green hills flanking road smoothly
      const ridgeL = 3.2 + Math.sin(s.distanceM * 0.025) * 2.4 + Math.cos(s.distanceM * 0.009) * 2.0;
      const ridgeR = 2.6 + Math.cos(s.distanceM * 0.022) * 2.2 - Math.sin(s.distanceM * 0.011) * 1.8;

      hillPositions.push(
        s.worldX - rx * terrainSpan, s.elevationM + ridgeL, s.worldZ - rz * terrainSpan,
        s.worldX - rx * (roadHalfW + 0.8), s.elevationM - 0.12, s.worldZ - rz * (roadHalfW + 0.8),
        s.worldX + rx * (roadHalfW + 0.8), s.elevationM - 0.12, s.worldZ + rz * (roadHalfW + 0.8),
        s.worldX + rx * terrainSpan, s.elevationM + ridgeR, s.worldZ + rz * terrainSpan
      );
      hillNormals.push(0.25, 0.94, 0, 0, 1, 0, 0, 1, 0, -0.25, 0.94, 0);
      hillUvs.push(0, totalLen * 0.08, 1, totalLen * 0.08, 1, totalLen * 0.08, 0, totalLen * 0.08);

      if (i < samples.length - 1) {
        const rb = i * 2;
        roadIndices.push(rb, rb + 1, rb + 2, rb + 1, rb + 3, rb + 2);

        const hb = i * 4;
        // Left hill embankment
        hillIndices.push(hb, hb + 1, hb + 4, hb + 1, hb + 5, hb + 4);
        // Sub-road dirt bridge
        hillIndices.push(hb + 1, hb + 2, hb + 5, hb + 2, hb + 6, hb + 5);
        // Right hill embankment
        hillIndices.push(hb + 2, hb + 3, hb + 6, hb + 3, hb + 7, hb + 6);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({ map: this.asphaltTex, roughness: 0.78, metalness: 0.06 })
    );
    roadMesh.receiveShadow = true;
    this.trackGroup.add(roadMesh);

    const hillGeo = new THREE.BufferGeometry();
    hillGeo.setAttribute('position', new THREE.Float32BufferAttribute(hillPositions, 3));
    hillGeo.setAttribute('normal', new THREE.Float32BufferAttribute(hillNormals, 3));
    hillGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hillUvs, 2));
    hillGeo.setIndex(hillIndices);
    hillGeo.computeVertexNormals();

    const hillMesh = new THREE.Mesh(
      hillGeo,
      new THREE.MeshStandardMaterial({ map: this.grassTex, roughness: 0.92, metalness: 0.02 })
    );
    hillMesh.receiveShadow = true;
    this.trackGroup.add(hillMesh);

    // 2. Instanced Highway Guardrail Posts, Continuous Metal Beams & High-Contrast Speed Delineator Bollards
    const railStep = 3; // every 6m
    const railCount = Math.floor(samples.length / railStep) * 2;
    const postGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
    const postMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.4 });
    const posts = new THREE.InstancedMesh(postGeo, postMat, railCount);

    const beamGeo = new THREE.BoxGeometry(0.08, 0.22, 6.2);
    const beamMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.72, roughness: 0.35 });
    const beams = new THREE.InstancedMesh(beamGeo, beamMat, railCount);

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < samples.length; i += railStep) {
      const s = samples[i];
      const rx = Math.cos(s.yawRad);
      const rz = Math.sin(s.yawRad);
      for (const side of [-1, 1]) {
        if (idx >= railCount) break;
        const offset = (roadHalfW + 0.38) * side;
        dummy.position.set(s.worldX + rx * offset, s.elevationM + 0.36, s.worldZ + rz * offset);
        dummy.rotation.set(s.slopeRad, -s.yawRad, 0, 'YXZ');
        dummy.updateMatrix();
        posts.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(s.worldX + rx * (offset - side * 0.08), s.elevationM + 0.56, s.worldZ + rz * (offset - side * 0.08));
        dummy.updateMatrix();
        beams.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    posts.count = idx;
    beams.count = idx;
    posts.instanceMatrix.needsUpdate = true;
    beams.instanceMatrix.needsUpdate = true;
    this.trackGroup.add(posts, beams);

    // Roadside speed-sense reflective chevron bollards every 18m
    const bollardStep = 9;
    const bollardCount = Math.floor(samples.length / bollardStep) * 2;
    const bollardBody = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.10, 0.92, 0.10),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }),
      bollardCount
    );
    const bollardCap = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.12, 0.16, 0.12),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' }),
      bollardCount
    );
    let bIdx = 0;
    for (let i = 3; i < samples.length && bIdx + 2 <= bollardCount; i += bollardStep) {
      const s = samples[i];
      const rx = Math.cos(s.yawRad);
      const rz = Math.sin(s.yawRad);
      for (const side of [-1, 1]) {
        const off = (roadHalfW + 0.72) * side;
        dummy.position.set(s.worldX + rx * off, s.elevationM + 0.46, s.worldZ + rz * off);
        dummy.rotation.set(0, -s.yawRad, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bollardBody.setMatrixAt(bIdx, dummy.matrix);
        dummy.position.set(s.worldX + rx * off, s.elevationM + 0.82, s.worldZ + rz * off);
        dummy.updateMatrix();
        bollardCap.setMatrixAt(bIdx, dummy.matrix);
        bIdx++;
      }
    }
    bollardBody.count = bIdx;
    bollardCap.count = bIdx;
    bollardBody.instanceMatrix.needsUpdate = true;
    bollardCap.instanceMatrix.needsUpdate = true;
    this.trackGroup.add(bollardBody, bollardCap);

    // 3. Multi-Tier Layered Alpine Pine Trees + Snow-Dusted Mountains + Horizon Clouds
    const treeSamples = Math.min(95, Math.floor(samples.length / 4));
    const treeCount = treeSamples * 2;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 });
    const crownLowGeo = new THREE.ConeGeometry(1.85, 3.3, 8);
    const crownLowMat = new THREE.MeshStandardMaterial({ color: '#245831', roughness: 0.88 });
    const crownHighGeo = new THREE.ConeGeometry(1.32, 3.2, 8);
    const crownHighMat = new THREE.MeshStandardMaterial({ color: '#31723d', roughness: 0.84 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crownsLow = new THREE.InstancedMesh(crownLowGeo, crownLowMat, treeCount);
    const crownsHigh = new THREE.InstancedMesh(crownHighGeo, crownHighMat, treeCount);

    let tIdx = 0;
    for (let i = 2; i < samples.length && tIdx + 2 <= treeCount; i += 4) {
      const s = samples[i];
      const rx = Math.cos(s.yawRad);
      const rz = Math.sin(s.yawRad);
      for (const side of [-1, 1]) {
        const dist = 8.8 + ((i * 7 + (side > 0 ? 5 : 2)) % 14);
        const hVar = 0.85 + ((i * 3) % 5) * 0.14;
        const bx = s.worldX + rx * (dist * side);
        const bz = s.worldZ + rz * (dist * side);
        const by = s.elevationM + 0.35 + dist * 0.08;
        dummy.position.set(bx, by + 0.9 * hVar, bz);
        dummy.rotation.set(0, (i * 1.3) % Math.PI, 0);
        dummy.scale.set(hVar, hVar, hVar);
        dummy.updateMatrix();
        trunks.setMatrixAt(tIdx, dummy.matrix);

        dummy.position.set(bx, by + 2.6 * hVar, bz);
        dummy.updateMatrix();
        crownsLow.setMatrixAt(tIdx, dummy.matrix);

        dummy.position.set(bx, by + 4.3 * hVar, bz);
        dummy.updateMatrix();
        crownsHigh.setMatrixAt(tIdx, dummy.matrix);
        tIdx++;
      }
    }
    trunks.count = tIdx;
    crownsLow.count = tIdx;
    crownsHigh.count = tIdx;
    trunks.instanceMatrix.needsUpdate = true;
    crownsLow.instanceMatrix.needsUpdate = true;
    crownsHigh.instanceMatrix.needsUpdate = true;
    this.trackGroup.add(trunks, crownsLow, crownsHigh);

    // Distant jagged alpine mountains with snow-dusted peaks & high altitude clouds
    const peakMat = new THREE.MeshStandardMaterial({ color: '#4d6882', roughness: 0.94, metalness: 0.05 });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#edf5fc', roughness: 0.72, metalness: 0.02 });
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.76 });
    for (let m = 0; m < 10; m++) {
      const frac = m / 9;
      const sample = road.sampleAt(-20 + frac * (spec.targetDistanceM + 160));
      const side = m % 2 === 0 ? -1 : 1;
      const rx = Math.cos(sample.yawRad);
      const rz = Math.sin(sample.yawRad);
      const mh = 72 + (m % 3) * 34;
      const mr = 56 + (m % 2) * 24;
      const px = sample.worldX + rx * (126 * side);
      const py = sample.elevationM + mh * 0.32 - 14;
      const pz = sample.worldZ + rz * (126 * side);

      const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), peakMat);
      peak.position.set(px, py, pz);
      peak.rotation.y = m * 0.7;
      this.trackGroup.add(peak);

      const capH = mh * 0.34;
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.345, capH, 7), snowMat);
      snowCap.position.set(px, py + mh * 0.5 - capH * 0.49, pz);
      snowCap.rotation.y = m * 0.7;
      this.trackGroup.add(snowCap);

      if (m % 2 === 0) {
        const cloud = new THREE.Mesh(new THREE.DodecahedronGeometry(14 + (m % 3) * 4, 1), cloudMat);
        cloud.scale.set(2.4, 0.55, 1.3);
        cloud.position.set(
          sample.worldX + rx * (-45 * side),
          sample.elevationM + 86 + (m % 4) * 10,
          sample.worldZ + rz * (-45 * side)
        );
        this.trackGroup.add(cloud);
      }
    }

    // 4. Checkpoint Portals, Speed Gates & Painted Asphalt Target Bays
    const postPillarMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.5,
      roughness: 0.4,
    });
    for (const cp of spec.checkpoints) {
      const s = road.sampleAt(cp.distanceM);
      const gateGroup = new THREE.Group();
      gateGroup.position.set(s.worldX, s.elevationM, s.worldZ);
      gateGroup.rotation.set(s.slopeRad, -s.yawRad, 0, 'YXZ');

      const accentColor = cp.mustStop || cp.mustReverse ? '#fbbf24' : '#38bdf8';
      const glowMat = new THREE.MeshBasicMaterial({ color: accentColor });

      [-4.4, 4.4].forEach((gx) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.2, 0.28), postPillarMat);
        pillar.position.set(gx, 2.1, 0);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.30), glowMat);
        strip.position.set(gx, 2.1, 0);
        gateGroup.add(pillar, strip);
      });

      const banner = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.36, 0.26), glowMat);
      banner.position.set(0, 4.2, 0);
      gateGroup.add(banner);

      if (cp.mustStop) {
        // Painted stop bay frame on the road surface
        const bayL = cp.toleranceM * 2;
        const borderMat = new THREE.MeshBasicMaterial({
          color: cp.mustReverse ? '#38bdf8' : '#34d399',
          transparent: true,
          opacity: 0.85,
        });
        const leftLine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, bayL), borderMat);
        leftLine.position.set(-2.1, 0.03, 0);
        const rightLine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, bayL), borderMat);
        rightLine.position.set(2.1, 0.03, 0);
        const stopLine = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.03, 0.45), borderMat);
        stopLine.position.set(0, 0.03, cp.mustReverse ? bayL * 0.5 : -bayL * 0.5);
        gateGroup.add(leftLine, rightLine, stopLine);
      }

      this.trackGroup.add(gateGroup);
    }
  }

  public snapCamera(vehicle: VehicleState, mode: CameraMode): void {
    if (this.disposed || !this.activeRoad) return;
    const sample = this.activeRoad.sampleAt(vehicle.distanceM);
    const rx = Math.cos(sample.yawRad);
    const rz = Math.sin(sample.yawRad);
    this.carRoot.position.set(
      sample.worldX + rx * vehicle.lateralOffsetM,
      sample.elevationM,
      sample.worldZ + rz * vehicle.lateralOffsetM
    );
    this.carRoot.rotation.order = 'YXZ';
    this.carRoot.rotation.set(sample.slopeRad, -sample.yawRad + vehicle.headingRad, 0);
    this.carRoot.updateMatrixWorld(true);

    const worldForward = new THREE.Vector3(0, 0, -1).applyEuler(this.carRoot.rotation);
    const worldUp = new THREE.Vector3(0, 1, 0).applyEuler(this.carRoot.rotation);
    if (mode === 'chase') {
      this.smoothedAccelLag = 0;
      this.camPos
        .copy(this.carRoot.position)
        .addScaledVector(worldForward, -4.75)
        .addScaledVector(worldUp, 1.72);
      const ahead = this.activeRoad.sampleAt(vehicle.distanceM + 16);
      const arx = Math.cos(ahead.yawRad);
      const arz = Math.sin(ahead.yawRad);
      this.camLook.set(
        ahead.worldX + arx * vehicle.lateralOffsetM * 0.55,
        ahead.elevationM + 0.88,
        ahead.worldZ + arz * vehicle.lateralOffsetM * 0.55
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    }
  }

  public render(opts: {
    vehicle: VehicleState;
    cameraMode: CameraMode;
    isMenu?: boolean;
    speedKmh: number;
    clutchVibration: number;
    engineStalled: boolean;
    engineRunning: boolean;
    exhaustFlash?: boolean;
    dt: number;
  }): void {
    if (this.disposed || !this.activeRoad) return;
    this.timeAccum += opts.dt;

    if (opts.exhaustFlash && !this.reducedMotion) {
      this.exhaustFlashTimer = 0.09;
    } else if (this.exhaustFlashTimer > 0) {
      this.exhaustFlashTimer = Math.max(0, this.exhaustFlashTimer - opts.dt);
    }
    if (this.exhaustFlashMat) {
      const active = this.exhaustFlashTimer > 0;
      this.exhaustFlashMat.opacity = active ? clamp(this.exhaustFlashTimer / 0.09, 0, 1) * 0.88 : 0;
      for (const f of this.exhaustFlashes) {
        f.visible = active;
      }
    }

    const sample = this.activeRoad.sampleAt(opts.vehicle.distanceM);
    const rx = Math.cos(sample.yawRad);
    const rz = Math.sin(sample.yawRad);

    // Position car cleanly on curved & graded 3D road deck
    this.carRoot.position.set(
      sample.worldX + rx * opts.vehicle.lateralOffsetM,
      sample.elevationM,
      sample.worldZ + rz * opts.vehicle.lateralOffsetM
    );
    this.carRoot.rotation.order = 'YXZ';
    this.carRoot.rotation.set(
      sample.slopeRad,
      -sample.yawRad + opts.vehicle.headingRad,
      0
    );

    // Suspension pitch/roll + tactile bite vibration/idle rumble
    const motionMul = this.reducedMotion ? 0 : 1;
    const idleRumble =
      opts.engineRunning && !this.reducedMotion
        ? Math.sin(this.timeAccum * 48) * (0.002 + opts.clutchVibration * 0.011)
        : 0;
    this.chassisGroup.position.y = idleRumble;
    this.chassisGroup.rotation.set(
      opts.vehicle.pitchRad * motionMul,
      0,
      opts.vehicle.rollRad * motionMul
    );

    // Wheel spin & front wheel steering kinematics
    for (let i = 0; i < this.wheelSpinGroups.length; i++) {
      this.wheelSpinGroups[i].rotation.x = -opts.vehicle.wheelRotationRad;
      if (i < 2) {
        this.wheelPivots[i].rotation.y = -opts.vehicle.steerAngleRad;
      }
    }
    if (this.steeringWheelMesh) {
      this.steeringWheelMesh.rotation.z = -opts.vehicle.steerAngleRad * 2.4;
    }

    // Dynamic brake & reverse lamps
    if (this.brakeLightMat) {
      this.brakeLightMat.emissiveIntensity = opts.vehicle.brakeLightsOn ? 2.4 : 0.35;
    }
    if (this.reverseLightMat) {
      this.reverseLightMat.emissiveIntensity = opts.vehicle.reverseLightsOn ? 2.1 : 0.0;
    }

    // Keep sun shadow camera centered around active vehicle
    this.sunLight.position.set(
      this.carRoot.position.x - 36,
      this.carRoot.position.y + 52,
      this.carRoot.position.z - 22
    );
    this.sunLight.target.position.copy(this.carRoot.position);
    this.sunLight.target.updateMatrixWorld();

    // Update active camera rig
    const worldForward = new THREE.Vector3(0, 0, -1).applyEuler(this.carRoot.rotation);
    const worldUp = new THREE.Vector3(0, 1, 0).applyEuler(this.carRoot.rotation);

    if (opts.isMenu) {
      const orbitAngle = this.reducedMotion ? 0.55 : 0.45 + Math.sin(this.timeAccum * 0.22) * 0.25;
      const offset = new THREE.Vector3(
        Math.sin(orbitAngle) * 5.2,
        1.65,
        Math.cos(orbitAngle) * 5.2
      ).applyEuler(new THREE.Euler(0, this.carRoot.rotation.y, 0));
      this.camera.position.copy(this.carRoot.position).add(offset);
      this.camera.lookAt(
        this.carRoot.position.x,
        this.carRoot.position.y + 0.78,
        this.carRoot.position.z - 0.6
      );
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (opts.cameraMode === 'chase') {
      const targetAccelLag = this.reducedMotion ? 0 : clamp(opts.vehicle.accelMs2 * 0.055, -0.22, 0.36);
      this.smoothedAccelLag += (targetAccelLag - this.smoothedAccelLag) * clamp(opts.dt * 7, 0, 1);

      const speedHum =
        !this.reducedMotion && Math.abs(opts.speedKmh) > 16
          ? Math.sin(this.timeAccum * 26) * clamp((Math.abs(opts.speedKmh) - 16) / 100, 0, 1) * 0.014
          : 0;

      const targetPos = this.carRoot.position
        .clone()
        .addScaledVector(worldForward, -(4.75 + this.smoothedAccelLag))
        .addScaledVector(worldUp, 1.72 + speedHum);
      // Track lateral lane sweep smoothly into corners and hills
      const ahead = this.activeRoad.sampleAt(opts.vehicle.distanceM + 16);
      const arx = Math.cos(ahead.yawRad);
      const arz = Math.sin(ahead.yawRad);
      const targetLook = new THREE.Vector3(
        ahead.worldX + arx * opts.vehicle.lateralOffsetM * 0.55,
        ahead.elevationM + 0.88,
        ahead.worldZ + arz * opts.vehicle.lateralOffsetM * 0.55
      );

      const alpha = clamp(opts.dt * 12, 0, 1);
      this.camPos.lerp(targetPos, alpha);
      this.camLook.lerp(targetLook, alpha);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      const speedFovBoost = this.reducedMotion ? 0 : clamp(Math.abs(opts.speedKmh) / 115, 0, 1) * 11.5;
      const targetFov = 56 + speedFovBoost + (this.reducedMotion ? 0 : Math.max(0, this.smoothedAccelLag) * 4.5);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov += (targetFov - this.camera.fov) * clamp(opts.dt * 7, 0, 1);
        this.camera.updateProjectionMatrix();
      }
    } else if (opts.cameraMode === 'hood') {
      const hoodPos = new THREE.Vector3(0, 1.15, -0.78).applyMatrix4(this.carRoot.matrixWorld);
      const hoodLook = hoodPos.clone().addScaledVector(worldForward, 24).addScaledVector(worldUp, -1.2);
      this.camera.position.copy(hoodPos);
      this.camera.lookAt(hoodLook);
      if (Math.abs(this.camera.fov - 58) > 0.1) {
        this.camera.fov = 58;
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Cockpit Driver View (frames steering wheel & dash cleanly)
      const driverPos = new THREE.Vector3(-0.34, 1.14, 0.04).applyMatrix4(this.carRoot.matrixWorld);
      const driverLook = driverPos.clone().addScaledVector(worldForward, 26).addScaledVector(worldUp, -1.1);
      this.camera.position.copy(driverPos);
      this.camera.lookAt(driverLook);
      if (Math.abs(this.camera.fov - 62) > 0.1) {
        this.camera.fov = 62;
        this.camera.updateProjectionMatrix();
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.asphaltTex.dispose();
    this.grassTex.dispose();
    this.skyTex.dispose();
    this.renderer.dispose();
  }
}
