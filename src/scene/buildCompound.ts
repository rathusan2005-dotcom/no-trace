import * as THREE from 'three';
import { extractCompoundColliders } from '../game/collision';
import type {
  AABBCollider,
  CompoundData,
  CutawayLayer,
  LockedDoorDef,
  PropDef,
  RampDef,
  SlabDef,
  WallDef,
} from '../types/compound';

export interface CutawayFadeEntry {
  object: THREE.Object3D;
  material: THREE.Material;
  baseOpacity: number;
  baseCastShadow: boolean;
}

export interface BuildingCutawayRuntime {
  buildingId: string;
  roof: CutawayFadeEntry[];
  upperFloor: CutawayFadeEntry[];
  lightsUpper: { light: THREE.PointLight; baseIntensity: number }[];
  currentRoofOpacity: number;
  currentUpperOpacity: number;
}

export interface BuiltCompoundScene {
  root: THREE.Group;
  colliders: AABBCollider[];
  cutaways: Map<string, BuildingCutawayRuntime>;
  setCutawayOpacity(buildingId: string, roofOpacity: number, upperOpacity: number): void;
  setDoorUnlocked(doorId: string, unlocked: boolean): void;
}

interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture | null;
  asphaltRoughness: THREE.CanvasTexture | null;
  corrugatedBump: THREE.CanvasTexture | null;
  fenceAlpha: THREE.CanvasTexture | null;
  contactShadow: THREE.CanvasTexture | null;
}

function createProceduralTextures(): ProceduralTextures {
  if (typeof document === 'undefined') {
    return {
      asphaltMap: null,
      asphaltRoughness: null,
      corrugatedBump: null,
      fenceAlpha: null,
      contactShadow: null,
    };
  }

  // 1. Gritty dockyard concrete/asphalt with joint seams and subtle cracks
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d');
  if (actx) {
    actx.fillStyle = '#334450';
    actx.fillRect(0, 0, 512, 512);

    // Subtle concrete slab patchwork
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        const shade = 48 + ((x * 7 + y * 13) % 12);
        actx.fillStyle = `rgb(${shade}, ${shade + 14}, ${shade + 22})`;
        actx.fillRect(x + 2, y + 2, 124, 124);
      }
    }

    // Fine mineral grit
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 4200; i++) {
      const gx = rand() * 512;
      const gy = rand() * 512;
      const light = rand() > 0.5;
      actx.fillStyle = light ? 'rgba(180,205,220,0.045)' : 'rgba(6,10,14,0.12)';
      actx.fillRect(gx, gy, 2, 2);
    }

    // Crisp concrete expansion joints
    actx.strokeStyle = 'rgba(8, 13, 18, 0.55)';
    actx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      actx.beginPath();
      actx.moveTo(i, 0);
      actx.lineTo(i, 512);
      actx.stroke();
      actx.beginPath();
      actx.moveTo(0, i);
      actx.lineTo(512, i);
      actx.stroke();
    }

    // Subtle noir asphalt cracks
    actx.strokeStyle = 'rgba(7, 10, 14, 0.45)';
    actx.lineWidth = 1.2;
    for (let c = 0; c < 6; c++) {
      let cx = rand() * 512;
      let cy = rand() * 512;
      actx.beginPath();
      actx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rand() - 0.5) * 48;
        cy += (rand() - 0.5) * 48;
        actx.lineTo(cx, cy);
      }
      actx.stroke();
    }
  }
  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(9, 8);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;

  // 1b. Subtle weathered concrete roughness variation (0.58-0.88 organic damp mottle, zero donut rings)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d');
  if (rctx) {
    rctx.fillStyle = 'rgb(208,208,208)';
    rctx.fillRect(0, 0, 512, 512);

    let rseed = 4242;
    const rrand = () => {
      rseed = (rseed * 16807) % 2147483647;
      return (rseed - 1) / 2147483646;
    };

    // Soft overlapping irregular concrete wear & damp patches (subtle 0.60..0.86 roughness range)
    for (let i = 0; i < 42; i++) {
      const px = rrand() * 512;
      const py = rrand() * 512;
      const rad = 28 + rrand() * 68;
      const shade = Math.round(154 + rrand() * 54);
      const grad = rctx.createRadialGradient(px, py, 0, px, py, rad);
      grad.addColorStop(0, `rgba(${shade},${shade},${shade},0.32)`);
      grad.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
      rctx.fillStyle = grad;
      rctx.beginPath();
      rctx.arc(px, py, rad, 0, Math.PI * 2);
      rctx.fill();
    }

    // Fine mineral roughness grain matching concrete slabs
    for (let i = 0; i < 3200; i++) {
      const gx = rrand() * 512;
      const gy = rrand() * 512;
      const v = rrand() > 0.5 ? 232 : 162;
      rctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
      rctx.fillRect(gx, gy, 3, 3);
    }
  }
  const asphaltRoughness = new THREE.CanvasTexture(roughCanvas);
  asphaltRoughness.wrapS = THREE.RepeatWrapping;
  asphaltRoughness.wrapT = THREE.RepeatWrapping;
  asphaltRoughness.repeat.set(9, 8);

  // 2. Corrugated shipping-container & warehouse sheet metal ribs
  const corrCanvas = document.createElement('canvas');
  corrCanvas.width = 256;
  corrCanvas.height = 64;
  const cctx = corrCanvas.getContext('2d');
  if (cctx) {
    for (let x = 0; x < 256; x++) {
      const wave = 0.5 + 0.5 * Math.sin((x / 256) * Math.PI * 2 * 18);
      const val = Math.round(65 + wave * 175);
      cctx.fillStyle = `rgb(${val},${val},${val})`;
      cctx.fillRect(x, 0, 1, 64);
    }
  }
  const corrugatedBump = new THREE.CanvasTexture(corrCanvas);
  corrugatedBump.wrapS = THREE.RepeatWrapping;
  corrugatedBump.wrapT = THREE.RepeatWrapping;
  corrugatedBump.repeat.set(2, 1);

  // 3. Chain-link perimeter wire texture
  const fenceCanvas = document.createElement('canvas');
  fenceCanvas.width = 64;
  fenceCanvas.height = 64;
  const fctx = fenceCanvas.getContext('2d');
  if (fctx) {
    fctx.fillStyle = '#000000';
    fctx.fillRect(0, 0, 64, 64);
    fctx.strokeStyle = '#ffffff';
    fctx.lineWidth = 3;
    for (let i = -64; i <= 128; i += 16) {
      fctx.beginPath();
      fctx.moveTo(i, 0);
      fctx.lineTo(i + 64, 64);
      fctx.stroke();
      fctx.beginPath();
      fctx.moveTo(i + 64, 0);
      fctx.lineTo(i, 64);
      fctx.stroke();
    }
    // Top rail & bottom bar
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, 64, 5);
    fctx.fillRect(0, 56, 64, 8);
  }
  const fenceAlpha = new THREE.CanvasTexture(fenceCanvas);
  fenceAlpha.wrapS = THREE.RepeatWrapping;
  fenceAlpha.wrapT = THREE.RepeatWrapping;
  fenceAlpha.repeat.set(6, 2);

  // 4. Soft radial contact shadow decal to ground vehicles, crates, and containers
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d');
  if (sctx) {
    const grad = sctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    grad.addColorStop(0, 'rgba(3, 6, 10, 0.72)');
    grad.addColorStop(0.65, 'rgba(3, 6, 10, 0.36)');
    grad.addColorStop(1, 'rgba(3, 6, 10, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
  }
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  return { asphaltMap, asphaltRoughness, corrugatedBump, fenceAlpha, contactShadow };
}

export function buildCompoundScene(compound: CompoundData): BuiltCompoundScene {
  const root = new THREE.Group();
  root.name = `compound-${compound.id}`;

  const textures = createProceduralTextures();
  const colliders: AABBCollider[] = extractCompoundColliders(compound);
  const cutaways = new Map<string, BuildingCutawayRuntime>();

  for (const b of compound.buildings) {
    cutaways.set(b.id, {
      buildingId: b.id,
      roof: [],
      upperFloor: [],
      lightsUpper: [],
      currentRoofOpacity: 1,
      currentUpperOpacity: 1,
    });
  }

  const registerCutaway = (
    object: THREE.Object3D,
    material: THREE.Material,
    buildingId?: string,
    layer?: CutawayLayer,
    baseOpacity = 1,
  ) => {
    if (!buildingId || !layer) return;
    const runtime = cutaways.get(buildingId);
    if (!runtime) return;
    material.transparent = true;
    const entry: CutawayFadeEntry = {
      object,
      material,
      baseOpacity,
      baseCastShadow: object.castShadow,
    };
    if (layer === 'roof') {
      runtime.roof.push(entry);
    } else {
      runtime.upperFloor.push(entry);
    }
  };

  const addInkEdges = (
    mesh: THREE.Mesh,
    buildingId?: string,
    layer?: CutawayLayer,
    opacity = 0.85,
  ) => {
    const edges = new THREE.EdgesGeometry(mesh.geometry, 24);
    const mat = new THREE.LineBasicMaterial({
      color: 0x06090d,
      transparent: true,
      opacity,
    });
    const lines = new THREE.LineSegments(edges, mat);
    mesh.add(lines);
    registerCutaway(lines, mat, buildingId, layer, opacity);
  };

  // --- GROUND & WAREHOUSE INTERIOR FLOOR ---
  const groundW = compound.bounds.maxX - compound.bounds.minX + 26;
  const groundD = compound.bounds.maxZ - compound.bounds.minZ + 26;
  const centerX = (compound.bounds.minX + compound.bounds.maxX) / 2;
  const centerZ = (compound.bounds.minZ + compound.bounds.maxZ) / 2;

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xb6c8d4,
    ...(textures.asphaltMap ? { map: textures.asphaltMap } : {}),
    ...(textures.asphaltRoughness
      ? { roughnessMap: textures.asphaltRoughness, roughness: 1.0 }
      : { roughness: 0.78 }),
    metalness: 0.14,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundW, groundD), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(centerX, 0, centerZ);
  ground.receiveShadow = true;
  root.add(ground);

  // Subtle exterior dockyard painted bay stripes & interior warehouse floor pad
  for (const building of compound.buildings) {
    const fp = building.footprint;
    const bw = fp.maxX - fp.minX;
    const bd = fp.maxZ - fp.minZ;
    const interiorFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(bw, bd),
      new THREE.MeshStandardMaterial({
        color: 0x202a32,
        roughness: 0.72,
        metalness: 0.12,
      }),
    );
    interiorFloor.rotation.x = -Math.PI / 2;
    interiorFloor.position.set((fp.minX + fp.maxX) / 2, 0.015, (fp.minZ + fp.maxZ) / 2);
    interiorFloor.receiveShadow = true;
    root.add(interiorFloor);
  }

  // Subtle amber safety stripes flanking warehouse main bay door (x=6.5..10.5, z=4)
  const bayStripe = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.35),
    new THREE.MeshStandardMaterial({ color: 0xb57c2b, roughness: 0.85 }),
  );
  bayStripe.rotation.x = -Math.PI / 2;
  bayStripe.position.set(8.5, 0.02, 4.35);
  bayStripe.receiveShadow = true;
  root.add(bayStripe);

  // Half-open warehouse roll-up shutter header above main bay (05 inspo vibe)
  const shutterHeader = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.9, 0.35),
    new THREE.MeshStandardMaterial({
      color: 0x455561,
      ...(textures.corrugatedBump ? { bumpMap: textures.corrugatedBump, bumpScale: 0.05 } : {}),
      roughness: 0.65,
      metalness: 0.35,
    }),
  );
  shutterHeader.position.set(8.5, 3.05, 4.0);
  shutterHeader.castShadow = true;
  addInkEdges(shutterHeader);
  root.add(shutterHeader);

  // --- WALLS & PERIMETER FENCES ---
  const buildWall = (w: WallDef) => {
    const baseY = w.y ?? 0;
    const isFence = w.id.startsWith('fence-');

    if (isFence) {
      // Concrete Jersey base + semi-transparent chain-link upper mesh
      const baseHeight = 0.65;
      const baseMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w.width, baseHeight, w.depth),
        new THREE.MeshStandardMaterial({
          color: 0x34404a,
          roughness: 0.9,
          metalness: 0.05,
        }),
      );
      baseMesh.position.set(w.x, baseY + baseHeight / 2, w.z);
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      addInkEdges(baseMesh);
      root.add(baseMesh);

      const wireHeight = Math.max(0.5, w.height - baseHeight);
      const wireMat = new THREE.MeshStandardMaterial({
        color: 0x5c7486,
        ...(textures.fenceAlpha ? { alphaMap: textures.fenceAlpha } : {}),
        transparent: true,
        opacity: 0.84,
        roughness: 0.55,
        metalness: 0.45,
        side: THREE.DoubleSide,
      });
      const longAlongX = w.width >= w.depth;
      const wireW = longAlongX ? w.width : Math.min(0.14, w.width);
      const wireD = longAlongX ? Math.min(0.14, w.depth) : w.depth;
      const wireMesh = new THREE.Mesh(
        new THREE.BoxGeometry(wireW, wireHeight, wireD),
        wireMat,
      );
      wireMesh.name = `fence-wire-${w.id}`;
      wireMesh.position.set(w.x, baseY + baseHeight + wireHeight / 2, w.z);
      wireMesh.castShadow = false;
      addInkEdges(wireMesh, undefined, undefined, 0.6);
      root.add(wireMesh);
    } else {
      // Offset upper-floor walls slightly above walkable slab top (s.y + 0.018) to prevent Z-fighting
      const upperLift = baseY > 0.1 ? 0.022 : 0;
      const effectiveBaseY = baseY + upperLift;
      const capHeight = w.blackCap ? 0.06 : 0;
      const bodyHeight = Math.max(0.1, w.height - upperLift - capHeight);

      const mat = new THREE.MeshStandardMaterial({
        color: w.color ?? '#2f3d48',
        ...(!w.isRailing && textures.corrugatedBump
          ? { bumpMap: textures.corrugatedBump, bumpScale: 0.03 }
          : {}),
        roughness: w.isRailing ? 0.55 : 0.76,
        metalness: w.isRailing ? 0.45 : 0.18,
      });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w.width, bodyHeight, w.depth),
        mat,
      );
      mesh.name = `wall-${w.id}`;
      mesh.position.set(w.x, effectiveBaseY + bodyHeight / 2, w.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      registerCutaway(mesh, mat, w.buildingId, w.cutawayLayer, 1);
      addInkEdges(mesh, w.buildingId, w.cutawayLayer, 0.85);
      root.add(mesh);

      if (w.blackCap) {
        const capMat = new THREE.MeshBasicMaterial({
          color: 0x06080b,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(w.width + 0.01, capHeight, w.depth + 0.01),
          capMat,
        );
        cap.name = `wall-cap-${w.id}`;
        // Sits directly on top of bodyHeight, flush at baseY + w.height (<= 3.5 for ground walls)
        cap.position.set(w.x, baseY + w.height - capHeight / 2, w.z);
        registerCutaway(cap, capMat, w.buildingId, w.cutawayLayer, 1);
        root.add(cap);
      }
    }
  };

  for (const w of compound.walls) {
    buildWall(w);
  }

  // --- SLABS (UPPER FLOORS & ROOF) ---
  const buildSlab = (s: SlabDef) => {
    const mat = new THREE.MeshStandardMaterial({
      color: s.color,
      ...(s.cutawayLayer === 'roof' && textures.corrugatedBump
        ? { bumpMap: textures.corrugatedBump, bumpScale: 0.04 }
        : {}),
      roughness: 0.78,
      metalness: 0.18,
    });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(s.width, s.thickness, s.depth),
      mat,
    );
    mesh.name = `slab-${s.id}`;
    // Lift upper-floor walkable slab top by 1.8cm above ground wall caps (y=3.5) to eliminate Z-fighting
    const centerY =
      s.cutawayLayer === 'roof'
        ? s.y + s.thickness / 2
        : s.y + 0.018 - s.thickness / 2;
    mesh.position.set(s.x, centerY, s.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    registerCutaway(mesh, mat, s.buildingId, s.cutawayLayer, 1);
    addInkEdges(mesh, s.buildingId, s.cutawayLayer, 0.8);
    root.add(mesh);
  };

  for (const s of compound.slabs) {
    buildSlab(s);
  }

  // --- LOCKED DOORS (DYNAMICALLY UNLOCKABLE, e.g. 2F OFFICE) ---
  interface DoorRuntimeVisual {
    def: LockedDoorDef;
    panelGroup: THREE.Group;
    stripMat: THREE.MeshBasicMaterial;
    closedPos: THREE.Vector3;
    openPos: THREE.Vector3;
    unlocked: boolean;
  }
  const doorVisuals = new Map<string, DoorRuntimeVisual>();

  for (const d of compound.lockedDoors ?? []) {
    const baseY = (d.y ?? 0) + ((d.y ?? 0) > 0.1 ? 0.022 : 0);
    const doorH = Math.max(0.5, d.height - ((d.y ?? 0) > 0.1 ? 0.022 : 0));
    const panelGroup = new THREE.Group();
    panelGroup.name = `locked-door-${d.id}`;
    const closedPos = new THREE.Vector3(d.x, baseY, d.z);
    // Slide door smoothly into its partition wall along its longer horizontal axis when unlocked
    const alongZ = d.depth >= d.width;
    const openPos = new THREE.Vector3(
      d.x + (alongZ ? 0 : d.width * 0.92),
      baseY,
      d.z + (alongZ ? d.depth * 0.92 : 0),
    );
    panelGroup.position.copy(closedPos);

    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x26323c,
      roughness: 0.45,
      metalness: 0.55,
    });
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(d.width, doorH - 0.06, d.depth),
      doorMat,
    );
    panel.position.y = (doorH - 0.06) / 2;
    panel.castShadow = true;
    panel.receiveShadow = true;
    registerCutaway(panel, doorMat, d.buildingId, d.cutawayLayer, 1);
    addInkEdges(panel, d.buildingId, d.cutawayLayer, 0.9);
    panelGroup.add(panel);

    const stripMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(
        alongZ ? d.width + 0.06 : d.width * 0.65,
        0.16,
        alongZ ? d.depth * 0.65 : d.depth + 0.06,
      ),
      stripMat,
    );
    strip.position.y = 1.45;
    registerCutaway(strip, stripMat, d.buildingId, d.cutawayLayer, 1);
    panelGroup.add(strip);

    root.add(panelGroup);
    doorVisuals.set(d.id, {
      def: d,
      panelGroup,
      stripMat,
      closedPos,
      openPos,
      unlocked: false,
    });
  }

  // --- RAMPS / INTERIOR STAIRWAYS ---
  const buildRamp = (r: RampDef) => {
    const width = r.maxX - r.minX;
    const depth = r.maxZ - r.minZ;
    const steps = 14;
    const stepMat = new THREE.MeshStandardMaterial({
      color: 0x2e3b46,
      roughness: 0.7,
      metalness: 0.25,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xc98b2c,
      roughness: 0.75,
    });

    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const tMid = (t0 + t1) / 2;
      const stepTopY = r.startY + t1 * (r.endY - r.startY);
      const stepHeight = Math.max(0.18, stepTopY);

      let sx = (r.minX + r.maxX) / 2;
      let sz = (r.minZ + r.maxZ) / 2;
      let sw = width;
      let sd = depth;

      if (r.axis === 'z') {
        const zPos =
          r.direction === -1
            ? r.maxZ - tMid * depth
            : r.minZ + tMid * depth;
        sz = zPos;
        sd = depth / steps + 0.04;
      } else {
        const xPos =
          r.direction === 1
            ? r.minX + tMid * width
            : r.maxX - tMid * width;
        sx = xPos;
        sw = width / steps + 0.04;
      }

      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(sw, stepHeight, sd),
        stepMat,
      );
      tread.position.set(sx, stepHeight / 2, sz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      addInkEdges(tread, undefined, undefined, 0.45);
      root.add(tread);

      // Highlight top tread nose every 3 steps for readability
      if (i === 0 || i === steps - 1 || i % 4 === 0) {
        const nose = new THREE.Mesh(
          new THREE.BoxGeometry(sw * 0.94, 0.03, Math.min(0.12, sd)),
          stripeMat,
        );
        nose.position.set(sx, stepTopY + 0.015, sz);
        root.add(nose);
      }
    }
  };

  for (const r of compound.ramps) {
    buildRamp(r);
  }

  // --- PROPS (CONTAINERS, CARS, VAN, DUMPSTERS, CRATES, DESKS, POLES) ---
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x03060a,
    ...(textures.contactShadow ? { map: textures.contactShadow } : {}),
    transparent: true,
    opacity: textures.contactShadow ? 0.92 : 0.45,
    depthWrite: false,
  });

  const addContactShadow = (p: PropDef) => {
    if (
      (p.y ?? 0) > 0.05 ||
      (p.kind !== 'car' &&
        p.kind !== 'van' &&
        p.kind !== 'dumpster' &&
        p.kind !== 'crate' &&
        p.kind !== 'container')
    ) {
      return;
    }
    const pad = p.kind === 'car' || p.kind === 'van' ? 0.95 : 0.65;
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(p.width + pad, p.depth + pad),
      contactShadowMat,
    );
    decal.name = `contact-shadow-${p.id}`;
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(p.x, 0.018, p.z);
    root.add(decal);
  };

  const buildProp = (p: PropDef) => {
    const baseY = (p.y ?? 0) + ((p.y ?? 0) > 0.1 && p.cutawayLayer === 'upperFloor' ? 0.02 : 0);
    addContactShadow(p);

    if (p.kind === 'container') {
      const stacks = p.height > 3.5 ? 2 : 1;
      const singleH = p.height / stacks;
      for (let i = 0; i < stacks; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: p.color,
          ...(textures.corrugatedBump ? { bumpMap: textures.corrugatedBump, bumpScale: 0.08 } : {}),
          roughness: 0.68,
          metalness: 0.34,
        });
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(p.width, singleH - 0.04, p.depth),
          mat,
        );
        mesh.position.set(p.x, baseY + i * singleH + singleH / 2, p.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        registerCutaway(mesh, mat, p.buildingId, p.cutawayLayer, 1);
        addInkEdges(mesh, p.buildingId, p.cutawayLayer, 0.92);
        root.add(mesh);
      }
    } else if (p.kind === 'car') {
      // Sleek dark noir sedan (04 & 05 inspo) with glossy specular roof
      const bodyMat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.28,
        metalness: 0.58,
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x0d151c,
        roughness: 0.14,
        metalness: 0.85,
      });
      const longAlongX = p.width >= p.depth;
      const chassisH = p.height * 0.52;
      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(p.width, chassisH, p.depth),
        bodyMat,
      );
      chassis.position.set(p.x, baseY + 0.18 + chassisH / 2, p.z);
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      addInkEdges(chassis);
      root.add(chassis);

      const cabinW = longAlongX ? p.width * 0.54 : p.width * 0.86;
      const cabinD = longAlongX ? p.depth * 0.86 : p.depth * 0.54;
      const cabinH = p.height * 0.42;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(cabinW, cabinH, cabinD),
        glassMat,
      );
      cabin.position.set(p.x, baseY + 0.18 + chassisH + cabinH / 2, p.z);
      cabin.castShadow = true;
      addInkEdges(cabin);
      root.add(cabin);

      // Subtle glowing brake/marker strip
      const tailMat = new THREE.MeshBasicMaterial({
        color: p.accentColor ?? '#e63946',
      });
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(
          longAlongX ? 0.08 : p.width * 0.72,
          0.14,
          longAlongX ? p.depth * 0.72 : 0.08,
        ),
        tailMat,
      );
      tail.position.set(
        longAlongX ? p.x + p.width / 2 + 0.02 : p.x,
        baseY + 0.58,
        longAlongX ? p.z : p.z + p.depth / 2 + 0.02,
      );
      root.add(tail);
    } else if (p.kind === 'van') {
      // Extraction Van — matte dark utility van with red tail-lights & windshield
      const vanMat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.52,
        metalness: 0.32,
      });
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(p.width, p.height - 0.2, p.depth),
        vanMat,
      );
      body.position.set(p.x, baseY + 0.2 + (p.height - 0.2) / 2, p.z);
      body.castShadow = true;
      body.receiveShadow = true;
      addInkEdges(body);
      root.add(body);

      const tailMat = new THREE.MeshBasicMaterial({ color: 0xe63946 });
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.28), tailMat);
      tailL.position.set(p.x + p.width / 2 + 0.02, baseY + 0.85, p.z - 0.62);
      const tailR = tailL.clone();
      tailR.position.z = p.z + 0.62;
      root.add(tailL, tailR);
    } else if (p.kind === 'dumpster') {
      const mat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.76,
        metalness: 0.26,
      });
      const bin = new THREE.Mesh(
        new THREE.BoxGeometry(p.width, p.height * 0.86, p.depth),
        mat,
      );
      bin.position.set(p.x, baseY + (p.height * 0.86) / 2, p.z);
      bin.castShadow = true;
      bin.receiveShadow = true;
      addInkEdges(bin);
      root.add(bin);

      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(p.width + 0.08, p.height * 0.16, p.depth + 0.08),
        new THREE.MeshStandardMaterial({ color: 0x151d23, roughness: 0.85 }),
      );
      lid.position.set(p.x, baseY + p.height * 0.92, p.z);
      lid.castShadow = true;
      addInkEdges(lid);
      root.add(lid);
    } else if (p.kind === 'locker') {
      // Industrial steel Hiding Spot locker with subtle teal status accent
      const mat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.58,
        metalness: 0.42,
      });
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(p.width, p.height, p.depth),
        mat,
      );
      body.name = `prop-${p.id}`;
      body.position.set(p.x, baseY + p.height / 2, p.z);
      body.castShadow = true;
      body.receiveShadow = true;
      registerCutaway(body, mat, p.buildingId, p.cutawayLayer, 1);
      addInkEdges(body, p.buildingId, p.cutawayLayer, 0.9);
      root.add(body);

      const trimMat = new THREE.MeshBasicMaterial({
        color: p.accentColor ?? '#5ec2d4',
      });
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(p.width * 0.72, 0.07, p.depth * 0.72),
        trimMat,
      );
      trim.position.set(p.x, baseY + p.height + 0.02, p.z);
      registerCutaway(trim, trimMat, p.buildingId, p.cutawayLayer, 1);
      root.add(trim);
    } else if (p.kind === 'desk') {
      const deskMat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.65,
        metalness: 0.22,
      });
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(p.width, p.height, p.depth),
        deskMat,
      );
      desk.position.set(p.x, baseY + p.height / 2, p.z);
      desk.castShadow = true;
      desk.receiveShadow = true;
      registerCutaway(desk, deskMat, p.buildingId, p.cutawayLayer, 1);
      addInkEdges(desk, p.buildingId, p.cutawayLayer, 0.85);
      root.add(desk);

      // Glowing monitor console accent (03 inspo)
      const screenMat = new THREE.MeshBasicMaterial({
        color: p.accentColor ?? '#ff3b30',
      });
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.08), screenMat);
      screen.position.set(p.x, baseY + p.height + 0.26, p.z - 0.15);
      registerCutaway(screen, screenMat, p.buildingId, p.cutawayLayer, 1);
      root.add(screen);
    } else if (p.kind === 'lightPole') {
      const poleMat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.6,
        metalness: 0.5,
      });
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.16, p.height, 8),
        poleMat,
      );
      pole.position.set(p.x, baseY + p.height / 2, p.z);
      pole.castShadow = true;
      root.add(pole);

      const lampHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.22, 0.4),
        new THREE.MeshBasicMaterial({ color: p.accentColor ?? '#ffd18a' }),
      );
      lampHead.position.set(p.x + 0.2, baseY + p.height - 0.1, p.z + 0.2);
      root.add(lampHead);
    } else {
      // Crates & rooftop HVAC units
      const mat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: p.kind === 'crate' ? 0.86 : 0.72,
        metalness: p.kind === 'crate' ? 0.06 : 0.28,
      });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(p.width, p.height, p.depth),
        mat,
      );
      mesh.position.set(p.x, baseY + p.height / 2, p.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      registerCutaway(mesh, mat, p.buildingId, p.cutawayLayer, 1);
      addInkEdges(mesh, p.buildingId, p.cutawayLayer, 0.85);
      root.add(mesh);
    }
  };

  for (const p of compound.props) {
    buildProp(p);
  }

  // --- NOIR LIGHTING RIG (04 & 05 INSPO) ---
  // Cool slate-teal nocturnal fill so unlit container alleys & vehicles stay clearly legible
  const hemi = new THREE.HemisphereLight(0x6e9db8, 0x1a2a36, 1.12);
  root.add(hemi);

  // Crisp cool moonlight directional key grazing camera-facing facades with long diagonal shadows
  const moonKey = new THREE.DirectionalLight(0x9bc4e0, 1.15);
  moonKey.position.set(14, 34, 24);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(2048, 2048);
  moonKey.shadow.camera.near = 4;
  moonKey.shadow.camera.far = 96;
  moonKey.shadow.camera.left = -32;
  moonKey.shadow.camera.right = 32;
  moonKey.shadow.camera.top = 32;
  moonKey.shadow.camera.bottom = -32;
  moonKey.shadow.bias = -0.0005;
  moonKey.shadow.normalBias = 0.03;
  moonKey.shadow.radius = 2.2;
  root.add(moonKey);

  // Compound lights: targeted sodium-amber SpotLight floodlights + crimson & interior PointLights
  for (const l of compound.lights) {
    if (l.kind === 'sodium') {
      const spot = new THREE.SpotLight(
        l.color,
        l.intensity * 1.65,
        Math.max(30, l.distance),
        Math.PI * 0.36,
        0.72,
        l.decay ?? 1.45,
      );
      spot.name = `light-${l.id}`;
      spot.position.set(l.x, l.y + 1.2, l.z);
      spot.target.position.set(l.x + 1.4, 0, l.z + 1.0);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.bias = -0.0006;
      spot.shadow.normalBias = 0.025;
      spot.shadow.radius = 2.5;
      root.add(spot, spot.target);
      continue;
    }

    const point = new THREE.PointLight(
      l.color,
      l.intensity,
      l.distance,
      l.decay ?? 1.5,
    );
    point.name = `light-${l.id}`;
    point.position.set(l.x, l.y, l.z);
    root.add(point);

    if (l.buildingId && l.cutawayLayer === 'upperFloor') {
      const runtime = cutaways.get(l.buildingId);
      runtime?.lightsUpper.push({ light: point, baseIntensity: l.intensity });
    }
  }

  const applyLayerOpacity = (entries: CutawayFadeEntry[], opacity: number) => {
    const clamped = Math.max(0, Math.min(1, opacity));
    const visible = clamped > 0.025;
    for (const entry of entries) {
      entry.object.visible = visible;
      entry.object.castShadow = entry.baseCastShadow && clamped > 0.45;
      entry.material.opacity = entry.baseOpacity * clamped;
      entry.material.depthWrite = clamped > 0.65;
    }
  };

  return {
    root,
    colliders,
    cutaways,

    setCutawayOpacity(buildingId: string, roofOpacity: number, upperOpacity: number) {
      const runtime = cutaways.get(buildingId);
      if (!runtime) return;
      runtime.currentRoofOpacity = roofOpacity;
      runtime.currentUpperOpacity = upperOpacity;
      applyLayerOpacity(runtime.roof, roofOpacity);
      applyLayerOpacity(runtime.upperFloor, upperOpacity);
      for (const item of runtime.lightsUpper) {
        item.light.intensity = item.baseIntensity * upperOpacity;
      }
      // Keep unlocked doors hidden/retracted regardless of cutaway
      for (const door of doorVisuals.values()) {
        if (door.unlocked) {
          door.panelGroup.visible = false;
        }
      }
    },

    setDoorUnlocked(doorId: string, unlocked: boolean) {
      const col = colliders.find((c) => c.id === doorId);
      if (col) {
        col.active = !unlocked;
      }
      const visual = doorVisuals.get(doorId);
      if (visual) {
        visual.unlocked = unlocked;
        visual.panelGroup.position.copy(unlocked ? visual.openPos : visual.closedPos);
        visual.panelGroup.visible = !unlocked;
        visual.stripMat.color.setHex(unlocked ? 0x4cc9f0 : 0xff3b30);
      }
    },
  };
}
