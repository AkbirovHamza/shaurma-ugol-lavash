import * as THREE from 'three';

// Original, shared procedural robot finish. Only High requests its maps and
// smoother render meshes. Collider sizes, attack logic, timers and transforms
// never consult this module. No extra light, mesh, or per-frame texture work.
let cachedAssets=null;
const clamp=(v,l=0,h=255)=>Math.max(l,Math.min(h,v));
const fract=v=>v-Math.floor(v);
const hash=(x,y,n=0)=>{let v=Math.imul(x+17,198491317)^Math.imul(y+31,6542989)^Math.imul(n+13,357239);v=Math.imul(v^(v>>>15),2246822519);return ((v^(v>>>13))>>>0)/4294967295;};
function rgba(data,n,w=n,srgb=false){const t=new THREE.DataTexture(data,w,n,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true;return t;}
function surface(kind,n){
 const count=n*n,height=new Float32Array(count),tone=new Uint8Array(count*4),rough=new Uint8Array(count*4),normal=new Uint8Array(count*4);
 const write=(d,p,v)=>{d[p]=d[p+1]=d[p+2]=clamp(v);d[p+3]=255;};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n,v=y/n,p=y*n+x,i=p*4,speck=hash(x,y,7)-.5;let al=235,r=.62,h=.5;
  if(kind==='armor'){
   // Staggered cast-metal plates. Recessed seams have a lighter machined
   // shoulder, four inset fasteners and subtle asymmetry in the finish.
   const yy=v*3,row=Math.floor(yy),xx=u*4+(row%2)*.5,px=fract(xx),py=fract(yy),col=Math.floor(xx)%4;
   const edge=Math.min(px,1-px,py,1-py),groove=1-clamp(edge/.021,0,1),bevel=Math.max(0,1-Math.abs(edge-.036)/.017);
   const boltDistance=Math.hypot(Math.min(Math.abs(px-.082),Math.abs(px-.918)),Math.min(Math.abs(py-.115),Math.abs(py-.885)));
   const bolt=1-clamp((boltDistance-.025)/.006,0,1),slot=boltDistance<.020&&Math.abs(py-(py<.5?.115:.885))<.005?1:0;
   const grain=hash(x>>3,y,11)-.5,brushed=Math.sin(y*.75+x*.03)*.5;
   const chip=edge>.024&&edge<.056&&hash(x>>2,y>>2,41)>.93?1:0;
   // Tiny recessed cooling marks on one panel; not the luminous aiming eyes.
   const vent=((row+col)%3===1&&px>.30&&px<.68&&py>.62&&py<.83&&fract((py-.62)*33)<.38)?1:0;
   const wear=Math.sin(u*19+v*13)*4+grain*5+speck*8;
   al=239+wear-95*groove+14*bevel+13*bolt-65*slot-34*vent+22*chip;
   r=.62+.10*grain+.18*groove-.20*bevel-.17*bolt+.12*vent+speck*.05;
   h=.54-.34*groove+.15*bevel+.19*bolt-.18*slot-.14*vent+.013*brushed+.009*speck;
  }else if(kind==='metal'){
   const striation=hash(x>>5,y,13)-.5,grain=hash(x>>2,y,9)-.5;
   const phase=fract(v*9),turn=Math.min(phase,1-phase),groove=1-clamp(turn/.035,0,1),rim=Math.max(0,1-Math.abs(turn-.057)/.023);
   const longitudinal=Math.sin(u*Math.PI*18+v*2)*.5;
   al=240+striation*13+grain*5+speck*4-47*groove+10*rim+longitudinal*7;
   r=.47+striation*.15+grain*.08+.18*groove-.12*rim;
   h=.48-.23*groove+.10*rim+.017*striation+.008*speck;
  }else{
   const a=fract(u*12+v*4),b=fract(-u*12+v*4),edge=Math.min(a,1-a,b,1-b),seam=1-clamp(edge/.055,0,1);
   al=224-34*seam+speck*6;r=.86+.09*seam+speck*.04;h=.47-.12*seam+.007*speck;
  }
  height[p]=h;write(tone,i,al);write(rough,i,Math.round(clamp(r,0,1)*255));
 }
 const str=kind==='armor'?2.8:kind==='metal'?2.2:1.55;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,dx=-(height[y*n+(x+1)%n]-height[y*n+(x+n-1)%n])*str,dy=-(height[((y+1)%n)*n+x]-height[((y+n-1)%n)*n+x])*str,len=Math.hypot(dx,dy,1);
  normal[i]=128+127*dx/len;normal[i+1]=128+127*dy/len;normal[i+2]=128+127/len;normal[i+3]=255;
 }
 return {map:rgba(tone,n,n,true),roughnessMap:rgba(rough,n),normalMap:rgba(normal,n)};
}
function reflection(){
 const w=128,h=64,data=new Uint8Array(w*h*4),lobes=[[.24,.39,.066,.30,159,182,217],[.69,.55,.105,.23,183,187,190],[.86,.42,.045,.30,125,155,190],[.45,.79,.22,.07,75,84,108]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h,i=(y*w+x)*4,base=22+16*Math.sin(v*Math.PI);let r=base,g=base+3,b=base+8;
  for(const [a,c,ru,rv,R,G,B] of lobes){const du=Math.min(Math.abs(u-a),1-Math.abs(u-a)),dv=v-c,f=Math.exp(-1.7*((du/ru)**4+(dv/rv)**4));r+=R*f;g+=G*f;b+=B*f;}
  data[i]=clamp(r);data[i+1]=clamp(g);data[i+2]=clamp(b);data[i+3]=255;
 }
 const t=rgba(data,h,w,true);t.mapping=THREE.EquirectangularReflectionMapping;t.wrapT=THREE.ClampToEdgeWrapping;return t;
}
function assets(){if(!cachedAssets)cachedAssets={armor:surface('armor',512),metal:surface('metal',256),dark:surface('dark',128),envMap:reflection(),sphere:new THREE.SphereGeometry(1,24,16),joint:new THREE.SphereGeometry(1,14,10),cylinder:new THREE.CylinderGeometry(1,1,1,14),torus:new THREE.TorusGeometry(1,.08,8,32)};return cachedAssets;}
const finishProfiles={armor:{metalness:.59,roughness:.80,normal:.55,reflection:.95},metal:{metalness:.80,roughness:.92,normal:.48,reflection:1.16},dark:{metalness:.26,roughness:.96,normal:.27,reflection:.24}};
function applyFinish(m,kind,a){const p=finishProfiles[kind];Object.assign(m,a[kind]);m.envMap=a.envMap;m.envMapIntensity=p.reflection;m.metalness=p.metalness;m.roughness=p.roughness;m.normalScale.set(p.normal,p.normal);m.needsUpdate=true;}
const finishFields=['map','normalMap','roughnessMap','envMap','envMapIntensity','metalness','roughness'];
export class RobotHighFinish{
 constructor(materials,geometries){this.materials=materials;this.geometries=geometries;this.high=false;this.resources=null;this.highMaterials=new Map();this.highGeometry=new Map();this.originalMesh=new WeakMap();this.originalDynamic=new WeakMap();}
 prepare(){if(this.resources)return;const a=this.resources=assets();for(const kind of Object.keys(this.materials)){const base=this.materials[kind],m=base.clone();applyFinish(m,kind,a);if(kind==='armor')m.color.multiplyScalar(1.34);if(kind==='dark')m.color.multiplyScalar(1.12);this.highMaterials.set(base,m);}
  for(const kind of Object.keys(this.geometries))if(a[kind])this.highGeometry.set(this.geometries[kind],a[kind]);
 }
 dynamic(material,high){
  // The actual mutable impact/boss-color material remains the very same
  // object. Its color, glow, hit animation and phase are not replaced.
  if(high&&!this.originalDynamic.has(material)){const old={normalScale:material.normalScale.clone()};for(const k of finishFields)old[k]=material[k];this.originalDynamic.set(material,old);applyFinish(material,'armor',this.resources);}
  if(!high&&this.originalDynamic.has(material)){const old=this.originalDynamic.get(material);for(const k of finishFields)material[k]=old[k];material.normalScale.copy(old.normalScale);material.needsUpdate=true;this.originalDynamic.delete(material);}
 }
 root(root,high){if(!root)return;root.traverse(o=>{if(!o.isMesh)return;
   if(high){if(!this.originalMesh.has(o))this.originalMesh.set(o,{material:o.material,geometry:o.geometry});const old=this.originalMesh.get(o);o.material=this.highMaterials.get(old.material)||old.material;o.geometry=this.highGeometry.get(old.geometry)||old.geometry;}
   else if(this.originalMesh.has(o)){const old=this.originalMesh.get(o);o.material=old.material;o.geometry=old.geometry;this.originalMesh.delete(o);}
  });}
 present(u){if(!this.high)return;this.dynamic(u.flash,true);this.root(u.group,true);this.root(u.heavyFX?.holder,true);}
 restore(u){this.dynamic(u.flash,false);this.root(u.group,false);this.root(u.heavyFX?.holder,false);}
 setQuality(tier,units,roots){const high=tier==='high';if(high===this.high)return;if(high)this.prepare();this.high=high;
  for(const u of units){if(high)this.present(u);else this.restore(u);}
  for(const root of roots)this.root(root,high);
 }
}
