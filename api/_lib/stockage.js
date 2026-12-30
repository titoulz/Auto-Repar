/* Stockage privé Vercel Blob :
   config/secret.json        clé de signature des sessions et des liens clients
   index.json                résumé de chaque dossier, pour la liste
   dossiers/<id>.json        contenu d'un dossier
   photos/<id>/<photo>.jpg   photos jointes
   L'offre gratuite limite les écritures : on n'écrit que lors d'un enregistrement. */
import { get, put, del, list, BlobPreconditionFailedError } from '@vercel/blob';

const PRIVE = { access: 'private' };

export async function lire(chemin) {
  /* Sans compression : une réponse compressée porte un ETag faible (W/"…"), refusé par ifMatch. */
  const r = await get(chemin, { ...PRIVE, useCache: false, headers: { 'accept-encoding': 'identity' } });
  if (r?.statusCode !== 200) return null;
  return { valeur: await new Response(r.stream).json(), etag: r.blob.etag.replace(/^W\//, '') };
}

/* etag absent : création, refusée si le fichier existe déjà. Renvoie false en cas de conflit. */
export async function ecrire(chemin, valeur, etag) {
  try {
    await put(chemin, JSON.stringify(valeur), {
      ...PRIVE, contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60,
      ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
    });
    return true;
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError) return false;
    if (!etag && await lire(chemin)) return false;
    throw e;
  }
}

export const cheminPhoto = (id, photo) => `photos/${id}/${photo}.jpg`;
export const ecrirePhoto = (id, photo, octets) =>
  put(cheminPhoto(id, photo), octets, { ...PRIVE, contentType: 'image/jpeg', addRandomSuffix: false, allowOverwrite: false });
export async function lirePhoto(id, photo) {
  /* Sans cache : une photo supprimée ne doit plus être lisible. */
  const r = await get(cheminPhoto(id, photo), { ...PRIVE, useCache: false });
  return r?.statusCode === 200 ? r.stream : null;
}
export const supprimer = chemins => chemins.length ? del(chemins) : undefined;

export async function lister(prefix) {
  const out = []; let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs.map(b => b.pathname));
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return out;
}
