import type { InteractPrompt } from '../game/objectives';
import type { EscalationState, FloorLevel } from '../types/compound';

export interface HudState {
  compoundName: string;
  floor: FloorLevel;
  crouched: boolean;
  sprinting: boolean;
  draggingBody: boolean;
  stamina: number;
  staminaExhausted: boolean;
  insideBuildingName: string | null;
  resetActive: boolean;
  resetProgress: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  extracted: boolean;
  escalation: EscalationState;
  globalAlarmActive: boolean;
  focusBlend: number;
  lureReady: boolean;
  aimingLure: boolean;
  hitFlash: number;
  objectiveText: string;
  interactPrompt: InteractPrompt | null;
  toastText: string | null;
  toastTone: 'info' | 'warn' | 'alert';
  introActive: boolean;
}

export interface HudController {
  element: HTMLElement;
  update(state: HudState): void;
  destroy(): void;
}

const ESCALATION_LABEL: Record<EscalationState, string> = {
  Patrol: 'CLEAR',
  Suspicious: 'SUSPICIOUS',
  Investigating: 'SEARCHING',
  Alert: 'ALERT',
};

export function createHud(container: HTMLElement, compoundName: string): HudController {
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="hud-focus-vignette" data-role="focus-vignette"></div>
    <div class="hud-hit-flash" data-role="hit-flash"></div>
    <div class="hud-top">
      <div class="hud-brand-stack">
        <div class="hud-brand">
          <div class="hud-title">NO TRACE</div>
          <div class="hud-subtitle" data-role="location"></div>
        </div>
        <div class="hud-objective" data-role="objective"></div>
      </div>
      <div class="hud-status">
        <div class="hud-health" data-role="health" aria-label="Health">
          <span class="hud-pip" data-pip="0"></span>
          <span class="hud-pip" data-pip="1"></span>
          <span class="hud-pip" data-pip="2"></span>
        </div>
        <div class="hud-badge hud-badge--clear" data-role="escalation">CLEAR</div>
        <div class="hud-badge hud-badge--focus" data-role="focus-badge" aria-hidden="true">FOCUS</div>
        <div class="hud-badge" data-role="floor">G · GROUND</div>
        <div class="hud-badge" data-role="posture">STAND</div>
      </div>
    </div>
    <div class="hud-toast" data-role="toast" aria-hidden="true"></div>
    <div class="hud-intro-hint" data-role="intro-hint" aria-hidden="true">
      KEYHOLDER LOCATED · PRESS <kbd>SPACE</kbd> / <kbd>CLICK</kbd> TO SKIP
    </div>
    <div class="hud-interact" data-role="interact-pill" aria-hidden="true">
      <kbd data-role="interact-key">E</kbd>
      <span data-role="interact-label">INTERACT</span>
    </div>
    <div class="hud-downed" data-role="downed-overlay" aria-hidden="true">
      <div class="hud-downed-card">
        <div class="hud-downed-kicker">INFILTRATION COMPROMISED</div>
        <div class="hud-downed-title">AGENT DOWN</div>
        <div class="hud-downed-prompt">Press <kbd>R</kbd> to restart Compound</div>
      </div>
    </div>
    <div class="hud-extracted" data-role="extracted-overlay" aria-hidden="true">
      <div class="hud-extracted-card">
        <div class="hud-extracted-kicker">PRIMARY OBJECTIVE SECURED</div>
        <div class="hud-extracted-title">EXTRACTION COMPLETE</div>
        <div class="hud-extracted-prompt">Press <kbd>R</kbd> to replay Compound</div>
      </div>
    </div>
    <div class="hud-stamina" data-role="stamina-box" aria-hidden="true">
      <div class="hud-stamina-label">STAMINA</div>
      <div class="hud-stamina-track">
        <div class="hud-stamina-fill" data-role="stamina-fill"></div>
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
        <kbd>LMB</kbd> Shoot
        <span class="hud-sep">·</span>
        <kbd>E</kbd> Interact
        <span class="hud-sep">·</span>
        <kbd>C</kbd> Crouch
        <span class="hud-sep">·</span>
        <kbd>Shift</kbd> Sprint
        <span class="hud-sep">·</span>
        <span class="hud-lure-hint" data-role="lure-hint"><kbd>Hold Q</kbd> Lure</span>
        <span class="hud-sep">·</span>
        <kbd>Hold Space</kbd> Focus
        <span class="hud-sep">·</span>
        <kbd>Hold R</kbd> Reset
      </div>
      <div class="hud-aim-hint" data-role="aim-hint" aria-hidden="true">
        RELEASE <kbd>Q</kbd> THROW · <kbd>ESC</kbd> / <kbd>RMB</kbd> CANCEL
      </div>
    </div>
  `;

  container.appendChild(hud);

  const locationEl = hud.querySelector<HTMLElement>('[data-role="location"]')!;
  const objectiveEl = hud.querySelector<HTMLElement>('[data-role="objective"]')!;
  const floorEl = hud.querySelector<HTMLElement>('[data-role="floor"]')!;
  const postureEl = hud.querySelector<HTMLElement>('[data-role="posture"]')!;
  const escalationEl = hud.querySelector<HTMLElement>('[data-role="escalation"]')!;
  const focusBadgeEl = hud.querySelector<HTMLElement>('[data-role="focus-badge"]')!;
  const focusVignetteEl = hud.querySelector<HTMLElement>('[data-role="focus-vignette"]')!;
  const hitFlashEl = hud.querySelector<HTMLElement>('[data-role="hit-flash"]')!;
  const downedEl = hud.querySelector<HTMLElement>('[data-role="downed-overlay"]')!;
  const extractedEl = hud.querySelector<HTMLElement>('[data-role="extracted-overlay"]')!;
  const interactPillEl = hud.querySelector<HTMLElement>('[data-role="interact-pill"]')!;
  const interactKeyEl = hud.querySelector<HTMLElement>('[data-role="interact-key"]')!;
  const interactLabelEl = hud.querySelector<HTMLElement>('[data-role="interact-label"]')!;
  const toastEl = hud.querySelector<HTMLElement>('[data-role="toast"]')!;
  const introHintEl = hud.querySelector<HTMLElement>('[data-role="intro-hint"]')!;
  const lureHintEl = hud.querySelector<HTMLElement>('[data-role="lure-hint"]')!;
  const aimHintEl = hud.querySelector<HTMLElement>('[data-role="aim-hint"]')!;
  const staminaBoxEl = hud.querySelector<HTMLElement>('[data-role="stamina-box"]')!;
  const staminaFillEl = hud.querySelector<HTMLElement>('[data-role="stamina-fill"]')!;
  const resetBoxEl = hud.querySelector<HTMLElement>('[data-role="reset-box"]')!;
  const resetPctEl = hud.querySelector<HTMLElement>('[data-role="reset-pct"]')!;
  const resetFillEl = hud.querySelector<HTMLElement>('[data-role="reset-fill"]')!;
  const pipEls = Array.from(hud.querySelectorAll<HTMLElement>('[data-pip]'));

  locationEl.textContent = `${compoundName.toUpperCase()} · EXTERIOR`;

  let lastLocation = '';
  let lastObjective = '';
  let lastFloor: FloorLevel | null = null;
  let lastPosture = '';
  let lastResetActive: boolean | null = null;
  let lastResetPct = -1;
  let lastHp = -1;
  let lastAlive: boolean | null = null;
  let lastExtracted: boolean | null = null;
  let lastEscalationKey = '';
  let lastLureReady: boolean | null = null;
  let lastAimingLure: boolean | null = null;
  let lastFocusVisible: boolean | null = null;
  let lastStaminaVisible: boolean | null = null;
  let lastStaminaPct = -1;
  let lastExhausted: boolean | null = null;
  let lastInteractKey = '';
  let lastToastKey = '';
  let lastIntroActive: boolean | null = null;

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

      if (state.objectiveText !== lastObjective) {
        objectiveEl.textContent = state.objectiveText;
        lastObjective = state.objectiveText;
      }

      if (state.floor !== lastFloor) {
        floorEl.textContent = state.floor === 1 ? '2F · UPPER' : 'G · GROUND';
        floorEl.classList.toggle('hud-badge--upper', state.floor === 1);
        lastFloor = state.floor;
      }

      const nextPosture = state.draggingBody
        ? state.crouched
          ? 'CROUCH · DRAG'
          : 'DRAGGING'
        : state.sprinting
          ? 'SPRINT'
          : state.crouched
            ? 'CROUCH'
            : 'STAND';
      if (nextPosture !== lastPosture) {
        postureEl.textContent = nextPosture;
        postureEl.classList.toggle(
          'hud-badge--crouch',
          nextPosture === 'CROUCH' || nextPosture === 'CROUCH · DRAG',
        );
        postureEl.classList.toggle(
          'hud-badge--sprint',
          nextPosture === 'SPRINT' || nextPosture === 'DRAGGING',
        );
        lastPosture = nextPosture;
      }

      if (state.hp !== lastHp) {
        for (let i = 0; i < pipEls.length; i++) {
          const filled = i < state.hp;
          pipEls[i].classList.toggle('hud-pip--filled', filled);
          pipEls[i].classList.toggle('hud-pip--critical', filled && state.hp === 1);
        }
        lastHp = state.hp;
      }

      const escKey = `${state.escalation}:${state.globalAlarmActive}`;
      if (escKey !== lastEscalationKey) {
        escalationEl.textContent = state.globalAlarmActive
          ? 'GLOBAL ALARM'
          : ESCALATION_LABEL[state.escalation];
        const isAlert = state.globalAlarmActive || state.escalation === 'Alert';
        const isWarn =
          !isAlert &&
          (state.escalation === 'Suspicious' || state.escalation === 'Investigating');
        escalationEl.classList.toggle('hud-badge--clear', !isAlert && !isWarn);
        escalationEl.classList.toggle('hud-badge--warn', isWarn);
        escalationEl.classList.toggle('hud-badge--alert', isAlert);
        lastEscalationKey = escKey;
      }

      const focusActive = state.focusBlend > 0.08;
      if (focusActive !== lastFocusVisible) {
        focusBadgeEl.classList.toggle('hud-badge--focus-active', focusActive);
        focusBadgeEl.setAttribute('aria-hidden', focusActive ? 'false' : 'true');
        lastFocusVisible = focusActive;
      }
      focusVignetteEl.style.opacity = String(
        Math.max(0, Math.min(1, state.focusBlend)).toFixed(3),
      );

      hitFlashEl.style.opacity = String(
        Math.max(0, Math.min(1, state.hitFlash)).toFixed(3),
      );

      if (state.alive !== lastAlive) {
        downedEl.classList.toggle('hud-downed--visible', !state.alive);
        downedEl.setAttribute('aria-hidden', state.alive ? 'true' : 'false');
        lastAlive = state.alive;
      }

      if (state.extracted !== lastExtracted) {
        extractedEl.classList.toggle('hud-extracted--visible', state.extracted);
        extractedEl.setAttribute('aria-hidden', state.extracted ? 'false' : 'true');
        lastExtracted = state.extracted;
      }

      if (state.introActive !== lastIntroActive) {
        introHintEl.classList.toggle('hud-intro-hint--visible', state.introActive);
        introHintEl.setAttribute('aria-hidden', state.introActive ? 'false' : 'true');
        lastIntroActive = state.introActive;
      }

      const prompt = state.alive && !state.extracted && !state.introActive ? state.interactPrompt : null;
      const interactKey = prompt ? `${prompt.kind}:${prompt.label}:${prompt.actionable}` : '';
      if (interactKey !== lastInteractKey) {
        if (prompt) {
          interactPillEl.classList.add('hud-interact--visible');
          interactPillEl.classList.toggle('hud-interact--locked', !prompt.actionable);
          interactPillEl.setAttribute('aria-hidden', 'false');
          interactKeyEl.style.display = prompt.actionable ? 'inline-block' : 'none';
          interactLabelEl.textContent = prompt.label;
        } else {
          interactPillEl.classList.remove('hud-interact--visible');
          interactPillEl.setAttribute('aria-hidden', 'true');
        }
        lastInteractKey = interactKey;
      }

      const toastKey = state.toastText ? `${state.toastTone}:${state.toastText}` : '';
      if (toastKey !== lastToastKey) {
        if (state.toastText) {
          toastEl.textContent = state.toastText;
          toastEl.classList.add('hud-toast--visible');
          toastEl.classList.toggle('hud-toast--warn', state.toastTone === 'warn');
          toastEl.classList.toggle('hud-toast--alert', state.toastTone === 'alert');
          toastEl.setAttribute('aria-hidden', 'false');
        } else {
          toastEl.classList.remove('hud-toast--visible');
          toastEl.setAttribute('aria-hidden', 'true');
        }
        lastToastKey = toastKey;
      }

      if (state.lureReady !== lastLureReady) {
        lureHintEl.classList.toggle('hud-lure-hint--cooldown', !state.lureReady);
        lastLureReady = state.lureReady;
      }

      if (state.aimingLure !== lastAimingLure) {
        aimHintEl.classList.toggle('hud-aim-hint--visible', state.aimingLure);
        aimHintEl.setAttribute('aria-hidden', state.aimingLure ? 'false' : 'true');
        lastAimingLure = state.aimingLure;
      }

      const staminaVisible = state.alive && (state.stamina < 0.99 || state.sprinting);
      if (staminaVisible !== lastStaminaVisible) {
        staminaBoxEl.classList.toggle('hud-stamina--visible', staminaVisible);
        staminaBoxEl.setAttribute('aria-hidden', staminaVisible ? 'false' : 'true');
        lastStaminaVisible = staminaVisible;
      }

      const stamPct = Math.round(Math.max(0, Math.min(1, state.stamina)) * 100);
      if (stamPct !== lastStaminaPct) {
        staminaFillEl.style.width = `${stamPct}%`;
        lastStaminaPct = stamPct;
      }

      if (state.staminaExhausted !== lastExhausted) {
        staminaFillEl.classList.toggle('hud-stamina-fill--exhausted', state.staminaExhausted);
        lastExhausted = state.staminaExhausted;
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
