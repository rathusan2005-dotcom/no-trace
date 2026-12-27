import './style.css';
import {
  COMPOUNDS,
  getCompoundById,
  resolveCompoundIdFromSearch,
} from './compounds';
import {
  loadCampaignProgress,
  recordMissionCompletion,
  recordMissionLore,
  resetCampaignProgress,
} from './game/campaign';
import { createGameEngine, type GameEngine } from './game/engine';
import {
  createDossierShell,
  type DossierShellController,
} from './ui/dossierShell';

const app = document.getElementById('app');
if (!app) {
  throw new Error('Missing #app root element');
}

let activeEngine: GameEngine | null = null;
let activeDossier: DossierShellController | null = null;

function clearActive(): void {
  if (activeEngine) {
    activeEngine.dispose();
    activeEngine = null;
  }
  if (activeDossier) {
    activeDossier.dispose();
    activeDossier = null;
  }
  app!.innerHTML = '';
}

function openDossier(): void {
  clearActive();
  document.title = 'No Trace — Campaign Dossier';

  const params = new URLSearchParams(window.location.search);
  params.delete('map');
  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', nextUrl);

  activeDossier = createDossierShell(app!, {
    progress: loadCampaignProgress(),
    onDeployMission: mountCompound,
    onResetProgress: () => resetCampaignProgress(),
  });
}

function mountCompound(id: string): void {
  const compound = getCompoundById(id);
  document.title = `No Trace — ${compound.name}`;
  clearActive();

  const params = new URLSearchParams(window.location.search);
  params.set('map', compound.id);
  const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
  window.history.replaceState(null, '', nextUrl);

  activeEngine = createGameEngine(app!, compound, {
    compounds: COMPOUNDS.map((c) => ({ id: c.id, name: c.name })),
    onSelectCompound: mountCompound,
    onOpenDossier: openDossier,
    onMissionComplete: (compoundId, summary, loreReadIds) => {
      recordMissionCompletion(compoundId, summary, loreReadIds);
    },
    onLoreRead: (compoundId, loreReadIds) => {
      recordMissionLore(compoundId, loreReadIds);
    },
  });
  activeEngine.start();
}

const initialParams = new URLSearchParams(window.location.search);
if (initialParams.has('map')) {
  mountCompound(resolveCompoundIdFromSearch(window.location.search));
} else {
  openDossier();
}
