/* Connexion de l'agence (mot de passe ADMIN_PASSWORD) et liens clients signés. */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { lire, ecrire } from './stockage.js';

const DUREE = 12 * 3600;
export const MDP_MIN = 12;
const motDePasse = () => process.env.ADMIN_PASSWORD || '';
export const configure = () => motDePasse().length >= MDP_MIN;
export const pourquoi = () => motDePasse()
  ? `Le mot de passe ADMIN_PASSWORD doit avoir au moins ${MDP_MIN} caractères.`
  : "L'espace d'administration n'est pas encore configuré : il manque ADMIN_PASSWORD.";

let secret;
async function cle() {
  if (secret) return secret;
  let s = await lire('config/secret.json');
  if (!s) {
    await ecrire('config/secret.json', { cle: randomBytes(32).toString('hex') });
    s = await lire('config/secret.json');
  }
  return (secret = s.valeur.cle);
}
const signer = async t => createHmac('sha256', await cle()).update(t).digest('base64url');
const h = s => createHash('sha256').update(String(s)).digest();
const egal = (a, b) => timingSafeEqual(h(a), h(b));

/* Changer le mot de passe déconnecte toutes les sessions ouvertes. */
const session = exp => signer(`session:${exp}:${h(motDePasse()).toString('hex')}`);

export const bonMotDePasse = m => configure() && typeof m === 'string' && egal(m, motDePasse());
export async function cookie() {
  const exp = Math.floor(Date.now() / 1000) + DUREE;
  return `agence=${exp}.${await session(exp)}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${DUREE}`;
}
export const cookieVide = 'agence=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0';
export async function estConnecte(req) {
  if (!configure()) return false;
  const m = /(?:^|;\s*)agence=(\d+)\.([\w-]+)/.exec(req.headers.get('cookie') || '');
  return !!m && +m[1] > Date.now() / 1000 && egal(m[2], await session(m[1]));
}

/* Accès du PC de l'agence, limité aux photos à lire. Changer le mot de passe l'annule. */
export const jetonLecteur = () => signer(`lecteur:${h(motDePasse()).toString('hex')}`);
export async function estLecteur(req) {
  const j = req.headers.get('x-lecteur');
  return !!j && configure() && egal(j, await jetonLecteur());
}

export const jeton = async id => `${id}.${await signer('client:' + id)}`;
export async function dossierDuJeton(req) {
  const m = /^([a-f0-9]{16})\.([\w-]{43})$/.exec(req.headers.get('x-dossier') || '');
  return m && egal(m[2], (await jeton(m[1])).split('.')[1]) ? m[1] : null;
}
