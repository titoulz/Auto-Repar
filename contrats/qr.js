/* QR code (octets, correction M, versions 1 à 10 : 213 octets au plus), sans service extérieur :
   le lien du client ne quitte pas la page. */
const EC=[0,10,16,26,18,24,16,18,22,22,26],BLOCS=[0,1,1,1,2,2,4,4,4,5,5],TOTAL=[0,26,44,70,100,134,172,196,242,292,346];
const REPERES=[[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
const mul=(a,b)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((b>>>i)&1)*a}return z};
function correction(data,n){const g=Array(n).fill(0),r=Array(n).fill(0);g[n-1]=1;
 for(let i=0,x=1;i<n;i++,x=mul(x,2))for(let j=0;j<n;j++){g[j]=mul(g[j],x);if(j+1<n)g[j]^=g[j+1]}
 for(const o of data){const f=o^r.shift();r.push(0);g.forEach((c,i)=>{r[i]^=mul(c,f)})}
 return r}
const MASQUES=[(x,y)=>(x+y)%2,(x,y)=>y%2,(x,y)=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];

/* Renvoie une matrice de booléens (true = noir). */
export function matrice(texte){
 const o=new TextEncoder().encode(texte),utiles=v=>TOTAL[v]-EC[v]*BLOCS[v];
 let v=1;while(v<=10&&4+(v<10?8:16)+8*o.length>utiles(v)*8)v++;
 if(v>10)throw Error('Lien trop long pour un QR code.');
 const bits=[],ajoute=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push((x>>>i)&1)},max=utiles(v);
 ajoute(4,4);ajoute(o.length,v<10?8:16);o.forEach(x=>ajoute(x,8));ajoute(0,Math.min(4,max*8-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
 for(let p=236;data.length<max;p^=236^17)data.push(p);
 const nb=BLOCS[v],court=Math.floor(max/nb),longs=max%nb,B=[],E=[];
 for(let i=0,k=0;i<nb;i++){const l=court+(i>=nb-longs?1:0);B.push(data.slice(k,k+l));k+=l;E.push(correction(B[i],EC[v]))}
 const mots=[];for(let i=0;i<=court;i++)for(const b of B)if(i<b.length)mots.push(b[i]);for(let i=0;i<EC[v];i++)for(const e of E)mots.push(e[i]);

 const n=17+4*v,M=Array.from({length:n},()=>Array(n).fill(false)),fixe=Array.from({length:n},()=>Array(n).fill(false));
 const pose=(x,y,b)=>{M[y][x]=!!b;fixe[y][x]=true};
 for(let i=0;i<n;i++){pose(6,i,i%2===0);pose(i,6,i%2===0)}
 for(const[a,b]of[[3,3],[n-4,3],[3,n-4]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const d=Math.max(Math.abs(x),Math.abs(y));if(a+x>=0&&a+x<n&&b+y>=0&&b+y<n)pose(a+x,b+y,d!==2&&d!==4)}
 const R=REPERES[v],z=R.length-1;
 R.forEach((a,i)=>R.forEach((b,j)=>{if((i===0&&j===0)||(i===0&&j===z)||(i===z&&j===0))return;for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)pose(a+x,b+y,Math.max(Math.abs(x),Math.abs(y))!==1)}));
 if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1f25);const t=v<<12|r;for(let i=0;i<18;i++){const a=n-11+i%3,b=Math.floor(i/3);pose(a,b,(t>>>i)&1);pose(b,a,(t>>>i)&1)}}
 const format=m=>{let r=m;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const t=(m<<10|r)^0x5412,b=i=>(t>>>i)&1;
  for(let i=0;i<6;i++)pose(8,i,b(i));pose(8,7,b(6));pose(8,8,b(7));pose(7,8,b(8));for(let i=9;i<15;i++)pose(14-i,8,b(i));
  for(let i=0;i<8;i++)pose(n-1-i,8,b(i));for(let i=8;i<15;i++)pose(8,n-15+i,b(i));pose(8,n-8,1)};
 format(0);
 let k=0;for(let d=n-1;d>=1;d-=2){if(d===6)d=5;for(let t=0;t<n;t++)for(let j=0;j<2;j++){const x=d-j,y=((d+1)&2)===0?n-1-t:t;if(!fixe[y][x]&&k<mots.length*8){M[y][x]=!!((mots[k>>>3]>>>(7-(k&7)))&1);k++}}}
 const masque=m=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!fixe[y][x]&&MASQUES[m](x,y)===0)M[y][x]=!M[y][x]};
 const note=()=>{let s=0,noirs=0;for(let y=0;y<n;y++){let a=0,b=0;for(let x=0;x<n;x++){noirs+=M[y][x];
   a=x&&M[y][x]===M[y][x-1]?a+1:1;b=x&&M[x][y]===M[x-1][y]?b+1:1;for(const l of[a,b])s+=l===5?3:l>5?1:0;
   if(x&&y&&M[y][x]===M[y][x-1]&&M[y][x]===M[y-1][x]&&M[y][x]===M[y-1][x-1])s+=3}}
  return s+Math.floor(Math.abs(noirs*20-n*n*10)/(n*n))*10};
 let mieux=0,min=Infinity;for(let m=0;m<8;m++){masque(m);format(m);const s=note();if(s<min){min=s;mieux=m}masque(m)}
 masque(mieux);format(mieux);return M}

export function qr(texte,titre){const M=matrice(texte),n=M.length+8,NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');
 s.setAttribute('viewBox',`0 0 ${n} ${n}`);s.setAttribute('class','qr');s.setAttribute('role','img');s.setAttribute('aria-label',titre);s.setAttribute('shape-rendering','crispEdges');
 p.setAttribute('d',M.flatMap((l,y)=>l.map((b,x)=>b?`M${x+4} ${y+4}h1v1h-1z`:'')).join(''));s.append(p);return s}
