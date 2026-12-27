import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import dockyardRaw from '../src/compounds/dockyard.json';
import { buildCompoundScene } from '../src/scene/buildCompound';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardRaw as unknown as CompoundData;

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

  it('builds exterior sodium floodlights as targeted SpotLights and grounds vehicles with contact shadows', () => {
    const built = buildCompoundScene(dockyard);
    const spots: THREE.SpotLight[] = [];
    const contactShadows: THREE.Mesh[] = [];

    built.root.traverse((obj) => {
      if (obj instanceof THREE.SpotLight) {
        spots.push(obj);
      }
      if (obj instanceof THREE.Mesh && obj.name.startsWith('contact-shadow-')) {
        contactShadows.push(obj);
      }
    });

    const expectedSodium = dockyard.lights.filter((l) => l.kind === 'sodium').length;
    expect(spots.length).toBe(expectedSodium);
    for (const spot of spots) {
      expect(spot.target.parent).toBe(built.root);
    }
    expect(contactShadows.length).toBeGreaterThanOrEqual(6);
  });
});
