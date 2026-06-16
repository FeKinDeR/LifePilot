export type StoredUser = {
  id?: number;
  username: string;
  password: string;
  createdAt: string;
};

export const demoUser: StoredUser = {
  id: 1,
  username: "felipe",
  password: "123456",
  createdAt: "2026-06-16T00:00:00.000Z",
};

const USERS_KEY = "lp-users";
const CURRENT_USER_KEY = "lp-current-user";
const AUTH_TOKEN_KEY = "lp-auth-token";
const THEME_KEY = "lp-dark";

export function withDemoUser<T extends StoredUser>(users: T[]) {
  return users.some((user) => user.username === demoUser.username)
    ? users
    : [demoUser as T, ...users];
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage may be unavailable in private contexts.
  }
}

export function readUsers<T extends StoredUser>() {
  return withDemoUser(readJson<T[]>(USERS_KEY, [demoUser as T]));
}

export function saveUsers<T extends StoredUser>(users: T[]) {
  writeJson(USERS_KEY, users);
}

export function readCurrentUsername() {
  try {
    return localStorage.getItem(CURRENT_USER_KEY);
  } catch {
    return null;
  }
}

export function saveCurrentUsername(username: string) {
  try {
    localStorage.setItem(CURRENT_USER_KEY, username);
  } catch {
    // localStorage may be unavailable in private contexts.
  }
}

export function clearCurrentUsername() {
  try {
    localStorage.removeItem(CURRENT_USER_KEY);
  } catch {
    // localStorage may be unavailable in private contexts.
  }
}

export function readAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveAuthToken(token: string) {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // localStorage may be unavailable in private contexts.
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // localStorage may be unavailable in private contexts.
  }
}

export function readDarkMode() {
  try {
    return localStorage.getItem(THEME_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveDarkMode(enabled: boolean) {
  try {
    localStorage.setItem(THEME_KEY, enabled ? "1" : "0");
  } catch {
    // localStorage may be unavailable in private contexts.
  }
}

export function getTaskStorageKey(username: string) {
  return `lp-tasks-${username}`;
}

export function getGoalStorageKey(username: string) {
  return `lp-goals-${username}`;
}
