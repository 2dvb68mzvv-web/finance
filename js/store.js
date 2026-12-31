// Enregistrement sur l'appareil. Option : code qui chiffre réellement les données
// (AES-GCM, clé dérivée du code par PBKDF2).

import { newProfile, cleanProfile } from './model.js';
import { today } from './dates.js';

const KEY = 'reste-v1';
const ITER = 310000;

const fresh = () => {
  const p = newProfile();
  return { v: 1, active: p.id, profiles: [p], ui: { theme: 'auto', palette: 'petrole', discret: false }, started: false, demo: false, lastExport: null, since: today() };
};

export let S = fresh();
export let saveError = false;
let key = null, salt = null, queue = Promise.resolve();
const subs = new Set();
export const onChange = fn => subs.add(fn);

export const P = () => S.profiles.find(p => p.id === S.active) || S.profiles[0];

export function clean(d) {
  const s = { ...fresh(), ...d, v: 1 };
  s.profiles = (Array.isArray(d.profiles) ? d.profiles : []).map(cleanProfile);
  if (!s.profiles.length) s.profiles = [newProfile()];
  if (!s.profiles.some(p => p.id === s.active)) s.active = s.profiles[0].id;
  s.ui = { theme: 'auto', palette: 'petrole', discret: false, ...(d.ui || {}) };
  return s;
}

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = v => {
  try { localStorage.setItem(KEY, JSON.stringify(v)); saveError = false; }
  catch { saveError = true; }
};

/** 'new' | 'ok' | 'locked' */
export function load() {
  const d = read();
  if (!d) return 'new';
  if (d.enc) return 'locked';
  S = clean(d);
  return S.started ? 'ok' : 'new';
}

export function save() {
  if (key) {
    const text = JSON.stringify(S), k = key, sa = salt;
    queue = queue.then(async () => write(await seal(text, k, sa))).catch(() => { saveError = true; });
  } else write(S);
}

/** Applique une modification, l'enregistre et redessine. Renvoie de quoi l'annuler. */
export function update(fn) {
  const before = JSON.stringify(S);
  fn(P(), S);
  save();
  subs.forEach(f => f());
  return () => { S = clean(JSON.parse(before)); save(); subs.forEach(f => f()); };
}
export function replaceAll(d) { S = clean(d); S.started = true; save(); subs.forEach(f => f()); }
export function wipe() { key = salt = null; S = fresh(); try { localStorage.removeItem(KEY); } catch { /* stockage bloqué */ } subs.forEach(f => f()); }

/** Données de l'ancienne app Finance2, si elles sont dans le même navigateur. */
export function oldFinance2() { try { return JSON.parse(localStorage.getItem('finance2-v1')); } catch { return null; } }

/* ---------- Chiffrement ---------- */

const b64 = u => { let s = ''; const a = new Uint8Array(u); for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const canLock = () => !!globalThis.crypto?.subtle;

async function derive(pass, sa) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sa, iterations: ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(text, k, sa) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(text));
  return { enc: 1, salt: b64(sa), iv: b64(iv), data: b64(data) };
}
async function open(box, k) {
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, k, unb64(box.data))));
}

export async function unlock(pass) {
  const box = read();
  try {
    const sa = unb64(box.salt), k = await derive(pass, sa);
    S = clean(await open(box, k));
    key = k; salt = sa;
    return true;
  } catch { return false; }
}
export async function setLock(pass) {
  if (!pass) { key = salt = null; save(); return; }
  salt = crypto.getRandomValues(new Uint8Array(16));
  key = await derive(pass, salt);
  save(); await queue;
}
export const isLocked = () => !!key;

/** Sauvegarde exportée, chiffrée si un mot de passe est donné. */
export async function backup(pass) {
  const d = { app: 'reste', v: 1, date: today(), data: S };
  if (!pass) return JSON.stringify(d, null, 1);
  const sa = crypto.getRandomValues(new Uint8Array(16));
  return JSON.stringify({ app: 'reste', v: 1, date: d.date, box: await seal(JSON.stringify(S), await derive(pass, sa), sa) });
}
export async function readBackup(d, pass) {
  if (d.box) return open(d.box, await derive(pass || '', unb64(d.box.salt)));
  return d.data;
}

// Deux onglets ouverts : le dernier enregistré fait foi.
globalThis.addEventListener?.('storage', e => {
  if (e.key !== KEY || key) return;
  const d = read();
  if (d && !d.enc) { S = clean(d); subs.forEach(f => f()); }
});
