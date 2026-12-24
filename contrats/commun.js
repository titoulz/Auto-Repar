/* Outils communs au formulaire et à l'administration. */
export const $=id=>document.getElementById(id);
export function el(t,a={},...c){const e=document.createElement(t);for(const k in a){if(k==='text')e.textContent=a[k];else if(k.startsWith('on'))e.addEventListener(k.slice(2),a[k]);else if(a[k]!==false&&a[k]!=null)e.setAttribute(k,a[k]===true?'':a[k])}e.append(...c.filter(x=>x!=null));return e}

/* jeton : accès d'un client à son dossier. Sans jeton, le cookie de l'agence est utilisé. */
export async function api(action,{id,photo,jeton,json,octets}={}){
 const u=new URL('../api/dossiers',import.meta.url),post=json!==undefined||octets;u.searchParams.set('action',action);if(id)u.searchParams.set('id',id);if(photo)u.searchParams.set('photo',photo);
 let r;
 try{r=await fetch(u,{method:post?'POST':'GET',headers:{...(jeton&&{'X-Dossier':jeton}),...(post&&{'Content-Type':octets?'image/jpeg':'application/json'})},body:octets||(post?JSON.stringify(json):undefined)})}
 catch{throw Error('Connexion impossible. Vérifiez votre réseau et réessayez.')}
 if(r.ok)return action==='photo'&&!post?r.blob():r.json();
 const e=Error((await r.json().catch(()=>({}))).erreur||'Le service est momentanément indisponible. Réessayez.');e.code=r.status;throw e;}
