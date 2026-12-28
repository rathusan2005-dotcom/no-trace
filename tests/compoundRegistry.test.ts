import { describe, expect, it } from 'vitest';
import {
  COMPOUNDS,
  DEFAULT_COMPOUND_ID,
  getCompoundById,
  resolveCompoundIdFromSearch,
} from '../src/compounds';

describe('compound registry', () => {
  it("registers Smuggler's Haven as default alongside Dockyard, Saltgate Annex, and Dockyard Occupied", () => {
    expect(DEFAULT_COMPOUND_ID).toBe('smugglers-haven');
    expect(COMPOUNDS.map((c) => c.id)).toEqual([
      'smugglers-haven',
      'dockyard',
      'saltgate-annex',
      'dockyard-occupied',
    ]);
  });

  it('resolves ?map= query strings cleanly with fallback to default', () => {
    expect(resolveCompoundIdFromSearch('')).toBe('smugglers-haven');
    expect(resolveCompoundIdFromSearch('?map=dockyard')).toBe('dockyard');
    expect(resolveCompoundIdFromSearch('?map=saltgate-annex')).toBe('saltgate-annex');
    expect(resolveCompoundIdFromSearch('?map=dockyard-occupied')).toBe('dockyard-occupied');
    expect(resolveCompoundIdFromSearch('?god=1&map=smugglers-haven')).toBe(
      'smugglers-haven',
    );
    expect(resolveCompoundIdFromSearch('?map=unknown')).toBe('smugglers-haven');
    expect(getCompoundById('dockyard').name).toBe('The Dockyard');
    expect(getCompoundById('smugglers-haven').name).toBe("Smuggler's Haven");
    expect(getCompoundById('saltgate-annex').name).toBe('Saltgate Annex');
    expect(getCompoundById('dockyard-occupied').name).toBe('The Dockyard — Occupied');
  });
});
