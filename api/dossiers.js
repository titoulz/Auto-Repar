/* API des dossiers de location. Une seule fonction, l'action est dans ?action=…
   Trois accès : l'agence (cookie de session), le client (en-tête X-Dossier, limité à son dossier)
   et le PC qui lit les photos (en-tête X-Lecteur, limité aux actions travail et resultat). */
import { randomBytes } from 'node:crypto';
import { CLES_VEHICULE, DEMARRAGE, GROUPES, IDENTITE, LOCATION, SIG, estAgence, nettoyer, nettoyerPhotos, nettoyerVehicule, statut, totaux, verrouille, MAX_PHOTOS, MAX_LECTURE } from '../contrats/champs.js';
import { lire, ecrire, ecrirePhoto, lirePhoto, cheminPhoto, supprimer, lister } from './_lib/stockage.js';
import * as acces from './_lib/acces.js';
import * as lecture from './_lib/lecture.js';
import * as flotte from './_lib/flotte.js';

const ID = /^[a-f0-9]{16}$/;
const PHOTO_MAX = 2_000_000;
const JSON_MAX = 3_000_000;
class Refus extends Error { constructor(code, message) { super(message); this.code = code; } }

const reponse = (o, code = 200, h = {}) => new Response(JSON.stringify(o), {
  status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', ...h },
});
const chemin = id => `dossiers/${id}.json`;

const resume = d => {
  const { D } = d, t = v => String(v || '').trim().slice(0, 80);
  return {
    id: d.id, nom: t(D.nom || D.eClient), tel: t(D.tel), vehicule: t([D.marque, D.modele].filter(Boolean).join(' ') || D.eModele),
    immat: t(D.immat || D.eImmat), reservation: t(D.reservation), depart: t(D.depDate), retour: t(D.retDate),
    ttc: totaux(D).ttc, statut: statut(d), clos: !!d.clos, photos: d.photos.length, cree: d.cree, maj: d.maj,
  };
};

async function reconstruire() {
  const l = [];
  for (const c of await lister('dossiers/')) { const d = await lire(c); if (d) l.push(resume(d.valeur)); }
  return l;
}
async function majIndex(changer) {
  for (let i = 0; i < 8; i++) {
    const x = await lire('index.json');
    const l = x ? x.valeur : await reconstruire();
    if (await ecrire('index.json', changer(l), x?.etag)) return;
    await new Promise(r => setTimeout(r, 50 + Math.random() * 200));
  }
  throw new Error('index occupé');
}
const indexer = d => majIndex(l => [resume(d), ...l.filter(x => x.id !== d.id)]);

async function ouvrir(id) {
  const x = ID.test(id || '') ? await lire(chemin(id)) : null;
  if (!x) throw new Refus(404, "Ce dossier n'existe pas ou a été supprimé.");
  return x;
}
async function corps(req) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw new Refus(415, 'Format refusé.');
  const t = await req.text();
  if (t.length > JSON_MAX) throw new Refus(413, 'Dossier trop volumineux.');
  try { return JSON.parse(t); } catch { throw new Refus(400, 'Données illisibles.'); }
}

async function jpeg(req) {
  const o = Buffer.from(await req.arrayBuffer());
  if (o.length > PHOTO_MAX) throw new Refus(413, 'Photo trop lourde.');
  if (o.length < 4 || o[0] !== 0xff || o[1] !== 0xd8 || o[2] !== 0xff) throw new Refus(415, 'Seules les photos JPEG sont acceptées.');
  return o;
}

/* Le client ne modifie ni les champs de l'agence, ni ceux qu'elle a fixés en démarrant le contrat, ni une partie qu'il a déjà signée. */
function fusionClient(avant, recu, photosRecues) {
  const D = { ...avant.D };
  for (const g in GROUPES) {
    if (verrouille(avant.D, g)) continue;
    for (const k of GROUPES[g]) {
      if (estAgence(k) || fixes(avant).includes(k)) continue;
      if (k in recu) D[k] = recu[k]; else delete D[k];
    }
  }
  if (D.sClient && !verrouille(avant.D, 'contrat') && (!D.cgl || !D.nom || !totaux(D).ttc))
    throw new Refus(400, 'Le contrat ne peut pas encore être signé.');
  const libre = p => !verrouille(avant.D, p.cat);
  return { D, photos: [...avant.photos.filter(p => !libre(p)), ...photosRecues.filter(libre)] };
}

async function enregistrer(id, agence, b) {
  const { valeur: avant, etag } = await ouvrir(id);
  const conflit = new Refus(409, 'Ce dossier a été modifié entre-temps. Rechargez la page pour voir la dernière version.');
  if (b?.rev !== avant.rev) throw conflit;
  const recu = nettoyer(b.D), ph = nettoyerPhotos(b.photos);
  const apres = agence ? { D: recu, photos: ph } : fusionClient(avant, recu, ph);
  if (apres.photos.length > MAX_PHOTOS) throw new Refus(400, `${MAX_PHOTOS} photos au maximum par dossier.`);
  const maintenant = new Date().toISOString(), signe = { ...avant.signe };
  for (const k in SIG) {
    if (!apres.D[k]) delete signe[k];
    else if (apres.D[k] !== avant.D[k]) signe[k] = maintenant;
  }
  const d = { ...avant, ...apres, signe, rev: avant.rev + 1, maj: maintenant };
  if (!await ecrire(chemin(id), d, etag)) throw conflit;
  await indexer(d);
  const gardees = new Set(d.photos.map(p => p.id));
  await supprimer(avant.photos.filter(p => !gardees.has(p.id)).map(p => cheminPhoto(id, p.id)));
  if (agence) await flotte.suivreKm(avant.D, d.D).catch(console.error);
  return d;
}

const fixes = d => (d.fixes || []).filter(k => d.D[k]);
const vue = d => ({ id: d.id, fixes: fixes(d), rev: d.rev, D: d.D, photos: d.photos, signe: d.signe, clos: !!d.clos, statut: statut(d) });

async function traiter(req) {
  const url = new URL(req.url, 'http://local'), action = url.searchParams.get('action') || '', post = req.method === 'POST';
  if (post) {
    const o = req.headers.get('origin');
    if (o && new URL(o).host !== (req.headers.get('x-forwarded-host') || req.headers.get('host'))) throw new Refus(403, 'Origine refusée.');
  }
  if (post && action === 'connexion') {
    if (!acces.configure()) throw new Refus(503, acces.pourquoi());
    const b = await corps(req);
    if (!acces.bonMotDePasse(b?.motDePasse)) {
      await new Promise(r => setTimeout(r, 1000));
      throw new Refus(401, 'Mot de passe incorrect.');
    }
    return reponse({ ok: true }, 200, { 'Set-Cookie': await acces.cookie() });
  }
  if (post && action === 'deconnexion') return reponse({ ok: true }, 200, { 'Set-Cookie': acces.cookieVide });

  if (req.headers.has('x-lecteur')) {
    if (!await acces.estLecteur(req)) throw new Refus(401, 'Ce PC doit être relié à nouveau.');
    if (!post && action === 'travail') {
      const t = await lecture.prendre();
      return t ? reponse(t) : new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } });
    }
    if (post && action === 'resultat') {
      const b = await corps(req);
      if (!ID.test(b?.id || '')) throw new Refus(400, 'Demande inconnue.');
      await lecture.rendre(b.id, b);
      return reponse({ ok: true });
    }
    throw new Refus(403, 'Action refusée.');
  }

  const client = req.headers.has('x-dossier');
  let agence = false, id = url.searchParams.get('id');
  if (client) {
    id = await acces.dossierDuJeton(req);
    if (!id) throw new Refus(403, "Ce lien n'est pas valable. Demandez-en un nouveau à l'agence.");
  } else {
    if (!acces.configure()) throw new Refus(503, acces.pourquoi());
    if (!await acces.estConnecte(req)) throw new Refus(401, 'Connectez-vous.');
    agence = true;
  }

  if (!post) {
    if (action === 'dossier') return reponse(vue((await ouvrir(id)).valeur));
    if (action === 'photo') {
      const p = url.searchParams.get('photo');
      const s = ID.test(id || '') && ID.test(p || '') ? await lirePhoto(id, p) : null;
      if (!s) throw new Refus(404, 'Photo introuvable.');
      return new Response(s, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
    }
    if (agence && action === 'liste') return reponse((await lire('index.json'))?.valeur ?? await reconstruire());
    if (agence && action === 'flotte') return reponse(await flotte.vehicules());
    if (agence && action === 'vehiculePhoto') {
      const p = url.searchParams.get('photo');
      const s = ID.test(id || '') && ID.test(p || '') ? await flotte.photo(id, p) : null;
      if (!s) throw new Refus(404, 'Photo introuvable.');
      /* Une photo ne change jamais : le navigateur la garde, pour économiser les lectures du stockage. */
      return new Response(s, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=2592000, immutable' } });
    }
    if (agence && action === 'lecteur') return reponse({ jeton: await acces.jetonLecteur() });
    if (action === 'lecture') {
      const n = url.searchParams.get('demande');
      if (!ID.test(n || '')) throw new Refus(404, 'Demande inconnue.');
      return reponse(await lecture.suivre(n, agence ? 'agence' : id));
    }
    if (agence && action === 'lien') { await ouvrir(id); return reponse({ jeton: await acces.jeton(id) }); }
    throw new Refus(404, 'Action inconnue.');
  }

  if (action === 'enregistrer') return reponse(vue(await enregistrer(id, agence, await corps(req))));
  if (action === 'photo') {
    const { valeur: d } = await ouvrir(id), p = url.searchParams.get('photo');
    if (!ID.test(p || '')) throw new Refus(400, 'Photo refusée.');
    if (!agence && Object.keys(GROUPES).every(g => verrouille(d.D, g))) throw new Refus(403, 'Ce dossier est déjà signé.');
    await ecrirePhoto(id, p, await jpeg(req));
    return reponse({ ok: true });
  }
  if (action === 'lecture') {
    const b = await corps(req);
    if (!lecture.valides(b?.photos, MAX_LECTURE)) throw new Refus(400, 'Photos refusées.');
    if (!agence) {
      if (verrouille((await ouvrir(id)).valeur.D, 'contrat')) throw new Refus(403, 'Ce contrat est déjà signé.');
      if (!await lecture.autorise(id)) throw new Refus(429, 'Trop de lectures pour ce contrat. Remplissez les champs à la main.');
    }
    return reponse({ id: await lecture.demander(b.photos, agence ? 'agence' : id) });
  }
  if (!agence) throw new Refus(403, 'Action refusée.');
  if (action.startsWith('vehicule') && !ID.test(id || '')) throw new Refus(400, 'Véhicule inconnu.');
  if (action === 'vehicule') {
    const b = await corps(req), V = nettoyerVehicule(b?.V);
    if (!V.marque || !V.modele || !V.immat) throw new Refus(400, "Indiquez la marque, le modèle et l'immatriculation.");
    const v = await flotte.enregistrer(id, b);
    if (!v) throw new Refus(409, 'Un autre véhicule a déjà cette immatriculation. Rechargez la page.');
    return reponse(v);
  }
  if (action === 'vehiculePhoto') {
    const p = url.searchParams.get('photo');
    if (!ID.test(p || '')) throw new Refus(400, 'Photo refusée.');
    await flotte.ajouterPhoto(id, p, await jpeg(req));
    return reponse({ ok: true });
  }
  if (action === 'vehiculeSupprimer') { await flotte.retirer(id); return reponse({ ok: true }); }
  if (action === 'creer') {
    const b = await corps(req), maintenant = new Date().toISOString();
    const d = { id: randomBytes(8).toString('hex'), rev: 1, cree: maintenant, maj: maintenant, D: { avenant: 'Non', ...nettoyer(b?.D, [...IDENTITE, ...CLES_VEHICULE, ...DEMARRAGE]) }, photos: [], signe: {} };
    if (b?.fixer === true) d.fixes = LOCATION.filter(k => d.D[k]);
    if (!await ecrire(chemin(d.id), d)) throw new Error('identifiant déjà pris');
    await indexer(d);
    return reponse(vue(d));
  }
  if (action === 'cloturer') {
    const b = await corps(req), { valeur, etag } = await ouvrir(id);
    const d = { ...valeur, clos: b?.clos === true, rev: valeur.rev + 1, maj: new Date().toISOString() };
    if (!await ecrire(chemin(id), d, etag)) throw new Refus(409, 'Ce dossier a été modifié entre-temps. Rechargez la page.');
    await indexer(d);
    return reponse(resume(d));
  }
  if (action === 'supprimer') {
    await ouvrir(id);
    await supprimer([...await lister(`photos/${id}/`), chemin(id)]);
    await majIndex(l => l.filter(x => x.id !== id));
    return reponse({ ok: true });
  }
  throw new Refus(404, 'Action inconnue.');
}

async function handler(req) {
  try { return await traiter(req); }
  catch (e) {
    if (e instanceof Refus) return reponse({ erreur: e.message }, e.code);
    console.error(e);
    const absent = !process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN;
    return reponse({ erreur: absent ? "Le stockage des contrats n'est pas encore configuré." : 'Le service est momentanément indisponible. Réessayez.' }, absent ? 503 : 500);
  }
}
export const GET = handler;
export const POST = handler;
