import * as THREE from 'three';
import type { Rarity, WeaponDef, ZombieKind } from './types';

function createCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  isSrgb = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export interface FloorPbrSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createArenaFloorPbr(
  maxAnisotropy: number,
  theme: 'dawn_zero' | 'halloween' | 'christmas' = 'dawn_zero',
): FloorPbrSet {
  const repeat = 8;
  const map = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const base =
        theme === 'christmas'
          ? '#29374d'
          : theme === 'halloween'
            ? '#241c2c'
            : '#1d2534';
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Large architectural paving slabs with subtle tonal variation
      const step = 128;
      for (let gx = 0; gx < w; gx += step) {
        for (let gy = 0; gy < h; gy += step) {
          const shade = ((gx * 7 + gy * 13) % 3) * 5;
          ctx.fillStyle = `rgba(255,255,255,${0.015 + shade * 0.002})`;
          ctx.fillRect(gx + 3, gy + 3, step - 6, step - 6);

          // Chamfer highlight & shadow edges
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 2;
          ctx.strokeRect(gx + 2, gy + 2, step - 4, step - 4);
        }
      }

      // Fine recessed mortar lines
      ctx.strokeStyle = 'rgba(6, 10, 18, 0.72)';
      ctx.lineWidth = 5;
      for (let i = 0; i <= w; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }

      // Secondary sub-tiles
      ctx.strokeStyle = 'rgba(10, 15, 25, 0.35)';
      ctx.lineWidth = 2;
      for (let i = step / 2; i < w; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }

      // Mineral grain + subtle weathered streaks
      for (let i = 0; i < 1400; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const bright = Math.random() > 0.48;
        ctx.fillStyle = bright
          ? `rgba(220,235,255,${Math.random() * 0.05})`
          : `rgba(0,0,0,${Math.random() * 0.12})`;
        ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
      }
    },
    repeat,
    repeat,
    true,
  );

  // Roughness map: darker = glossier damp stone puddles catching golden lamps
  const roughnessMap = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#c8c8c8'; // mostly matte dry stone (~0.78 roughness)
      ctx.fillRect(0, 0, w, h);

      // Soft organic damp rain puddles reflecting dusk sky & streetlamps
      const puddles = [
        [110, 140, 95],
        [370, 290, 120],
        [240, 420, 80],
        [430, 85, 70],
      ];
      for (const [px, py, r] of puddles) {
        const grad = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
        grad.addColorStop(0, '#363636'); // sleek damp sheen (~0.21 roughness)
        grad.addColorStop(0.65, '#686868');
        grad.addColorStop(1, 'rgba(200,200,200,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rough mortar grooves
      ctx.strokeStyle = '#f0f0f0';
      ctx.lineWidth = 6;
      for (let i = 0; i <= w; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    },
    repeat,
    repeat,
    false,
  );

  const bumpMap = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) {
        const v = 108 + Math.floor(Math.random() * 44);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
      ctx.strokeStyle = '#181818';
      ctx.lineWidth = 6;
      for (let i = 0; i <= w; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
      ctx.strokeStyle = '#505050';
      ctx.lineWidth = 2;
      for (let i = 64; i < w; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    },
    repeat,
    repeat,
    false,
  );

  const aniso = Math.min(maxAnisotropy, 16);
  map.anisotropy = aniso;
  roughnessMap.anisotropy = aniso;
  bumpMap.anisotropy = aniso;

  return { map, roughnessMap, bumpMap };
}

export function createForestFloorPbr(maxAnisotropy: number): FloorPbrSet {
  const repeat = 8;
  const map = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      // Rich twilight pine-forest loam base
      ctx.fillStyle = '#1b2b1e';
      ctx.fillRect(0, 0, w, h);

      // Soft moss & dark soil patches for natural organic variety
      const patches = [
        [90, 120, 110, 'rgba(42, 74, 42, 0.55)'],
        [340, 260, 130, 'rgba(26, 46, 28, 0.6)'],
        [210, 410, 95, 'rgba(64, 52, 34, 0.45)'],
        [430, 90, 85, 'rgba(48, 82, 46, 0.5)'],
        [150, 290, 75, 'rgba(58, 46, 30, 0.4)'],
      ] as const;
      for (const [px, py, r, color] of patches) {
        const g = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(27,43,30,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine pine needles, grass blades & autumn flecks
      for (let i = 0; i < 1800; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const roll = Math.random();
        if (roll < 0.45) {
          ctx.fillStyle = `rgba(60, 108, 58, ${0.18 + Math.random() * 0.25})`;
        } else if (roll < 0.8) {
          ctx.fillStyle = `rgba(38, 30, 20, ${0.22 + Math.random() * 0.28})`;
        } else {
          ctx.fillStyle = `rgba(140, 98, 46, ${0.25 + Math.random() * 0.22})`;
        }
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.random() * Math.PI);
        ctx.fillRect(-3, -1, 6 + Math.random() * 5, 1.8);
        ctx.restore();
      }
    },
    repeat,
    repeat,
    true,
  );

  const roughnessMap = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#dcdcdc'; // natural matte soil & moss (~0.86)
      ctx.fillRect(0, 0, w, h);
      // Damp dew patches catching golden campfire & moonlight
      const dew = [
        [140, 180, 90],
        [390, 320, 110],
        [240, 70, 70],
      ];
      for (const [px, py, r] of dew) {
        const g = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
        g.addColorStop(0, '#6a6a6a');
        g.addColorStop(1, 'rgba(220,220,220,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    repeat,
    repeat,
    false,
  );

  const bumpMap = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#7e7e7e';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2000; i++) {
        const v = 90 + Math.floor(Math.random() * 75);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 4, 2);
      }
    },
    repeat,
    repeat,
    false,
  );

  const aniso = Math.min(maxAnisotropy, 16);
  map.anisotropy = aniso;
  roughnessMap.anisotropy = aniso;
  bumpMap.anisotropy = aniso;
  return { map, roughnessMap, bumpMap };
}

export interface BuildingPbrSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createBuildingFacadePbr(maxAnisotropy: number): BuildingPbrSet {
  const cols = 4;
  const rows = 10;
  const padX = 18;
  const padY = 16;

  const drawWindows = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    mode: 'color' | 'emissive' | 'roughness',
  ) => {
    if (mode === 'color') ctx.fillStyle = '#20293a';
    else if (mode === 'emissive') ctx.fillStyle = '#000000';
    else ctx.fillStyle = '#d8d8d8'; // matte concrete
    ctx.fillRect(0, 0, w, h);

    // Subtle concrete horizontal floor bands
    if (mode === 'color') {
      ctx.fillStyle = '#2c374c';
      for (let y = 0; y < h; y += h / rows) {
        ctx.fillRect(0, y, w, 6);
      }
    }

    const cw = (w - padX * (cols + 1)) / cols;
    const ch = (h - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hash = (r * 31 + c * 17) % 11;
        const lit = hash === 0 || hash === 4 || hash === 7;
        const warm = (r + c * 2) % 3 !== 0;
        const x = padX + c * (cw + padX);
        const y = padY + r * (ch + padY);
        const wh = ch * 0.78;

        if (mode === 'color') {
          ctx.fillStyle = lit
            ? warm
              ? '#f5cf78'
              : '#7dd3fc'
            : '#0f172a';
          ctx.fillRect(x, y, cw, wh);
          // Window sill + mullion divider
          ctx.fillStyle = '#0b101b';
          ctx.fillRect(x + cw * 0.48, y, 2.5, wh);
          ctx.fillStyle = '#3b4860';
          ctx.fillRect(x - 2, y + wh, cw + 4, 3);
        } else if (mode === 'emissive') {
          if (lit) {
            const grad = ctx.createLinearGradient(x, y, x, y + wh);
            grad.addColorStop(0, warm ? '#ffe39a' : '#bae6fd');
            grad.addColorStop(1, warm ? '#c78b30' : '#0284c7');
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, cw, wh);
            // Mullion stays dark
            ctx.fillStyle = '#000000';
            ctx.fillRect(x + cw * 0.48, y, 2.5, wh);
          }
        } else {
          // Glass panes are glossy; walls stay rough
          ctx.fillStyle = '#242424';
          ctx.fillRect(x, y, cw, wh);
        }
      }
    }
  };

  const map = createCanvasTexture(256, 512, (c, w, h) => drawWindows(c, w, h, 'color'), 1, 1, true);
  const emissiveMap = createCanvasTexture(256, 512, (c, w, h) => drawWindows(c, w, h, 'emissive'), 1, 1, true);
  const roughnessMap = createCanvasTexture(256, 512, (c, w, h) => drawWindows(c, w, h, 'roughness'), 1, 1, false);
  const aniso = Math.min(maxAnisotropy, 8);
  map.anisotropy = aniso;
  emissiveMap.anisotropy = aniso;
  roughnessMap.anisotropy = aniso;
  return { map, emissiveMap, roughnessMap };
}

export function createSoftGlowTexture(colorInner = 'rgba(255,220,145,0.9)', colorOuter = 'rgba(255,180,80,0)'): THREE.CanvasTexture {
  return createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, colorInner);
      grad.addColorStop(0.35, colorInner.replace(/0\.\d+\)/, '0.35)'));
      grad.addColorStop(1, colorOuter);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1,
    true,
  );
}

export function createContactShadow(radius = 0.75, opacity = 0.5): THREE.Mesh {
  const tex = createCanvasTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.92)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.4)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

export function createCrosswalkDecal(width: number, depth: number): THREE.Mesh {
  const tex = createCanvasTexture(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
    const stripes = 6;
    const sw = w / (stripes * 2 - 1);
    for (let i = 0; i < stripes; i++) {
      ctx.fillRect(i * sw * 2, 8, sw, h - 16);
    }
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  return m;
}

export function createRarityRing(rarity: Rarity): THREE.Mesh {
  const colorMap: Record<Rarity, string> = {
    common: '#94a3b8',
    rare: '#3b82f6',
    legendary: '#f59e0b',
    mythic: '#f43f5e',
    ultimate: '#a855f7',
    season: '#2dd4bf',
    exclusive: '#fde68a',
  };
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.78, 32),
    new THREE.MeshBasicMaterial({
      color: colorMap[rarity],
      transparent: true,
      opacity: rarity === 'common' ? 0.25 : rarity === 'exclusive' ? 0.75 : 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  return ring;
}

/**
 * High-fidelity multi-part 3D weapon builders with MeshPhysicalMaterial clearcoat & brushed metals.
 */
export function buildWeaponMesh(weapon: WeaponDef): THREE.Group {
  const g = new THREE.Group();
  const primary = new THREE.Color(weapon.accentHex);
  const secondary = new THREE.Color(weapon.secondaryHex);

  const metalMat = new THREE.MeshPhysicalMaterial({
    color: primary,
    roughness: weapon.rarity === 'exclusive' ? 0.16 : 0.24,
    metalness: 0.92,
    clearcoat: weapon.rarity === 'common' ? 0.25 : 0.95,
    clearcoatRoughness: 0.1,
    emissive:
      weapon.rarity === 'exclusive' ||
      weapon.rarity === 'ultimate' ||
      weapon.rarity === 'mythic' ||
      weapon.rarity === 'season'
        ? primary
        : new THREE.Color('#000000'),
    emissiveIntensity:
      weapon.rarity === 'exclusive'
        ? 0.45
        : weapon.rarity === 'ultimate'
          ? 0.65
          : weapon.rarity === 'mythic'
            ? 0.45
            : weapon.rarity === 'season'
              ? 0.35
              : 0,
  });

  const darkMat = new THREE.MeshPhysicalMaterial({
    color: secondary,
    roughness: 0.48,
    metalness: 0.45,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
  });

  const energyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: primary,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });

  switch (weapon.archetype) {
    case 'sovereign': {
      // Museum-grade Sovereign Zero: obsidian-titanium + ivory pearl + brushed champagne gold
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.44, 12), darkMat);
      grip.rotation.x = Math.PI / 2;
      g.add(grip);

      // Gold grip wraps
      for (let i = -1; i <= 1; i++) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.008, 8, 16), metalMat);
        band.position.z = i * 0.11;
        g.add(band);
      }

      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 1), metalMat);
      pommel.position.z = -0.26;
      g.add(pommel);

      // Winged crossguard
      const guardCore = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.085, 0.11), metalMat);
      guardCore.position.z = 0.22;
      g.add(guardCore);

      const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), metalMat);
      wingL.rotation.z = Math.PI / 2 + 0.35;
      wingL.position.set(0.32, 0.04, 0.22);
      g.add(wingL);

      const wingR = wingL.clone();
      wingR.rotation.z = -Math.PI / 2 - 0.35;
      wingR.position.x = -0.32;
      g.add(wingR);

      // Ivory pearl jewel
      const pearl = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.065, 2),
        new THREE.MeshPhysicalMaterial({
          color: '#fffbf0',
          roughness: 0.08,
          metalness: 0.05,
          clearcoat: 1.0,
          emissive: '#fde68a',
          emissiveIntensity: 0.7,
        }),
      );
      pearl.position.z = 0.24;
      g.add(pearl);

      // Fluted obsidian blade with gold beveled edges
      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.036, 0.98), darkMat);
      bladeCore.position.z = 0.73;
      g.add(bladeCore);

      const goldEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.94), metalMat);
      goldEdgeL.position.set(0.068, 0, 0.71);
      g.add(goldEdgeL);
      const goldEdgeR = goldEdgeL.clone();
      goldEdgeR.position.x = -0.068;
      g.add(goldEdgeR);

      // Glowing engraved serial ridge
      const fullerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.042, 0.62), energyMat);
      fullerGlow.position.z = 0.68;
      g.add(fullerGlow);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.3, 4), metalMat);
      tip.rotation.x = Math.PI / 2;
      tip.rotation.y = Math.PI / 4;
      tip.position.z = 1.35;
      g.add(tip);

      // Dual counter-rotating compass halos
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.012, 10, 36),
        new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.8 }),
      );
      halo.position.z = 0.25;
      halo.userData.spinZ = 1.2;
      g.add(halo);

      const innerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.17, 0.008, 8, 24),
        new THREE.MeshBasicMaterial({ color: '#fef3c7', transparent: true, opacity: 0.6 }),
      );
      innerHalo.position.z = 0.25;
      innerHalo.userData.spinX = -1.6;
      g.add(innerHalo);
      break;
    }

    case 'railgun': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.56), darkMat);
      g.add(body);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.98), metalMat);
      railTop.position.set(0, 0.095, 0.46);
      g.add(railTop);
      const railBot = railTop.clone();
      railBot.position.y = -0.065;
      g.add(railBot);
      const plasma = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.88), energyMat);
      plasma.position.set(0, 0.015, 0.52);
      g.add(plasma);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), energyMat);
      core.position.set(0, 0.015, 0.56);
      core.userData.spinZ = 2.8;
      g.add(core);
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 8, 20), metalMat);
      shroud.position.set(0, 0.015, 0.84);
      shroud.userData.spinZ = -1.8;
      g.add(shroud);
      break;
    }

    case 'halberd': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.38, 10), darkMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.3;
      g.add(shaft);
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.48, 4), metalMat);
      spear.rotation.x = Math.PI / 2;
      spear.position.z = 1.12;
      g.add(spear);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.032, 0.16), metalMat);
      wingL.position.set(0.16, 0, 0.88);
      wingL.rotation.y = 0.4;
      g.add(wingL);
      const wingR = wingL.clone();
      wingR.position.x = -0.16;
      wingR.rotation.y = -0.4;
      g.add(wingR);
      const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), energyMat);
      coreGem.position.z = 0.86;
      coreGem.userData.spinY = 2.5;
      g.add(coreGem);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.012, 8, 24),
        new THREE.MeshBasicMaterial({ color: '#fda4af', transparent: true, opacity: 0.78 }),
      );
      ring.position.z = 0.85;
      ring.userData.spinX = 2.1;
      g.add(ring);
      break;
    }

    case 'scythe': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 1.32, 10), darkMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.26;
      g.add(shaft);
      const blade = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 8, 22, Math.PI * 0.92), metalMat);
      blade.position.set(0.3, 0, 0.84);
      blade.rotation.y = Math.PI / 2;
      blade.rotation.z = -0.6;
      g.add(blade);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.014, 6, 22, Math.PI * 0.85), energyMat);
      edge.position.set(0.3, 0, 0.84);
      edge.rotation.y = Math.PI / 2;
      edge.rotation.z = -0.56;
      g.add(edge);
      break;
    }

    case 'glaive': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.15, 10), darkMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.22;
      g.add(shaft);
      const blade = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), metalMat);
      blade.scale.set(0.42, 0.24, 2.6);
      blade.position.z = 0.96;
      g.add(blade);
      const core = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 24), energyMat);
      core.position.z = 0.72;
      core.userData.spinZ = 1.9;
      g.add(core);
      break;
    }

    case 'saw': {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.66), darkMat);
      arm.position.z = 0.25;
      g.add(arm);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.042, 18), metalMat);
      disc.position.z = 0.68;
      disc.userData.spinY = 8.0;
      g.add(disc);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), energyMat);
      hub.position.z = 0.68;
      g.add(hub);
      break;
    }

    case 'crossbow': {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.74), darkMat);
      stock.position.z = 0.22;
      g.add(stock);
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 8, 20, Math.PI * 0.9), metalMat);
      bow.rotation.x = Math.PI / 2;
      bow.rotation.z = -Math.PI * 0.45;
      bow.position.z = 0.56;
      g.add(bow);
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.54, 6), energyMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(0, 0.055, 0.64);
      g.add(bolt);
      break;
    }

    case 'smg':
    case 'carbine':
    case 'pistol': {
      const isLong = weapon.archetype === 'carbine';
      const isSmg = weapon.archetype === 'smg';
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.125, 0.145, isLong ? 0.68 : isSmg ? 0.5 : 0.36),
        darkMat,
      );
      body.position.z = isLong ? 0.22 : 0.14;
      g.add(body);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, isLong ? 0.5 : 0.28), metalMat);
      rail.position.set(0, 0.085, isLong ? 0.2 : 0.14);
      g.add(rail);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, isLong ? 0.44 : 0.24, 12),
        metalMat,
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.025, isLong ? 0.72 : 0.42);
      g.add(barrel);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.24, 0.095), metalMat);
      mag.position.set(0, -0.15, 0.22);
      g.add(mag);
      break;
    }

    default: {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.38, 10), darkMat);
      handle.rotation.x = Math.PI / 2;
      g.add(handle);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), metalMat);
      guard.position.z = 0.18;
      g.add(guard);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(weapon.archetype === 'blade' ? 0.048 : 0.12, weapon.archetype === 'blade' ? 0.2 : 0.12, 0.68),
        metalMat,
      );
      head.position.z = 0.48;
      g.add(head);
      break;
    }
  }

  return g;
}

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Group;
  weaponPivot: THREE.Group;
  flashMeshes: THREE.Mesh[];
  originalColors: Map<THREE.Mesh, THREE.Color>;
  hpBarFill?: THREE.Mesh;
}

export function buildSurvivorMesh(
  shirtHex: string,
  weaponDef: WeaponDef,
  infected = false,
  showRarityRing = true,
): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  root.add(createContactShadow(0.76, 0.52));
  if (showRarityRing && !infected) {
    root.add(createRarityRing(weaponDef.rarity));
  }

  const skinMat = new THREE.MeshStandardMaterial({
    color: infected ? '#6b8e4e' : '#f1c7a4',
    roughness: 0.68,
    metalness: 0.04,
  });
  const shirtMat = new THREE.MeshPhysicalMaterial({
    color: infected ? '#3f5a32' : shirtHex,
    roughness: 0.55,
    metalness: 0.18,
    clearcoat: 0.2,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: infected ? '#1f261b' : '#1b2434',
    roughness: 0.72,
    metalness: 0.18,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: infected ? '#365314' : '#334155',
    roughness: 0.35,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: infected ? '#a3e635' : '#fde68a',
    roughness: 0.2,
    metalness: 0.6,
    emissive: infected ? '#65a30d' : weaponDef.rarity === 'exclusive' ? '#d97706' : '#38bdf8',
    emissiveIntensity: infected ? 1.15 : 0.75,
  });

  // Boots + Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.3), pantMat);
  leftLeg.position.set(-0.17, 0.31, 0);
  leftLeg.castShadow = true;
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.36), armorMat);
  bootL.position.set(0, -0.24, 0.03);
  leftLeg.add(bootL);
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.3), pantMat);
  rightLeg.position.set(0.17, 0.31, 0);
  rightLeg.castShadow = true;
  const bootR = bootL.clone();
  rightLeg.add(bootR);
  body.add(rightLeg);

  // Torso + tactical chest armor + belt + shoulder pads
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.76, 0.4), shirtMat);
  torso.position.y = 1.0;
  torso.castShadow = true;
  body.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.44, 0.46), armorMat);
  vest.position.y = 1.04;
  vest.castShadow = true;
  body.add(vest);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.44), pantMat);
  belt.position.y = 0.72;
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), accentMat);
  buckle.position.set(0, 0.72, 0.22);
  body.add(buckle);

  const padL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.38), armorMat);
  padL.position.set(-0.46, 1.38, 0);
  body.add(padL);
  const padR = padL.clone();
  padR.position.x = 0.46;
  body.add(padR);

  // Tactical backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.22), armorMat);
  pack.position.set(0, 1.02, -0.27);
  pack.castShadow = true;
  body.add(pack);

  const packStrip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.04), accentMat);
  packStrip.position.set(0, 1.15, -0.39);
  body.add(packStrip);

  // Head + tactical visor + layered hair/helmet
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.18, 0.56),
    infected ? accentMat : new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.52, metalness: 0.3 }),
  );
  hair.position.y = 1.92;
  body.add(hair);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.09), accentMat);
  visor.position.set(0, 1.68, 0.25);
  body.add(visor);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.66, 0.26), shirtMat);
  leftArm.position.set(-0.5, 1.02, infected ? 0.18 : 0);
  leftArm.rotation.x = infected ? -1.1 : 0;
  leftArm.castShadow = true;
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.5, 1.24, 0);
  const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.26), shirtMat);
  rMesh.position.set(0, -0.18, 0.12);
  rMesh.rotation.x = -0.95;
  rMesh.castShadow = true;
  rightArm.add(rMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.2, 0.44);
  if (!infected) {
    weaponPivot.add(buildWeaponMesh(weaponDef));
  }
  rightArm.add(weaponPivot);
  body.add(rightArm);

  const flashMeshes: THREE.Mesh[] = [];
  const originalColors = new Map<THREE.Mesh, THREE.Color>();
  body.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      flashMeshes.push(obj);
      originalColors.set(obj, obj.material.color.clone());
    }
  });

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, weaponPivot, flashMeshes, originalColors };
}

export function buildZombieMesh(
  kind: ZombieKind,
  eventTheme: 'dawn_zero' | 'halloween' | 'christmas' = 'dawn_zero',
): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scale = kind === 'boss' ? 2.5 : kind === 'tank' ? 1.5 : kind === 'toxic' ? 1.08 : kind === 'event' ? 1.14 : 1.0;
  body.scale.setScalar(scale);
  root.add(createContactShadow(0.72 * scale, kind === 'boss' ? 0.64 : 0.45));

  const skinColor =
    kind === 'toxic'
      ? '#65a30d'
      : kind === 'tank'
        ? '#5b2128'
        : kind === 'boss'
          ? eventTheme === 'christmas'
            ? '#1e3a5f'
            : eventTheme === 'halloween'
              ? '#431407'
              : '#191614'
          : kind === 'event'
            ? eventTheme === 'christmas'
              ? '#38bdf8'
              : eventTheme === 'halloween'
                ? '#ea580c'
                : '#b45309'
            : '#5f7d4f';

  const clothColor =
    kind === 'toxic'
      ? '#1a2e05'
      : kind === 'tank'
        ? '#242429'
        : kind === 'boss'
          ? '#0c0a09'
          : kind === 'event'
            ? '#292524'
            : '#334155';

  const eyeColor =
    kind === 'toxic'
      ? '#a3e635'
      : kind === 'tank'
        ? '#ef4444'
        : kind === 'boss'
          ? '#fde68a'
          : kind === 'event'
            ? eventTheme === 'christmas'
              ? '#e0f2fe'
              : eventTheme === 'halloween'
                ? '#fdba74'
                : '#f5d076'
            : '#e2e8f0';

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: kind === 'boss' ? 0.38 : kind === 'toxic' ? 0.56 : 0.74,
    metalness: kind === 'boss' ? 0.52 : 0.06,
    clearcoat: kind === 'toxic' ? 0.28 : kind === 'boss' ? 0.34 : 0.08,
    clearcoatRoughness: kind === 'toxic' ? 0.32 : 0.58,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    roughness: kind === 'tank' || kind === 'boss' ? 0.36 : 0.78,
    metalness: kind === 'tank' || kind === 'boss' ? 0.78 : 0.1,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColor,
    emissive: eyeColor,
    emissiveIntensity: kind === 'boss' || kind === 'toxic' ? 1.8 : 1.25,
    roughness: 0.15,
  });

  // Small, readable anatomy details keep the block-built silhouette while making
  // each creature feel less like a recoloured mannequin.
  const boneMat = new THREE.MeshStandardMaterial({
    color: kind === 'boss' ? '#d6c39a' : '#b9b49d',
    roughness: 0.82,
  });
  const shadowMat = new THREE.MeshStandardMaterial({
    color: '#11151b',
    roughness: 0.92,
  });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 0.28), clothMat);
  leftLeg.position.set(-0.18, 0.3, 0);
  leftLeg.castShadow = true;
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 0.28), clothMat);
  rightLeg.position.set(0.18, 0.3, 0);
  rightLeg.castShadow = true;
  body.add(rightLeg);

  const torsoW = kind === 'tank' || kind === 'boss' ? 0.94 : 0.68;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.76, 0.44), clothMat);
  torso.position.y = 0.98;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), skinMat);
  head.position.set(0, 1.64, kind === 'toxic' ? 0.1 : 0);
  head.castShadow = true;
  body.add(head);

  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), eyeMat);
  eyes.position.set(0, 1.66, kind === 'toxic' ? 0.35 : 0.25);
  body.add(eyes);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.085, 0.12), shadowMat);
  brow.position.set(0, 1.78, 0.27);
  brow.rotation.z = kind === 'boss' ? 0 : 0.035;
  body.add(brow);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.14, 0.24), boneMat);
  jaw.position.set(0, 1.39, 0.2);
  body.add(jaw);
  const fangGeometry = new THREE.ConeGeometry(0.035, 0.11, 5);
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(fangGeometry, boneMat);
    fang.position.set(side * 0.095, 1.43, 0.315);
    fang.rotation.x = Math.PI;
    body.add(fang);
  }

  if (kind === 'toxic') {
    const tankL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 12), eyeMat);
    tankL.position.set(-0.17, 1.12, -0.29);
    body.add(tankL);
    const tankR = tankL.clone();
    tankR.position.x = 0.17;
    body.add(tankR);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 16), eyeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.4, 0.08);
    body.add(collar);
    const sacGeo = new THREE.SphereGeometry(0.14, 10, 8);
    for (const side of [-1, 1]) {
      const sac = new THREE.Mesh(sacGeo, eyeMat);
      sac.scale.set(1, 1.2, 0.82);
      sac.position.set(side * 0.38, 1.18, -0.06);
      body.add(sac);
    }
    const respirator = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.12), clothMat);
    respirator.position.set(0, 1.5, 0.34);
    body.add(respirator);
  } else if (kind === 'tank') {
    const steel = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.85, roughness: 0.28 });
    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.5), steel);
    pauldronL.position.set(-0.58, 1.28, 0);
    pauldronL.castShadow = true;
    body.add(pauldronL);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.58;
    body.add(pauldronR);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), eyeMat);
    core.position.set(0, 1.04, 0.25);
    core.userData.spinZ = 1.6;
    body.add(core);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.38, 0.13), steel);
    chestPlate.position.set(0, 1.02, 0.29);
    chestPlate.castShadow = true;
    body.add(chestPlate);
    const rivetMat = new THREE.MeshStandardMaterial({ color: '#d2b77b', metalness: 0.82, roughness: 0.3 });
    const rivetGeo = new THREE.SphereGeometry(0.045, 8, 6);
    for (const side of [-1, 1]) {
      const rivet = new THREE.Mesh(rivetGeo, rivetMat);
      rivet.position.set(side * 0.27, 1.03, 0.37);
      body.add(rivet);
    }
  } else if (kind === 'boss') {
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: '#f5d076',
      metalness: 0.96,
      roughness: 0.18,
      clearcoat: 1.0,
    });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.25, 0.26, 6), goldMat);
    crown.position.set(0, 2.0, 0);
    body.add(crown);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.028, 10, 32),
      eyeMat,
    );
    halo.position.set(0, 1.68, -0.34);
    halo.userData.spinZ = 1.1;
    body.add(halo);
    const pauldronL = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
    pauldronL.position.set(-0.72, 1.4, 0);
    pauldronL.userData.spinY = 1.7;
    body.add(pauldronL);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.72;
    body.add(pauldronR);
    const hornGeo = new THREE.ConeGeometry(0.16, 0.48, 6);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, goldMat);
      horn.position.set(side * 0.31, 2.18, -0.02);
      horn.rotation.z = side * -0.42;
      body.add(horn);
    }
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), eyeMat);
    chestCore.position.set(0, 1.06, 0.29);
    chestCore.userData.spinZ = 2.4;
    body.add(chestCore);
  } else if (kind === 'event') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.028, 8, 22),
      eyeMat,
    );
    halo.position.set(0, 1.68, -0.22);
    halo.userData.spinZ = 2.8;
    body.add(halo);
    const shardGeo = new THREE.OctahedronGeometry(0.17, 0);
    for (const side of [-1, 1]) {
      const shard = new THREE.Mesh(shardGeo, eyeMat);
      shard.position.set(side * 0.43, 1.42, -0.04);
      shard.rotation.set(side * 0.35, 0, side * -0.28);
      body.add(shard);
    }
  }

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), skinMat);
  leftArm.position.set(-(torsoW * 0.5 + 0.14), 1.16, 0.22);
  leftArm.rotation.x = -1.25;
  leftArm.castShadow = true;
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(torsoW * 0.5 + 0.14, 1.16, 0.22);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.24), skinMat);
  rArmMesh.rotation.x = -1.25;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  body.add(rightArm);

  const weaponPivot = new THREE.Group();
  rightArm.add(weaponPivot);

  let hpBarFill: THREE.Mesh | undefined;
  if (kind === 'tank' || kind === 'boss') {
    const bw = kind === 'boss' ? 1.9 : 1.05;
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(bw, 0.15),
      new THREE.MeshBasicMaterial({ color: '#09090b', side: THREE.DoubleSide }),
    );
    bg.position.set(0, 2.42 * scale, 0);
    root.add(bg);
    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(bw - 0.06, 0.1),
      new THREE.MeshBasicMaterial({ color: kind === 'boss' ? '#f5d076' : '#ef4444', side: THREE.DoubleSide }),
    );
    hpBarFill.position.set(0, 2.42 * scale, 0.01);
    root.add(hpBarFill);
  }

  const flashMeshes: THREE.Mesh[] = [];
  const originalColors = new Map<THREE.Mesh, THREE.Color>();
  body.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      flashMeshes.push(obj);
      originalColors.set(obj, obj.material.color.clone());
    }
  });

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, weaponPivot, flashMeshes, originalColors, hpBarFill };
}

export function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => {
          if (m.map) m.map.dispose();
          if ('roughnessMap' in m && m.roughnessMap) (m.roughnessMap as THREE.Texture).dispose();
          if ('bumpMap' in m && m.bumpMap) (m.bumpMap as THREE.Texture).dispose();
          if ('emissiveMap' in m && m.emissiveMap) (m.emissiveMap as THREE.Texture).dispose();
          m.dispose();
        });
      } else if (child.material) {
        const m = child.material as THREE.MeshStandardMaterial;
        m.map?.dispose();
        m.roughnessMap?.dispose();
        m.bumpMap?.dispose();
        m.emissiveMap?.dispose();
        m.dispose();
      }
    }
  });
}
