import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { soundEngine } from './audio';
import { CURRENT_SEASON, SEASON_EVENT_LOCKED, WEAPON_MAP } from './catalog';
import {
  buildSurvivorMesh,
  buildWeaponMesh,
  buildZombieMesh,
  CharacterRig,
  createArenaFloorPbr,
  createBuildingFacadePbr,
  createCrosswalkDecal,
  createForestFloorPbr,
  createSoftGlowTexture,
  disposeObject3D,
} from './models3d';
import type {
  CameraMode,
  GameMode,
  HudSnapshot,
  LobbyPresence,
  LobbyStatusSnapshot,
  MatchResult,
  ScreenState,
  TimeOfDay,
  UpgradeLevels,
  WeaponDef,
  WeatherState,
  ZombieKind,
} from './types';
import {
  resolveAtmosphere,
  resolveZombieWeatherMods,
  TIME_DISPLAY,
  WEATHER_BANNER,
  WEATHER_CYCLE_ORDER,
  WEATHER_DISPLAY,
} from './weather';

interface ObstacleBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
  topY?: number;
}

interface ActorUnit {
  id: string;
  name: string;
  isPlayer: boolean;
  infected: boolean;
  color: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  fireCd: number;
  flashTimer: number;
  walkPhase: number;
  attackSwing: number;
}

interface ZombieUnit {
  id: number;
  kind: ZombieKind;
  rig: CharacterRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  mass: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  range: number;
  attackCd: number;
  slamTimer: number;
  slamCharging: boolean;
  flashTimer: number;
  walkPhase: number;
  telegraphMesh?: THREE.Mesh;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  damage: number;
  fromEnemy: boolean;
  toxic: boolean;
  color: number;
}

interface AcidPool {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  life: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface DustPuff {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface FlashSprite {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  startScale: number;
}

interface ImpactDecal {
  mesh: THREE.Mesh;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
  bounces: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface WallHit {
  hitX: number;
  hitZ: number;
  nx: number;
  nz: number;
  t: number;
  isWall: boolean;
}

const ARENA_HALF = 21;
const MAX_DECALS = 36;
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _cTop = new THREE.Color();
const _cMid = new THREE.Color();
const _cHor = new THREE.Color();
const _cBg = new THREE.Color();
const _cFog = new THREE.Color();
const _cHemiSky = new THREE.Color();
const _cHemiGnd = new THREE.Color();
const _cKey = new THREE.Color();
const _cRim = new THREE.Color();
const _sunTarget = new THREE.Vector3();
const _flashWhite = new THREE.Color('#dbeafe');

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

// Resolution and shadow budgets adapt to the device instead of forcing desktop settings
// onto mobile GPUs. This keeps the art direction consistent while protecting frame time.
const isCompactDevice =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(max-width: 760px)').matches ?? false);
const deviceMemoryGb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
const isLowMemoryDevice = deviceMemoryGb <= 4 || (navigator.hardwareConcurrency ?? 4) <= 4;
const renderPixelRatio = isSoftwareGl
  ? 1
  : Math.min(window.devicePixelRatio || 1, isCompactDevice ? 1.35 : isLowMemoryDevice ? 1.5 : 1.85);
const shadowMapResolution = isCompactDevice || isLowMemoryDevice || isSoftwareGl ? 1024 : 2048;

export interface GameCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchEnd: (result: MatchResult) => void;
  onCameraModeChange?: (mode: CameraMode) => void;
  onLobbyStatus?: (status: LobbyStatusSnapshot) => void;
  onPortalEnter?: (mode: GameMode) => void;
  onLobbyPlayerClick?: (userId: string) => void;
  onLockedPortalHit?: () => void;
}

interface LobbyPortalDef {
  mode: GameMode;
  x: number;
  z: number;
  rotY: number;
  color: string;
  locked: boolean;
  label: string;
  subLabel: string;
  ringOuter: THREE.Mesh | null;
  ringInner: THREE.Mesh | null;
  veil: THREE.Mesh | null;
  light: THREE.PointLight | null;
  padMat: THREE.MeshStandardMaterial | null;
}

interface RemoteLobbyAvatar {
  userId: string;
  displayName: string;
  level: number;
  exclusiveSerial: number;
  weaponId: string;
  shirtColor: string;
  rig: CharacterRig;
  labelSprite: THREE.Sprite;
  bubbleSprite: THREE.Sprite | null;
  bubbleTimer: number;
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  targetYaw: number;
  walkPhase: number;
}

const LOBBY_WALK_RADIUS = 16.2;

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private callbacks: GameCallbacks;

  private arenaGroup = new THREE.Group();
  private lobbyGroup = new THREE.Group();
  private lobbyRemoteGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private dustPoints: THREE.Points | null = null;
  private muzzleLight: THREE.PointLight;
  private muzzleLightTimer = 0;
  private impactLight: THREE.PointLight;
  private impactLightTimer = 0;

  private obstacles: ObstacleBox[] = [];
  private lobbyRig: CharacterRig | null = null;
  private lobbyPortals: LobbyPortalDef[] = [];
  private lobbySovereignDisplay: THREE.Group | null = null;
  private lobbyWaterfallTex: THREE.CanvasTexture | null = null;
  private lobbyRemoteAvatars = new Map<string, RemoteLobbyAvatar>();
  private lobbySelfId = 'guest_local';
  private lobbySelfBubble: THREE.Sprite | null = null;
  private lobbySelfBubbleTimer = 0;
  private lobbyPlayerX = 0;
  private lobbyPlayerZ = 2.0;
  private lobbyPlayerY = 0;
  private lobbyPlayerVy = 0;
  private lobbyPlayerYaw = Math.PI;
  private lobbyWalkPhase = 0;
  private lobbyCamYaw = 0; // 0 positions camera behind player looking North (-Z) at the 3 fortress portals
  private lobbyCamPitch = 0.14;
  private lobbyPortalCountdown = 0;
  private lobbyActivePortal: GameMode | null = null;
  private lobbyNearPortal: GameMode | null = null;
  private lobbyNearPlayer: LobbyStatusSnapshot['nearPlayer'] = null;
  private lobbyLockedToastCd = 0;
  private lobbyStatusTimer = 0;
  private lobbyInputBlocked = false;
  private lobbyDragging = false;
  private lobbyDragMoved = 0;
  private lobbyLastPointerX = 0;
  private lobbyLastPointerY = 0;
  private lobbyTouchOrbitId: number | null = null;
  private lobbyTouchStartX = 0;
  private lobbyTouchStartY = 0;
  private lobbyTouchMoved = 0;
  private rightMouseDown = false;
  private skyMat: THREE.ShaderMaterial | null = null;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private lightningLight!: THREE.PointLight;
  private starsPoints: THREE.Points | null = null;
  private campfireLights: THREE.PointLight[] = [];
  private cityLampLights: THREE.PointLight[] = [];
  private currentMap: 'city' | 'forest' = 'city';

  // Dynamic weather & time-of-day state
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions: Float32Array | null = null;
  private fogWisps: THREE.Points | null = null;
  private lightningBolt: THREE.Line | null = null;
  private lightningTimer = 0;
  private lightningFlash = 0;
  private nextStrikeIn = 5.0;
  private stormSurgeTimer = 0;
  private timeOfDay: TimeOfDay = 'dusk';
  private weather: WeatherState = 'clear';
  private weatherAuto = true;
  private weatherElapsed = 0;
  private weatherDuration = 28;
  private dayPhase = 0.62; // 0..0.18 dawn, 0.18..0.52 day, 0.52..0.72 dusk, 0.72..1 night
  private currentRainIntensity = 0;
  private currentLanternBoost = 1.15;

  private screen: ScreenState = 'TITLE';
  private mode: GameMode = 'SQUAD_CITY';
  private activeWeapon: WeaponDef = WEAPON_MAP.patrol_pistol;
  private upgrades: UpgradeLevels = { speed: 0, hp: 0, reload: 0, damage: 0 };

  private actors: ActorUnit[] = [];
  private zombies: ZombieUnit[] = [];
  private projectiles: Projectile[] = [];
  private pools: AcidPool[] = [];
  private particles: Particle[] = [];
  private sparks: SparkParticle[] = [];
  private puffs: DustPuff[] = [];
  private flashes: FlashSprite[] = [];
  private decals: ImpactDecal[] = [];
  private shells: ShellCasing[] = [];
  private debris: DebrisChunk[] = [];

  private nextZombieId = 1;
  private wave = 1;
  private zombiesToSpawn = 0;
  private spawnTimer = 0;
  private wavePauseTimer = 0;
  private waveBanner = '';
  private waveBannerTimer = 0;

  private ammo = 14;
  private maxAmmo = 14;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.1;
  private dashCd = 0;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirZ = 0;

  private kills = 0;
  private coinsEarned = 0;
  private xpEarned = 0;
  private matchStartTime = 0;
  private bossSpawned = false;
  private bossDefeated = false;

  private damageFlash = 0;
  private screenShake = 0;
  private hitstopTimer = 0;
  private toxicWarning = false;

  // Input & 3-mode camera state
  private cameraMode: CameraMode = 'third';
  private camYaw = Math.PI; // PI faces -Z (into arena)
  private camPitch = 0;
  private secondCamAngle = 0;
  private lastPointerX: number | null = null;
  private lastPointerY: number | null = null;
  private lookTouchId: number | null = null;
  private lookTouchLastX = 0;
  private lookTouchLastY = 0;
  private fpViewGroup = new THREE.Group();
  private fpWeaponPivot = new THREE.Group();
  private fpRecoil = 0;
  private fpBobPhase = 0;
  private fpSwayX = 0;
  private fpSwayY = 0;

  private keys = new Set<string>();
  private mouseDown = false;
  private aimWorldX = 0;
  private aimWorldZ = 4;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFiring = false;

  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private sparkGeo = new THREE.BoxGeometry(0.036, 0.036, 0.42);
  private projGeo = new THREE.SphereGeometry(0.14, 10, 10);
  private boltGeo = new THREE.BoxGeometry(0.08, 0.08, 0.62);
  private decalGeo = new THREE.PlaneGeometry(0.38, 0.38);
  private puffGeo = new THREE.PlaneGeometry(0.55, 0.55);
  private shellGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.11, 6);
  private debrisGeo = new THREE.BoxGeometry(0.16, 0.14, 0.18);
  private flashTex: THREE.CanvasTexture;
  private decalTex: THREE.CanvasTexture;
  private dustPuffTex: THREE.CanvasTexture;

  constructor(container: HTMLElement, callbacks: GameCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1424');
    this.scene.fog = new THREE.FogExp2('#10192b', 0.0155);

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.08, 220);
    this.camera.position.set(0, 14, 22);
    // Attach first-person weapon viewmodel container directly to camera
    this.fpViewGroup.visible = false;
    this.fpWeaponPivot.position.set(0.32, -0.26, -0.48);
    this.fpViewGroup.add(this.fpWeaponPivot);
    this.camera.add(this.fpViewGroup);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(renderPixelRatio);
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Studio IBL reflections for crisp brushed metals & clearcoats
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();

    // Cinematic Post-Processing (Bloom + ACES Output) on hardware GPUs
    if (!isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        isCompactDevice || isLowMemoryDevice ? 0.28 : 0.36,
        0.48,
        0.84,
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloomPass;
    }

    // Twilight gradient Sky Dome with Moon & subtle stars
    this.buildSkyDome();

    // 3-point warm golden dusk vs cool sapphire lighting rig (dynamically driven by time-of-day & weather)
    this.hemiLight = new THREE.HemisphereLight('#8cb8ff', '#2b2018', 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffdfb0', 2.0);
    this.keyLight.position.set(22, 32, 16);
    this.keyLight.castShadow = !isSoftwareGl;
    this.keyLight.shadow.mapSize.set(shadowMapResolution, shadowMapResolution);
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 90;
    const d = 28;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#60a5fa', 0.9);
    this.rimLight.position.set(-22, 16, -20);
    this.scene.add(this.rimLight);

    // Overhead thunderstorm lightning flash light
    this.lightningLight = new THREE.PointLight('#cfe7ff', 0, 140, 1.1);
    this.lightningLight.position.set(0, 32, -8);
    this.scene.add(this.lightningLight);

    // Pooled dynamic muzzle flash point light
    this.muzzleLight = new THREE.PointLight('#fde68a', 0, 11, 2);
    this.muzzleLight.position.set(0, -10, 0);
    this.scene.add(this.muzzleLight);

    // Pooled dynamic bullet-impact spark point light
    this.impactLight = new THREE.PointLight('#ffcf70', 0, 9, 2);
    this.impactLight.position.set(0, -10, 0);
    this.scene.add(this.impactLight);

    // Shared procedural textures for spark flashes, bullet-hole scorch decals, and dust puffs
    this.flashTex = createSoftGlowTexture('rgba(255,248,214,0.95)', 'rgba(251,146,60,0)');
    this.dustPuffTex = createSoftGlowTexture('rgba(148,163,184,0.55)', 'rgba(71,85,105,0)');
    this.decalTex = this.createImpactDecalTexture();

    this.scene.add(this.arenaGroup);
    this.scene.add(this.lobbyGroup);
    this.scene.add(this.lobbyRemoteGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.fxGroup);

    this.buildArena();
    this.buildAtmosphericMotes();
    this.buildRainSystem();
    this.buildFogWisps();
    this.buildLobbyShowcase();
    this.updateShowcaseWeapon('patrol_pistol');
    this.arenaGroup.visible = false;
    this.lobbyGroup.visible = true;
    this.lobbyRemoteGroup.visible = true;

    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  private buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(140, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#091124') },
        midColor: { value: new THREE.Color('#18243f') },
        horizonColor: { value: new THREE.Color('#3b2c2d') },
        sunDir: { value: new THREE.Vector3(0.55, 0.24, -0.8).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(vWorldPos.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.24, 0.85, h));
          // Soft dusk sun/moon glow on horizon
          float s = max(dot(vWorldPos, sunDir), 0.0);
          col += vec3(0.95, 0.72, 0.42) * pow(s, 14.0) * 0.42;
          col += vec3(1.0, 0.92, 0.72) * pow(s, 220.0) * 1.1;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMat = skyMat;
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Crisp subtle starfield overhead
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.82);
      const r = 128;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#e2e8f0', size: 0.45, transparent: true, opacity: 0.72, sizeAttenuation: true }),
    );
    this.scene.add(this.starsPoints);
  }

  private buildAtmosphericMotes() {
    const count = 95;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = 0.6 + Math.random() * 7.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sprite = createSoftGlowTexture('rgba(253,230,138,0.85)', 'rgba(253,230,138,0)');
    this.dustPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: sprite,
        color: '#fde68a',
        size: 0.34,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.scene.add(this.dustPoints);
  }

  private buildRainSystem() {
    const dropCount = 850;
    const pos = new Float32Array(dropCount * 2 * 3);
    for (let i = 0; i < dropCount; i++) {
      const rx = (Math.random() - 0.5) * 48;
      const ry = Math.random() * 19;
      const rz = (Math.random() - 0.5) * 48;
      const idx = i * 6;
      pos[idx] = rx;
      pos[idx + 1] = ry;
      pos[idx + 2] = rz;
      pos[idx + 3] = rx - 0.08;
      pos[idx + 4] = ry - 0.95;
      pos[idx + 5] = rz - 0.05;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#bfdbfe',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainPositions = pos;
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private buildFogWisps() {
    const count = 56;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 46;
      pos[i * 3 + 1] = 0.8 + Math.random() * 2.8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mistTex = createSoftGlowTexture('rgba(203,213,225,0.42)', 'rgba(148,163,184,0)');
    this.fogWisps = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: mistTex,
        color: '#cbd5e1',
        size: 10.5,
        transparent: true,
        opacity: 0.04,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    );
    this.fogWisps.frustumCulled = false;
    this.scene.add(this.fogWisps);
  }

  private triggerLightningStrike() {
    if (this.lightningBolt) {
      this.lightningBolt.geometry.dispose();
      (this.lightningBolt.material as THREE.Material).dispose();
      this.scene.remove(this.lightningBolt);
      this.lightningBolt = null;
    }

    const angle = Math.random() * Math.PI * 2;
    const dist = 24 + Math.random() * 18;
    const sx = Math.cos(angle) * dist;
    const sz = Math.sin(angle) * dist;

    const pts: THREE.Vector3[] = [];
    const segments = 10;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const y = 40 * (1 - t);
      const jitter = i === 0 || i === segments ? 0 : 2.6;
      pts.push(new THREE.Vector3(sx + (Math.random() - 0.5) * jitter, y, sz + (Math.random() - 0.5) * jitter));
    }
    const boltGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const boltMat = new THREE.LineBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 1 });
    this.lightningBolt = new THREE.Line(boltGeo, boltMat);
    this.scene.add(this.lightningBolt);

    this.lightningLight.position.set(sx * 0.5, 28, sz * 0.5);
    this.lightningFlash = 1.0;
    this.lightningTimer = 0.24;
    this.nextStrikeIn = 4.2 + Math.random() * 4.8;
    this.stormSurgeTimer = 1.9; // Briefly surges beast sprint speed!

    if (this.screen === 'PLAYING') {
      this.screenShake = Math.max(this.screenShake, 0.14);
      soundEngine.playThunder(0.95);
    }
  }

  public getWeatherLabel(): string {
    return `${TIME_DISPLAY[this.timeOfDay]} · ${WEATHER_DISPLAY[this.weather]}`;
  }

  public cycleWeather() {
    if (this.weatherAuto) {
      this.weatherAuto = false;
      this.setWeatherState('clear', false);
    } else if (this.weather === 'clear') {
      this.setWeatherState('fog', false);
    } else if (this.weather === 'fog') {
      this.setWeatherState('rain', false);
    } else if (this.weather === 'rain') {
      this.setWeatherState('storm', false);
    } else {
      this.weatherAuto = true;
      this.weatherElapsed = 0;
      if (this.screen === 'PLAYING') {
        this.waveBanner = 'AUTO WEATHER CYCLE ENABLED';
        this.waveBannerTimer = 1.8;
        this.emitHud();
      }
    }
  }

  private setWeatherState(next: WeatherState, silent = false) {
    this.weather = next;
    this.weatherElapsed = 0;
    this.weatherDuration = next === 'storm' ? 24 : 28 + Math.random() * 6;
    if (next === 'storm') {
      // Thunderstorms roll in at nighttime
      this.dayPhase = 0.84;
      this.timeOfDay = 'night';
      this.nextStrikeIn = 1.2 + Math.random() * 1.4;
    }
    if (!silent && this.screen === 'PLAYING') {
      this.waveBanner = WEATHER_BANNER[next];
      this.waveBannerTimer = 2.6;
      this.emitHud();
    }
  }

  private updateWeatherAndTime(dt: number) {
    // Lock dramatic Moonlit Royal Fortress Night inside the Lobby & Title screens
    if (this.screen === 'LOBBY' || this.screen === 'TITLE') {
      const blend = 1 - Math.exp(-3.0 * dt);
      if (this.skyMat) {
        this.skyMat.uniforms.topColor.value.lerp(_cTop.set('#050b22'), blend);
        this.skyMat.uniforms.midColor.value.lerp(_cMid.set('#102050'), blend);
        this.skyMat.uniforms.horizonColor.value.lerp(_cHor.set('#22326b'), blend);
        this.skyMat.uniforms.sunDir.value.lerp(_sunTarget.set(0, 0.42, -1).normalize(), blend);
      }
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.lerp(_cBg.set('#081230'), blend);
      }
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.lerp(_cFog.set('#13214d'), blend);
        this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, 0.0115, 2.5, dt);
      }
      this.hemiLight.color.lerp(_cHemiSky.set('#6da2ff'), blend);
      this.hemiLight.groundColor.lerp(_cHemiGnd.set('#221d38'), blend);
      this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, 1.05, 2.5, dt);
      this.keyLight.color.lerp(_cKey.set('#b8d4ff'), blend);
      this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, 1.45, 2.5, dt);
      this.keyLight.position.set(0, 26, -24);
      this.rimLight.color.lerp(_cRim.set('#f5b855'), blend);
      this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, 0.65, 2.5, dt);
      this.lightningLight.intensity = 0;
      this.renderer.toneMappingExposure = THREE.MathUtils.damp(this.renderer.toneMappingExposure, 1.24, 2.5, dt);
      if (this.starsPoints) {
        const sMat = this.starsPoints.material as THREE.PointsMaterial;
        sMat.opacity = THREE.MathUtils.damp(sMat.opacity, 0.92, 2.5, dt);
        this.starsPoints.visible = true;
      }
      if (this.rainLines) this.rainLines.visible = false;
      if (this.fogWisps) this.fogWisps.visible = false;
      soundEngine.setRainIntensity(0);
      return;
    }

    // Smooth time-of-day cycle (~76s per full Dawn -> Day -> Dusk -> Night loop)
    const timeRate = this.weather === 'storm' ? 0.004 : 0.0132;
    this.dayPhase = (this.dayPhase + dt * timeRate) % 1;
    if (this.weather === 'storm' && this.dayPhase < 0.72) {
      this.dayPhase = 0.82;
    }
    const prevTime = this.timeOfDay;
    if (this.dayPhase < 0.18) this.timeOfDay = 'dawn';
    else if (this.dayPhase < 0.52) this.timeOfDay = 'day';
    else if (this.dayPhase < 0.72) this.timeOfDay = 'dusk';
    else this.timeOfDay = 'night';

    // Automatic dynamic weather transitions
    if (this.weatherAuto && this.screen === 'PLAYING') {
      this.weatherElapsed += dt;
      if (this.weatherElapsed >= this.weatherDuration) {
        const idx = WEATHER_CYCLE_ORDER.indexOf(this.weather);
        const next = WEATHER_CYCLE_ORDER[(idx + 1) % WEATHER_CYCLE_ORDER.length];
        this.setWeatherState(next, this.screen !== 'PLAYING');
      }
    }

    if (this.stormSurgeTimer > 0) this.stormSurgeTimer = Math.max(0, this.stormSurgeTimer - dt);

    // Resolve & smoothly damp atmosphere visuals
    const atmo = resolveAtmosphere(this.currentMap, this.timeOfDay, this.weather);
    const blend = 1 - Math.exp(-1.4 * dt);

    this.currentRainIntensity = THREE.MathUtils.damp(this.currentRainIntensity, atmo.rainIntensity, 1.8, dt);
    this.currentLanternBoost = THREE.MathUtils.damp(this.currentLanternBoost, atmo.lanternBoost, 1.8, dt);

    // Lightning countdown & flash decay during thunderstorms
    if (this.weather === 'storm') {
      this.nextStrikeIn -= dt;
      if (this.nextStrikeIn <= 0) this.triggerLightningStrike();
    } else if (this.lightningBolt) {
      this.lightningBolt.geometry.dispose();
      (this.lightningBolt.material as THREE.Material).dispose();
      this.scene.remove(this.lightningBolt);
      this.lightningBolt = null;
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      this.lightningLight.intensity = this.lightningFlash * 95;
    } else {
      this.lightningLight.intensity = 0;
    }
    if (this.lightningTimer > 0 && this.lightningBolt) {
      this.lightningTimer -= dt;
      (this.lightningBolt.material as THREE.LineBasicMaterial).opacity = Math.max(0, this.lightningTimer / 0.24);
      if (this.lightningTimer <= 0) {
        this.lightningBolt.geometry.dispose();
        (this.lightningBolt.material as THREE.Material).dispose();
        this.scene.remove(this.lightningBolt);
        this.lightningBolt = null;
      }
    }

    const flashMix = this.lightningFlash * 0.65;

    if (this.skyMat) {
      _cTop.set(atmo.topColor).lerp(_flashWhite, flashMix * 0.55);
      _cMid.set(atmo.midColor).lerp(_flashWhite, flashMix * 0.72);
      _cHor.set(atmo.horizonColor).lerp(_flashWhite, flashMix * 0.85);
      this.skyMat.uniforms.topColor.value.lerp(_cTop, blend);
      this.skyMat.uniforms.midColor.value.lerp(_cMid, blend);
      this.skyMat.uniforms.horizonColor.value.lerp(_cHor, blend);
      _sunTarget.set(atmo.sunDir[0], atmo.sunDir[1], atmo.sunDir[2]).normalize();
      this.skyMat.uniforms.sunDir.value.lerp(_sunTarget, blend);
    }

    _cBg.set(atmo.bgColor).lerp(_flashWhite, flashMix * 0.48);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_cBg, blend);
    }

    if (this.scene.fog instanceof THREE.FogExp2) {
      _cFog.set(atmo.fogColor).lerp(_flashWhite, flashMix * 0.5);
      this.scene.fog.color.lerp(_cFog, blend);
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, atmo.fogDensity, 1.6, dt);
    }

    _cHemiSky.set(atmo.hemiSky).lerp(_flashWhite, flashMix * 0.6);
    _cHemiGnd.set(atmo.hemiGround);
    this.hemiLight.color.lerp(_cHemiSky, blend);
    this.hemiLight.groundColor.lerp(_cHemiGnd, blend);
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      atmo.hemiIntensity + this.lightningFlash * 1.4,
      flashMix > 0.05 ? 18 : 1.8,
      dt,
    );

    _cKey.set(atmo.keyColor);
    this.keyLight.color.lerp(_cKey, blend);
    this.keyLight.intensity = THREE.MathUtils.damp(
      this.keyLight.intensity,
      atmo.keyIntensity + this.lightningFlash * 1.8,
      flashMix > 0.05 ? 18 : 1.8,
      dt,
    );
    this.keyLight.position.set(atmo.sunDir[0] * 34, Math.max(14, atmo.sunDir[1] * 38), atmo.sunDir[2] * 34);

    _cRim.set(atmo.rimColor);
    this.rimLight.color.lerp(_cRim, blend);
    this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, atmo.rimIntensity, 1.8, dt);

    this.renderer.toneMappingExposure = THREE.MathUtils.damp(this.renderer.toneMappingExposure, atmo.exposure, 1.8, dt);

    if (this.starsPoints) {
      const sMat = this.starsPoints.material as THREE.PointsMaterial;
      sMat.opacity = THREE.MathUtils.damp(sMat.opacity, atmo.starOpacity, 1.8, dt);
      this.starsPoints.visible = sMat.opacity > 0.02;
    }

    // Update low-lying fog mist wisps
    if (this.fogWisps) {
      const fMat = this.fogWisps.material as THREE.PointsMaterial;
      fMat.opacity = THREE.MathUtils.damp(fMat.opacity, atmo.fogWispOpacity, 1.4, dt);
      fMat.color.lerp(_cFog.set(atmo.fogColor), blend);
      this.fogWisps.visible = fMat.opacity > 0.03;
      if (this.fogWisps.visible) {
        this.fogWisps.rotation.y += dt * (this.weather === 'storm' ? 0.09 : 0.025);
      }
    }

    // Animate City streetlamp lights with time-of-day/weather boost
    if (this.currentMap === 'city' && this.cityLampLights.length > 0) {
      const base = 20 * this.currentLanternBoost;
      for (let i = 0; i < this.cityLampLights.length; i++) {
        this.cityLampLights[i].intensity = base;
      }
    }

    // Update 3D angled rain streaks around active player/camera
    if (this.rainLines && this.rainPositions) {
      const rMat = this.rainLines.material as THREE.LineBasicMaterial;
      const targetRainOp = this.currentRainIntensity * 0.44;
      rMat.opacity = THREE.MathUtils.damp(rMat.opacity, targetRainOp, 2.2, dt);
      this.rainLines.visible = rMat.opacity > 0.02;
      if (this.rainLines.visible) {
        rMat.color.set(this.currentMap === 'forest' ? '#bbf7d0' : '#bfdbfe');
        const windX = this.weather === 'storm' ? -6.8 : -2.4;
        const windZ = this.weather === 'storm' ? -2.2 : -0.8;
        const fallSpd = this.weather === 'storm' ? 34 : 25;
        const anchorX = this.actors[0]?.x ?? 0;
        const anchorZ = this.actors[0]?.z ?? 0;
        const pos = this.rainPositions;
        const streakLen = this.weather === 'storm' ? 1.25 : 0.85;
        for (let i = 0; i < pos.length; i += 6) {
          pos[i] += windX * dt;
          pos[i + 1] -= fallSpd * dt;
          pos[i + 2] += windZ * dt;
          if (pos[i + 1] < 0) {
            pos[i] = anchorX + (Math.random() - 0.5) * 48;
            pos[i + 1] = 17 + Math.random() * 5;
            pos[i + 2] = anchorZ + (Math.random() - 0.5) * 48;
          }
          pos[i + 3] = pos[i] + windX * 0.036 * streakLen;
          pos[i + 4] = pos[i + 1] - streakLen;
          pos[i + 5] = pos[i + 2] + windZ * 0.036 * streakLen;
        }
        (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // Update procedural rain ambience audio smoothly only during active gameplay
    soundEngine.setRainIntensity(this.screen === 'PLAYING' ? this.currentRainIntensity : 0);

    // Refresh HUD badge cleanly on time-of-day transitions while playing
    if (prevTime !== this.timeOfDay && this.screen === 'PLAYING') {
      this.emitHud();
    }
  }

  private createImpactDecalTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const cx = 64;
    const cy = 64;

    // Outer chipped concrete scorch halo
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
    grad.addColorStop(0, 'rgba(5,7,12,0.96)');
    grad.addColorStop(0.22, 'rgba(18,22,30,0.9)');
    grad.addColorStop(0.45, 'rgba(71,85,105,0.52)');
    grad.addColorStop(0.75, 'rgba(30,41,59,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    // Subtle hairline fracture lines radiating from bullet pit
    ctx.strokeStyle = 'rgba(15,23,42,0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.28;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
      ctx.lineTo(cx + Math.cos(a + 0.12) * 28, cy + Math.sin(a + 0.12) * 28);
      ctx.lineTo(cx + Math.cos(a - 0.08) * 44, cy + Math.sin(a - 0.08) * 44);
      ctx.stroke();
    }

    // Crisp rim glint of chipped stone around pit
    ctx.strokeStyle = 'rgba(203,213,225,0.38)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public previewMapForMode(mode: GameMode) {
    const targetMap: 'city' | 'forest' = mode === 'SOLO_SURVIVAL' ? 'forest' : 'city';
    if (this.currentMap !== targetMap) {
      this.buildArena(targetMap);
    }
  }

  private buildArena(mapId: 'city' | 'forest' = 'city') {
    this.currentMap = mapId;
    this.campfireLights = [];
    this.cityLampLights = [];
    disposeObject3D(this.arenaGroup);
    this.arenaGroup.clear();
    this.obstacles = [];

    if (mapId === 'forest') {
      this.buildForestArena();
    } else {
      this.buildCityArena();
    }
  }

  private buildForestArena() {
    // Rich emerald-twilight pine forest atmosphere
    this.scene.background = new THREE.Color('#091612');
    this.scene.fog = new THREE.FogExp2('#0e1f18', 0.0175);
    if (this.skyMat) {
      this.skyMat.uniforms.topColor.value.set('#071412');
      this.skyMat.uniforms.midColor.value.set('#142f26');
      this.skyMat.uniforms.horizonColor.value.set('#2c3d2d');
    }
    if (this.dustPoints) {
      (this.dustPoints.material as THREE.PointsMaterial).color.set('#d9f99d');
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const forestPbr = createForestFloorPbr(maxAniso);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 130),
      new THREE.MeshStandardMaterial({
        map: forestPbr.map,
        roughnessMap: forestPbr.roughnessMap,
        bumpMap: forestPbr.bumpMap,
        bumpScale: 0.14,
        roughness: 1.0,
        metalness: 0.04,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.arenaGroup.add(ground);

    // Packed dirt trails crossing the clearing
    const trailMat = new THREE.MeshStandardMaterial({
      color: '#4a3b29',
      roughness: 0.94,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const trailNS = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 42), trailMat);
    trailNS.rotation.x = -Math.PI / 2;
    trailNS.position.y = 0.022;
    trailNS.receiveShadow = true;
    this.arenaGroup.add(trailNS);
    const trailEW = new THREE.Mesh(new THREE.PlaneGeometry(42, 4.2), trailMat);
    trailEW.rotation.x = -Math.PI / 2;
    trailEW.position.y = 0.023;
    trailEW.receiveShadow = true;
    this.arenaGroup.add(trailEW);

    // Central mossy stone clearing ring
    const clearing = new THREE.Mesh(
      new THREE.CylinderGeometry(6.6, 7.2, 0.06, 18),
      new THREE.MeshStandardMaterial({ color: '#3b3328', roughness: 0.92, metalness: 0.05 }),
    );
    clearing.position.y = 0.02;
    clearing.receiveShadow = true;
    this.arenaGroup.add(clearing);

    const ringStoneMat = new THREE.MeshStandardMaterial({ color: '#4c5750', roughness: 0.85, metalness: 0.08 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.12, 0), ringStoneMat);
      st.scale.set(1.2, 0.55, 1.0);
      st.position.set(Math.cos(a) * 6.45, 0.16, Math.sin(a) * 6.45);
      st.rotation.y = a;
      st.receiveShadow = true;
      this.arenaGroup.add(st);
    }

    // Forest log barricades & granite boulders (match physics ObstacleBox array exactly!)
    const logMat = new THREE.MeshStandardMaterial({ color: '#4d3321', roughness: 0.92, metalness: 0.04 });
    const mossMat = new THREE.MeshStandardMaterial({ color: '#2f5e36', roughness: 0.9 });
    const rockMat = new THREE.MeshStandardMaterial({ color: '#47555e', roughness: 0.82, metalness: 0.12 });

    const coverDefs: Array<ObstacleBox & { kind: 'log' | 'rock' }> = [
      { x: -10.5, z: -8.5, hw: 2.3, hd: 0.9, kind: 'log' },
      { x: 10.5, z: -8.5, hw: 2.3, hd: 0.9, kind: 'log' },
      { x: -10.5, z: 8.5, hw: 2.3, hd: 0.9, kind: 'log' },
      { x: 10.5, z: 8.5, hw: 2.3, hd: 0.9, kind: 'log' },
      { x: 0, z: -13.2, hw: 2.0, hd: 1.4, kind: 'rock' },
      { x: 0, z: 13.2, hw: 2.0, hd: 1.4, kind: 'rock' },
      { x: -13.6, z: 0, hw: 1.4, hd: 2.1, kind: 'rock' },
      { x: 13.6, z: 0, hw: 1.4, hd: 2.1, kind: 'rock' },
    ];
    for (const c of coverDefs) {
      this.obstacles.push({
        x: c.x,
        z: c.z,
        hw: c.hw,
        hd: c.hd,
        topY: c.kind === 'log' ? 1.38 : 1.56,
      });
      if (c.kind === 'log') {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.72, c.hw * 2, 10),
          logMat,
        );
        log.rotation.z = Math.PI / 2;
        log.position.set(c.x, 0.65, c.z);
        log.castShadow = true;
        log.receiveShadow = true;
        this.arenaGroup.add(log);
        const mossCap = new THREE.Mesh(new THREE.BoxGeometry(c.hw * 1.6, 0.14, 0.7), mossMat);
        mossCap.position.set(c.x, 1.32, c.z);
        this.arenaGroup.add(mossCap);
      } else {
        const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), rockMat);
        boulder.scale.set(c.hw / 1.4, 0.85, c.hd / 1.4);
        boulder.position.set(c.x, 0.72, c.z);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        this.arenaGroup.add(boulder);
        const mossPatch = new THREE.Mesh(new THREE.BoxGeometry(c.hw * 1.15, 0.18, c.hd * 0.9), mossMat);
        mossPatch.position.set(c.x, 1.5, c.z);
        this.arenaGroup.add(mossPatch);
      }
    }

    // Perimeter low split-rail wooden fence defining playable clearing boundary
    const railMat = new THREE.MeshStandardMaterial({ color: '#513722', roughness: 0.88 });
    const curbLen = ARENA_HALF * 2 + 1.0;
    const sides = [
      { x: 0, z: -ARENA_HALF - 0.5, w: curbLen, d: 0.5 },
      { x: 0, z: ARENA_HALF + 0.5, w: curbLen, d: 0.5 },
      { x: -ARENA_HALF - 0.5, z: 0, w: 0.5, d: curbLen },
      { x: ARENA_HALF + 0.5, z: 0, w: 0.5, d: curbLen },
    ];
    for (const s of sides) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.85, s.d), railMat);
      m.position.set(s.x, 0.425, s.z);
      m.receiveShadow = true;
      this.arenaGroup.add(m);
    }

    // Warm forest camp lantern posts in the 4 corners for tactical readability
    const postMat = new THREE.MeshStandardMaterial({ color: '#3f2818', roughness: 0.9 });
    const flameMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#f59e0b', emissiveIntensity: 2.5 });
    const poolTex = createSoftGlowTexture('rgba(251,191,36,0.52)', 'rgba(217,119,6,0)');
    const campPos: Array<[number, number]> = [
      [-16.8, -16.8],
      [16.8, -16.8],
      [-16.8, 16.8],
      [16.8, 16.8],
      [-5.6, -5.6],
      [5.6, 5.6],
    ];
    for (const [lx, lz] of campPos) {
      const isInner = Math.abs(lx) < 8;
      const h = isInner ? 1.55 : 4.2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 8), postMat);
      pole.position.set(lx, h / 2, lz);
      pole.castShadow = true;
      this.arenaGroup.add(pole);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(isInner ? 0.24 : 0.3, 0), flameMat);
      lantern.position.set(lx, h + 0.2, lz);
      this.arenaGroup.add(lantern);

      const pt = new THREE.PointLight('#ffbd59', isInner ? 14 : 24, isInner ? 12 : 20, 1.7);
      pt.position.set(lx, h + 0.3, lz);
      this.arenaGroup.add(pt);
      this.campfireLights.push(pt);

      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(isInner ? 6.5 : 10.5, isInner ? 6.5 : 10.5),
        new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(lx, 0.04, lz);
      this.arenaGroup.add(halo);
    }

    // Dense layered pine & spruce forest encircling the entire horizon!
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.94 });
    const leafShades = [
      new THREE.MeshStandardMaterial({ color: '#143322', roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: '#1c442c', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#275232', roughness: 0.86 }),
    ];

    for (let ring = 0; ring < 3; ring++) {
      const count = 18 + ring * 8;
      const baseR = 23.8 + ring * 7.8;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + ring * 0.27;
        const r = baseR + ((i * 19 + ring * 7) % 5) * 0.8;
        const tx = Math.cos(angle) * r;
        const tz = Math.sin(angle) * r;
        const scale = 0.88 + ((i * 13 + ring * 5) % 7) * 0.14;
        const shade = leafShades[(i + ring) % leafShades.length];

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28 * scale, 0.42 * scale, 3.2 * scale, 7),
          trunkMat,
        );
        trunk.position.set(tx, 1.6 * scale, tz);
        this.arenaGroup.add(trunk);

        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.35 * scale, 4.4 * scale, 7), shade);
        c1.position.set(tx, 4.4 * scale, tz);
        this.arenaGroup.add(c1);

        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.85 * scale, 3.8 * scale, 7), shade);
        c2.position.set(tx, 6.6 * scale, tz);
        this.arenaGroup.add(c2);

        const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.25 * scale, 3.0 * scale, 7), shade);
        c3.position.set(tx, 8.6 * scale, tz);
        this.arenaGroup.add(c3);
      }
    }

    // Low-poly fern undergrowth adds a second vegetation layer without
    // multiplying draw calls: all fronds are batched into one InstancedMesh.
    const fernGeo = new THREE.ConeGeometry(0.2, 1.05, 5);
    const fernMat = new THREE.MeshStandardMaterial({
      color: '#315c3c',
      roughness: 0.88,
      metalness: 0.01,
    });
    const fernCount = 48 * 3;
    const ferns = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
    ferns.castShadow = false;
    ferns.receiveShadow = true;
    const fernDummy = new THREE.Object3D();
    let fernIndex = 0;
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2 + 0.11;
      const radius = 18.8 + ((i * 17) % 9) * 0.42;
      const fx = Math.cos(angle) * radius;
      const fz = Math.sin(angle) * radius;
      for (let blade = 0; blade < 3; blade++) {
        const yaw = angle + blade * ((Math.PI * 2) / 3);
        fernDummy.position.set(
          fx + Math.cos(yaw) * 0.16,
          0.48 + (blade % 2) * 0.06,
          fz + Math.sin(yaw) * 0.16,
        );
        fernDummy.rotation.set(0, -yaw, (blade - 1) * 0.48);
        fernDummy.scale.set(0.78 + blade * 0.1, 0.72 + ((i + blade) % 4) * 0.12, 0.78);
        fernDummy.updateMatrix();
        ferns.setMatrixAt(fernIndex++, fernDummy.matrix);
      }
    }
    ferns.instanceMatrix.needsUpdate = true;
    this.arenaGroup.add(ferns);

    // Small moss-dark stones break up the repeated forest floor texture.
    const pebbleGeo = new THREE.DodecahedronGeometry(0.22, 0);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: '#3d4a3b', roughness: 0.96 });
    const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, 54);
    const pebbleDummy = new THREE.Object3D();
    for (let i = 0; i < 54; i++) {
      const angle = i * 2.399963;
      const radius = 8.2 + ((i * 13) % 15) * 0.72;
      pebbleDummy.position.set(
        Math.cos(angle) * radius,
        0.09,
        Math.sin(angle) * radius,
      );
      pebbleDummy.rotation.set((i % 5) * 0.12, angle, (i % 7) * 0.08);
      const scale = 0.55 + ((i * 7) % 6) * 0.11;
      pebbleDummy.scale.set(scale * 1.35, scale * 0.55, scale);
      pebbleDummy.updateMatrix();
      pebbles.setMatrixAt(i, pebbleDummy.matrix);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    this.arenaGroup.add(pebbles);

    // Bioluminescent shelf mushrooms bring small-scale life to the forest edge.
    // Two instanced batches keep the added detail inexpensive on mobile GPUs.
    const mushroomStemGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.24, 6);
    const mushroomCapGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const mushroomStemMat = new THREE.MeshStandardMaterial({ color: '#b6a58a', roughness: 0.92 });
    const mushroomCapMat = new THREE.MeshStandardMaterial({
      color: '#4e9a70',
      emissive: '#174b36',
      emissiveIntensity: 0.48,
      roughness: 0.72,
    });
    const mushroomStems = new THREE.InstancedMesh(mushroomStemGeo, mushroomStemMat, 28);
    const mushroomCaps = new THREE.InstancedMesh(mushroomCapGeo, mushroomCapMat, 28);
    const mushroomDummy = new THREE.Object3D();
    for (let i = 0; i < 28; i++) {
      const angle = i * 2.399963 + 0.32;
      const radius = 11.2 + ((i * 11) % 8) * 0.92;
      const mx = Math.cos(angle) * radius;
      const mz = Math.sin(angle) * radius;
      const size = 0.72 + ((i * 7) % 5) * 0.09;
      mushroomDummy.position.set(mx, 0.13 * size, mz);
      mushroomDummy.rotation.set(0, angle, 0);
      mushroomDummy.scale.setScalar(size);
      mushroomDummy.updateMatrix();
      mushroomStems.setMatrixAt(i, mushroomDummy.matrix);
      mushroomDummy.position.y = 0.31 * size;
      mushroomDummy.scale.set(size * 1.05, size * 0.62, size * 1.05);
      mushroomDummy.updateMatrix();
      mushroomCaps.setMatrixAt(i, mushroomDummy.matrix);
    }
    mushroomStems.instanceMatrix.needsUpdate = true;
    mushroomCaps.instanceMatrix.needsUpdate = true;
    mushroomStems.castShadow = false;
    mushroomCaps.castShadow = false;
    this.arenaGroup.add(mushroomStems, mushroomCaps);

    // Sparse firefly motes sit above the undergrowth; a single Points draw call
    // gives the forest a subtle sense of depth without adding per-frame lights.
    const fireflyCount = 42;
    const fireflyPositions = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount; i++) {
      const angle = i * 2.399963;
      const radius = 9.5 + ((i * 13) % 11) * 0.78;
      fireflyPositions[i * 3] = Math.cos(angle) * radius;
      fireflyPositions[i * 3 + 1] = 0.7 + ((i * 17) % 13) * 0.19;
      fireflyPositions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
    const fireflies = new THREE.Points(
      fireflyGeo,
      new THREE.PointsMaterial({
        color: '#a7f3d0',
        size: 0.16,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.arenaGroup.add(fireflies);

    // Outer mossy rock ridges for natural valley depth
    const ridgeMat = new THREE.MeshStandardMaterial({ color: '#27312e', roughness: 0.92 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.15;
      const dist = 42 + (i % 2) * 5;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5 + (i % 3) * 2.5, 0), ridgeMat);
      rock.scale.set(1.5, 0.95, 1.1);
      rock.position.set(Math.cos(a) * dist, 2.2, Math.sin(a) * dist);
      rock.rotation.y = a;
      this.arenaGroup.add(rock);
    }
  }

  private buildCityArena() {
    this.scene.background = new THREE.Color('#0c1424');
    this.scene.fog = new THREE.FogExp2('#10192b', 0.0155);
    if (this.skyMat) {
      this.skyMat.uniforms.topColor.value.set('#091124');
      this.skyMat.uniforms.midColor.value.set('#18243f');
      this.skyMat.uniforms.horizonColor.value.set('#3b2c2d');
    }
    if (this.dustPoints) {
      (this.dustPoints.material as THREE.PointsMaterial).color.set('#fde68a');
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const floorPbr = createArenaFloorPbr(maxAniso, CURRENT_SEASON.eventTheme);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshStandardMaterial({
        map: floorPbr.map,
        roughnessMap: floorPbr.roughnessMap,
        bumpMap: floorPbr.bumpMap,
        bumpScale: 0.08,
        roughness: 1.0,
        metalness: 0.14,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.arenaGroup.add(ground);

    // Architectural crosswalks leading into the central plaza
    const cwPositions: Array<[number, number, number]> = [
      [0, -10.5, 0],
      [0, 10.5, 0],
      [-10.5, 0, Math.PI / 2],
      [10.5, 0, Math.PI / 2],
    ];
    for (const [cx, cz, rot] of cwPositions) {
      const cw = createCrosswalkDecal(6.2, 2.2);
      cw.position.set(cx, 0.036, cz);
      cw.rotation.z = rot;
      this.arenaGroup.add(cw);
    }

    // Central RIFTWILD octagonal stone monument inlay
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.3, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: '#273145', roughness: 0.45, metalness: 0.35 }),
    );
    plaza.position.y = 0.025;
    plaza.receiveShadow = true;
    this.arenaGroup.add(plaza);

    const goldRing = new THREE.Mesh(
      new THREE.RingGeometry(6.25, 6.58, 8),
      new THREE.MeshStandardMaterial({
        color: '#f5d076',
        emissive: '#b45309',
        emissiveIntensity: 0.8,
        metalness: 0.9,
        roughness: 0.2,
        side: THREE.DoubleSide,
      }),
    );
    goldRing.rotation.x = -Math.PI / 2;
    goldRing.position.y = 0.072;
    this.arenaGroup.add(goldRing);

    const innerStar = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.74, 8),
      new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    );
    innerStar.rotation.x = -Math.PI / 2;
    innerStar.position.y = 0.073;
    this.arenaGroup.add(innerStar);

    // Beveled concrete cover walls with metallic caps & subtle warm edge strips
    const coverDefs: ObstacleBox[] = [
      { x: -10, z: -8, hw: 2.2, hd: 1.0 },
      { x: 10, z: -8, hw: 2.2, hd: 1.0 },
      { x: -10, z: 8, hw: 2.2, hd: 1.0 },
      { x: 10, z: 8, hw: 2.2, hd: 1.0 },
      { x: 0, z: -13, hw: 2.8, hd: 0.9 },
      { x: 0, z: 13, hw: 2.8, hd: 0.9 },
      { x: -14, z: 0, hw: 0.9, hd: 2.6 },
      { x: 14, z: 0, hw: 0.9, hd: 2.6 },
    ];
    const wallMat = new THREE.MeshStandardMaterial({ color: '#2b364a', roughness: 0.68, metalness: 0.26 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.32, metalness: 0.72 });
    const goldStripMat = new THREE.MeshBasicMaterial({ color: '#f5d076', transparent: true, opacity: 0.55 });
    for (const c of coverDefs) {
      this.obstacles.push({ x: c.x, z: c.z, hw: c.hw, hd: c.hd, topY: 1.48 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(c.hw * 2, 1.35, c.hd * 2), wallMat);
      box.position.set(c.x, 0.675, c.z);
      box.castShadow = true;
      box.receiveShadow = true;
      this.arenaGroup.add(box);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(c.hw * 2 + 0.2, 0.16, c.hd * 2 + 0.2), trimMat);
      cap.position.set(c.x, 1.4, c.z);
      cap.castShadow = true;
      this.arenaGroup.add(cap);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(c.hw * 1.9, 0.05, c.hd * 2 + 0.04), goldStripMat);
      strip.position.set(c.x, 1.15, c.z);
      this.arenaGroup.add(strip);
    }

    // Perimeter low curb fences + corner bollards
    const fenceMat = new THREE.MeshStandardMaterial({ color: '#1b2435', roughness: 0.52, metalness: 0.55 });
    const curbLen = ARENA_HALF * 2 + 1.2;
    const sides = [
      { x: 0, z: -ARENA_HALF - 0.5, w: curbLen, d: 1.0 },
      { x: 0, z: ARENA_HALF + 0.5, w: curbLen, d: 1.0 },
      { x: -ARENA_HALF - 0.5, z: 0, w: 1.0, d: curbLen },
      { x: ARENA_HALF + 0.5, z: 0, w: 1.0, d: curbLen },
    ];
    for (const s of sides) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, 1.1, s.d), fenceMat);
      m.position.set(s.x, 0.55, s.z);
      m.receiveShadow = true;
      this.arenaGroup.add(m);
    }

    // Stylized Dusk City Skyline Towers (emissive glowing windows + rooftop silhouettes)
    const facadePbr = createBuildingFacadePbr(maxAniso);
    const bMat = new THREE.MeshStandardMaterial({
      map: facadePbr.map,
      emissive: '#ffffff',
      emissiveMap: facadePbr.emissiveMap,
      emissiveIntensity: 1.15,
      roughnessMap: facadePbr.roughnessMap,
      roughness: 0.9,
      metalness: 0.22,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#131b29', roughness: 0.8, metalness: 0.3 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#f43f5e', emissiveIntensity: 2.0 });
    const buildingCoords = [
      [-29, -29, 9, 20, 9],
      [-14, -31, 10, 27, 8],
      [2, -32, 12, 22, 9],
      [18, -31, 10, 30, 8],
      [31, -27, 9, 18, 9],
      [-32, -12, 8, 25, 11],
      [-33, 6, 8, 19, 12],
      [-30, 25, 10, 21, 10],
      [32, -10, 8, 24, 11],
      [32, 9, 8, 17, 11],
      [29, 26, 10, 24, 9],
      [-11, 32, 12, 16, 8],
      [11, 32, 11, 18, 8],
    ];
    for (const [bx, bz, bw, bh, bd] of buildingCoords) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
      b.position.set(bx, bh / 2, bz);
      this.arenaGroup.add(b);
      const r = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.55, bd + 0.4), roofMat);
      r.position.set(bx, bh + 0.275, bz);
      this.arenaGroup.add(r);
      if (bh >= 22) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.5, 6), roofMat);
        spire.position.set(bx, bh + 2.8, bz);
        this.arenaGroup.add(spire);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), beaconMat);
        beacon.position.set(bx, bh + 5.1, bz);
        this.arenaGroup.add(beacon);
      }
    }

    // Corner street lamps with real warm light pools + glowing ground halos
    const lampMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.82, roughness: 0.25 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fde68a', emissiveIntensity: 2.2 });
    const poolTex = createSoftGlowTexture('rgba(253,224,132,0.5)', 'rgba(253,186,116,0)');
    const lampPos = [
      [-17.2, -17.2],
      [17.2, -17.2],
      [-17.2, 17.2],
      [17.2, 17.2],
    ];
    for (const [lx, lz] of lampPos) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 5.6, 10), lampMat);
      pole.position.set(lx, 2.8, lz);
      pole.castShadow = true;
      this.arenaGroup.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.14), lampMat);
      arm.position.set(lx + (lx < 0 ? 0.5 : -0.5), 5.45, lz);
      this.arenaGroup.add(arm);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), bulbMat);
      bulb.position.set(lx + (lx < 0 ? 0.85 : -0.85), 5.3, lz);
      this.arenaGroup.add(bulb);

      const pt = new THREE.PointLight('#ffdca0', 22, 18, 1.7);
      pt.position.set(lx + (lx < 0 ? 0.85 : -0.85), 5.0, lz);
      this.arenaGroup.add(pt);
      this.cityLampLights.push(pt);

      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 11),
        new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(lx + (lx < 0 ? 0.85 : -0.85), 0.045, lz);
      this.arenaGroup.add(halo);
    }

    // Perimeter low-poly stylized dusk pines/trees outside fence for living depth
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#3b2f2f', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#1b3a36', roughness: 0.82 });
    const treeCoords = [
      [-24, -18], [-24, 18], [24, -18], [24, 18],
      [-18, -24], [18, -24], [-18, 24], [18, 24],
    ];
    for (const [tx, tz] of treeCoords) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 2.2, 7), trunkMat);
      trunk.position.set(tx, 1.1, tz);
      this.arenaGroup.add(trunk);
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.4, 7), leafMat);
      cone1.position.set(tx, 3.4, tz);
      this.arenaGroup.add(cone1);
      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.8, 7), leafMat);
      cone2.position.set(tx, 5.1, tz);
      this.arenaGroup.add(cone2);
    }

    // Fine asphalt fragments and reflective road studs add scale to the plaza
    // while remaining outside the central combat ring and its main sightlines.
    const asphaltGeo = new THREE.DodecahedronGeometry(0.13, 0);
    const asphaltMat = new THREE.MeshStandardMaterial({ color: '#596171', roughness: 0.96 });
    const asphaltBits = new THREE.InstancedMesh(asphaltGeo, asphaltMat, 64);
    const roadStudGeo = new THREE.BoxGeometry(0.22, 0.035, 0.1);
    const roadStudMat = new THREE.MeshStandardMaterial({
      color: '#d9c48b',
      emissive: '#8a6b2e',
      emissiveIntensity: 0.24,
      metalness: 0.38,
      roughness: 0.42,
    });
    const roadStuds = new THREE.InstancedMesh(roadStudGeo, roadStudMat, 24);
    const detailDummy = new THREE.Object3D();
    for (let i = 0; i < 64; i++) {
      const angle = i * 2.399963 + 0.18;
      const radius = 8.4 + ((i * 19) % 12) * 0.82;
      detailDummy.position.set(
        Math.cos(angle) * radius,
        0.09 + (i % 3) * 0.012,
        Math.sin(angle) * radius,
      );
      detailDummy.rotation.set((i % 5) * 0.14, angle, (i % 7) * 0.11);
      const scale = 0.55 + ((i * 7) % 6) * 0.12;
      detailDummy.scale.set(scale * 1.5, scale * 0.45, scale);
      detailDummy.updateMatrix();
      asphaltBits.setMatrixAt(i, detailDummy.matrix);
    }
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const radius = 9.1;
      detailDummy.position.set(Math.cos(angle) * radius, 0.075, Math.sin(angle) * radius);
      detailDummy.rotation.set(0, -angle, 0);
      detailDummy.scale.setScalar(0.82 + (i % 3) * 0.08);
      detailDummy.updateMatrix();
      roadStuds.setMatrixAt(i, detailDummy.matrix);
    }
    asphaltBits.instanceMatrix.needsUpdate = true;
    roadStuds.instanceMatrix.needsUpdate = true;
    asphaltBits.castShadow = false;
    roadStuds.castShadow = false;
    this.arenaGroup.add(asphaltBits, roadStuds);
  }

  private createCanvasBannerTexture(
    title: string,
    subtitle: string,
    accentHex: string,
    locked = false,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 148;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = locked ? 'rgba(20, 18, 16, 0.94)' : 'rgba(8, 13, 24, 0.94)';
    ctx.fillRect(10, 10, 492, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(13, 13, 486, 122);

    ctx.fillStyle = accentHex;
    ctx.fillRect(13, 118, 486, 17);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px "Chakra Petch", sans-serif';
    ctx.fillText(title, 256, 54);

    ctx.fillStyle = locked ? '#fbbf24' : accentHex;
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, 256, 94);

    ctx.fillStyle = '#070b12';
    ctx.font = 'bold 14px "Inter", sans-serif';
    ctx.fillText(locked ? 'SEALED ARENA · COMING SOON' : 'WALK IN TO DEPLOY', 256, 127);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createNameTagSprite(name: string, level: number, exclusiveSerial: number): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 72;
    const ctx = canvas.getContext('2d')!;
    const hasEx = exclusiveSerial > 0;

    ctx.fillStyle = hasEx ? 'rgba(28, 20, 6, 0.9)' : 'rgba(9, 14, 24, 0.88)';
    ctx.beginPath();
    ctx.roundRect(14, 10, 292, 52, 10);
    ctx.fill();
    ctx.strokeStyle = hasEx ? '#f5b82e' : 'rgba(100, 116, 139, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hasEx ? '#fde68a' : '#f8fafc';
    ctx.font = 'bold 22px "Inter", sans-serif';
    const shortName = name.length > 16 ? `${name.slice(0, 15)}…` : name;
    ctx.fillText(shortName, 160, 28);

    ctx.fillStyle = hasEx ? '#f5b82e' : '#38bdf8';
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    const sub = hasEx ? `LV.${level} · #${String(exclusiveSerial).padStart(4, '0')} · TRADE` : `LV.${level} · CLICK TO TRADE`;
    ctx.fillText(sub, 160, 48);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.2, 0.5, 1);
    sprite.renderOrder = 20;
    return sprite;
  }

  private createSpeechBubbleSprite(text: string): THREE.Sprite {
    const clean = text.trim().slice(0, 88);
    const canvas = document.createElement('canvas');
    canvas.width = 440;
    canvas.height = 110;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
    ctx.beginPath();
    ctx.roundRect(16, 8, 408, 76, 18);
    ctx.fill();
    // speech tail
    ctx.beginPath();
    ctx.moveTo(206, 84);
    ctx.lineTo(234, 84);
    ctx.lineTo(220, 104);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(16, 8, 408, 76, 18);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 21px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const words = clean.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (test.length > 30 && current) {
        lines.push(current);
        current = w;
        if (lines.length >= 2) break;
      } else {
        current = test;
      }
    }
    if (lines.length < 2 && current) lines.push(current);

    if (lines.length === 1) {
      ctx.fillText(lines[0], 220, 46);
    } else {
      ctx.fillText(lines[0], 220, 34);
      ctx.fillText(lines[1].length > 30 ? `${lines[1].slice(0, 29)}…` : lines[1], 220, 60);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.9, 0.72, 1);
    sprite.renderOrder = 25;
    return sprite;
  }

  private createLobbyFloorTexture(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
    const size = 512;
    const cMap = document.createElement('canvas');
    cMap.width = size;
    cMap.height = size;
    const ctx = cMap.getContext('2d')!;
    ctx.fillStyle = '#1b223a';
    ctx.fillRect(0, 0, size, size);

    const step = 128;
    for (let gx = 0; gx < size; gx += step) {
      for (let gy = 0; gy < size; gy += step) {
        const tone = ((gx * 3 + gy * 7) % 4) * 5;
        ctx.fillStyle = `rgb(${28 + tone}, ${36 + tone}, ${60 + tone})`;
        ctx.fillRect(gx + 3, gy + 3, step - 6, step - 6);
        ctx.strokeStyle = 'rgba(180, 200, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx + 4, gy + 4, step - 8, step - 8);
      }
    }
    ctx.strokeStyle = '#090d1b';
    ctx.lineWidth = 6;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    // Fine flagstone grain
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(200,220,255,0.04)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(Math.random() * size, Math.random() * size, 3, 3);
    }

    const cRough = document.createElement('canvas');
    cRough.width = size;
    cRough.height = size;
    const rctx = cRough.getContext('2d')!;
    rctx.fillStyle = '#525252'; // damp reflective stone catching portal & lantern light
    rctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#2d2d2d'; // extra glossy puddles
    rctx.beginPath();
    rctx.arc(170, 240, 95, 0, Math.PI * 2);
    rctx.arc(380, 120, 75, 0, Math.PI * 2);
    rctx.arc(350, 400, 88, 0, Math.PI * 2);
    rctx.fill();
    rctx.strokeStyle = '#d8d8d8';
    rctx.lineWidth = 8;
    for (let i = 0; i <= size; i += step) {
      rctx.beginPath();
      rctx.moveTo(i, 0);
      rctx.lineTo(i, size);
      rctx.stroke();
      rctx.beginPath();
      rctx.moveTo(0, i);
      rctx.lineTo(size, i);
      rctx.stroke();
    }

    const map = new THREE.CanvasTexture(cMap);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(7, 7);

    const roughnessMap = new THREE.CanvasTexture(cRough);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(7, 7);

    return { map, roughnessMap };
  }

  private createCastleStoneTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#232b42';
    ctx.fillRect(0, 0, 512, 512);

    const rowH = 64;
    for (let row = 0; row < 8; row++) {
      const offset = row % 2 === 0 ? 0 : 64;
      for (let col = -1; col < 5; col++) {
        const x = col * 128 + offset;
        const y = row * rowH;
        const shade = ((row * 5 + col * 3 + 12) % 4) * 6;
        ctx.fillStyle = `rgb(${54 + shade}, ${62 + shade}, ${84 + shade})`;
        ctx.fillRect(x + 3, y + 3, 122, rowH - 6);
        ctx.fillStyle = 'rgba(200,220,255,0.08)';
        ctx.fillRect(x + 3, y + 3, 122, 5);
        ctx.fillStyle = 'rgba(6,10,20,0.28)';
        ctx.fillRect(x + 3, y + rowH - 9, 122, 6);
      }
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  private createPortalVortexTexture(
    kind: 'swords' | 'shield' | 'star',
    label: string,
    innerHex: string,
    midHex: string,
    outerHex: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);

    // Swirling radial portal core
    const grad = ctx.createRadialGradient(256, 256, 28, 256, 256, 248);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.55, midHex);
    grad.addColorStop(0.86, outerHex);
    grad.addColorStop(0.95, '#ffffff');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(256, 256, 248, 0, Math.PI * 2);
    ctx.fill();

    // Inner luminous energy rings
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(256, 256, 212, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 178, 0.2, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 256, 162, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();

    // Centered bold glowing emblem icon
    ctx.save();
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#e0f7ff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (kind === 'swords') {
      // Crossed swords emblem
      ctx.translate(256, 200);
      for (const ang of [-0.72, 0.72]) {
        ctx.save();
        ctx.rotate(ang);
        // Blade
        ctx.beginPath();
        ctx.moveTo(0, -68);
        ctx.lineTo(14, -46);
        ctx.lineTo(12, 26);
        ctx.lineTo(-12, 26);
        ctx.lineTo(-14, -46);
        ctx.closePath();
        ctx.fill();
        // Crossguard
        ctx.fillRect(-30, 22, 60, 11);
        // Grip + pommel
        ctx.fillRect(-7, 33, 14, 24);
        ctx.beginPath();
        ctx.arc(0, 61, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (kind === 'shield') {
      // Royal shield emblem
      ctx.fillStyle = '#dcffe8';
      ctx.beginPath();
      ctx.moveTo(256, 134);
      ctx.lineTo(318, 158);
      ctx.lineTo(318, 212);
      ctx.quadraticCurveTo(318, 258, 256, 282);
      ctx.quadraticCurveTo(194, 258, 194, 212);
      ctx.lineTo(194, 158);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = midHex;
      ctx.beginPath();
      ctx.moveTo(256, 150);
      ctx.lineTo(302, 168);
      ctx.lineTo(302, 210);
      ctx.quadraticCurveTo(302, 244, 256, 264);
      ctx.closePath();
      ctx.fill();
    } else {
      // 5-point golden star emblem
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 74 : 34;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = 256 + Math.cos(a) * r;
        const py = 204 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Crisp uppercase bold label right inside the portal ring
    ctx.save();
    ctx.font = '900 46px "Chakra Petch", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 256, 338);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createMoonTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(112, 108, 12, 128, 128, 124);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.65, '#dbeafe');
    grad.addColorStop(1, '#93c5fd');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.fill();

    // Subtle soft lunar maria craters
    const craters = [
      [88, 92, 26],
      [158, 104, 19],
      [118, 164, 30],
      [164, 168, 16],
      [78, 148, 14],
    ];
    ctx.fillStyle = 'rgba(96, 134, 210, 0.28)';
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createRoyalBannerTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    // Crimson banner cloth
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(4, 4, 120, 224);
    // Pointed bottom tail
    ctx.beginPath();
    ctx.moveTo(4, 224);
    ctx.lineTo(64, 252);
    ctx.lineTo(124, 224);
    ctx.closePath();
    ctx.fill();

    // Gold border trim
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(118, 10);
    ctx.lineTo(118, 220);
    ctx.lineTo(64, 244);
    ctx.lineTo(10, 220);
    ctx.closePath();
    ctx.stroke();

    // Central white-silver heraldic shield emblem
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(64, 72);
    ctx.lineTo(94, 86);
    ctx.lineTo(94, 130);
    ctx.quadraticCurveTo(94, 162, 64, 178);
    ctx.quadraticCurveTo(34, 162, 34, 130);
    ctx.lineTo(34, 86);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(64, 72);
    ctx.lineTo(94, 86);
    ctx.lineTo(94, 130);
    ctx.quadraticCurveTo(94, 162, 64, 178);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createWaterfallTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.28, '#38bdf8');
    grad.addColorStop(0.5, '#e0f2fe');
    grad.addColorStop(0.72, '#38bdf8');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);

    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    for (let i = 0; i < 36; i++) {
      ctx.fillRect(Math.random() * 116, Math.random() * 256, 4 + Math.random() * 7, 28 + Math.random() * 44);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    return tex;
  }

  private addPlanterBox(x: number, z: number, w = 2.6, d = 1.9) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#39435c', roughness: 0.72, metalness: 0.16 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#536080', roughness: 0.62, metalness: 0.24 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#1b1714', roughness: 0.96 });
    const leafMatA = new THREE.MeshStandardMaterial({ color: '#226b2a', roughness: 0.75 });
    const leafMatB = new THREE.MeshStandardMaterial({ color: '#45a332', roughness: 0.7 });

    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, d), stoneMat);
    box.position.y = 0.35;
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.12, d + 0.16), trimMat);
    lip.position.y = 0.72;
    g.add(lip);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.22, 0.08, d - 0.22), soilMat);
    soil.position.y = 0.7;
    g.add(soil);

    // Multi-blade spiky fern clusters matching the reference courtyard shrubs
    const clusterCount = Math.max(2, Math.round(w * 0.95));
    for (let c = 0; c < clusterCount; c++) {
      const cx = (c - (clusterCount - 1) / 2) * (w / clusterCount) * 0.72;
      for (let b = 0; b < 7; b++) {
        const ang = (b / 7) * Math.PI * 2 + c * 0.7;
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.85 + (b % 2) * 0.22, 5),
          b % 2 === 0 ? leafMatA : leafMatB,
        );
        blade.position.set(cx + Math.cos(ang) * 0.22, 1.0, Math.sin(ang) * 0.2);
        blade.rotation.z = -Math.cos(ang) * 0.55;
        blade.rotation.x = Math.sin(ang) * 0.55;
        g.add(blade);
      }
    }
    this.lobbyGroup.add(g);
  }

  private addAmberLantern(x: number, y: number, z: number, tall = false) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#37415c', roughness: 0.7, metalness: 0.2 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffe599' });
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const baseH = tall ? 1.55 : 0.72;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.46, baseH, 0.46), stoneMat);
    ped.position.y = baseH / 2;
    g.add(ped);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.58), stoneMat);
    cap.position.y = baseH + 0.08;
    g.add(cap);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.32), glowMat);
    lamp.position.y = baseH + 0.42;
    g.add(lamp);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 4), stoneMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = baseH + 0.82;
    g.add(roof);

    const pt = new THREE.PointLight('#ffaa38', tall ? 18 : 14, 12, 1.55);
    pt.position.set(0, baseH + 0.55, 0.25);
    g.add(pt);

    const poolTex = createSoftGlowTexture('rgba(255,180,60,0.52)', 'rgba(255,120,20,0)');
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 5.5),
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, -y + 0.04, 0.3);
    g.add(pool);

    this.lobbyGroup.add(g);
  }

  private addCrimsonTree(x: number, y: number, z: number, scale = 1) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#2b1b22', roughness: 0.92 });
    const leafDark = new THREE.MeshStandardMaterial({ color: '#9f1239', roughness: 0.8 });
    const leafBright = new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#881337', emissiveIntensity: 0.35, roughness: 0.72 });
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 4.6, 7), trunkMat);
    trunk.position.y = 2.3;
    g.add(trunk);

    const puffCoords: Array<[number, number, number, number]> = [
      [0, 5.0, 0, 2.3],
      [-1.7, 4.4, 0.8, 1.75],
      [1.8, 4.6, -0.4, 1.85],
      [-0.8, 6.2, -0.5, 1.65],
      [1.1, 6.1, 0.7, 1.5],
      [0.1, 7.0, 0.1, 1.25],
    ];
    puffCoords.forEach(([px, py, pz, r], idx) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), idx % 2 === 0 ? leafBright : leafDark);
      m.position.set(px, py, pz);
      m.scale.set(1.25, 0.78, 1.15);
      g.add(m);
    });
    this.lobbyGroup.add(g);
  }

  private buildLobbyShowcase() {
    disposeObject3D(this.lobbyGroup);
    this.lobbyGroup.clear();
    this.lobbyPortals = [];
    this.lobbySovereignDisplay = null;
    this.lobbyWaterfallTex = null;

    const stoneTex = this.createCastleStoneTexture();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#4a5678',
      roughness: 0.74,
      metalness: 0.18,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#2e3854',
      roughness: 0.68,
      metalness: 0.22,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#1e2742',
      roughness: 0.56,
      metalness: 0.32,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#b45309',
      emissiveIntensity: 0.52,
      metalness: 0.92,
      roughness: 0.2,
    });
    const warmWindowMat = new THREE.MeshBasicMaterial({ color: '#ffcf70' });

    // 1. GRAND WET-SLATE COURTYARD FLOOR (reflects portal lights & amber lanterns)
    const floorPbr = this.createLobbyFloorTexture();
    const courtyard = new THREE.Mesh(
      new THREE.CylinderGeometry(20.5, 22.0, 0.7, 48),
      new THREE.MeshStandardMaterial({
        map: floorPbr.map,
        roughnessMap: floorPbr.roughnessMap,
        color: '#2d3756',
        roughness: 0.78,
        metalness: 0.48,
      }),
    );
    courtyard.position.set(0, -0.35, 0);
    courtyard.receiveShadow = true;
    this.lobbyGroup.add(courtyard);

    // Subtle concentric brass/gold courtyard inlaid rings matching the reference floor lines
    for (const r of [6.8, 10.6, 15.6]) {
      const brass = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.09, 64),
        new THREE.MeshBasicMaterial({
          color: r === 6.8 ? '#93c5fd' : '#f5c26b',
          transparent: true,
          opacity: r === 6.8 ? 0.5 : 0.36,
          side: THREE.DoubleSide,
        }),
      );
      brass.rotation.x = -Math.PI / 2;
      brass.position.set(0, 0.025, 1.8);
      this.lobbyGroup.add(brass);
    }

    // 2. CENTRAL GLOWING CYAN/BLUE SPAWN PEDESTAL (with luminous diamond inlay!)
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.25, 3.45, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: '#1b243d', metalness: 0.65, roughness: 0.3 }),
    );
    pedBase.position.set(0, 0.06, 2.0);
    pedBase.receiveShadow = true;
    this.lobbyGroup.add(pedBase);

    const outerBlueRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.15, 0.075, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#60a5fa' }),
    );
    outerBlueRing.rotation.x = Math.PI / 2;
    outerBlueRing.position.set(0, 0.14, 2.0);
    this.lobbyGroup.add(outerBlueRing);

    const innerCyanRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.38, 0.065, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#a5f3fc' }),
    );
    innerCyanRing.rotation.x = Math.PI / 2;
    innerCyanRing.position.set(0, 0.145, 2.0);
    this.lobbyGroup.add(innerCyanRing);

    // Central luminous diamond tile inlay right under the avatar's feet
    const diamond = new THREE.Mesh(
      new THREE.PlaneGeometry(1.78, 1.78),
      new THREE.MeshBasicMaterial({
        color: '#93c5fd',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    diamond.rotation.x = -Math.PI / 2;
    diamond.rotation.z = Math.PI / 4;
    diamond.position.set(0, 0.138, 2.0);
    this.lobbyGroup.add(diamond);

    const centerGlow = new THREE.PointLight('#60a5fa', 11, 10, 1.7);
    centerGlow.position.set(0, 0.9, 2.0);
    this.lobbyGroup.add(centerGlow);

    // 3. GIANT GLOWING FULL MOON DIRECTLY BEHIND THE GOLDEN CROWN
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 32, 24),
      new THREE.MeshBasicMaterial({ map: this.createMoonTexture(), fog: false }),
    );
    moon.position.set(0, 15.2, -38);
    this.lobbyGroup.add(moon);

    const moonHaloTex = createSoftGlowTexture('rgba(165,205,255,0.68)', 'rgba(56,110,240,0)');
    const moonHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({
        map: moonHaloTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    moonHalo.position.set(0, 15.2, -38.5);
    this.lobbyGroup.add(moonHalo);

    // 4. DISTANT DARK MOUNTAINS & CASCADING LUMINOUS WATERFALLS (Left & Right)
    const cliffMat = new THREE.MeshStandardMaterial({ color: '#1b2646', roughness: 0.92, metalness: 0.08 });
    const cliffs: Array<[number, number, number, number]> = [
      [-18, -22, 11, 18],
      [-11.5, -24, 7.5, 13],
      [18, -22, 11, 18],
      [11.5, -24, 7.5, 13],
      [-24, -14, 9, 15],
      [24, -14, 9, 15],
    ];
    for (const [cx, cz, cw, ch] of cliffs) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(cw * 0.65, 1), cliffMat);
      rock.scale.set(1.2, ch / cw, 0.9);
      rock.position.set(cx, ch * 0.35, cz);
      this.lobbyGroup.add(rock);
    }

    const wfTex = this.createWaterfallTexture();
    this.lobbyWaterfallTex = wfTex;
    const wfMat = new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.88 });
    const wfGlowTex = createSoftGlowTexture('rgba(125,211,252,0.58)', 'rgba(14,165,233,0)');
    for (const wx of [-13.2, 13.2]) {
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 15.5), wfMat);
      fall.position.set(wx, 6.2, -16.8);
      fall.rotation.y = wx < 0 ? 0.25 : -0.25;
      this.lobbyGroup.add(fall);

      const mist = new THREE.Mesh(
        new THREE.PlaneGeometry(9.5, 4.5),
        new THREE.MeshBasicMaterial({
          map: wfGlowTex,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      mist.position.set(wx, 1.3, -15.6);
      this.lobbyGroup.add(mist);
    }

    // 5. ROYAL STONE FORTRESS BACKDROP WALL & TERRACE
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(27, 8.8, 2.2), darkStoneMat);
    backWall.position.set(0, 4.4, -11.4);
    backWall.receiveShadow = true;
    this.lobbyGroup.add(backWall);

    // Side wing angled fortress walls
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(10.5, 8.2, 2.1), stoneMat);
      wing.position.set(side * 12.2, 4.1, -9.2);
      wing.rotation.y = -side * 0.44;
      wing.receiveShadow = true;
      this.lobbyGroup.add(wing);

      // Corner watchtower with pitched roof & glowing amber window
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 12.4, 4.2), stoneMat);
      tower.position.set(side * 10.6, 6.2, -12.6);
      this.lobbyGroup.add(tower);
      const tRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.2, 4), roofMat);
      tRoof.rotation.y = Math.PI / 4;
      tRoof.position.set(side * 10.6, 14.5, -12.6);
      this.lobbyGroup.add(tRoof);
      const tWin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.2), warmWindowMat);
      tWin.position.set(side * 10.6, 9.2, -10.42);
      this.lobbyGroup.add(tWin);

      // Slender turret flanking central Survival portal
      const smTurret = new THREE.Mesh(new THREE.BoxGeometry(2.1, 10.2, 2.2), stoneMat);
      smTurret.position.set(side * 3.85, 5.1, -11.2);
      this.lobbyGroup.add(smTurret);
      const smRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.4, 4), roofMat);
      smRoof.rotation.y = Math.PI / 4;
      smRoof.position.set(side * 3.85, 11.4, -11.2);
      this.lobbyGroup.add(smRoof);
      const smWin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.2), warmWindowMat);
      smWin.position.set(side * 3.85, 8.6, -10.02);
      this.lobbyGroup.add(smWin);

      // Hanging royal crimson banner with shield crest
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 3.8),
        new THREE.MeshBasicMaterial({ map: this.createRoyalBannerTexture(), transparent: true, side: THREE.DoubleSide }),
      );
      banner.position.set(side * 9.55, 6.2, -7.85);
      banner.rotation.y = -side * 0.3;
      this.lobbyGroup.add(banner);
    }

    // Raised stone wall battlements / crenellations across top
    for (let bx = -11; bx <= 11; bx += 2.2) {
      if (Math.abs(bx) < 3.6) continue;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.0), stoneMat);
      merlon.position.set(bx, 9.2, -10.8);
      this.lobbyGroup.add(merlon);
    }

    // Central grand triangular stone pediment above Survival portal
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.8, 4), stoneMat);
    pediment.rotation.y = Math.PI / 4;
    pediment.scale.set(1.3, 1.0, 0.45);
    pediment.position.set(0, 9.1, -10.5);
    this.lobbyGroup.add(pediment);

    // 6. MASSIVE 3D GOLDEN ROYAL CROWN SILHOUETTED AGAINST THE MOON
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 10.65, -10.2);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.45, 0.9, 16), goldMat);
    crownGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const ang = ((i - 2) / 4) * Math.PI * 0.85;
      const h = i === 2 ? 2.45 : i === 1 || i === 3 ? 1.85 : 1.5;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.42, h, 4), goldMat);
      spike.position.set(Math.sin(ang) * 1.42, 0.35 + h * 0.48, Math.cos(ang) * 0.25);
      spike.rotation.z = -Math.sin(ang) * 0.3;
      crownGroup.add(spike);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), goldMat);
      orb.position.set(Math.sin(ang) * 1.65, 0.4 + h * 0.94, Math.cos(ang) * 0.25);
      crownGroup.add(orb);
    }
    this.lobbyGroup.add(crownGroup);

    // 7. THREE MONUMENTAL GLOWING CIRCULAR PORTALS (BLUE / GREEN / GOLD)
    const portalConfigs: Array<{
      mode: GameMode;
      x: number;
      z: number;
      rotY: number;
      color: string;
      innerHex: string;
      midHex: string;
      kind: 'swords' | 'shield' | 'star';
      locked: boolean;
      label: string;
      subLabel: string;
    }> = [
      {
        mode: 'SQUAD_CITY',
        x: -6.35,
        z: -8.9,
        rotY: 0.22,
        color: '#0ea5e9',
        innerHex: '#60efff',
        midHex: '#0284c7',
        kind: 'swords',
        locked: false,
        label: 'MULTIPLAYER',
        subLabel: 'CITY PLAZA',
      },
      {
        mode: 'SOLO_SURVIVAL',
        x: 0,
        z: -9.55,
        rotY: 0,
        color: '#10e86a',
        innerHex: '#7dffb3',
        midHex: '#059669',
        kind: 'shield',
        locked: false,
        label: 'SURVIVAL',
        subLabel: 'PINE FOREST',
      },
      {
        mode: 'EVENT_BOSS',
        x: 6.35,
        z: -8.9,
        rotY: -0.22,
        color: '#ffaa00',
        innerHex: '#fef08a',
        midHex: '#d97706',
        kind: 'star',
        locked: SEASON_EVENT_LOCKED,
        label: 'EVENTS',
        subLabel: SEASON_EVENT_LOCKED ? 'LOCKED' : 'EVENT ARENA',
      },
    ];

    const reflectTexBase = (rgbaA: string, rgbaB: string) =>
      createSoftGlowTexture(rgbaA, rgbaB);

    for (const cfg of portalConfigs) {
      const pGroup = new THREE.Group();
      pGroup.position.set(cfg.x, 0, cfg.z);
      pGroup.rotation.y = cfg.rotY;

      // Wide stone arch framing ring recessed into fortress wall
      const stoneArch = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.42, 12, 42), stoneMat);
      stoneArch.position.set(0, 3.05, -0.05);
      pGroup.add(stoneArch);

      // Thick bright neon outer energy torus
      const ringOuter = new THREE.Mesh(
        new THREE.TorusGeometry(2.55, 0.16, 14, 48),
        new THREE.MeshBasicMaterial({ color: cfg.color }),
      );
      ringOuter.position.set(0, 3.05, 0.14);
      pGroup.add(ringOuter);

      // Bright crisp inner halo ring
      const ringInner = new THREE.Mesh(
        new THREE.TorusGeometry(2.26, 0.085, 10, 42),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }),
      );
      ringInner.position.set(0, 3.05, 0.22);
      pGroup.add(ringInner);

      // Portal glowing vortex disc with crisp centered emblem + uppercase title!
      const veilTex = this.createPortalVortexTexture(
        cfg.kind,
        cfg.label,
        cfg.innerHex,
        cfg.midHex,
        cfg.color,
      );
      const veil = new THREE.Mesh(
        new THREE.CircleGeometry(2.48, 42),
        new THREE.MeshBasicMaterial({
          map: veilTex,
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
        }),
      );
      veil.position.set(0, 3.05, 0.12);
      pGroup.add(veil);

      // Glowing circular floor entry pad
      const padMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 0.9,
        metalness: 0.6,
        roughness: 0.2,
      });
      const padRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.08, 10, 40), padMat);
      padRing.rotation.x = Math.PI / 2;
      padRing.position.set(0, 0.06, 1.3);
      pGroup.add(padRing);

      // Saturated additive floor reflection spilling forward toward player
      const reflColor =
        cfg.kind === 'swords'
          ? 'rgba(14,165,233,0.68)'
          : cfg.kind === 'shield'
            ? 'rgba(16,232,106,0.68)'
            : 'rgba(255,170,0,0.68)';
      const refl = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 8.6),
        new THREE.MeshBasicMaterial({
          map: reflectTexBase(reflColor, 'rgba(0,0,0,0)'),
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(0, 0.04, 4.4);
      pGroup.add(refl);

      const pLight = new THREE.PointLight(cfg.color, 34, 18, 1.45);
      pLight.position.set(0, 3.1, 2.2);
      pGroup.add(pLight);

      this.lobbyGroup.add(pGroup);
      this.lobbyPortals.push({
        mode: cfg.mode,
        x: cfg.x,
        z: cfg.z,
        rotY: cfg.rotY,
        color: cfg.color,
        locked: cfg.locked,
        label: cfg.label,
        subLabel: cfg.subLabel,
        ringOuter,
        ringInner,
        veil,
        light: pLight,
        padMat,
      });
    }

    // 8. SWEEPING STONE STAIRCASES, LANTERNS, FOREGROUND PLANTERS & CRIMSON TREES
    for (const side of [-1, 1]) {
      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 0.65), stoneMat);
        step.position.set(side * 5.2, 0.12 + s * 0.22, -4.8 - s * 0.58);
        step.receiveShadow = true;
        this.lobbyGroup.add(step);
      }
      // Stone flank balustrade pedestals
      const ban = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 2.7), darkStoneMat);
      ban.position.set(side * 7.2, 0.62, -5.6);
      this.lobbyGroup.add(ban);

      // Warm glowing amber pedestal lanterns lining courtyard & stairs
      this.addAmberLantern(side * 3.15, 0, -6.8, true);
      this.addAmberLantern(side * 9.0, 0, -4.6, false);
      this.addAmberLantern(side * 11.4, 0, -1.6, false);

      // Low beveled stone planter boxes with spiky green ferns
      this.addPlanterBox(side * 6.9, -2.8, 2.6, 1.8);
      this.addPlanterBox(side * 5.9, 6.2, 3.0, 2.2);

      // Crimson maple trees arching into upper-left and upper-right frame!
      this.addCrimsonTree(side * 13.8, 4.2, -5.5, 1.15);
      this.addCrimsonTree(side * 16.5, 1.8, -1.5, 0.95);
    }

    // Ambient warm gold highlight reflecting off center courtyard floor
    const goldFloorGlow = new THREE.PointLight('#fbbf24', 12, 16, 1.6);
    goldFloorGlow.position.set(0, 3.2, 4.2);
    this.lobbyGroup.add(goldFloorGlow);
  }

  public updateShowcaseWeapon(weaponId: string) {
    if (this.lobbySelfBubble) {
      if (this.lobbyRig) this.lobbyRig.root.remove(this.lobbySelfBubble);
      (this.lobbySelfBubble.material as THREE.SpriteMaterial).map?.dispose();
      (this.lobbySelfBubble.material as THREE.SpriteMaterial).dispose();
      this.lobbySelfBubble = null;
      this.lobbySelfBubbleTimer = 0;
    }
    if (this.lobbyRig) {
      disposeObject3D(this.lobbyRig.root);
      this.lobbyGroup.remove(this.lobbyRig.root);
      this.lobbyRig = null;
    }
    const weapon = WEAPON_MAP[weaponId] || WEAPON_MAP.patrol_pistol;
    this.lobbyRig = buildSurvivorMesh('#1e3a8a', weapon, false, false);
    // Strap weapon diagonally across the back cleanly outside the backpack
    this.lobbyRig.rightArm.remove(this.lobbyRig.weaponPivot);
    this.lobbyRig.weaponPivot.position.set(0.06, 1.08, -0.45);
    this.lobbyRig.weaponPivot.rotation.set(0.18, Math.PI, -0.82);
    this.lobbyRig.body.add(this.lobbyRig.weaponPivot);

    // Give the lobby avatar's screen-right arm (leftArm when facing North) the glowing electric-blue sleeve
    const glowSleeveMat = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.5,
      roughness: 0.22,
      metalness: 0.2,
    });
    if (this.lobbyRig.leftArm instanceof THREE.Mesh) {
      this.lobbyRig.leftArm.material = glowSleeveMat;
    }

    this.lobbyRig.root.position.set(this.lobbyPlayerX, this.lobbyPlayerY, this.lobbyPlayerZ);
    this.lobbyRig.root.rotation.y = this.lobbyPlayerYaw;
    this.lobbyRig.root.scale.setScalar(1.06);
    this.lobbyGroup.add(this.lobbyRig.root);
  }

  public setInputBlocked(blocked: boolean) {
    this.lobbyInputBlocked = blocked;
    if (blocked) {
      this.keys.clear();
    }
  }

  public getLobbyPosition() {
    return {
      x: this.lobbyPlayerX,
      z: this.lobbyPlayerZ,
      yaw: this.lobbyPlayerYaw,
    };
  }

  public triggerLobbyPortalEnter() {
    if (this.screen !== 'LOBBY' || !this.lobbyNearPortal) return;
    if (this.lobbyNearPortal === 'EVENT_BOSS' && SEASON_EVENT_LOCKED) {
      this.callbacks.onLockedPortalHit?.();
      return;
    }
    this.callbacks.onPortalEnter?.(this.lobbyNearPortal);
  }

  public triggerLobbyJump() {
    if (this.screen === 'LOBBY' && !this.lobbyInputBlocked && this.lobbyPlayerY <= 0.001) {
      this.lobbyPlayerVy = 8.0;
    }
  }

  public triggerJump() {
    if (this.screen === 'LOBBY') {
      this.triggerLobbyJump();
      return;
    }
    if (this.screen !== 'PLAYING') return;
    const player = this.actors[0];
    if (!player) return;
    const supportY = this.getSupportHeight(player.x, player.z, 0.55, player.y);
    if (player.y <= supportY + 0.08 && player.vy <= 0.1) {
      player.vy = 8.4;
      this.spawnDustPuffs(player.x, supportY + 0.1, player.z, 0, 1, 2, 0xcbd5e1);
    }
  }

  private getSupportHeight(x: number, z: number, radius: number, currentY: number): number {
    let support = 0;
    for (const o of this.obstacles) {
      if (!o.topY) continue;
      if (Math.abs(x - o.x) <= o.hw + radius * 0.65 && Math.abs(z - o.z) <= o.hd + radius * 0.65) {
        if (currentY >= o.topY - 0.36) {
          support = Math.max(support, o.topY);
        }
      }
    }
    return support;
  }

  public updateRemoteLobbyPlayers(players: LobbyPresence[], selfId: string) {
    this.lobbySelfId = selfId;
    const now = Date.now();
    const activeIds = new Set<string>();

    for (const p of players) {
      if (!p.userId || p.userId === selfId) continue;
      if (now - p.updatedAt > 120_000) continue; // hide stale entries > 2 min old
      activeIds.add(p.userId);

      const existing = this.lobbyRemoteAvatars.get(p.userId);
      if (existing) {
        existing.targetX = p.x;
        existing.targetZ = p.z;
        existing.targetYaw = p.yaw;
        if (
          existing.displayName !== p.displayName ||
          existing.level !== p.level ||
          existing.exclusiveSerial !== p.exclusiveSerial
        ) {
          existing.displayName = p.displayName;
          existing.level = p.level;
          existing.exclusiveSerial = p.exclusiveSerial;
          existing.rig.root.remove(existing.labelSprite);
          (existing.labelSprite.material as THREE.SpriteMaterial).map?.dispose();
          (existing.labelSprite.material as THREE.SpriteMaterial).dispose();
          const newLabel = this.createNameTagSprite(p.displayName, p.level, p.exclusiveSerial);
          newLabel.position.set(0, 2.55, 0);
          newLabel.userData.lobbyPlayerId = p.userId;
          existing.rig.root.add(newLabel);
          existing.labelSprite = newLabel;
        }
        if (existing.weaponId !== p.equippedWeaponId) {
          const wp = WEAPON_MAP[p.equippedWeaponId] || WEAPON_MAP.patrol_pistol;
          existing.weaponId = p.equippedWeaponId;
          disposeObject3D(existing.rig.weaponPivot);
          existing.rig.weaponPivot.clear();
          const newMesh = buildWeaponMesh(wp);
          existing.rig.weaponPivot.add(newMesh);
          existing.rig.root.traverse((o) => {
            o.userData.lobbyPlayerId = p.userId;
          });
        }
      } else {
        const wp = WEAPON_MAP[p.equippedWeaponId] || WEAPON_MAP.patrol_pistol;
        const rig = buildSurvivorMesh(p.shirtColor || '#10b981', wp, false, false);
        rig.root.position.set(p.x, 0, p.z);
        rig.root.rotation.y = p.yaw;
        rig.root.scale.setScalar(1.04);
        rig.root.traverse((o) => {
          o.userData.lobbyPlayerId = p.userId;
        });

        const labelSprite = this.createNameTagSprite(p.displayName, p.level, p.exclusiveSerial);
        labelSprite.position.set(0, 2.55, 0);
        labelSprite.userData.lobbyPlayerId = p.userId;
        rig.root.add(labelSprite);

        this.lobbyRemoteGroup.add(rig.root);
        this.lobbyRemoteAvatars.set(p.userId, {
          userId: p.userId,
          displayName: p.displayName,
          level: p.level,
          exclusiveSerial: p.exclusiveSerial,
          weaponId: p.equippedWeaponId,
          shirtColor: p.shirtColor || '#10b981',
          rig,
          labelSprite,
          bubbleSprite: null,
          bubbleTimer: 0,
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          targetX: p.x,
          targetZ: p.z,
          targetYaw: p.yaw,
          walkPhase: 0,
        });
      }
    }

    // Remove departed players
    for (const [uid, avatar] of Array.from(this.lobbyRemoteAvatars.entries())) {
      if (!activeIds.has(uid)) {
        if (avatar.bubbleSprite) {
          (avatar.bubbleSprite.material as THREE.SpriteMaterial).map?.dispose();
          (avatar.bubbleSprite.material as THREE.SpriteMaterial).dispose();
        }
        (avatar.labelSprite.material as THREE.SpriteMaterial).map?.dispose();
        (avatar.labelSprite.material as THREE.SpriteMaterial).dispose();
        disposeObject3D(avatar.rig.root);
        this.lobbyRemoteGroup.remove(avatar.rig.root);
        this.lobbyRemoteAvatars.delete(uid);
      }
    }
  }

  public showLobbySpeechBubble(senderId: string, text: string) {
    if (!text.trim()) return;
    const sprite = this.createSpeechBubbleSprite(text);

    if (senderId === this.lobbySelfId || senderId === 'self') {
      if (this.lobbySelfBubble && this.lobbyRig) {
        this.lobbyRig.root.remove(this.lobbySelfBubble);
        (this.lobbySelfBubble.material as THREE.SpriteMaterial).map?.dispose();
        (this.lobbySelfBubble.material as THREE.SpriteMaterial).dispose();
      }
      if (this.lobbyRig) {
        sprite.position.set(0, 3.05, 0);
        this.lobbyRig.root.add(sprite);
        this.lobbySelfBubble = sprite;
        this.lobbySelfBubbleTimer = 5.5;
      }
      return;
    }

    const remote = this.lobbyRemoteAvatars.get(senderId);
    if (!remote) {
      (sprite.material as THREE.SpriteMaterial).map?.dispose();
      (sprite.material as THREE.SpriteMaterial).dispose();
      return;
    }
    if (remote.bubbleSprite) {
      remote.rig.root.remove(remote.bubbleSprite);
      (remote.bubbleSprite.material as THREE.SpriteMaterial).map?.dispose();
      (remote.bubbleSprite.material as THREE.SpriteMaterial).dispose();
    }
    sprite.position.set(0, 3.15, 0);
    remote.rig.root.add(sprite);
    remote.bubbleSprite = sprite;
    remote.bubbleTimer = 5.5;
  }

  private rebuildFirstPersonWeapon() {
    while (this.fpWeaponPivot.children.length > 0) {
      const child = this.fpWeaponPivot.children[0];
      disposeObject3D(child);
      this.fpWeaponPivot.remove(child);
    }
    const player = this.actors[0];
    if (player?.infected) return;
    const mesh = buildWeaponMesh(this.activeWeapon);
    // buildWeaponMesh points along +Z; rotate so barrel/blade aims straight forward (-Z in camera space)
    mesh.rotation.y = Math.PI;
    mesh.scale.setScalar(this.activeWeapon.category === 'melee' ? 0.68 : 0.92);
    this.fpWeaponPivot.add(mesh);
  }

  private applyCameraVisibility() {
    const player = this.actors[0];
    if (player) {
      player.rig.root.visible = this.cameraMode !== 'first';
    }
    this.fpViewGroup.visible =
      this.screen === 'PLAYING' && this.cameraMode === 'first' && !(player?.infected);
  }

  private releasePointerLockSafe() {
    try {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore if restricted by iframe
    }
  }

  public setCameraMode(mode: CameraMode, silent = false) {
    if (this.cameraMode === mode && silent) return;
    this.cameraMode = mode;
    this.lastPointerX = null;
    this.lastPointerY = null;
    this.lookTouchId = null;
    if (mode === 'second') {
      this.releasePointerLockSafe();
    }
    this.applyCameraVisibility();
    if (!silent) {
      this.callbacks.onCameraModeChange?.(mode);
      if (this.screen === 'PLAYING') {
        const label =
          mode === 'first'
            ? '1st-Person View'
            : mode === 'second'
              ? '2nd-Person View (Reverse Cam)'
              : '3rd-Person View';
        this.waveBanner = label;
        this.waveBannerTimer = 1.4;
        this.emitHud();
      }
    }
  }

  public cycleCameraMode() {
    const order: CameraMode[] = ['third', 'first', 'second'];
    const idx = order.indexOf(this.cameraMode);
    this.setCameraMode(order[(idx + 1) % order.length]);
  }

  private clampCameraDistance(ox: number, oz: number, tx: number, tz: number): number {
    const hit = this.findWallImpact(ox, oz, tx, tz);
    if (!hit) return 1;
    return Math.max(0.22, hit.t - 0.14);
  }

  public setScreen(screen: ScreenState) {
    this.screen = screen;
    if (screen === 'TITLE' || screen === 'LOBBY') {
      this.releasePointerLockSafe();
      this.fpViewGroup.visible = false;
      this.camera.fov = screen === 'LOBBY' ? 54 : 46;
      this.camera.updateProjectionMatrix();
      this.arenaGroup.visible = false;
      this.lobbyGroup.visible = true;
      this.lobbyRemoteGroup.visible = true;
      this.entityGroup.visible = false;
      this.fxGroup.visible = false;
      this.lobbyPortalCountdown = 0;
      this.lobbyActivePortal = null;
      if (screen === 'LOBBY') {
        this.lobbyPlayerX = 0;
        this.lobbyPlayerZ = 2.0;
        this.lobbyPlayerY = 0;
        this.lobbyPlayerVy = 0;
        this.lobbyPlayerYaw = Math.PI;
        this.lobbyCamYaw = 0;
        this.lobbyCamPitch = 0.14;
      }
      soundEngine.setRainIntensity(0);
      this.clearEntities();
    } else if (screen === 'PLAYING') {
      this.arenaGroup.visible = true;
      this.lobbyGroup.visible = false;
      this.lobbyRemoteGroup.visible = false;
      this.entityGroup.visible = true;
      this.fxGroup.visible = true;
      this.lastPointerX = null;
      this.lastPointerY = null;
      this.applyCameraVisibility();
    } else {
      this.releasePointerLockSafe();
      this.fpViewGroup.visible = false;
      soundEngine.setRainIntensity(0);
      this.arenaGroup.visible = true;
      this.lobbyGroup.visible = false;
      this.lobbyRemoteGroup.visible = false;
      this.entityGroup.visible = true;
      this.fxGroup.visible = true;
    }
  }

  public startMatch(mode: GameMode, weaponId: string, upgrades: UpgradeLevels, playerName: string) {
    if (mode === 'EVENT_BOSS' && SEASON_EVENT_LOCKED) return;
    soundEngine.unlock();
    this.mode = mode;
    const neededMap: 'city' | 'forest' = mode === 'SOLO_SURVIVAL' ? 'forest' : 'city';
    if (this.currentMap !== neededMap) {
      this.buildArena(neededMap);
    }
    this.activeWeapon = WEAPON_MAP[weaponId] || WEAPON_MAP.patrol_pistol;
    this.upgrades = { ...upgrades };
    this.clearEntities();

    this.screen = 'PLAYING';
    this.arenaGroup.visible = true;
    this.lobbyGroup.visible = false;
    this.lobbyRemoteGroup.visible = false;
    this.entityGroup.visible = true;
    this.fxGroup.visible = true;

    this.wave = 1;
    this.kills = 0;
    this.coinsEarned = 0;
    this.xpEarned = 0;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.matchStartTime = performance.now();
    this.damageFlash = 0;
    this.screenShake = 0;
    this.hitstopTimer = 0;

    this.maxAmmo = this.activeWeapon.magSize;
    this.ammo = this.maxAmmo;
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadDuration = Math.max(0.45, this.activeWeapon.reloadTime * (1 - this.upgrades.reload * 0.055));
    this.dashCd = 0;
    this.dashTimer = 0;
    this.camYaw = Math.PI;
    this.camPitch = 0;
    this.secondCamAngle = 0;
    this.lastPointerX = null;
    this.lastPointerY = null;
    this.lookTouchId = null;
    this.fpRecoil = 0;
    this.fpBobPhase = 0;
    this.fpSwayX = 0;
    this.fpSwayY = 0;

    const maxHp = 100 + this.upgrades.hp * 22;
    const playerRig = buildSurvivorMesh('#3b82f6', this.activeWeapon, false, true);
    this.entityGroup.add(playerRig.root);
    this.actors.push({
      id: 'player',
      name: playerName || 'You',
      isPlayer: true,
      infected: false,
      color: '#3b82f6',
      rig: playerRig,
      x: 0,
      y: 0,
      z: 2.2,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      hp: maxHp,
      maxHp,
      fireCd: 0,
      flashTimer: 0,
      walkPhase: 0,
      attackSwing: 0,
    });
    this.rebuildFirstPersonWeapon();
    this.applyCameraVisibility();

    if (mode !== 'SOLO_SURVIVAL') {
      const botDefs = [
        { id: 'bot1', name: 'Tariq', color: '#10b981', wp: 'volt_crossbow', x: -3.2, z: -1.4 },
        { id: 'bot2', name: 'Nora', color: '#f59e0b', wp: 'night_viper_smg', x: 3.2, z: -1.4 },
        { id: 'bot3', name: 'Faisal', color: '#a855f7', wp: 'rooftop_carbine', x: 0, z: -3.4 },
      ];
      for (const b of botDefs) {
        const bw = WEAPON_MAP[b.wp] || WEAPON_MAP.patrol_pistol;
        const rig = buildSurvivorMesh(b.color, bw, false, true);
        this.entityGroup.add(rig.root);
        this.actors.push({
          id: b.id,
          name: b.name,
          isPlayer: false,
          infected: false,
          color: b.color,
          rig,
          x: b.x,
          y: 0,
          z: b.z,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: 0,
          hp: 115,
          maxHp: 115,
          fireCd: 0.4,
          flashTimer: 0,
          walkPhase: Math.random() * 6,
          attackSwing: 0,
        });
      }
    }

    this.beginWave(1);
    this.emitHud();
  }

  public triggerReload() {
    if (this.screen !== 'PLAYING' || this.reloading) return;
    const player = this.actors[0];
    if (!player || player.infected) return;
    if (this.ammo >= this.maxAmmo) return;
    this.reloading = true;
    this.reloadTimer = this.reloadDuration;
  }

  public triggerDash() {
    if (this.screen !== 'PLAYING' || this.dashCd > 0) return;
    const player = this.actors[0];
    if (!player) return;
    const inFwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      this.touchMoveY;
    const inRight =
      (this.keys.has('KeyD') ? 1 : 0) -
      (this.keys.has('KeyA') ? 1 : 0) +
      (this.cameraMode === 'second'
        ? (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0)
        : 0) +
      this.touchMoveX;

    let dx = 0;
    let dz = 0;
    if (this.cameraMode === 'second') {
      const lookFwdX = -Math.sin(this.secondCamAngle);
      const lookFwdZ = -Math.cos(this.secondCamAngle);
      const lookRightX = Math.cos(this.secondCamAngle);
      const lookRightZ = -Math.sin(this.secondCamAngle);
      dx = lookFwdX * inFwd + lookRightX * inRight;
      dz = lookFwdZ * inFwd + lookRightZ * inRight;
    } else {
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const rightX = -Math.cos(this.camYaw);
      const rightZ = Math.sin(this.camYaw);
      dx = fwdX * inFwd + rightX * inRight;
      dz = fwdZ * inFwd + rightZ * inRight;
    }
    const len = Math.hypot(dx, dz);
    if (len > 0.1) {
      this.dashDirX = dx / len;
      this.dashDirZ = dz / len;
    } else {
      this.dashDirX = Math.sin(player.yaw);
      this.dashDirZ = Math.cos(player.yaw);
    }
    this.dashTimer = 0.18;
    this.dashCd = 2.4;
    player.vx = this.dashDirX * 20;
    player.vz = this.dashDirZ * 20;
    this.spawnBurst(player.x, 0.9, player.z, 0xf5d076, 10);
    this.spawnDustPuffs(player.x, 0.18, player.z, -this.dashDirX, -this.dashDirZ, 4, 0xcbd5e1);
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public setTouchFire(firing: boolean) {
    this.touchFiring = firing;
  }

  private beginWave(waveNum: number) {
    this.wave = waveNum;
    if (this.mode === 'EVENT_BOSS') {
      this.zombiesToSpawn = 4 + waveNum * 2;
      if (!this.bossSpawned) {
        this.bossSpawned = true;
        this.spawnZombie('boss', 0, -17);
      }
      this.waveBanner = `${CURRENT_SEASON.bossNameAr} — Phase ${waveNum}`;
    } else {
      this.zombiesToSpawn = (this.mode === 'SOLO_SURVIVAL' ? 5 : 7) + waveNum * 3;
      this.waveBanner = this.mode === 'SOLO_SURVIVAL' ? `Forest Wave ${waveNum}` : `Wave ${waveNum}`;
    }
    this.waveBannerTimer = 2.3;
    this.spawnTimer = 0.35;
    soundEngine.playWaveStart();
  }

  private clearEntities() {
    for (const a of this.actors) {
      disposeObject3D(a.rig.root);
      this.entityGroup.remove(a.rig.root);
    }
    this.actors = [];

    for (const z of this.zombies) {
      disposeObject3D(z.rig.root);
      this.entityGroup.remove(z.rig.root);
      if (z.telegraphMesh) {
        z.telegraphMesh.geometry.dispose();
        (z.telegraphMesh.material as THREE.Material).dispose();
        this.fxGroup.remove(z.telegraphMesh);
      }
    }
    this.zombies = [];

    for (const p of this.projectiles) {
      (p.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(p.mesh);
    }
    this.projectiles = [];

    for (const pool of this.pools) {
      pool.mesh.geometry.dispose();
      (pool.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(pool.mesh);
    }
    this.pools = [];

    for (const pt of this.particles) {
      (pt.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(pt.mesh);
    }
    this.particles = [];

    for (const s of this.sparks) {
      (s.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(s.mesh);
    }
    this.sparks = [];

    for (const pf of this.puffs) {
      (pf.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(pf.mesh);
    }
    this.puffs = [];

    for (const f of this.flashes) {
      (f.sprite.material as THREE.Material).dispose();
      this.fxGroup.remove(f.sprite);
    }
    this.flashes = [];

    for (const dc of this.decals) {
      (dc.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(dc.mesh);
    }
    this.decals = [];

    for (const sh of this.shells) {
      (sh.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(sh.mesh);
    }
    this.shells = [];

    for (const db of this.debris) {
      (db.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(db.mesh);
    }
    this.debris = [];
  }

  private spawnZombie(forcedKind?: ZombieKind, fx?: number, fz?: number) {
    let kind: ZombieKind = forcedKind || 'walker';
    if (!forcedKind) {
      const r = Math.random();
      const stormBoost = this.weather === 'storm' ? 0.14 : this.weather === 'rain' ? 0.08 : 0;
      if (this.mode === 'EVENT_BOSS' && r < 0.32) kind = 'event';
      else if (this.wave >= 2 && r < 0.22 + stormBoost) kind = 'toxic';
      else if (this.wave >= 2 && r < 0.38 + stormBoost * 0.6) kind = 'tank';
      else if ((this.wave >= 3 && r > 0.88) || (this.weather === 'storm' && r > 0.78)) kind = 'event';
      else kind = 'walker';
    }

    const angle = Math.random() * Math.PI * 2;
    const x = fx ?? Math.cos(angle) * (ARENA_HALF - 2.2);
    const z = fz ?? Math.sin(angle) * (ARENA_HALF - 2.2);

    const rig = buildZombieMesh(kind, CURRENT_SEASON.eventTheme);
    rig.root.position.set(x, 0, z);
    this.entityGroup.add(rig.root);

    const hpScale = 1 + (this.wave - 1) * 0.16;
    const baseHp =
      kind === 'boss' ? 1450 : kind === 'tank' ? 210 : kind === 'toxic' ? 78 : kind === 'event' ? 92 : 68;
    const speed =
      kind === 'boss' ? 3.2 : kind === 'tank' ? 2.55 : kind === 'toxic' ? 3.05 : kind === 'event' ? 4.4 : 3.55;
    const damage = kind === 'boss' ? 24 : kind === 'tank' ? 18 : kind === 'toxic' ? 12 : 11;

    const mass =
      kind === 'boss' ? 6.0 : kind === 'tank' ? 2.6 : kind === 'toxic' ? 1.0 : kind === 'event' ? 0.85 : 1.0;

    this.zombies.push({
      id: this.nextZombieId++,
      kind,
      rig,
      x,
      z,
      vx: 0,
      vz: 0,
      mass,
      yaw: 0,
      hp: Math.round(baseHp * hpScale),
      maxHp: Math.round(baseHp * hpScale),
      speed: speed + Math.min(1.4, (this.wave - 1) * 0.12),
      damage,
      range: kind === 'toxic' ? 11.5 : kind === 'boss' ? 3.6 : 1.75,
      attackCd: 1.0,
      slamTimer: kind === 'tank' ? 4.1 : 5.5,
      slamCharging: false,
      flashTimer: 0,
      walkPhase: Math.random() * 6,
    });
  }

  private resolveObstacles(x: number, z: number, radius: number): { x: number; z: number } {
    let nx = Math.max(-ARENA_HALF + radius, Math.min(ARENA_HALF - radius, x));
    let nz = Math.max(-ARENA_HALF + radius, Math.min(ARENA_HALF - radius, z));
    for (const o of this.obstacles) {
      const dx = nx - o.x;
      const dz = nz - o.z;
      const px = o.hw + radius - Math.abs(dx);
      const pz = o.hd + radius - Math.abs(dz);
      if (px > 0 && pz > 0) {
        if (px < pz) nx += dx >= 0 ? px : -px;
        else nz += dz >= 0 ? pz : -pz;
      }
    }
    return { x: nx, z: nz };
  }

  private resolveObstaclesWithVelocity(
    unit: { x: number; z: number; vx: number; vz: number; y?: number },
    radius: number,
  ) {
    if (unit.x < -ARENA_HALF + radius) {
      unit.x = -ARENA_HALF + radius;
      if (unit.vx < 0) unit.vx = 0;
    } else if (unit.x > ARENA_HALF - radius) {
      unit.x = ARENA_HALF - radius;
      if (unit.vx > 0) unit.vx = 0;
    }
    if (unit.z < -ARENA_HALF + radius) {
      unit.z = -ARENA_HALF + radius;
      if (unit.vz < 0) unit.vz = 0;
    } else if (unit.z > ARENA_HALF - radius) {
      unit.z = ARENA_HALF - radius;
      if (unit.vz > 0) unit.vz = 0;
    }
    const unitY = unit.y ?? 0;
    for (const o of this.obstacles) {
      // Allow vaulting/jumping cleanly onto and over waist-high cover walls & forest logs
      if (o.topY && unitY >= o.topY - 0.36) continue;
      const dx = unit.x - o.x;
      const dz = unit.z - o.z;
      const px = o.hw + radius - Math.abs(dx);
      const pz = o.hd + radius - Math.abs(dz);
      if (px > 0 && pz > 0) {
        if (px < pz) {
          const sign = dx >= 0 ? 1 : -1;
          unit.x += sign * px;
          if (unit.vx * sign < 0) unit.vx = 0;
        } else {
          const sign = dz >= 0 ? 1 : -1;
          unit.z += sign * pz;
          if (unit.vz * sign < 0) unit.vz = 0;
        }
      }
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number) {
    if (this.particles.length > 100) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const s = 0.65 + Math.random() * 0.85;
      mesh.scale.setScalar(s);
      this.fxGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 5.6;
      this.particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 2.4 + Math.random() * 4.0,
        vz: Math.sin(a) * spd,
        life: 0.36 + Math.random() * 0.24,
        maxLife: 0.6,
      });
    }
  }

  /**
   * Swept 2D segment vs AABB intersection against interior cover walls and arena perimeter fences.
   * Returns exact impact point & outward surface normal for realistic ricochet sparks and wall decals.
   */
  private findWallImpact(x0: number, z0: number, x1: number, z1: number): WallHit | null {
    const dx = x1 - x0;
    const dz = z1 - z0;
    let best: WallHit | null = null;

    const testBox = (bx: number, bz: number, hw: number, hd: number) => {
      let tmin = 0;
      let tmax = 1;
      let hitNx = 0;
      let hitNz = 0;

      if (Math.abs(dx) < 1e-6) {
        if (x0 < bx - hw || x0 > bx + hw) return;
      } else {
        const invDx = 1 / dx;
        let t1 = (bx - hw - x0) * invDx;
        let t2 = (bx + hw - x0) * invDx;
        let n1 = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          n1 = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          hitNx = n1;
          hitNz = 0;
        }
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return;
      }

      if (Math.abs(dz) < 1e-6) {
        if (z0 < bz - hd || z0 > bz + hd) return;
      } else {
        const invDz = 1 / dz;
        let t1 = (bz - hd - z0) * invDz;
        let t2 = (bz + hd - z0) * invDz;
        let n1 = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          n1 = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          hitNx = 0;
          hitNz = n1;
        }
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return;
      }

      if (tmin >= 0 && tmin <= 1 && (!best || tmin < best.t)) {
        // Fallback outward normal if spawned right on the edge
        if (hitNx === 0 && hitNz === 0) {
          const ox = x0 - bx;
          const oz = z0 - bz;
          if (Math.abs(ox / hw) > Math.abs(oz / hd)) {
            hitNx = ox >= 0 ? 1 : -1;
          } else {
            hitNz = oz >= 0 ? 1 : -1;
          }
        }
        best = {
          hitX: x0 + dx * tmin,
          hitZ: z0 + dz * tmin,
          nx: hitNx,
          nz: hitNz,
          t: tmin,
          isWall: true,
        };
      }
    };

    for (const o of this.obstacles) {
      testBox(o.x, o.z, o.hw + 0.08, o.hd + 0.08);
    }

    // Perimeter low curb fences
    const curbLen = ARENA_HALF + 0.6;
    testBox(0, -ARENA_HALF - 0.5, curbLen, 0.55);
    testBox(0, ARENA_HALF + 0.5, curbLen, 0.55);
    testBox(-ARENA_HALF - 0.5, 0, 0.55, curbLen);
    testBox(ARENA_HALF + 0.5, 0, 0.55, curbLen);

    return best;
  }

  private spawnSparkShower(
    x: number,
    y: number,
    z: number,
    nx: number,
    nz: number,
    colorHex: number,
    count: number,
    speedScale = 1.0,
    spreadAngle = 1.05,
  ) {
    const cap = isSoftwareGl ? 70 : 180;
    if (this.sparks.length > cap) return;
    const baseYaw = Math.atan2(nx, nz);

    for (let i = 0; i < count; i++) {
      // Mix incandescent white-gold core sparks with weapon-accent sparks for realism
      const isHotCore = i % 3 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: isHotCore ? 0xfffbeb : colorHex,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      this.fxGroup.add(mesh);

      const angle = baseYaw + (Math.random() - 0.5) * spreadAngle * 2;
      const spd = (5.2 + Math.random() * 9.5) * speedScale;
      const vy = (1.6 + Math.random() * 5.8) * speedScale;
      const vx = Math.sin(angle) * spd;
      const vz = Math.cos(angle) * spd;

      _vec3B.set(vx, vy, vz).normalize();
      mesh.quaternion.setFromUnitVectors(_zAxis, _vec3B);

      const maxLife = 0.22 + Math.random() * 0.26;
      this.sparks.push({
        mesh,
        vx,
        vy,
        vz,
        life: maxLife,
        maxLife,
        baseScale: 0.75 + Math.random() * 0.85,
      });
    }
  }

  private spawnDustPuffs(x: number, y: number, z: number, nx: number, nz: number, count: number, colorHex = 0x94a3b8) {
    const cap = isSoftwareGl ? 18 : 48;
    if (this.puffs.length > cap) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.dustPuffTex,
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.puffGeo, mat);
      mesh.position.set(
        x + nx * 0.08 + (Math.random() - 0.5) * 0.2,
        y + (Math.random() - 0.5) * 0.2,
        z + nz * 0.08 + (Math.random() - 0.5) * 0.2,
      );
      mesh.quaternion.copy(this.camera.quaternion);
      this.fxGroup.add(mesh);

      const maxLife = 0.32 + Math.random() * 0.22;
      this.puffs.push({
        mesh,
        vx: nx * (0.9 + Math.random() * 1.4) + (Math.random() - 0.5) * 1.1,
        vy: 0.65 + Math.random() * 1.0,
        vz: nz * (0.9 + Math.random() * 1.4) + (Math.random() - 0.5) * 1.1,
        life: maxLife,
        maxLife,
        startScale: 0.45 + Math.random() * 0.25,
        endScale: 1.55 + Math.random() * 0.55,
      });
    }
  }

  private spawnContactFlash(x: number, y: number, z: number, colorHex: number, scale = 0.95) {
    if (this.flashes.length > 24) return;
    const mat = new THREE.SpriteMaterial({
      map: this.flashTex,
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    this.fxGroup.add(sprite);
    this.flashes.push({ sprite, life: 0.095, maxLife: 0.095, startScale: scale });
  }

  private spawnImpactDecal(x: number, y: number, z: number, nx: number, nz: number, tintHex = 0xffffff) {
    if (this.decals.length >= MAX_DECALS) {
      const oldest = this.decals.shift()!;
      (oldest.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(oldest.mesh);
    }
    const clampedY = Math.max(0.28, Math.min(1.02, y));
    const mat = new THREE.MeshBasicMaterial({
      map: this.decalTex,
      color: tintHex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = new THREE.Mesh(this.decalGeo, mat);
    mesh.position.set(x + nx * 0.028, clampedY, z + nz * 0.028);
    mesh.lookAt(x + nx * 2, clampedY, z + nz * 2);
    mesh.rotateZ(Math.random() * Math.PI * 2);
    const s = 0.72 + Math.random() * 0.45;
    mesh.scale.setScalar(s);
    this.fxGroup.add(mesh);
    this.decals.push({ mesh });
  }

  private triggerWallImpactFx(hit: WallHit, y: number, incVx: number, incVz: number, colorHex: number, toxic: boolean) {
    // Compute reflected ricochet direction R = V - 2(V·N)N
    const len = Math.hypot(incVx, incVz) || 1;
    const dx = incVx / len;
    const dz = incVz / len;
    const dot = dx * hit.nx + dz * hit.nz;
    const rx = dx - 2 * dot * hit.nx;
    const rz = dz - 2 * dot * hit.nz;
    // Blend reflection with surface normal so grazing shots ricochet dynamically while head-on shots fan wide
    const dirX = rx * 0.55 + hit.nx * 0.45;
    const dirZ = rz * 0.55 + hit.nz * 0.45;

    const px = hit.hitX + hit.nx * 0.06;
    const pz = hit.hitZ + hit.nz * 0.06;
    const sparkColor = toxic ? 0x84cc16 : 0xfbbf24;

    this.spawnSparkShower(px, y, pz, dirX, dirZ, toxic ? sparkColor : colorHex, toxic ? 8 : 11, toxic ? 0.7 : 1.05, 1.15);
    this.spawnDustPuffs(px, y, pz, hit.nx, hit.nz, toxic ? 2 : 3, toxic ? 0x84cc16 : 0x94a3b8);
    this.spawnContactFlash(px, y, pz, toxic ? 0xbef264 : 0xffe8a3, toxic ? 1.1 : 0.92);
    if (hit.isWall) {
      this.spawnImpactDecal(hit.hitX, y, hit.hitZ, hit.nx, hit.nz, toxic ? 0xa3e635 : 0xffffff);
    }

    // Dynamic pooled wall-hit illumination flash
    this.impactLight.color.setHex(toxic ? 0x84cc16 : colorHex);
    this.impactLight.position.set(px + hit.nx * 0.28, y + 0.12, pz + hit.nz * 0.28);
    this.impactLight.intensity = toxic ? 12 : 14;
    this.impactLightTimer = 0.075;
  }

  private ejectShellCasing(x: number, y: number, z: number, yaw: number, weapon: WeaponDef) {
    const cap = isSoftwareGl ? 18 : 42;
    if (this.shells.length >= cap) {
      const oldest = this.shells.shift()!;
      (oldest.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(oldest.mesh);
    }
    const brassHex = weapon.category === 'energy' ? 0x38bdf8 : weapon.projectiles > 1 ? 0xdc2626 : 0xfbbf24;
    const mat = new THREE.MeshStandardMaterial({
      color: brassHex,
      metalness: 0.92,
      roughness: 0.24,
    });
    const mesh = new THREE.Mesh(this.shellGeo, mat);
    // Right-hand ejection vector perpendicular to facing yaw
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const backX = -Math.sin(yaw);
    const backZ = -Math.cos(yaw);
    mesh.position.set(x + rightX * 0.25, y, z + rightZ * 0.25);
    mesh.rotation.set(Math.random() * Math.PI, yaw, Math.PI / 2);
    this.fxGroup.add(mesh);

    const ejectSpd = 2.6 + Math.random() * 1.4;
    this.shells.push({
      mesh,
      vx: rightX * ejectSpd + backX * (0.4 + Math.random() * 0.6),
      vy: 3.0 + Math.random() * 1.3,
      vz: rightZ * ejectSpd + backZ * (0.4 + Math.random() * 0.6),
      rx: (Math.random() - 0.5) * 26,
      ry: (Math.random() - 0.5) * 18,
      rz: (Math.random() - 0.5) * 26,
      life: 1.55,
      maxLife: 1.55,
      bounces: 0,
    });
  }

  private spawnDebrisChunks(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    colorHex: number,
    count: number,
    scaleMul = 1.0,
  ) {
    const cap = isSoftwareGl ? 24 : 56;
    if (this.debris.length > cap) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? colorHex : 0x334155,
        roughness: 0.72,
        metalness: 0.25,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.debrisGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.35,
        y + (Math.random() - 0.5) * 0.35,
        z + (Math.random() - 0.5) * 0.35,
      );
      const baseScale = (0.65 + Math.random() * 0.85) * scaleMul;
      mesh.scale.set(baseScale * (0.7 + Math.random() * 0.6), baseScale, baseScale * (0.7 + Math.random() * 0.6));
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.fxGroup.add(mesh);

      const spd = 2.8 + Math.random() * 5.2;
      const spread = (Math.random() - 0.5) * 1.4;
      const baseAngle = Math.atan2(dirX, dirZ) + spread;
      const maxLife = 0.85 + Math.random() * 0.55;
      this.debris.push({
        mesh,
        vx: Math.sin(baseAngle) * spd,
        vy: 3.2 + Math.random() * 4.4,
        vz: Math.cos(baseAngle) * spd,
        rx: (Math.random() - 0.5) * 18,
        ry: (Math.random() - 0.5) * 18,
        rz: (Math.random() - 0.5) * 18,
        life: maxLife,
        maxLife,
        baseScale,
      });
    }
  }

  private fireActorWeapon(actor: ActorUnit, dirX: number, dirZ: number, weapon: WeaponDef) {
    const dmgMult = actor.isPlayer ? 1 + this.upgrades.damage * 0.1 : 0.72;
    const dmg = Math.round(weapon.baseDamage * dmgMult);
    const baseAngle = Math.atan2(dirX, dirZ);
    const colorHex = new THREE.Color(weapon.accentHex).getHex();
    const muzzleX = actor.x + Math.sin(baseAngle) * 0.92;
    const muzzleZ = actor.z + Math.cos(baseAngle) * 0.92;

    const isCrossbow = weapon.archetype === 'crossbow';
    const isMelee = weapon.category === 'melee';
    const gravity = isMelee ? 0 : isCrossbow ? 5.2 : 2.3;
    const initVy = isMelee ? 0 : isCrossbow ? 1.05 : 0.28;

    for (let i = 0; i < weapon.projectiles; i++) {
      const offset = (i - (weapon.projectiles - 1) / 2) * weapon.spread;
      const a = baseAngle + offset + (Math.random() - 0.5) * weapon.spread * 0.35;
      const speed = isMelee ? 28 : 38;
      const useBolt = weapon.category === 'ranged' || weapon.category === 'energy' || isCrossbow;
      const mesh = new THREE.Mesh(
        useBolt ? this.boltGeo : this.projGeo,
        new THREE.MeshBasicMaterial({
          color: useBolt ? 0xfff7d6 : colorHex,
          transparent: useBolt,
          opacity: useBolt ? 0.96 : 1,
        }),
      );
      mesh.position.set(actor.x + Math.sin(a) * 0.8, 1.15, actor.z + Math.cos(a) * 0.8);
      mesh.rotation.y = a;
      this.fxGroup.add(mesh);
      this.projectiles.push({
        mesh,
        x: mesh.position.x,
        y: mesh.position.y,
        z: mesh.position.z,
        vx: Math.sin(a) * speed,
        vy: initVy,
        vz: Math.cos(a) * speed,
        gravity,
        life: Math.max(0.24, weapon.range / speed),
        damage: dmg,
        fromEnemy: false,
        toxic: false,
        color: colorHex,
      });
    }

    actor.attackSwing = 1.0;

    // Realistic backward weapon recoil impulse on shooter
    if (!isMelee) {
      const recoil = weapon.archetype === 'railgun' ? 3.8 : weapon.projectiles > 1 ? 3.0 : 1.15;
      actor.vx -= dirX * recoil;
      actor.vz -= dirZ * recoil;
      this.spawnContactFlash(muzzleX, 1.18, muzzleZ, colorHex, actor.isPlayer ? 1.05 : 0.72);
      this.spawnSparkShower(muzzleX, 1.16, muzzleZ, dirX, dirZ, colorHex, actor.isPlayer ? 4 : 2, 0.72, 0.52);
      if (actor.isPlayer && !isCrossbow) {
        this.ejectShellCasing(actor.x + Math.sin(baseAngle) * 0.35, 1.24, actor.z + Math.cos(baseAngle) * 0.35, baseAngle, weapon);
      }
    }

    if (actor.isPlayer) {
      soundEngine.playShot(weapon.archetype);
      this.fpRecoil = Math.min(
        1.45,
        this.fpRecoil + (weapon.archetype === 'railgun' ? 1.15 : weapon.projectiles > 1 ? 0.95 : 0.48),
      );
      this.screenShake = Math.max(this.screenShake, weapon.archetype === 'railgun' ? 0.14 : weapon.projectiles > 1 ? 0.1 : 0.06);
      // Dynamic pooled muzzle light illuminating nearby stone & enemies
      this.muzzleLight.color.setHex(colorHex);
      this.muzzleLight.position.set(
        actor.x + Math.sin(baseAngle) * 1.1,
        1.35,
        actor.z + Math.cos(baseAngle) * 1.1,
      );
      this.muzzleLight.intensity = 16;
      this.muzzleLightTimer = 0.065;
    }
  }

  private damageActor(actor: ActorUnit, amount: number) {
    if (actor.infected) return;
    actor.hp = Math.max(0, actor.hp - amount);
    actor.flashTimer = 0.14;
    if (actor.isPlayer) {
      this.damageFlash = 0.6;
      this.screenShake = Math.max(this.screenShake, 0.25);
    }
    if (actor.hp <= 0) {
      if (this.mode === 'SOLO_SURVIVAL') {
        if (actor.isPlayer) this.finishMatch(false, false);
      } else {
        this.infectActor(actor);
      }
    }
  }

  private infectActor(actor: ActorUnit) {
    actor.infected = true;
    actor.hp = actor.maxHp;
    const oldRoot = actor.rig.root;
    disposeObject3D(oldRoot);
    this.entityGroup.remove(oldRoot);
    const newRig = buildSurvivorMesh(actor.color, this.activeWeapon, true, false);
    newRig.root.position.set(actor.x, 0, actor.z);
    this.entityGroup.add(newRig.root);
    actor.rig = newRig;
    this.spawnBurst(actor.x, 1.1, actor.z, 0x84cc16, 16);
    soundEngine.playInfect();

    if (actor.isPlayer) {
      this.applyCameraVisibility();
      this.waveBanner = 'INFECTED! Hunt down the survivors!';
      this.waveBannerTimer = 2.8;
    } else {
      this.waveBanner = `${actor.name} turned infected!`;
      this.waveBannerTimer = 2.0;
    }

    const alive = this.actors.filter((a) => !a.infected).length;
    if (alive === 0) {
      this.finishMatch(false, this.actors[0]?.infected ?? true);
    }
  }

  private damageZombie(
    z: ZombieUnit,
    amount: number,
    idx: number,
    impactDirX = 0,
    impactDirZ = 0,
    knockbackForce = 6.2,
  ) {
    z.hp -= amount;
    z.flashTimer = 0.1;

    // Mass-scaled directional knockback impulse from bullet impact
    const dLen = Math.hypot(impactDirX, impactDirZ);
    if (dLen > 0.01) {
      const scaled = (knockbackForce * Math.min(1.6, 0.65 + amount / 55)) / z.mass;
      z.vx += (impactDirX / dLen) * scaled;
      z.vz += (impactDirZ / dLen) * scaled;
    }

    const impactColor =
      z.kind === 'toxic' ? 0x84cc16 :
      z.kind === 'tank' ? 0x93c5fd :
      z.kind === 'boss' ? 0xf5d076 :
      z.kind === 'event' ? 0x38bdf8 : 0xffdca0;
    this.spawnContactFlash(z.x, 1.02, z.z, impactColor, z.kind === 'boss' ? 1.45 : 0.82);
    if (z.kind === 'tank' || z.kind === 'boss') {
      this.spawnSparkShower(
        z.x, 1.05, z.z, impactDirX, impactDirZ, impactColor,
        z.kind === 'boss' ? 8 : 4, 0.45, 0.9,
      );
      this.spawnDustPuffs(
        z.x, 0.12, z.z, impactDirX, impactDirZ,
        z.kind === 'boss' ? 4 : 2, 0x94a3b8,
      );
    }
    soundEngine.playHit(z.kind === 'tank' || z.kind === 'boss');
    if (z.rig.hpBarFill) {
      const ratio = Math.max(0.01, z.hp / z.maxHp);
      z.rig.hpBarFill.scale.x = ratio;
    }
    if (z.hp <= 0) {
      const coinGain = z.kind === 'boss' ? 180 : z.kind === 'tank' ? 18 : z.kind === 'event' ? 15 : z.kind === 'toxic' ? 12 : 8;
      const xpGain = z.kind === 'boss' ? 260 : z.kind === 'tank' ? 30 : z.kind === 'event' ? 24 : 16;
      this.kills += 1;
      this.coinsEarned += coinGain;
      this.xpEarned += xpGain;
      soundEngine.playCoin();
      const burstColor = z.kind === 'boss' ? 0xf5d076 : z.kind === 'toxic' ? 0x84cc16 : z.kind === 'tank' ? 0x94a3b8 : z.kind === 'event' ? 0x38bdf8 : 0xfbbf24;
      this.spawnBurst(z.x, 1.0, z.z, burstColor, z.kind === 'boss' ? 28 : 11);
      // Tumbling physical debris chunks ejected along bullet trajectory
      const dbColor = z.kind === 'toxic' ? 0x65a30d : z.kind === 'boss' ? 0xd97706 : z.kind === 'tank' ? 0x475569 : 0x52525b;
      this.spawnDebrisChunks(
        z.x,
        1.05,
        z.z,
        impactDirX || Math.random() - 0.5,
        impactDirZ || Math.random() - 0.5,
        dbColor,
        z.kind === 'boss' ? 14 : z.kind === 'tank' ? 8 : 5,
        z.kind === 'boss' ? 1.55 : z.kind === 'tank' ? 1.2 : 0.9,
      );

      if (z.kind === 'tank' || z.kind === 'boss') {
        this.hitstopTimer = z.kind === 'boss' ? 0.08 : 0.032;
        this.screenShake = Math.max(this.screenShake, z.kind === 'boss' ? 0.45 : 0.16);
      }

      if (z.telegraphMesh) {
        z.telegraphMesh.geometry.dispose();
        (z.telegraphMesh.material as THREE.Material).dispose();
        this.fxGroup.remove(z.telegraphMesh);
      }
      disposeObject3D(z.rig.root);
      this.entityGroup.remove(z.rig.root);
      this.zombies.splice(idx, 1);

      if (z.kind === 'boss') {
        this.bossDefeated = true;
        this.finishMatch(true, false);
      }
    }
  }

  private finishMatch(victory: boolean, becameInfected: boolean) {
    if (this.screen === 'GAME_OVER' || this.screen === 'VICTORY') return;
    this.screen = victory ? 'VICTORY' : 'GAME_OVER';
    this.releasePointerLockSafe();
    this.fpViewGroup.visible = false;
    this.keys.clear();
    this.mouseDown = false;
    this.touchFiring = false;
    const durationSec = Math.max(1, Math.round((performance.now() - this.matchStartTime) / 1000));
    this.callbacks.onMatchEnd({
      mode: this.mode,
      victory,
      waveReached: this.wave,
      kills: this.kills,
      coinsEarned: this.coinsEarned + (victory ? 120 : 0),
      xpEarned: this.xpEarned + (victory ? 180 : 0),
      bossDefeated: this.bossDefeated,
      becameInfected,
      bonusWeaponId: this.bossDefeated ? 'cinder_scythe' : undefined,
      durationSec,
    });
  }

  private updateSimulation(dt: number) {
    this.elapsed += dt;

    // Animate drifting motes / forest fireflies gently in all screens
    if (this.dustPoints) {
      this.dustPoints.rotation.y += dt * 0.025;
      this.dustPoints.position.y = Math.sin(this.elapsed * 0.5) * 0.35;
    }

    this.updateWeatherAndTime(dt);

    // Subtle organic flicker on Forest campfire lanterns (amplified at night/fog/storm)
    if (this.currentMap === 'forest' && this.campfireLights.length > 0) {
      for (let i = 0; i < this.campfireLights.length; i++) {
        const base = (i >= 4 ? 14 : 24) * this.currentLanternBoost;
        this.campfireLights[i].intensity =
          base + Math.sin(this.elapsed * 6.2 + i * 2.1) * 2.2 + Math.cos(this.elapsed * 11.4 + i) * 1.1;
      }
    }

    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }

    if (this.impactLightTimer > 0) {
      this.impactLightTimer -= dt;
      if (this.impactLightTimer <= 0) this.impactLight.intensity = 0;
    }

    if (this.waveBannerTimer > 0) this.waveBannerTimer -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.9);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);

    if (this.screen === 'TITLE' || this.screen === 'LOBBY') {
      // Animate animated waterfalls, portal energy rings & Sovereign Zero display
      if (this.lobbyWaterfallTex) {
        this.lobbyWaterfallTex.offset.y -= dt * 0.42;
      }
      for (const p of this.lobbyPortals) {
        if (p.ringOuter) p.ringOuter.rotation.z += dt * 0.35;
        if (p.ringInner) p.ringInner.rotation.z -= dt * 0.65;
        if (p.light) {
          p.light.intensity = 30 + Math.sin(this.elapsed * 2.4 + p.x) * 4.5;
        }
      }

      if (this.screen === 'TITLE') {
        // Wide majestic view framing the moonlit royal fortress & 3 glowing portals
        const sway = Math.sin(this.elapsed * 0.22) * 3.8;
        this.camera.position.set(sway, 4.4 + Math.sin(this.elapsed * 0.45) * 0.25, 9.6);
        this.camera.lookAt(0, 3.6, -9.2);
        if (this.lobbyRig) {
          this.lobbyRig.root.position.set(0, 0.14, 2.0);
          this.lobbyRig.root.rotation.y = Math.PI + Math.sin(this.elapsed * 0.38) * 0.16;
        }
        return;
      }

      // WALKABLE 3D SOCIAL LOBBY (Roblox-style movement + Jump + Portals)
      if (this.lobbyLockedToastCd > 0) this.lobbyLockedToastCd -= dt;

      if (!this.lobbyInputBlocked) {
        if (this.keys.has('KeyQ')) this.lobbyCamYaw += 2.2 * dt;
        const inFwd =
          (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
          this.touchMoveY;
        const inRight =
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
          (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
          this.touchMoveX;

        const moveMag = Math.hypot(inFwd, inRight);
        if (moveMag > 0.05) {
          const nf = inFwd / Math.max(1, moveMag);
          const nr = inRight / Math.max(1, moveMag);
          // Forward vector from camera look direction on XZ plane
          const fx = -Math.sin(this.lobbyCamYaw);
          const fz = -Math.cos(this.lobbyCamYaw);
          const rx = Math.cos(this.lobbyCamYaw);
          const rz = -Math.sin(this.lobbyCamYaw);

          const mx = fx * nf + rx * nr;
          const mz = fz * nf + rz * nr;
          const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
          const speed = isSprinting ? 10.2 : 7.4;
          this.lobbyPlayerX += mx * speed * dt;
          this.lobbyPlayerZ += mz * speed * dt;

          // Clamp inside circular plaza guardrail
          const distFromCenter = Math.hypot(this.lobbyPlayerX, this.lobbyPlayerZ);
          if (distFromCenter > LOBBY_WALK_RADIUS) {
            const s = LOBBY_WALK_RADIUS / distFromCenter;
            this.lobbyPlayerX *= s;
            this.lobbyPlayerZ *= s;
          }

          // Smoothly rotate character toward movement direction
          const targetYaw = Math.atan2(mx, mz);
          const dYaw = Math.atan2(Math.sin(targetYaw - this.lobbyPlayerYaw), Math.cos(targetYaw - this.lobbyPlayerYaw));
          this.lobbyPlayerYaw += dYaw * Math.min(1, dt * 13);
          this.lobbyWalkPhase += dt * (isSprinting ? 15.0 : 11.5);
        } else {
          this.lobbyWalkPhase *= 0.85;
        }

        // Jump physics
        if (this.keys.has('Space') && this.lobbyPlayerY <= 0.001) {
          this.lobbyPlayerVy = 8.0;
        }
      }

      if (this.lobbyPlayerY > 0 || this.lobbyPlayerVy > 0) {
        this.lobbyPlayerVy -= 20.5 * dt;
        this.lobbyPlayerY += this.lobbyPlayerVy * dt;
        if (this.lobbyPlayerY <= 0) {
          this.lobbyPlayerY = 0;
          this.lobbyPlayerVy = 0;
        }
      }

      // Sync local avatar transform & leg/arm stride
      if (this.lobbyRig) {
        this.lobbyRig.root.position.set(this.lobbyPlayerX, this.lobbyPlayerY, this.lobbyPlayerZ);
        this.lobbyRig.root.rotation.y = this.lobbyPlayerYaw;
        const moving = Math.abs(this.lobbyWalkPhase) > 0.1;
        this.lobbyRig.leftLeg.rotation.x = moving ? Math.sin(this.lobbyWalkPhase) * 0.55 : 0;
        this.lobbyRig.rightLeg.rotation.x = moving ? -Math.sin(this.lobbyWalkPhase) * 0.55 : 0;
        this.lobbyRig.leftArm.rotation.x = moving ? -Math.sin(this.lobbyWalkPhase) * 0.4 : 0;
        this.lobbyRig.weaponPivot.traverse((o) => {
          if (o.userData.spinZ) o.rotation.z += o.userData.spinZ * dt;
          if (o.userData.spinX) o.rotation.x += o.userData.spinX * dt;
          if (o.userData.spinY) o.rotation.y += o.userData.spinY * dt;
        });
      }

      // Self speech bubble decay
      if (this.lobbySelfBubbleTimer > 0) {
        this.lobbySelfBubbleTimer -= dt;
        if (this.lobbySelfBubble && this.lobbySelfBubbleTimer < 1.0) {
          (this.lobbySelfBubble.material as THREE.SpriteMaterial).opacity = Math.max(0, this.lobbySelfBubbleTimer);
        }
        if (this.lobbySelfBubbleTimer <= 0 && this.lobbySelfBubble && this.lobbyRig) {
          this.lobbyRig.root.remove(this.lobbySelfBubble);
          (this.lobbySelfBubble.material as THREE.SpriteMaterial).map?.dispose();
          (this.lobbySelfBubble.material as THREE.SpriteMaterial).dispose();
          this.lobbySelfBubble = null;
        }
      }

      // Smoothly interpolate remote real player avatars
      for (const avatar of this.lobbyRemoteAvatars.values()) {
        const dx = avatar.targetX - avatar.x;
        const dz = avatar.targetZ - avatar.z;
        const dist = Math.hypot(dx, dz);
        const lerp = 1 - Math.exp(-8.5 * dt);
        avatar.x += dx * lerp;
        avatar.z += dz * lerp;
        const dyaw = Math.atan2(
          Math.sin(avatar.targetYaw - avatar.yaw),
          Math.cos(avatar.targetYaw - avatar.yaw),
        );
        avatar.yaw += dyaw * lerp;
        avatar.rig.root.position.set(avatar.x, 0, avatar.z);
        avatar.rig.root.rotation.y = avatar.yaw;
        if (dist > 0.08) {
          avatar.walkPhase += dt * 10.5;
          avatar.rig.leftLeg.rotation.x = Math.sin(avatar.walkPhase) * 0.52;
          avatar.rig.rightLeg.rotation.x = -Math.sin(avatar.walkPhase) * 0.52;
        } else {
          avatar.rig.leftLeg.rotation.x *= 0.8;
          avatar.rig.rightLeg.rotation.x *= 0.8;
        }
        if (avatar.bubbleTimer > 0) {
          avatar.bubbleTimer -= dt;
          if (avatar.bubbleSprite && avatar.bubbleTimer < 1.0) {
            (avatar.bubbleSprite.material as THREE.SpriteMaterial).opacity = Math.max(0, avatar.bubbleTimer);
          }
          if (avatar.bubbleTimer <= 0 && avatar.bubbleSprite) {
            avatar.rig.root.remove(avatar.bubbleSprite);
            (avatar.bubbleSprite.material as THREE.SpriteMaterial).map?.dispose();
            (avatar.bubbleSprite.material as THREE.SpriteMaterial).dispose();
            avatar.bubbleSprite = null;
          }
        }
      }

      // Check Portal proximity & auto-warp countdown
      let nearPortal: GameMode | null = null;
      let insideUnlocked: GameMode | null = null;
      for (const p of this.lobbyPortals) {
        const pd = Math.hypot(this.lobbyPlayerX - p.x, this.lobbyPlayerZ - p.z);
        if (pd < 3.25) nearPortal = p.mode;
        if (pd < 1.72) {
          if (p.locked) {
            // Bounce gently off locked Season Event portal
            const bx = (this.lobbyPlayerX - p.x) / Math.max(0.01, pd);
            const bz = (this.lobbyPlayerZ - p.z) / Math.max(0.01, pd);
            this.lobbyPlayerX = p.x + bx * 1.95;
            this.lobbyPlayerZ = p.z + bz * 1.95;
            if (this.lobbyLockedToastCd <= 0) {
              this.lobbyLockedToastCd = 2.0;
              this.callbacks.onLockedPortalHit?.();
            }
          } else {
            insideUnlocked = p.mode;
          }
        }
      }
      this.lobbyNearPortal = nearPortal;
      if (insideUnlocked) {
        if (this.lobbyActivePortal !== insideUnlocked) {
          this.lobbyActivePortal = insideUnlocked;
          this.lobbyPortalCountdown = 0;
        }
        this.lobbyPortalCountdown = Math.min(1, this.lobbyPortalCountdown + dt * 1.45);
        if (this.lobbyPortalCountdown >= 1) {
          this.lobbyPortalCountdown = 0;
          this.lobbyActivePortal = null;
          this.callbacks.onPortalEnter?.(insideUnlocked);
        }
      } else {
        this.lobbyActivePortal = null;
        this.lobbyPortalCountdown = Math.max(0, this.lobbyPortalCountdown - dt * 2.5);
      }

      // Check nearest real player for [T] Trade prompt
      let nearPlayer: LobbyStatusSnapshot['nearPlayer'] = null;
      let bestPd = 4.6;
      for (const avatar of this.lobbyRemoteAvatars.values()) {
        const d = Math.hypot(avatar.x - this.lobbyPlayerX, avatar.z - this.lobbyPlayerZ);
        if (d < bestPd) {
          bestPd = d;
          nearPlayer = {
            userId: avatar.userId,
            displayName: avatar.displayName,
            level: avatar.level,
            exclusiveSerial: avatar.exclusiveSerial,
          };
        }
      }
      this.lobbyNearPlayer = nearPlayer;

      // Majestic low-angle 3rd-person orbit camera framing avatar on blue diamond pad + 3 portals + crown + moon
      const camDist = 7.4;
      const horiz = Math.cos(this.lobbyCamPitch) * camDist;
      const camX = this.lobbyPlayerX + Math.sin(this.lobbyCamYaw) * horiz;
      const camZ = this.lobbyPlayerZ + Math.cos(this.lobbyCamYaw) * horiz;
      const camY = this.lobbyPlayerY + 2.35 + Math.sin(this.lobbyCamPitch) * camDist;
      this.camera.position.lerp(_vec3A.set(camX, camY, camZ), Math.min(1, dt * 10));
      const lookFwdX = -Math.sin(this.lobbyCamYaw) * 3.6;
      const lookFwdZ = -Math.cos(this.lobbyCamYaw) * 3.6;
      this.camera.lookAt(
        this.lobbyPlayerX + lookFwdX,
        this.lobbyPlayerY + 2.85,
        this.lobbyPlayerZ + lookFwdZ,
      );

      // Throttled status push to React HUD
      this.lobbyStatusTimer += dt;
      if (this.lobbyStatusTimer >= 0.1) {
        this.lobbyStatusTimer = 0;
        this.callbacks.onLobbyStatus?.({
          nearPortal: this.lobbyNearPortal,
          portalCountdown: this.lobbyPortalCountdown,
          nearPlayer: this.lobbyNearPlayer,
          playerX: this.lobbyPlayerX,
          playerZ: this.lobbyPlayerZ,
          playerYaw: this.lobbyPlayerYaw,
        });
      }
      return;
    }

    if (this.screen !== 'PLAYING') return;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    const player = this.actors[0];
    if (!player) return;

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammo = this.maxAmmo;
      }
    }

    const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speedBase =
      (player.infected ? 7.9 : 6.8) *
      (1 + this.upgrades.speed * 0.05 + this.activeWeapon.moveBonus) *
      (isSprinting ? 1.38 : 1.0);

    // Keyboard turn fallback in 1st & 3rd person (useful when pointer lock isn't active)
    if (this.cameraMode !== 'second') {
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) this.camYaw += 2.55 * dt;
      if (this.keys.has('ArrowRight')) this.camYaw -= 2.55 * dt;
    } else {
      // Second-person tracks the nearest approaching beast (enemy's reverse-perspective view)
      let targetAngle = Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw));
      let bestD = 20;
      for (const z of this.zombies) {
        const d = Math.hypot(z.x - player.x, z.z - player.z);
        if (d < bestD && d > 1.2) {
          bestD = d;
          targetAngle = Math.atan2(z.x - player.x, z.z - player.z);
        }
      }
      const diff = Math.atan2(
        Math.sin(targetAngle - this.secondCamAngle),
        Math.cos(targetAngle - this.secondCamAngle),
      );
      this.secondCamAngle += diff * (1 - Math.exp(-3.4 * dt));
    }

    const inFwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      this.touchMoveY;
    const inRight =
      (this.keys.has('KeyD') ? 1 : 0) -
      (this.keys.has('KeyA') ? 1 : 0) +
      (this.cameraMode === 'second'
        ? (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0)
        : 0) +
      this.touchMoveX;

    let moveX = 0;
    let moveZ = 0;
    if (this.cameraMode === 'second') {
      const lookFwdX = -Math.sin(this.secondCamAngle);
      const lookFwdZ = -Math.cos(this.secondCamAngle);
      const lookRightX = Math.cos(this.secondCamAngle);
      const lookRightZ = -Math.sin(this.secondCamAngle);
      moveX = lookFwdX * inFwd + lookRightX * inRight;
      moveZ = lookFwdZ * inFwd + lookRightZ * inRight;
    } else {
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const rightX = -Math.cos(this.camYaw);
      const rightZ = Math.sin(this.camYaw);
      moveX = fwdX * inFwd + rightX * inRight;
      moveZ = fwdZ * inFwd + rightZ * inRight;
    }

    const mLen = Math.hypot(moveX, moveZ);
    if (mLen > 1) {
      moveX /= mLen;
      moveZ /= mLen;
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      player.vx = THREE.MathUtils.damp(player.vx, this.dashDirX * 19.5, 10, dt);
      player.vz = THREE.MathUtils.damp(player.vz, this.dashDirZ * 19.5, 10, dt);
    } else {
      const targetVx = moveX * speedBase;
      const targetVz = moveZ * speedBase;
      // Snappy acceleration on start, responsive air control & crisp traction on stop
      const response = player.y > 0.05 ? 9.5 : mLen > 0.08 ? 16.5 : 11.0;
      player.vx = THREE.MathUtils.damp(player.vx, targetVx, response, dt);
      player.vz = THREE.MathUtils.damp(player.vz, targetVz, response, dt);
    }
    player.x += player.vx * dt;
    player.z += player.vz * dt;

    // Vertical Jump & Cover Vault Physics
    const supportY = this.getSupportHeight(player.x, player.z, 0.55, player.y);
    if (player.y > supportY || player.vy > 0) {
      player.vy -= 21.5 * dt;
      player.y += player.vy * dt;
      if (player.y <= supportY) {
        player.y = supportY;
        player.vy = 0;
      }
    } else if (player.y < supportY) {
      player.y = supportY;
      player.vy = 0;
    }

    this.resolveObstaclesWithVelocity(player, 0.55);

    let aimDx = this.cameraMode === 'second' ? this.aimWorldX - player.x : Math.sin(this.camYaw);
    let aimDz = this.cameraMode === 'second' ? this.aimWorldZ - player.z : Math.cos(this.camYaw);
    if (this.touchFiring && this.zombies.length > 0 && !player.infected) {
      let best = this.zombies[0];
      let bd = Infinity;
      for (const z of this.zombies) {
        const d = Math.hypot(z.x - player.x, z.z - player.z);
        if (d < bd) {
          bd = d;
          best = z;
        }
      }
      aimDx = best.x - player.x;
      aimDz = best.z - player.z;
    }
    if (this.cameraMode === 'second') {
      if (Math.hypot(aimDx, aimDz) > 0.1) {
        player.yaw = Math.atan2(aimDx, aimDz);
      }
    } else {
      player.yaw = this.camYaw;
    }

    player.fireCd = Math.max(0, player.fireCd - dt);
    const wantsFire = this.mouseDown || this.keys.has('KeyF') || this.touchFiring;
    if (wantsFire && player.fireCd <= 0) {
      if (player.infected) {
        player.fireCd = 0.55;
        player.attackSwing = 1.0;
        for (const t of this.actors) {
          if (t.isPlayer || t.infected) continue;
          if (Math.hypot(t.x - player.x, t.z - player.z) < 2.2) {
            this.damageActor(t, 28);
            this.coinsEarned += 15;
            soundEngine.playHit(true);
          }
        }
      } else if (!this.reloading) {
        if (this.ammo <= 0) {
          this.triggerReload();
        } else {
          this.ammo -= 1;
          player.fireCd = 1 / this.activeWeapon.fireRate;
          const norm = Math.hypot(aimDx, aimDz) || 1;
          this.fireActorWeapon(player, aimDx / norm, aimDz / norm, this.activeWeapon);
          if (this.ammo <= 0) this.triggerReload();
        }
      }
    }

    for (let i = 1; i < this.actors.length; i++) {
      const a = this.actors[i];
      a.fireCd = Math.max(0, a.fireCd - dt);
      if (a.infected) {
        let target: ActorUnit | null = null;
        let minD = Infinity;
        for (const o of this.actors) {
          if (o.infected) continue;
          const d = Math.hypot(o.x - a.x, o.z - a.z);
          if (d < minD) {
            minD = d;
            target = o;
          }
        }
        if (target) {
          const dx = target.x - a.x;
          const dz = target.z - a.z;
          const d = Math.hypot(dx, dz) || 1;
          a.yaw = Math.atan2(dx, dz);
          if (d > 1.4) {
            a.x += (dx / d) * 4.9 * dt;
            a.z += (dz / d) * 4.9 * dt;
          } else if (a.fireCd <= 0) {
            a.fireCd = 0.9;
            this.damageActor(target, 14);
          }
        }
      } else {
        let targetZ: ZombieUnit | null = null;
        let minD = Infinity;
        for (const z of this.zombies) {
          const d = Math.hypot(z.x - a.x, z.z - a.z);
          if (d < minD) {
            minD = d;
            targetZ = z;
          }
        }
        if (targetZ) {
          const dx = targetZ.x - a.x;
          const dz = targetZ.z - a.z;
          const d = Math.hypot(dx, dz) || 1;
          a.yaw = Math.atan2(dx, dz);
          if (d < 7.2) {
            a.x -= (dx / d) * 4.0 * dt;
            a.z -= (dz / d) * 4.0 * dt;
          } else if (d > 13.5) {
            a.x += (dx / d) * 3.1 * dt;
            a.z += (dz / d) * 3.1 * dt;
          }
          const wMods = resolveZombieWeatherMods(this.weather, this.timeOfDay, this.stormSurgeTimer > 0);
          if (a.fireCd <= 0 && d < wMods.botSightRange) {
            a.fireCd = 0.72;
            this.fireActorWeapon(a, dx / d, dz / d, WEAPON_MAP.patrol_pistol);
          }
        }
      }
      const res = this.resolveObstacles(a.x, a.z, 0.55);
      a.x = res.x;
      a.z = res.z;
    }

    for (const a of this.actors) {
      if (!a.isPlayer) {
        // Decay recoil/shockwave velocities cleanly for bots
        a.vx = THREE.MathUtils.damp(a.vx, 0, 9.5, dt);
        a.vz = THREE.MathUtils.damp(a.vz, 0, 9.5, dt);
        a.x += a.vx * dt;
        a.z += a.vz * dt;
        this.resolveObstaclesWithVelocity(a, 0.55);
      }

      const prevX = a.rig.root.position.x;
      const prevZ = a.rig.root.position.z;
      const moved = Math.hypot(a.x - prevX, a.z - prevZ);
      const speed = moved / Math.max(dt, 0.001);
      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = a.yaw;

      if (moved > 0.008) a.walkPhase += dt * Math.min(16, 4.5 + speed * 1.15);
      const strideAmp = Math.min(0.62, speed * 0.085);
      a.rig.leftLeg.rotation.x = Math.sin(a.walkPhase) * strideAmp;
      a.rig.rightLeg.rotation.x = -Math.sin(a.walkPhase) * strideAmp;

      // Velocity-projected body lean (forward sprint pitch & lateral strafe roll) + vertical stride bob
      const fwdX = Math.sin(a.yaw);
      const fwdZ = Math.cos(a.yaw);
      const rightX = Math.cos(a.yaw);
      const rightZ = -Math.sin(a.yaw);
      const effVx = a.isPlayer ? a.vx : (a.x - prevX) / Math.max(dt, 0.001);
      const effVz = a.isPlayer ? a.vz : (a.z - prevZ) / Math.max(dt, 0.001);
      const fwdVel = effVx * fwdX + effVz * fwdZ;
      const latVel = effVx * rightX + effVz * rightZ;
      const targetLeanX = THREE.MathUtils.clamp(fwdVel * 0.024, -0.22, 0.24) - a.attackSwing * 0.06;
      const targetLeanZ = THREE.MathUtils.clamp(-latVel * 0.026, -0.22, 0.22);
      a.rig.body.rotation.x = THREE.MathUtils.damp(a.rig.body.rotation.x, targetLeanX, 12, dt);
      a.rig.body.rotation.z = THREE.MathUtils.damp(a.rig.body.rotation.z, targetLeanZ, 12, dt);
      a.rig.body.position.y = Math.abs(Math.sin(a.walkPhase)) * Math.min(0.06, speed * 0.007);

      if (a.attackSwing > 0) {
        a.attackSwing = Math.max(0, a.attackSwing - dt * 6.2);
        a.rig.rightArm.rotation.x = -a.attackSwing * 0.42;
      } else {
        a.rig.rightArm.rotation.x = 0;
      }
      a.rig.weaponPivot.traverse((o) => {
        if (o.userData.spinZ) o.rotation.z += o.userData.spinZ * dt;
        if (o.userData.spinX) o.rotation.x += o.userData.spinX * dt;
        if (o.userData.spinY) o.rotation.y += o.userData.spinY * dt;
      });
      if (a.flashTimer > 0) {
        a.flashTimer -= dt;
        for (const m of a.rig.flashMeshes) {
          (m.material as THREE.MeshStandardMaterial).color.setHex(
            a.flashTimer > 0 ? 0xff9999 : a.rig.originalColors.get(m)!.getHex(),
          );
        }
      }
    }

    if (this.zombiesToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.zombies.length < 24) {
        this.spawnZombie();
        this.zombiesToSpawn -= 1;
        this.spawnTimer = Math.max(0.32, 1.15 - this.wave * 0.08);
      }
    } else if (this.zombies.length === 0 && !this.bossDefeated) {
      this.wavePauseTimer += dt;
      if (this.wavePauseTimer > 1.4) {
        this.wavePauseTimer = 0;
        this.beginWave(this.wave + 1);
      }
    }

    const wMods = resolveZombieWeatherMods(this.weather, this.timeOfDay, this.stormSurgeTimer > 0);

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      z.attackCd = Math.max(0, z.attackCd - dt);
      if (z.flashTimer > 0) {
        z.flashTimer -= dt;
        for (const m of z.rig.flashMeshes) {
          (m.material as THREE.MeshStandardMaterial).color.setHex(
            z.flashTimer > 0 ? 0xffffff : z.rig.originalColors.get(m)!.getHex(),
          );
        }
      }

      let target: ActorUnit | null = null;
      let minD = Infinity;
      for (const a of this.actors) {
        if (a.infected) continue;
        const d = Math.hypot(a.x - z.x, a.z - z.z);
        if (d < minD) {
          minD = d;
          target = a;
        }
      }
      if (!target) continue;

      const dx = target.x - z.x;
      const dz = target.z - z.z;
      const d = Math.hypot(dx, dz) || 1;
      z.yaw = Math.atan2(dx, dz);

      if (z.kind === 'boss' || z.kind === 'tank') {
        const isBoss = z.kind === 'boss';
        const warningTime = isBoss ? 1.1 : 0.85;
        const impactRadius = isBoss ? 5.6 : 3.35;
        z.slamTimer -= dt;
        if (z.slamTimer <= warningTime && !z.slamCharging) {
          z.slamCharging = true;
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.4, impactRadius, isBoss ? 32 : 24),
            new THREE.MeshBasicMaterial({
              color: isBoss ? '#f59e0b' : '#93c5fd',
              transparent: true,
              opacity: isBoss ? 0.45 : 0.38,
              side: THREE.DoubleSide,
            }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(z.x, 0.085, z.z);
          this.fxGroup.add(ring);
          z.telegraphMesh = ring;
        }
        if (z.slamCharging && z.telegraphMesh) {
          z.telegraphMesh.position.set(z.x, 0.085, z.z);
        }
        if (z.slamTimer <= 0) {
          z.slamTimer = isBoss ? 5.4 : 4.8;
          z.slamCharging = false;
          if (z.telegraphMesh) {
            z.telegraphMesh.geometry.dispose();
            (z.telegraphMesh.material as THREE.Material).dispose();
            this.fxGroup.remove(z.telegraphMesh);
            z.telegraphMesh = undefined;
          }
          this.spawnBurst(z.x, 0.4, z.z, isBoss ? 0xf5d076 : 0x93c5fd, isBoss ? 22 : 12);
          this.spawnDebrisChunks(
            z.x, 0.35, z.z, 0, 1, isBoss ? 0x475569 : 0x64748b, isBoss ? 10 : 5, isBoss ? 1.15 : 0.72,
          );
          this.spawnDustPuffs(z.x, 0.25, z.z, 0, 1, isBoss ? 8 : 5, 0xd6d3d1);
          this.screenShake = Math.max(this.screenShake, isBoss ? 0.42 : 0.18);
          // Both heavy creatures broadcast a readable ground-impact warning.
          // The boss controls a broad arena; the Brute punishes close crowding.
          for (const a of this.actors) {
            const sx = a.x - z.x;
            const sz = a.z - z.z;
            const sd = Math.hypot(sx, sz);
            if (!a.infected && sd < impactRadius) {
              const force = (1 - sd / impactRadius) * (isBoss ? 18 : 10) + (isBoss ? 6 : 3);
              if (sd > 0.01) {
                a.vx += (sx / sd) * force;
                a.vz += (sz / sd) * force;
              }
              this.damageActor(a, isBoss ? 24 : 15);
            }
          }
          for (const oz of this.zombies) {
            if (oz === z) continue;
            const sx = oz.x - z.x;
            const sz = oz.z - z.z;
            const sd = Math.hypot(sx, sz);
            if (sd > 0.01 && sd < impactRadius + 0.2) {
              const force = ((1 - sd / (impactRadius + 0.2)) * (isBoss ? 14 : 8)) / oz.mass;
              oz.vx += (sx / sd) * force;
              oz.vz += (sz / sd) * force;
            }
          }
        }
      }

      if (z.kind === 'toxic' && d < z.range) {
        if (z.attackCd <= 0) {
          z.attackCd = wMods.toxicCooldown;
          const mesh = new THREE.Mesh(this.projGeo, new THREE.MeshBasicMaterial({ color: 0x84cc16 }));
          mesh.scale.setScalar(1.35);
          mesh.position.set(z.x, 1.3, z.z);
          this.fxGroup.add(mesh);
          // Compute true parabolic lob arc so glob lands accurately on target distance
          const lobSpeed = 10.5;
          const travelT = Math.max(0.28, Math.min(1.25, d / lobSpeed));
          const lobGravity = 13.5;
          const lobVy = (0.25 - 1.3 + 0.5 * lobGravity * travelT * travelT) / travelT;
          this.projectiles.push({
            mesh,
            x: z.x,
            y: 1.3,
            z: z.z,
            vx: (dx / d) * lobSpeed,
            vy: lobVy,
            vz: (dz / d) * lobSpeed,
            gravity: lobGravity,
            life: 1.7,
            damage: Math.round(z.damage * wMods.damageMult),
            fromEnemy: true,
            toxic: true,
            color: 0x84cc16,
          });
        }
      } else if (d > (z.kind === 'boss' ? 2.6 : 1.35)) {
        // Weather-driven speed & stealth ambush behavior
        const inFogStalk = this.weather === 'fog' && d > wMods.aggroRange && z.hp >= z.maxHp;
        const speedMult = inFogStalk
          ? wMods.stalkSpeedMult
          : this.weather === 'fog' && d <= wMods.aggroRange
            ? wMods.ambushSpeedMult
            : wMods.speedMult;
        const effSpeed = z.speed * speedMult;
        const weave =
          wMods.weaveAmp > 0 ? Math.sin(this.elapsed * 3.8 + z.id * 1.7) * wMods.weaveAmp : 0;
        const perpX = -dz / d;
        const perpZ = dx / d;
        z.x += ((dx / d) + perpX * weave) * effSpeed * dt;
        z.z += ((dz / d) + perpZ * weave) * effSpeed * dt;
      } else if (z.attackCd <= 0) {
        z.attackCd = z.kind === 'boss' ? 1.25 : 1.0;
        this.damageActor(target, Math.round(z.damage * wMods.damageMult));
        // Physical lunge push on melee hit
        target.vx += (dx / d) * (z.kind === 'boss' ? 11 : 4.5);
        target.vz += (dz / d) * (z.kind === 'boss' ? 11 : 4.5);
      }

      // Apply knockback & shockwave momentum with ground friction
      z.vx = THREE.MathUtils.damp(z.vx, 0, 8.8, dt);
      z.vz = THREE.MathUtils.damp(z.vz, 0, 8.8, dt);
      z.x += z.vx * dt;
      z.z += z.vz * dt;

      // Soft-elastic mass-weighted creature-to-creature separation
      for (let j = i + 1; j < this.zombies.length; j++) {
        const other = this.zombies[j];
        const sx = z.x - other.x;
        const sz = z.z - other.z;
        const sd = Math.hypot(sx, sz);
        const minSep = z.kind === 'boss' || other.kind === 'boss' ? 2.2 : 1.08;
        if (sd > 0.01 && sd < minSep) {
          const totalMass = z.mass + other.mass;
          const overlap = (minSep - sd) * 0.55;
          const nx = sx / sd;
          const nz = sz / sd;
          z.x += nx * overlap * (other.mass / totalMass);
          z.z += nz * overlap * (other.mass / totalMass);
          other.x -= nx * overlap * (z.mass / totalMass);
          other.z -= nz * overlap * (z.mass / totalMass);
        }
      }

      // Soft-elastic actor-to-creature physical jostling so crowds feel solid
      for (const a of this.actors) {
        const sx = a.x - z.x;
        const sz = a.z - z.z;
        const sd = Math.hypot(sx, sz);
        const minSep = z.kind === 'boss' ? 1.75 : 1.0;
        if (sd > 0.01 && sd < minSep) {
          const nx = sx / sd;
          const nz = sz / sd;
          const push = (minSep - sd) * 0.65;
          a.x += nx * push * 0.7;
          a.z += nz * push * 0.7;
          z.x -= nx * push * (0.3 / z.mass);
          z.z -= nz * push * (0.3 / z.mass);
        }
      }

      this.resolveObstaclesWithVelocity(z, z.kind === 'boss' ? 1.2 : 0.55);
      z.rig.root.position.set(z.x, 0, z.z);
      z.rig.root.rotation.y = z.yaw;
      z.walkPhase += dt * (z.speed * 2.2);
      z.rig.leftLeg.rotation.x = Math.sin(z.walkPhase) * 0.45;
      z.rig.rightLeg.rotation.x = -Math.sin(z.walkPhase) * 0.45;
      // Visible stagger tilt backward when hit by knockback impulse
      const kbMag = Math.hypot(z.vx, z.vz);
      const kbPitch = THREE.MathUtils.clamp(kbMag * 0.045, 0, 0.34);
      z.rig.body.rotation.x = THREE.MathUtils.damp(z.rig.body.rotation.x, -kbPitch, 10, dt);
      z.rig.body.traverse((o) => {
        if (o.userData.spinZ) o.rotation.z += o.userData.spinZ * dt;
        if (o.userData.spinY) o.rotation.y += o.userData.spinY * dt;
      });
      if (z.rig.hpBarFill) {
        z.rig.hpBarFill.parent?.children.forEach((c) => {
          if (c instanceof THREE.Mesh && c.geometry instanceof THREE.PlaneGeometry) {
            c.quaternion.copy(this.camera.quaternion);
          }
        });
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const prevX = p.x;
      const prevZ = p.z;
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, Math.max(0.08, p.y), p.z);

      // Pitch elongated tracer/bolt accurately along its 3D ballistic trajectory
      if (!p.toxic) {
        _vec3B.set(p.vx, p.vy, p.vz).normalize();
        p.mesh.quaternion.setFromUnitVectors(_zAxis, _vec3B);
      }

      const hitGround = p.y <= 0.14;
      let remove = p.life <= 0 || hitGround || Math.abs(p.x) > ARENA_HALF + 2 || Math.abs(p.z) > ARENA_HALF + 2;

      // 1. Check swept collision against cover walls and perimeter curb fences
      if (!remove) {
        const wallHit = this.findWallImpact(prevX, prevZ, p.x, p.z);
        if (wallHit) {
          this.triggerWallImpactFx(wallHit, Math.max(0.28, p.y), p.vx, p.vz, p.color, p.toxic);
          if (p.toxic) {
            this.spawnAcidPool(wallHit.hitX + wallHit.nx * 0.9, wallHit.hitZ + wallHit.nz * 0.9);
          } else {
            this.spawnDebrisChunks(wallHit.hitX, Math.max(0.35, p.y), wallHit.hitZ, wallHit.nx, wallHit.nz, 0x64748b, 2, 0.55);
          }
          remove = true;
        }
      }

      // 2. Check entity hits
      if (!remove) {
        if (p.fromEnemy) {
          for (const a of this.actors) {
            if (!a.infected && Math.hypot(a.x - p.x, a.z - p.z) < 0.85) {
              this.damageActor(a, p.damage);
              this.spawnSparkShower(p.x, Math.max(0.5, p.y), p.z, -p.vx, -p.vz, p.toxic ? 0x84cc16 : 0xf43f5e, 6, 0.8, 1.0);
              this.spawnContactFlash(p.x, Math.max(0.5, p.y), p.z, p.toxic ? 0xbef264 : 0xfca5a5, 0.85);
              if (p.toxic) this.spawnAcidPool(p.x, p.z);
              remove = true;
              break;
            }
          }
        } else {
          for (let j = this.zombies.length - 1; j >= 0; j--) {
            const z = this.zombies[j];
            const hitRad = z.kind === 'boss' ? 2.1 : z.kind === 'tank' ? 1.15 : 0.82;
            if (Math.hypot(z.x - p.x, z.z - p.z) < hitRad) {
              const isArmored = z.kind === 'tank' || z.kind === 'boss';
              const sparkHex = isArmored ? 0xfbbf24 : z.kind === 'toxic' ? 0x84cc16 : p.color;
              this.spawnSparkShower(p.x, Math.max(0.55, p.y), p.z, -p.vx, -p.vz, sparkHex, isArmored ? 10 : 6, isArmored ? 1.05 : 0.85, 1.05);
              this.spawnContactFlash(p.x, Math.max(0.55, p.y), p.z, isArmored ? 0xfff3b0 : sparkHex, isArmored ? 1.1 : 0.8);
              if (isArmored) {
                this.impactLight.color.setHex(0xfbbf24);
                this.impactLight.position.set(p.x, 1.2, p.z);
                this.impactLight.intensity = 13;
                this.impactLightTimer = 0.065;
                this.spawnDebrisChunks(p.x, Math.max(0.6, p.y), p.z, -p.vx, -p.vz, 0x64748b, 2, 0.6);
              }
              this.spawnBurst(p.x, Math.max(0.55, p.y), p.z, p.color, 3);
              this.damageZombie(z, p.damage, j, p.vx, p.vz, isArmored ? 7.8 : 6.2);
              remove = true;
              break;
            }
          }
        }
      } else if (p.toxic) {
        this.spawnAcidPool(p.x, p.z);
        this.spawnSparkShower(p.x, 0.16, p.z, 0, 1, 0x84cc16, 6, 0.65, Math.PI);
      } else if (hitGround || p.life <= 0) {
        // Ground ricochet spark spray when a shot strikes asphalt
        this.spawnSparkShower(p.x, 0.14, p.z, p.vx, p.vz, p.color, 4, 0.62, 0.85);
        this.spawnDustPuffs(p.x, 0.12, p.z, 0, 1, 1, 0x94a3b8);
      }

      if (remove) {
        (p.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    this.toxicWarning = false;
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const pool = this.pools[i];
      pool.life -= dt;
      if (
        player.y < 0.28 &&
        Math.hypot(player.x - pool.x, player.z - pool.z) < pool.radius &&
        !player.infected
      ) {
        this.toxicWarning = true;
        this.damageActor(player, 14 * dt);
      }
      if (pool.life <= 0) {
        pool.mesh.geometry.dispose();
        (pool.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(pool.mesh);
        this.pools.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 12 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.08, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const t = Math.max(0, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(t * 0.9);
      if (pt.life <= 0) {
        (pt.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Update elongated ricochet sparks with gravity, ground bounce, and velocity orientation
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vy -= 21 * dt;
      s.vx *= Math.pow(0.28, dt);
      s.vz *= Math.pow(0.28, dt);
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;

      if (s.mesh.position.y <= 0.05) {
        s.mesh.position.y = 0.05;
        if (s.vy < -1.0) {
          s.vy = -s.vy * 0.46;
          s.vx *= 0.72;
          s.vz *= 0.72;
        } else {
          s.vy = 0;
        }
      }

      const spd = Math.hypot(s.vx, s.vy, s.vz);
      if (spd > 0.15) {
        _vec3B.set(s.vx, s.vy, s.vz).normalize();
        s.mesh.quaternion.setFromUnitVectors(_zAxis, _vec3B);
      }
      const t = Math.max(0, s.life / s.maxLife);
      const streak = Math.min(2.2, Math.max(0.35, spd * 0.16)) * s.baseScale;
      s.mesh.scale.set(t * s.baseScale, t * s.baseScale, streak * t);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = t;

      if (s.life <= 0) {
        (s.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }

    // Update concrete dust puffs
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const pf = this.puffs[i];
      pf.life -= dt;
      pf.mesh.position.x += pf.vx * dt;
      pf.mesh.position.y += pf.vy * dt;
      pf.mesh.position.z += pf.vz * dt;
      pf.mesh.quaternion.copy(this.camera.quaternion);
      const progress = 1 - Math.max(0, pf.life / pf.maxLife);
      const sc = pf.startScale + (pf.endScale - pf.startScale) * progress;
      pf.mesh.scale.setScalar(sc);
      (pf.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.42;

      if (pf.life <= 0) {
        (pf.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(pf.mesh);
        this.puffs.splice(i, 1);
      }
    }

    // Update short contact flash sprites
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      const t = Math.max(0, f.life / f.maxLife);
      f.sprite.scale.setScalar(f.startScale * (0.45 + (1 - t) * 0.85));
      (f.sprite.material as THREE.SpriteMaterial).opacity = t;
      if (f.life <= 0) {
        (f.sprite.material as THREE.Material).dispose();
        this.fxGroup.remove(f.sprite);
        this.flashes.splice(i, 1);
      }
    }

    // Update ejected brass shell casings with gravity, asphalt bounce restitution & spin decay
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      sh.vy -= 18 * dt;
      sh.mesh.position.x += sh.vx * dt;
      sh.mesh.position.y += sh.vy * dt;
      sh.mesh.position.z += sh.vz * dt;
      sh.mesh.rotation.x += sh.rx * dt;
      sh.mesh.rotation.y += sh.ry * dt;
      sh.mesh.rotation.z += sh.rz * dt;

      if (sh.mesh.position.y <= 0.04) {
        sh.mesh.position.y = 0.04;
        if (Math.abs(sh.vy) > 0.7 && sh.bounces < 3) {
          sh.vy = -sh.vy * 0.42;
          sh.vx *= 0.62;
          sh.vz *= 0.62;
          sh.rx *= 0.55;
          sh.ry *= 0.55;
          sh.rz *= 0.55;
          sh.bounces += 1;
        } else {
          sh.vy = 0;
          sh.vx *= Math.pow(0.08, dt);
          sh.vz *= Math.pow(0.08, dt);
          sh.rx *= Math.pow(0.05, dt);
          sh.ry *= Math.pow(0.05, dt);
          sh.rz *= Math.pow(0.05, dt);
        }
      }
      const scaleFade = sh.life < 0.35 ? Math.max(0.01, sh.life / 0.35) : 1;
      sh.mesh.scale.setScalar(scaleFade);

      if (sh.life <= 0) {
        (sh.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(sh.mesh);
        this.shells.splice(i, 1);
      }
    }

    // Update tumbling physics debris chunks with ground bounce, friction & angular damping
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const db = this.debris[i];
      db.life -= dt;
      db.vy -= 22 * dt;
      db.mesh.position.x += db.vx * dt;
      db.mesh.position.y += db.vy * dt;
      db.mesh.position.z += db.vz * dt;
      db.mesh.rotation.x += db.rx * dt;
      db.mesh.rotation.y += db.ry * dt;
      db.mesh.rotation.z += db.rz * dt;

      if (db.mesh.position.y <= 0.08) {
        db.mesh.position.y = 0.08;
        if (db.vy < -1.1) {
          db.vy = -db.vy * 0.36;
          db.vx *= 0.58;
          db.vz *= 0.58;
          db.rx *= 0.5;
          db.ry *= 0.5;
          db.rz *= 0.5;
        } else {
          db.vy = 0;
          db.vx *= Math.pow(0.1, dt);
          db.vz *= Math.pow(0.1, dt);
          db.rx *= Math.pow(0.06, dt);
          db.ry *= Math.pow(0.06, dt);
          db.rz *= Math.pow(0.06, dt);
        }
      }

      const t = Math.max(0, db.life / db.maxLife);
      (db.mesh.material as THREE.MeshStandardMaterial).opacity = t < 0.35 ? t / 0.35 : 1;

      if (db.life <= 0) {
        (db.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(db.mesh);
        this.debris.splice(i, 1);
      }
    }

    const shakeX = (Math.random() - 0.5) * this.screenShake;
    const shakeY = (Math.random() - 0.5) * this.screenShake;

    const playerSpeed = Math.hypot(player.vx, player.vz);
    const sprintFovBonus =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && playerSpeed > 4.0 ? 5.5 : 0;
    const targetFov =
      (this.cameraMode === 'first' ? 72 : this.cameraMode === 'second' ? 56 : 62) + sprintFovBonus;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 9, dt);
      this.camera.updateProjectionMatrix();
    }

    this.fpRecoil = THREE.MathUtils.damp(this.fpRecoil, 0, 14, dt);
    this.fpSwayX = THREE.MathUtils.damp(this.fpSwayX, 0, 10, dt);
    this.fpSwayY = THREE.MathUtils.damp(this.fpSwayY, 0, 10, dt);

    if (this.cameraMode === 'first') {
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const isGrounded = Math.abs(player.vy) < 0.1;
      if (playerSpeed > 0.5 && isGrounded) {
        this.fpBobPhase += dt * Math.min(14, 5.5 + playerSpeed * 1.1);
      }
      const bobY =
        playerSpeed > 0.5 && isGrounded
          ? Math.sin(this.fpBobPhase * 2) * 0.032
          : Math.sin(this.elapsed * 1.8) * 0.008;
      const eyeY = player.y + 1.62 + bobY + shakeY * 0.6;

      this.camera.position.set(player.x + shakeX * 0.35, eyeY, player.z);
      this.camera.lookAt(
        player.x + fwdX * 14 + shakeX * 0.25,
        eyeY + Math.sin(this.camPitch) * 14,
        player.z + fwdZ * 14,
      );

      // Animate FPS weapon viewmodel (bob, recoil kick, sway, reload tilt & spinning halos)
      const isMelee = this.activeWeapon.category === 'melee';
      const bobX = playerSpeed > 0.5 ? Math.cos(this.fpBobPhase) * 0.016 : 0;
      const bobWy = playerSpeed > 0.5 ? Math.abs(Math.sin(this.fpBobPhase)) * 0.018 : 0;
      const reloadTilt = this.reloading ? 0.55 : 0;
      this.fpWeaponPivot.position.set(
        0.31 + bobX + this.fpSwayX,
        -0.27 - bobWy + this.fpSwayY - (this.reloading ? 0.09 : 0),
        -0.46 + (isMelee ? -player.attackSwing * 0.14 : this.fpRecoil * 0.12),
      );
      this.fpWeaponPivot.rotation.set(
        (isMelee ? -player.attackSwing * 0.65 : this.fpRecoil * 0.18) - reloadTilt,
        0.04 + this.fpSwayX * 0.4,
        this.reloading ? -0.35 : -this.fpSwayX * 0.5,
      );
      this.fpWeaponPivot.traverse((o) => {
        if (o.userData.spinZ) o.rotation.z += o.userData.spinZ * dt;
        if (o.userData.spinX) o.rotation.x += o.userData.spinX * dt;
        if (o.userData.spinY) o.rotation.y += o.userData.spinY * dt;
      });
    } else if (this.cameraMode === 'second') {
      // Second-person reverse camera positioned in front / toward nearest beast, looking back at player
      const offX = Math.sin(this.secondCamAngle);
      const offZ = Math.cos(this.secondCamAngle);
      const sideX = Math.cos(this.secondCamAngle) * 0.75;
      const sideZ = -Math.sin(this.secondCamAngle) * 0.75;
      const desiredX = player.x + offX * 7.4 + sideX;
      const desiredZ = player.z + offZ * 7.4 + sideZ;
      const frac = this.clampCameraDistance(player.x, player.z, desiredX, desiredZ);
      const targetCamX = player.x + (desiredX - player.x) * frac + shakeX * 0.6;
      const targetCamZ = player.z + (desiredZ - player.z) * frac;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 6.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, player.y + 3.25 + shakeY, 6.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 6.2, dt);
      this.camera.lookAt(player.x, player.y + 1.32, player.z);
    } else {
      // Third-person over-the-shoulder tactical camera
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const rightX = -Math.cos(this.camYaw);
      const rightZ = Math.sin(this.camYaw);
      const desiredX = player.x - fwdX * 5.2 + rightX * 1.05;
      const desiredZ = player.z - fwdZ * 5.2 + rightZ * 1.05;
      const frac = this.clampCameraDistance(player.x, player.z, desiredX, desiredZ);
      const targetCamX = player.x + (desiredX - player.x) * frac + shakeX * 0.5;
      const targetCamZ = player.z + (desiredZ - player.z) * frac;
      const targetCamY = player.y + Math.max(1.35, 2.75 - this.camPitch * 2.1) + shakeY * 0.6;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 13.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 13.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 13.5, dt);
      this.camera.lookAt(
        player.x + fwdX * 12 + rightX * 0.42,
        player.y + 1.48 + this.camPitch * 7.2,
        player.z + fwdZ * 12 + rightZ * 0.42,
      );
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private spawnAcidPool(x: number, z: number) {
    if (this.pools.length > 6) {
      const old = this.pools.shift()!;
      old.mesh.geometry.dispose();
      (old.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(old.mesh);
    }
    const radius = 2.0;
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 22),
      new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.36, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.065, z);
    this.fxGroup.add(mesh);
    const wMods = resolveZombieWeatherMods(this.weather, this.timeOfDay, this.stormSurgeTimer > 0);
    this.pools.push({ mesh, x, z, radius, life: wMods.poolDuration });
  }

  private emitHud() {
    const player = this.actors[0];
    if (!player) return;
    const boss = this.zombies.find((z) => z.kind === 'boss');
    this.callbacks.onHudUpdate({
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      ammo: this.ammo,
      maxAmmo: this.maxAmmo,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - Math.max(0, this.reloadTimer / this.reloadDuration) : 1,
      dashReady: this.dashCd <= 0,
      dashCooldown: this.dashCd,
      wave: this.wave,
      zombiesRemaining: this.zombies.length + this.zombiesToSpawn,
      coinsEarned: this.coinsEarned,
      xpEarned: this.xpEarned,
      kills: this.kills,
      isInfected: player.infected,
      survivorsAlive: this.actors.filter((a) => !a.infected).length,
      totalPlayers: this.actors.length,
      bossActive: Boolean(boss),
      bossNameAr: CURRENT_SEASON.bossNameAr,
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      waveBanner: this.waveBannerTimer > 0 ? this.waveBanner : '',
      squad: this.actors.map((a) => ({
        id: a.id,
        name: a.name,
        hp: Math.round(a.hp),
        maxHp: a.maxHp,
        infected: a.infected,
        isPlayer: a.isPlayer,
        color: a.color,
      })),
      damageFlash: this.damageFlash,
      toxicWarning: this.toxicWarning,
      cameraMode: this.cameraMode,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      weatherLabel: this.getWeatherLabel(),
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateSimulation(dt);
    if (this.composer && !isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.screen === 'LOBBY') {
      if (this.lobbyInputBlocked) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyE' && this.lobbyNearPortal) {
        this.triggerLobbyPortalEnter();
      }
      if (e.code === 'KeyT' && this.lobbyNearPlayer) {
        this.callbacks.onLobbyPlayerClick?.(this.lobbyNearPlayer.userId);
      }
      this.keys.add(e.code);
      return;
    }

    if (this.screen === 'PLAYING') {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Space') this.triggerJump();
      if (e.code === 'KeyR') this.triggerReload();
      if (e.code === 'KeyE') this.triggerDash();
      if (e.code === 'KeyC' || e.code === 'KeyV') this.cycleCameraMode();
      if (e.code === 'Digit1') this.setCameraMode('first');
      if (e.code === 'Digit2') this.setCameraMode('second');
      if (e.code === 'Digit3') this.setCameraMode('third');
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.screen === 'PLAYING' || this.screen === 'LOBBY') {
      e.preventDefault();
    }
  };

  private onBlur = () => {
    this.keys.clear();
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.touchFiring = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.lastPointerX = null;
    this.lastPointerY = null;
    this.lookTouchId = null;
    this.lobbyDragging = false;
    this.lobbyTouchOrbitId = null;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.screen === 'LOBBY') {
      if (e.pointerType === 'touch') {
        if (this.lobbyTouchOrbitId !== e.pointerId) return;
        const dx = e.clientX - this.lobbyLastPointerX;
        const dy = e.clientY - this.lobbyLastPointerY;
        this.lobbyLastPointerX = e.clientX;
        this.lobbyLastPointerY = e.clientY;
        this.lobbyTouchMoved += Math.abs(dx) + Math.abs(dy);
        this.lobbyCamYaw -= dx * 0.006;
        this.lobbyCamPitch = THREE.MathUtils.clamp(this.lobbyCamPitch + dy * 0.0045, 0.08, 0.85);
        return;
      }
      if (this.lobbyDragging) {
        const dx = e.clientX - this.lobbyLastPointerX;
        const dy = e.clientY - this.lobbyLastPointerY;
        this.lobbyLastPointerX = e.clientX;
        this.lobbyLastPointerY = e.clientY;
        this.lobbyDragMoved += Math.abs(dx) + Math.abs(dy);
        this.lobbyCamYaw -= dx * 0.0052;
        this.lobbyCamPitch = THREE.MathUtils.clamp(this.lobbyCamPitch + dy * 0.004, 0.08, 0.85);
      }
      return;
    }

    if (this.screen !== 'PLAYING') return;

    if (this.cameraMode === 'second') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, this.camera);
      if (_raycaster.ray.intersectPlane(_groundPlane, _vec3A)) {
        this.aimWorldX = _vec3A.x;
        this.aimWorldZ = _vec3A.z;
      }
      return;
    }

    // 1st-person & 3rd-person look controls (pointer lock, fallback mouse hover delta, right-click drag, or right-side touch drag)
    if (e.pointerType === 'touch') {
      if (this.lookTouchId !== e.pointerId) return;
      const dx = e.clientX - this.lookTouchLastX;
      const dy = e.clientY - this.lookTouchLastY;
      this.lookTouchLastX = e.clientX;
      this.lookTouchLastY = e.clientY;
      this.camYaw -= dx * 0.0055;
      const minP = this.cameraMode === 'first' ? -0.45 : -0.32;
      const maxP = this.cameraMode === 'first' ? 0.52 : 0.36;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy * 0.0042, minP, maxP);
      this.fpSwayX = THREE.MathUtils.clamp(-dx * 0.0012, -0.04, 0.04);
      this.fpSwayY = THREE.MathUtils.clamp(dy * 0.001, -0.03, 0.03);
      return;
    }

    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else {
      if (this.lastPointerX !== null && this.lastPointerY !== null) {
        dx = e.clientX - this.lastPointerX;
        dy = e.clientY - this.lastPointerY;
        if (Math.abs(dx) > 90 || Math.abs(dy) > 90) {
          dx = 0;
          dy = 0;
        }
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }

    const sens = document.pointerLockElement === this.renderer.domElement
      ? 0.0028
      : this.rightMouseDown
        ? 0.0068
        : 0.0052;
    this.camYaw -= dx * sens;
    const minP = this.cameraMode === 'first' ? -0.45 : -0.32;
    const maxP = this.cameraMode === 'first' ? 0.52 : 0.36;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy * (sens * 0.72), minP, maxP);
    this.fpSwayX = THREE.MathUtils.clamp(-dx * 0.0009, -0.038, 0.038);
    this.fpSwayY = THREE.MathUtils.clamp(dy * 0.0007, -0.028, 0.028);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.screen === 'LOBBY') {
      soundEngine.unlock();
      if (e.pointerType === 'touch') {
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (e.clientX - rect.left >= rect.width * 0.22) {
          this.lobbyTouchOrbitId = e.pointerId;
          this.lobbyTouchStartX = e.clientX;
          this.lobbyTouchStartY = e.clientY;
          this.lobbyTouchMoved = 0;
          this.lobbyLastPointerX = e.clientX;
          this.lobbyLastPointerY = e.clientY;
        }
        return;
      }
      this.lobbyDragging = true;
      this.lobbyDragMoved = 0;
      this.lobbyLastPointerX = e.clientX;
      this.lobbyLastPointerY = e.clientY;
      return;
    }

    if (this.screen !== 'PLAYING') return;
    if (e.pointerType === 'touch') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (this.cameraMode !== 'second' && e.clientX - rect.left >= rect.width * 0.34) {
        this.lookTouchId = e.pointerId;
        this.lookTouchLastX = e.clientX;
        this.lookTouchLastY = e.clientY;
      }
      return;
    }
    if (e.pointerType === 'mouse' && e.button === 2) {
      this.rightMouseDown = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }
    if (e.pointerType === 'mouse' && e.button === 0) {
      soundEngine.unlock();
      this.mouseDown = true;
      if (this.cameraMode !== 'second' && document.pointerLockElement !== this.renderer.domElement) {
        try {
          const promise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          promise?.catch?.(() => {});
        } catch {
          // fallback mouse-delta aiming remains active
        }
      }
      this.onPointerMove(e);
    }
  };

  private raycastLobbyPlayer(clientX: number, clientY: number) {
    if (this.lobbyRemoteGroup.children.length === 0) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = _raycaster.intersectObjects(this.lobbyRemoteGroup.children, true);
    for (const h of hits) {
      const uid = h.object.userData?.lobbyPlayerId as string | undefined;
      if (uid) {
        this.callbacks.onLobbyPlayerClick?.(uid);
        break;
      }
    }
  }

  private onPointerUp = (e: PointerEvent) => {
    if (this.screen === 'LOBBY') {
      if (e.pointerType === 'touch' && this.lobbyTouchOrbitId === e.pointerId) {
        this.lobbyTouchOrbitId = null;
        if (this.lobbyTouchMoved < 14) {
          this.raycastLobbyPlayer(this.lobbyTouchStartX, this.lobbyTouchStartY);
        }
        return;
      }
      if (this.lobbyDragging) {
        this.lobbyDragging = false;
        if (this.lobbyDragMoved < 8) {
          this.raycastLobbyPlayer(e.clientX, e.clientY);
        }
      }
      return;
    }

    if (e.pointerType === 'touch' && this.lookTouchId === e.pointerId) {
      this.lookTouchId = null;
      return;
    }
    if (e.button === 2) {
      this.rightMouseDown = false;
      return;
    }
    this.mouseDown = false;
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(renderPixelRatio);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(w, h);
    }
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    const el = this.renderer.domElement;
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.clearEntities();
    if (this.lobbySelfBubble) {
      (this.lobbySelfBubble.material as THREE.SpriteMaterial).map?.dispose();
      (this.lobbySelfBubble.material as THREE.SpriteMaterial).dispose();
      this.lobbySelfBubble = null;
    }
    for (const avatar of this.lobbyRemoteAvatars.values()) {
      if (avatar.bubbleSprite) {
        (avatar.bubbleSprite.material as THREE.SpriteMaterial).map?.dispose();
        (avatar.bubbleSprite.material as THREE.SpriteMaterial).dispose();
      }
      (avatar.labelSprite.material as THREE.SpriteMaterial).map?.dispose();
      (avatar.labelSprite.material as THREE.SpriteMaterial).dispose();
    }
    this.lobbyRemoteAvatars.clear();
    while (this.fpWeaponPivot.children.length > 0) {
      const child = this.fpWeaponPivot.children[0];
      disposeObject3D(child);
      this.fpWeaponPivot.remove(child);
    }
    soundEngine.setRainIntensity(0);
    if (this.rainLines) {
      this.rainLines.geometry.dispose();
      (this.rainLines.material as THREE.Material).dispose();
    }
    if (this.fogWisps) {
      this.fogWisps.geometry.dispose();
      const fm = this.fogWisps.material as THREE.PointsMaterial;
      fm.map?.dispose();
      fm.dispose();
    }
    if (this.lightningBolt) {
      this.lightningBolt.geometry.dispose();
      (this.lightningBolt.material as THREE.Material).dispose();
    }
    disposeObject3D(this.arenaGroup);
    disposeObject3D(this.lobbyGroup);
    disposeObject3D(this.lobbyRemoteGroup);
    this.particleGeo.dispose();
    this.sparkGeo.dispose();
    this.projGeo.dispose();
    this.boltGeo.dispose();
    this.decalGeo.dispose();
    this.puffGeo.dispose();
    this.shellGeo.dispose();
    this.debrisGeo.dispose();
    this.flashTex.dispose();
    this.decalTex.dispose();
    this.dustPuffTex.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}


