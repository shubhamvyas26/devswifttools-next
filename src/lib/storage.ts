/**
 * Simple localStorage utility
 * Handles all localStorage operations with error handling
 */

const STORAGE_PREFIX = 'devswift:';
const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;

// Check if localStorage is available
const isStorageAvailable = (): boolean => {
  try {
    if (typeof window === 'undefined') return false;
    const test = '__storage_test__';
    localStorage.setItem(test, test);
    localStorage.removeItem(test);
    return true;
  } catch {
    return false;
  }
};

// Get storage enabled state
export const isStorageEnabled = (): boolean => {
  if (!isStorageAvailable()) return false;
  try {
    const settings = localStorage.getItem(SETTINGS_KEY);
    if (!settings) return true; // Default to enabled
    const parsed = JSON.parse(settings);
    return parsed.enableStorage !== false; // Default to true if not set
  } catch {
    return true;
  }
};

// Set storage enabled state
export const setStorageEnabled = (enabled: boolean): void => {
  if (!isStorageAvailable()) return;
  try {
    const current = localStorage.getItem(SETTINGS_KEY);
    const settings = current ? JSON.parse(current) : {};
    settings.enableStorage = enabled;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

    // Clear all data if disabled
    if (!enabled) {
      clearAllStorage();
    }
  } catch (error) {
    console.error('Failed to update storage setting:', error);
  }
};

// Get item from localStorage
export const getItem = <T>(key: string, defaultValue?: T): T | null => {
  if (!isStorageAvailable() || !isStorageEnabled()) {
    return defaultValue ?? null;
  }

  try {
    const item = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!item) return defaultValue ?? null;
    return JSON.parse(item) as T;
  } catch (error) {
    console.error(`Failed to get item ${key}:`, error);
    return defaultValue ?? null;
  }
};

// Set item in localStorage
export const setItem = <T>(key: string, value: T): void => {
  if (!isStorageAvailable() || !isStorageEnabled()) {
    return;
  }

  try {
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch (error) {
    console.error(`Failed to set item ${key}:`, error);
  }
};

// Remove item from localStorage
export const removeItem = (key: string): void => {
  if (!isStorageAvailable()) return;

  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
  } catch (error) {
    console.error(`Failed to remove item ${key}:`, error);
  }
};

// Clear all app data (except settings)
export const clearAllStorage = (): void => {
  if (!isStorageAvailable()) return;

  try {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith(STORAGE_PREFIX) && key !== SETTINGS_KEY) {
        localStorage.removeItem(key);
      }
    });
  } catch (error) {
    console.error('Failed to clear storage:', error);
  }
};

// Get all stored keys (for debugging)
export const getAllKeys = (): string[] => {
  if (!isStorageAvailable()) return [];

  try {
    return Object.keys(localStorage)
      .filter(key => key.startsWith(STORAGE_PREFIX))
      .map(key => key.replace(STORAGE_PREFIX, ''));
  } catch {
    return [];
  }
};
