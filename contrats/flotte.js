import {VEHICULE,MAX_PHOTOS_VEHICULE,versContrat,immatSimple,nettoyerVehicule,nb,eur} from './champs.js';
import {$,el,api,reduire,idAlea} from './commun.js';

let L=[],occupe=false;
const dire=(t,bad)=>{$('msg').textContent=t;$('msg').className=bad?'bad':''};
const lisible=x=>x.code||x.message?.startsWith('Connexion')?x.message:"L'opération a échoué. Réessayez.";
async function agir(texte,f,dit=dire){if(occupe)return;occupe=true;dit(texte);
 try{await f()}catch(x){console.error(x);if(x.code===401)location.href='admin.html';dit(lisible(x),true)}
 occupe=false}

const simple=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const nomDe=v=>`${v.marque} ${v.modele}`;
const adresse=(v,p)=>{const u=new URL('../api/dossiers',import.meta.url);u.search=new URLSearchParams({action:'vehiculePhoto',id:v.id,photo:p});return u.href};
const km=n=>nb(n).toLocaleString('fr-FR')+' km';

function render(){const mots=simple($('q').value).split(/\s+/).filter(Boolean);
 const l=L.filter(v=>(t=>mots.every(m=>t.includes(m)||t.replace(/[\s-]/g,'').includes(m)))(simple([v.marque,v.modele,v.immat,v.categorie].join(' '))))
  .sort((a,b)=>nomDe(a).localeCompare(nomDe(b),'fr')||a.immat.localeCompare(b.immat));
 $('compte').textContent=l.length?`${l.length} ${l.length>1?'véhicules':'véhicule'}`:L.length?'Aucun véhicule ne correspond à cette recherche.':'Aucun véhicule pour le moment. Ajoutez-en un : ses informations rempliront ensuite les contrats.';
 $('liste').replaceChildren(...l.map(v=>{const b=(t,f)=>el('button',{class:'btn',type:'button',text:t,onclick:f}),p=v.photos[0];
  return el('li',{'data-id':v.id},
   p?el('a',{class:'vignette',href:adresse(v,p),target:'_blank'},el('img',{src:adresse(v,p),alt:`Photo : ${nomDe(v)}`,loading:'lazy'})):el('div',{class:'vignette note',text:'Sans photo'}),
   el('div',{},el('h2',{text:nomDe(v)}),
    el('p',{text:[v.immat,v.categorie&&`catégorie ${v.categorie}`,v.carburant,v.km&&km(v.km)].filter(Boolean).join(', ')}),
    el('p',{class:'note',text:[v.franchise&&`franchise ${eur(nb(v.franchise))} €`,v.depot&&`dépôt ${eur(nb(v.depot))} €`,v.photos.length>1&&`${v.photos.length} photos`].filter(Boolean).join(', ')}),
    v.notes?el('p',{class:'note',text:v.notes}):null),
   el('div',{},v.etat==='Indisponible'?el('span',{class:'etat','data-s':'attente',text:v.etat}):null),
   el('div',{class:'row'},b('Créer un contrat',()=>contrat(v)),b('Modifier',()=>fiche(v)),b('Supprimer',()=>supprimer(v))))}))}

const contrat=v=>agir('Création du contrat…',async()=>{location.href='contrats.html#dossier='+(await api('creer',{json:{D:versContrat(v)}})).id});

const fermer=()=>$('dlg').close();
function dialogue(titre,large,...c){const d=$('dlg');d.className=large?'large':'';d.setAttribute('aria-label',titre);d.replaceChildren(el('h2',{text:titre}),...c);d.showModal();d.scrollTop=0;return d}
const supprimer=v=>dialogue('Supprimer ce véhicule ?',false,el('p',{text:`La fiche ${nomDe(v)} (${v.immat}) et ses photos seront effacées définitivement. Les contrats déjà créés ne changent pas.`}),
 el('div',{class:'row'},el('button',{class:'btn main',type:'button',text:'Supprimer',onclick:()=>{fermer();agir('Suppression…',async()=>{await api('vehiculeSupprimer',{id:v.id,json:{}});L=L.filter(x=>x.id!==v.id);render();dire('Véhicule supprimé.')})}}),
  el('button',{class:'btn',type:'button',text:'Annuler',onclick:fermer})));

/* ---- Fiche d'un véhicule ---- */
function champ(k,V,change){const f=VEHICULE[k],id='v-'+k,on={oninput:change,onchange:change};let i;
 if(f.t==='select'){i=el('select',{id,...on});if(!f.d)i.append(el('option',{value:'',text:'Non précisé'}));i.append(...f.o.map(o=>el('option',{value:o,text:o})))}
 else if(f.t==='area')i=el('textarea',{id,rows:3,maxlength:f.max,...on});
 else i=el('input',{id,type:'text',inputmode:{num:'numeric',eur:'decimal'}[f.t],maxlength:f.max||60,autocomplete:'off',...on});
 i.value=V[k]||f.d||'';
 return el('div',{class:'f w'+(f.w||6)},el('label',{for:id,text:f.l+(f.req?' (obligatoire)':'')}),i)}

function fiche(v){
 const id=v?.id||idAlea();let ph=(v?.photos||[]).map(p=>({id:p,url:adresse(v,p)})),modifie=false,prepare=0;
 const change=e=>{modifie=true;e.target.removeAttribute('aria-invalid');e.target.parentNode.querySelector('.err')?.remove()};
 const g=el('div',{class:'photos'}),st=el('p',{role:'status'}),dit=(t,bad)=>{st.textContent=t;st.className=bad?'err':''};
 const dessine=()=>g.replaceChildren(...ph.map((p,n)=>el('figure',{},el('img',{src:p.url,alt:`Photo ${n+1} du véhicule`}),
  el('div',{},n?el('button',{type:'button',class:'lienbtn',text:'Mettre en premier',onclick:()=>{if(occupe)return;ph=[p,...ph.filter(x=>x!==p)];modifie=true;dessine()}}):el('span',{class:'note',text:'Photo principale'})),
  el('button',{type:'button',class:'lienbtn',text:'Retirer la photo',onclick:()=>{if(occupe)return;ph=ph.filter(x=>x!==p);modifie=true;dessine()}}))));
 async function ajouter(e){const l=[...e.target.files];e.target.value='';if(occupe)return;dit('');prepare++;
  for(const f of l){if(ph.length>=MAX_PHOTOS_VEHICULE){dit(`${MAX_PHOTOS_VEHICULE} photos au maximum.`,true);break}
   try{const blob=await reduire(f);ph.push({id:idAlea(),blob,url:URL.createObjectURL(blob)});modifie=true;dessine()}catch{dit(`Le fichier « ${f.name} » n'est pas une photo lisible.`,true)}}
  prepare--}
 function lire(){const V={};let premier;form.querySelectorAll('.f .err').forEach(x=>x.remove());
  const faute=(k,m)=>{const i=$('v-'+k);i.setAttribute('aria-invalid','true');i.after(el('div',{class:'err',text:m}));premier??=i};
  for(const k in VEHICULE){const f=VEHICULE[k],t=V[k]=$('v-'+k).value.trim();
   if(f.req&&!t)faute(k,'À compléter.');
   else if(t&&(f.t==='num'||f.t==='eur')&&!nettoyerVehicule({[k]:t})[k])faute(k,'Indiquez un nombre.')}
  const double=V.immat&&L.find(x=>x.id!==id&&immatSimple(x.immat)===immatSimple(V.immat));
  if(double)faute('immat',`Cette plaque est déjà celle de : ${nomDe(double)}.`);
  if(premier){premier.scrollIntoView({block:'center'});premier.focus({preventScroll:true});return null}
  return V}
 const form=el('form',{novalidate:true,onsubmit:e=>{e.preventDefault();if(occupe)return;if(prepare){dit('Les photos se préparent encore, réessayez dans un instant.',true);return}
  const V=lire();if(!V)return;
  agir('Enregistrement…',async()=>{
   const neuves=ph.filter(p=>p.blob);
   for(const[i,p]of neuves.entries()){dit(`Envoi des photos (${i+1} sur ${neuves.length})…`);await api('vehiculePhoto',{id,photo:p.id,octets:p.blob});delete p.blob}
   dit('Enregistrement…');
   const r=await api('vehicule',{id,json:{V,photos:ph.map(p=>p.id)}});
   L=[r,...L.filter(x=>x.id!==id)];render();fermer();dire(v?'Véhicule enregistré.':'Véhicule ajouté.')},dit)}},
  el('div',{class:'grid'},...Object.keys(VEHICULE).map(k=>champ(k,v||{},change))),
  el('h3',{text:'Photos'}),g,
  el('div',{class:'row'},el('label',{class:'btn depot'},'Prendre une photo',el('input',{type:'file',accept:'image/*',capture:'environment',onchange:ajouter})),
   el('label',{class:'btn depot'},'Choisir des photos',el('input',{type:'file',accept:'image/*',multiple:true,onchange:ajouter}))),st,
  el('div',{class:'row'},el('button',{class:'btn main',text:'Enregistrer'}),el('button',{class:'btn',type:'button',text:'Annuler',onclick:()=>{if(!occupe)fermer()}})));
 dessine();
 const d=dialogue(v?'Modifier le véhicule':'Ajouter un véhicule',true,form);
 /* La touche Échap ne doit pas faire perdre une fiche en cours de saisie. */
 const echap=e=>{if(modifie||occupe)e.preventDefault()};
 d.addEventListener('cancel',echap);
 d.addEventListener('close',()=>{d.removeEventListener('cancel',echap);ph.forEach(p=>{if(p.url.startsWith('blob:'))URL.revokeObjectURL(p.url)})},{once:true});}

$('ajouter').addEventListener('click',()=>fiche());
$('q').addEventListener('input',render);
dire('Chargement…');
api('flotte').then(l=>{L=l;$('gestion').hidden=false;render();dire('')},x=>{if(x.code===401)location.replace('admin.html');else dire(x.message,true)});
