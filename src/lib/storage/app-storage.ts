import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Generic typed JSON key-value storage (AsyncStorage on native, backed by
 * IndexedDB/localStorage on web via the package's own web implementation).
 * Every non-sensitive local persistence need (cook history, and anything
 * added later) should be built on top of this, not on AsyncStorage directly.
 */
export async function getJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function setJSON<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeJSON(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}
