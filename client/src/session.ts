const sessionKey = 'imposter.session';
const nameKey = 'imposter.name';

export interface StoredSession {
  code: string;
  token: string;
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(sessionKey);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession) {
  localStorage.setItem(sessionKey, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(sessionKey);
}

export function loadName() {
  return localStorage.getItem(nameKey) ?? '';
}

export function saveName(name: string) {
  localStorage.setItem(nameKey, name);
}
