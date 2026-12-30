/* Champs remplis à partir de photos du permis ou de la pièce d'identité.
   La lecture est faite par le lecteur du PC de l'agence (dossier lecteur/), avec l'abonnement Claude du gérant. */
import {F,IDENTITE,MAX_LECTURE,dateValide} from './champs.js';
import {$,el,api,reduire,idAlea,dialogue,fermer} from './commun.js';

const LECTEUR='http://localhost:47821/';
export const MOBILE=/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));
const ECHEC='La lecture des photos a échoué. Réessayez, ou remplissez les champs à la main.';
const INDISPONIBLE="La lecture automatique n'est pas disponible pour le moment. Remplissez les champs à la main.";
const ERREURS={absent:"Claude Code n'est pas installé sur le PC de l'agence. Relancez-y l'installation du lecteur.",connexion:"Claude n'est plus connecté sur le PC de l'agence. Relancez-y l'installation du lecteur pour vous reconnecter.",
 limite:"La limite de l'abonnement Claude est atteinte. Réessayez plus tard, ou remplissez les champs à la main."};
const LOURD='Photos trop lourdes. Envoyez-en moins à la fois.';
const souci=m=>Object.assign(Error(m),{code:'lecteur'});
const base64=b=>new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>ko(Error('illisible'));r.readAsDataURL(b)});
const local=(chemin,json)=>fetch(LECTEUR+chemin,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(json),signal:AbortSignal.timeout(150000)});

/* Sur le PC de l'agence, ouvrir l'administration suffit : le lecteur reçoit un accès limité aux photos à lire. */
export const associer=async()=>local('associer',{jeton:(await api('lecteur')).jeton});

/* Depuis un téléphone ou un autre PC, la demande passe par le site ; le PC de l'agence vient la chercher. */
async function parLeSite(photos,arret,jeton){
 if(photos.reduce((n,p)=>n+p.length,0)>2900000)throw souci(LOURD);
 const{id:demande}=await api('lecture',{jeton,json:{photos}}),debut=Date.now();
 while(!arret()){
  await new Promise(r=>setTimeout(r,2000));
  let s;try{s=await api('lecture',{jeton,demande})}catch(x){if(x.code===401||x.code===403)throw x}
  const duree=Date.now()-debut;
  if(s?.etat==='fait')return s;
  if(s?.etat==='perdu')throw souci(ECHEC);
  if(s?.etat==='attente'&&duree>40000)throw souci(jeton?INDISPONIBLE:"Le PC de l'agence ne répond pas. Vérifiez qu'il est allumé et connecté à Internet, puis ouvrez-y une fois la page des contrats.");
  if(duree>180000)throw souci(ECHEC);
 }
 return{}}
/* jeton : accès du client ; son appareil n'a jamais de lecteur local. */
async function lireDocuments(photos,arret,jeton){let r,o;
 if(!MOBILE&&!jeton)try{r=await local('lire',{photos})}catch{}
 o=r?await r.json().catch(()=>({})):await parLeSite(photos,arret,jeton);
 if(arret())return{};
 if(!o.texte)throw souci(o.erreur==='taille'?LOURD:ERREURS[o.erreur]?(jeton?INDISPONIBLE:ERREURS[o.erreur]):ECHEC);
 let lu;try{lu=JSON.parse(/\{[\s\S]*\}/.exec(o.texte)[0])}catch{throw souci(ECHEC)}
 const D={},t=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'',remarque=t(lu.remarque).slice(0,200);
 for(const k of IDENTITE){const v=t(lu[k]);if(v&&(F[k].t!=='date'||dateValide(v)))D[k]=v.slice(0,F[k].max||60)}
 if(!Object.keys(D).length)throw souci('Aucune information lisible sur ces photos. '+(remarque||'Reprenez-les de plus près, sans reflet.'));
 return{D,remarque}}

/* fini({D,remarque,photos}, dit) : photos est vide si on ne souhaite pas les joindre. deconnecte : session expirée. */
export function depuisPiece({titre,bouton,jeton,fini,deconnecte,max=MAX_LECTURE}){
 let ph=[],ferme=false,prepare=0,occupe=false;
 const g=el('div',{class:'photos'}),st=el('p',{role:'status'}),garder=el('input',{type:'checkbox',checked:max>0,disabled:max<=0});
 const dit=(t,bad)=>{st.textContent=t;st.className=bad?'err':''};
 const ok=el('button',{class:'btn main',type:'button',text:bouton,disabled:true,onclick:lancer});
 const dessine=()=>{ok.disabled=!ph.length||prepare>0;g.replaceChildren(...ph.map(p=>el('figure',{},el('img',{src:p.url,alt:'Photo du document'}),
  el('button',{type:'button',class:'lienbtn',text:'Retirer la photo',onclick:()=>{if(occupe)return;URL.revokeObjectURL(p.url);ph=ph.filter(x=>x!==p);dessine()}}))))};
 async function ajouter(e){const l=[...e.target.files];e.target.value='';if(occupe)return;dit('');prepare++;ok.disabled=true;
  for(const f of l){if(ph.length>=MAX_LECTURE){dit(`${MAX_LECTURE} photos au maximum.`,true);break}
   try{const blob=await reduire(f);ph.push({id:idAlea(),blob,url:URL.createObjectURL(blob)});dessine()}catch{dit(`Le fichier « ${f.name} » n'est pas une photo lisible.`,true)}}
  prepare--;dessine()}
 async function lancer(){if(occupe||prepare||!ph.length)return;occupe=true;ok.disabled=true;dit('Lecture des photos, quelques secondes…');
  try{
   const r=await lireDocuments(await Promise.all(ph.map(p=>base64(p.blob))),()=>ferme,jeton);
   if(ferme)return;
   await fini({...r,photos:garder.checked?ph.slice(0,max).map(({id,blob})=>({id,blob})):[]},dit);
  }catch(x){console.error(x);if(x.code===401&&deconnecte){fermer();deconnecte(x)}
   else dit(x.code||x.message?.startsWith('Connexion')?x.message:"L'opération a échoué. Réessayez.",true)}
  finally{occupe=false;ok.disabled=!ph.length}}
 /* Secours, si la liaison automatique a échoué : dit pourquoi. */
 async function relier(){if(occupe)return;occupe=true;dit('Liaison en cours…');
  try{let r;
   try{r=await associer()}catch(x){if(x.code)throw x;throw souci("Le lecteur ne répond pas sur ce PC. Installez-le ou relancez son installation.")}
   if(!r.ok)throw souci(r.status===404?"Le lecteur de ce PC est trop ancien. Relancez son installation.":'La liaison a échoué. Réessayez.');
   dit('Ce PC est relié : les photos envoyées depuis un téléphone seront lues ici tant qu’il est allumé.');
  }catch(x){console.error(x);if(x.code===401&&deconnecte){fermer();deconnecte(x)}else dit(x.message,true)}
  finally{occupe=false}}
 const depot=(t,a)=>el('label',{class:'btn depot'},t,el('input',{type:'file',accept:'image/*',onchange:ajouter,...a}));
 dialogue(titre,false,el('p',{text:`Ajoutez le permis et la pièce d’identité, recto et verso (${MAX_LECTURE} photos au maximum), bien nets et sans reflet.`}),
  el('div',{class:'row'},depot('Prendre une photo',{capture:'environment'}),depot('Choisir des photos',{multiple:true})),g,
  el('label',{class:'chk'},garder,'Joindre ces photos au contrat'),
  el('p',{class:'note',text:jeton?'Vos photos sont envoyées à l’agence et à Claude (Anthropic, États-Unis) pour être lues. Vous pouvez aussi annuler et tout remplir à la main.':'Les photos sont envoyées à Claude (Anthropic) pour être lues.'}),st,
  el('div',{class:'row'},ok,el('button',{class:'btn',type:'button',text:'Annuler',onclick:fermer})),
  MOBILE||jeton?null:el('p',{class:'note'},'Ce PC a le lecteur installé ? ',el('button',{type:'button',class:'lienbtn',text:'Relier ce PC aux téléphones',onclick:relier})))
  .addEventListener('close',()=>{ferme=true;ph.forEach(p=>URL.revokeObjectURL(p.url))},{once:true});}
