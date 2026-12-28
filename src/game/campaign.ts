import type { RunRating, RunSummary } from './ratings';

export const CAMPAIGN_STORAGE_KEY = 'no-trace:campaign:v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CampaignMissionDef {
  number: string;
  id: string;
  name: string;
  codename: string;
  location: string;
  briefing: string;
  loreTotal: number;
  playable: boolean;
}

export const CAMPAIGN_MISSIONS: readonly CampaignMissionDef[] = [
  {
    number: '01',
    id: 'dockyard',
    name: 'The Dockyard',
    codename: 'CLEAN SHEET',
    location: 'BERTH 04 · INDUSTRIAL HARBOR',
    briefing:
      "A black-market crew is smuggling a stolen bioweapon through Berth 04 before sunrise. Slip into Warehouse 04, pull their shipping manifest from the locked 2F Office, and get back to Voss's van before anyone knows you were there.",
    loreTotal: 3,
    playable: true,
  },
  {
    number: '02',
    id: 'smugglers-haven',
    name: "Smuggler's Haven",
    codename: 'BROKEN CIPHER',
    location: 'OLD TOWN & SMUGGLER YARD',
    briefing:
      'The manifest from Berth 04 points straight to the old harbor slum. According to Voss, the crew is hiding the encrypted bioweapon drive in the Main Warehouse 2F Vault. Cross the district, pull the drive, and meet him at East Harbor Pier.',
    loreTotal: 4,
    playable: true,
  },
  {
    number: '03',
    id: 'saltgate-annex',
    name: 'Saltgate Annex',
    codename: 'START FROM NOTHING',
    location: 'NORTHERN ALPINE BLACK-SITE',
    briefing:
      'Left for dead in an alpine OIS cold-hold. Escape the Cold Block with nothing, uncover what Voss is planning next, recover your gear, and vanish into the ridge storm.',
    loreTotal: 5,
    playable: true,
  },
  {
    number: '04',
    id: 'dockyard-occupied',
    name: 'The Dockyard — Occupied',
    codename: 'THE TURN',
    location: 'BERTH 04 · OIS DETENTION BLACK-SITE',
    briefing:
      'OIS turned Berth 04 into a fortified holding site for Dr. Hassan and the surviving researchers. Breach the outer checkpoint, interrogate the Site Commander, free Hassan, and clear the yard before extracting.',
    loreTotal: 3,
    playable: true,
  },
  {
    number: '05',
    id: 'ois-hq-level42',
    name: 'OIS Headquarters — Level 42',
    codename: 'ZERO TRACE',
    location: 'OIS TOWER · FLOOR 42',
    briefing:
      'Infiltrate the 42nd floor of OIS Headquarters at 2 AM in heavy rain. Breach the service hatch, slip past glass sightlines and hardened cameras, confront Voss in his corner office, and burn Level 42 before escaping to the service elevator.',
    loreTotal: 3,
    playable: true,
  },
];

export interface MissionProgress {
  completed: boolean;
  bestRating: RunRating | null;
  bestTimeSec: number | null;
  loreReadIds: string[];
}

export interface CampaignProgress {
  missions: Record<string, MissionProgress>;
  betrayalSeen: boolean;
}

const RATING_RANK: Record<RunRating, number> = {
  COMPROMISED: 1,
  UNSEEN: 2,
  NO_TRACE: 3,
};

function defaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function emptyProgress(): CampaignProgress {
  return {
    missions: {},
    betrayalSeen: false,
  };
}

function mergeUniqueStrings(a: readonly string[], b: readonly string[]): string[] {
  const set = new Set<string>(a);
  for (const s of b) {
    if (s) set.add(s);
  }
  return Array.from(set);
}

export function loadCampaignProgress(
  storage: StorageLike | null = defaultStorage(),
): CampaignProgress {
  if (!storage) return emptyProgress();
  try {
    const raw = storage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as Partial<CampaignProgress>;
    const missions: Record<string, MissionProgress> = {};
    if (parsed.missions && typeof parsed.missions === 'object') {
      for (const [id, entry] of Object.entries(parsed.missions)) {
        if (!entry || typeof entry !== 'object') continue;
        const r = entry.bestRating;
        const validRating: RunRating | null =
          r === 'NO_TRACE' || r === 'UNSEEN' || r === 'COMPROMISED' ? r : null;
        missions[id] = {
          completed: Boolean(entry.completed),
          bestRating: validRating,
          bestTimeSec:
            typeof entry.bestTimeSec === 'number' && Number.isFinite(entry.bestTimeSec)
              ? entry.bestTimeSec
              : null,
          loreReadIds: Array.isArray(entry.loreReadIds)
            ? entry.loreReadIds.filter((v): v is string => typeof v === 'string')
            : [],
        };
      }
    }
    return {
      missions,
      betrayalSeen: Boolean(parsed.betrayalSeen),
    };
  } catch {
    return emptyProgress();
  }
}

export function saveCampaignProgress(
  progress: CampaignProgress,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function recordMissionCompletion(
  compoundId: string,
  summary: Pick<RunSummary, 'rating' | 'elapsedSeconds'>,
  loreReadIds: readonly string[],
  storage: StorageLike | null = defaultStorage(),
): CampaignProgress {
  const progress = loadCampaignProgress(storage);
  const existing = progress.missions[compoundId] ?? {
    completed: false,
    bestRating: null,
    bestTimeSec: null,
    loreReadIds: [],
  };

  const nextBestRating =
    existing.bestRating === null ||
    RATING_RANK[summary.rating] > RATING_RANK[existing.bestRating]
      ? summary.rating
      : existing.bestRating;

  const elapsed = Math.max(0, Number.isFinite(summary.elapsedSeconds) ? summary.elapsedSeconds : 0);
  const nextBestTime =
    existing.bestTimeSec === null ? elapsed : Math.min(existing.bestTimeSec, elapsed);

  progress.missions[compoundId] = {
    completed: true,
    bestRating: nextBestRating,
    bestTimeSec: nextBestTime,
    loreReadIds: mergeUniqueStrings(existing.loreReadIds, loreReadIds),
  };

  if (compoundId === 'smugglers-haven') {
    progress.betrayalSeen = true;
  }

  saveCampaignProgress(progress, storage);
  return progress;
}

export function recordMissionLore(
  compoundId: string,
  loreReadIds: readonly string[],
  storage: StorageLike | null = defaultStorage(),
): CampaignProgress {
  const progress = loadCampaignProgress(storage);
  const existing = progress.missions[compoundId] ?? {
    completed: false,
    bestRating: null,
    bestTimeSec: null,
    loreReadIds: [],
  };

  progress.missions[compoundId] = {
    ...existing,
    loreReadIds: mergeUniqueStrings(existing.loreReadIds, loreReadIds),
  };

  saveCampaignProgress(progress, storage);
  return progress;
}

export function resetCampaignProgress(
  storage: StorageLike | null = defaultStorage(),
): CampaignProgress {
  if (storage) {
    try {
      storage.removeItem(CAMPAIGN_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return emptyProgress();
}

export function getDefaultSelectedMissionId(progress: CampaignProgress): string {
  if (progress.missions['dockyard-occupied']?.completed) return 'ois-hq-level42';
  if (progress.missions['saltgate-annex']?.completed) return 'dockyard-occupied';
  if (progress.missions['smugglers-haven']?.completed) return 'saltgate-annex';
  return progress.missions.dockyard?.completed ? 'smugglers-haven' : 'dockyard';
}
