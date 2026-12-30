import {F,IDENTITE,STATUTS,MAX_LECTURE,dateFr,dateValide,eur} from './champs.js';
import {fabriquer,nomFichier,telecharger} from './pdf.js';
import {$,el,api,reduire,idAlea,CLE_LECTURE} from './commun.js';

let L=[],occupe=false;
const dire=(t,bad)=>{$('msg').textContent=t;$('msg').className=bad?'bad':''};
async function agir(texte,f){if(occupe)return;occupe=true;dire(texte);
 try{await f()}catch(x){console.error(x);if(x.code===401)connexion();dire(x.code||x.message?.startsWith('Connexion')?x.message:"L'opération a échoué. Réessayez.",true)}
 occupe=false}

const simple=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function choisis(){const mots=simple($('q').value).split(/\s+/).filter(Boolean),f=$('filtre').value;
 return L.filter(d=>(f==='tous'||(f==='actifs'?d.statut!=='termine':d.statut===f))&&(t=>mots.every(m=>t.includes(m)||t.replace(/[\s-]/g,'').includes(m)))(simple([d.nom,d.tel,d.vehicule,d.immat,d.reservation].join(' '))))
  .sort((a,b)=>b.maj.localeCompare(a.maj))}
const nomDe=d=>d.nom||'Client à renseigner';

function render(){const l=choisis();
 $('compte').textContent=l.length?`${l.length} ${l.length>1?'contrats':'contrat'}`:L.length?'Aucun contrat ne correspond à cette recherche.':'Aucun contrat pour le moment. Créez-en un, puis envoyez le lien au client.';
 $('csv').disabled=$('zip').disabled=!l.length;
 $('liste').replaceChildren(...l.map(d=>{const b=(t,f)=>el('button',{class:'btn',type:'button',text:t,onclick:f});
  return el('li',{'data-id':d.id},el('div',{},el('h2',{text:nomDe(d)}),
   el('p',{text:[[d.vehicule,d.immat].filter(Boolean).join(', ')||'Véhicule à renseigner',d.depart&&`du ${dateFr(d.depart)}${d.retour?' au '+dateFr(d.retour):''}`].filter(Boolean).join(', ')}),
   el('p',{class:'note',text:[d.ttc?`${eur(d.ttc)} € TTC`:'Tarif à renseigner',d.photos&&`${d.photos} photo${d.photos>1?'s':''}`,'modifié le '+new Date(d.maj).toLocaleDateString('fr-FR')].filter(Boolean).join(', ')})),
   el('div',{},el('span',{class:'etat','data-s':d.statut,text:STATUTS[d.statut]})),
   el('div',{class:'row'},el('a',{class:'btn',href:'contrats.html#dossier='+d.id,text:'Ouvrir'}),b('Lien client',()=>lien(d)),b('PDF contrat',()=>pdf(d,'contrat')),b('PDF état descriptif',()=>pdf(d,'etat')),
    d.clos||d.statut!=='termine'?b(d.clos?'Rouvrir':'Clôturer',()=>cloturer(d)):null,b('Supprimer',()=>supprimer(d))))}))}

function dialogue(titre,...c){const d=$('dlg');d.setAttribute('aria-label',titre);d.replaceChildren(el('h2',{text:titre}),...c);d.showModal();return d}
const fermer=()=>$('dlg').close();

const lien=d=>agir('',async()=>{const{jeton}=await api('lien',{id:d.id}),u=new URL('contrats.html#t='+jeton,location.href).href,t=`Bonjour, voici votre contrat de location AUTO REPAR à compléter et à signer : ${u}`;
 const copie=el('button',{class:'btn main',type:'button',text:'Copier le lien',onclick:async()=>{champ.select();try{await navigator.clipboard.writeText(u);copie.textContent='Lien copié'}catch{copie.textContent='Copiez le lien ci-dessus'}}});
 const champ=el('input',{readonly:true,value:u,'aria-label':'Lien client'});
 dialogue('Lien à envoyer au client',el('p',{text:(d.ttc?'':"Le tarif n'est pas renseigné : le client pourra remplir ses informations, mais pas signer. ")+'Toute personne qui a ce lien peut voir ce dossier.'}),champ,
  el('div',{class:'row'},copie,el('a',{class:'btn',href:`sms:${d.tel.replace(/[^\d+]/g,'')}?&body=${encodeURIComponent(t)}`,text:'SMS'}),el('a',{class:'btn',href:`mailto:?subject=${encodeURIComponent('Votre contrat de location AUTO REPAR')}&body=${encodeURIComponent(t)}`,text:'E-mail'}),el('button',{class:'btn',type:'button',text:'Fermer',onclick:fermer})))});

async function documents(id,liste){const d=await api('dossier',{id}),cats=liste.flatMap(p=>p==='contrat'?['contrat']:['depart','retour']),ph=[];
 for(const p of d.photos)if(cats.includes(p.cat))ph.push({...p,octets:await(await api('photo',{id,photo:p.id})).arrayBuffer()});
 const out={};for(const p of liste)out[p]=await fabriquer(p,d.D,ph);return out}
const pdf=(d,p)=>agir('Création du PDF…',async()=>{telecharger((await documents(d.id,[p]))[p],nomFichier(p,d.nom));dire('PDF téléchargé.')});
const cloturer=d=>agir('Enregistrement…',async()=>{const r=await api('cloturer',{id:d.id,json:{clos:!d.clos}});L=L.map(x=>x.id===d.id?r:x);render();dire(r.clos?'Contrat clôturé.':'Contrat rouvert.')});
const supprimer=d=>dialogue('Supprimer ce contrat ?',el('p',{text:`Le contrat de ${nomDe(d)}, l'état descriptif et les photos seront effacés définitivement.`}),
 el('div',{class:'row'},el('button',{class:'btn main',type:'button',text:'Supprimer',onclick:()=>{fermer();agir('Suppression…',async()=>{await api('supprimer',{id:d.id,json:{}});L=L.filter(x=>x.id!==d.id);render();dire('Contrat supprimé.')})}}),el('button',{class:'btn',type:'button',text:'Annuler',onclick:fermer})));

/* Une cellule qui commence par = + - @ serait lue comme une formule par Excel. */
const cellule=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
const jour=()=>new Date().toLocaleDateString('sv-SE');
$('csv').addEventListener('click',()=>{const T=[['Client','Téléphone','Véhicule','Immatriculation','Réservation','Départ','Retour','Total TTC','Statut','Photos','Créé le','Modifié le'],
 ...choisis().map(d=>[d.nom,d.tel,d.vehicule,d.immat,d.reservation,dateFr(d.depart),dateFr(d.retour),d.ttc.toFixed(2).replace('.',','),STATUTS[d.statut],d.photos,new Date(d.cree).toLocaleDateString('fr-FR'),new Date(d.maj).toLocaleDateString('fr-FR')])];
 telecharger('\ufeff'+T.map(l=>l.map(cellule).join(';')).join('\r\n'),`contrats-${jour()}.csv`,'text/csv;charset=utf-8');dire('Tableau téléchargé.')});
$('zip').addEventListener('click',()=>agir('Préparation…',async()=>{const l=choisis(),z={},{zip}=await import('./fflate.js');
 for(const[i,d]of l.entries()){dire(`Préparation des PDF (${i+1} sur ${l.length})…`);const r=await documents(d.id,['contrat','etat']),n=`${d.depart||d.cree.slice(0,10)}-${nomFichier('contrat',d.nom).slice(0,-4).replace(/^contrat-?/,'')||'sans-nom'}-${d.id.slice(0,4)}`;
  z[n+'/contrat.pdf']=r.contrat;z[n+'/etat-descriptif.pdf']=r.etat}
 telecharger(await new Promise((ok,ko)=>zip(z,{level:0},(e,b)=>e?ko(e):ok(b))),`contrats-${jour()}.zip`,'application/zip');dire('PDF téléchargés.')}));

$('nouveau').addEventListener('click',()=>agir('Création…',async()=>{location.href='contrats.html#dossier='+(await api('creer',{json:{}})).id}));

/* ---- Contrat prérempli à partir de photos du permis ou de la pièce d'identité ---- */
const base64=b=>new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>ko(Error('illisible'));r.readAsDataURL(b)});
/* Le lecteur tourne sur le PC de l'agence (dossier lecteur/) et utilise l'abonnement Claude du gérant. */
const LECTEUR='http://localhost:47821/';
const MOBILE=/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));
const ECHEC='La lecture des photos a échoué. Réessayez, ou créez un contrat vide.';
const ERREURS={absent:"Claude Code n'est pas installé sur le PC de l'agence. Relancez-y l'installation du lecteur.",connexion:"Claude n'est plus connecté sur le PC de l'agence. Relancez-y l'installation du lecteur pour vous reconnecter.",
 limite:"La limite de l'abonnement Claude est atteinte. Réessayez plus tard, ou créez un contrat vide.",taille:'Photos trop lourdes. Envoyez-en moins à la fois.'};
const souci=m=>Object.assign(Error(m),{code:'lecteur'});
const local=(chemin,json)=>fetch(LECTEUR+chemin,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(json),signal:AbortSignal.timeout(150000)});
/* Depuis un téléphone ou un autre PC, la demande passe par le site ; le PC de l'agence vient la chercher. */
async function parLeSite(photos,arret){
 if(photos.reduce((n,p)=>n+p.length,0)>2900000)throw souci(ERREURS.taille);
 const{id}=await api('lecture',{json:{photos}}),debut=Date.now();
 while(!arret()){
  await new Promise(r=>setTimeout(r,2000));
  let s;try{s=await api('lecture',{id})}catch(x){if(x.code===401)throw x}
  const duree=Date.now()-debut;
  if(s?.etat==='fait')return s;
  if(s?.etat==='perdu')throw souci(ECHEC);
  if(s?.etat==='attente'&&duree>40000)throw souci("Le PC de l'agence ne répond pas. Vérifiez qu'il est allumé et connecté à Internet, puis ouvrez-y une fois cette page.");
  if(duree>180000)throw souci(ECHEC);
 }
 return{}}
async function lireDocuments(photos,arret){let r,o;
 if(!MOBILE)try{r=await local('lire',{photos})}catch{}
 o=r?await r.json().catch(()=>({})):await parLeSite(photos,arret);
 if(arret())return{};
 if(!o.texte)throw souci(ERREURS[o.erreur]||ECHEC);
 let lu;try{lu=JSON.parse(/\{[\s\S]*\}/.exec(o.texte)[0])}catch{throw souci(ECHEC)}
 const D={},t=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'',remarque=t(lu.remarque).slice(0,200);
 for(const k of IDENTITE){const v=t(lu[k]);if(v&&(F[k].t!=='date'||dateValide(v)))D[k]=v.slice(0,F[k].max||60)}
 if(!Object.keys(D).length)throw souci('Aucune information lisible sur ces photos. '+(remarque||'Reprenez-les de plus près, sans reflet.'));
 return{D,remarque}}
/* Sur le PC de l'agence, ouvrir cette page suffit : le lecteur reçoit un accès limité aux photos à lire. */
const associer=async()=>local('associer',{jeton:(await api('lecteur')).jeton});
function depuisPiece(){
 let ph=[],ferme=false,prepare=0;
 const g=el('div',{class:'photos'}),st=el('p',{role:'status'}),garder=el('input',{type:'checkbox',checked:true});
 const dit=(t,bad)=>{st.textContent=t;st.className=bad?'err':''};
 const creer=el('button',{class:'btn main',type:'button',text:'Créer le contrat',disabled:true,onclick:lancer});
 const dessine=()=>{creer.disabled=!ph.length||prepare>0;g.replaceChildren(...ph.map(p=>el('figure',{},el('img',{src:p.url,alt:'Photo du document'}),
  el('button',{type:'button',class:'lienbtn',text:'Retirer la photo',onclick:()=>{if(occupe)return;URL.revokeObjectURL(p.url);ph=ph.filter(x=>x!==p);dessine()}}))))};
 async function ajouter(e){const l=[...e.target.files];e.target.value='';if(occupe)return;dit('');prepare++;creer.disabled=true;
  for(const f of l){if(ph.length>=MAX_LECTURE){dit(`${MAX_LECTURE} photos au maximum.`,true);break}
   try{const blob=await reduire(f);ph.push({id:idAlea(),blob,url:URL.createObjectURL(blob)});dessine()}catch{dit(`Le fichier « ${f.name} » n'est pas une photo lisible.`,true)}}
  prepare--;dessine()}
 async function lancer(){if(occupe||prepare||!ph.length)return;occupe=true;creer.disabled=true;dit('Lecture des photos, quelques secondes…');
  try{
   const{D,remarque}=await lireDocuments(await Promise.all(ph.map(p=>base64(p.blob))),()=>ferme);
   if(ferme)return;
   dit('Création du contrat…');
   const d=await api('creer',{json:{D}});let texte='Champs remplis à partir des photos : vérifiez-les avec les documents, puis complétez les champs restés vides.'+(remarque?` À noter : ${remarque}`:'');
   if(garder.checked)try{
    for(const p of ph)await api('photo',{id:d.id,photo:p.id,octets:p.blob});
    await api('enregistrer',{id:d.id,json:{rev:d.rev,D:d.D,photos:ph.map(p=>({id:p.id,cat:'contrat',legende:''}))}});
   }catch(x){console.error(x);texte+=" Les photos n'ont pas pu être jointes : ajoutez-les plus bas."}
   try{sessionStorage.setItem(CLE_LECTURE,JSON.stringify({id:d.id,texte}))}catch(e){}
   location.href='contrats.html#dossier='+d.id;
  }catch(x){console.error(x);if(x.code===401){fermer();connexion();dire(x.message,true)}
   else dit(x.code||x.message?.startsWith('Connexion')?x.message:"L'opération a échoué. Réessayez.",true)}
  finally{occupe=false;creer.disabled=!ph.length}}
 /* Secours, si la liaison automatique a échoué : dit pourquoi. */
 async function relier(){if(occupe)return;occupe=true;dit('Liaison en cours…');
  try{let r;
   try{r=await associer()}catch(x){if(x.code)throw x;throw souci("Le lecteur ne répond pas sur ce PC. Installez-le ou relancez son installation.")}
   if(!r.ok)throw souci(r.status===404?"Le lecteur de ce PC est trop ancien. Relancez son installation.":'La liaison a échoué. Réessayez.');
   dit('Ce PC est relié : les photos envoyées depuis un téléphone seront lues ici tant qu’il est allumé.');
  }catch(x){console.error(x);if(x.code===401){fermer();connexion();dire(x.message,true)}else dit(x.message,true)}
  finally{occupe=false}}
 const depot=(t,a)=>el('label',{class:'btn depot'},t,el('input',{type:'file',accept:'image/*',onchange:ajouter,...a}));
 dialogue('Créer un contrat depuis un document',el('p',{text:`Ajoutez le permis et la pièce d’identité, recto et verso (${MAX_LECTURE} photos au maximum), bien nets et sans reflet.`}),
  el('div',{class:'row'},depot('Prendre une photo',{capture:'environment'}),depot('Choisir des photos',{multiple:true})),g,
  el('label',{class:'chk'},garder,'Joindre ces photos au contrat'),
  el('p',{class:'note',text:'Les photos sont envoyées à Claude (Anthropic) pour être lues.'}),st,
  el('div',{class:'row'},creer,el('button',{class:'btn',type:'button',text:'Annuler',onclick:fermer})),
  MOBILE?null:el('p',{class:'note'},'Ce PC a le lecteur installé ? ',el('button',{type:'button',class:'lienbtn',text:'Relier ce PC aux téléphones',onclick:relier})))
  .addEventListener('close',()=>{ferme=true;ph.forEach(p=>URL.revokeObjectURL(p.url))},{once:true});}
$('piece').addEventListener('click',depuisPiece);

$('sortir').addEventListener('click',()=>agir('',async()=>{await api('deconnexion',{json:{}});L=[];connexion()}));
$('q').addEventListener('input',render);
$('filtre').append(...[['tous','Tous'],['actifs','Non terminés'],...Object.entries(STATUTS)].map(([v,t])=>el('option',{value:v,text:t})));
$('filtre').addEventListener('change',render);

function connexion(){$('gestion').hidden=true;$('liste').replaceChildren();$('connexion').hidden=false;$('mdp').value='';$('mdp').focus()}
async function charger(){L=await api('liste');$('connexion').hidden=true;$('gestion').hidden=false;render();dire('');if(!MOBILE)associer().catch(()=>{})}
$('connexion').addEventListener('submit',e=>{e.preventDefault();agir('Connexion…',async()=>{await api('connexion',{json:{motDePasse:$('mdp').value}});await charger()})});
dire('Chargement…');
charger().catch(x=>{if(x.code===401){connexion();dire('')}else dire(x.message,true)});
