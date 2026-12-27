import type { InteractPrompt } from '../game/objectives';
import { formatCompactTimer, type RunSummary } from '../game/ratings';
import {
  VISUAL_MODE_LABELS,
  type VisualStyleMode,
} from '../scene/postProcessing';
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
  locationBannerText?: string | null;
  resetActive: boolean;
  resetProgress: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  extracted: boolean;
  runSummary: RunSummary | null;
  elapsedSeconds: number;
  muted: boolean;
  escalation: EscalationState;
  globalAlarmActive: boolean;
  focusBlend: number;
  concentration?: number;
  concentrationDepleted?: boolean;
  focusActive?: boolean;
  godMode?: boolean;
  visualMode?: VisualStyleMode;
  activeTool?: 'pistol' | 'emp' | 'smoke';
  empCharges?: number;
  empMaxCharges?: number;
  smokeCharges?: number;
  smokeMaxCharges?: number;
  smokeReady?: boolean;
  lureReady: boolean;
  aimingLure: boolean;
  hitFlash: number;
  objectiveText: string;
  interactPrompt: InteractPrompt | null;
  toastText: string | null;
  toastTone: 'info' | 'warn' | 'alert';
  introActive: boolean;
  storyBlocking?: boolean;
  erasedOverride?: boolean;
}

export interface HudCallbacks {
  compoundId?: string;
  compounds?: readonly { id: string; name: string }[];
  onSelectCompound?: (compoundId: string) => void;
  onCycleVisualMode?: () => void;
  onSelectTool?: (tool: 'pistol' | 'emp' | 'smoke') => void;
  onToggleMute?: () => void;
  onOpenDossier?: () => void;
}

export interface HudController {
  element: HTMLElement;
  update(state: HudState): void;
  destroy(): void;
}

export function createHud(
  container: HTMLElement,
  compoundName: string,
  callbacks: HudCallbacks = {},
): HudController {
  const showSwitcher =
    Boolean(callbacks.onSelectCompound) &&
    (callbacks.compounds?.length ?? 0) > 1;
  const optionsHtml = (callbacks.compounds ?? [])
    .map(
      (c) =>
        `<option value="${c.id}"${c.id === callbacks.compoundId ? ' selected' : ''}>${c.name.toUpperCase()}</option>`,
    )
    .join('');
  const nextEntry = showSwitcher
    ? callbacks.compounds!.find((c) => c.id !== callbacks.compoundId) ?? null
    : null;

  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="hud-focus-vignette" data-role="focus-vignette"></div>
    <div class="hud-hit-flash" data-role="hit-flash"></div>
    <div class="hud-top">
      <div class="hud-brand-stack">
        <div class="hud-objective" data-role="objective"></div>
        <div class="hud-location" data-role="location" aria-hidden="true"></div>
      </div>
      <div class="hud-status">
        ${callbacks.onOpenDossier ? `<button type="button" class="hud-badge hud-dossier-btn" data-role="dossier-btn" title="Open Campaign Dossier">DOSSIER</button>` : ''}
        ${showSwitcher ? `<select class="hud-badge hud-map-select" data-role="map-select" aria-label="Select compound">${optionsHtml}</select>` : ''}
        ${callbacks.onCycleVisualMode ? `<button type="button" class="hud-badge hud-style-btn" data-role="style-btn" title="Cycle visual style (V)">RETRO</button>` : ''}
        <div class="hud-badge hud-badge--god" data-role="god-badge" aria-hidden="true">GOD MODE</div>
        <div class="hud-badge hud-badge--timer" data-role="timer">00:00</div>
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
      <div class="hud-extracted-card" data-role="extracted-card">
        <div class="hud-extracted-kicker" data-role="extracted-kicker">INFILTRATION REPORT</div>
        <div class="hud-extracted-rating" data-role="extracted-rating">NO TRACE</div>
        <div class="hud-extracted-subtitle" data-role="extracted-subtitle">ZERO EVIDENCE · GHOST PROTOCOL PERFECTED</div>
        <div class="hud-extracted-note" data-role="extracted-note"></div>
        <div class="hud-dossier-grid">
          <div class="hud-dossier-stat">
            <span class="hud-dossier-label">TIME</span>
            <span class="hud-dossier-value" data-stat="time">00:00.0</span>
          </div>
          <div class="hud-dossier-stat">
            <span class="hud-dossier-label">ALERTS</span>
            <span class="hud-dossier-value" data-stat="alerts">0</span>
          </div>
          <div class="hud-dossier-stat">
            <span class="hud-dossier-label">NEUTRALIZED</span>
            <span class="hud-dossier-value" data-stat="neutralized">0</span>
          </div>
          <div class="hud-dossier-stat">
            <span class="hud-dossier-label">UNHIDDEN BODIES</span>
            <span class="hud-dossier-value" data-stat="unhidden">0</span>
          </div>
          <div class="hud-dossier-stat">
            <span class="hud-dossier-label">BROKEN CAMERAS</span>
            <span class="hud-dossier-value" data-stat="broken-cams">0</span>
          </div>
          <div class="hud-dossier-stat">
            <span class="hud-dossier-label">SHOTS FIRED</span>
            <span class="hud-dossier-value" data-stat="shots">0</span>
          </div>
        </div>
        <div class="hud-extracted-prompt">Press <kbd>R</kbd> to replay Compound</div>
        <div class="hud-extracted-actions">
          ${callbacks.onOpenDossier ? `<button type="button" class="hud-dossier-switch hud-dossier-switch--primary" data-role="extracted-dossier">CAMPAIGN DOSSIER</button>` : ''}
          ${nextEntry ? `<button type="button" class="hud-dossier-switch" data-role="dossier-switch">PLAY ${nextEntry.name.toUpperCase()}</button>` : ''}
        </div>
      </div>
    </div>
    <div class="hud-vitals">
      <div class="hud-health" data-role="health" aria-label="Health" aria-hidden="true">
        <span class="hud-pip" data-pip="0"></span>
        <span class="hud-pip" data-pip="1"></span>
        <span class="hud-pip" data-pip="2"></span>
      </div>
      <div class="hud-focus-meter" data-role="focus-box" aria-hidden="true">
        <div class="hud-focus-label">FOCUS</div>
        <div class="hud-focus-track">
          <div class="hud-focus-fill" data-role="focus-fill"></div>
        </div>
      </div>
      <div class="hud-stamina" data-role="stamina-box" aria-hidden="true">
        <div class="hud-stamina-track">
          <div class="hud-stamina-fill" data-role="stamina-fill"></div>
        </div>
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
      <div class="hud-aim-hint" data-role="aim-hint" aria-hidden="true">
        RELEASE <kbd>Q</kbd> THROW LURE · <kbd>ESC</kbd> / <kbd>RMB</kbd> CANCEL
      </div>
      <div class="hud-loadout" data-role="loadout">
        <button type="button" class="hud-loadout-pill hud-loadout-pill--active" data-tool="pistol">
          <kbd>1</kbd><span>PISTOL</span>
        </button>
        <button type="button" class="hud-loadout-pill" data-tool="emp">
          <kbd>2/X</kbd><span data-role="emp-label">EMP · 1</span>
        </button>
        <button type="button" class="hud-loadout-pill" data-tool="smoke">
          <kbd>3/Z</kbd><span data-role="smoke-label">SMOKE · 2</span>
        </button>
        <div class="hud-loadout-pill" data-role="lure-pill">
          <kbd>Q</kbd><span>LURE</span>
        </div>
      </div>
    </div>
  `;

  container.appendChild(hud);

  const locationEl = hud.querySelector<HTMLElement>('[data-role="location"]')!;
  const objectiveEl = hud.querySelector<HTMLElement>('[data-role="objective"]')!;
  const timerEl = hud.querySelector<HTMLElement>('[data-role="timer"]')!;
  const godBadgeEl = hud.querySelector<HTMLElement>('[data-role="god-badge"]')!;
  const healthEl = hud.querySelector<HTMLElement>('[data-role="health"]')!;
  const focusVignetteEl = hud.querySelector<HTMLElement>('[data-role="focus-vignette"]')!;
  const hitFlashEl = hud.querySelector<HTMLElement>('[data-role="hit-flash"]')!;
  const downedEl = hud.querySelector<HTMLElement>('[data-role="downed-overlay"]')!;
  const extractedEl = hud.querySelector<HTMLElement>('[data-role="extracted-overlay"]')!;
  const extractedCardEl = hud.querySelector<HTMLElement>('[data-role="extracted-card"]')!;
  const extractedKickerEl = hud.querySelector<HTMLElement>('[data-role="extracted-kicker"]')!;
  const extractedRatingEl = hud.querySelector<HTMLElement>('[data-role="extracted-rating"]')!;
  const extractedSubtitleEl = hud.querySelector<HTMLElement>('[data-role="extracted-subtitle"]')!;
  const extractedNoteEl = hud.querySelector<HTMLElement>('[data-role="extracted-note"]')!;
  const statTimeEl = hud.querySelector<HTMLElement>('[data-stat="time"]')!;
  const statAlertsEl = hud.querySelector<HTMLElement>('[data-stat="alerts"]')!;
  const statNeutralizedEl = hud.querySelector<HTMLElement>('[data-stat="neutralized"]')!;
  const statUnhiddenEl = hud.querySelector<HTMLElement>('[data-stat="unhidden"]')!;
  const statBrokenCamsEl = hud.querySelector<HTMLElement>('[data-stat="broken-cams"]')!;
  const statShotsEl = hud.querySelector<HTMLElement>('[data-stat="shots"]')!;
  const interactPillEl = hud.querySelector<HTMLElement>('[data-role="interact-pill"]')!;
  const interactKeyEl = hud.querySelector<HTMLElement>('[data-role="interact-key"]')!;
  const interactLabelEl = hud.querySelector<HTMLElement>('[data-role="interact-label"]')!;
  const toastEl = hud.querySelector<HTMLElement>('[data-role="toast"]')!;
  const introHintEl = hud.querySelector<HTMLElement>('[data-role="intro-hint"]')!;
  const aimHintEl = hud.querySelector<HTMLElement>('[data-role="aim-hint"]')!;
  const staminaBoxEl = hud.querySelector<HTMLElement>('[data-role="stamina-box"]')!;
  const staminaFillEl = hud.querySelector<HTMLElement>('[data-role="stamina-fill"]')!;
  const focusBoxEl = hud.querySelector<HTMLElement>('[data-role="focus-box"]')!;
  const focusFillEl = hud.querySelector<HTMLElement>('[data-role="focus-fill"]')!;
  const resetBoxEl = hud.querySelector<HTMLElement>('[data-role="reset-box"]')!;
  const resetPctEl = hud.querySelector<HTMLElement>('[data-role="reset-pct"]')!;
  const resetFillEl = hud.querySelector<HTMLElement>('[data-role="reset-fill"]')!;
  const pipEls = Array.from(hud.querySelectorAll<HTMLElement>('[data-pip]'));
  const mapSelectEl = hud.querySelector<HTMLSelectElement>('[data-role="map-select"]');
  const styleBtnEl = hud.querySelector<HTMLButtonElement>('[data-role="style-btn"]');
  const dossierBtnEl = hud.querySelector<HTMLButtonElement>('[data-role="dossier-btn"]');
  const extractedDossierEl = hud.querySelector<HTMLButtonElement>('[data-role="extracted-dossier"]');
  const dossierSwitchEl = hud.querySelector<HTMLButtonElement>('[data-role="dossier-switch"]');
  const pistolPillEl = hud.querySelector<HTMLButtonElement>('[data-tool="pistol"]')!;
  const empPillEl = hud.querySelector<HTMLButtonElement>('[data-tool="emp"]')!;
  const empLabelEl = hud.querySelector<HTMLElement>('[data-role="emp-label"]')!;
  const smokePillEl = hud.querySelector<HTMLButtonElement>('[data-tool="smoke"]')!;
  const smokeLabelEl = hud.querySelector<HTMLElement>('[data-role="smoke-label"]')!;
  const lurePillEl = hud.querySelector<HTMLElement>('[data-role="lure-pill"]')!;

  if (mapSelectEl && callbacks.onSelectCompound) {
    mapSelectEl.addEventListener('change', () => {
      const nextId = mapSelectEl.value;
      mapSelectEl.blur();
      callbacks.onSelectCompound?.(nextId);
    });
  }
  if (styleBtnEl && callbacks.onCycleVisualMode) {
    styleBtnEl.addEventListener('click', () => {
      styleBtnEl.blur();
      callbacks.onCycleVisualMode?.();
    });
  }
  if (dossierBtnEl && callbacks.onOpenDossier) {
    dossierBtnEl.addEventListener('click', () => {
      dossierBtnEl.blur();
      callbacks.onOpenDossier?.();
    });
  }
  if (extractedDossierEl && callbacks.onOpenDossier) {
    extractedDossierEl.addEventListener('click', () => {
      callbacks.onOpenDossier?.();
    });
  }
  if (callbacks.onSelectTool) {
    pistolPillEl.addEventListener('click', () => {
      pistolPillEl.blur();
      callbacks.onSelectTool?.('pistol');
    });
    empPillEl.addEventListener('click', () => {
      empPillEl.blur();
      callbacks.onSelectTool?.('emp');
    });
    smokePillEl.addEventListener('click', () => {
      smokePillEl.blur();
      callbacks.onSelectTool?.('smoke');
    });
  }
  if (dossierSwitchEl && nextEntry && callbacks.onSelectCompound) {
    dossierSwitchEl.addEventListener('click', () => {
      callbacks.onSelectCompound?.(nextEntry.id);
    });
  }

  extractedKickerEl.textContent = `INFILTRATION REPORT · ${compoundName.toUpperCase()}`;

  let lastLocationKey = '';
  let lastObjective = '';
  let lastTimerText = '';
  let lastSummaryKey = '';
  let lastResetActive: boolean | null = null;
  let lastResetPct = -1;
  let lastHp = -1;
  let lastHealthVisible: boolean | null = null;
  let lastAlive: boolean | null = null;
  let lastExtracted: boolean | null = null;
  let lastAimHintMode = '';
  let lastLoadoutKey = '';
  let lastGodVisible: boolean | null = null;
  let lastVisualMode = '';
  let lastStaminaVisible: boolean | null = null;
  let lastStaminaPct = -1;
  let lastExhausted: boolean | null = null;
  let lastFocusVisible: boolean | null = null;
  let lastFocusPct = -1;
  let lastFocusDepleted: boolean | null = null;
  let lastInteractKey = '';
  let lastToastKey = '';
  let lastIntroActive: boolean | null = null;

  return {
    element: hud,

    update(state: HudState) {
      if (state.objectiveText !== lastObjective) {
        objectiveEl.textContent = state.objectiveText;
        lastObjective = state.objectiveText;
      }

      const locBanner = state.locationBannerText ?? '';
      if (locBanner !== lastLocationKey) {
        if (locBanner) {
          locationEl.textContent = locBanner;
          locationEl.classList.add('hud-location--visible');
          locationEl.setAttribute('aria-hidden', 'false');
        } else {
          locationEl.classList.remove('hud-location--visible');
          locationEl.setAttribute('aria-hidden', 'true');
        }
        lastLocationKey = locBanner;
      }

      const nextTimer = formatCompactTimer(state.elapsedSeconds);
      if (nextTimer !== lastTimerText) {
        timerEl.textContent = nextTimer;
        lastTimerText = nextTimer;
      }

      const godActive = Boolean(state.godMode);
      if (godActive !== lastGodVisible) {
        godBadgeEl.classList.toggle('hud-badge--god-active', godActive);
        godBadgeEl.setAttribute('aria-hidden', godActive ? 'false' : 'true');
        lastGodVisible = godActive;
      }

      if (styleBtnEl && state.visualMode && state.visualMode !== lastVisualMode) {
        styleBtnEl.textContent = VISUAL_MODE_LABELS[state.visualMode];
        lastVisualMode = state.visualMode;
      }

      const healthVisible =
        state.alive && !state.extracted && (state.hp < state.maxHp || state.hitFlash > 0.02);
      if (healthVisible !== lastHealthVisible) {
        healthEl.classList.toggle('hud-health--visible', healthVisible);
        healthEl.setAttribute('aria-hidden', healthVisible ? 'false' : 'true');
        lastHealthVisible = healthVisible;
      }

      if (state.hp !== lastHp) {
        for (let i = 0; i < pipEls.length; i++) {
          const filled = i < state.hp;
          pipEls[i].classList.toggle('hud-pip--filled', filled);
          pipEls[i].classList.toggle('hud-pip--critical', filled && state.hp === 1);
        }
        lastHp = state.hp;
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

      const summary = state.runSummary;
      const erasedOverride = Boolean(state.erasedOverride);
      const summaryKey = summary
        ? `${erasedOverride}:${summary.rating}:${summary.formattedTime}:${summary.alertsTriggered}:${summary.unhiddenBodies}:${summary.camerasDestroyed}:${summary.shotsFired}`
        : '';
      if (summary && summaryKey !== lastSummaryKey) {
        extractedCardEl.classList.toggle(
          'hud-extracted-card--no-trace',
          !erasedOverride && summary.rating === 'NO_TRACE',
        );
        extractedCardEl.classList.toggle(
          'hud-extracted-card--unseen',
          !erasedOverride && summary.rating === 'UNSEEN',
        );
        extractedCardEl.classList.toggle(
          'hud-extracted-card--compromised',
          erasedOverride || summary.rating === 'COMPROMISED',
        );
        extractedCardEl.classList.toggle('hud-extracted-card--erased', erasedOverride);
        if (erasedOverride) {
          extractedKickerEl.textContent = `FILE CLOSED · ${compoundName.toUpperCase()}`;
          extractedRatingEl.textContent = 'ERASED.';
          extractedSubtitleEl.textContent = `ACTUAL RATING: ${summary.title} · BETRAYED BY OIS`;
          extractedNoteEl.textContent = 'TO BE CONTINUED · MISSION 03: SALTGATE ANNEX';
          if (dossierSwitchEl) dossierSwitchEl.style.display = 'none';
        } else {
          extractedKickerEl.textContent = `INFILTRATION REPORT · ${compoundName.toUpperCase()}`;
          extractedRatingEl.textContent = summary.title;
          extractedSubtitleEl.textContent = summary.subtitle;
          extractedNoteEl.textContent = summary.note;
          if (dossierSwitchEl) dossierSwitchEl.style.display = '';
        }

        statTimeEl.textContent = summary.formattedTime;
        const totalAlerts = summary.alertsTriggered + summary.globalAlarmsTriggered;
        statAlertsEl.textContent = String(totalAlerts);
        statAlertsEl.classList.toggle('hud-dossier-value--alert', totalAlerts > 0);
        statNeutralizedEl.textContent = String(summary.guardsNeutralized);
        statUnhiddenEl.textContent = String(summary.unhiddenBodies);
        statUnhiddenEl.classList.toggle('hud-dossier-value--warn', summary.unhiddenBodies > 0);
        statBrokenCamsEl.textContent = String(summary.camerasDestroyed);
        statBrokenCamsEl.classList.toggle('hud-dossier-value--warn', summary.camerasDestroyed > 0);
        statShotsEl.textContent = String(summary.shotsFired);
        lastSummaryKey = summaryKey;
      }

      if (state.introActive !== lastIntroActive) {
        introHintEl.classList.toggle('hud-intro-hint--visible', state.introActive && !state.storyBlocking);
        introHintEl.setAttribute('aria-hidden', state.introActive && !state.storyBlocking ? 'false' : 'true');
        lastIntroActive = state.introActive;
      }

      const prompt =
        state.alive && !state.extracted && !state.introActive && !state.storyBlocking
          ? state.interactPrompt
          : null;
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

      const activeTool = state.activeTool ?? 'pistol';
      const empCharges = state.empCharges ?? 0;
      const smokeCharges = state.smokeCharges ?? 0;
      const smokeReady = state.smokeReady ?? smokeCharges > 0;
      const aimHintMode = state.aimingLure
        ? 'lure'
        : activeTool === 'smoke' && state.alive && !state.extracted
          ? 'smoke'
          : '';
      if (aimHintMode !== lastAimHintMode) {
        aimHintEl.classList.toggle('hud-aim-hint--visible', aimHintMode !== '');
        aimHintEl.setAttribute('aria-hidden', aimHintMode !== '' ? 'false' : 'true');
        if (aimHintMode === 'smoke') {
          aimHintEl.innerHTML =
            'CLICK <kbd>LMB</kbd> THROW SMOKE · <kbd>ESC</kbd> / <kbd>RMB</kbd> CANCEL';
        } else if (aimHintMode === 'lure') {
          aimHintEl.innerHTML =
            'RELEASE <kbd>Q</kbd> THROW LURE · <kbd>ESC</kbd> / <kbd>RMB</kbd> CANCEL';
        }
        lastAimHintMode = aimHintMode;
      }

      const loadoutKey = `${activeTool}:${empCharges}:${smokeCharges}:${smokeReady}:${state.lureReady}:${state.aimingLure}`;
      if (loadoutKey !== lastLoadoutKey) {
        pistolPillEl.classList.toggle('hud-loadout-pill--active', activeTool === 'pistol');
        empPillEl.classList.toggle('hud-loadout-pill--active', activeTool === 'emp');
        empPillEl.classList.toggle('hud-loadout-pill--emp', activeTool === 'emp');
        empPillEl.classList.toggle('hud-loadout-pill--empty', empCharges <= 0);
        empLabelEl.textContent = `EMP · ${empCharges}`;

        smokePillEl.classList.toggle('hud-loadout-pill--active', activeTool === 'smoke');
        smokePillEl.classList.toggle('hud-loadout-pill--smoke', activeTool === 'smoke');
        smokePillEl.classList.toggle('hud-loadout-pill--empty', smokeCharges <= 0);
        smokeLabelEl.textContent = `SMOKE · ${smokeCharges}`;

        lurePillEl.classList.toggle('hud-loadout-pill--active', state.aimingLure);
        lurePillEl.classList.toggle('hud-loadout-pill--empty', !state.lureReady);
        lastLoadoutKey = loadoutKey;
      }

      const staminaVisible =
        state.alive && !state.extracted && (state.stamina < 0.99 || state.sprinting);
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

      const conc = state.concentration ?? 1;
      const concDepleted = Boolean(state.concentrationDepleted);
      const focusVisible =
        state.alive && !state.extracted && (conc < 0.995 || Boolean(state.focusActive) || concDepleted);
      if (focusVisible !== lastFocusVisible) {
        focusBoxEl.classList.toggle('hud-focus-meter--visible', focusVisible);
        focusBoxEl.setAttribute('aria-hidden', focusVisible ? 'false' : 'true');
        lastFocusVisible = focusVisible;
      }
      const focusPct = Math.round(Math.max(0, Math.min(1, conc)) * 100);
      if (focusPct !== lastFocusPct) {
        focusFillEl.style.width = `${focusPct}%`;
        lastFocusPct = focusPct;
      }
      if (concDepleted !== lastFocusDepleted) {
        focusFillEl.classList.toggle('hud-focus-fill--depleted', concDepleted);
        lastFocusDepleted = concDepleted;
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
