import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { User } from '../recipes/types';

/**
 * The ONLY module allowed to touch SecureStore/localStorage for the auth
 * session. Every consumer (auth context, the import flow's pre-flight token
 * check, the premium plan-flip) must go through these functions — this is
 * the single-path discipline that prevents the class of bug where one part
 * of the app writes a session another part can't read.
 */

const TOKEN_KEY = 'comeya.session.token';
const USER_KEY = 'comeya.session.user';

export interface Session {
  token: string;
  user: User;
}

async function readItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof window === 'undefined' ? null : window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function writeItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function getSession(): Promise<Session | null> {
  const [token, rawUser] = await Promise.all([readItem(TOKEN_KEY), readItem(USER_KEY)]);
  if (!token || !rawUser) return null;
  try {
    return { token, user: JSON.parse(rawUser) as User };
  } catch {
    return null;
  }
}

export async function getStoredToken(): Promise<string | null> {
  return readItem(TOKEN_KEY);
}

export async function setSession(token: string, user: User): Promise<void> {
  await Promise.all([writeItem(TOKEN_KEY, token), writeItem(USER_KEY, JSON.stringify(user))]);
}

/** Patches the stored user (e.g. flipping `plan` to 'premium') and returns the merged user, or null if there's no active session. */
export async function updateStoredUser(patch: Partial<User>): Promise<User | null> {
  const session = await getSession();
  if (!session) return null;
  const nextUser: User = { ...session.user, ...patch };
  await writeItem(USER_KEY, JSON.stringify(nextUser));
  return nextUser;
}

export async function clearSession(): Promise<void> {
  await Promise.all([deleteItem(TOKEN_KEY), deleteItem(USER_KEY)]);
}
