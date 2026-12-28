import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_MISSIONS,
  getDefaultSelectedMissionId,
  loadCampaignProgress,
  recordMissionCompletion,
  recordMissionLore,
  resetCampaignProgress,
  type StorageLike,
} from '../src/game/campaign';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('campaign progress persistence', () => {
  it('records best rating precedence, fastest time, lore dedup, and betrayalSeen', () => {
    const store = createMemoryStorage();
    expect(CAMPAIGN_MISSIONS.map((m) => m.id)).toEqual([
      'dockyard',
      'smugglers-haven',
      'saltgate-annex',
      'dockyard-occupied',
      'ois-hq-level42',
    ]);

    const initial = loadCampaignProgress(store);
    expect(getDefaultSelectedMissionId(initial)).toBe('dockyard');

    recordMissionLore('dockyard', ['lore-a'], store);
    recordMissionCompletion(
      'dockyard',
      { rating: 'UNSEEN', elapsedSeconds: 95.4 },
      ['lore-a', 'lore-b'],
      store,
    );
    let p = loadCampaignProgress(store);
    expect(p.missions.dockyard.bestRating).toBe('UNSEEN');
    expect(p.missions.dockyard.bestTimeSec).toBe(95.4);
    expect(p.missions.dockyard.loreReadIds).toEqual(['lore-a', 'lore-b']);
    expect(getDefaultSelectedMissionId(p)).toBe('smugglers-haven');

    // Better rating replaces UNSEEN; slower time does not overwrite faster time
    recordMissionCompletion(
      'dockyard',
      { rating: 'NO_TRACE', elapsedSeconds: 120 },
      ['lore-c'],
      store,
    );
    p = loadCampaignProgress(store);
    expect(p.missions.dockyard.bestRating).toBe('NO_TRACE');
    expect(p.missions.dockyard.bestTimeSec).toBe(95.4);
    expect(p.missions.dockyard.loreReadIds).toEqual(['lore-a', 'lore-b', 'lore-c']);

    // Completing Smuggler's Haven flips betrayalSeen
    recordMissionCompletion(
      'smugglers-haven',
      { rating: 'COMPROMISED', elapsedSeconds: 210 },
      [],
      store,
    );
    p = loadCampaignProgress(store);
    expect(p.betrayalSeen).toBe(true);
    expect(getDefaultSelectedMissionId(p)).toBe('saltgate-annex');
    const m3 = CAMPAIGN_MISSIONS.find((m) => m.id === 'saltgate-annex')!;
    expect(m3.playable).toBe(true);
    expect(m3.loreTotal).toBe(5);

    recordMissionCompletion(
      'saltgate-annex',
      { rating: 'UNSEEN', elapsedSeconds: 300 },
      [],
      store,
    );
    p = loadCampaignProgress(store);
    expect(getDefaultSelectedMissionId(p)).toBe('dockyard-occupied');
    const m4 = CAMPAIGN_MISSIONS.find((m) => m.id === 'dockyard-occupied')!;
    expect(m4.playable).toBe(true);
    expect(m4.loreTotal).toBe(3);

    recordMissionCompletion(
      'dockyard-occupied',
      { rating: 'NO_TRACE', elapsedSeconds: 360 },
      [],
      store,
    );
    p = loadCampaignProgress(store);
    expect(getDefaultSelectedMissionId(p)).toBe('ois-hq-level42');
    const m5 = CAMPAIGN_MISSIONS.find((m) => m.id === 'ois-hq-level42')!;
    expect(m5.playable).toBe(true);
    expect(m5.loreTotal).toBe(3);

    resetCampaignProgress(store);
    const cleared = loadCampaignProgress(store);
    expect(cleared.betrayalSeen).toBe(false);
    expect(Object.keys(cleared.missions)).toEqual([]);
  });
});
