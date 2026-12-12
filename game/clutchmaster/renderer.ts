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
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Rich weathered slate asphalt base
  ctx.fillStyle = '#333a44';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    const shade = (i % 3 === 0) ? 62 : 42;
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear wheel paths in lane
  const wear = ctx.createLinearGradient(0, 0, 512, 0);
  wear.addColorStop(0.0, 'rgba(20,24,30,0)');
  wear.addColorStop(0.24, 'rgba(18,22,28,0.22)');
  wear.addColorStop(0.38, 'rgba(20,24,30,0)');
  wear.addColorStop(0.62, 'rgba(20,24,30,0)');
  wear.addColorStop(0.76, 'rgba(18,22,28,0.22)');
  wear.addColorStop(1.0, 'rgba(20,24,30,0)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, 512, 512);

  // Outer amber/white edge lines matching scenic highway reference
  ctx.fillStyle = '#e8b339';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(490, 0, 8, 512);

  ctx.fillStyle = '#edf2f7';
  ctx.fillRect(30, 0, 8, 512);
  ctx.fillRect(474, 0, 8, 512);

  // Center dashed lane divider
  ctx.fillStyle = '#e5ebf2';
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(251, y, 10, 68);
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
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e7c38';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = (i * 53) % 256;
    const y = (i * 117) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#5c8c42' : '#436e30';
    ctx.fillRect(x, y, 3, 4);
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
  private shadowQuad: THREE.Mesh | null = null;

  private asphaltTex: THREE.CanvasTexture;
  private grassTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;

  private camPos = new THREE.Vector3(0, 2.2, 6);
  private camLook = new THREE.Vector3(0, 0.8, -12);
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
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.shadowMap.enabled = quality !== 'low';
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
    this.sunLight.castShadow = quality !== 'low';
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
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.sunLight.castShadow = quality !== 'low';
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

    // Lower chassis & sculpted compact hatchback silhouette (car faces -Z)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 3.92), this.bodyPaintMat);
    lowerBody.position.set(0, 0.52, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.chassisGroup.add(lowerBody);

    // Tapered front hood wedge
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.18, 1.18), this.bodyPaintMat);
    hood.position.set(0, 0.78, -1.28);
    hood.rotation.x = 0.09;
    hood.castShadow = true;
    this.chassisGroup.add(hood);

    // Greenhouse cabin with sculpted body-colored C-pillars & slanted rear hatch glass
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.46, 1.72), glassMat);
    cabin.position.set(0, 1.0, 0.14);
    cabin.castShadow = true;
    this.chassisGroup.add(cabin);

    // Angled rear hatchback glass & C-pillars framing tail
    const hatchGlass = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.48, 0.12), glassMat);
    hatchGlass.position.set(0, 1.0, 1.08);
    hatchGlass.rotation.x = 0.56;
    this.chassisGroup.add(hatchGlass);

    [-0.68, 0.68].forEach((px) => {
      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.22), this.bodyPaintMat!);
      cPillar.position.set(px, 1.01, 1.05);
      cPillar.rotation.x = 0.52;
      cPillar.castShadow = true;
      this.chassisGroup.add(cPillar);
    });

    // Roof cap & rear hatch spoiler
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.56), this.bodyPaintMat);
    roof.position.set(0, 1.27, 0.24);
    roof.castShadow = true;
    this.chassisGroup.add(roof);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 0.24), trimMat);
    spoiler.position.set(0, 1.28, 1.16);
    this.chassisGroup.add(spoiler);

    // Side mirrors
    [-0.95, 0.95].forEach((mx) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.16), this.bodyPaintMat!);
      mirror.position.set(mx, 0.88, -0.58);
      this.chassisGroup.add(mirror);
    });

    // Lower dark splitter, side skirts & rear diffuser
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 3.98), trimMat);
    skirt.position.set(0, 0.26, 0);
    this.chassisGroup.add(skirt);

    // Rear license plate
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.11, 0.03),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    plate.position.set(0, 0.44, 1.97);
    this.chassisGroup.add(plate);

    // Dual exhaust tips
    [-0.48, 0.48].forEach((ex) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10), rimMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.23, 2.0);
      this.chassisGroup.add(pipe);
    });

    // Iconic Twin Round Tail Lights per side (inspired by reference image!)
    [-0.68, -0.49, 0.49, 0.68].forEach((tx) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.04, 16), this.brakeLightMat!);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(tx, 0.64, 1.96);
      this.chassisGroup.add(ring);
    });

    // Reverse White Indicators
    [-0.28, 0.28].forEach((rx) => {
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.03), this.reverseLightMat!);
      rev.position.set(rx, 0.56, 1.97);
      this.chassisGroup.add(rev);
    });

    // Front Headlights & Grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.04), trimMat);
    grille.position.set(0, 0.46, -1.97);
    this.chassisGroup.add(grille);
    [-0.64, 0.64].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.05), headlightMat);
      hl.position.set(hx, 0.60, -1.96);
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

    const roadHalfW = 4.5;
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
      roadUvs.push(0, totalLen * 0.095, 1, totalLen * 0.095);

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

    // 2. Instanced Highway Guardrail Posts & Continuous Metal Beam Rails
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
        const offset = (roadHalfW + 0.45) * side;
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

    // 3. Instanced Scenic Pine/Countryside Trees + Background Alpine Mountain Peaks
    const treeSamples = Math.min(90, Math.floor(samples.length / 4));
    const treeCount = treeSamples * 2;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(1.65, 4.6, 8);
    const crownMat = new THREE.MeshStandardMaterial({ color: '#2e6134', roughness: 0.85 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

    let tIdx = 0;
    for (let i = 2; i < samples.length && tIdx + 2 <= treeCount; i += 4) {
      const s = samples[i];
      const rx = Math.cos(s.yawRad);
      const rz = Math.sin(s.yawRad);
      for (const side of [-1, 1]) {
        const dist = 10 + ((i * 7 + (side > 0 ? 5 : 2)) % 14);
        const hVar = 0.8 + ((i * 3) % 5) * 0.14;
        const bx = s.worldX + rx * (dist * side);
        const bz = s.worldZ + rz * (dist * side);
        const by = s.elevationM + 0.4 + dist * 0.08;
        dummy.position.set(bx, by + 0.9 * hVar, bz);
        dummy.rotation.set(0, (i * 1.3) % Math.PI, 0);
        dummy.scale.set(hVar, hVar, hVar);
        dummy.updateMatrix();
        trunks.setMatrixAt(tIdx, dummy.matrix);

        dummy.position.set(bx, by + 3.4 * hVar, bz);
        dummy.updateMatrix();
        crowns.setMatrixAt(tIdx, dummy.matrix);
        tIdx++;
      }
    }
    trunks.count = tIdx;
    crowns.count = tIdx;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    this.trackGroup.add(trunks, crowns);

    // Distant jagged alpine mountains along horizon
    const peakMat = new THREE.MeshStandardMaterial({ color: '#57728c', roughness: 0.95, metalness: 0.04 });
    for (let m = 0; m < 10; m++) {
      const frac = m / 9;
      const sample = road.sampleAt(-20 + frac * (spec.targetDistanceM + 160));
      const side = m % 2 === 0 ? -1 : 1;
      const rx = Math.cos(sample.yawRad);
      const rz = Math.sin(sample.yawRad);
      const mh = 68 + (m % 3) * 32;
      const mr = 54 + (m % 2) * 24;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), peakMat);
      peak.position.set(
        sample.worldX + rx * (120 * side),
        sample.elevationM + mh * 0.32 - 14,
        sample.worldZ + rz * (120 * side)
      );
      peak.rotation.y = m * 0.7;
      this.trackGroup.add(peak);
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
      this.camPos
        .copy(this.carRoot.position)
        .addScaledVector(worldForward, -5.6)
        .addScaledVector(worldUp, 2.08);
      const ahead = this.activeRoad.sampleAt(vehicle.distanceM + 14);
      this.camLook.set(ahead.worldX, ahead.elevationM + 0.95, ahead.worldZ);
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
    dt: number;
  }): void {
    if (this.disposed || !this.activeRoad) return;
    this.timeAccum += opts.dt;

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
      const targetPos = this.carRoot.position
        .clone()
        .addScaledVector(worldForward, -5.6)
        .addScaledVector(worldUp, 2.08);
      // Sample ahead along actual road gradient so hill crests keep look-ahead clear
      const ahead = this.activeRoad.sampleAt(opts.vehicle.distanceM + 14);
      const targetLook = new THREE.Vector3(ahead.worldX, ahead.elevationM + 0.95, ahead.worldZ);

      const alpha = clamp(opts.dt * 11, 0, 1);
      this.camPos.lerp(targetPos, alpha);
      this.camLook.lerp(targetLook, alpha);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      const speedFovBoost = this.reducedMotion ? 0 : clamp(Math.abs(opts.speedKmh) / 140, 0, 1) * 7.5;
      const targetFov = 53 + speedFovBoost;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov += (targetFov - this.camera.fov) * clamp(opts.dt * 6, 0, 1);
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
