import * as THREE from 'three';
import {captureShotFloors} from './shot-surfaces.js';
import {createPlanetVisual} from './planet-visual.js';
import {Airlock} from './airlock.js';
export const BOUNDS=Object.freeze({minX:-24,maxX:24,minZ:-20,maxZ:23});
export const SPAWN=Object.freeze({x:0,y:0,z:19});
const rnd=(seed)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const r=rnd(807);
const boxGeo=new THREE.BoxGeometry(1,1,1),sphereGeo=new THREE.SphereGeometry(1,20,12),cylGeo=new THREE.CylinderGeometry(1,1,1,12),ringGeo=new THREE.TorusGeometry(1,.035,6,64);
const color=(c,metal=.55,rough=.52)=>new THREE.MeshStandardMaterial({color:c,metalness:metal,roughness:rough});
const emit=(c,power=2)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:power,roughness:.5});
// Original deterministic material artwork. All pixels are computed locally;
// no image downloads, fonts, HDRIs or third-party assets.
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
function hash(x,y,seed){let n=Math.imul(x,198491317)^Math.imul(y,6542989)^Math.imul(seed,357239);n=Math.imul(n^(n>>>15),2246822519);return ((n^(n>>>13))>>>0)/4294967295}
function makeNoise(cells,seed){
 // Precompute the small seamless lattice once. Sampling no longer hashes four
 // points or creates closures per texel, keeping cold-start CPU work bounded.
 const stride=cells+1,grid=new Float32Array(stride*stride);
 for(let j=0;j<=cells;j++)for(let i=0;i<=cells;i++)grid[j*stride+i]=hash(i===cells?0:i,j===cells?0:j,seed);
 return (x,y)=>{const X=x*cells,Y=y*cells,FX=Math.floor(X),FY=Math.floor(Y),u=ease(X-FX),v=ease(Y-FY);
  const i=FX>=0&&FX<cells?FX:(FX%cells+cells)%cells,j=FY>=0&&FY<cells?FY:(FY%cells+cells)%cells,k=j*stride+i;
  return lerp(lerp(grid[k],grid[k+1],u),lerp(grid[k+stride],grid[k+stride+1],u),v);
 }
}
function makeFbm(s){const a=makeNoise(5,s),b=makeNoise(13,s+9),c=makeNoise(29,s+7),d=makeNoise(67,s+16),e=makeNoise(143,s+27);return (x,y)=>.49*a(x,y)+.25*b(x,y)+.15*c(x,y)+.075*d(x,y)+.035*e(x,y)}
function canvas(width,height=width){const c=document.createElement('canvas');c.width=width;c.height=height;return [c,c.getContext('2d')]}
function canvasTexture(cv,repeat=true){const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
function texture(kind){
 const width=kind==='planet'?1024:512,height=512,[cv,ctx]=canvas(width,height),image=ctx.createImageData(width,height),random=rnd(2541);
 const fractal=makeFbm(({moon:76,metal:51,deck:114,planet:289})[kind]||29);
 const detailNoise=makeNoise(kind==='moon'?38:kind==='solar'?13:32,kind==='moon'?53:kind==='solar'?44:8);
 const small=kind==='moon'?makeNoise(183,18):null,planetDetail=kind==='planet'?makeFbm(447):null,planetCloud=kind==='planet'?makeFbm(192):null;
 const rowWave=new Float32Array(height),rowIce=new Float32Array(height),rowLat=new Float32Array(height),rowScar=new Float32Array(height);
 if(kind==='planet')for(let y=0;y<height;y++){const v=y/height,lat=v*Math.PI-Math.PI/2;rowLat[y]=lat;rowIce[y]=Math.pow(Math.abs(Math.sin(lat)),9);rowWave[y]=Math.sin(v*19);rowScar[y]=.36+.045*Math.sin(v*18)+.009*Math.sin(v*78);}
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=x/width,v=y/height,idx=(x+y*width)*4;
  let R,G,B;
  if(kind==='moon'){
   const n=fractal(u,v),ridge=1-Math.abs(2*detailNoise(u,v)-1);
   const gran=hash(x,y,21)-.5,grit=small(u,v);
   const shade=78+n*64+ridge*7+gran*22+(grit-.5)*8;
   R=shade*1.014;G=shade*1.013;B=shade*1.04;
  }else if(kind==='metal'){
   const edge=Math.min(u,1-u,v,1-v),scuffs=hash(x>>2,y,18);
   const grain=hash(x,y,29)*9+hash(x>>4,y,31)*10+10*detailNoise(u,v);
   const n=fractal(u,v),seam=edge<.012?-48:edge<.025?31:edge<.036?-12:0;
   let shade=151+grain+seam+13*(n-.5)+3*Math.sin(y*.78);
   if(scuffs>.985&&edge<.09)shade+=34;
   // Small recessed fasteners, only in the four corners.
   if(edge<.09){const du=Math.min(Math.abs(u-.065),Math.abs(u-.935)),dv=Math.min(Math.abs(v-.065),Math.abs(v-.935));const d=Math.hypot(du,dv);if(d<.021)shade=d>.017?103:d<.012?164:118;}
   R=shade;G=shade*1.012;B=shade*1.026;
  }else if(kind==='deck'){
   const n=fractal(u,v),edge=Math.min(u,1-u,v,1-v);
   const seam=edge<.008?-35:edge<.013?23:0;
   const ridges=Math.sin((u+v)*Math.PI*44),strip=((Math.floor(u*12)+Math.floor(v*12))%2===0);
   let g=105+n*40+seam+(hash(x,y,70)-.5)*12+(strip?Math.max(0,ridges)*10:0);
   R=g;G=g*1.015;B=g*1.035;
  }else if(kind==='solar'){
   const s=u*9%1,t=v*14%1,edge=Math.min(s,1-s,t,1-t);
   const shine=8*Math.sin(v*18)+8*detailNoise(u,v);
   const grid=edge<.065?20:0,cell=hash(Math.floor(u*9),Math.floor(v*14),29)*16;
   R=16+cell+grid+shine;G=39+cell+grid+shine;B=71+cell+grid+shine;
  }else{
   // Spherical blue mineral world: wrap longitude and blend at both poles.
   const lat=rowLat[y],wet=fractal(u+.025*rowWave[y],v),
    detail=planetDetail(u,v),ice=rowIce[y],land=wet+ice*.13>.525,
    clouds=Math.max(0,planetCloud(u+.044*rowWave[y],v*2)-.53)*2.65;
   const base=27+detail*72;
   if(land){R=base*.97+26;G=base*1.08+31;B=base*.94+27;}else{R=base*.245;G=base*.66+19;B=base*1.21+40;}
   // Mineral veins cross a major tectonic scar; atmosphere is shaded separately.
   const fracture=rowScar[y];
   const scar=Math.abs(u-fracture);
   if(scar<.0045&&Math.abs(lat)<1.17){R+=115;G+=50;B+=12;}else if(scar<.012&&Math.abs(lat)<1.17){R+=32;G+=10;B-=9;}
   R=lerp(R,193,clouds*.82+ice*.28);G=lerp(G,210,clouds*.82+ice*.28);B=lerp(B,231,clouds*.82+ice*.28);
  }
  image.data[idx]=R;image.data[idx+1]=G;image.data[idx+2]=B;image.data[idx+3]=255;
 }
 ctx.putImageData(image,0,0);
 if(kind==='moon')for(let i=0;i<3200;i++){
  const x=random()*512,y=random()*512,s=.55+random()*1.9;
  ctx.fillStyle=random()>.6?'#d1cabd38':'#15212a42';ctx.fillRect(x,y,s,s);
 }
 if(kind==='metal')for(let i=0;i<65;i++){const x=random()*512,y=random()*512;ctx.fillStyle=random()>.5?'#20293433':'#dce4ef38';ctx.fillRect(x,y,3+random()*16,1);}
 return canvasTexture(cv)
}
// High tier only: deterministic, hand-authored material artwork with separate
// sRGB albedo, linear tangent-space normals and linear roughness. The low and
// medium/auto path keeps V2 textures and never generates these extra maps.
function detailTexture(bytes,size,srgb=false){
 const t=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;
}
// A seamless placement lattice. Each feature is bounded within its own
// cell; independent layers break up the pattern without 9-neighbour sampling.
function reliefLattice(cells,seed,minRadius,maxRadius){
 const features=new Float32Array(cells*cells*5);
 for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
  const i=(y*cells+x)*5,rad=lerp(minRadius,maxRadius,hash(x,y,seed+7));
  features[i]=.33+hash(x,y,seed)*.34;features[i+1]=.33+hash(x,y,seed+1)*.34;
  features[i+2]=rad;features[i+3]=rad*(.58+hash(x,y,seed+2)*.42);features[i+4]=hash(x,y,seed+3);
 }
 return features;
}
function* highSurfaceBytes(kind,size){
 const heights=new Float32Array(size*size),albedo=new Uint8Array(size*size*4),rough=new Uint8Array(albedo.length),normal=new Uint8Array(albedo.length);
 const moon=kind==='moon',deck=kind==='deck',seed=moon?291:deck?661:333;
 const broad=makeNoise(5,seed),cloud=makeNoise(11,seed+31),veins=makeNoise(31,seed+104),fine=makeNoise(109,seed+188),micro=makeNoise(263,seed+529);
 const craters=moon?reliefLattice(9,632,.10,.31):null,rocks=moon?reliefLattice(29,805,.075,.29):null,sand=moon?reliefLattice(81,379,.07,.29):null;
 const clamp=n=>Math.max(0,Math.min(255,Math.round(n))),saturate=n=>Math.min(1,Math.max(0,n));
 const column=new Float32Array(size),row=new Float32Array(size),wearRow=new Float32Array(size);
 for(let i=0;i<size;i++){column[i]=i/size;row[i]=i/size;wearRow[i]=(hash(i,0,412)-.5)*7+1.6*Math.sin(i*.27);}
 // Return squared elliptical distance and deterministic per-feature material
 // variation through a shared local pair, without allocating per texel.
 let featureTone=0;
 function shape(features,cells,u,v,warp){
  const tx=u*cells,ty=v*cells,x=Math.floor(tx),y=Math.floor(ty),i=(y*cells+x)*5;
  featureTone=features[i+4];
  const qx=(tx-x-features[i])/features[i+2],qy=(ty-y-features[i+1])/features[i+3];
  return (qx*qx+qy*qy)*(1+warp);
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=column[x],v=row[y],i=y*size+x,p=i*4,a=broad(u,v),b=cloud(u,v),c=veins(u,v),f=fine(u,v),g=micro(u,v),grain=hash(x,y,318)-.5;
  let shade,rr,h;
  if(moon){
   // Older impact basins, broken raised ejecta and differently sized
   // embedded rocks. Noise perturbs the ellipses into natural silhouettes.
   // Albedo, roughness and height all describe the same physical feature.
   const pitDistance=shape(craters,9,u,v,(c-.5)*.51);
   const pit=pitDistance<.82?(1-pitDistance/.82)**2:0;
   const rim=pitDistance>.40&&pitDistance<1.6?Math.exp(-((Math.sqrt(pitDistance)-.94)**2)*42)*(.39+.61*g):0;
   const stoneQ=shape(rocks,29,u,v,(f-.5)*.69),rockTone=featureTone;
   const stone=stoneQ<1?saturate((1-stoneQ)*3):0;
   const stoneShape=stoneQ<1?Math.sqrt(1-stoneQ)*stone:0;
   const stoneCrevice=stoneQ>=.76&&stoneQ<1.37?(1-Math.abs(stoneQ-1.04)/.28)*.65:0;
   const gritQ=shape(sand,81,u,v,(g-.5)*.41),grit=gritQ<1?1-gritQ:0;
   const mineral=rockTone>.76?14:rockTone<.23?-13:-4;
   const powder=(a*.47+b*.28+c*.15+f*.10);
   // Broken mineral streaks and mottled ash; no directional shadows painted
   // into RGB. Tangent-space normals react to the scene's existing sun.
   const silicate=Math.max(0,(c*.7+b*.3)-.58);
   shade=79+powder*74+(f-.5)*30+(g-.5)*23+grain*13+silicate*45-pit*24+rim*13+stone*(mineral+6)-stoneCrevice*22+grit*(featureTone>.68?29:-9);
   h=a*.25+b*.11+c*.049+f*.034+g*.015+grain*.002-pit*.10+rim*.061+stoneShape*.090+grit*.019;
   rr=223+15*(1-a)+14*(f-.5)+pit*8-rim*8-stone*23+grit*4;
   // Mineral hues remain close to neutral grey with very subtle cool stones.
   albedo[p]=clamp(shade*(1.021+stone*(rockTone-.5)*.028));
   albedo[p+1]=clamp(shade*1.013);albedo[p+2]=clamp(shade*(1.032-stone*(rockTone-.5)*.03));
  }else if(deck){
   // Interlocked raised lozenge tread on layered service panels. Each tile
   // includes recessed joints, worn raised grip, countersunk fasteners.
   const edge=Math.min(u,1-u,v,1-v),seam=edge<.009?1:0,bevel=Math.max(0,1-Math.abs(edge-.017)/.009);
   const vx=(u*12)%1,vy=(v*12)%1,alternate=(Math.floor(u*12)+Math.floor(v*12))%2;
   const X=vx-.5,Y=vy-.5,dx=(X+Y*(alternate?1:-1))*.7071,dy=(Y-X*(alternate?1:-1))*.7071;
   const treadDistance=Math.abs(dx)/.42+Math.abs(dy)/.16,tread=saturate((1-treadDistance)*3.2);
   const wear=saturate((b+c-.66)*1.25),scrape=hash(x>>4,y,555)>.993?1:0;
   const shine=tread*(17+22*wear),dirt=(1-b)*(1-tread)*8;
   shade=129+22*(a-.5)+17*(c-.5)+(g-.5)*10+shine-dirt-seam*45+bevel*22+scrape*15;
   h=a*.057+c*.021+g*.004+tread*.051-seam*.055+bevel*.027-scrape*.006;
   rr=204+12*(c-.5)-tread*(22+wear*34)+seam*22;
   albedo[p]=clamp(shade);albedo[p+1]=clamp(shade*1.014);albedo[p+2]=clamp(shade*1.026);
  }else{
   // Layers of machined metal and rubbed oxide: narrow recessed perimeter
   // seam, rolled bevel with chipped finish, brush lines and recessed screws.
   const edge=Math.min(u,1-u,v,1-v);
   const seam=saturate((.008-edge)*180),bevel=Math.max(0,1-Math.abs(edge-.016)/.009);
   const edgeWear=Math.max(0,1-edge/.057)*saturate((f+g-.72)*1.7);
   const brush=wearRow[y]+(hash(x>>5,y,332)-.5)*3.2+1.9*Math.sin(y*.13+3*b);
   const scratchA=hash(x>>6,(y+Math.floor(x*.041))>>1,192),scratchB=hash(x>>4,(y-Math.floor(x*.11))>>2,481);
   const scrape=(scratchA>.986?1:0)+(scratchB>.995?.8:0);
   const du=Math.min(Math.abs(u-.066),Math.abs(u-.934)),dv=Math.min(Math.abs(v-.066),Math.abs(v-.934));
   const rad2=du*du+dv*dv,outer=rad2<.00052?1:0,screw=rad2<.00024?1:0;
   const boltRim=outer&&!screw?1:0,slot=screw&&Math.abs(du-dv)<.003?.85:0;
   const dirt=saturate((.63-(.50*a+.31*b+.19*c))*2)*19+seam*15;
   const scuff=18*edgeWear+22*scrape;
   shade=152+25*(a-.5)+15*(b-.5)+brush+(g-.5)*11+grain*3-dirt-seam*35+bevel*29+scuff-boltRim*31+screw*13-slot*29;
   h=a*.084+b*.029+c*.008+g*.004+brush*.0006-seam*.045+bevel*.018+edgeWear*.006-scrape*.008-boltRim*.026+screw*.009-slot*.009;
   rr=147+37*(a-.5)+25*(f-.5)+seam*47+boltRim*28-edgeWear*24-scrape*40;
   albedo[p]=clamp(shade+edgeWear*4);albedo[p+1]=clamp(shade*1.012);albedo[p+2]=clamp(shade*1.027-edgeWear*3);
  }
  heights[i]=h;albedo[p+3]=255;rough[p]=rough[p+1]=rough[p+2]=clamp(rr);rough[p+3]=255;
  if(x===size-1&&(y&7)===7)yield;
 }
 const strength=moon?29:deck?17:19,mask=size-1;
 // Wrapped central differences preserve seamless mipmaps. Use power-of-two
 // dimensions for the maps; GPU-ready RGBA data, color only is sRGB.
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,p=i*4,dx=(heights[y*size+((x-1)&mask)]-heights[y*size+((x+1)&mask)])*strength,dy=(heights[((y-1)&mask)*size+x]-heights[((y+1)&mask)*size+x])*strength;
  const q=1/Math.hypot(dx,dy,1);normal[p]=clamp(127.5+127.5*dx*q);normal[p+1]=clamp(127.5+127.5*dy*q);normal[p+2]=clamp(127.5+127.5*q);normal[p+3]=255;
  if(x===size-1&&(y&7)===7)yield;
 }
 return {albedo,normal,rough,size};
}
function finishSurface(kind,size){
 const iterator=highSurfaceBytes(kind,size);let result;
 do{result=iterator.next()}while(!result.done);return result.value;
}
function surfaceTextures({albedo,normal,rough,size}){
 return {map:detailTexture(albedo,size,true),normalMap:detailTexture(normal,size),roughnessMap:detailTexture(rough,size)};
}
const highJobs=[['moon',1024],['metal',1024],['deck',512]];
// High is opt-in. The expensive byte generation runs in a local worker,
// transferring ownership of the finished buffers (neither copied nor fetched).
// When a browser disallows blob workers, yield every few rows to the event
// loop instead. The exact same deterministic artwork is used on both paths.
function prepareHighSurfaces(){
 const sliced=()=>new Promise((resolve,reject)=>{
  const surfaces=[];let index=0,iter=highSurfaceBytes(...highJobs[0]);
  function pump(){try{const until=performance.now()+9;let result;
   do{result=iter.next();if(result.done){surfaces.push(result.value);if(++index===highJobs.length){resolve(surfaces);return}iter=highSurfaceBytes(...highJobs[index]);}}while(performance.now()<until);
   setTimeout(pump,0);
  }catch(error){reject(error)}}
  setTimeout(pump,0);
 });
 if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL.createObjectURL!=='function')return sliced();
 return new Promise((resolve,reject)=>{
  let url,worker;
  function release(){worker?.terminate();if(url)URL.revokeObjectURL(url);}
  try{
   const code='const lerp='+lerp.toString()+';const ease='+ease.toString()+';\n'+[hash,makeNoise,reliefLattice,highSurfaceBytes,finishSurface].map(f=>f.toString()).join('\n')+'\nself.onmessage=({data})=>{try{const surfaces=data.map(args=>finishSurface(...args));const transfers=surfaces.flatMap(s=>[s.albedo.buffer,s.normal.buffer,s.rough.buffer]);self.postMessage({surfaces},transfers)}catch(error){self.postMessage({error:String(error)})}};';
   url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));worker=new Worker(url);
   worker.onmessage=({data})=>{release();if(data?.surfaces)resolve(data.surfaces);else reject(new Error(data?.error||'Material worker unavailable'))};
   worker.onerror=event=>{event.preventDefault?.();release();reject(new Error(event.message||'Material worker blocked'))};
   worker.postMessage(highJobs);
  }catch(error){release();reject(error)}
 }).catch(()=>sliced());
}

// Tiny analytic reflection cubemap: hard lunar key, reflected terrain and
// cool/warm station lights. Three's standard shading uses its usual filtered
// environment lookup; no per-frame reflections, scene capture or new lights.
function highReflectionMap(){
 const s=64,faces=[],key=new THREE.Vector3(-.72,.59,.29).normalize();
 for(let face=0;face<6;face++){
  const [cv,c]=canvas(s),im=c.createImageData(s,s);let p=0;
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
   const u=2*(x+.5)/s-1,v=2*(y+.5)/s-1;
   const d=[[1,-v,-u],[-1,-v,u],[u,1,v],[u,-1,-v],[u,-v,1],[-u,-v,-1]][face];
   const l=1/Math.hypot(...d),nx=d[0]*l,ny=d[1]*l,nz=d[2]*l;
   const sun=Math.max(0,nx*key.x+ny*key.y+nz*key.z),glow=Math.pow(sun,23)*95+Math.pow(sun,220)*95;
   const horizon=Math.exp(-Math.abs(ny)*13),floor=ny<0?(-ny)**.55:0;
   const cold=horizon*Math.max(0,nz*.65-nx*.35)*44,warm=horizon*Math.max(0,nx*.8+nz*.2)*37;
   im.data[p++]=Math.min(255,13+floor*61+glow*.92+cold*.3+warm);
   im.data[p++]=Math.min(255,19+floor*65+glow*.98+cold*.77+warm*.54);
   im.data[p++]=Math.min(255,28+floor*70+glow+cold+warm*.29);im.data[p++]=255;
  }c.putImageData(im,0,0);faces.push(cv);
 }
 const cube=new THREE.CubeTexture(faces);cube.colorSpace=THREE.SRGBColorSpace;cube.needsUpdate=true;return cube;
}
function softDisc(size=64){
 const [cv,c]=canvas(size),im=c.createImageData(size,size);for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,q=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1);im.data[i]=im.data[i+1]=im.data[i+2]=255;im.data[i+3]=Math.round(255*Math.max(0,1-q)**2.4);
 }c.putImageData(im,0,0);return canvasTexture(cv,false);
}

// Tiny bespoke technical alphabet rather than a downloaded font/graphic.
const glyphs={A:['01110','10001','10001','11111','10001','10001','10001'],C:['01111','10000','10000','10000','10000','10000','01111'],D:['11110','10001','10001','10001','10001','10001','11110'],E:['11111','10000','10000','11110','10000','10000','11111'],H:['10001','10001','10001','11111','10001','10001','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],K:['10001','10010','10100','11000','10100','10010','10001'],L:['10000','10000','10000','10000','10000','10000','11111'],N:['10001','11001','11001','10101','10011','10011','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],R:['11110','10001','10001','11110','10100','10010','10001'],S:['01111','10000','10000','01110','00001','00001','11110'],T:['11111','00100','00100','00100','00100','00100','00100'],U:['10001','10001','10001','10001','10001','10001','01110'],P:['11110','10001','10001','11110','10000','10000','10000'],V:['10001','10001','10001','10001','10001','01010','00100'],X:['10001','10001','01010','00100','01010','10001','10001'],'0':['01110','11001','10001','10101','10001','10011','01110'],'7':['11111','00001','00010','00100','01000','01000','01000'],'1':['00100','01100','00100','00100','00100','00100','01110'],'2':['01110','10001','00001','00010','00100','01000','11111'],'-':['00000','00000','00000','11111','00000','00000','00000'],'/':['00001','00010','00010','00100','01000','01000','10000']};
function signage(text,tint){
 const [cv,c]=canvas(Math.max(128,text.length*29+42),68);
 c.fillStyle='#07111c';c.fillRect(0,0,cv.width,68);
 c.fillStyle=tint;c.fillRect(6,6,cv.width-12,2);c.fillRect(6,60,cv.width-12,2);
 c.fillRect(7,14,7,40);c.fillStyle='#cfdae2';
 for(let i=0;i<text.length;i++){const rows=glyphs[text[i]];if(!rows)continue;
  for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(rows[y][x]==='1')c.fillRect(24+i*29+x*4,16+y*5,4,5);
 }
 return canvasTexture(cv,false)
}
export function createArena(scene,{onVisualReady=()=>{}}={}){
 const staticRoot=new THREE.Group(),ship=new THREE.Group(),optionalRoot=new THREE.Group();scene.add(staticRoot,ship);staticRoot.add(optionalRoot);let qualityTier='medium';
 const M={steel:color(0x48515b,.64,.53),dark:color(0x151c24,.53,.65),panel:color(0x273440,.7,.42),white:color(0xabbcbd,.4,.48),rust:color(0x9b775e,.44,.55),black:color(0x0c141c,.3,.76),cyan:emit(0x6fdbe6,2.1),amber:emit(0xf7a555,2.3),blue:emit(0x3178c0,1.9),red:emit(0xfa5b3b,1.5)};
 const obstacles=[],walls=[],pulses=[];
 // Keep exact Chapter I batching. A later scene may hide only captured fence,
 // east service-hangar and impact-adjacent crate instances, then restore them.
 const damageMeshes=new Set(),damageInstances=[],damageVisibility=new Map();let aftermathActive=false;
 const hexGeo=new THREE.CylinderGeometry(1,1,1,6),octGeo=new THREE.CylinderGeometry(1,1,1,8);
 const planeGeo=new THREE.PlaneGeometry(1,1),badgeCache=new Map();
 const metalMap=texture('metal'),deckMap=texture('deck'),solarMap=texture('solar');
 // Moderately metallic PBR surfaces remain readable without an external HDRI.
 for(const k of ['steel','dark','panel','white','rust','black']){
  M[k].map=metalMap;M[k].metalness*=.53;M[k].roughness=Math.min(.87,M[k].roughness+.08);
 }
 M.steel.color.setHex(0x8997a2);M.panel.color.setHex(0x465b6b);M.dark.color.setHex(0x283543);
 M.white.color.setHex(0xd0d5d5);M.rust.color.setHex(0xc89158);M.black.color.setHex(0x161e27);
 const solarMat=new THREE.MeshStandardMaterial({map:solarMap,color:0x9abaff,metalness:.28,roughness:.48});
 const gripMat=new THREE.MeshStandardMaterial({map:deckMap,color:0x839296,metalness:.18,roughness:.91});
 const edgeMat=color(0xd0bd87,.27,.68),paintMat=new THREE.MeshBasicMaterial({color:0xb29b65});
 function sign(parent,x,y,z,w,h,text,tint='#7fbec8',ry=0){
  const key=text+'/'+tint;if(!badgeCache.has(key))badgeCache.set(key,new THREE.MeshBasicMaterial({map:signage(text,tint)}));
  const tag=mesh(planeGeo,badgeCache.get(key),x,y,z,w,h,1,parent,false,false);tag.rotation.y=ry;return tag;
 }
 function mesh(g,m,x,y,z,sx=1,sy=1,sz=1,parent=staticRoot,cast=false,receive=true){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=cast;o.receiveShadow=receive;parent.add(o);return o}
 function box(x,y,z,sx,sy,sz,mat=M.steel,parent=staticRoot,cast=false){return mesh(boxGeo,mat,x,y,z,sx,sy,sz,parent,cast)}
 function obstacle(x,y,z,w,h,d,id='cover',options={}){
  const o={id,minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2,...options};o.box=new THREE.Box3(new THREE.Vector3(o.minX,o.minY,o.minZ),new THREE.Vector3(o.maxX,o.maxY,o.maxZ));obstacles.push(o);return o
 }
 // AABB in landed-shuttle local coordinates: geometry transforms are
 // included before batching; the cinematic raises only its visual group.
 function meshCollider(object,id,options={}){object.geometry.computeBoundingBox();object.updateMatrix();const b=object.geometry.boundingBox.clone().applyMatrix4(object.matrix),c=b.getCenter(new THREE.Vector3()),d=b.getSize(new THREE.Vector3());return obstacle(c.x,c.y,c.z,d.x,d.y,d.z,id,options);}
 function solid(x,y,z,w,h,d,mat=M.steel,id='cover',parent=staticRoot){const o=box(x,y,z,w,h,d,mat,parent,true);obstacle(x,y,z,w,h,d,id);return o}
 function ring(x,y,z,r,mat,parent=staticRoot,flat=true){const g=mesh(ringGeo,mat,x,y,z,r,r,r,parent);if(flat)g.rotation.x=Math.PI/2;return g}
 function cyl(x,y,z,rad,h,mat,parent=staticRoot,cast=false){return mesh(cylGeo,mat,x,y,z,rad,h,rad,parent,cast)}
 // Exclusive hand-built visual world: lunar terrain, no imported models/textures.
 scene.background=new THREE.Color(0x020509);
 scene.fog=new THREE.FogExp2(0x14202c,.0095);
 const gen=rnd(19);
 const groundMap=texture('moon');groundMap.repeat.set(39,39);
 const groundMat=new THREE.MeshStandardMaterial({color:0xc2c6c7,map:groundMap,bumpMap:groundMap,bumpScale:.135,roughness:.96,metalness:0});
 const terrainGeo=new THREE.PlaneGeometry(220,220,110,110);terrainGeo.rotateX(-Math.PI/2);
 const verts=terrainGeo.attributes.position;
 for(let i=0;i<verts.count;i++){const x=verts.getX(i),z=verts.getZ(i),out=Math.max(Math.abs(x)-26,Math.abs(z)-25,0),factor=Math.min(out/8,1);const lumps=(Math.sin(x*.13)+Math.sin(z*.11)*.65+Math.cos(x*.17+z*.16)*.76)*.55;let y=-.07+lumps*factor;
  for(const [cx,cz,rr] of [[-33,-25,9],[38,-14,8],[-36,17,7],[14,-34,6]]){const dist=Math.hypot(x-cx,z-cz)/rr;if(dist<1.6)y+=(-Math.max(0,1-dist)*2.1+Math.exp(-((dist-1)**2)*23)*.9)*factor;}
  verts.setY(i,y);
 }terrainGeo.computeVertexNormals();
 const ground=new THREE.Mesh(terrainGeo,groundMat);ground.receiveShadow=true;staticRoot.add(ground);
 // A hand-painted mineral planet with a hard terminator and a thin air rim.
 const planetTex=texture('planet'),planet=new THREE.Mesh(new THREE.SphereGeometry(28,64,40),new THREE.ShaderMaterial({
  uniforms:{worldMap:{value:planetTex},lightDir:{value:new THREE.Vector3(-.72,.47,.42).normalize()}},
  vertexShader:`varying vec2 vUV;varying vec3 vLocal;varying vec3 vEye;varying vec3 vPosition;
  void main(){vUV=uv;vLocal=normal;vEye=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vPosition=p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform sampler2D worldMap;uniform vec3 lightDir;varying vec2 vUV;varying vec3 vLocal;varying vec3 vEye;varying vec3 vPosition;
  void main(){vec3 n=normalize(vLocal);float d=dot(n,lightDir);float day=smoothstep(-.07,.15,d);vec3 land=texture2D(worldMap,vUV).rgb;
  float limb=pow(1.-clamp(dot(normalize(vEye),normalize(-vPosition)),0.,1.),2.3);
  vec3 radiance=land*(.019+day*(.25+1.6*max(d,0.)))+vec3(.11,.33,.63)*limb*(.12+day*.92);
  gl_FragColor=vec4(radiance,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
 }));planet.position.set(-42,34,-112);planet.rotation.y=.6;scene.add(planet);
 const halo=new THREE.Mesh(new THREE.SphereGeometry(28.6,40,28),new THREE.ShaderMaterial({transparent:true,side:THREE.BackSide,depthWrite:false,uniforms:{tint:{value:new THREE.Color(0x7fbbfa)}},vertexShader:'varying vec3 vN; varying vec3 vP; void main(){vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.0);vP=p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 tint; varying vec3 vN; varying vec3 vP; void main(){float f=pow(1.0-abs(dot(normalize(vN),normalize(-vP))),4.8);gl_FragColor=vec4(tint,f*.47);}' }));halo.position.copy(planet.position);scene.add(halo);
 const sky=createPlanetVisual(scene,planet,halo,{onVisualReady});
 const debrisPos=[];for(let i=0;i<32;i++){const a=gen()*Math.PI*2,dist=33+gen()*11;debrisPos.push(planet.position.x+Math.cos(a)*dist,planet.position.y+Math.sin(a)*dist,planet.position.z+(gen()-.5)*15)}
 const debrisGeo=new THREE.BufferGeometry();debrisGeo.setAttribute('position',new THREE.Float32BufferAttribute(debrisPos,3));const debris=new THREE.Points(debrisGeo,new THREE.PointsMaterial({color:0x9ea5ae,size:.46,sizeAttenuation:true,fog:false}));scene.add(debris);
 function starField(count,size,brightness){const positions=[],colors=[];const c=new THREE.Color();
  for(let i=0;i<count;i++){const t=gen()*Math.PI*2,phi=gen()*Math.PI*.48,rad=210+gen()*55;positions.push(Math.cos(t)*Math.cos(phi)*rad,Math.sin(phi)*rad+8,Math.sin(t)*Math.cos(phi)*rad);c.setHex(i%7===0?0xffdda6:0xbad8ff);c.multiplyScalar(brightness*(.3+gen()*.7));colors.push(c.r,c.g,c.b);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));const field=new THREE.Points(geometry,new THREE.PointsMaterial({vertexColors:true,size,sizeAttenuation:false,fog:false}));scene.add(field);return field;
 }starField(1350,1.15,.88);const starHighlights=starField(54,2.1,1.03);
 // The distant ring is an original continuous lunar highland, not a row
 // of triangular peaks. Folded spurs, broad shoulders and impact gullies
 // are sculpted at three scales. It remains well outside the collision fence.
 const arcStart=-Math.PI*.08,arcSpan=Math.PI*.91,radialStart=53,radialWidth=51;
 const broadRelief=makeNoise(6,832),crestRelief=makeNoise(17,194),faults=makeNoise(38,771),talus=makeNoise(21,556);
 const clamp01=t=>Math.max(0,Math.min(1,t));
 const smooth=t=>{t=clamp01(t);return t*t*(3-2*t)};
 const bell=(x,mean,width)=>Math.exp(-(((x-mean)/width)**2));
 // Exact existing ground grid, used only to visually bury the new scenery.
 // Neither the playable plane nor its vertices are rewritten.
 function groundHeightAt(x,z){
  const gx=Math.max(0,Math.min(109.9999,(x+110)*.5)),gz=Math.max(0,Math.min(109.9999,(z+110)*.5));
  const i=Math.floor(gx),j=Math.floor(gz),u=gx-i,v=gz-j,k=j*111+i;
  const a=verts.getY(k),b=verts.getY(k+111),c=verts.getY(k+1),d=verts.getY(k+112);
  return u+v<=1?a+(c-a)*u+(b-a)*v:d+(b-d)*(1-u)+(c-d)*(1-v);
 }
 function lunarRelief(u,v){
  const fade=smooth(u/.075)*smooth((1-u)/.075)*smooth(v/.12)*smooth((1-v)/.10);
  const a=broadRelief(u,.18),b=crestRelief(u,.43);
  // Long asymmetric massifs and saddles, not independent cones. The main
  // crest winds in plan; lower spurs spread away from its shoulders.
  const spine=.56+.065*Math.sin(u*19+.4)+.083*(b-.5);
  const mainH=8+18*a+5*b-6*bell(u,.47,.055)-4*bell(u,.79,.06);
  const flank=bell(v,spine,v<spine?.185:.227);
  const back=bell(v,.81+.037*Math.sin(u*12),.137)*(6+10*broadRelief(u,.72));
  const front=bell(v,.29+.053*Math.sin(u*24.1-1.6),.139)*(3+6*crestRelief(u,.76));
  // Broken ridgelines: ridged value noise creates coherent angular ravines
  // and subtle rock faces. Lower amplitude than the massif silhouette.
  const routed=u+.019*Math.sin(v*13+u*5);
  const crease=1-Math.abs(2*faults(routed,v*.66+.1)-1);
  const ribs=(.64-crestRelief(u+.013*Math.sin(v*9),v))*(1.9+3.3*flank);
  const rubble=(talus(u,v)-.5)*1.5*(1-flank*.58);
  return Math.max(0,.68*fade*(mainH*flank+back+front+(crease-.50)*(1.2+2.8*flank)+ribs+rubble));
 }
 const ridgeTintA=new THREE.Color(0x9ca1a5),ridgeTintB=new THREE.Color(0x656c72),ridgeTint=new THREE.Color();
 function highlandGeometry(segments,rows){
  const positions=[],indices=[],normalsColor=[],uv=[],heightGrid=[];
  for(let i=0;i<=segments;i++)for(let j=0;j<=rows;j++){
   const u=i/segments,v=j/rows,angle=arcStart-u*arcSpan,radius=radialStart+radialWidth*v;
   const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius,g=groundHeightAt(x,z),relief=lunarRelief(u,v),y=g-.08+relief;
   positions.push(x,y,z);heightGrid.push(y);uv.push((x+110)/220,(110-z+y*.42)/220);
   // Broken mineral strata vary with elevation and the underlying folds.
   // Their muted colours sit between ash and basalt; shading is geometric.
   const layer=.5+.5*Math.sin(relief*.77+3.5*broadRelief(u,.9)+2.2*talus(u,v));
   const dark=clamp01(.21+.37*talus(u,v)+.27*layer+.13*relief/26);
   ridgeTint.copy(ridgeTintA).lerp(ridgeTintB,dark);
   ridgeTint.multiplyScalar(.94+.12*crestRelief(u,v));normalsColor.push(ridgeTint.r,ridgeTint.g,ridgeTint.b);
   if(i&&j){const k=i*(rows+1)+j;indices.push(k-rows-2,k,k-1,k-rows-2,k-rows-1,k);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(normalsColor,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();return {geo,heightGrid,segments,rows};
 }
 const ridgeFull=highlandGeometry(110,9),ridgeLow=highlandGeometry(64,4);
 const ridgeMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,map:groundMap,roughness:1,metalness:0,side:THREE.DoubleSide});
 const mountains=new THREE.Mesh(ridgeFull.geo,ridgeMat);mountains.name='V5_LUNAR_HIGHLANDS';staticRoot.add(mountains);
 // Distinct boulder shapes are joined into one static, vertex-coloured draw.
 // Real ground height (including the highland's front slopes) anchors each
 // rock, so the former floating, uniformly scattered polygon stones vanish.
 function landscapeHeightAt(x,z){
  const radius=Math.hypot(x,z),v=(radius-radialStart)/radialWidth;
  let angle=Math.atan2(z,x);if(angle>arcStart+Math.PI)angle-=Math.PI*2;
  const u=(arcStart-angle)/arcSpan;
  const g=groundHeightAt(x,z);if(u<0||u>1||v<0||v>1)return g;
  const gx=Math.min(ridgeFull.segments-.0001,u*ridgeFull.segments),gz=Math.min(ridgeFull.rows-.0001,v*ridgeFull.rows);
  const i=Math.floor(gx),j=Math.floor(gz),a=gx-i,b=gz-j,k=i*(ridgeFull.rows+1)+j,h=ridgeFull.heightGrid;
  // Same diagonal as the ridge triangulation; tiny overlap embeds bases.
  const hLocal=a>=b?h[k]+(h[k+ridgeFull.rows+1]-h[k])*a+(h[k+ridgeFull.rows+2]-h[k+ridgeFull.rows+1])*b:
   h[k]+(h[k+1]-h[k])*b+(h[k+ridgeFull.rows+2]-h[k+1])*a;
  return Math.max(g,hLocal);
 }
 const rockGen=rnd(5728),rockPos=[],rockIndices=[],rockColors=[],rockUV=[],rockBaseColor=new THREE.Color(),rockVertexColor=new THREE.Color();
 function rockVertex(x,y,z,shade){
  rockPos.push(x,y,z);rockVertexColor.copy(rockBaseColor).multiplyScalar(shade);rockColors.push(rockVertexColor.r,rockVertexColor.g,rockVertexColor.b);
  rockUV.push((x+110+y*.22)/220,(110-z+y*.71)/220);
 }
 function boulder(cx,cz,radius,major){
  const cy=landscapeHeightAt(cx,cz),angle=rockGen()*Math.PI*2,vertices=7+(rockGen()>.7?1:rockGen()<.3?-1:0);
  const length=radius*(.77+.57*rockGen()),width=radius*(.64+.35*rockGen()),height=radius*(.41+.53*rockGen());
  const seamAngle=rockGen()*Math.PI*2,leanX=(rockGen()-.5)*length*.42,leanZ=(rockGen()-.5)*width*.42;
  rockBaseColor.setHex(major?0x9a9d9c:rockGen()<.28?0x777e84:0xa6a7a4).multiplyScalar(.82+.26*rockGen());
  const start=rockPos.length/3,ca=Math.cos(angle),sa=Math.sin(angle),radii=[];
  for(let i=0;i<vertices;i++)radii.push(.73+.38*rockGen()+.10*Math.sin(i/vertices*Math.PI*4+seamAngle));
  // Non-concentric, unequal rings make fractured slab edges and shoulders.
  // Lower edge is buried a little, the upper edge leans rather than tapering
  // into a perfect spike. Top cap is lopsided but intentionally broad.
  for(let ring=0;ring<3;ring++)for(let j=0;j<vertices;j++){
   const theta=j/vertices*Math.PI*2+(ring===2?.14:0)+.075*(rockGen()-.5);
   const f=(ring===0?.81:ring===1?1:.54+.15*rockGen())*radii[j];
   const qx=length*Math.cos(theta)*f+leanX*(ring*.48),qz=width*Math.sin(theta)*f+leanZ*(ring*.48);
   const x=cx+qx*ca-qz*sa,z=cz+qx*sa+qz*ca;
   const y=ring===0?Math.min(cy-.12*radius,landscapeHeightAt(x,z)-.06):cy+height*(ring===1?.26+.18*rockGen():.76+.18*rockGen());
   const wear=.86+.19*rockGen()+.07*Math.sin(theta+seamAngle+ring*.5);
   rockVertex(x,y,z,ring===0?wear*.78:wear);
  }
  for(let j=0;j<vertices;j++){
   const next=(j+1)%vertices;for(let ring=0;ring<2;ring++){const k=start+ring*vertices;rockIndices.push(k+j,k+vertices+j,k+vertices+next,k+j,k+vertices+next,k+next);}
  }
  const top=rockPos.length/3;rockVertex(cx+leanX*.83,cy+height*(.98+.10*rockGen()),cz+leanZ*.83,1.02);
  for(let j=0;j<vertices;j++)rockIndices.push(start+2*vertices+j,top,start+2*vertices+(j+1)%vertices);
 }
 // Plausible scree clusters; large anchors occur among smaller fragments,
 // not on the same concentric radius. Northern slopes and both flanks vary.
 const groups=18;for(let group=0;group<groups;group++){
  const theta=group<12?arcStart-arcSpan*(group+.45+rockGen()*.35)/12:rockGen()*Math.PI*2;
  const distance=group<12?54+rockGen()*12:40+rockGen()*14;
  const centerX=Math.cos(theta)*distance,centerZ=Math.sin(theta)*distance;
  for(let member=0;member<7;member++){
   const t=rockGen()*Math.PI*2,spread=member===0?0:1.0+rockGen()*4.7;
   let x=centerX+Math.cos(t)*spread,z=centerZ+Math.sin(t)*spread;
   // Maintain a generous radial buffer beyond the existing playable fence
   // and do not overlap the northern station silhouettes.
   if(Math.hypot(x,z)<40||((z< -29&&z> -48)&&Math.abs(x)<28)){x=Math.cos(theta)*(distance+6+member*.41);z=Math.sin(theta)*(distance+6+member*.41);}
   const size=member===0?.82+rockGen()*1.04:.17+Math.pow(rockGen(),1.7)*.91;
   boulder(x,z,size,member===0);
  }
 }
 const rockGeo=new THREE.BufferGeometry();rockGeo.setAttribute('position',new THREE.Float32BufferAttribute(rockPos,3));
 rockGeo.setAttribute('color',new THREE.Float32BufferAttribute(rockColors,3));rockGeo.setAttribute('uv',new THREE.Float32BufferAttribute(rockUV,2));
 rockGeo.setIndex(rockIndices);rockGeo.computeVertexNormals();rockGeo.computeBoundingSphere();
 const rockMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,map:groundMap,metalness:0,roughness:.97});
 const rocks=new THREE.Mesh(rockGeo,rockMat),tmp=new THREE.Object3D();rocks.name='V5_LUNAR_SCREE';rocks.receiveShadow=true;optionalRoot.add(rocks);
 // Main playable surface is flat; dock seams and navigational markings.
 const padMat=new THREE.MeshStandardMaterial({map:deckMap,color:0x7d898f,metalness:.22,roughness:.89});
 box(0,.006,17.4,15,.07,10.5,padMat);box(0,.005,-6,9,.065,24,padMat);
 const stripes=new THREE.InstancedMesh(boxGeo,M.white,22);
 for(let i=0;i<22;i++){const z=-18+i*1.82;tmp.position.set(0,.049,z);tmp.rotation.set(0,0,0);tmp.scale.set(.08,.02,.58);tmp.updateMatrix();stripes.setMatrixAt(i,tmp.matrix)}staticRoot.add(stripes);
 // Original landing markings and structural joints. Every detail is flush.
 for(const side of [-1,1]){
  for(let j=0;j<10;j++){const z=11.4+j*1.02;box(side*6.8,.051,z,.21,.012,.50,paintMat);}
  for(let i=0;i<14;i++){const z=-17.5+i*2.35;box(side*4.18,.047,z,.13,.012,1.55,paintMat);}
  for(let z=11;z<22;z+=2.35)box(side*7.9,.05,z,1.5,.015,.05,M.steel);
 }
 for(let z=-17;z<8;z+=3)box(0,.046,z,8.9,.011,.035,M.dark);
 // Square shield perimeter with opaque lower blocks, lit struts and tinted barrier panels.
 const fenceMeshStart=staticRoot.children.length;
 const glass=new THREE.MeshStandardMaterial({color:0x577a8d,transparent:true,opacity:.17,roughness:.65,metalness:.04,depthWrite:false});
 for(const z of [-20,23]){
  box(0,.57,z,48,1.14,.55,M.dark);box(0,1.14,z,48,.09,.66,M.cyan);
  box(0,2.68,z,48,.12,.43,M.steel);box(0,1.91,z,48,1.46,.06,glass);
  for(let x=-24;x<=24;x+=6){box(x,1.67,z,.35,3.35,.57,M.steel);box(x,2.95,z,.53,.18,.7,M.amber)}
 }
 for(const x of [-24,24]){
  box(x,.57,1.5,.55,1.14,43,M.dark);box(x,1.14,1.5,.66,.09,43,M.cyan);
  box(x,2.68,1.5,.43,.12,43,M.steel);box(x,1.91,1.5,.06,1.46,43,glass);
  for(let z=-20;z<=23;z+=6){box(x,1.67,z,.57,3.35,.35,M.steel);box(x,2.95,z,.7,.18,.53,M.amber)}
 }
 // Braced uprights and brass fasteners, not additional obstacles.
 for(const z of [-20,23])for(let x=-21;x<=21;x+=6){const brace=box(x,1.58,z,.09,2.34,.27,M.steel);brace.rotation.z=(x%12===-9?.52:-.52);box(x,2.71,z,1.14,.11,.44,edgeMat);}
 for(const x of [-24,24])for(let z=-17;z<23;z+=6){const brace=box(x,1.59,z,.27,2.34,.09,M.steel);brace.rotation.x=.52;}
 for(const [x,z] of [[-23.9,-19.8],[23.9,-19.8],[-23.9,22.7],[23.9,22.7]]){
  box(x,3.08,z,.71,.22,.71,M.steel);box(x,3.24,z,.48,.12,.48,M.amber);
 }
 // Solid perimeter matches the inside edge of the shield frame rather than
 // letting the player's shoulder enter the visible lower blocks.
 for(const x of [-24,24])obstacle(x,1.675,1.5,.70,3.35,43.7,'perimeter',{playerOnly:true});
 for(const z of [-20,23])obstacle(0,1.675,z,48.7,3.35,.70,'perimeter',{playerOnly:true});
 // Invisible collision planes above the shield perimeter also stop fictional impulses.
 // Retain actual perimeter surfaces before rendering batches them.
 walls.shotSurfaces=staticRoot.children.slice(fenceMeshStart).map(o=>{damageMeshes.add(o);o.updateMatrixWorld(true);return o.matrixWorld.clone();});
 for(const x of [-24.25,24.25])walls.push(new THREE.Box3(new THREE.Vector3(x-.3,-.2,-20.4),new THREE.Vector3(x+.3,8,23.4)));
 for(const z of [-20.25,23.25])walls.push(new THREE.Box3(new THREE.Vector3(-24.4,-.2,z-.3),new THREE.Vector3(24.4,8,z+.3)));
 // Equipment banks, signage, and cover. Walk paths remain broad and readable.
 function crate(x,z,w,d,h,accent=M.cyan){
  const impactCrate=Math.hypot(x-12,z-4)<7.6,damageFrom=staticRoot.children.length;
  box(x,h/2,z,w,h,d,M.dark,staticRoot,true);
  // The chunky frame and lid protrude beyond the base cuboid. Match their
  // envelope, but retain the original artwork bounds for high-only details.
  obstacle(x,(h+.07)/2,z,w+.10,h+.07,d+.14,'crate',{visualBounds:{minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,maxY:h},surface:'metal',chapterTwoDamage:impactCrate});
  const top=box(x,h+.035,z,w*.98,.07,d*.98,M.steel);top.receiveShadow=true;
  for(const dx of [-1,1]){box(x+dx*(w*.5-.045),h*.5,z,.1,h+.035,d*.985,M.panel);box(x+dx*(w*.5+.01),h*.65,z,.035,.09,d*.74,accent)}
  for(const dz of [-1,1]){box(x,h*.22,z+dz*(d*.5+.01),w*.82,.115,.04,M.rust);box(x,h*.76,z+dz*(d*.5+.015),w*.85,.045,.045,accent)}
  box(x,h+.078,z,.38,.025,d*.59,M.black);
  for(const dx of [-1,1])for(const dz of [-1,1]){
   box(x+dx*(w*.5-.09),h*.51,z+dz*(d*.5-.08),.15,h*.96,.14,M.steel);
   box(x+dx*(w*.27),h*.48,z+dz*(d*.5+.024),.31,h*.17,.05,M.white);
   box(x+dx*(w*.27),h*.48,z+dz*(d*.5+.054),.14,h*.095,.025,M.black);
  }
  const cap=box(x,h+.075,z,w*.60,.025,d*.19,M.panel);cap.receiveShadow=true;
  sign(staticRoot,x,h*.43,z+d*.5+.048,w*.36,Math.min(.25,h*.22),'CELL 07',accent===M.amber?'#d5a257':'#76bfc7');
  if(impactCrate)for(const obj of staticRoot.children.slice(damageFrom))damageMeshes.add(obj);
 }
 crate(-9,7,3.7,2.2,1.02);crate(8,10,3.4,2.6,1.05,M.amber);
 crate(-15,-4,3.2,3.4,2.3,M.amber);crate(14,-2,3.8,2.2,2.4);
 crate(-8,-11,2.6,2.2,1.2);crate(9,-12,3,3,1.08,M.amber);
 crate(-18,10,2.1,2.1,1.02);crate(18,9,2.1,2.1,1.02);
 crate(-18,-14,2.7,1.9,1.3);crate(17,-14,2.7,2.1,1.25);
 // Central relay tower: mechanical silhouette, ribs and radiant rotating core.
 const rx=0,rz=-2;
 cyl(rx,.24,rz,4.0,.48,M.dark,staticRoot,true);obstacle(rx,.24,rz,7.7,.48,3.8,'relay-plinth');obstacle(rx,.24,rz,3.8,.48,7.7,'relay-plinth');obstacle(rx,.24,rz,6.1,.48,6.1,'relay-plinth');ring(rx,.49,rz,3.92,M.cyan);cyl(rx,.66,rz,3.15,.42,M.panel,staticRoot,true);
 solid(rx,2.25,rz,4.55,4.5,4.55,M.dark,'reactor');cyl(rx,2.3,rz,2.25,4.6,M.panel,staticRoot,true);
 cyl(rx,4.83,rz,2.57,.35,M.steel,staticRoot,true);cyl(rx,5.25,rz,1.3,.5,M.dark,staticRoot,true);
 const core=mesh(sphereGeo,M.blue,rx,5.7,rz,.87,1.03,.87,staticRoot);const ringA=ring(rx,5.75,rz,1.55,M.cyan,staticRoot,false),ringB=ring(rx,5.75,rz,1.85,M.cyan,staticRoot,false);ringA.rotation.z=.7;ringB.rotation.y=Math.PI/2;ringB.rotation.z=.35;
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2,xx=rx+Math.cos(a)*2.38,zz=rz+Math.sin(a)*2.38;box(xx,2.45,zz,.24,3.42,.24,M.steel);box(xx,3.1,zz,.26,.88,.26,M.cyan)}
 const relayCageM=color(0x9da2a2,.34,.49);for(let i=0;i<8;i++){
  const t=i*Math.PI/4,x=rx+Math.cos(t)*1.96,z=rz+Math.sin(t)*1.96;
  const brace=mesh(hexGeo,relayCageM,x,4.83,z,.13,1.05,.13);brace.rotation.z=Math.sin(t)*.23;brace.rotation.x=Math.cos(t)*.23;
  box(rx+Math.cos(t)*2.17,1.05,rz+Math.sin(t)*2.17,.23,.49,.23,M.amber);
 }
 const relayBand=mesh(octGeo,M.steel,rx,4.41,rz,2.34,.31,2.34);relayBand.rotation.y=Math.PI/8;
 const coil=mesh(new THREE.TorusGeometry(1,.07,6,40),M.cyan,rx,5.08,rz,1.24,1.24,1.24);coil.rotation.x=Math.PI/2;
 sign(staticRoot,rx,2.32,rz+2.291,2.2,.52,'CORE 07','#72cddb');
 sign(staticRoot,rx,2.32,rz-2.291,2.2,.52,'CORE 07','#72cddb',Math.PI);
 const relayLight=new THREE.PointLight(0x55ccff,25,12,2);relayLight.position.set(rx,5.2,rz);staticRoot.add(relayLight);
 // Base walls / industrial modules along edges with clear collision boundaries.
 for(const [x,z,side] of [[-20,-8,1],[20,-8,-1],[-20,2,1],[20,2,-1]]){
  if(x===20&&z===2){
   // Existing right maintenance module becomes a walk-in calibration room.
   // It retains its original 2.7 x 5.2 x 3.3 exterior; only this one solid
   // collider is split into seven shell pieces. West opening is 2.30 m wide
   // and 2.22 m high, aligned toward the arena. All other modules stay solid.
   const room='crosshair-module-shell';
   solid(21.23,1.65,2,.24,3.3,5.2,M.panel,room);
   for(const zz of [-.48,4.48])solid(19.88,1.65,zz,2.46,3.3,.24,M.panel,room);
   for(const zz of [.125,3.875])solid(18.77,1.65,zz,.24,3.3,1.45,M.panel,room);
   box(18.77,2.76,2,.24,1.08,2.3,M.panel,staticRoot,true);
   obstacle(18.7075,2.76,2,.365,1.08,2.3,room);
   solid(20,3.19,2,2.7,.22,5.2,M.panel,room);
   box(20,-.026,2,2.22,.052,4.72,gripMat); // flush visual floor; existing ground logic unchanged
   box(20,3.39,2,2.9,.18,5.4,M.steel);box(20,3.63,2,1.46,.31,2.6,M.panel);
   for(const zz of [.125,3.875]){
    box(18.63,1.55,zz,.12,2.30,1.24,M.dark);
    box(18.54,2.30,zz,.08,.28,.66,M.cyan);
    box(18.53,1.31,zz,.08,.07,.45,M.steel);
   }
   box(18.57,2.34,2,.09,.11,2.25,M.cyan);
   box(18.60,2.78,2,.11,.68,2.28,M.dark);
   sign(staticRoot,18.55,2.87,2,1.42,.34,'SECTOR 07','#94b6c8',-Math.PI/2);
   // Surface-mounted trim never crosses the 2.3 m clear doorway.
   for(const zz of [-.46,4.46]){box(18.65,1.55,zz,.13,2.78,.17,M.white);box(18.55,.47,zz,.2,.29,.26,M.amber);}
   for(const zz of [.81,3.19])box(18.60,1.10,zz,.09,2.20,.07,M.white);
   box(20,3.05,2,.13,.06,3.8,M.cyan);box(20,3.05,2,1.75,.045,.12,M.white);
   // Lower inner trim on the solid walls; board placement is reserved on
   // the east interior wall (x=21.11), facing west.
   for(const zz of [-.35,4.35])box(20,.20,zz,2.12,.18,.05,M.steel);
   continue;
  }
  solid(x,1.65,z,2.7,3.3,5.2,M.panel,'module');
  box(x+side*1.37,1.55,z,.12,2.3,4.6,M.dark);
  for(let j=0;j<4;j++)box(x+side*1.46,2.3,z-1.6+j*1.05,.08,.28,.66,M.cyan);
  box(x,3.39,z,2.9,.18,5.4,M.steel);
  for(let j=0;j<6;j++)box(x+side*1.47,1.31,z-1.72+j*.63,.08,.07,.45,M.steel);
  for(const dz of [-2.46,2.46]){box(x+side*1.35,1.55,z+dz,.13,2.78,.17,M.white);box(x+side*1.45,.47,z+dz,.2,.29,.26,M.amber);}
  sign(staticRoot,x+side*1.444,2.87,z,1.42,.34,'SECTOR 07','#94b6c8',side*Math.PI/2);
  box(x,3.63,z,1.46,.31,2.6,M.panel);
 }
 // Outer base silhouettes beyond fence: antenna masts, solar vanes, station hub.
 for(const [x,z] of [[-30,-26],[31,-28],[-32,27]]){cyl(x,1.7,z,.22,3.4,M.dark);cyl(x,5.8,z,.105,8.2,M.steel);ring(x,6.1,z,1.0,M.blue,staticRoot,false);box(x,9.75,z,.17,.22,.17,M.red)}
 // Two stepped service hangars, radiators, domes and a long orbital antenna.
 // These silhouettes sit completely beyond the northern perimeter.
 for(const x of [-15,15]){
  // Preserve the actual landmark in Chapter II: only the obstructing
  // solid volume and the closed shutter need to disappear, not its roof,
  // lit jambs, original sign, stacks and silhouette-defining trim.
  const body=box(x,2.6,-35,19,5.2,9,M.dark);if(x===15)damageMeshes.add(body);box(x,5.38,-35,18.3,.46,8.5,M.steel);
  const canopy=mesh(hexGeo,M.panel,x,5.74,-35,9.3,.8,4.3);canopy.rotation.y=Math.PI/6;
  const shutter=box(x,2.43,-30.45,7.6,4.55,.14,M.black);if(x===15)damageMeshes.add(shutter);
  for(let j=0;j<8;j++){const rail=box(x,0.48+j*.49,-30.34,7.35,.055,.14,M.steel);if(x===15)damageMeshes.add(rail);}
  for(const a of [-1,1]){
   box(x+a*4.1,2.28,-30.34,.42,4.64,.42,M.white);box(x+a*4.08,2.74,-30.08,.12,3,.1,M.amber);
   for(let j=0;j<3;j++){box(x+a*(5.2+j*1.12),3.7,-30.38,.8,.42,.12,M.cyan);}
   cyl(x+a*6,7.8,-37.5,.69,4.5,M.panel);cyl(x+a*6,10.05,-37.5,.76,.25,M.steel);
   ring(x+a*6,9.3,-37.5,.72,M.amber);
  }
  sign(staticRoot,x,4.95,-30.25,4.6,.64,'SELENE 07','#73bbd0');
  // Solar arrays across the background, individually articulated but batched.
  for(let j=0;j<3;j++){
   const sx=x-5.7+j*5.7,post=box(sx,1.8,-27.1,.22,3.6,.22,M.steel,optionalRoot);
   const rack=box(sx,3.32,-27.1,5.3,.27,3.48,M.white,optionalRoot);rack.rotation.x=.14;
   const solar=box(sx,3.49,-27.1,5.05,.10,3.23,solarMat,optionalRoot);solar.rotation.x=.14;
   // Only the central array collapsed: the original outer wings remain as
   // recognizable architecture and the centre route stays walkable.
   if(x===15&&j===1)for(const obj of [post,rack,solar])damageMeshes.add(obj);
  }
 }
 const dome=mesh(sphereGeo,M.white,0,6.1,-43,6.4,3.8,6.4);dome.receiveShadow=false;
 cyl(0,3,-43,5.8,6,M.dark);ring(0,6.1,-43,6.2,M.cyan);
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const px=Math.cos(a)*5.82,pz=-43+Math.sin(a)*5.82;box(px,4.1,pz,.32,3.4,.32,M.steel);}
 cyl(0,10.6,-43,.26,9.6,M.steel);
 const dish=mesh(new THREE.SphereGeometry(1,32,12,0,Math.PI*2,0,Math.PI*.44),M.white,0,16.9,-43,4.5,1.8,4.5);dish.rotation.x=Math.PI*.61;damageMeshes.add(dish);
 const antenna=ring(0,16.65,-42.9,3.65,M.blue,staticRoot,false);antenna.rotation.x=.18;damageMeshes.add(antenna);
 box(0,13.2,-43,.48,5.6,.48,M.dark);box(0,18.4,-43,.18,.24,.18,M.red);
 // Original shuttle. In Campaign the sectional hatch closes its north doorway;
 // physical shell follows
 // the existing meshes. Low deck risers are walkable for the player.
 const sx=0,sz=18.7;
 function shipBox(x,y,z,w,h,d,m=M.panel,cast=true){return box(x,y,z,w,h,d,m,ship,cast)}
 const deckSupport={walkable:true,surface:'metal'};
 meshCollider(shipBox(0,.04,sz,8.7,.16,8.6,M.steel),'shuttle-deck',deckSupport);
 meshCollider(shipBox(0,.135,sz,5.6,.035,8.35,M.dark),'shuttle-deck',deckSupport);
 meshCollider(shipBox(0,4.24,sz,8.6,.44,8.7,M.steel),'shuttle-ceiling',{surface:'metal'});
 // Octagonal armored upper shell and pale structural shoulders, original shuttle profile.
 const roof=mesh(octGeo,M.white,0,4.57,sz,4.72,.82,4.58,ship,true);roof.rotation.y=Math.PI/8;
 const roofSpine=mesh(hexGeo,M.panel,0,5.03,sz,2.45,.53,3.8,ship,true);roofSpine.rotation.y=Math.PI/6;
 for(const side of [-1,1]){
  const shoulder=mesh(hexGeo,M.steel,side*3.86,3.78,sz,1.13,1.0,4.22,ship,true);shoulder.rotation.y=Math.PI/6;
  shipBox(side*2.3,4.98,sz,.17,.08,5.8,M.cyan,false);
 }
 for(const side of [-1,1]){
  const x=side*3.55;shipBox(x,2.06,sz,1.28,4.12,8.6,M.panel);
  // Include internal wall panels without narrowing the actual clear doorway.
  obstacle(side*3.48,2.06,sz,1.45,4.12,8.6,'shuttle-wall');
  const hull=shipBox(side*4.92,1.75,sz,1.55,2.7,7.8,M.dark);hull.rotation.z=side*-.2;meshCollider(hull,'shuttle-hull',{surface:'metal'});
  const plate=mesh(hexGeo,M.white,side*5.01,2.51,sz,.69,.76,3.87,ship,true);plate.rotation.y=Math.PI/6;
  const runner=shipBox(side*5.13,.53,sz,.88,.34,7.6,M.panel);runner.rotation.z=side*.095;meshCollider(runner,'shuttle-hull',{surface:'metal'});
  for(let j=0;j<5;j++){
   shipBox(side*5.74,1.52,15.72+j*1.37,.09,.16,.77,M.cyan,false);
   shipBox(side*5.72,1.15,15.72+j*1.37,.12,.10,.55,M.steel,false);
  }
  sign(ship,side*5.74,2.13,sz,2.4,.46,'ECHO K-07','#d2aa67',side*Math.PI/2);
  for(const z of [16.4,20.8]){
   cyl(side*4.82,.33,z,.56,.27,M.steel,ship,true);cyl(side*4.82,.82,z,.26,.88,M.dark,ship,true);ring(side*4.82,.6,z,.43,M.blue,ship);
  }
  for(let i=0;i<4;i++){
   const z=15.7+i*2;shipBox(side*2.88,2.2,z,.09,.68,1.4,M.black);
   shipBox(side*2.83,2.55,z,.05,.07,1.2,M.cyan);
   shipBox(side*2.875,1.19,z,.08,.65,1.23,M.panel);
   for(let j=0;j<4;j++)shipBox(side*2.824,1.04+j*.105,z,.025,.03,1.02,M.steel,false);
   shipBox(side*2.89,3.17,z-.7,.075,1.15,.17,M.white);
  }
  shipBox(side*2.9,2.30,14.5,.1,3.73,.19,M.amber);
  sign(ship,side*2.815,1.95,19.65,1.6,.52,'K-07 / ECHO','#69d9df',-side*Math.PI/2);
  meshCollider(shipBox(side*3.9,.36,13.8,1.8,.5,1.3,M.black),'shuttle-hull',{surface:'metal'});shipBox(side*3.9,.64,13.8,1.6,.065,1.0,M.amber);
  const fin=shipBox(side*6,2.22,19,3.4,.25,6.8,M.steel);fin.rotation.z=side*.16;meshCollider(fin,'shuttle-wing',{surface:'metal'});
  const pod=cyl(side*4.94,1.0,21.8,1.01,2.05,M.dark,ship,true);pod.rotation.x=Math.PI/2;meshCollider(pod,'shuttle-engine',{surface:'metal'});
  const noz=ring(side*4.94,1.0,22.89,.8,M.blue,ship,false);noz.rotation.y=0;
  shipBox(side*4.94,1.0,22.95,1.05,.85,.085,M.cyan);
 }
 shipBox(0,2.24,22.75,5.8,4.48,.5,M.dark);obstacle(0,2.24,22.75,5.8,4.48,.5,'shuttle-rear');
 meshCollider(shipBox(0,4.03,14.18,5.57,.4,.65,M.white),'shuttle-header');meshCollider(shipBox(0,3.8,14.18,5.42,.06,.65,M.cyan),'shuttle-header');
 sign(ship,0,3.95,14.53,2.55,.32,'AIRLOCK 07','#6cced4');
 sign(ship,0,3.96,13.82,2.52,.32,'ECHO K-07','#d6a86a',Math.PI);
 shipBox(0,3.08,22.43,4.5,1.12,.12,M.panel);sign(ship,0,3.1,22.34,3.38,.72,'PROTOCOL 07','#7fc6d7',Math.PI);
 for(const side of [-1,1])for(let i=0;i<4;i++){shipBox(side*1.3,1.45+i*.21,22.43,1.72,.08,.12,M.steel);shipBox(side*1.3,1.49+i*.21,22.33,.16,.035,.025,M.blue,false);}
 const floorPanel=shipBox(0,.16,sz,4.3,.014,7.7,gripMat,false);
 const spawnFloor=meshCollider(floorPanel,'shuttle-deck',deckSupport).maxY;
 const airlock=new Airlock(ship,obstacles,M);
 // Lightweight conical glow from the landing engines; hidden at touchdown.
 const driveJets=[];const coneGeo=new THREE.ConeGeometry(1,1,12,1,true);
 const jetMat=new THREE.MeshBasicMaterial({color:0x8bcfff,transparent:true,opacity:.27,depthWrite:false,side:THREE.DoubleSide});
 for(const x of [-4.82,4.82]){const plume=mesh(coneGeo,jetMat,x,-1.22,sz,.48,2.48,.48,ship,false,false);plume.rotation.z=Math.PI;plume.visible=false;driveJets.push(plume);}
 meshCollider(shipBox(0,.055,12.95,5.4,.12,3.0,M.steel),'shuttle-ramp',deckSupport);for(let i=0;i<7;i++)shipBox(0,.126,11.67+i*.42,4.8,.015,.055,M.black,false);
 for(const side of [-1,1])shipBox(side*2.59,.18,12.95,.07,.17,3.0,M.amber);
 for(const z of [16,18.3,20.6])shipBox(0,3.99,z,3.5,.065,.09,M.cyan);
 const interiorLight=new THREE.PointLight(0x75d9f4,14,9,2);interiorLight.position.set(0,3.35,19);ship.add(interiorLight);
 const padRing=ring(0,.102,10.6,4.0,M.amber);const warningLight=new THREE.PointLight(0xffa45d,9,7,2);warningLight.position.set(0,1.4,12.5);staticRoot.add(warningLight);
 // Floating dust glints on lunar surface during the flight only; lightweight sprites.
 const dustG=new THREE.BufferGeometry(),dust=new Float32Array(120*3),dustRnd=rnd(72);
 for(let i=0;i<120;i++){dust[i*3]=(dustRnd()-.5)*17;dust[i*3+1]=.15+dustRnd()*1.7;dust[i*3+2]=18+(dustRnd()-.5)*9}dustG.setAttribute('position',new THREE.BufferAttribute(dust,3));
 const dustCloud=new THREE.Points(dustG,new THREE.PointsMaterial({color:0x9daabb,size:.19,transparent:true,opacity:.28,depthWrite:false}));dustCloud.visible=false;staticRoot.add(dustCloud);
 // Cool lunar sunlight plus warm dock and relay details. Only key light casts shadows.
 scene.add(new THREE.HemisphereLight(0xb9cbe0,0x33323a,1.55));
 const sun=new THREE.DirectionalLight(0xe2edff,3.0);sun.position.set(-40,31,16);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-38;sun.shadow.camera.right=38;sun.shadow.camera.top=38;sun.shadow.camera.bottom=-38;sun.shadow.camera.near=.1;sun.shadow.camera.far=125;sun.shadow.bias=-.00015;sun.shadow.normalBias=.035;staticRoot.add(sun);staticRoot.add(sun.target);
 const fill=new THREE.DirectionalLight(0x70c7fa,.86);fill.position.set(24,18,-20);scene.add(fill);
 // Batch static simple forms by geometry/material/shadow policy to keep
 // draw calls low on integrated graphics. Collision boxes remain independent.
 function batch(parent,exclude=new Set()){
  const groups=new Map();for(const obj of [...parent.children]){if(!obj.isMesh||obj.isInstancedMesh||exclude.has(obj)||Array.isArray(obj.material)||obj.material.transparent)continue;const key=[obj.geometry.uuid,obj.material.uuid,obj.castShadow,obj.receiveShadow].join('/');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(obj);}
  for(const list of groups.values()){if(list.length<2)continue;const first=list[0],inst=new THREE.InstancedMesh(first.geometry,first.material,list.length);inst.castShadow=first.castShadow;inst.receiveShadow=first.receiveShadow;
   for(let j=0;j<list.length;j++){const obj=list[j];obj.updateMatrix();inst.setMatrixAt(j,obj.matrix);if(damageMeshes.has(obj))damageInstances.push({inst,index:j,matrix:obj.matrix.clone()});parent.remove(obj);}inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();parent.add(inst);}
 }
 walls.shotFloor=captureShotFloors(ground,boxGeo,staticRoot,ship,obstacles);
 batch(staticRoot,new Set([ringA,ringB,core]));batch(ship);batch(optionalRoot);
 // Lazy, high-only render layer. No gameplay geometry is consulted or changed
 // by this function: it creates a bounded group of non-interactive decoration
 // and remembers the exact V2 materials for every other quality profile.
 let highVisual=null,landingProgress=null,highPending=null;
 function makeHighVisual(surfaces=highJobs.map(args=>finishSurface(...args))){
  const root=new THREE.Group();root.name='V3_HIGH_DECOR';root.visible=false;
  const [lunar,steel,deck]=surfaces.map(surfaceTextures),reflections=highReflectionMap(),snapshots=new Map(),enhanced=new Map();
  // Larger geological tile spans ~7 m rather than repeating the V3 tile
  // every 5.6 m. The 1024 metal maps have four times the texels of V3.
  for(const t of Object.values(lunar))t.repeat.set(31,31);
  for(const t of Object.values(deck))t.repeat.set(3,3);
  function enhance(mat,values){
   snapshots.set(mat,{map:mat.map,bumpMap:mat.bumpMap,bumpScale:mat.bumpScale,normalMap:mat.normalMap,normalScale:mat.normalScale.clone(),roughnessMap:mat.roughnessMap,roughness:mat.roughness,metalness:mat.metalness,envMap:mat.envMap,envMapIntensity:mat.envMapIntensity});
   enhanced.set(mat,{...values,normalScale:values.normalScale||mat.normalScale.clone()});
  }
  enhance(groundMat,{...lunar,bumpMap:null,normalScale:new THREE.Vector2(.99,.99),roughness:.99});
  // Reuse high regolith maps; no new material generation or texture memory.
  enhance(ridgeMat,{...lunar,bumpMap:null,normalScale:new THREE.Vector2(.49,.49),roughness:1});
  enhance(rockMat,{...lunar,bumpMap:null,normalScale:new THREE.Vector2(.66,.66),roughness:.98});
  for(const k of ['steel','dark','panel','white','rust','black']){
   const mat=M[k];enhance(mat,{...steel,normalScale:new THREE.Vector2(.78,.78),roughness:Math.min(1,mat.roughness+.23),metalness:Math.min(.62,mat.metalness+.18),envMap:reflections,envMapIntensity:.76});
  }
  for(const mat of [padMat,gripMat])enhance(mat,{...deck,bumpMap:null,normalScale:new THREE.Vector2(.64,.64),roughness:.9,envMap:reflections,envMapIntensity:.39});
  enhance(solarMat,{envMap:reflections,envMapIntensity:.63,metalness:.39});
  // Soft contact shading under equipment, one instanced draw (no extra
  // shadow map; main renderer's V2 high shadow policy remains authoritative).
  const disc=softDisc(),aoMat=new THREE.MeshBasicMaterial({map:disc,color:0x101820,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const anchors=(damageSaved?.obstacles||obstacles).filter(o=>o.id==='crate'||o.id==='module').map(o=>o.visualBounds||o);const contact=new THREE.InstancedMesh(planeGeo,aoMat,anchors.length+1);contact.name='V3_HIGH_CONTACT';
  const d=new THREE.Object3D();let index=0;
  for(const o of anchors){d.position.set((o.minX+o.maxX)/2,-.051,(o.minZ+o.maxZ)/2);d.rotation.set(-Math.PI/2,0,0);d.scale.set((o.maxX-o.minX)*1.58,(o.maxZ-o.minZ)*1.58,1);d.updateMatrix();contact.setMatrixAt(index++,d.matrix);}
  d.position.set(0,.044,-2);d.rotation.set(-Math.PI/2,0,0);d.scale.set(10,10,1);d.updateMatrix();contact.setMatrixAt(index,d.matrix);contact.instanceMatrix.needsUpdate=true;contact.computeBoundingSphere();root.add(contact);
  // Real silhouettes at close range rather than a new gameplay obstacle:
  // small regolith grains are entirely outside the fence; rivets sit flush
  // on existing cover tops. Both are instanced and never cast extra shadows.
  const grainGen=rnd(3619),stones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),color(0x69717a,.015,.96),176);stones.name='V3_HIGH_REGOLITH';
  const tint=new THREE.Color();for(let i=0;i<176;i++){
   const side=i%4,s=grainGen()*.24+.045,x=side===0?-25.25-grainGen()*.55:side===1?25.25+grainGen()*.55:(grainGen()-.5)*47,z=side===2?-21.55-grainGen()*.70:side===3?24.05+grainGen()*.50:-20+grainGen()*42;
   d.position.set(x,-.06+s*.2,z);d.rotation.set(grainGen(),grainGen()*6.28,grainGen());d.scale.set(s,s*(.26+grainGen()*.35),s*(.65+grainGen()*.48));d.updateMatrix();stones.setMatrixAt(i,d.matrix);tint.setHex(i%5===0?0xb7b9ac:0x9ca5af);tint.multiplyScalar(.56+grainGen()*.4);stones.setColorAt(i,tint);
  }stones.receiveShadow=true;stones.instanceMatrix.needsUpdate=true;stones.instanceColor.needsUpdate=true;stones.computeBoundingSphere();root.add(stones);
  const crates=(damageSaved?.obstacles||obstacles).filter(o=>o.id==='crate').map(o=>o.visualBounds||o),fastenerMat=new THREE.MeshStandardMaterial({color:0xb0a58e,metalness:.48,roughness:.56,envMap:reflections,envMapIntensity:.55});
  const fasteners=new THREE.InstancedMesh(hexGeo,fastenerMat,crates.length*4);fasteners.name='V3_HIGH_FASTENERS';index=0;
  for(const o of crates)for(const x of [o.minX+.19,o.maxX-.19])for(const z of [o.minZ+.19,o.maxZ-.19]){d.position.set(x,o.maxY+.078,z);d.rotation.set(0,grainGen()*.5,0);d.scale.set(.075,.035,.075);d.updateMatrix();fasteners.setMatrixAt(index++,d.matrix);}
  fasteners.receiveShadow=true;fasteners.instanceMatrix.needsUpdate=true;fasteners.computeBoundingSphere();root.add(fasteners);if(aftermathActive){contact.visible=false;fasteners.visible=false;}
  // A sparse rim of tiny, non-telegraph dust glints on the surface outside the
  // shield. One extra layer during the cinematic, never visual clutter in play.
  function particles(name,count,size,opacity,landing=false){const positions=new Float32Array(count*3);for(let i=0;i<count;i++){
   const angle=grainGen()*Math.PI*2;const distance=26+grainGen()*12;
   positions[i*3]=landing?(grainGen()-.5)*21:Math.cos(angle)*distance;
   positions[i*3+1]=landing?.22+grainGen()*.9:.05+grainGen()*.32;
   positions[i*3+2]=landing?18+(grainGen()-.5)*12:Math.sin(angle)*distance;
  }
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
   const points=new THREE.Points(geometry,new THREE.PointsMaterial({map:disc,color:landing?0xc1cfda:0x9cabb8,size,transparent:true,opacity,depthWrite:false,sizeAttenuation:true}));points.name=name;root.add(points);return points;
  }
  const glints=particles('V3_HIGH_DUST_NEAR',112,.105,.27),farGlints=particles('V3_HIGH_DUST_FAR',48,.16,.13),landGlints=particles('V3_HIGH_LANDING_DUST',136,.19,.28,true);landGlints.visible=false;
  staticRoot.add(root);return {root,snapshots,enhanced,glints,farGlints,landGlints};
 }
 function assignVisual(mat,values){const {normalScale,...other}=values;Object.assign(mat,other);mat.normalScale.copy(normalScale);mat.needsUpdate=true;}
 function syncHighLanding(){if(!highVisual)return;const p=landingProgress,visible=qualityTier==='high'&&p!==null&&p>.48&&p<.97;highVisual.landGlints.visible=visible;highVisual.landGlints.material.opacity=visible?Math.sin(p*Math.PI)*.44:0;}
 function setHighVisual(high){
  if(high&&!highVisual){
   if(highPending)return;
   // In real browsers leave the previous scene visible and responsive while
   // the maps are computed. A later low/medium choice wins the race: results
   // remain cached but hidden. Synchronous path is for headless JS geometry.
   if(typeof window!=='undefined'){
    highPending=prepareHighSurfaces().then(surfaces=>{
     highVisual=makeHighVisual(surfaces);
     if(qualityTier==='high'){setHighVisual(true);onVisualReady();}
    }).catch(e=>console.warn('Optional high material detail unavailable; preserving baseline arena',e)).finally(()=>{highPending=null});
    return;
   }
   try{highVisual=makeHighVisual();}catch(e){console.warn('Optional high material detail unavailable; preserving baseline arena',e);return;}
  }
  if(!highVisual||highVisual.root.visible===high)return;
  highVisual.root.visible=high;for(const [mat,values] of high?highVisual.enhanced:highVisual.snapshots)assignVisual(mat,values);syncHighLanding();
 }

 // Four display modes call this optional API; low keeps every gameplay surface.
 function setQuality(tier){
  qualityTier=tier==='low'?'low':tier==='high'?'high':'medium';
  const low=qualityTier==='low',size=low?512:qualityTier==='high'?2048:1024;
  if(sun.shadow.mapSize.x!==size){sun.shadow.mapSize.set(size,size);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}sun.shadow.needsUpdate=true;}
  syncChapterInteriorVisuals();
  optionalRoot.visible=!low;sky.setHaloAllowed(!low);debris.visible=!low;starHighlights.visible=!low;
  if(low){dustCloud.visible=false;for(const jet of driveJets)jet.visible=false;}
  setHighVisual(qualityTier==='high');
 }
 function update(time){ringA.rotation.y=time*.47;ringB.rotation.x=time*.36;core.scale.y=1.01+Math.sin(time*1.65)*.09;relayLight.intensity=23+2*Math.sin(time*1.25);if(qualityTier==='high'&&highVisual){highVisual.glints.material.opacity=.24+.035*Math.sin(time*.7);highVisual.farGlints.material.opacity=.11+.025*Math.cos(time*.47)}}
 const temp=new THREE.Vector3(),ray=new THREE.Ray(),rayBoxes=[...obstacles.filter(o=>!o.playerOnly).map(o=>o.box),...walls];
 let playBounds=BOUNDS,activeTerrain=null,damageSaved=null,interiorClearance=null;
 // The enlarged Chapter II annex occupies previously decorative terrain.
 // Remove only triangles overlapping its interior in that chapter; cache
 // filtered geometry and restore the *original* objects in Chapter I.
 const clearGeometryCache=new WeakMap();
 function withoutInteriorTriangles(source,rect){
  const key=[rect.minX,rect.maxX,rect.minZ,rect.maxZ].join('/');let byRect=clearGeometryCache.get(source);if(!byRect){byRect=new Map();clearGeometryCache.set(source,byRect);}if(byRect.has(key))return byRect.get(key);
  const p=source.attributes.position,index=source.index.array,out=[];
  for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2];const x0=p.getX(a),x1=p.getX(b),x2=p.getX(c),z0=p.getZ(a),z1=p.getZ(b),z2=p.getZ(c);if(Math.max(x0,x1,x2)<rect.minX||Math.min(x0,x1,x2)>rect.maxX||Math.max(z0,z1,z2)<rect.minZ||Math.min(z0,z1,z2)>rect.maxZ)out.push(a,b,c);}
  const trimmed=source.clone();trimmed.setIndex(out);byRect.set(key,trimmed);return trimmed;
 }
 function syncChapterInteriorVisuals(){
  const mountainGeometry=qualityTier==='low'?ridgeLow.geo:ridgeFull.geo,rect=aftermathActive&&interiorClearance;
  const ridge=rect?withoutInteriorTriangles(mountainGeometry,rect):mountainGeometry,scattered=rect?withoutInteriorTriangles(rockGeo,rect):rockGeo;
  if(mountains.geometry!==ridge)mountains.geometry=ridge;if(rocks.geometry!==scattered)rocks.geometry=scattered;
 }
 function hideDamagedVisuals(active){
  const hidden=new THREE.Matrix4().makeScale(.00001,.00001,.00001);hidden.setPosition(0,-1000,0);
  for(const entry of damageInstances){entry.inst.setMatrixAt(entry.index,active?hidden:entry.matrix);entry.inst.instanceMatrix.needsUpdate=true;}
  for(const obj of damageMeshes)if(obj.parent){if(active){damageVisibility.set(obj,obj.visible);obj.visible=false;}else if(damageVisibility.has(obj))obj.visible=damageVisibility.get(obj);}
  if(!active)damageVisibility.clear();
  // The preexisting high-only decals of the two removed crates must not float.
  if(highVisual)for(const name of ['V3_HIGH_CONTACT','V3_HIGH_FASTENERS']){const o=highVisual.root.getObjectByName(name);if(o)o.visible=!active;}
 }
 function setChapterTwoPhysics(active,{bounds=BOUNDS,groundHeight=null,colliders=[],interiorClearance:clearance=null}={}){
  if(active===aftermathActive)return false;
  if(active){damageSaved={obstacles:obstacles.slice(),walls:walls.slice(),shotSurfaces:walls.shotSurfaces,rayBoxes:rayBoxes.slice()};
   obstacles.splice(0,obstacles.length,...damageSaved.obstacles.filter(o=>o.id!=='perimeter'&&!o.chapterTwoDamage),...colliders);walls.length=0;walls.shotSurfaces=[];
   rayBoxes.splice(0,rayBoxes.length,...obstacles.filter(o=>!o.playerOnly).map(o=>o.box));playBounds=bounds;activeTerrain=groundHeight;interiorClearance=clearance;
  }else if(damageSaved){obstacles.splice(0,obstacles.length,...damageSaved.obstacles);walls.splice(0,walls.length,...damageSaved.walls);walls.shotSurfaces=damageSaved.shotSurfaces;rayBoxes.splice(0,rayBoxes.length,...damageSaved.rayBoxes);damageSaved=null;playBounds=BOUNDS;activeTerrain=null;interiorClearance=null;}
  aftermathActive=active;hideDamagedVisuals(active);syncChapterInteriorVisuals();return true;
 }
 const chapterTwoBase={ground,groundHeightAt,ship,staticRoot,metalMap,deckMap,hangarMaterials:M,get solarDetailsVisible(){return optionalRoot.visible;},enterSkyAftermath:()=>sky.enterAftermath(),setPhysics:setChapterTwoPhysics,get damageActive(){return aftermathActive;}};
 function blockDistance(origin,direction,max=100){ray.origin.copy(origin);ray.direction.copy(direction).normalize();let n=max;for(const b of rayBoxes){if(b.isEmpty())continue;const pt=ray.intersectBox(b,temp);if(pt){const dist=pt.distanceTo(origin);if(dist<n&&dist>.0001)n=dist;}}return n}
 function intersects(x,z,radius,foot,height,includeRisers){if(x-radius<playBounds.minX||x+radius>playBounds.maxX||z-radius<playBounds.minZ||z+radius>playBounds.maxZ)return true;const eps=.0001;return obstacles.some(o=>(includeRisers||(!o.walkable&&!o.playerOnly))&&foot<o.maxY-eps&&foot+height>o.minY+eps&&x+radius>o.minX+eps&&x-radius<o.maxX-eps&&z+radius>o.minZ+eps&&z-radius<o.maxZ-eps)}
 // Robots retain ground-level navigation across the tiny deck risers. Player
 // collision includes them and Player steps onto their actual support tops.
 function blocked(x,z,radius=.55,foot=0,height=1.7){return intersects(x,z,radius,foot,height,false)}
 function playerBlocked(x,z,radius=.55,foot=0,height=1.7){return intersects(x,z,radius,foot,height,true)}
 return {obstacles,walls,ship,airlock,chapterTwoBase,getBounds:()=>playBounds,groundHeightAt:(x,z)=>activeTerrain?activeTerrain(x,z):0,update,blocked,playerBlocked,spawnFloor,blockDistance,dustCloud,setQuality,updatePlanet:sky.updatePlanet,triggerPlanetSplit:sky.triggerPlanetSplit,triggerPlanetBreak:sky.triggerPlanetBreak,resetPlanet:sky.resetPlanet,planetCenter:sky.planetCenter,planetVisualTarget:sky.planetVisualTarget,setLanding(progress){landingProgress=progress;syncHighLanding();ship.position.y=(1-progress)*8.5;dustCloud.visible=qualityTier!=='low'&&progress>.52&&progress<.96;dustCloud.material.opacity=Math.max(0,Math.sin(progress*Math.PI))*.42;for(const jet of driveJets)jet.visible=qualityTier!=='low'&&progress<.93;jetMat.opacity=.12+.26*Math.sin(progress*Math.PI);},resetLanding(){landingProgress=null;syncHighLanding();ship.position.y=0;dustCloud.visible=false;for(const jet of driveJets)jet.visible=false;}};
}
