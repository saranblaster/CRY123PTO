import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GraphWalletNode, ModuleId, RiskLevel, TrackerGraphPayload } from '../types/cryptoguard';

// Reusable scratch math objects (zero GC inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _targetColor = new THREE.Color();
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();

const RISK_COLORS: Record<RiskLevel, number> = {
  neutral: 0x06b6d4,
  safe: 0x10b981,
  suspicious: 0xf59e0b,
  critical: 0xef4444,
};

const ORBIT_STEP = (Math.PI * 2) / 5;

const MODULE_ANGLES: Record<ModuleId, number> = {
  scanner: 0,
  tracker: -ORBIT_STEP,
  precautions: -ORBIT_STEP * 2,
  assistant: -ORBIT_STEP * 3,
  emergency: -ORBIT_STEP * 4,
};

export interface HoverNodeInfo {
  node: GraphWalletNode;
  screenX: number;
  screenY: number;
}

export interface NexusCallbacks {
  onSelectModule: (mod: ModuleId) => void;
  onHoverGraphNode: (info: HoverNodeInfo | null) => void;
  onClickGraphNode: (node: GraphWalletNode) => void;
  onWebGlFallback: (reason: string) => void;
}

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

export class NexusSceneController {
  private container: HTMLElement;
  private callbacks: NexusCallbacks;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private clock = new THREE.Clock();

  private frameId = 0;
  private disposed = false;
  private contextLost = false;

  // Dynamic state
  private activeModule: ModuleId = 'scanner';
  private riskLevel: RiskLevel = 'neutral';
  private isScanning = false;
  private isAiThinking = false;
  private orbitOffsetAngle = 0;
  private cameraAnimating = false;
  private focusedNodeId: string | null = null;

  // Lighting
  private keyLight!: THREE.DirectionalLight;
  private riskPointLight!: THREE.PointLight;
  private rimLight!: THREE.SpotLight;
  private currentRiskColor = new THREE.Color(RISK_COLORS.neutral);

  // Groups
  private shieldGroup = new THREE.Group();
  private shieldPlates: { mesh: THREE.Mesh; baseDir: THREE.Vector3; rotAxis: THREE.Vector3 }[] = [];
  private shieldCore!: THREE.Mesh;
  private shieldRingInner!: THREE.Mesh;
  private shieldRingOuter!: THREE.Mesh;
  private scanBeamRing!: THREE.Mesh;
  private shieldExplode = 0;

  private orbGroup = new THREE.Group();
  private orbInnerCore!: THREE.Mesh;
  private orbCage!: THREE.Mesh;
  private orbRings: THREE.Mesh[] = [];

  private orbitWheelGroup = new THREE.Group();
  private satelliteHitboxes: THREE.Mesh[] = [];

  private graphGroup = new THREE.Group();
  private graphNodeHitboxes: THREE.Mesh[] = [];
  private graphNodeVisuals: Map<string, THREE.Group> = new Map();
  private graphPulses: { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; speed: number; offset: number }[] = [];
  private currentGraphPayload: TrackerGraphPayload | null = null;

  private constellationMesh!: THREE.InstancedMesh;
  private starPoints!: THREE.Points;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private lastRaycastMs = 0;
  private hoveredNodeId: string | null = null;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, callbacks: NexusCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.init();
  }

  private init(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      this.callbacks.onWebGlFallback('WebGL context could not be initialized.');
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x05080f, 1);

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05080f);
    this.scene.fog = new THREE.FogExp2(0x05080f, 0.022);

    // Mandatory studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 160);
    this.camera.position.set(0, 2.8, 12.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = true;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 26;
    this.controls.maxPolarAngle = Math.PI * 0.78;
    this.controls.minPolarAngle = Math.PI * 0.15;

    this.controls.addEventListener('start', () => {
      // Cancel scripted camera fly-in when user takes manual control
      this.cameraAnimating = false;
    });

    this.setupLighting();
    this.buildConstellation();
    this.buildShieldAssembly();
    this.buildAiOrbAssembly();
    this.buildOrbitWheel();
    this.scene.add(this.graphGroup);
    this.graphGroup.visible = false;

    this.raycaster.layers.set(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.updateModuleVisibility();
    this.startLoop();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.75);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    this.keyLight.position.set(8, 12, 9);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.riskPointLight = new THREE.PointLight(RISK_COLORS.neutral, 7.5, 28, 1.5);
    this.riskPointLight.position.set(0, 1.2, 2.6);
    this.scene.add(this.riskPointLight);

    this.rimLight = new THREE.SpotLight(0x38bdf8, 6.0, 35, Math.PI / 4, 0.6, 1.4);
    this.rimLight.position.set(-7, 6, -9);
    this.scene.add(this.rimLight);
  }

  private buildConstellation(): void {
    // 72 instanced crystalline nodes in background
    const count = 72;
    const nodeGeo = new THREE.OctahedronGeometry(0.18, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.25,
    });
    this.constellationMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const radius = 14 + (i % 7) * 2.8;
      const theta = (i / count) * Math.PI * 2 * 3;
      const y = ((i % 11) - 5) * 2.1;
      dummy.position.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
      dummy.rotation.set(i * 0.4, i * 0.7, 0);
      const s = 0.65 + (i % 5) * 0.22;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      this.constellationMesh.setMatrixAt(i, dummy.matrix);
    }
    this.constellationMesh.instanceMatrix.needsUpdate = true;
    this.constellationMesh.computeBoundingSphere();
    this.scene.add(this.constellationMesh);

    // Subtle starfield
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 22 + Math.random() * 40;
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(b) * Math.cos(a);
      starPos[i * 3 + 1] = r * Math.cos(b) * 0.65;
      starPos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.12,
      transparent: true,
      opacity: 0.55,
      sizeAttenuation: true,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starPoints);
  }

  private buildShieldAssembly(): void {
    this.shieldGroup.position.set(0, 0.8, 0);

    // Part 1: Outer beveled hexagonal shield frame
    const hexShape = new THREE.Shape();
    const outerR = 2.55;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) hexShape.moveTo(x, y);
      else hexShape.lineTo(x, y);
    }
    hexShape.closePath();

    const holePath = new THREE.Path();
    const innerR = 2.12;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * innerR;
      const y = Math.sin(a) * innerR;
      if (i === 0) holePath.moveTo(x, y);
      else holePath.lineTo(x, y);
    }
    holePath.closePath();
    hexShape.holes.push(holePath);

    const frameGeo = new THREE.ExtrudeGeometry(hexShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    frameGeo.center();

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.9,
      roughness: 0.22,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    this.shieldGroup.add(frameMesh);

    // Part 2: Central crystalline core
    const coreGeo = new THREE.OctahedronGeometry(0.88, 1);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.7,
      metalness: 0.2,
      roughness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });
    this.shieldCore = new THREE.Mesh(coreGeo, coreMat);
    this.shieldGroup.add(this.shieldCore);

    // Parts 3-8: 6 radial armor wedges that fracture outward on high risk
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0.28, 0.12);
    wedgeShape.lineTo(1.78, 0.52);
    wedgeShape.lineTo(1.78, -0.52);
    wedgeShape.lineTo(0.28, -0.12);
    wedgeShape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    wedgeGeo.center();

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const plateMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.25,
        metalness: 0.85,
        roughness: 0.3,
      });
      const plate = new THREE.Mesh(wedgeGeo, plateMat);
      const baseDir = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0);
      plate.position.copy(baseDir).multiplyScalar(1.25);
      plate.rotation.z = angle;
      const rotAxis = new THREE.Vector3(Math.sin(angle), -Math.cos(angle), 0.5).normalize();
      this.shieldGroup.add(plate);
      this.shieldPlates.push({ mesh: plate, baseDir, rotAxis });
    }

    // Parts 9-10: Gyroscope telemetry rings
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.45,
      metalness: 0.92,
      roughness: 0.18,
    });
    this.shieldRingInner = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.035, 12, 72), ringMat);
    this.shieldRingOuter = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.03, 12, 72), ringMat);
    this.shieldRingOuter.rotation.x = Math.PI / 3;
    this.shieldGroup.add(this.shieldRingInner, this.shieldRingOuter);

    // Part 11: Laser scan beam ring
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.75,
    });
    this.scanBeamRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.028, 8, 64), beamMat);
    this.scanBeamRing.rotation.x = Math.PI / 2;
    this.scanBeamRing.visible = false;
    this.shieldGroup.add(this.scanBeamRing);

    this.scene.add(this.shieldGroup);
  }

  private buildAiOrbAssembly(): void {
    this.orbGroup.position.set(0, 0.9, 0);

    const coreGeo = new THREE.IcosahedronGeometry(1.15, 2);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x0891b2,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      metalness: 0.15,
      roughness: 0.15,
      clearcoat: 1.0,
    });
    this.orbInnerCore = new THREE.Mesh(coreGeo, coreMat);

    const cageGeo = new THREE.IcosahedronGeometry(1.65, 1);
    const cageMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.5,
      wireframe: true,
      metalness: 0.8,
      roughness: 0.25,
    });
    this.orbCage = new THREE.Mesh(cageGeo, cageMat);
    this.orbGroup.add(this.orbInnerCore, this.orbCage);

    const ringSpecs = [
      { r: 2.15, tiltX: 0.55, tiltY: 0.2 },
      { r: 2.55, tiltX: -0.65, tiltY: 0.8 },
      { r: 2.95, tiltX: 1.1, tiltY: -0.4 },
    ];
    for (const spec of ringSpecs) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(spec.r, 0.032, 12, 72),
        new THREE.MeshStandardMaterial({
          color: 0x475569,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.55,
          metalness: 0.9,
          roughness: 0.2,
        })
      );
      ring.rotation.set(spec.tiltX, spec.tiltY, 0);
      this.orbRings.push(ring);
      this.orbGroup.add(ring);
    }

    this.scene.add(this.orbGroup);
  }

  private buildOrbitWheel(): void {
    this.orbitWheelGroup.position.set(0, -2.55, 0);

    // Main spatial orbital track ring
    const track = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.035, 12, 96),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        metalness: 0.9,
        roughness: 0.25,
      })
    );
    track.rotation.x = Math.PI / 2;
    this.orbitWheelGroup.add(track);

    const innerTrack = new THREE.Mesh(
      new THREE.TorusGeometry(4.0, 0.015, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.55 })
    );
    innerTrack.rotation.x = Math.PI / 2;
    this.orbitWheelGroup.add(innerTrack);

    const modules: { id: ModuleId; angle: number; color: number }[] = [
      { id: 'scanner', angle: 0, color: 0x06b6d4 },
      { id: 'tracker', angle: ORBIT_STEP, color: 0x3b82f6 },
      { id: 'precautions', angle: ORBIT_STEP * 2, color: 0x14b8a6 },
      { id: 'assistant', angle: ORBIT_STEP * 3, color: 0x10b981 },
      { id: 'emergency', angle: ORBIT_STEP * 4, color: 0xef4444 },
    ];

    for (const mod of modules) {
      const satGroup = new THREE.Group();
      const x = Math.sin(mod.angle) * 4.4;
      const z = Math.cos(mod.angle) * 4.4;
      satGroup.position.set(x, 0, z);

      // Composite satellite pod
      const podCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: mod.color,
          emissive: mod.color,
          emissiveIntensity: 0.65,
          metalness: 0.6,
          roughness: 0.2,
        })
      );
      const podCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.028, 8, 32),
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.9,
          roughness: 0.2,
        })
      );
      podCollar.rotation.x = Math.PI / 2;
      satGroup.add(podCore, podCollar);

      // Simplified invisible hitbox on layer 1
      const hitbox = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.layers.set(1);
      hitbox.userData = { kind: 'module_satellite', moduleId: mod.id };
      satGroup.add(hitbox);
      this.satelliteHitboxes.push(hitbox);

      this.orbitWheelGroup.add(satGroup);
    }

    this.scene.add(this.orbitWheelGroup);
  }

  public setModule(mod: ModuleId): void {
    this.activeModule = mod;
    this.orbitOffsetAngle = 0;
    this.focusedNodeId = null;
    this.updateModuleVisibility();
    this.resetCameraForModule(mod);
  }

  public rotateOrbit(deltaRad: number): void {
    this.orbitOffsetAngle += deltaRad;
  }

  public setRiskState(risk: RiskLevel, scanning: boolean): void {
    this.riskLevel = risk;
    this.isScanning = scanning;
    if (this.scanBeamRing) {
      this.scanBeamRing.visible = scanning;
    }
  }

  public setAiThinking(thinking: boolean): void {
    this.isAiThinking = thinking;
  }

  public resetCamera(): void {
    this.focusedNodeId = null;
    this.resetCameraForModule(this.activeModule);
  }

  private resetCameraForModule(mod: ModuleId): void {
    if (mod === 'tracker') {
      _camGoal.set(0, 4.2, 14.5);
      _targetGoal.set(0, 0.2, 0);
    } else {
      _camGoal.set(0, 2.5, 12.2);
      _targetGoal.set(0, 0.3, 0);
    }
    this.cameraAnimating = true;
  }

  public focusGraphNode(node: GraphWalletNode): void {
    this.focusedNodeId = node.id;
    _targetGoal.set(node.position[0], node.position[1], node.position[2]);
    _camGoal.set(node.position[0] + 1.8, node.position[1] + 1.6, node.position[2] + 4.4);
    this.cameraAnimating = true;
  }

  public setTrackerGraph(payload: TrackerGraphPayload | null): void {
    this.currentGraphPayload = payload;
    this.clearGraphGroup();
    if (!payload) return;

    const nodeMap = new Map<string, GraphWalletNode>();
    for (const node of payload.nodes) {
      nodeMap.set(node.id, node);

      const nGroup = new THREE.Group();
      nGroup.position.set(node.position[0], node.position[1], node.position[2]);

      const colorHex = RISK_COLORS[node.riskLevel] ?? RISK_COLORS.neutral;

      // Part 1: Geometric core (differentiated by role)
      const coreGeo =
        node.role === 'phishing_contract' || node.role === 'mixer'
          ? new THREE.OctahedronGeometry(0.62, 0)
          : node.role === 'exchange'
          ? new THREE.CylinderGeometry(0.55, 0.55, 0.9, 6)
          : new THREE.IcosahedronGeometry(0.55, 1);

      const coreMat = new THREE.MeshPhysicalMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.65,
        metalness: 0.35,
        roughness: 0.2,
        clearcoat: 0.9,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);

      // Part 2: Equatorial metallic collar
      const collarMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.88, 0.045, 10, 40),
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.9,
          roughness: 0.22,
        })
      );
      collarMesh.rotation.x = Math.PI / 2;

      // Part 3: Vertical telemetry spire
      const spireMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.35, 8),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.5 })
      );
      spireMesh.position.y = -0.7;

      // Part 4: Invisible simplified raycast hitbox (layer 1)
      const hitbox = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 12, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.layers.set(1);
      hitbox.userData = { kind: 'graph_node', node };

      nGroup.add(coreMesh, collarMesh, spireMesh, hitbox);
      this.graphGroup.add(nGroup);
      this.graphNodeHitboxes.push(hitbox);
      this.graphNodeVisuals.set(node.id, nGroup);
    }

    // Build curved directed edges + animated light pulse spheres
    for (let i = 0; i < payload.edges.length; i++) {
      const edge = payload.edges[i];
      const fromNode = nodeMap.get(edge.fromId);
      const toNode = nodeMap.get(edge.toId);
      if (!fromNode || !toNode) continue;

      const pStart = new THREE.Vector3(...fromNode.position);
      const pEnd = new THREE.Vector3(...toNode.position);
      const mid = pStart.clone().add(pEnd).multiplyScalar(0.5);
      mid.y += 1.05 + (i % 2) * 0.45;

      const curve = new THREE.CatmullRomCurve3([pStart, mid, pEnd]);
      const edgeColor = RISK_COLORS[edge.riskLevel] ?? RISK_COLORS.neutral;

      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.042, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: edgeColor,
        emissive: edgeColor,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.72,
        roughness: 0.3,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      this.graphGroup.add(tubeMesh);

      // 2 moving energy pulses per edge
      for (let p = 0; p < 2; p++) {
        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        const glow = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 12),
          new THREE.MeshBasicMaterial({ color: edgeColor, transparent: true, opacity: 0.55 })
        );
        pulse.add(glow);
        this.graphGroup.add(pulse);
        this.graphPulses.push({
          mesh: pulse,
          curve,
          speed: 0.28 + (i % 3) * 0.06,
          offset: p * 0.5,
        });
      }
    }
  }

  private clearGraphGroup(): void {
    this.graphNodeHitboxes = [];
    this.graphNodeVisuals.clear();
    this.graphPulses = [];
    this.hoveredNodeId = null;
    this.callbacks.onHoverGraphNode(null);

    while (this.graphGroup.children.length > 0) {
      const child = this.graphGroup.children[0];
      this.graphGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    }
  }

  private updateModuleVisibility(): void {
    this.shieldGroup.visible =
      this.activeModule === 'scanner' ||
      this.activeModule === 'precautions' ||
      this.activeModule === 'emergency';
    this.orbGroup.visible = this.activeModule === 'assistant';
    this.graphGroup.visible = this.activeModule === 'tracker';
    if (this.activeModule !== 'tracker') {
      this.callbacks.onHoverGraphNode(null);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastRaycastMs < 45) return;
    this.lastRaycastMs = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    const targets =
      this.activeModule === 'tracker'
        ? [...this.graphNodeHitboxes, ...this.satelliteHitboxes]
        : this.satelliteHitboxes;

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      this.renderer.domElement.style.cursor = 'pointer';
      const data = hits[0].object.userData;
      if (data.kind === 'graph_node' && data.node) {
        const node = data.node as GraphWalletNode;
        this.hoveredNodeId = node.id;
        _vec3A.set(node.position[0], node.position[1] + 0.9, node.position[2]);
        _vec3A.project(this.camera);
        const screenX = ((_vec3A.x + 1) / 2) * rect.width + rect.left;
        const screenY = ((-_vec3A.y + 1) / 2) * rect.height + rect.top;
        this.callbacks.onHoverGraphNode({ node, screenX, screenY });
        return;
      }
    } else {
      this.renderer.domElement.style.cursor = 'grab';
    }

    if (this.hoveredNodeId) {
      this.hoveredNodeId = null;
      this.callbacks.onHoverGraphNode(null);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return; // Ignore orbit drag releases

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets =
      this.activeModule === 'tracker'
        ? [...this.graphNodeHitboxes, ...this.satelliteHitboxes]
        : this.satelliteHitboxes;

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const data = hits[0].object.userData;
      if (data.kind === 'module_satellite' && data.moduleId) {
        this.callbacks.onSelectModule(data.moduleId as ModuleId);
      } else if (data.kind === 'graph_node' && data.node) {
        const node = data.node as GraphWalletNode;
        this.focusGraphNode(node);
        this.callbacks.onClickGraphNode(node);
      }
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      if (!this.contextLost) {
        const dt = Math.min(this.clock.getDelta(), 0.1);
        const elapsed = this.clock.getElapsedTime();
        this.updateScene(dt, elapsed);
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  private updateScene(dt: number, elapsed: number): void {
    // 1. Risk-reactive dynamic ambient & point light color damping
    const effectiveRisk: RiskLevel =
      this.activeModule === 'emergency'
        ? 'critical'
        : this.activeModule === 'precautions'
        ? 'safe'
        : this.riskLevel;
    _targetColor.setHex(RISK_COLORS[effectiveRisk]);
    this.currentRiskColor.lerp(_targetColor, 1 - Math.exp(-4.5 * dt));

    this.riskPointLight.color.copy(this.currentRiskColor);
    const pulseBoost = effectiveRisk === 'critical' ? Math.sin(elapsed * 5.2) * 2.4 : Math.sin(elapsed * 1.8) * 0.6;
    this.riskPointLight.intensity = 7.5 + pulseBoost;
    this.rimLight.color.copy(this.currentRiskColor);

    // 2. Smooth camera fly-in when switching modules or clicking a 3D node
    if (this.cameraAnimating) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 4.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 4.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 4.5, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetGoal.x, 4.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetGoal.y, 4.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetGoal.z, 4.5, dt);
      if (
        this.camera.position.distanceTo(_camGoal) < 0.04 &&
        this.controls.target.distanceTo(_targetGoal) < 0.04
      ) {
        this.cameraAnimating = false;
      }
    }

    // 3. Orbit navigation wheel damping
    const goalOrbitAngle = MODULE_ANGLES[this.activeModule] + this.orbitOffsetAngle;
    this.orbitWheelGroup.rotation.y = THREE.MathUtils.damp(this.orbitWheelGroup.rotation.y, goalOrbitAngle, 5.5, dt);

    // 4. Gentle background constellation rotation
    this.constellationMesh.rotation.y = elapsed * 0.025;
    this.starPoints.rotation.y = -elapsed * 0.01;

    // 5. Shield assembly kinematics (shattered for critical/suspicious, locked for safe)
    if (this.shieldGroup.visible) {
      const targetExplode =
        effectiveRisk === 'critical' ? 1.15 : effectiveRisk === 'suspicious' ? 0.48 : 0.0;
      this.shieldExplode = THREE.MathUtils.damp(this.shieldExplode, targetExplode, 4.0, dt);

      const coreMat = this.shieldCore.material as THREE.MeshPhysicalMaterial;
      coreMat.color.copy(this.currentRiskColor);
      coreMat.emissive.copy(this.currentRiskColor);

      this.shieldCore.rotation.y += dt * (this.isScanning ? 2.8 : 0.65);
      this.shieldCore.rotation.x = Math.sin(elapsed * 0.9) * 0.18;

      this.shieldRingInner.rotation.z += dt * (this.isScanning ? 1.8 : 0.4);
      this.shieldRingInner.rotation.x = Math.sin(elapsed * 0.5) * 0.25;
      this.shieldRingOuter.rotation.y -= dt * (this.isScanning ? 1.5 : 0.35);

      for (let i = 0; i < this.shieldPlates.length; i++) {
        const plate = this.shieldPlates[i];
        const radial = 1.25 + this.shieldExplode * 0.95;
        _vec3B.copy(plate.baseDir).multiplyScalar(radial);
        _vec3B.z = this.shieldExplode * (i % 2 === 0 ? 0.55 : -0.45);
        plate.mesh.position.copy(_vec3B);

        const baseZ = (i / 6) * Math.PI * 2;
        plate.mesh.rotation.z = baseZ + this.shieldExplode * (i % 2 === 0 ? 0.28 : -0.28);
        plate.mesh.rotation.x = this.shieldExplode * 0.32 * (i % 2 === 0 ? 1 : -1);

        const pMat = plate.mesh.material as THREE.MeshStandardMaterial;
        pMat.emissive.copy(this.currentRiskColor);
        pMat.emissiveIntensity = effectiveRisk === 'critical' ? 0.6 : 0.25;
      }

      if (this.isScanning) {
        this.scanBeamRing.position.y = Math.sin(elapsed * 5.0) * 2.1;
        this.scanBeamRing.scale.setScalar(1 + Math.sin(elapsed * 10) * 0.04);
      }

      this.shieldGroup.position.y = 0.8 + Math.sin(elapsed * 1.1) * 0.1;
    }

    // 6. AI Holographic Orb kinematics
    if (this.orbGroup.visible) {
      const speedMult = this.isAiThinking ? 3.2 : 1.0;
      this.orbInnerCore.rotation.y += dt * 0.8 * speedMult;
      this.orbInnerCore.scale.setScalar(1 + Math.sin(elapsed * (this.isAiThinking ? 7 : 2.2)) * 0.05);
      this.orbCage.rotation.y -= dt * 0.45 * speedMult;
      this.orbCage.rotation.z += dt * 0.25 * speedMult;
      for (let i = 0; i < this.orbRings.length; i++) {
        this.orbRings[i].rotation.z += dt * (0.4 + i * 0.22) * speedMult;
      }
      this.orbGroup.position.y = 0.9 + Math.sin(elapsed * 1.3) * 0.12;
    }

    // 7. 3D Transaction Graph pulse transport
    if (this.graphGroup.visible && this.currentGraphPayload) {
      for (const p of this.graphPulses) {
        const t = (elapsed * p.speed + p.offset) % 1;
        p.curve.getPointAt(t, _vec3A);
        p.mesh.position.copy(_vec3A);
      }

      this.graphNodeVisuals.forEach((group, id) => {
        const isFocused = id === this.focusedNodeId || id === this.hoveredNodeId;
        const targetScale = isFocused ? 1.24 : 1.0;
        const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 8, dt);
        group.scale.setScalar(nextScale);
        if (group.children[0]) {
          group.children[0].rotation.y += dt * 0.7;
        }
      });
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('pointermove', this.handlePointerMove);
      canvas.removeEventListener('pointerdown', this.handlePointerDown);
      canvas.removeEventListener('pointerup', this.handlePointerUp);
      canvas.removeEventListener('webglcontextlost', this.handleContextLost);
      canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

      this.controls?.dispose();
      this.scene?.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      this.renderer.dispose();
      if (canvas.parentElement === this.container) {
        this.container.removeChild(canvas);
      }
    }
  }
}
