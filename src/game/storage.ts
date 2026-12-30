import {
  initDefaultGameState,
  sanitizeGameState,
  type WizardGameState,
} from './wizardGame';

const STATE_STORAGE_KEY = 'wizard_web_state_v1';
const KEEP_AWAKE_STORAGE_KEY = 'wizard_web_keep_awake_v1';

export function loadGameState(): WizardGameState {
  try {
    const raw = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) {
      return initDefaultGameState();
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeGameState(parsed);
  } catch {
    return initDefaultGameState();
  }
}

export function saveGameState(state: WizardGameState): boolean {
  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadKeepAwakePref(): boolean {
  try {
    return window.localStorage.getItem(KEEP_AWAKE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveKeepAwakePref(enabled: boolean): void {
  try {
    window.localStorage.setItem(KEEP_AWAKE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors (e.g., private browsing quota)
  }
}
