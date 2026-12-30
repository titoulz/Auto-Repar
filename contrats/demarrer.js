/* « Démarrer un contrat » : l'agence choisit le véhicule, la durée et les tarifs, puis le client termine sur son téléphone. */
import {F,versContrat,immatSimple,totaux,eur,dateFr} from './champs.js';
import {$,el,api,photoVehicule,dialogue,fermer} from './commun.js';

const iso=d=>d.toLocaleDateString('sv-SE');
const plus=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const ecart=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const AUTRES=['voucher','reservation','compte','codeTarif','avenant','categorie','joursNb','joursPrix','kmNb','reglement','prepaiement'];

/* contrats : liste déjà chargée, pour signaler un véhicule déjà loué. fini(dossier) est appelé après la création. */
export async function demarrer(contrats,fini,deconnecte){
 const flotte=(await api('flotte')).sort((a,b)=>(a.etat==='Indisponible')-(b.etat==='Indisponible')||`${a.marque} ${a.modele}`.localeCompare(`${b.marque} ${b.modele}`,'fr'));
 const t=new Date(),D={avenant:'Non',depDate:iso(t),depHeure:t.toTimeString().slice(0,5),depLieu:'Lons-le-Saunier',retLieu:'Lons-le-Saunier'};
 let choisi=null,etape=0,occupe=false,jours=1;

 const montre=k=>{const i=$('d-'+k);if(i)i.value=D[k]||''};
 const faute=(i,m)=>{i.setAttribute('aria-invalid','true');i.parentNode.append(el('div',{class:'err',text:m}))};
 const net=i=>{i.removeAttribute('aria-invalid');i.parentNode.querySelector('.err')?.remove()};
 function champ(k,w,suite){const f=F[k],on=e=>{D[k]=e.target.value;net(e.target);suite?.();total()},a={id:'d-'+k,oninput:on,onchange:on};
  const i=f.t==='select'?el('select',a,...f.o.map(o=>el('option',{value:o,text:o}))):f.t==='area'?el('textarea',{...a,rows:2,maxlength:700})
   :el('input',{...a,type:{date:'date',time:'time'}[f.t]||'text',inputmode:{num:'numeric',eur:'decimal'}[f.t],maxlength:f.max||60,autocomplete:'off'});
  i.value=D[k]||'';return el('div',{class:'f w'+(w||f.w||6)},el('label',{for:'d-'+k,text:f.l}),i)}
 const grille=(...c)=>el('div',{class:'grid'},...c);

 /* 1. Véhicule */
 const cartes=el('div',{class:'cartes'}),aMain=el('div',{hidden:true},grille(...['marque','modele','immat'].map(k=>champ(k)))),erreur1=el('p',{class:'err',role:'status'});
 function choisir(v){
  const ancien=versContrat(choisi||{});for(const k in ancien)if(D[k]===ancien[k])delete D[k];
  if(!choisi||!v.id)for(const k of['marque','modele','immat'])delete D[k];
  choisi=v;Object.assign(D,versContrat(v));Object.keys(F).forEach(montre);
  aMain.hidden=!!v.id;erreur1.textContent='';dessine();total()}
 const carte=(v,...c)=>el('button',{type:'button',class:'carte','aria-pressed':String(choisi?choisi.id===v.id:false),disabled:v.etat==='Indisponible',onclick:()=>choisir(v)},...c);
 const dessine=()=>cartes.replaceChildren(...flotte.map(v=>carte(v,v.photos[0]?el('img',{src:photoVehicule(v.id,v.photos[0]),alt:'',loading:'lazy'}):el('span',{class:'vide',text:'Sans photo'}),
   el('strong',{text:`${v.marque} ${v.modele}`}),el('span',{text:v.immat+(v.etat==='Indisponible'?', indisponible':'')}))),
  carte({id:''},el('span',{class:'vide',text:'+'}),el('strong',{text:'Autre véhicule'}),el('span',{text:'Hors de la flotte'})));

 /* 2. Durée */
 const nbJours=el('input',{id:'d-jours',type:'text',inputmode:'numeric',maxlength:3,autocomplete:'off',oninput:e=>{const n=+e.target.value;net(e.target);if(Number.isInteger(n)&&n>0){duree(n);D.retDate=plus(D.depDate||iso(t),n);montre('retDate');total()}}});
 /* La durée et le forfait suivent les dates tant qu'ils n'ont pas été changés à la main. */
 function duree(n){const mot=x=>`${x} jour${x>1?'s':''}`;
  if(!D.duree||D.duree===mot(jours)){D.duree=mot(n);montre('duree')}
  if(!D.forfaitNb||D.forfaitNb===String(jours)){D.forfaitNb=String(n);montre('forfaitNb')}
  jours=n;[...raccourcis.children].forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.n===n)))}
 const fixer=n=>{nbJours.value=n;net(nbJours);duree(n);if(D.depDate)D.retDate=plus(D.depDate,n);montre('retDate');deja()};
 const raccourcis=el('div',{class:'row'},...[1,2,3,7,14,30].map(n=>el('button',{type:'button',class:'btn choix','data-n':n,text:n===1?'1 jour':`${n} jours`,onclick:()=>fixer(n)})));
 const parDate=()=>{if(D.depDate&&D.retDate){const n=Math.max(1,ecart(D.depDate,D.retDate));nbJours.value=n;duree(n)}deja()};
 const alerte=el('p',{class:'attention',role:'status',hidden:true});
 function deja(){const im=immatSimple(D.immat),c=im&&D.depDate&&D.retDate&&contrats.find(c=>c.statut!=='termine'&&immatSimple(c.immat)===im&&c.depart&&c.depart<=D.retDate&&(c.retour||c.depart)>=D.depDate);
  alerte.hidden=!c;if(c)alerte.textContent=`Ce véhicule est déjà sur le contrat de ${c.nom||'un client à renseigner'}, du ${dateFr(c.depart)}${c.retour?` au ${dateFr(c.retour)}`:''}. Vérifiez avant de continuer.`}

 /* 3. Tarifs */
 const ttc=el('p',{class:'total'});
 function total(){const x=totaux(D);ttc.replaceChildren(`Total HT ${eur(x.ht)} €, TVA 20 % ${eur(x.tva)} €. `,el('strong',{text:`Total TTC ${eur(x.ttc)} €`}));
  if(!x.ttc)ttc.append(' Sans tarif, le client ne pourra pas signer.')}

 const etapes=[
  el('section',{},cartes,aMain,erreur1),
  el('section',{hidden:true},el('h3',{text:'Combien de temps ?'}),raccourcis,
   grille(el('div',{class:'f w2'},el('label',{for:'d-jours',text:'Nombre de jours'}),nbJours),champ('depDate',2,()=>{if(D.depDate){D.retDate=plus(D.depDate,jours);montre('retDate')}deja()}),champ('depHeure',2),
    champ('retDate',2,parDate),champ('retHeure',2),champ('duree',2),champ('depLieu',3),champ('retLieu',3)),alerte),
  el('section',{hidden:true},grille(champ('forfaitNb',3),champ('forfait',3),champ('franchise',3),champ('depot',3),champ('depKm',2),champ('kmInclus',2),champ('kmPrix',2),champ('assurPrix',2),champ('prestaPrix',2),champ('carbuPrix',2),champ('prestations')),
   el('details',{},el('summary',{text:'Réservation, suppléments et règlement'}),grille(...AUTRES.map(k=>champ(k,3)))),ttc)];
 const TITRES=['Quel véhicule ?','Dates et durée','Tarifs et garanties'];
 const pas=el('p',{class:'note'}),st=el('p',{role:'status'});
 const avant=el('button',{class:'btn',type:'button',onclick:()=>{if(occupe)return;etape?aller(etape-1):fermer()}}),apres=el('button',{class:'btn main'});
 function aller(n){etape=n;etapes.forEach((s,i)=>{s.hidden=i!==n});pas.textContent=`Étape ${n+1} sur ${etapes.length} : ${TITRES[n]}`;st.textContent='';
  avant.textContent=n?'Précédent':'Annuler';apres.textContent=n===etapes.length-1?'Créer le QR code':'Suivant';if(n===1)deja();$('dlg').scrollTop=0}

 function valide(){const s=etapes[etape];s.querySelectorAll('.grid .err').forEach(e=>e.remove());s.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));
  const requis=l=>l.forEach(k=>{if(!(D[k]||'').trim())faute($('d-'+k),'À compléter.')});
  if(etape===0){if(!choisi){erreur1.textContent='Choisissez un véhicule.';return false}if(!choisi.id)requis(['marque','modele','immat'])}
  if(etape===1){requis(['depDate','depHeure','retDate','retHeure']);if(!(+nbJours.value>0))faute(nbJours,'Indiquez un nombre de jours.');
   if(D.retDate&&D.retHeure&&`${D.retDate}T${D.retHeure}`<=`${D.depDate}T${D.depHeure}`)faute($('d-retDate'),'Le retour doit être après le départ.')}
  if(etape===2)s.querySelectorAll('input').forEach(i=>{const f=F[i.id.slice(2)],v=i.value.replace(/[\s\u202f\u00a0]/g,'');if(v&&(f.t==='num'||f.t==='eur')&&!/^\d+([.,]\d+)?$/.test(v))faute(i,'Indiquez un nombre.')});
  const p=s.querySelector('[aria-invalid]');if(!p)return true;
  const plie=p.closest('details');if(plie)plie.open=true;p.scrollIntoView({block:'center'});p.focus({preventScroll:true});return false}

 const form=el('form',{novalidate:true,onsubmit:async e=>{e.preventDefault();if(occupe||!valide())return;
  if(etape<etapes.length-1){aller(etape+1);return}
  occupe=true;apres.disabled=true;st.className='';st.textContent='Création du contrat…';
  try{const d=await api('creer',{json:{D,fixer:true}});await fini(d)}
  catch(x){console.error(x);if(x.code===401){fermer();deconnecte(x)}else{st.className='err';st.textContent=x.code||x.message?.startsWith('Connexion')?x.message:"L'opération a échoué. Réessayez."}}
  occupe=false;apres.disabled=false}},pas,...etapes,st,el('div',{class:'row'},apres,avant));
 const d=dialogue('Démarrer un contrat',true,form),echap=e=>{if(choisi||occupe)e.preventDefault()};
 d.addEventListener('cancel',echap);d.addEventListener('close',()=>d.removeEventListener('cancel',echap),{once:true});
 D.retHeure=D.depHeure;montre('retHeure');dessine();fixer(1);total();aller(0)}
