/* Flotte de véhicules, réservée à l'agence.
     flotte.json                       toutes les fiches
     photos/flotte-<id>/<photo>.jpg    leurs photos */
import { MAX_PHOTOS_VEHICULE, immatSimple, nb, nettoyerVehicule } from '../../contrats/champs.js';
import { lire, ecrire, ecrirePhoto, lirePhoto, cheminPhoto, supprimer, lister } from './stockage.js';

const FICHIER = 'flotte.json';
const dossier = id => `flotte-${id}`;

export const vehicules = async () => (await lire(FICHIER))?.valeur ?? [];

/* changer renvoie la nouvelle liste, ou null pour ne rien écrire. */
async function modifier(changer) {
  for (let i = 0; i < 8; i++) {
    const x = await lire(FICHIER), l = changer(x?.valeur ?? []);
    if (!l) return false;
    if (await ecrire(FICHIER, l, x?.etag)) return true;
    await new Promise(r => setTimeout(r, 50 + Math.random() * 200));
  }
  throw new Error('flotte occupée');
}

/* Renvoie la fiche, ou null si un autre véhicule a la même immatriculation. */
export async function enregistrer(id, b) {
  const V = nettoyerVehicule(b?.V), maintenant = new Date().toISOString();
  const photos = [...new Set(Array.isArray(b?.photos) ? b.photos : [])].filter(p => /^[a-f0-9]{16}$/.test(p)).slice(0, MAX_PHOTOS_VEHICULE);
  let fiche, retirees;
  const fait = await modifier(l => {
    if (l.some(v => v.id !== id && immatSimple(v.immat) === immatSimple(V.immat))) return null;
    const avant = l.find(v => v.id === id);
    retirees = (avant?.photos || []).filter(p => !photos.includes(p));
    fiche = { ...V, id, photos, cree: avant?.cree || maintenant, maj: maintenant };
    return [fiche, ...l.filter(v => v.id !== id)];
  });
  if (!fait) return null;
  await supprimer(retirees.map(p => cheminPhoto(dossier(id), p)));
  return fiche;
}

export async function retirer(id) {
  await modifier(l => l.some(v => v.id === id) ? l.filter(v => v.id !== id) : null);
  await supprimer(await lister(`photos/${dossier(id)}/`));
}

export const ajouterPhoto = (id, photo, octets) => ecrirePhoto(dossier(id), photo, octets);
export const photo = (id, p) => lirePhoto(dossier(id), p);

/* Un kilométrage saisi dans un contrat met à jour la fiche du véhicule, sans jamais le faire baisser. */
export async function suivreKm(avant, apres) {
  const km = Math.max(0, ...['depKm', 'eKm', 'effKm', 'rKm'].filter(k => apres[k] !== avant[k]).map(k => nb(apres[k])));
  const immat = immatSimple(apres.immat);
  if (!km || !immat) return;
  await modifier(l => l.some(v => immatSimple(v.immat) === immat && nb(v.km) < km)
    ? l.map(v => immatSimple(v.immat) === immat ? { ...v, km: String(km) } : v) : null);
}
