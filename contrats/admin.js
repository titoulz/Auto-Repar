import {STATUTS,dateFr,eur,totaux} from './champs.js';
import {fabriquer,nomFichier,telecharger} from './pdf.js';
import {$,el,api,CLE_LECTURE,fermer,dialogue as ouvrir} from './commun.js';
import {MOBILE,associer,depuisPiece} from './lecture.js';
import {demarrer} from './demarrer.js';
import {qr} from './qr.js';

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
   el('div',{class:'row'},el('a',{class:'btn',href:'contrats.html#dossier='+d.id,text:'Ouvrir'}),b('QR code et lien',()=>lien(d))),
   el('details',{},el('summary',{text:'PDF, clôture et suppression'}),el('div',{class:'row'},b('PDF contrat',()=>pdf(d,'contrat')),b('PDF état descriptif',()=>pdf(d,'etat')),
    d.clos||d.statut!=='termine'?b(d.clos?'Rouvrir':'Clôturer',()=>cloturer(d)):null,b('Supprimer',()=>supprimer(d)))))}))}

const dialogue=(titre,...c)=>ouvrir(titre,false,...c);

const lien=d=>agir('',()=>montrerLien(d));
async function montrerLien(d,nouveau){const{jeton}=await api('lien',{id:d.id}),u=new URL('contrats.html#t='+jeton,location.href).href,t=`Bonjour, voici votre contrat de location AUTO REPAR à compléter et à signer : ${u}`;
 const copie=el('button',{class:'btn main',type:'button',text:'Copier le lien',onclick:async()=>{champ.select();try{await navigator.clipboard.writeText(u);copie.textContent='Lien copié'}catch{copie.textContent='Copiez le lien ci-dessus'}}});
 const champ=el('input',{readonly:true,value:u,'aria-label':'Lien client'});
 dialogue(nouveau?'Le client peut scanner ce code':'Lien à envoyer au client',qr(u,'QR code du contrat, à scanner par le client'),
  el('p',{text:'Avec l’appareil photo de son téléphone, le client ouvre le contrat, le complète, le signe et l’envoie.'}),el('p',{class:'note',text:(d.ttc?'':"Le tarif n'est pas renseigné : le client pourra remplir ses informations, mais pas signer. ")+'Toute personne qui a ce lien peut voir ce dossier.'}),champ,
  el('div',{class:'row'},copie,el('a',{class:'btn',href:`sms:${d.tel.replace(/[^\d+]/g,'')}?&body=${encodeURIComponent(t)}`,text:'SMS'}),el('a',{class:'btn',href:`mailto:?subject=${encodeURIComponent('Votre contrat de location AUTO REPAR')}&body=${encodeURIComponent(t)}`,text:'E-mail'}),nouveau?el('a',{class:'btn',href:'contrats.html#dossier='+d.id,text:'Ouvrir le contrat'}):null,el('button',{class:'btn',type:'button',text:'Fermer',onclick:fermer})))}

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
const expire=x=>{connexion();dire(x.message,true)};
$('piece').addEventListener('click',()=>depuisPiece({titre:'Créer un contrat depuis un document',bouton:'Créer le contrat',deconnecte:expire,async fini({D,remarque,photos},dit){
 dit('Création du contrat…');
 const d=await api('creer',{json:{D}});let texte='Champs remplis à partir des photos : vérifiez-les avec les documents, puis complétez les champs restés vides.'+(remarque?` À noter : ${remarque}`:'');
 if(photos.length)try{
  for(const p of photos)await api('photo',{id:d.id,photo:p.id,octets:p.blob});
  await api('enregistrer',{id:d.id,json:{rev:d.rev,D:d.D,photos:photos.map(p=>({id:p.id,cat:'contrat',legende:''}))}});
 }catch(x){console.error(x);texte+=" Les photos n'ont pas pu être jointes : ajoutez-les plus bas."}
 try{sessionStorage.setItem(CLE_LECTURE,JSON.stringify({id:d.id,texte}))}catch(e){}
 location.href='contrats.html#dossier='+d.id}}));

/* ---- Contrat démarré par l'agence, terminé par le client après avoir scanné le QR code ---- */
$('demarrer').addEventListener('click',()=>agir('Chargement…',async()=>{await demarrer(L,async d=>{
 await montrerLien({id:d.id,ttc:totaux(d.D).ttc,tel:''},true);
 L=await api('liste').catch(()=>L);render()},expire);dire('')}));

$('sortir').addEventListener('click',()=>agir('',async()=>{await api('deconnexion',{json:{}});L=[];connexion()}));
$('q').addEventListener('input',render);
$('filtre').append(...[['tous','Tous'],['actifs','Non terminés'],...Object.entries(STATUTS)].map(([v,t])=>el('option',{value:v,text:t})));
$('filtre').addEventListener('change',render);

function connexion(){$('gestion').hidden=true;$('liste').replaceChildren();$('connexion').hidden=false;$('mdp').value='';$('mdp').focus()}
async function charger(){L=await api('liste');$('connexion').hidden=true;$('gestion').hidden=false;render();dire('');if(!MOBILE)associer().catch(()=>{})}
$('connexion').addEventListener('submit',e=>{e.preventDefault();agir('Connexion…',async()=>{await api('connexion',{json:{motDePasse:$('mdp').value}});await charger()})});
dire('Chargement…');
charger().catch(x=>{if(x.code===401){connexion();dire('')}else dire(x.message,true)});
