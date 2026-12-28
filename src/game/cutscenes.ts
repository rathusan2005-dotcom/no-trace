import type { VoiceId } from '../types/compound';
import type { DialogueLine } from './dialogue';
import type { RunRating } from './ratings';

export function getMissionIntroLines(compoundId: string): DialogueLine[] {
  if (compoundId === 'dockyard') {
    return [
      {
        id: 'm1-intro-1',
        speaker: 'VOSS [RADIO]',
        voice: 'voss_radio',
        text: "Alright, Ghost — Berth 04. Targets are housing a weaponized virus and they're shipping it out by morning. Grab their manifest from the office so we can track the rest of it.",
        anchor: { kind: 'player' },
        tone: 'radio',
        sfxBefore: 'radio_click',
        charsPerSec: 23,
        holdSec: 3.1,
      },
      {
        id: 'm1-intro-2',
        speaker: 'GHOST',
        voice: 'ghost',
        text: 'Bioweapon at a shipping yard? Quiet night for us. Keep the engine warm, Voss.',
        anchor: { kind: 'player' },
        tone: 'normal',
        charsPerSec: 23,
        holdSec: 2.8,
      },
      {
        id: 'm1-intro-3',
        speaker: 'VOSS [RADIO]',
        voice: 'voss_radio',
        text: "Go on, kid. In and out, no trace — first round's on me when we're done.",
        anchor: { kind: 'player' },
        tone: 'radio',
        charsPerSec: 23,
        holdSec: 2.8,
      },
    ];
  }
  if (compoundId === 'smugglers-haven') {
    return [
      {
        id: 'm2-intro-1',
        speaker: 'VOSS [RADIO]',
        voice: 'voss_radio',
        text: "Last stretch, Ghost. That manifest says they stashed the encrypted bioweapon drive inside the Main Warehouse vault. Grab it before they sell it off, and I'll have the van waiting on the east pier.",
        anchor: { kind: 'player' },
        tone: 'radio',
        sfxBefore: 'radio_click',
        charsPerSec: 23,
        holdSec: 3.1,
      },
      {
        id: 'm2-intro-2',
        speaker: 'GHOST',
        voice: 'ghost',
        text: "Copy that. Don't drink my coffee while I'm in there.",
        anchor: { kind: 'player' },
        tone: 'normal',
        charsPerSec: 23,
        holdSec: 2.6,
      },
      {
        id: 'm2-intro-3',
        speaker: 'VOSS [RADIO]',
        voice: 'voss_radio',
        text: 'No promises. Stay sharp out there.',
        anchor: { kind: 'player' },
        tone: 'radio',
        charsPerSec: 23,
        holdSec: 2.6,
      },
    ];
  }
  if (compoundId === 'saltgate-annex') {
    return [
      {
        id: 'm3-intro-1',
        speaker: 'GHOST',
        voice: 'ghost_quiet',
        text: "Still breathing. Voss didn't use a bullet.",
        anchor: { kind: 'player' },
        tone: 'whisper',
        charsPerSec: 17,
        holdSec: 3.1,
      },
    ];
  }
  if (compoundId === 'dockyard-occupied') {
    return [
      {
        id: 'm4-intro-1',
        speaker: 'GHOST',
        voice: 'ghost',
        text: 'Same warehouse. Different suits.',
        anchor: { kind: 'player' },
        tone: 'normal',
        charsPerSec: 20,
        holdSec: 3.0,
      },
    ];
  }
  if (compoundId === 'ois-hq-level42') {
    return [
      {
        id: 'm5-intro-1',
        speaker: 'GHOST',
        voice: 'ghost_quiet',
        text: 'Forty-two stories up. Every lock on this floor was built for me.',
        anchor: { kind: 'player' },
        tone: 'whisper',
        charsPerSec: 20,
        holdSec: 3.2,
      },
    ];
  }
  return [];
}

export function getM5ChiefInterrogationLines(guardId: string): DialogueLine[] {
  return [
    {
      id: 'm5-chief-1',
      speaker: 'GHOST',
      voice: 'ghost_quiet',
      text: 'Biometric airlock. Open it.',
      anchor: { kind: 'player' },
      tone: 'whisper',
      charsPerSec: 22,
      holdSec: 1.4,
    },
    {
      id: 'm5-chief-2',
      speaker: 'CHIEF OF SECURITY',
      voice: 'commander_shaky',
      text: "P-Protocol override's on my key—Executive Wing's open! Don't—",
      anchor: { kind: 'guard', guardId },
      tone: 'normal',
      charsPerSec: 28,
      holdSec: 2.2,
    },
  ];
}

export function getVossConfrontationLines(vossGuardId: string): DialogueLine[] {
  return [
    {
      id: 'm5-voss-1',
      speaker: 'VOSS',
      voice: 'voss_cold',
      text: 'Hardened cameras. Biometric check-ins. Three patrol layers.',
      anchor: { kind: 'guard', guardId: vossGuardId },
      tone: 'normal',
      charsPerSec: 22,
      holdSec: 2.4,
    },
    {
      id: 'm5-voss-2',
      speaker: 'VOSS',
      voice: 'voss_cold',
      text: 'I wrote the protocol myself. How did you get in?',
      anchor: { kind: 'guard', guardId: vossGuardId },
      tone: 'normal',
      charsPerSec: 22,
      holdSec: 2.4,
    },
    {
      id: 'm5-voss-3',
      speaker: 'GHOST',
      voice: 'ghost_quiet',
      text: 'You taught me to leave zero trace.',
      anchor: { kind: 'player' },
      tone: 'whisper',
      charsPerSec: 20,
      holdSec: 2.8,
    },
  ];
}

export function getM5BurnPivotLines(): DialogueLine[] {
  return [
    {
      id: 'm5-pivot-1',
      speaker: 'GHOST',
      voice: 'ghost_quiet',
      text: 'Not this time. Nobody replaces me.',
      anchor: { kind: 'player' },
      tone: 'whisper',
      charsPerSec: 18,
      holdSec: 3.2,
    },
  ];
}

export function getCommanderInterrogationLines(guardId: string): DialogueLine[] {
  return [
    {
      id: 'm4-interrogate-1',
      speaker: 'GHOST',
      voice: 'ghost_quiet',
      text: 'Where is Voss?',
      anchor: { kind: 'player' },
      tone: 'whisper',
      charsPerSec: 22,
      holdSec: 1.4,
    },
    {
      id: 'm4-interrogate-2',
      speaker: 'OIS COMMANDER',
      voice: 'commander_shaky',
      text: 'T-Tower. Executive floor. He thinks you died at Saltgate.',
      anchor: { kind: 'guard', guardId },
      tone: 'normal',
      charsPerSec: 28,
      holdSec: 2.2,
    },
  ];
}

export function getHassanReunionLines(x: number, z: number): DialogueLine[] {
  return [
    {
      id: 'm4-hassan-1',
      speaker: 'DR. HASSAN',
      voice: 'hassan',
      text: "Wait — you're the guy who took the manifest!",
      anchor: { kind: 'world', x, y: 5.0, z },
      tone: 'normal',
      charsPerSec: 24,
      holdSec: 2.6,
    },
    {
      id: 'm4-hassan-2',
      speaker: 'GHOST',
      voice: 'ghost',
      text: "I know. I'm getting you out.",
      anchor: { kind: 'player' },
      tone: 'normal',
      charsPerSec: 21,
      holdSec: 2.4,
    },
  ];
}

export function getObjectivePickupLines(
  compoundId: string,
  objectiveId: string,
): DialogueLine[] {
  if (compoundId === 'saltgate-annex' && objectiveId === 'obj-erased') {
    return [
      {
        id: 'm3-obj-erased',
        speaker: 'GHOST',
        voice: 'ghost_quiet',
        text: "They're already signing the next one.",
        anchor: { kind: 'player' },
        tone: 'whisper',
        charsPerSec: 18,
        holdSec: 3.0,
      },
    ];
  }
  if (compoundId === 'saltgate-annex' && objectiveId === 'obj-dockyard') {
    return [
      {
        id: 'm3-obj-dockyard',
        speaker: 'GHOST',
        voice: 'ghost_quiet',
        text: 'And they turned the Dockyard into a cage.',
        anchor: { kind: 'player' },
        tone: 'whisper',
        charsPerSec: 18,
        holdSec: 3.1,
      },
    ];
  }
  return [];
}

export function getArmoryRecoveryLines(hasFullHp: boolean): DialogueLine[] {
  return [
    {
      id: 'm3-armory-9mm',
      speaker: 'GHOST',
      voice: 'ghost',
      text: hasFullHp
        ? 'My piece. Tagged for the next guy. Full pulse—time to finish this.'
        : 'My piece. Tagged for the next guy. Still need a medkit.',
      anchor: { kind: 'player' },
      tone: 'normal',
      charsPerSec: 21,
      holdSec: 3.2,
    },
  ];
}

export function getFiringRangeNoLighterLines(): DialogueLine[] {
  return [
    {
      id: 'm3-range-lighter',
      speaker: 'GHOST',
      voice: 'ghost_quiet',
      text: 'Range gunfire covers a blast. Need a lighter.',
      anchor: { kind: 'player' },
      tone: 'whisper',
      charsPerSec: 21,
      holdSec: 2.8,
    },
  ];
}

export function getFiringRangeAccidentLines(x: number, z: number): DialogueLine[] {
  return [
    {
      id: 'm3-range-accident-1',
      speaker: 'RANGE SHOOTER 01',
      voice: 'guard_nervous',
      text: 'Whoa—did your burst just clip the fuel tank?!',
      anchor: { kind: 'world', x, y: 1.5, z },
      tone: 'normal',
      charsPerSec: 26,
      holdSec: 2.6,
    },
    {
      id: 'm3-range-accident-2',
      speaker: 'RANGE SHOOTER 02',
      voice: 'guard_whisper',
      text: 'Check the fence line before Command hears about it!',
      anchor: { kind: 'world', x, y: 1.5, z },
      tone: 'whisper',
      charsPerSec: 24,
      holdSec: 2.6,
    },
  ];
}

export function getVaultPickupLines(compoundId: string): DialogueLine[] {
  if (compoundId === 'smugglers-haven') {
    return [
      {
        id: 'm2-vault-1',
        speaker: 'GHOST',
        voice: 'ghost_quiet',
        text: "...Hold on. Phase-III cancer trials? This isn't a bioweapon at all.",
        anchor: { kind: 'player' },
        tone: 'whisper',
        charsPerSec: 17,
        holdSec: 3.8,
      },
    ];
  }
  return [];
}

export function getMissionOutroLines(
  compoundId: string,
  rating: RunRating,
): DialogueLine[] {
  if (compoundId === 'dockyard') {
    const line =
      rating === 'COMPROMISED'
        ? "Bit louder than your usual style, Ghost — don't sweat it, I'll bury the paperwork. Their crew's hiding the main drive in the old harbor slum. One last run tonight."
        : "Clean as always, kid. Got the shipping route right here — their crew's hiding the main drive in the old harbor slum. One last job tonight, then we grab that coffee.";
    return [
      {
        id: 'm1-outro-1',
        speaker: 'VOSS [RADIO]',
        voice: 'voss_radio',
        text: line,
        anchor: { kind: 'player' },
        tone: 'radio',
        sfxBefore: 'radio_click',
        charsPerSec: 23,
        holdSec: 3.4,
      },
    ];
  }
  if (compoundId === 'saltgate-annex') {
    return [
      {
        id: 'm3-outro-1',
        speaker: 'GHOST',
        voice: 'ghost',
        text: "Voss thinks I'm dead. Good. That makes me a ghost again.",
        anchor: { kind: 'player' },
        tone: 'normal',
        charsPerSec: 19,
        holdSec: 3.4,
      },
    ];
  }
  if (compoundId === 'dockyard-occupied') {
    return [
      {
        id: 'm4-outro-1',
        speaker: 'DR. HASSAN',
        voice: 'hassan',
        text: 'Where are you going?',
        anchor: { kind: 'player' },
        tone: 'normal',
        charsPerSec: 21,
        holdSec: 2.2,
      },
      {
        id: 'm4-outro-2',
        speaker: 'GHOST',
        voice: 'ghost',
        text: 'To close a file.',
        anchor: { kind: 'player' },
        tone: 'normal',
        charsPerSec: 19,
        holdSec: 3.0,
      },
    ];
  }
  return [];
}

// ---------------------------------------------------------------------------
// Mission 2 Betrayal Cutscene State Machine (East Harbor Pier Extraction Van)
// ---------------------------------------------------------------------------

export type BetrayalPhase =
  | 'idle'
  | 'tally'
  | 'ghost_line'
  | 'silence'
  | 'voss_reply'
  | 'ambush'
  | 'crt_static'
  | 'erased_stamp'
  | 'done';

export type BetrayalSfxEvent = 'takedown' | 'bag_crinkle' | 'radio_static' | 'crt_static';

export interface BetrayalTickResult {
  garbleVoices: VoiceId[];
  sfxEvents: BetrayalSfxEvent[];
  bgmDuckMode: 'none' | 'duck' | 'silence';
  finished: boolean;
}

export interface BetrayalStateSnapshot {
  active: boolean;
  phase: BetrayalPhase;
  phaseElapsed: number;
  evidenceCount: number;
  speaker: string;
  fullText: string;
  visibleText: string;
  tone: 'normal' | 'ominous' | 'whisper';
  vignetteClose: number;
  crtIntensity: number;
  stampSlammed: boolean;
  done: boolean;
}

export interface BetrayalCutsceneController {
  readonly state: BetrayalStateSnapshot;
  start(evidenceCount: number): void;
  update(dt: number): BetrayalTickResult;
  advance(): void;
  skipToEnd(): void;
  reset(): void;
}

const GHOST_LINE = "Voss... this isn't a bioweapon. It's a cure for cancer.";
const VOSS_REPLY = "It's a market disruption, Ghost. And you weren't supposed to read the file.";
const VOSS_FINAL = 'Never grow a conscience in my van. It ruins the math.';

const TALLY_SEC = 2.5;
const SILENCE_SEC = 2.2;
const AMBUSH_DELAY_SEC = 0.55;
const CRT_STATIC_SEC = 0.75;
const ERASED_STAMP_SEC = 1.65;

const GHOST_CPS = 16;
const VOSS_CPS = 17;
const VOSS_FINAL_CPS = 15;
const LINE_HOLD_GHOST = 1.4;
const LINE_HOLD_VOSS = 1.5;
const LINE_HOLD_FINAL = 1.6;

function isSpeakable(ch: string): boolean {
  return /[A-Za-z0-9]/.test(ch);
}

export function createBetrayalCutscene(): BetrayalCutsceneController {
  let phase: BetrayalPhase = 'idle';
  let phaseElapsed = 0;
  let evidenceCount = 0;
  let charProgress = 0;
  let lastChars = 0;
  let holdElapsed = 0;
  let charsSinceGarble = 1;
  let ambushTakedownFired = false;
  let ambushBagFired = false;
  let crtSfxFired = false;

  const enterPhase = (next: BetrayalPhase) => {
    phase = next;
    phaseElapsed = 0;
    charProgress = 0;
    lastChars = 0;
    holdElapsed = 0;
    charsSinceGarble = 2;
  };

  const getCurrentLineMeta = (): {
    speaker: string;
    text: string;
    voice: VoiceId;
    cps: number;
    hold: number;
    delay: number;
    tone: 'normal' | 'ominous' | 'whisper';
  } | null => {
    if (phase === 'ghost_line') {
      return {
        speaker: 'GHOST',
        text: GHOST_LINE,
        voice: 'ghost_quiet',
        cps: GHOST_CPS,
        hold: LINE_HOLD_GHOST,
        delay: 0,
        tone: 'whisper',
      };
    }
    if (phase === 'voss_reply') {
      return {
        speaker: 'VOSS',
        text: VOSS_REPLY,
        voice: 'voss_cold',
        cps: VOSS_CPS,
        hold: LINE_HOLD_VOSS,
        delay: 0,
        tone: 'ominous',
      };
    }
    if (phase === 'ambush') {
      return {
        speaker: 'VOSS',
        text: VOSS_FINAL,
        voice: 'voss_distorted',
        cps: VOSS_FINAL_CPS,
        hold: LINE_HOLD_FINAL,
        delay: AMBUSH_DELAY_SEC,
        tone: 'ominous',
      };
    }
    return null;
  };

  const getSnapshot = (): BetrayalStateSnapshot => {
    const meta = getCurrentLineMeta();
    let vignetteClose = 0;
    if (
      phase === 'ambush' ||
      phase === 'crt_static' ||
      phase === 'erased_stamp' ||
      phase === 'done'
    ) {
      vignetteClose = 1;
    }

    const crtIntensity =
      phase === 'crt_static'
        ? Math.max(0.25, 1 - phaseElapsed / CRT_STATIC_SEC * 0.4)
        : phase === 'erased_stamp'
          ? Math.max(0, 0.25 - phaseElapsed * 0.2)
          : 0;

    return {
      active: phase !== 'idle' && phase !== 'done',
      phase,
      phaseElapsed,
      evidenceCount,
      speaker: meta?.speaker ?? '',
      fullText: meta?.text ?? '',
      visibleText: meta ? meta.text.slice(0, lastChars) : '',
      tone: meta?.tone ?? 'normal',
      vignetteClose,
      crtIntensity,
      stampSlammed: phase === 'erased_stamp' && phaseElapsed >= 0.35,
      done: phase === 'done',
    };
  };

  return {
    get state() {
      return getSnapshot();
    },

    start(nextEvidenceCount: number) {
      evidenceCount = Math.max(0, nextEvidenceCount);
      ambushTakedownFired = false;
      ambushBagFired = false;
      crtSfxFired = false;
      enterPhase('tally');
    },

    update(dt: number): BetrayalTickResult {
      const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
      const garbleVoices: VoiceId[] = [];
      const sfxEvents: BetrayalSfxEvent[] = [];

      if (phase === 'idle' || phase === 'done') {
        return {
          garbleVoices,
          sfxEvents,
          bgmDuckMode: phase === 'done' ? 'silence' : 'none',
          finished: false,
        };
      }

      phaseElapsed += safeDt;

      if (phase === 'tally') {
        if (phaseElapsed >= TALLY_SEC) {
          enterPhase('ghost_line');
        }
        return {
          garbleVoices,
          sfxEvents,
          bgmDuckMode: 'duck',
          finished: false,
        };
      }

      if (phase === 'silence') {
        if (phaseElapsed >= SILENCE_SEC) {
          enterPhase('voss_reply');
        }
        return {
          garbleVoices,
          sfxEvents,
          bgmDuckMode: 'silence',
          finished: false,
        };
      }

      if (phase === 'crt_static') {
        if (!crtSfxFired) {
          crtSfxFired = true;
          sfxEvents.push('crt_static');
        }
        if (phaseElapsed >= CRT_STATIC_SEC) {
          enterPhase('erased_stamp');
        }
        return {
          garbleVoices,
          sfxEvents,
          bgmDuckMode: 'silence',
          finished: false,
        };
      }

      if (phase === 'erased_stamp') {
        if (phaseElapsed >= ERASED_STAMP_SEC) {
          enterPhase('done');
          return {
            garbleVoices,
            sfxEvents,
            bgmDuckMode: 'silence',
            finished: true,
          };
        }
        return {
          garbleVoices,
          sfxEvents,
          bgmDuckMode: 'silence',
          finished: false,
        };
      }

      // Line-typing phases: ghost_line, voss_reply, ambush
      if (phase === 'ambush') {
        if (!ambushTakedownFired) {
          ambushTakedownFired = true;
          sfxEvents.push('takedown');
        }
        if (phaseElapsed >= 0.45 && !ambushBagFired) {
          ambushBagFired = true;
          sfxEvents.push('bag_crinkle');
          sfxEvents.push('radio_static');
        }
      }

      const meta = getCurrentLineMeta();
      if (meta && phaseElapsed >= meta.delay) {
        const len = meta.text.length;
        if (lastChars < len) {
          charProgress = Math.min(len, charProgress + meta.cps * safeDt);
          const nextChars = Math.floor(charProgress);
          if (nextChars > lastChars) {
            const slice = meta.text.slice(lastChars, nextChars);
            let shouldBlip = false;
            for (const c of slice) {
              if (isSpeakable(c)) {
                charsSinceGarble += 1;
                if (charsSinceGarble >= 2) {
                  charsSinceGarble = 0;
                  shouldBlip = true;
                }
              }
            }
            if (shouldBlip) {
              garbleVoices.push(meta.voice);
            }
            lastChars = nextChars;
          }
        } else {
          holdElapsed += safeDt;
          if (holdElapsed >= meta.hold) {
            if (phase === 'ghost_line') enterPhase('silence');
            else if (phase === 'voss_reply') enterPhase('ambush');
            else if (phase === 'ambush') enterPhase('crt_static');
          }
        }
      }

      return {
        garbleVoices,
        sfxEvents,
        bgmDuckMode: 'silence',
        finished: false,
      };
    },

    advance() {
      if (phase === 'idle' || phase === 'done') return;
      if (phase === 'tally') {
        enterPhase('ghost_line');
        return;
      }
      if (phase === 'silence') {
        enterPhase('voss_reply');
        return;
      }
      if (phase === 'crt_static') {
        enterPhase('erased_stamp');
        return;
      }
      if (phase === 'erased_stamp') {
        enterPhase('done');
        return;
      }
      const meta = getCurrentLineMeta();
      if (!meta) return;
      if (phaseElapsed < meta.delay) {
        phaseElapsed = meta.delay;
        return;
      }
      if (lastChars < meta.text.length) {
        charProgress = meta.text.length;
        lastChars = meta.text.length;
        return;
      }
      if (phase === 'ghost_line') enterPhase('silence');
      else if (phase === 'voss_reply') enterPhase('ambush');
      else if (phase === 'ambush') enterPhase('crt_static');
    },

    skipToEnd() {
      if (phase === 'idle') return;
      enterPhase('done');
    },

    reset() {
      phase = 'idle';
      phaseElapsed = 0;
      evidenceCount = 0;
      charProgress = 0;
      lastChars = 0;
      holdElapsed = 0;
      charsSinceGarble = 2;
      ambushTakedownFired = false;
      ambushBagFired = false;
      crtSfxFired = false;
    },
  };
}
