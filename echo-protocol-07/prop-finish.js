import * as THREE from 'three';
// Original synthetic finish for ECHO's imagined props. Shared, lazily generated
// only on the detailed preset: no runtime assets, no scene lights, no per-frame
// texture work and no change to the game's objects or simulation.
let finishes;
const hash=(x,y,n=0)=>{let v=Math.imul(x+17,198491317)^Math.imul(y+31,6542989)^Math.imul(n+13,357239);v=Math.imul(v^(v>>>15),2246822519);return ((v^(v>>>13))>>>0)/4294967295;};
const clamp=(v,l=0,h=255)=>Math.max(l,Math.min(h,v));
function texture(data,w,h,srgb=false){const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;}
function makeGrain(){const n=256,tone=new Uint8Array(n*n*4),rough=new Uint8Array(tone.length);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,line=hash(0,y,2)-.5,streak=hash(x>>5,y,6)-.5,speck=hash(x,y,9)-.5;
  const satin=Math.cos(y*.055+x*.021)*.5+Math.sin(x*.041+Math.cos(y*.061)*1.5)*.5;
  // Sparse, low-contrast elongated marks with tapered ends; micrograin is
  // the primary finish, not a painted-on damage decal.
  let wear=0;for(let k=0;k<8;k++){const a=12+(k*19)%86,len=64+k*9,dy=y-(17+k*29+(k%3)*3)-Math.sin(x*.014+k)*1.1,t=(x-a)/len;if(t>0&&t<1&&Math.abs(dy)<.65)wear=Math.max(wear,8*Math.sin(Math.PI*t));}
  const g=clamp(239+line*13+streak*6+satin*8+speck*5+wear,211,255),r=clamp(219-line*25+satin*29+speck*10-wear,168,250);
  tone[i]=g;tone[i+1]=g;tone[i+2]=g;tone[i+3]=255;rough[i]=r;rough[i+1]=r;rough[i+2]=r;rough[i+3]=255;
 }
 return {tone:texture(tone,n,n,true),rough:texture(rough,n,n)};
}
function makeReflection(){const w=256,h=128,data=new Uint8Array(w*h*4);
 // Broad cool and neutral soft-light bands create readable glints on opposing
 // facets; intentionally not a photo of a real room or external environment.
 const lobes=[[.20,.62,.062,.28,165,183,208],[.56,.54,.092,.23,185,192,201],[.83,.43,.045,.30,106,131,164],[.43,.83,.21,.08,101,110,124]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h,i=(y*w+x)*4,bg=30+12*Math.sin(v*Math.PI);let r=bg,g=bg+1,b=bg+4;
  for(const [a,c,ru,rv,R,G,B] of lobes){const du=Math.min(Math.abs(u-a),1-Math.abs(u-a)),dv=v-c,f=Math.exp(-1.6*((du/ru)**4+(dv/rv)**4));r+=R*f;g+=G*f;b+=B*f;}
  data[i]=clamp(r);data[i+1]=clamp(g);data[i+2]=clamp(b);data[i+3]=255;
 }
 const t=texture(data,w,h,true);t.mapping=THREE.EquirectangularReflectionMapping;t.wrapT=THREE.ClampToEdgeWrapping;return t;
}
function detailedFinish(){if(!finishes)finishes={...makeGrain(),reflection:makeReflection()};return finishes;}
/** Register a specific material's appearance. No new mesh or shader on low/medium. */
export function propMetal(color,{metalness=.83,roughness=.38,reflection=1.2,economyMetalness=.54,emissive=0x000000,emissiveIntensity=0,bump=.0012}={}){
 const m=new THREE.MeshStandardMaterial({color,metalness:economyMetalness,roughness,emissive,emissiveIntensity});m.userData.echoFinish={metalness,economyMetalness,reflection,bump};return m;
}
/** The two props share three immutable textures. In economy tiers references
 * are removed and their texture samples aren't compiled into the shader. */
export function setPropFinish(collection,tier){const detailed=tier==='high'||tier==='auto',maps=detailed?detailedFinish():null;
 for(const m of Object.values(collection)){const p=m.userData?.echoFinish;if(!p)continue;
  const changed=Boolean(m.map)!==detailed;m.metalness=detailed?p.metalness:p.economyMetalness;m.envMapIntensity=detailed?p.reflection:0;m.bumpScale=detailed?p.bump:0;
  m.map=maps?.tone||null;m.roughnessMap=maps?.rough||null;m.bumpMap=maps?.rough||null;m.envMap=maps?.reflection||null;if(changed)m.needsUpdate=true;
 }
}
