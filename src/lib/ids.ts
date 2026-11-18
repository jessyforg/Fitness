import { randomUUID } from 'expo-crypto';

/** A new UUID v4 for user-created rows. */
export function newId(): string {
  return randomUUID();
}
