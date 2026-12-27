import { describe, expect, it } from 'vitest';
import {
  createBetrayalCutscene,
  getArmoryRecoveryLines,
  getFiringRangeNoLighterLines,
  getMissionIntroLines,
  getMissionOutroLines,
  getObjectivePickupLines,
  getVaultPickupLines,
} from '../src/game/cutscenes';

describe('cutscenes & mission 2 betrayal state machine', () => {
  it('provides intro, vault pickup, and outro scripts for M1, M2, and M3', () => {
    expect(getMissionIntroLines('dockyard').length).toBe(3);
    expect(getMissionIntroLines('smugglers-haven').length).toBe(3);
    expect(getMissionIntroLines('saltgate-annex')[0].text).toContain('Still breathing');
    expect(getObjectivePickupLines('saltgate-annex', 'obj-erased')[0].text).toContain('next one');
    expect(getObjectivePickupLines('saltgate-annex', 'obj-dockyard')[0].text).toContain('Dockyard');
    expect(getArmoryRecoveryLines(true)[0].text).toContain('Full pulse');
    expect(getArmoryRecoveryLines(false)[0].text).toContain('medkit');
    expect(getFiringRangeNoLighterLines()[0].text).toContain('lighter');
    expect(getMissionOutroLines('saltgate-annex', 'NO_TRACE')[0].text).toContain('ghost again');
    expect(getVaultPickupLines('smugglers-haven').length).toBe(1);
    expect(getVaultPickupLines('dockyard').length).toBe(0);
    expect(getMissionOutroLines('dockyard', 'NO_TRACE').length).toBe(1);
    expect(getMissionOutroLines('dockyard', 'COMPROMISED')[0].text).toContain('louder');
  });

  it('progresses M2 betrayal through every phase with instant blackout, takedown, rustle, radio static & crt_static', () => {
    const cs = createBetrayalCutscene();
    expect(cs.state.active).toBe(false);

    cs.start(0);
    expect(cs.state.active).toBe(true);
    expect(cs.state.phase).toBe('tally');

    const seenPhases = new Set<string>([cs.state.phase]);
    const seenSfx = new Set<string>();
    const seenDuck = new Set<string>();
    let sawInstantBlackoutOnAmbush = false;
    let finished = false;

    for (let i = 0; i < 400 && !finished; i++) {
      const tick = cs.update(0.1);
      seenDuck.add(tick.bgmDuckMode);
      for (const s of tick.sfxEvents) seenSfx.add(s);
      seenPhases.add(cs.state.phase);
      if (cs.state.phase === 'ambush' && !sawInstantBlackoutOnAmbush) {
        expect(cs.state.vignetteClose).toBe(1);
        sawInstantBlackoutOnAmbush = true;
      }
      if (tick.finished) finished = true;
    }

    expect(finished).toBe(true);
    expect(sawInstantBlackoutOnAmbush).toBe(true);
    expect(cs.state.done).toBe(true);
    expect(seenPhases).toEqual(
      new Set([
        'tally',
        'ghost_line',
        'silence',
        'voss_reply',
        'ambush',
        'crt_static',
        'erased_stamp',
        'done',
      ]),
    );
    expect(seenSfx.has('takedown')).toBe(true);
    expect(seenSfx.has('bag_crinkle')).toBe(true);
    expect(seenSfx.has('radio_static')).toBe(true);
    expect(seenSfx.has('crt_static')).toBe(true);
    expect(seenDuck.has('duck')).toBe(true);
    expect(seenDuck.has('silence')).toBe(true);
  });

  it('supports skipToEnd cleanly', () => {
    const cs = createBetrayalCutscene();
    cs.start(2);
    cs.skipToEnd();
    expect(cs.state.done).toBe(true);
    expect(cs.state.active).toBe(false);
    expect(cs.state.vignetteClose).toBe(1);
  });
});
