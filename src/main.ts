import './style.css';
import {
  COMPOUNDS,
  getCompoundById,
  resolveCompoundIdFromSearch,
} from './compounds';
import { createGameEngine, type GameEngine } from './game/engine';

const app = document.getElementById('app');
if (!app) {
  throw new Error('Missing #app root element');
}

let activeEngine: GameEngine | null = null;

function mountCompound(id: string): void {
  const compound = getCompoundById(id);
  document.title = `No Trace — ${compound.name}`;

  if (activeEngine) {
    activeEngine.dispose();
    activeEngine = null;
  }
  app!.innerHTML = '';

  const params = new URLSearchParams(window.location.search);
  params.set('map', compound.id);
  const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
  window.history.replaceState(null, '', nextUrl);

  activeEngine = createGameEngine(app!, compound, {
    compounds: COMPOUNDS.map((c) => ({ id: c.id, name: c.name })),
    onSelectCompound: mountCompound,
  });
  activeEngine.start();
}

mountCompound(resolveCompoundIdFromSearch(window.location.search));
