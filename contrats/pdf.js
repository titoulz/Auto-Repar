import {F,SIG,PAGES,JAUGE,txt,totaux,eur} from './champs.js';
const TPL={contrat:'contrat-vierge.pdf',etat:'etat-vierge.pdf'};
export const modele=async p=>{const r=await fetch(new URL(TPL[p],import.meta.url));if(!r.ok)throw Error('Modèle '+p+' : '+r.status);return r.arrayBuffer()};
export const PDFLib=globalThis.PDFLib;
const W1252='€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ', AUTRES={'ł':'l','Ł':'L','đ':'d','Đ':'D','ı':'i','ħ':'h','\u202f':' ','\u00a0':' ','\t':' '};
const ok=c=>{const n=c.codePointAt(0);return n===10||(n>=32&&n<127)||(n>160&&n<256)||W1252.includes(c)};
export function ansi(s){return [...s.normalize('NFC').replace(/\r/g,'')].map(c=>{if(ok(c))return c;if(AUTRES[c])return AUTRES[c];const b=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');return b&&[...b].every(ok)?b:'\u0000'}).join('')}

/* photos : [{cat,legende,octets}] en JPEG, ajoutées à la suite du document. */
export async function fabriquer(p,D,photos=[]){
 const {PDFDocument,StandardFonts,rgb}=PDFLib,doc=await PDFDocument.load(await modele(p)),pg=doc.getPage(0),H=841.89;
 const font=await doc.embedFont(StandardFonts.Helvetica),noir=rgb(.08,.08,.1),rouge=rgb(.827,.094,.165);
 const larg=(t,s)=>font.widthOfTextAtSize(t,s);
 function ecrire(t,x,base,w,{max=9,right=false,color=noir}={}){t=ansi(t).replace(/\n/g,' ');if(!t)return;let s=max;while(s>4.5&&larg(t,s)>w)s-=.25;
  pg.drawText(t,{x:right?x+w-larg(t,s):x,y:H-base,size:s,font,color});}
 const cellule=(t,[x,y,w],o)=>ecrire(t,x+3,y+11.7,w-6,o);
 function lignes(t,w,s){const out=[];for(const par of ansi(t).split('\n')){let l='';for(let m of par.split(' ')){while(larg(m,s)>w){let n=m.length;while(larg(m.slice(0,n),s)>w)n--;if(l){out.push(l);l=''}out.push(m.slice(0,n));m=m.slice(n)}
   if(larg(l?l+' '+m:m,s)>w){out.push(l);l=m}else l=l?l+' '+m:m}out.push(l)}return out}
 function bloc(k,x,w,ys,h){ if(!D[k])return; // ys : lignes de base disponibles à 9 pt
  let s=9,l=lignes(D[k],w,s);if(l.length<=ys.length){l.forEach((t,i)=>ecrire(t,x,ys[i],w+1));return}
  const top=ys[0]-8;while(s>4&&(l=lignes(D[k],w,s)).length*s*1.15>h)s-=.25;
  l.forEach((t,i)=>ecrire(t,x,top+s+i*s*1.15,w+1,{max:s}));}
 const cadre=(x,y,w,h)=>pg.drawLine&&[[x,y,x+w,y+h],[x+w,y,x,y+h]].forEach(a=>pg.drawLine({start:{x:a[0],y:H-a[1]},end:{x:a[2],y:H-a[3]},thickness:1.3,color:noir}));
 for(const s of PAGES[p]){ if(s.ret&&!D.retour)continue;
  for(const k of s.f||[]){const f=F[k],v=txt(D,k);if(!v)continue;
   if(f.box)cellule(v,f.box,{right:f.box[0]===498.9});
   if(f.line)ecrire(v,f.line[0]+1,f.line[1],f.line[2]-2);
   if(f.pos){const c=f.pos[f.o.indexOf(v)];if(c)cadre(c[0]+1.6,c[1]+1.6,c[2]-3.4,c[2]-3.4)}
   if(f.t==='jauge'&&JAUGE.includes(v)){const x=f.x[0]+(f.x[1]-f.x[0])*JAUGE.indexOf(v)/8;pg.drawLine({start:{x,y:H-f.y+11},end:{x,y:H-f.y-1},thickness:3,color:rouge})}
  }
  for(const k of s.s||[]){ if(!D[k])continue;const im=await doc.embedPng(D[k]),[x,y,w,h]=SIG[k].box,r=Math.min(w/im.width,h/im.height,.4);
   pg.drawImage(im,{x:x+(w-im.width*r)/2,y:H-y-h+(h-im.height*r)/2,width:im.width*r,height:im.height*r})}
 }
 if(p==='contrat'){
  cellule([txt(D,'naisDate'),(D.naisLieu||'').trim()].filter(Boolean).join(' - '),[90.7,223.9,292]);
  bloc('prestations',32,310,Array.from({length:9},(_,i)=>566+i*11.3),104);
  const t=totaux(D);if(t.ttc){for(const[v,y]of[[t.jours,544.3],[t.km,566.9],[t.ht,635],[t.tva,657.6],[t.ttc,703]])cellule(eur(v),[498.9,y,68],{right:true})}
 }else{
  bloc('eObs',26,270,[462.5,475.3,488.1,498.8,511.2,524],72);
  if(D.retour)bloc('rObs',26.5,268,Array.from({length:11},(_,i)=>645+i*14.04),148);
  if(txt(D,'eFranchise')){pg.drawRectangle({x:361,y:H-561.6,width:76.6,height:8,color:rgb(1,1,1)});const v=txt(D,'eFranchise');ecrire(v,361+(76-larg(v,9))/2,560.6,76)}
  for(const m of D.marks||[]){const x=m.x,y=H-m.y,L=(a,b,c,d)=>pg.drawLine({start:{x:x+a,y:y+b},end:{x:x+c,y:y+d},thickness:1.6,color:rouge});
   if(m.t==='raye')L(-7,0,7,0);if(m.t==='casse'){L(-5,4,5,-4);L(-5,-4,5,4)}
   if(m.t==='enfonce')pg.drawCircle({x,y,size:6,borderWidth:1.6,borderColor:rouge});if(m.t==='brule')pg.drawCircle({x,y,size:3.2,color:rouge})}
 }
 const jointes=photos.filter(f=>(p==='contrat')===(f.cat==='contrat'));
 for(let i=0;i<jointes.length;i+=2){const q=doc.addPage([595.28,841.89]);
  q.drawText(ansi(`Photos jointes ${p==='contrat'?'au contrat':"à l'état descriptif"}${(D.nom||D.eClient)?' - '+(D.nom||D.eClient):''}`).replace(/\0/g,''),{x:40,y:800,size:11,font,color:noir});
  for(const[n,f]of jointes.slice(i,i+2).entries()){const im=await doc.embedJpg(f.octets),haut=780-n*385,r=Math.min(515/im.width,340/im.height),w=im.width*r,h=im.height*r;
   q.drawImage(im,{x:40+(515-w)/2,y:haut-h,width:w,height:h});
   const quand={contrat:'',depart:'Départ',retour:'Retour'}[f.cat],l=[quand,f.legende].filter(Boolean).join(' : ');
   if(l)q.drawText(ansi(l).replace(/\0/g,''),{x:40,y:haut-h-14,size:9,font,color:noir});}}
 doc.setTitle(p==='contrat'?'Contrat de location Point Loc':'État descriptif Point Loc');doc.setCreationDate(new Date());doc.setModificationDate(new Date());
 return doc.save();}


export const nomFichier=(p,nom)=>{const n=(nom||'').normalize('NFKD').replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase();return (p==='contrat'?'contrat':'etat-descriptif')+(n?'-'+n:'')+'.pdf'};
export function telecharger(b,nom,type='application/pdf'){const u=URL.createObjectURL(new Blob([b],{type})),a=document.createElement('a');a.href=u;a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
