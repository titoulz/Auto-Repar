/* Outils communs au formulaire et à l'administration. */
export const $=id=>document.getElementById(id);
export function el(t,a={},...c){const e=document.createElement(t);for(const k in a){if(k==='text')e.textContent=a[k];else if(k.startsWith('on'))e.addEventListener(k.slice(2),a[k]);else if(a[k]!==false&&a[k]!=null)e.setAttribute(k,a[k]===true?'':a[k])}e.append(...c.filter(x=>x!=null));return e}

/* Photo ramenée à 1600 px au plus, en JPEG. */
export function reduire(fichier){return new Promise((ok,ko)=>{const u=URL.createObjectURL(fichier),im=new Image();
 im.onerror=()=>{URL.revokeObjectURL(u);ko(Error('illisible'))};
 im.onload=()=>{const r=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*r);c.height=Math.round(im.naturalHeight*r);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
  c.toBlob(b=>b?ok(b):ko(Error('illisible')),'image/jpeg',.75)};im.src=u})}
export const idAlea=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');
/* Message affiché en haut du contrat que l'on vient de créer à partir de photos. */
export const CLE_LECTURE='contrat-lecture';

export const fermer=()=>$('dlg').close();
export function dialogue(titre,large,...c){const d=$('dlg');d.className=large?'large':'';d.setAttribute('aria-label',titre);d.replaceChildren(el('h2',{text:titre}),...c.filter(x=>x!=null));if(!d.open)d.showModal();d.scrollTop=0;return d}
export const photoVehicule=(id,photo)=>{const u=new URL('../api/dossiers',import.meta.url);u.search=new URLSearchParams({action:'vehiculePhoto',id,photo});return u.href};

/* jeton : accès d'un client à son dossier. Sans jeton, le cookie de l'agence est utilisé. */
export async function api(action,{id,photo,demande,jeton,json,octets}={}){
 const u=new URL('../api/dossiers',import.meta.url),post=json!==undefined||octets;u.searchParams.set('action',action);if(id)u.searchParams.set('id',id);if(photo)u.searchParams.set('photo',photo);if(demande)u.searchParams.set('demande',demande);
 let r;
 try{r=await fetch(u,{method:post?'POST':'GET',headers:{...(jeton&&{'X-Dossier':jeton}),...(post&&{'Content-Type':octets?'image/jpeg':'application/json'})},body:octets||(post?JSON.stringify(json):undefined)})}
 catch{throw Error('Connexion impossible. Vérifiez votre réseau et réessayez.')}
 if(r.ok)return action==='photo'&&!post?r.blob():r.json();
 const e=Error((await r.json().catch(()=>({}))).erreur||'Le service est momentanément indisponible. Réessayez.');e.code=r.status;throw e;}
