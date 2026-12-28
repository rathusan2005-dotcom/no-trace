import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import dockyardOccupiedRaw from '../src/compounds/dockyard-occupied.json';
import smugglersRaw from '../src/compounds/smugglers-haven.json';
import {
  buildCompoundScene,
  MAX_SHADOW_SODIUM_LIGHTS,
} from '../src/scene/buildCompound';
import { createGlobalAlarmBeacons } from '../src/scene/cameraMesh';
import { createSearchlightVisual } from '../src/scene/searchlightMesh';
import { createSearchlightManager } from '../src/game/searchlights';
import saltgateRaw from '../src/compounds/saltgate-annex.json';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;
const dockyardOccupied = dockyardOccupiedRaw as unknown as CompoundData;
const smugglers = smugglersRaw as unknown as CompoundData;
const saltgate = saltgateRaw as unknown as CompoundData;

describe('buildCompoundScene geometry & cutaway invariants', () => {
  it('orients west and east perimeter chain-link wire meshes along their full Z depth', () => {
    const built = buildCompoundScene(dockyard);
    const wireMeshes: THREE.Mesh[] = [];
    built.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.name.startsWith('fence-wire-')) {
        wireMeshes.push(obj);
      }
    });

    const westWire = wireMeshes.find((m) => m.name === 'fence-wire-fence-west');
    const eastWire = wireMeshes.find((m) => m.name === 'fence-wire-fence-east');
    expect(westWire).toBeDefined();
    expect(eastWire).toBeDefined();

    const westBox = new THREE.Box3().setFromObject(westWire!);
    const eastBox = new THREE.Box3().setFromObject(eastWire!);
    expect(westBox.max.z - westBox.min.z).toBeGreaterThan(35);
    expect(eastBox.max.z - eastBox.min.z).toBeGreaterThan(35);
    expect(westBox.max.x - westBox.min.x).toBeLessThanOrEqual(0.2);
    expect(eastBox.max.x - eastBox.min.x).toBeLessThanOrEqual(0.2);
  });

  it('keeps ground-floor wall black caps flush at or below y=3.5 so they do not poke through 2F floor', () => {
    const built = buildCompoundScene(dockyard);
    const caps: THREE.Mesh[] = [];
    built.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.name.startsWith('wall-cap-sec-wall-')) {
        caps.push(obj);
      }
    });

    expect(caps.length).toBeGreaterThanOrEqual(3);
    for (const cap of caps) {
      const box = new THREE.Box3().setFromObject(cap);
      expect(box.max.y, `${cap.name} protrudes above y=3.5`).toBeLessThanOrEqual(3.5);
    }

    // Upper floor slabs sit cleanly above ground wall caps (no coplanar Z-fighting at y=3.5)
    const eastSlab = built.root.getObjectByName('slab-wh-upper-east-wing');
    expect(eastSlab).toBeDefined();
    const slabBox = new THREE.Box3().setFromObject(eastSlab!);
    expect(slabBox.max.y).toBeGreaterThan(3.505);
  });

  it('toggles locked 2F office door collider and mesh visibility via setDoorUnlocked', () => {
    const built = buildCompoundScene(dockyard);
    const doorCol = built.colliders.find((c) => c.id === 'door-2f-office');
    expect(doorCol).toBeDefined();
    expect(doorCol?.active).toBe(true);

    built.setDoorUnlocked('door-2f-office', true);
    expect(doorCol?.active).toBe(false);

    built.setDoorUnlocked('door-2f-office', false);
    expect(doorCol?.active).toBe(true);
  });

  it('hides camera-facing upper south and east warehouse walls when roof cutaway is active on 2F', () => {
    const built = buildCompoundScene(dockyard);
    built.setCutawayOpacity('warehouse', 0, 1);

    const upperSouth = built.root.getObjectByName('wall-wh-u-south');
    const upperEast = built.root.getObjectByName('wall-wh-u-east');
    const upperNorth = built.root.getObjectByName('wall-wh-u-north');

    expect(upperSouth).toBeDefined();
    expect(upperEast).toBeDefined();
    expect(upperNorth).toBeDefined();
    expect(upperSouth!.visible).toBe(false);
    expect(upperEast!.visible).toBe(false);
    expect(upperNorth!.visible).toBe(true);
  });

  it('builds exterior sodium floodlights as targeted SpotLights, non-shadow car headlights, and grounds vehicles with contact shadows', () => {
    const built = buildCompoundScene(dockyard);
    const sodiumSpots: THREE.SpotLight[] = [];
    const carSpots: THREE.SpotLight[] = [];
    const contactShadows: THREE.Mesh[] = [];

    built.root.traverse((obj) => {
      if (obj instanceof THREE.SpotLight) {
        if (obj.name.startsWith('headlight-spot-')) {
          carSpots.push(obj);
        } else {
          sodiumSpots.push(obj);
        }
      }
      if (obj instanceof THREE.Mesh && obj.name.startsWith('contact-shadow-')) {
        contactShadows.push(obj);
      }
    });

    const expectedSodium = dockyard.lights.filter((l) => l.kind === 'sodium').length;
    expect(sodiumSpots.length).toBe(expectedSodium);
    for (const spot of sodiumSpots) {
      expect(spot.target.parent).toBe(built.root);
    }
    const expectedCars = dockyard.props.filter((p) => p.kind === 'car').length;
    expect(carSpots.length).toBe(expectedCars);
    for (const spot of carSpots) {
      expect(spot.castShadow).toBe(false);
    }
    expect(contactShadows.length).toBeGreaterThanOrEqual(6);
  });

  it('replaces default interiorFloor with groundZone when matching buildingId', () => {
    const synthetic: CompoundData = {
      id: 'gz-test',
      name: 'Ground Zone Test',
      bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
      spawn: { x: 0, z: 8, floor: 0, yaw: 0 },
      buildings: [
        {
          id: 'b1',
          name: 'Covered',
          footprint: { minX: -8, maxX: -2, minZ: -4, maxZ: 4 },
          upperFloorY: 3.5,
          roofY: 7,
        },
        {
          id: 'b2',
          name: 'Fallback',
          footprint: { minX: 2, maxX: 8, minZ: -4, maxZ: 4 },
          upperFloorY: 3.5,
          roofY: 7,
        },
      ],
      groundZones: [
        {
          id: 'b1-stone',
          x: -5,
          z: 0,
          width: 6,
          depth: 8,
          material: 'agedStone',
          buildingId: 'b1',
        },
      ],
      walls: [],
      slabs: [],
      ramps: [],
      props: [],
      lights: [],
      guards: [],
      cameras: [],
      hidingSpots: [],
      terminalLinks: [],
      objective: null,
      extraction: null,
    };

    const built = buildCompoundScene(synthetic);
    expect(built.root.getObjectByName('ground-zone-b1-stone')).toBeDefined();
    expect(built.root.getObjectByName('interior-floor-b1')).toBeUndefined();
    expect(built.root.getObjectByName('interior-floor-b2')).toBeDefined();
    built.dispose();
  });

  it('supports gable and shed roofProfile slabs fading cleanly with roof cutaway', () => {
    const synthetic: CompoundData = {
      id: 'roof-test',
      name: 'Roof Test',
      bounds: { minX: -15, maxX: 15, minZ: -10, maxZ: 10 },
      spawn: { x: 0, z: 8, floor: 0, yaw: 0 },
      buildings: [
        {
          id: 'chapel',
          name: 'Chapel',
          footprint: { minX: -10, maxX: -2, minZ: -4, maxZ: 4 },
          upperFloorY: 3.5,
          roofY: 6.5,
        },
      ],
      walls: [],
      slabs: [
        {
          id: 'chapel-gable',
          x: -6,
          z: 0,
          width: 8,
          depth: 8,
          thickness: 0.3,
          y: 4.5,
          color: '#343b40',
          buildingId: 'chapel',
          cutawayLayer: 'roof',
          roofProfile: 'gable',
        },
        {
          id: 'shed-slope',
          x: 6,
          z: 0,
          width: 6,
          depth: 6,
          thickness: 0.25,
          y: 3.5,
          color: '#4a4e52',
          buildingId: 'chapel',
          cutawayLayer: 'roof',
          roofProfile: 'shed',
        },
      ],
      ramps: [],
      props: [],
      lights: [],
      guards: [],
      cameras: [],
      hidingSpots: [],
      terminalLinks: [],
      objective: null,
      extraction: null,
    };

    const built = buildCompoundScene(synthetic);
    const gable = built.root.getObjectByName('slab-chapel-gable');
    const shed = built.root.getObjectByName('slab-shed-slope');
    expect(gable).toBeDefined();
    expect(shed).toBeDefined();

    built.setCutawayOpacity('chapel', 0, 1);
    expect(gable!.visible).toBe(false);
    expect(shed!.visible).toBe(false);
    built.dispose();
  });

  it('keeps cutawayLayer "always" spans immune to building cutaway and fades them via setOverheadSpanOpacity', () => {
    const synthetic: CompoundData = {
      id: 'bridge-test',
      name: 'Bridge Test',
      bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
      spawn: { x: 0, z: 8, floor: 0, yaw: 0 },
      buildings: [
        {
          id: 'b1',
          name: 'West',
          footprint: { minX: -8, maxX: -2, minZ: -4, maxZ: 4 },
          upperFloorY: 3.5,
          roofY: 7,
        },
      ],
      walls: [],
      slabs: [
        {
          id: 'alley-bridge',
          x: 0,
          z: 0,
          width: 4,
          depth: 2,
          thickness: 0.22,
          y: 3.5,
          color: '#5a4633',
          cutawayLayer: 'always',
          walkableFloor: 1,
        },
      ],
      ramps: [],
      props: [],
      lights: [],
      guards: [],
      cameras: [],
      hidingSpots: [],
      terminalLinks: [],
      objective: null,
      extraction: null,
    };

    const built = buildCompoundScene(synthetic);
    expect(built.overheadSpans.some((s) => s.slab.id === 'alley-bridge')).toBe(true);
    const bridge = built.root.getObjectByName('slab-alley-bridge') as THREE.Mesh;
    expect(bridge).toBeDefined();

    built.setCutawayOpacity('b1', 0, 0);
    expect(bridge.visible).toBe(true);
    expect((bridge.material as THREE.Material).opacity).toBe(1);

    built.setOverheadSpanOpacity('alley-bridge', 0.28);
    expect((bridge.material as THREE.Material).opacity).toBeCloseTo(0.28, 3);
    built.dispose();
  });

  it('builds blackout mask and flickering candle lights for darkInterior buildings', () => {
    const synthetic: CompoundData = {
      id: 'chapel-test',
      name: 'Chapel Test',
      bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
      spawn: { x: 0, z: 8, floor: 0, yaw: 0 },
      buildings: [
        {
          id: 'chapel',
          name: 'Abandoned Chapel',
          footprint: { minX: -6, maxX: 6, minZ: -6, maxZ: 2 },
          upperFloorY: 3.5,
          roofY: 6.5,
          darkInterior: true,
        },
      ],
      walls: [],
      slabs: [],
      ramps: [],
      props: [],
      lights: [
        {
          id: 'chapel-candle-1',
          kind: 'candle',
          x: 0,
          y: 0.7,
          z: -2,
          color: '#ff9e42',
          intensity: 2.2,
          distance: 3.5,
          radius: 3.0,
          flicker: true,
          buildingId: 'chapel',
        },
      ],
      guards: [],
      cameras: [],
      hidingSpots: [],
      terminalLinks: [],
      objective: null,
      extraction: null,
    };

    const built = buildCompoundScene(synthetic);
    const mask = built.root.getObjectByName('blackout-mask-chapel') as THREE.Mesh;
    expect(mask).toBeDefined();
    expect(mask.visible).toBe(false);

    built.setBlackoutOpacity('chapel', 1);
    expect(mask.visible).toBe(true);
    expect(() => built.updateLights(1.5)).not.toThrow();
    built.dispose();
  });

  it('loads Warehouse 04 bay shutter and hazard stripe from dockyard.json', () => {
    const built = buildCompoundScene(dockyard);
    expect(built.root.getObjectByName('prop-wh-bay-shutter')).toBeDefined();
    expect(built.root.getObjectByName('prop-wh-bay-hazard')).toBeDefined();
    expect(built.root.getObjectByName('ground-zone-wh-concrete-floor')).toBeDefined();
    expect(built.root.getObjectByName('ground-zone-sec-room-tile')).toBeDefined();
    expect(built.root.getObjectByName('interior-floor-warehouse')).toBeUndefined();
    built.dispose();
  });

  it('sizes moonKey shadow camera dynamically to span large 92x68 compounds', () => {
    const large: CompoundData = {
      ...dockyard,
      bounds: { minX: -46, maxX: 46, minZ: -34, maxZ: 34 },
    };
    const built = buildCompoundScene(large);
    const moonKey = built.root.children.find(
      (c): c is THREE.DirectionalLight => c instanceof THREE.DirectionalLight,
    );
    expect(moonKey).toBeDefined();
    expect(moonKey!.shadow.camera.right).toBeGreaterThanOrEqual(50);
    expect(moonKey!.shadow.camera.left).toBeLessThanOrEqual(-50);
    expect(moonKey!.target.parent).toBe(built.root);
    built.dispose();
  });

  it('caps shadow-casting sodium SpotLights at MAX_SHADOW_SODIUM_LIGHTS on large compounds and keeps car headlights shadowless', () => {
    const built = buildCompoundScene(smugglers);
    const sodiumSpots: THREE.SpotLight[] = [];
    const carSpots: THREE.SpotLight[] = [];
    built.root.traverse((obj) => {
      if (obj instanceof THREE.SpotLight) {
        if (obj.name.startsWith('headlight-spot-')) {
          carSpots.push(obj);
        } else {
          sodiumSpots.push(obj);
        }
      }
    });
    const expectedSodium = smugglers.lights.filter((l) => l.kind === 'sodium').length;
    expect(sodiumSpots.length).toBe(expectedSodium);
    expect(sodiumSpots.length).toBeGreaterThan(MAX_SHADOW_SODIUM_LIGHTS);
    const shadowCasters = sodiumSpots.filter((s) => s.castShadow).length;
    expect(shadowCasters).toBe(MAX_SHADOW_SODIUM_LIGHTS);
    for (const spot of carSpots) {
      expect(spot.castShadow).toBe(false);
    }
  });

  it('supports setLightPowered, setBreakerSabotaged, triggerHidingSpotOpen, updateProps, and resetDynamicProps', () => {
    const built = buildCompoundScene(dockyard);
    const bayLight = built.root.getObjectByName('light-sodium-bay-apron') as THREE.SpotLight;
    expect(bayLight).toBeDefined();
    expect(bayLight.intensity).toBeGreaterThan(0);

    built.setLightPowered('sodium-bay-apron', false);
    expect(bayLight.intensity).toBe(0);

    built.setBreakerSabotaged('prop-breaker-wh-south', true);
    built.triggerHidingSpotOpen('locker-wh-north');
    expect(() => built.updateProps(1.2, 0.1)).not.toThrow();

    built.resetDynamicProps();
    expect(bayLight.intensity).toBeGreaterThan(0);
    built.dispose();
  });

  it('adds shadowless Prussian-blue rim light after moonKey, compound decals root, and M4 coiled razor-wire', () => {
    const builtM1 = buildCompoundScene(dockyard);
    const rim = builtM1.root.getObjectByName('prussian-rim-light') as THREE.DirectionalLight;
    expect(rim).toBeDefined();
    expect(rim.castShadow).toBe(false);
    expect(builtM1.root.getObjectByName('decals-root')).toBeDefined();
    const firstDir = builtM1.root.children.find(
      (c): c is THREE.DirectionalLight => c instanceof THREE.DirectionalLight,
    );
    expect(firstDir?.name).not.toBe('prussian-rim-light');
    expect(firstDir?.castShadow).toBe(true);
    builtM1.dispose();

    const builtM4 = buildCompoundScene(dockyardOccupied);
    const razorMeshes: THREE.InstancedMesh[] = [];
    const bracketMeshes: THREE.InstancedMesh[] = [];
    builtM4.root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh && obj.name.startsWith('fence-razorwire-')) {
        razorMeshes.push(obj);
      }
      if (obj instanceof THREE.InstancedMesh && obj.name.startsWith('fence-brackets-')) {
        bracketMeshes.push(obj);
      }
    });
    const m4Fences = dockyardOccupied.walls.filter(
      (w) => w.material === 'chainLink' || w.id.startsWith('fence-'),
    );
    expect(razorMeshes.length).toBe(m4Fences.length);
    expect(bracketMeshes.length).toBe(m4Fences.length);
    for (const rm of razorMeshes) {
      expect(rm.castShadow).toBe(false);
      expect(rm.count).toBeGreaterThanOrEqual(2);
    }
    builtM4.dispose();
  });

  it('keeps alarm beacon PointLights and searchlight SpotLights permanently visible to prevent shader recompiles', async () => {
    const built = buildCompoundScene(dockyard);
    await expect(built.whenTexturesReady()).resolves.toBeUndefined();
    built.dispose();

    const beacons = createGlobalAlarmBeacons(dockyard);
    expect(beacons.root.visible).toBe(true);
    const beaconLights: THREE.PointLight[] = [];
    beacons.root.traverse((o) => {
      if (o instanceof THREE.PointLight) beaconLights.push(o);
    });
    expect(beaconLights.length).toBeGreaterThanOrEqual(1);
    for (const l of beaconLights) {
      expect(l.visible).toBe(true);
      expect(l.intensity).toBe(0);
    }
    beacons.update(false, 0.1);
    expect(beacons.root.visible).toBe(true);
    for (const l of beaconLights) {
      expect(l.visible).toBe(true);
      expect(l.intensity).toBe(0);
    }
    beacons.dispose();

    const slMgr = createSearchlightManager(saltgate, []);
    const slVis = createSearchlightVisual(slMgr.lights);
    expect(slMgr.lights.length).toBeGreaterThanOrEqual(1);
    slMgr.lights[0].active = false;
    slVis.update(slMgr.lights);
    const spots: THREE.SpotLight[] = [];
    slVis.root.traverse((o) => {
      if (o instanceof THREE.SpotLight) {
        spots.push(o);
        // Verify no parent of SpotLight was hidden when disabled
        let cur: THREE.Object3D | null = o;
        while (cur) {
          expect(cur.visible).toBe(true);
          cur = cur.parent;
        }
      }
    });
    expect(spots.length).toBe(slMgr.lights.length);
    expect(spots[0].intensity).toBe(0);
    slVis.dispose();
  });
});
