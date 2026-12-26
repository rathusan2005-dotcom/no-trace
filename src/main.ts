import './style.css';
import dockyardRaw from './compounds/dockyard.json';
import { createGameEngine } from './game/engine';
import type { CompoundData } from './types/compound';

const app = document.getElementById('app');
if (!app) {
  throw new Error('Missing #app root element');
}

const dockyard = dockyardRaw as unknown as CompoundData;
const engine = createGameEngine(app, dockyard);
engine.start();
