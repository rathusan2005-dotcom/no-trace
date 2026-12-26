import type { FloorLevel } from '../types/compound';

export interface HudState {
  compoundName: string;
  floor: FloorLevel;
  crouched: boolean;
  insideBuildingName: string | null;
  resetActive: boolean;
  resetProgress: number;
}

export interface HudController {
  element: HTMLElement;
  update(state: HudState): void;
  destroy(): void;
}

export function createHud(container: HTMLElement, compoundName: string): HudController {
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="hud-top">
      <div class="hud-brand">
        <div class="hud-title">NO TRACE</div>
        <div class="hud-subtitle" data-role="location"></div>
      </div>
      <div class="hud-status">
        <div class="hud-badge" data-role="floor">G · GROUND</div>
        <div class="hud-badge" data-role="posture">STAND</div>
      </div>
    </div>
    <div class="hud-reset" data-role="reset-box" aria-hidden="true">
      <div class="hud-reset-label">
        <span>HOLD R · RESET</span>
        <span data-role="reset-pct">0%</span>
      </div>
      <div class="hud-reset-track">
        <div class="hud-reset-fill" data-role="reset-fill"></div>
      </div>
    </div>
    <div class="hud-bottom">
      <div class="hud-controls">
        <kbd>WASD</kbd> Move
        <span class="hud-sep">·</span>
        <kbd>Mouse</kbd> Aim
        <span class="hud-sep">·</span>
        <kbd>C</kbd> Crouch
        <span class="hud-sep">·</span>
        <kbd>Hold R</kbd> Reset
      </div>
    </div>
  `;

  container.appendChild(hud);

  const locationEl = hud.querySelector<HTMLElement>('[data-role="location"]')!;
  const floorEl = hud.querySelector<HTMLElement>('[data-role="floor"]')!;
  const postureEl = hud.querySelector<HTMLElement>('[data-role="posture"]')!;
  const resetBoxEl = hud.querySelector<HTMLElement>('[data-role="reset-box"]')!;
  const resetPctEl = hud.querySelector<HTMLElement>('[data-role="reset-pct"]')!;
  const resetFillEl = hud.querySelector<HTMLElement>('[data-role="reset-fill"]')!;

  locationEl.textContent = `${compoundName.toUpperCase()} · EXTERIOR`;

  let lastLocation = '';
  let lastFloor: FloorLevel | null = null;
  let lastCrouched: boolean | null = null;
  let lastResetActive: boolean | null = null;
  let lastResetPct = -1;

  return {
    element: hud,

    update(state: HudState) {
      const nextLocation = state.insideBuildingName
        ? `${state.compoundName.toUpperCase()} · ${state.insideBuildingName.toUpperCase()}`
        : `${state.compoundName.toUpperCase()} · EXTERIOR`;
      if (nextLocation !== lastLocation) {
        locationEl.textContent = nextLocation;
        lastLocation = nextLocation;
      }

      if (state.floor !== lastFloor) {
        floorEl.textContent = state.floor === 1 ? '2F · UPPER' : 'G · GROUND';
        floorEl.classList.toggle('hud-badge--upper', state.floor === 1);
        lastFloor = state.floor;
      }

      if (state.crouched !== lastCrouched) {
        postureEl.textContent = state.crouched ? 'CROUCH' : 'STAND';
        postureEl.classList.toggle('hud-badge--crouch', state.crouched);
        lastCrouched = state.crouched;
      }

      if (state.resetActive !== lastResetActive) {
        resetBoxEl.classList.toggle('hud-reset--visible', state.resetActive);
        resetBoxEl.setAttribute('aria-hidden', state.resetActive ? 'false' : 'true');
        lastResetActive = state.resetActive;
      }

      const pct = Math.round(Math.max(0, Math.min(1, state.resetProgress)) * 100);
      if (pct !== lastResetPct) {
        resetPctEl.textContent = `${pct}%`;
        resetFillEl.style.width = `${pct}%`;
        lastResetPct = pct;
      }
    },

    destroy() {
      hud.remove();
    },
  };
}
