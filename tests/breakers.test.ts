import { describe, expect, it } from 'vitest';
import {
  BREAKER_DARK_SIGHT_MULT,
  createBreakerManager,
  getNearestGeneratorDistance,
  isMaskedByGenerator,
} from '../src/game/breakers';
import type { CompoundData } from '../src/types/compound';

const mockCompound: Pick<CompoundData, 'breakers' | 'lights' | 'props'> = {
  breakers: [
    {
      id: 'b-test',
      propId: 'prop-b-test',
      x: 5,
      z: 5,
      floor: 0,
      lightIds: ['l-yard'],
      label: 'Yard Grid',
    },
  ],
  lights: [
    {
      id: 'l-yard',
      kind: 'sodium',
      x: 10,
      y: 5,
      z: 5,
      color: '#ffaa44',
      intensity: 10,
      distance: 14,
    },
  ],
  props: [
    {
      id: 'gen-1',
      kind: 'generator',
      x: -4,
      z: -4,
      width: 1.6,
      height: 1.2,
      depth: 2.0,
      color: '#3d4a3f',
      floor: 0,
      solid: true,
      noiseMaskRadius: 5.5,
    },
  ],
};

describe('breakers & generators', () => {
  it('finds nearby breaker, sabotages linked lights, reduces sight range in dark pool, and resets', () => {
    const mgr = createBreakerManager(mockCompound);

    expect(mgr.findInteractableBreaker(20, 20, 0)).toBeNull();
    expect(mgr.findInteractableBreaker(5.5, 5.2, 1)).toBeNull();
    expect(mgr.findInteractableBreaker(5.5, 5.2, 0)?.id).toBe('b-test');

    expect(mgr.computeDarknessSightMult(10, 5)).toBe(1);

    const res = mgr.sabotageBreaker('b-test');
    expect(res).not.toBeNull();
    expect(res!.lightIds).toEqual(['l-yard']);
    expect(mgr.isSabotaged('b-test')).toBe(true);
    expect(mgr.isLightSabotaged('l-yard')).toBe(true);
    expect(mgr.sabotageBreaker('b-test')).toBeNull();
    expect(mgr.findInteractableBreaker(5.5, 5.2, 0)).toBeNull();

    // Inside darkened pool -> trimmed sight range
    expect(mgr.computeDarknessSightMult(10, 5)).toBe(BREAKER_DARK_SIGHT_MULT);
    // Far outside -> normal sight range
    expect(mgr.computeDarknessSightMult(-20, -20)).toBe(1);

    mgr.reset();
    expect(mgr.isSabotaged('b-test')).toBe(false);
    expect(mgr.isLightSabotaged('l-yard')).toBe(false);
    expect(mgr.computeDarknessSightMult(10, 5)).toBe(1);
  });

  it('masks footsteps near a same-floor generator and computes distance', () => {
    expect(isMaskedByGenerator(-2, -4, 0, mockCompound.props)).toBe(true);
    expect(isMaskedByGenerator(-2, -4, 1, mockCompound.props)).toBe(false);
    expect(isMaskedByGenerator(10, 10, 0, mockCompound.props)).toBe(false);
    expect(getNearestGeneratorDistance(-4, -1, 0, mockCompound.props)).toBeCloseTo(3, 4);
    expect(getNearestGeneratorDistance(-4, -1, 1, mockCompound.props)).toBe(Infinity);
  });
});
