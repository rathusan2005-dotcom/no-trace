import { describe, expect, it } from 'vitest';
import dockyardJson from '../src/compounds/dockyard.json';
import {
  computeM3StemTargetWeights,
  createGameAudio,
  detectPlayerSurface,
  resolveMissionMusicBank,
} from '../src/game/audio';
import type { CompoundData } from '../src/types/compound';

const dockyard = dockyardJson as unknown as CompoundData;

describe('audio', () => {
  it('detects exterior asphalt, interior warehouse concrete, and ramp/2F metal surfaces', () => {
    // Exterior spawn yard
    expect(
      detectPlayerSurface(dockyard.spawn.x, dockyard.spawn.z, 0, 0, dockyard),
    ).toBe('asphalt');

    // Inside Warehouse 04 ground floor (not on ramp)
    const wh = dockyard.buildings[0];
    const insideX = (wh.footprint.minX + wh.footprint.maxX) / 2;
    const insideZ = wh.footprint.maxZ - 1.5;
    expect(detectPlayerSurface(insideX, insideZ, 0, 0, dockyard)).toBe('concrete');

    // On stairs / ramp
    const ramp = dockyard.ramps[0];
    const rampX = (ramp.minX + ramp.maxX) / 2;
    const rampZ = (ramp.minZ + ramp.maxZ) / 2;
    expect(detectPlayerSurface(rampX, rampZ, 0.5, 0, dockyard)).toBe('metal');

    // Upper floor (2F)
    expect(detectPlayerSurface(insideX, insideZ, 3.2, 1, dockyard)).toBe('metal');

    // Alpine snow exterior detects 'snow' while interior stays 'concrete'
    const snowCompound: CompoundData = {
      ...dockyard,
      theme: 'alpineSnow',
    };
    expect(detectPlayerSurface(dockyard.spawn.x, dockyard.spawn.z, 0, 0, snowCompound)).toBe('snow');
    expect(detectPlayerSurface(insideX, insideZ, 0, 0, snowCompound)).toBe('concrete');

    // Corporate officeCarpet zone detects 'carpet'
    const carpetCompound: CompoundData = {
      ...dockyard,
      groundZones: [
        { id: 'gz-carpet', x: 0, z: 0, width: 10, depth: 10, material: 'officeCarpet' },
      ],
    };
    expect(detectPlayerSurface(0, 0, 0, 0, carpetCompound)).toBe('carpet');
  });

  it('safely no-ops in headless/Node environments and tracks mute state', () => {
    const audio = createGameAudio();
    expect(audio.muted).toBe(false);
    expect(audio.toggleMute()).toBe(true);
    expect(audio.muted).toBe(true);
    audio.setMuted(false);
    expect(audio.muted).toBe(false);
    audio.setMusicVolume(1.5);
    expect(audio.musicVolume).toBe(1);
    audio.setMusicVolume(-0.2);
    expect(audio.musicVolume).toBe(0);
    audio.setMusicVolume(0.6);
    expect(audio.musicVolume).toBe(0.6);

    audio.setSfxVolume(2.0);
    expect(audio.sfxVolume).toBe(1);
    audio.setSfxVolume(-1);
    expect(audio.sfxVolume).toBe(0);
    audio.setSfxVolume(0.8);
    expect(audio.sfxVolume).toBe(0.8);

    // Calling all playback hooks in Node should never throw
    expect(() => {
      audio.unlock();
      audio.playFootstep('asphalt', 'walk');
      audio.playBodyDragScrape('concrete');
      audio.playSilencedShot();
      audio.playLoudPistolShot();
      audio.playDryFire();
      audio.playAmmoPickup();
      audio.playKillConfirm(false);
      audio.playKillConfirm(true);
      audio.playGuardShot();
      audio.playBulletImpact('camera');
      audio.playTakedown();
      audio.playBodyFall('metal');
      audio.playHideBody('locker');
      audio.playLureThrow();
      audio.playLureImpact('asphalt');
      audio.playTerminalDisable();
      audio.playKeyUnlock();
      audio.playBriefcasePickup();
      audio.playPlayerHit();
      audio.playPlayerDown();
      audio.playGarbleBlip('ghost');
      audio.playGarbleBlip('voss_radio', 0.8);
      audio.playGarbleBlip('voss_distorted');
      audio.playPaperRustle();
      audio.playBagCrinkle();
      audio.playCrtStatic();
      audio.playRadioClick();
      audio.playRadioStatic();
      audio.playWireSnip();
      audio.playLighterFlick();
      audio.playFuseSizzle();
      audio.playSmallExplosion();
      audio.playFirstAidHeal();
      audio.playMercyHush();
      audio.playSniperShot();
      audio.playDroneToggle(true);
      audio.playDroneToggle(false);
      audio.setCutsceneBgmDuck('duck');
      audio.setCutsceneBgmDuck('silence');
      audio.setCutsceneBgmDuck('none');
      audio.playExtraction('no_trace');
      audio.playExtraction('no_trace', true);
      audio.update({
        missionId: 'dockyard',
        insideBuilding: false,
        terminalDistance: 12,
        terminalDisabled: false,
        focusBlend: 0,
        escalation: 'Patrol',
        globalAlarmActive: false,
        hp: 3,
        alive: true,
        extracted: false,
        dt: 0.016,
      });
      audio.update({
        missionId: 'saltgate-annex',
        alpineSnow: true,
        inOuterCamp: false,
        insideBuilding: true,
        terminalDistance: 20,
        terminalDisabled: false,
        focusBlend: 0,
        escalation: 'Patrol',
        globalAlarmActive: false,
        hp: 1,
        alive: true,
        extracted: false,
        dt: 0.016,
      });
      audio.update({
        missionId: 'saltgate-annex',
        alpineSnow: true,
        inOuterCamp: true,
        searchlightAlarmActive: true,
        insideBuilding: false,
        terminalDistance: 20,
        terminalDisabled: false,
        focusBlend: 0,
        escalation: 'Alert',
        globalAlarmActive: false,
        hp: 1,
        alive: true,
        extracted: false,
        dt: 0.016,
      });
      audio.update({
        missionId: 'mission-4',
        insideBuilding: false,
        terminalDistance: 10,
        terminalDisabled: false,
        focusBlend: 0,
        escalation: 'Investigating',
        globalAlarmActive: false,
        hp: 3,
        alive: true,
        extracted: false,
        dt: 0.016,
      });
      audio.resetRunState();
      audio.dispose();
    }).not.toThrow();
  });

  it('routes missions to the correct BGM bank and computes Mission 3 3-stem target weights', () => {
    expect(resolveMissionMusicBank('dockyard')).toBe('m1');
    expect(resolveMissionMusicBank('smugglers-haven')).toBe('m1_2');
    expect(resolveMissionMusicBank('saltgate-annex')).toBe('m3');
    expect(resolveMissionMusicBank('custom-snow', true)).toBe('m3');
    expect(resolveMissionMusicBank('dockyard-occupied')).toBe('m4');
    expect(resolveMissionMusicBank('ois-hq-level42')).toBe('m5');
    expect(resolveMissionMusicBank('mission-4')).toBe('m4');
    expect(resolveMissionMusicBank('voss-compound')).toBe('m4');
    expect(resolveMissionMusicBank(undefined)).toBe('m1_2');

    // Unarmed inside Cold Block / inner region during Patrol -> Calm
    expect(
      computeM3StemTargetWeights({
        escalation: 'Patrol',
        globalAlarmActive: false,
        searchlightAlarmActive: false,
        inOuterCamp: false,
      }),
    ).toEqual({ calm: 1, mid: 0, alert: 0 });

    // Outer camp during Patrol -> Mid
    expect(
      computeM3StemTargetWeights({
        escalation: 'Patrol',
        globalAlarmActive: false,
        searchlightAlarmActive: false,
        inOuterCamp: true,
      }),
    ).toEqual({ calm: 0, mid: 1, alert: 0 });

    // Inner region during Suspicious / Investigating -> Mid
    expect(
      computeM3StemTargetWeights({
        escalation: 'Suspicious',
        globalAlarmActive: false,
        inOuterCamp: false,
      }),
    ).toEqual({ calm: 0, mid: 1, alert: 0 });
    expect(
      computeM3StemTargetWeights({
        escalation: 'Investigating',
        globalAlarmActive: false,
        inOuterCamp: false,
      }),
    ).toEqual({ calm: 0, mid: 1, alert: 0 });

    // Alert, global alarm, or searchlight alarm -> Alert
    expect(
      computeM3StemTargetWeights({
        escalation: 'Alert',
        globalAlarmActive: false,
        inOuterCamp: false,
      }),
    ).toEqual({ calm: 0, mid: 0, alert: 1 });
    expect(
      computeM3StemTargetWeights({
        escalation: 'Patrol',
        globalAlarmActive: true,
        inOuterCamp: false,
      }),
    ).toEqual({ calm: 0, mid: 0, alert: 1 });
    expect(
      computeM3StemTargetWeights({
        escalation: 'Patrol',
        globalAlarmActive: false,
        searchlightAlarmActive: true,
        inOuterCamp: false,
      }),
    ).toEqual({ calm: 0, mid: 0, alert: 1 });
  });
});
