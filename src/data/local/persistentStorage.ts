import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Safe JSON storage adapter backed by @react-native-async-storage/async-storage.
 * Degrades gracefully in headless/test environments when native storage is unavailable.
 */
export async function readPersistedMap<T>(storageKey: string): Promise<Map<string, T>> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) {
      return new Map();
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return new Map(Object.entries(parsed as Record<string, T>));
    }
    return new Map();
  } catch {
    return new Map();
  }
}

export async function writePersistedMap<T>(storageKey: string, map: Map<string, T>): Promise<void> {
  try {
    const serialized = JSON.stringify(Object.fromEntries(map.entries()));
    await AsyncStorage.setItem(storageKey, serialized);
  } catch {
    // Keep in-memory state intact even if disk write fails
  }
}

export async function removePersistedKey(storageKey: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(storageKey);
  } catch {
    // Ignore storage removal errors
  }
}
