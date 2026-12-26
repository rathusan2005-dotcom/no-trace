import { describe, expect, it } from 'vitest';
import { createOrthoCameraRig } from '../src/scene/cameraRig';

describe('createOrthoCameraRig', () => {
  it('preserves orthographic aspect ratio across window resizes', () => {
    const rig = createOrthoCameraRig(1600, 900);
    const cam = rig.camera;
    const aspect1 = (cam.right - cam.left) / (cam.top - cam.bottom);
    expect(aspect1).toBeCloseTo(1600 / 900, 4);

    rig.resize(800, 1000);
    const aspect2 = (cam.right - cam.left) / (cam.top - cam.bottom);
    expect(aspect2).toBeCloseTo(800 / 1000, 4);
  });

  it('intersects screen center NDC (0,0) with the target point at any floor elevation', () => {
    const rig = createOrthoCameraRig(1280, 720);
    rig.snapTo(4, 3.5, -8);

    const aim = rig.getAimPoint(0, 0, 3.5);
    expect(aim).not.toBeNull();
    expect(aim!.x).toBeCloseTo(4, 2);
    expect(aim!.z).toBeCloseTo(-8, 2);
  });

  it('provides orthogonal unit XZ movement basis vectors aligned with screen up/right', () => {
    const rig = createOrthoCameraRig(1280, 720);
    const { forward, right } = rig.getBasisXZ();
    expect(Math.hypot(forward.x, forward.z)).toBeCloseTo(1, 5);
    expect(Math.hypot(right.x, right.z)).toBeCloseTo(1, 5);
    expect(forward.x * right.x + forward.z * right.z).toBeCloseTo(0, 5);
  });
});
