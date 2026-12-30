import {F,SIG,PAGES,GROUPES,TOUTES,JAUGE,MARK,MAX_PHOTOS,nettoyer,nettoyerPhotos,CLES_VEHICULE,versContrat,immatSimple,totaux as calculer,txt as texte,eur,estAgence,verrouille} from './champs.js';
import {fabriquer,modele,ansi,nomFichier,telecharger,PDFLib} from './pdf.js';
import {$,el,api,reduire,idAlea,CLE_LECTURE,fermer} from './commun.js';
import {depuisPiece} from './lecture.js';

/* Trois usages : #dossier=<id> pour l'agence connectée, #t=<jeton> pour le client d'un dossier,
   rien pour remplir et télécharger un PDF sans l'envoyer. */
const [,sorte,ref]=/^#(dossier|t)=(.+)$/.exec(location.hash)||[];
const AGENCE=sorte==='dossier',CLIENT=sorte==='t',acces=AGENCE?{id:ref}:{jeton:ref};
if(location.hash==='#agence')location.replace('admin.html');

const LIES={eModele:()=>[D.marque,D.modele].filter(Boolean).join(' '),eImmat:()=>D.immat,eClient:()=>D.nom,eContrat:()=>D.reservation||D.voucher,eAgence:()=>'LONS LE SAUNIER',eFranchise:()=>D.franchise,eKm:()=>D.depKm,eDate:()=>D.depDate,eHeure:()=>D.depHeure};
const CAR=[18,120,559,244];
const SCHEMA=new URL('schema.png',import.meta.url).href;
let D={},photos=[],flotte=[],dossier=null,tab='contrat',outil='raye',occupe=false,modifie=false;
/* photos : {id,cat,legende,blob?,url?} ; blob est présent tant que la photo n'est pas envoyée. */
const totaux=()=>calculer(D),txt=k=>texte(D,k);
const fige=g=>CLIENT&&!!dossier&&verrouille(dossier.D,g);
/* Brouillon gardé dans l'onglet en cas de rechargement (les photos n'y sont pas). */
const CLE='contrat-pointloc'+(ref?'-'+ref:'');
const save=()=>{modifie=true;try{sessionStorage.setItem(CLE,JSON.stringify({rev:dossier?.rev,D}))}catch(e){}reste()};
/* Ce qu'il manque au client avant d'envoyer la page affichée. */
function reste(){if(AGENCE)return;let n=0;
 for(const s of PAGES[tab]){if((s.ret&&!D.retour)||fige(groupe(s)))continue;
  n+=(s.f||[]).filter(k=>F[k].req&&!lecture(k)&&!(D[k]||'').trim()).length+(s.s||[]).filter(k=>!lecture(k)&&$('f-'+k)&&!D[k]).length;
  if(s.cgl&&$('f-cgl')&&!D.cgl)n++}
 if(!n&&$('msg').className==='bad')dire('');
 $('reste').textContent=$('envoyer').hidden&&ref?'':n?`Encore ${n} ${n>1?'éléments':'élément'} à compléter`:'Tout est complété.'}

/* Une signature ne vaut que pour ce qui a été signé : modifier le contenu ensuite l'efface.
   Les champs du décompte de retour restent modifiables après signature du départ. */
const APRES_RETOUR=['effDate','effHeure','effLieu','effKm','kmParcourus','joursNb','joursPrix','kmNb','kmPrix','carbuPrix','reglement'];
const redessine={};
function annulerSignatures(k){
 if(SIG[k]||k==='cgl')return;
 const c=PAGES.contrat.some(s=>(s.f||[]).includes(k));
 const l=c?(APRES_RETOUR.includes(k)?['sAgRet']:['sClient','sAgDep','sAgRet']):k[0]==='r'?['rSigC','rSigA']:['eSigC','eSigA'];
 const n=l.filter(x=>D[x]);if(!n.length)return;
 n.forEach(x=>{delete D[x];if(redessine[x])redessine[x]()});
 dire('Le document a changé après signature : il faut le signer à nouveau.',true);}
const set=(k,v)=>{if((D[k]||'')!==v)annulerSignatures(k);D[k]=v;save();const i=document.getElementById('f-'+k);if(i)i.removeAttribute('aria-invalid');const x=document.getElementById('x-'+k);if(x)x.remove();
 const z=$('ttc');if(z)z.replaceWith(totalBloc());};
const lecture=k=>!AGENCE&&(estAgence(k)||!!dossier?.fixes?.includes(k));

function champ(k){
 const f=F[k],id='f-'+k,w=el('div',{class:'f w'+(f.w||6)});
 if(f.t==='radio'){
  const g=el('div',{class:'opts',role:'radiogroup','aria-labelledby':'l-'+k,id,tabindex:-1});
  f.o.forEach(o=>g.append(el('label',{},el('input',{type:'radio',name:k,value:o,checked:D[k]===o,onchange:()=>set(k,o)}),o)));
  w.append(el('span',{class:'leg',id:'l-'+k,text:f.l}),g);return w;}
 let i;
 const on={onchange:e=>set(k,e.target.value),oninput:e=>set(k,e.target.value)};
 if(f.t==='select'||f.t==='jauge'){i=el('select',{id,...on});
  if(k!=='avenant')i.append(el('option',{value:'',text:'Choisir'}));
  (f.o||JAUGE).forEach(o=>i.append(el('option',{value:o,text:f.t==='jauge'?(o==='0'?'Vide':o==='1'?'Plein':o):o})));
  if(k==='avenant'&&!D[k])D[k]='Non';}
 else if(f.t==='area')i=el('textarea',{id,rows:4,maxlength:700,...on});
 else i=el('input',{id,type:{date:'date',time:'time',tel:'tel'}[f.t]||'text',inputmode:{num:'numeric',eur:'decimal'}[f.t],maxlength:f.max||60,autocomplete:f.ac||'off',...on});
 i.value=D[k]||'';
 w.append(el('label',{for:id,text:f.l}),i);return w;}

function totalBloc(){const t=totaux();return el('p',{id:'ttc',style:'margin:16px 0 0'},`Total HT ${eur(t.ht)} €, TVA 20 % ${eur(t.tva)} €. `,el('strong',{text:`Total TTC ${eur(t.ttc)} €`}));}

function signature(k){
 const s=SIG[k],c=el('canvas',{class:'sig',id:'f-'+k,'aria-label':s.l,tabindex:0});
 const w=el('div',{},el('h3',{text:s.l}),c,el('div',{class:'row'},el('button',{class:'btn',type:'button',text:'Effacer',onclick:()=>{delete D[k];save();draw()}}),el('span',{class:'note',text:'Signez avec le doigt ou la souris.'})));
 let g,last,box;
 function draw(){box=c.getBoundingClientRect();if(!box.width)return;c.width=box.width*2;c.height=box.height*2;g=c.getContext('2d');g.scale(2,2);g.lineWidth=2.4;g.lineCap=g.lineJoin='round';g.strokeStyle='#14233f';
  if(D[k]){const im=new Image();im.onload=()=>{const r=Math.min(box.width/im.width,box.height/im.height,.5);g.drawImage(im,(box.width-im.width*r)/2,(box.height-im.height*r)/2,im.width*r,im.height*r)};im.src=D[k]}}
 const pt=e=>{const b=c.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
 c.addEventListener('pointerdown',e=>{e.preventDefault();c.setPointerCapture(e.pointerId);last=pt(e);g.beginPath();g.moveTo(...last);g.lineTo(last[0]+.1,last[1]);g.stroke()});
 c.addEventListener('pointermove',e=>{if(!last)return;const p=pt(e);g.beginPath();g.moveTo(...last);g.lineTo(...p);g.stroke();last=p});
 const fin=()=>{if(!last)return;last=null;set(k,rogner(c))};
 c.addEventListener('pointerup',fin);c.addEventListener('pointercancel',fin);
 redessine[k]=draw;requestAnimationFrame(draw);return w;}
function rogner(c){const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data;let a=c.width,b=c.height,x2=0,y2=0;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]){if(x<a)a=x;if(x>x2)x2=x;if(y<b)b=y;if(y>y2)y2=y}
 const o=document.createElement('canvas');o.width=x2-a+9;o.height=y2-b+9;o.getContext('2d').drawImage(c,4-a,4-b);return o.toDataURL('image/png');}

const NS='http://www.w3.org/2000/svg';
const sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
function voiture(){
 const w=el('div',{},el('p',{class:'note',text:'Choisissez un type de défaut, puis touchez le schéma à cet endroit. Touchez un repère pour le retirer.'}));
 const r=el('div',{class:'row'});
 for(const t in MARK)r.append(el('button',{type:'button',class:'btn'+(t===outil?' on':''),'aria-pressed':t===outil,text:MARK[t],onclick:e=>{outil=t;[...r.children].forEach(b=>{const on=b===e.target;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}}));
 const s=sv('svg',{viewBox:CAR.join(' '),role:'img','aria-label':'Schéma du véhicule'});
 const im=sv('image',{x:CAR[0],y:CAR[1],width:CAR[2],height:CAR[3],href:SCHEMA,preserveAspectRatio:'none'});
 const g=sv('g',{});s.append(im,g);
 const dessine=()=>{g.replaceChildren();(D.marks||[]).forEach((m,i)=>{const q=sv('g',{stroke:'#d3182a','stroke-width':1.6,fill:'none',style:'cursor:pointer'}),{x,y}=m;
  if(m.t==='raye')q.append(sv('path',{d:`M${x-7} ${y}h14`}));if(m.t==='casse')q.append(sv('path',{d:`M${x-5} ${y-4}l10 8m0-8l-10 8`}));
  if(m.t==='enfonce')q.append(sv('circle',{cx:x,cy:y,r:6}));if(m.t==='brule')q.append(sv('circle',{cx:x,cy:y,r:3.2,fill:'#d3182a'}));
  q.append(sv('circle',{cx:x,cy:y,r:9,stroke:'none',fill:'transparent'}));
  q.addEventListener('click',e=>{e.stopPropagation();annulerSignatures('marks');D.marks.splice(i,1);save();dessine()});g.append(q)})};
 s.addEventListener('click',e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(s.getScreenCTM().inverse());annulerSignatures('marks');(D.marks=D.marks||[]).push({t:outil,x:+p.x.toFixed(1),y:+p.y.toFixed(1)});save();dessine()});
 dessine();w.append(r,el('div',{class:'car'},s));return w;}

/* ---- Photos ---- */
async function chargerPhoto(p){if(!p.data)p.data=p.blob||await api('photo',{...acces,photo:p.id});return p.data}
const urlPhoto=async p=>p.url||(p.url=URL.createObjectURL(await chargerPhoto(p)));
function blocPhotos(cat){
 const w=el('div',{},el('h3',{text:cat==='contrat'?'Permis, pièce d’identité ou autre document':'Photos du véhicule'}),
  el('p',{class:'note',text:'Les photos sont ajoutées à la fin du PDF.'})),g=el('div',{class:'photos'}),st=el('p',{class:'err',role:'status'});
 const dessine=()=>g.replaceChildren(...photos.filter(p=>p.cat===cat).map(p=>{const im=el('img',{alt:p.legende||'Photo jointe'});
  urlPhoto(p).then(u=>im.src=u,()=>{st.textContent="Une photo n'a pas pu être affichée."});
  return el('figure',{},im,el('input',{type:'text',maxlength:80,placeholder:'Légende','aria-label':'Légende de la photo',value:p.legende||'',oninput:e=>{p.legende=e.target.value;modifie=true}}),
   el('button',{type:'button',class:'lienbtn',text:'Retirer la photo',onclick:()=>{photos=photos.filter(x=>x!==p);modifie=true;dessine()}}))}));
 async function ajouter(e){const l=[...e.target.files];e.target.value='';st.textContent='';
  for(const f of l){if(photos.length>=MAX_PHOTOS){st.textContent=`${MAX_PHOTOS} photos au maximum.`;break}
   try{photos.push({id:idAlea(),cat,legende:'',blob:await reduire(f)});modifie=true;dessine()}catch{st.textContent=`Le fichier « ${f.name} » n'est pas une photo lisible.`}}}
 dessine();
 w.append(g,el('div',{class:'row'},el('label',{class:'btn depot'},'Prendre une photo',el('input',{type:'file',accept:'image/*',capture:'environment',onchange:ajouter})),
  el('label',{class:'btn depot'},'Choisir des photos',el('input',{type:'file',accept:'image/*',multiple:true,'data-cat':cat,onchange:ajouter}))),st);return w;}

/* ---- Champs remplis à partir du permis ou de la pièce d'identité (agence et client) ---- */
const lirePapiers=()=>depuisPiece({titre:'Remplir depuis un permis ou une carte d’identité',bouton:'Remplir les champs',jeton:CLIENT?ref:undefined,max:MAX_PHOTOS-photos.length,
 deconnecte:()=>{location.href='admin.html'},
 async fini({D:lu,remarque,photos:ph}){dire('');
  for(const k in lu)set(k,lu[k]);
  if(ph.length){photos.push(...ph.map(p=>({...p,cat:'contrat',legende:''})));modifie=true}
  const m=$('msg').textContent;fermer();render();if(m)dire(m,true);
  $('lecture').textContent='Champs remplis à partir des photos : vérifiez-les avec '+(CLIENT?'vos':'les')+' documents, puis complétez le reste.'+(remarque?` À noter : ${remarque}`:'');
  $('lecture').hidden=false;$('lecture').scrollIntoView({block:'center'})}});

/* ---- Véhicule choisi dans la flotte (agence) ---- */
const vehiculeActuel=()=>flotte.find(v=>immatSimple(v.immat)===immatSimple(D.immat));
function choisirVehicule(v){
 const neuf=versContrat(v),ancien=versContrat(vehiculeActuel()||{}),lies=['eModele','eImmat','eFranchise','eKm'].filter(k=>D[k]&&D[k]===LIES[k]());
 dire('');
 for(const k of CLES_VEHICULE){
  if(neuf[k])set(k,neuf[k]);
  /* Rien de l'ancien véhicule ne doit rester. */
  else if(D[k]&&(['marque','modele','immat','categorie'].includes(k)||D[k]===ancien[k]))set(k,'');}
 for(const k of lies)set(k,LIES[k]()||'');
 const m=$('msg').textContent;render();dire(m||'Champs du véhicule remplis. Vérifiez le kilométrage.',!!m);$('vehicule')?.focus();}
function choixVehicule(){
 if(!flotte.length)return el('p',{class:'note'},'Enregistrez vos véhicules dans ',el('a',{href:'flotte.html',text:'Ma flotte de véhicules'}),' pour remplir cette partie en un choix.');
 const s=el('select',{id:'vehicule',onchange:e=>{const v=flotte.find(v=>v.id===e.target.value);if(v)choisirVehicule(v)}},el('option',{value:'',text:'Choisir un véhicule'}),
  ...[...flotte].sort((a,b)=>`${a.marque} ${a.modele}`.localeCompare(`${b.marque} ${b.modele}`,'fr')).map(v=>el('option',{value:v.id,text:`${v.marque} ${v.modele}, ${v.immat}${v.etat==='Indisponible'?' (indisponible)':''}`})));
 s.value=vehiculeActuel()?.id||'';
 return el('div',{class:'f',style:'margin-top:12px'},el('label',{for:'vehicule',text:'Véhicule de la flotte'}),s);}

/* Le client voit d'abord ce qu'il loue. */
function resume(){const v=[D.marque,D.modele].filter(Boolean).join(' '),t=totaux().ttc,h=x=>x?` à ${x.replace(':',' h ')}`:'';
 if(!v&&!D.depDate)return null;
 return el('section',{class:'resume'},el('h2',{text:v||'Votre location'}),
  D.depDate?el('p',{text:`Du ${txt('depDate')}${h(D.depHeure)}${D.retDate?` au ${txt('retDate')}${h(D.retHeure)}`:''}`}):null,
  t?el('p',{class:'prix',text:`${eur(t)} € TTC`}):null)}

const groupe=s=>tab==='contrat'?'contrat':s.ret?'retour':'depart';
function render(){
 for(const p in PAGES)$('t-'+p).setAttribute('aria-selected',p===tab);
 if(tab==='etat'&&!fige('depart'))for(const k in LIES)if(!D[k]&&LIES[k]())D[k]=LIES[k]();
 const form=$('form');form.replaceChildren();dire('');
 if(CLIENT&&tab==='contrat'){const r=resume();if(r)form.append(r)}
 let dernier;
 for(const s of PAGES[tab]){
  const g=groupe(s),bloque=fige(g),sec=el('section',{},el('h2',{text:s.h})),fs=s.f||[],edit=fs.filter(k=>!lecture(k)),lus=fs.filter(k=>lecture(k)&&D[k]);
  if(!AGENCE&&!edit.length&&!lus.length&&!s.s&&!s.p)continue;
  if(bloque&&g!==dernier){const q=dossier.signe?.[{contrat:'sClient',depart:'eSigC',retour:'rSigC'}[g]];
   form.append(el('p',{class:'fait',text:`${{contrat:'Contrat signé',depart:'État de départ signé',retour:'État de retour signé'}[g]}${q?' le '+new Date(q).toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short'}):''}. Pour le modifier, contactez l'agence.`}))}
  dernier=g;
  if(s.ret){const z=el('div',{hidden:!D.retour});
   sec.append(el('label',{class:'chk'},el('input',{type:'checkbox',checked:!!D.retour,onchange:e=>{D.retour=e.target.checked;save();render()}}),'Le véhicule est restitué : remplir la partie retour'));
   if(D.retour)remplir(z,s,edit,lus);sec.append(z)}
  else remplir(sec,s,edit,lus);
  form.append(el('fieldset',{disabled:bloque},sec));}
 const g=tab==='contrat'?['contrat']:['depart','retour'];
 $('envoyer').hidden=!ref||(CLIENT&&g.every(fige));reste();
 ($('envoyer').hidden?$('envoyer').parentNode:$('copie')).append($('pdf'));
}
function remplir(sec,s,edit,lus){
 if(s.car)sec.append(voiture());
 if(lus.length)sec.append(el('dl',{},...lus.flatMap(k=>[el('dt',{text:F[k].l}),el('dd',{text:txt(k)})])));
 if(ref&&edit.includes('nom')&&!fige('contrat'))sec.append(el('div',{class:'row'},el('button',{class:'btn',type:'button',text:'Remplir depuis un permis ou une carte d’identité',onclick:lirePapiers})));
 if(AGENCE&&(s.f||[]).includes('immat'))sec.append(choixVehicule());
 if(edit.length)sec.append(el('div',{class:'grid'},...edit.map(champ)));
 if(s.total)sec.append(totalBloc());
 if(s.p)sec.append(blocPhotos(s.p));
 if(s.cgl){
  if(!AGENCE&&!totaux().ttc){sec.append(el('p',{text:"Les tarifs ne sont pas encore renseignés par l'agence. "+(CLIENT?'Envoyez vos informations :':'Téléchargez le contrat prérempli :')+' vous signerez une fois le prix indiqué.'}));return}
  sec.append(el('label',{class:'chk',id:'f-cgl'},el('input',{type:'checkbox',checked:!!D.cgl,onchange:e=>set('cgl',e.target.checked)}),el('span',{text:"J'ai lu et j'accepte les Conditions Générales de Location Point Loc."})),
   el('div',{class:'row'},el('button',{class:'btn',type:'button',text:'Lire les conditions générales',onclick:lireCgl})));}
 for(const k of s.s||[])if(!lecture(k))sec.append(signature(k));
}

function controler(){
 const err=[],form=$('form');form.querySelectorAll('.err').forEach(e=>e.remove());form.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));
 const add=(k,m)=>{if(err.some(e=>e===k))return;err.push(k);const i=$('f-'+k);if(!i)return;i.setAttribute('aria-invalid','true');i.after(el('div',{class:'err',id:'x-'+k,text:m}))};
 for(const s of PAGES[tab]){ if((s.ret&&!D.retour)||fige(groupe(s)))continue;
  for(const k of s.f||[]){ if(lecture(k))continue;const f=F[k],v=(D[k]||'').trim();
   if(!AGENCE&&f.req&&!v)add(k,'À compléter.');
   else if(v&&ansi(v).includes('\0'))add(k,'Écrivez ce champ en alphabet latin.');
   else if(v&&(f.t==='eur'||f.t==='num')&&!/^\d+([.,]\d+)?$/.test(v.replace(/[\s\u202f\u00a0]/g,'')))add(k,'Indiquez un nombre.');}
  if(!AGENCE&&s.s)for(const k of s.s)if(!lecture(k)&&$('f-'+k)&&!D[k])add(k,'Signature manquante.');}
 if(tab==='contrat'&&!fige('contrat')){
  if(D.depDate&&D.retDate&&`${D.retDate}T${D.retHeure||'23:59'}`<=`${D.depDate}T${D.depHeure||'00:00'}`)add('retDate','Le retour doit être après le départ.');
  const ref=D.depDate||new Date().toISOString().slice(0,10),ans=n=>`${+ref.slice(0,4)-n}${ref.slice(4)}`;
  if(!AGENCE&&D.naisDate&&D.naisDate>ans(21))add('naisDate','Le conducteur doit avoir au moins 21 ans au départ.');
  if(!AGENCE&&D.permisLe&&D.permisLe>=ans(1))add('permisLe',"Le permis doit avoir plus d'un an au départ.");
  if($('f-cgl')&&D.sClient&&!D.cgl)add('cgl','Acceptez les conditions générales pour signer.');}
 return err;}

function dire(t,bad){$('msg').textContent=t;$('msg').className=bad?'bad':''}
async function lireCgl(){const w=window.open('','_blank');const {PDFDocument}=PDFLib,d=await PDFDocument.load(await modele('contrat'));d.removePage(0);const b=await d.save();
 if(w)w.location=URL.createObjectURL(new Blob([b],{type:'application/pdf'}));else telecharger(b,'conditions-generales.pdf')}


function valider(){const e=controler();if(!e.length)return true;
 dire(!AGENCE?'Complétez ou corrigez les champs en rouge.':e.length===1?'Un point est à corriger.':`${e.length} points sont à corriger.`,true);const i=$('f-'+e[0]);if(i){i.scrollIntoView({block:'center'});i.focus({preventScroll:true})}return false}
async function agir(texte,f){if(occupe)return;occupe=true;for(const b of['pdf','envoyer'])$(b).disabled=true;dire(texte);
 try{await f()}catch(x){console.error(x);dire(x.code||x.message?.startsWith('Connexion')?x.message:"L'opération a échoué. Réessayez.",true);if(x.code===401)location.href='admin.html'}
 occupe=false;for(const b of['pdf','envoyer'])$(b).disabled=false}

$('pdf').addEventListener('click',()=>{if(!valider())return;agir('Création du PDF…',async()=>{
 const p=tab,l=[];for(const f of photos.filter(f=>(p==='contrat')===(f.cat==='contrat')))l.push({...f,octets:await (await chargerPhoto(f)).arrayBuffer()});
 telecharger(await fabriquer(p,D,l),nomFichier(p,p==='contrat'?D.nom:D.eClient));
 dire(ref?'PDF téléchargé.':'PDF téléchargé. Envoyez-le à autorepar.lons@gmail.com.')})});

$('envoyer').addEventListener('click',()=>{if(!valider())return;agir('Envoi…',async()=>{
 const neuves=photos.filter(p=>p.blob);
 for(const[i,p]of neuves.entries()){dire(`Envoi des photos (${i+1} sur ${neuves.length})…`);await api('photo',{...acces,photo:p.id,octets:p.blob});p.data=p.blob;delete p.blob}
 dire('Enregistrement…');
 recevoir(await api('enregistrer',{...acces,json:{rev:dossier.rev,D,photos:nettoyerPhotos(photos)}}));
 render();dire(AGENCE?'Dossier enregistré.':"C'est envoyé à l'agence. Vous pouvez garder une copie en téléchargeant le PDF.");if(CLIENT)scrollTo(0,0)})});

function recevoir(d){const anciennes=new Map(photos.map(p=>[p.id,p]));dossier=d;D={...d.D};photos=d.photos.map(p=>({...anciennes.get(p.id),...p}));modifie=false;try{sessionStorage.removeItem(CLE)}catch(e){}}
for(const p in PAGES)$('t-'+p).addEventListener('click',()=>{tab=p;render()});
addEventListener('hashchange',()=>location.reload());
addEventListener('beforeunload',e=>{if(modifie&&ref)e.preventDefault()});

$('agence').hidden=!AGENCE;
$('envoyer').textContent=AGENCE?'Enregistrer':"Envoyer à l'agence";
$('info').textContent=ref?"Vos informations, vos photos et votre signature sont transmises à AUTO REPAR pour gérer la location.":"Le PDF est créé sur votre appareil et n'est envoyé à personne : transmettez-le à l'agence.";
let brouillon=null;try{brouillon=JSON.parse(sessionStorage.getItem(CLE))}catch(e){}
try{
 if(ref){dire('Chargement du dossier…');const f=AGENCE?api('flotte').catch(()=>[]):[];recevoir(await api('dossier',acces));flotte=await f}
 if(brouillon?.D&&brouillon.rev===dossier?.rev){const n=nettoyer(brouillon.D,TOUTES.filter(k=>!(lecture(k)&&F[k]||Object.keys(GROUPES).some(g=>fige(g)&&GROUPES[g].includes(k)))));D={...D,...n};modifie=true}
 $('corps').hidden=$('actions').hidden=$('copie').hidden=false;render();
 if(AGENCE){let m=null;try{m=JSON.parse(sessionStorage.getItem(CLE_LECTURE));sessionStorage.removeItem(CLE_LECTURE)}catch(e){}
  if(m?.id===ref){$('lecture').textContent=m.texte;$('lecture').hidden=false}}
}catch(x){if(x.code===401)location.replace('admin.html');dire(x.message,true)}
