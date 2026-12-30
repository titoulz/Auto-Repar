/* Lecture de photos demandée depuis un téléphone, par l'agence ou par un client pour son contrat. Le PC de l'agence (dossier lecteur/) vient chercher
   la demande, la fait lire par Claude, puis dépose la réponse.
   Tout passe par le cache temporaire de Vercel : rien n'est enregistré, et tout expire en 5 minutes.
     lecture:attente     numéro de la demande que le PC doit prendre
     lecture:<id>        son état : attente, lecture ou fait
     lecture:nb:<dossier>  lectures déjà demandées par un client
     lecture:<id>:<n>    ses photos, effacées dès que le PC les a prises */
import { randomBytes } from 'node:crypto';
import { getCache } from '@vercel/functions';

const DUREE = { ttl: 300 };
const FILE = 'lecture:attente';
const cle = id => `lecture:${id}`;
const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;
const PHOTO_MAX = 1_400_000;
const ERREURS = ['absent', 'connexion', 'limite'];

export const valides = (photos, max) => Array.isArray(photos) && photos.length > 0 && photos.length <= max
  && photos.every(p => typeof p === 'string' && p.length <= PHOTO_MAX && JPEG.test(p));

/* Un client ne peut pas épuiser l'abonnement du gérant : quelques lectures par contrat et par jour. */
const MAX_CLIENT = 6;
export async function autorise(dossier) {
  const c = getCache(), k = `lecture:nb:${dossier}`, n = await c.get(k) || 0;
  if (n >= MAX_CLIENT) return false;
  await c.set(k, n + 1, { ttl: 86400 });
  return true;
}

/* pour : « agence » ou le dossier du client, seul à pouvoir lire la réponse. */
export async function demander(photos, pour) {
  const c = getCache(), id = randomBytes(8).toString('hex');
  await Promise.all(photos.map((p, n) => c.set(`${cle(id)}:${n}`, p, DUREE)));
  await c.set(cle(id), { etat: 'attente', n: photos.length, pour }, DUREE);
  await c.set(FILE, id, DUREE);
  return id;
}

/* Suivi par le téléphone. Une demande effacée de la file par une autre y est remise. */
export async function suivre(id, pour) {
  const c = getCache(), s = await c.get(cle(id));
  if (!s || s.pour !== pour) return { etat: 'perdu' };
  if (s.etat === 'attente' && !await c.get(FILE)) await c.set(FILE, id, DUREE);
  if (s.etat === 'fait') await c.delete(cle(id));
  return { etat: s.etat, texte: s.texte, erreur: s.erreur };
}

/* Passage du PC, toutes les quelques secondes : une seule lecture du cache quand il n'y a rien. */
export async function prendre() {
  const c = getCache(), id = await c.get(FILE);
  if (!id) return null;
  const s = await c.get(cle(id));
  if (s?.etat !== 'attente') { await c.delete(FILE); return null; }
  await c.set(cle(id), { etat: 'lecture', pour: s.pour }, DUREE);
  await c.delete(FILE);
  const cles = Array.from({ length: s.n }, (_, n) => `${cle(id)}:${n}`);
  const photos = await Promise.all(cles.map(k => c.get(k)));
  await Promise.all(cles.map(k => c.delete(k)));
  if (photos.every(Boolean)) return { id, photos };
  await c.set(cle(id), { etat: 'fait', erreur: 'echec', pour: s.pour }, DUREE);
  return null;
}

export async function rendre(id, r) {
  const c = getCache(), s = await c.get(cle(id));
  if (s?.etat !== 'lecture') return;
  await c.set(cle(id), typeof r?.texte === 'string'
    ? { etat: 'fait', texte: r.texte.slice(0, 4000), pour: s.pour }
    : { etat: 'fait', erreur: ERREURS.includes(r?.erreur) ? r.erreur : 'echec', pour: s.pour }, DUREE);
}