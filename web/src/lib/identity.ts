import { shortenAddress } from "./format";

const USERNAME_KEY = (address: string) => `payhold.username.${address.toLowerCase()}`;

/** The username chosen on this device for an address, or "". */
export function getUsername(address: string): string {
  if (!address) return "";
  try {
    return window.localStorage.getItem(USERNAME_KEY(address)) ?? "";
  } catch {
    return "";
  }
}

export function setUsername(address: string, name: string): void {
  try {
    window.localStorage.setItem(USERNAME_KEY(address), name.toLowerCase());
  } catch {
    // Private mode: the name simply will not persist.
  }
}

/** null when valid, else a plain error message. */
export function validateUsername(name: string): string | null {
  const clean = name.trim().toLowerCase();
  if (clean.length < 3) return "Use at least 3 characters.";
  if (clean.length > 20) return "Use at most 20 characters.";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(clean)) {
    return "Letters, numbers and hyphens only.";
  }
  return null;
}

/** @username when one was chosen on this device, else the shortened address. */
export function displayName(address: string, head = 8, tail = 5): string {
  const username = getUsername(address);
  return username ? `@${username}` : shortenAddress(address, head, tail);
}

/** Stable FNV-1a hash of a seed string. */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const AVATAR_VARIANT_KEY = (address: string) => `payhold.avatarVariant.${address.toLowerCase()}`;

export function getAvatarVariant(address: string): number {
  if (!address) return 0;
  try {
    return Math.max(0, Number(window.localStorage.getItem(AVATAR_VARIANT_KEY(address)) ?? 0) || 0);
  } catch {
    return 0;
  }
}

export function setAvatarVariant(address: string, variant: number): void {
  try {
    window.localStorage.setItem(AVATAR_VARIANT_KEY(address), String(Math.max(0, variant)));
  } catch {
    // Private mode: variant lasts this page load only via re-render.
  }
}
