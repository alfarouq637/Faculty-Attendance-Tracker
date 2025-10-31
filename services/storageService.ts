
const get = <T,>(key: string, defaultValue: T): T => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : defaultValue;
  } catch (error) {
    console.error(`Error getting item ${key} from localStorage`, error);
    return defaultValue;
  }
};

const set = <T,>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('storage_updated', { detail: { key } }));
  } catch (error) {
    console.error(`Error setting item ${key} in localStorage`, error);
  }
};

/**
 * Hashes a string using SHA-256.
 * In a real-world application, this would be handled on a secure server 
 * with salting and a slow hashing algorithm like Argon2 or bcrypt.
 * @param text The string to hash.
 * @returns A promise that resolves to the hex-encoded hash string.
 */
const hash = async (text: string): Promise<string> => {
  if (!text) return '';
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
};


export const storageService = {
  get,
  set,
  hash,
};