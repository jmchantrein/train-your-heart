import { useEffect, useState } from 'react';

// Fichiers personnalisés (image, vidéo, sons) stockés dans IndexedDB.
// Le profil ne garde qu'une référence "idb:<id>" : il reste léger dans localStorage
// et les fichiers survivent au rechargement.

const DB_NAME = 'coherence-media';
const STORE = 'files';
const PREFIX = 'idb:';
export const MEDIA_FIELDS = ['customImageUrl', 'customVideoUrl', 'customSoundTop', 'customSoundBottom', 'customAmbientSound'];

export const isLocalMedia = (value) => typeof value === 'string' && value.startsWith(PREFIX);

let dbPromise;
const openDb = () => {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
};

const tx = async (mode, fn) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
};

export const putMedia = async (file) => {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await tx('readwrite', (s) => s.put(file, id));
  return PREFIX + id;
};

const urlCache = new Map();
export const resolveMedia = async (value) => {
  if (!isLocalMedia(value)) return value || '';
  if (urlCache.has(value)) return urlCache.get(value);
  const blob = await tx('readonly', (s) => s.get(value.slice(PREFIX.length)));
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  urlCache.set(value, url);
  return url;
};

export const useMediaUrl = (value) => {
  const [url, setUrl] = useState(isLocalMedia(value) ? (urlCache.get(value) || '') : (value || ''));
  useEffect(() => {
    let alive = true;
    resolveMedia(value)
      .then((u) => alive && setUrl(u))
      .catch((e) => { console.error('Média introuvable :', value, e); if (alive) setUrl(''); });
    return () => { alive = false; };
  }, [value]);
  return url;
};

// Supprime les fichiers qu'aucun profil ne référence plus.
export const collectGarbage = async (profiles) => {
  const used = new Set(profiles.flatMap((p) => MEDIA_FIELDS.map((f) => p?.[f])).filter(isLocalMedia).map((v) => v.slice(PREFIX.length)));
  const keys = await tx('readonly', (s) => s.getAllKeys());
  const orphans = keys.filter((k) => !used.has(k));
  if (orphans.length) await tx('readwrite', (s) => { orphans.forEach((k) => s.delete(k)); });
};
