/* Description des deux documents, partagée par le formulaire, le PDF, l'administration et l'API. */
/* Champs. who : 'c' = client, 'a' = agence (lecture seule pour le client).
   box : [x, haut, largeur] en points sur la page PDF ; base : ligne de base du texte. */
export const F={
 locataire:{l:'Type de locataire',t:'select',o:['Particulier','Société','Internet','Assisteur'],box:[249.4,178.6,133]},
 nom:{l:'Prénom et nom',req:1,ac:'name',box:[90.7,201.3,292]},
 naisDate:{l:'Date de naissance',t:'date',req:1,ac:'bday',w:2},
 naisLieu:{l:'Lieu de naissance',req:1,w:2,max:60},
 adresse:{l:'Adresse complète',req:1,ac:'street-address',max:120,box:[90.7,246.6,292]},
 tel:{l:'Téléphone',t:'tel',req:1,ac:'tel',w:2,box:[90.7,269.3,292]},
 permis:{l:'Numéro de permis',req:1,w:2,max:30,box:[90.7,311.8,102]},
 permisLe:{l:'Délivré le',t:'date',req:1,w:2,box:[204.1,311.8,68]},
 permisA:{l:'Délivré à',req:1,w:2,max:40,box:[283.5,311.8,99]},
 cni:{l:'Numéro de CNI ou passeport',req:1,w:2,max:30,box:[90.7,334.5,102]},
 cniLe:{l:'Délivré le',t:'date',req:1,w:2,box:[204.1,334.5,68]},
 cniA:{l:'Délivré à',req:1,w:2,max:40,box:[283.5,334.5,99]},
 depDate:{l:'Date de départ',t:'date',req:1,w:2,box:[90.7,402.5,68]},
 depHeure:{l:'Heure de départ',t:'time',req:1,w:2,box:[164.4,402.5,40]},
 depLieu:{l:'Lieu de départ',w:2,max:40,box:[209.8,402.5,96]},
 retDate:{l:'Date de retour',t:'date',req:1,w:2,box:[90.7,425.2,68]},
 retHeure:{l:'Heure de retour',t:'time',req:1,w:2,box:[164.4,425.2,40]},
 retLieu:{l:'Lieu de retour',w:2,max:40,box:[209.8,425.2,96]},
 prestations:{l:'Prestations complémentaires (second conducteur, GPS…)',t:'area'},
 voucher:{l:'Voucher',who:'a',w:2,box:[402.5,39.7,164]},
 reservation:{l:'Réservation',who:'a',w:2,box:[402.5,82.2,164]},
 avenant:{l:'Avenant',who:'a',w:2,t:'select',o:['Non','Oui'],box:[402.5,124.7,164]},
 compte:{l:'N° de compte',who:'a',w:2,box:[402.5,198.4,164]},
 marque:{l:'Marque',who:'a',w:2,box:[402.5,232.4,164]},
 modele:{l:'Modèle',who:'a',w:2,box:[402.5,266.5,164]},
 immat:{l:'Immatriculation',who:'a',w:2,box:[402.5,300.5,164]},
 categorie:{l:'Catégorie',who:'a',w:2,box:[402.5,334.5,164]},
 duree:{l:'Durée',who:'a',w:2,box:[459.2,379.8,107]},
 depKm:{l:'Km au départ',who:'a',t:'num',w:2,box:[311.8,402.5,71]},
 kmInclus:{l:'Km inclus',who:'a',w:2,box:[459.2,402.5,107]},
 codeTarif:{l:'Code tarif',who:'a',w:2,box:[459.2,447.9,107]},
 franchise:{l:'Franchise (€)',who:'a',t:'eur',w:3,box:[28.3,518.7,153]},
 depot:{l:'Dépôt de garantie (€)',who:'a',t:'eur',w:3,box:[192.8,518.7,153]},
 forfaitNb:{l:'Forfait : nombre de jours',who:'a',t:'num',w:3,box:[413.9,521.6,22.6]},
 forfait:{l:'Forfait : montant HT (€)',who:'a',t:'eur',w:3,box:[498.9,521.6,68]},
 joursNb:{l:'Jours sup. : nombre',who:'a',t:'num',w:3,box:[413.9,544.3,22.6]},
 joursPrix:{l:'Jours sup. : prix HT (€)',who:'a',t:'eur',w:3,box:[442.2,544.3,51]},
 kmNb:{l:'Km sup. : nombre',who:'a',t:'num',w:3,box:[413.9,566.9,22.6]},
 kmPrix:{l:'Km sup. : prix HT (€)',who:'a',t:'eur',w:3,box:[442.2,566.9,51]},
 prestaPrix:{l:'Prestations HT (€)',who:'a',t:'eur',w:2,box:[498.9,589.6,68]},
 assurPrix:{l:'Assurances HT (€)',who:'a',t:'eur',w:2,box:[498.9,612.3,68]},
 carbuPrix:{l:'Carburant TTC (€)',who:'a',t:'eur',w:2,box:[498.9,680.3,68]},
 reglement:{l:'Montant règlement (€)',who:'a',t:'eur',w:3,box:[28.3,703,153]},
 prepaiement:{l:'Montant prépaiement (€)',who:'a',t:'eur',w:3,box:[192.8,703,153]},
 effDate:{l:'Retour effectif : date',who:'a',t:'date',w:2,box:[90.7,447.9,68]},
 effHeure:{l:'Retour effectif : heure',who:'a',t:'time',w:2,box:[164.4,447.9,40]},
 effLieu:{l:'Retour effectif : lieu',who:'a',w:2,max:40,box:[209.8,447.9,96]},
 effKm:{l:'Retour effectif : km',who:'a',t:'num',w:2,box:[311.8,447.9,71]},
 kmParcourus:{l:'Km parcourus',who:'a',t:'num',w:2,box:[459.2,425.2,107]},
 // état descriptif
 eModele:{l:'Modèle',w:2,req:1,line:[182,50.5,78]},
 eAgence:{l:'Agence',w:2,line:[325,50.5,90]},
 eContrat:{l:'N° de contrat',w:2,line:[501,50.5,66]},
 eImmat:{l:'Immatriculation',w:3,req:1,line:[175,65.5,148]},
 eClient:{l:'Client',w:3,req:1,line:[381,65,187]},
 eToit:{l:'Toit',t:'radio',o:['Conforme','Abîmé'],pos:[[110.7,401.2,8.7],[110.7,416,8.7]]},
 ePapiers:{l:'Papiers et clefs',t:'radio',w:3,o:['Oui','Non'],pos:[[290,390,8.7],[321.1,390,8.7]]},
 eGps:{l:'GPS',t:'radio',w:3,o:['Oui','Non'],pos:[[290,401.7,8.7],[321.1,401.7,8.7]]},
 eRoue:{l:'Roue de secours',t:'radio',w:3,o:['Oui','Non'],pos:[[290,412.7,8.7],[321.1,412.7,8.7]]},
 eKit:{l:'Kit sécurité',t:'radio',w:3,o:['Oui','Non'],pos:[[290,424.3,8.7],[321.1,424.3,8.7]]},
 eAutres:{l:'Autres équipements fournis',max:70,line:[318,462.5,248]},
 eType:{l:'Type de carburant',t:'radio',o:['Diesel','Essence'],pos:[[482.5,408.2,7],[530.5,408,7]]},
 eJauge:{l:'Niveau de carburant',t:'jauge',w:3,x:[455.2,568.7],y:390},
 eBarres:{l:'Ou jauge numérique : barres',t:'num',w:3,line:[458.5,399,29]},
 eKm:{l:'Kilométrage',t:'num',w:2,req:1,line:[455,430.5,114]},
 eDate:{l:'Date',t:'date',w:2,req:1,line:[351,484,87]},
 eHeure:{l:'Heure',t:'time',w:2,req:1,line:[487,484,79]},
 eObs:{l:'Observations au départ',t:'area'},
 eFranchise:{l:'Franchise maximum (€)',t:'eur',w:3,who:'a'},
 rJauge:{l:'Niveau de carburant',t:'jauge',w:3,x:[316.3,429.9],y:658},
 rBarres:{l:'Ou jauge numérique : barres',t:'num',w:3,line:[449,655.5,37]},
 rKm:{l:'Kilométrage',t:'num',w:2,req:1,line:[393,680.5,174]},
 rDate:{l:'Date',t:'date',w:2,req:1,line:[351,707,82]},
 rHeure:{l:'Heure',t:'time',w:2,req:1,line:[490,707,77]},
 rAccident:{l:'Accident pendant la location',t:'radio',req:1,o:["J'ai eu un accident","Je n'ai eu aucun accident"],pos:[[316.3,720.7,8.7],[442.7,720.7,8.7]]},
 rObs:{l:'Observations au retour',t:'area'}
};
export const SIG={ // [x, haut, largeur, hauteur]
 sClient:{l:'Signature du client',box:[40,766,150,26]},
 sAgDep:{l:'Signature Point Loc au départ',who:'a',box:[222,766,150,26]},
 sAgRet:{l:'Signature Point Loc au retour',who:'a',box:[403,766,150,26]},
 eSigC:{l:'Signature du client au départ',box:[455,488,115,32]},
 eSigA:{l:"Signature de l'agent au départ",who:'a',box:[316,488,115,32]},
 rSigC:{l:'Signature du client au retour',box:[447,753,115,31]},
 rSigA:{l:"Signature de l'agent au retour",who:'a',box:[316,753,115,31]}
};
export const PAGES={
 contrat:[
  {h:'Conducteur',f:['locataire','nom','naisDate','naisLieu','tel','adresse']},
  {h:'Permis et pièce d’identité',f:['permis','permisLe','permisA','cni','cniLe','cniA']},
  {h:'Location',f:['depDate','depHeure','depLieu','retDate','retHeure','retLieu','prestations']},
  {h:'Véhicule et réservation',f:['voucher','reservation','avenant','compte','marque','modele','immat','categorie','duree','depKm','kmInclus','codeTarif']},
  {h:'Tarifs et garanties',f:['franchise','depot','forfaitNb','forfait','joursNb','joursPrix','kmNb','kmPrix','prestaPrix','assurPrix','carbuPrix','reglement','prepaiement'],total:1},
  {h:'Retour effectif',f:['effDate','effHeure','effLieu','effKm','kmParcourus']},
  {h:'Photos jointes au contrat',p:'contrat'},
  {h:'Signature',s:['sClient','sAgDep','sAgRet'],cgl:1}],
 etat:[
  {h:'Dossier',f:['eModele','eAgence','eContrat','eImmat','eClient','eFranchise']},
  {h:'Départ : carrosserie et intérieur',car:1,f:['eToit','eObs'],p:'depart'},
  {h:'Départ : équipement et compteur',f:['ePapiers','eGps','eRoue','eKit','eAutres','eType','eJauge','eBarres','eKm','eDate','eHeure'],s:['eSigC','eSigA']},
  {h:'Retour',ret:1,f:['rJauge','rBarres','rKm','rDate','rHeure','rAccident','rObs'],p:'retour',s:['rSigC','rSigA']}]
};

export const JAUGE=['0','1/8','1/4','3/8','1/2','5/8','3/4','7/8','1'];
export const MARK={raye:'Rayé',enfonce:'Enfoncé',casse:'Cassé',brule:'Brûlé'};
export const MAX_PHOTOS=20;

/* Champs que l'on peut lire sur un permis ou une pièce d'identité. */
export const IDENTITE=['nom','naisDate','naisLieu','adresse','permis','permisLe','permisA','cni','cniLe','cniA'];
export const MAX_LECTURE=4;
export const dateValide=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !isNaN(d)&&d.toISOString().startsWith(v)};

/* Champs que l'agence remplit pour démarrer un contrat. Ceux de la location sont alors fixés : le client ne peut plus les changer. */
const partie=h=>PAGES.contrat.find(s=>s.h===h).f;
export const LOCATION=partie('Location');
export const DEMARRAGE=[...LOCATION,...partie('Véhicule et réservation'),...partie('Tarifs et garanties')];

/* Fiche d'un véhicule de la flotte. c : champ du contrat qu'elle remplit ; d : valeur par défaut. */
export const VEHICULE={
 marque:{l:'Marque',req:1,w:2,c:'marque'},
 modele:{l:'Modèle',req:1,w:2,c:'modele'},
 immat:{l:'Immatriculation',req:1,w:2,max:15,c:'immat'},
 categorie:{l:'Catégorie',w:2,c:'categorie'},
 carburant:{l:'Carburant',t:'select',o:['Diesel','Essence','Hybride','Électrique'],w:2,c:'eType'},
 km:{l:'Kilométrage',t:'num',w:2,c:'depKm'},
 franchise:{l:'Franchise (€)',t:'eur',w:3,c:'franchise'},
 depot:{l:'Dépôt de garantie (€)',t:'eur',w:3,c:'depot'},
 kmInclus:{l:'Km inclus',w:3,c:'kmInclus'},
 kmPrix:{l:'Km sup. : prix HT (€)',t:'eur',w:3,c:'kmPrix'},
 gps:{l:'GPS',t:'select',o:['Oui','Non'],w:2,c:'eGps'},
 roue:{l:'Roue de secours',t:'select',o:['Oui','Non'],w:2,c:'eRoue'},
 kit:{l:'Kit sécurité',t:'select',o:['Oui','Non'],w:2,c:'eKit'},
 autres:{l:'Autres équipements fournis',max:70,c:'eAutres'},
 etat:{l:'État',t:'select',o:['Disponible','Indisponible'],d:'Disponible',w:3},
 notes:{l:'Notes internes (jamais visibles du client)',t:'area',max:700}
};
export const MAX_PHOTOS_VEHICULE=8;
export const CLES_VEHICULE=Object.values(VEHICULE).flatMap(f=>f.c||[]);
export const immatSimple=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
export function nettoyerVehicule(o){const V={};
 for(const k in VEHICULE){const f=VEHICULE[k],v=o&&Object.hasOwn(o,k)&&typeof o[k]==='string'?o[k].trim().slice(0,f.max||60):'';if(!v)continue;
  if(f.o?!f.o.includes(v):(f.t==='num'||f.t==='eur')&&!/^\d+([.,]\d+)?$/.test(v.replace(/[\s\u202f\u00a0]/g,'')))continue;
  V[k]=v}
 if(V.immat)V.immat=V.immat.toUpperCase().replace(/^([A-Z]{2})[\s-]*(\d{3})[\s-]*([A-Z]{2})$/,'$1-$2-$3');
 return V}
/* Champs du contrat remplis par une fiche. Le contrat ne propose que Diesel et Essence. */
export function versContrat(V){const D={};for(const k in VEHICULE){const c=VEHICULE[k].c;if(c&&V[k]&&(!F[c].o||F[c].o.includes(V[k])))D[c]=V[k]}return D}

/* Trois parties se signent et se verrouillent séparément. */
const cles=p=>PAGES[p].flatMap(s=>[...(s.f||[]),...(s.s||[])]);
export const GROUPES={
 contrat:[...cles('contrat'),'cgl'],
 depart:[...cles('etat').filter(k=>k[0]==='e'),'marks'],
 retour:[...cles('etat').filter(k=>k[0]==='r'),'retour']
};
export const TOUTES=Object.values(GROUPES).flat();
const SIGNE={contrat:'sClient',depart:'eSigC',retour:'rSigC'};
export const verrouille=(D,g)=>!!D[SIGNE[g]];
export const estAgence=k=>(F[k]||SIG[k]||{}).who==='a';

/* N'accepte que des valeurs du bon type : les données viennent du navigateur. */
export function nettoyer(o,cles=TOUTES){
 const D={};if(!o||typeof o!=='object')return D;
 for(const k of cles){const v=Object.hasOwn(o,k)?o[k]:null;if(v==null)continue;
  if(k==='marks'){if(Array.isArray(v))D.marks=v.filter(m=>m&&Object.hasOwn(MARK,m.t)&&Number.isFinite(m.x)&&Number.isFinite(m.y)).slice(0,200).map(m=>({t:m.t,x:m.x,y:m.y}));}
  else if(SIG[k]){if(typeof v==='string'&&v.length<300000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v))D[k]=v;}
  else if(k==='retour'||k==='cgl'){if(v===true)D[k]=true;}
  else if(typeof v==='string'&&v)D[k]=v.slice(0,2000);
 }
 return D;}
export function nettoyerPhotos(l){
 return Array.isArray(l)?l.filter(p=>p&&/^[a-f0-9]{16}$/.test(p.id)&&Object.hasOwn(GROUPES,p.cat)).slice(0,MAX_PHOTOS)
  .map(p=>({id:p.id,cat:p.cat,legende:String(p.legende||'').slice(0,80)})):[];}

export const nb=v=>{const n=parseFloat(String(v??'').replace(/[\s\u202f\u00a0]/g,'').replace(',','.'));return isFinite(n)?n:0};
export const eur=n=>n.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const cent=n=>Math.round((n+Number.EPSILON)*100)/100;
export function totaux(D){
 const jours=cent(nb(D.joursNb)*nb(D.joursPrix)), km=cent(nb(D.kmNb)*nb(D.kmPrix));
 const ht=cent(nb(D.forfait)+jours+km+nb(D.prestaPrix)+nb(D.assurPrix)), tva=cent(ht*.2);
 return {jours,km,ht,tva,ttc:cent(ht+tva+nb(D.carbuPrix))};
}
export const dateFr=v=>{const[a,m,j]=String(v||'').split('-');return j?`${j}/${m}/${a}`:v||''};
export function txt(D,k){const v=D[k],t=F[k].t;if(!v)return '';
 return t==='date'?dateFr(v):t==='eur'?eur(nb(v)):v.trim();}

export const STATUTS={preparer:'À compléter',attente:'En attente du client',signe:'Contrat signé',cours:'Véhicule sorti',termine:'Terminé'};
export const statut=d=>d.clos||d.D.rSigC?'termine':d.D.eSigC?'cours':d.D.sClient?'signe':totaux(d.D).ttc?'attente':'preparer';
