import dockyardOccupiedRaw from './dockyard-occupied.json';
import dockyardRaw from './dockyard.json';
import oisHqLevel42Raw from './ois-hq-level42.json';
import saltgateAnnexRaw from './saltgate-annex.json';
import smugglersHavenRaw from './smugglers-haven.json';
import type { CompoundData } from '../types/compound';

export interface CompoundRegistryEntry {
  id: string;
  name: string;
  data: CompoundData;
}

const smugglersHaven = smugglersHavenRaw as unknown as CompoundData;
const dockyard = dockyardRaw as unknown as CompoundData;
const saltgateAnnex = saltgateAnnexRaw as unknown as CompoundData;
const dockyardOccupied = dockyardOccupiedRaw as unknown as CompoundData;
const oisHqLevel42 = oisHqLevel42Raw as unknown as CompoundData;

export const DEFAULT_COMPOUND_ID = 'smugglers-haven';

export const COMPOUNDS: readonly CompoundRegistryEntry[] = [
  { id: smugglersHaven.id, name: smugglersHaven.name, data: smugglersHaven },
  { id: dockyard.id, name: dockyard.name, data: dockyard },
  { id: saltgateAnnex.id, name: saltgateAnnex.name, data: saltgateAnnex },
  { id: dockyardOccupied.id, name: dockyardOccupied.name, data: dockyardOccupied },
  { id: oisHqLevel42.id, name: oisHqLevel42.name, data: oisHqLevel42 },
];

export function getCompoundById(id: string | null | undefined): CompoundData {
  if (id) {
    const match = COMPOUNDS.find((c) => c.id === id);
    if (match) return match.data;
  }
  return smugglersHaven;
}

export function resolveCompoundIdFromSearch(search: string): string {
  const params = new URLSearchParams(search);
  const raw = params.get('map');
  if (raw && COMPOUNDS.some((c) => c.id === raw)) {
    return raw;
  }
  return DEFAULT_COMPOUND_ID;
}
