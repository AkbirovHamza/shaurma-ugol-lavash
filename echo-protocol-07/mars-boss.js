import * as T from 'three';
import {createMarsEyeBeam,createMarsEyeGlow} from './mars-eye-beam.js';

// Original fictional organic Mars guardian, independent of lunar waves and
// the existing MarsMonsters controller. Values are abstract game units.
export const MARS_BOSS_HP=Object.freeze({easy:90,normal:150,hard:190,ultra:300});
export const MARS_BOSS_CONFIG=Object.freeze({height:7.50,radius:2.90,speed:3.05,hp:MARS_BOSS_HP.normal,ultimateDamage:10,grabDamage:10,grabHold:1,grabReach:10,grabCooldown:5.8,grabRetry:1.2,grabBlockedCooldown:3.0});
const C=MARS_BOSS_CONFIG,UP=new T.Vector3(0,1,0),TAU=Math.PI*2,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n);};
const TIERS=new Map();let wear;
function texture(){if(wear)return wear;const n=512,a=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const h=(Math.imul(x+17,1597334677)^Math.imul(y+71,3812015801))>>>0,s=((h^(h>>>13))>>>0)/4294967295,warp=Math.sin(x*.038+Math.sin(y*.047)*2.2)+Math.sin(y*.062+x*.025),fold=Math.pow(Math.abs(Math.sin(y*.17+warp*2.0)),10),fine=Math.sin(x*.41+y*.43+warp*3.0)*Math.sin(y*.67-x*.23),v=clamp(205+15*warp-20*fold+7*fine+(s-.5)*35,85,255),i=(y*n+x)*4;a[i]=a[i+1]=a[i+2]=v;a[i+3]=255;}wear=new T.DataTexture(a,n,n,T.RGBAFormat);wear.wrapS=wear.wrapT=T.RepeatWrapping;wear.generateMipmaps=true;wear.minFilter=T.LinearMipmapLinearFilter;wear.magFilter=T.LinearFilter;wear.anisotropy=8;wear.needsUpdate=true;return wear;}
// High-only dry living hide: periodic multiscale cellular pores, broken
// crease flow, subtle mottled pigmentation and anisotropic limb tendons.
// This affects surface lighting only, not the approved 3-D silhouette.
const skinMaps=new Map();
function skinHash(x,y,s){let a=(Math.imul(x+23,1597334677)^Math.imul(y+71,3812015801)^Math.imul(s,3266489917))>>>0;a=Math.imul(a^(a>>>13),2246822519);return (a^(a>>>16))>>>0;}
const skinRand=(x,y,s)=>skinHash(x,y,s)/4294967295;
function skinNoise(u,v,c,s){const x=u*c,y=v*c,ix=Math.floor(x),iy=Math.floor(y),a=ease(x-ix),b=ease(y-iy),w=i=>((i%c)+c)%c,p=skinRand(w(ix),w(iy),s),q=skinRand(w(ix+1),w(iy),s),r=skinRand(w(ix),w(iy+1),s),t=skinRand(w(ix+1),w(iy+1),s);return p+(q-p)*a+b*(r+(t-r)*a-p-(q-p)*a);}
// Exact original 1024² body and limb maps, now built one row at a time
// when idle. Each job owns a fixed array set and disappears when cached.
// Rendering age, gameplay, materials and pixels are independent of scheduling.
const skinJobs=new Map();
function makeSkinJob(){const n=1024,albedo=new Uint8Array(n*n*4),height=new Float32Array(n*n),norm=new Uint8Array(n*n*4),rough=new Uint8Array(n*n*4),cells=157;
 // Precompute randomized pore centers and dimensions once per cell.
 const px=new Float32Array(cells*cells),py=new Float32Array(px.length),pr=new Float32Array(px.length);for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){const i=y*cells+x;px[i]=.15+.70*skinRand(x,y,11);py[i]=.15+.70*skinRand(x,y,19);pr[i]=.11+.13*skinRand(x,y,31);}
 return {n,albedo,height,norm,rough,cells,px,py,pr,colorY:0,normalY:0};
}
function advanceSkinJob(limb,deadline){const key=limb?'limb':'body';if(skinMaps.has(key))return true;let job=skinJobs.get(key);if(!job){job=makeSkinJob();skinJobs.set(key,job);}
 const {n,albedo,height,norm,rough,cells,px,py,pr}=job;
 if(performance.now()>=deadline)return false;
 while(job.colorY<n){const y=job.colorY++;for(let x=0;x<n;x++){const u=x/n,v=y/n,i=y*n+x,j=i*4,macro=skinNoise(u,v,5,42),medium=skinNoise(u,v,17,71),grain=skinNoise(u,v,61,91),tiny=skinRand(x,y,104),warp=(medium-.5)*.49+(macro-.5)*.72;
  const ax=u*cells,ay=v*cells,ix=Math.floor(ax),iy=Math.floor(ay);let pore=0,rim=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=ix+dx,yy=iy+dy,k=((yy+cells)%cells)*cells+(xx+cells)%cells,d=Math.hypot(ax-xx-px[k],ay-yy-py[k])/pr[k];pore=Math.max(pore,1-ease(d));rim=Math.max(rim,(1-ease(Math.abs(d-1.10)*2.1))*.58);}
  const line=TAU*(limb?u*7+.24*Math.sin(v*TAU*2)+warp:v*13+u*3+warp*1.4),f0=Math.pow(Math.abs(Math.cos(line)),12),f1=Math.pow(Math.abs(Math.sin(line*.5+TAU*(v*5-u*2+macro*.34))),16),mask=ease((medium-.22)*1.66);const crease=f0*(.18+.82*mask)*(.55+.45*grain),tendon=limb?Math.pow(.5+.5*Math.sin(TAU*(u*5+.20*Math.sin(v*TAU)+warp*.57)),3)*(.26+.74*ease((macro-.16)*1.7)):0;
  const pig=.67+.29*macro+.17*medium+.11*(grain-.5)+.045*(tiny-.5)-.115*pore-.13*crease-.049*f1+.12*tendon+.045*rim,dust=ease((macro-.53)*2.5)*.14;
  albedo[j]=255*clamp(pig+.033*dust);albedo[j+1]=255*clamp(pig*.91+.18*dust+.028*(medium-.5));albedo[j+2]=255*clamp(pig*.88+.20*dust+.040*(medium-.5));albedo[j+3]=255;
  height[i]=.37+.125*macro+.081*medium+.062*grain+.023*(tiny-.5)-pore*.095+rim*.041-crease*.095-f1*.038+tendon*.145;
  const rr=Math.round(255*clamp(.895-.047*macro+.060*grain+.037*pore+.020*crease));rough[j]=rough[j+1]=rough[j+2]=rr;rough[j+3]=255;
 }if(performance.now()>=deadline)return false;}
 while(job.normalY<n){const y=job.normalY++;for(let x=0;x<n;x++){const i=y*n+x,j=i*4,dx=(height[y*n+(x+1)%n]-height[y*n+(x+n-1)%n])*15.0,dy=(height[((y+1)%n)*n+x]-height[((y+n-1)%n)*n+x])*15.0,k=1/Math.hypot(dx,dy,1);norm[j]=Math.round(127.5*(1-dx*k));norm[j+1]=Math.round(127.5*(1-dy*k));norm[j+2]=Math.round(127.5*(1+k));norm[j+3]=255;}if(performance.now()>=deadline)return false;}
 function map(data){const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t;}
 const maps={map:map(albedo),normalMap:map(norm),roughnessMap:map(rough)};skinMaps.set(key,maps);skinJobs.delete(key);return true;
}
function drySkin(limb=false){const key=limb?'limb':'body';if(!skinMaps.has(key))advanceSkinJob(limb,Infinity);return skinMaps.get(key);}

function dryMaterial(base,limb=false){const m=base.clone();Object.assign(m,drySkin(limb));m.name=limb?'High dry skin · longitudinal tendon folds':'High dry skin · cellular pores and mottled folds';m.bumpMap=null;m.roughness=1;m.normalScale=new T.Vector2(limb?1.06:.92,limb?1.06:.92);m.color.lerp(new T.Color(0xad5847),.12);m.needsUpdate=true;return m;}
function resources(tier){tier=tier==='high'?'high':tier==='low'?'low':'medium';if(TIERS.has(tier))return TIERS.get(tier);const high=tier==='high',map=high?texture():null,n=high?40:tier==='low'?16:26,k=high?24:tier==='low'?10:16,skin=(color,roughness=.86)=>new T.MeshStandardMaterial({color,metalness:0,roughness,map,bumpMap:map,bumpScale:high?.048:0}),light=(color,power)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:power,roughness:.43,metalness:.22});
 const g={sphere:new T.SphereGeometry(1,n,k),box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,n),taper:new T.CylinderGeometry(.70,1,1,n),ring:new T.TorusGeometry(1,.055,high?12:6,n*2),facet:new T.IcosahedronGeometry(1,high?2:1),capsule:new T.CapsuleGeometry(.5,.4,high?8:4,n)};
 const head=g.sphere.clone(),p=head.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x),front=Math.max(0,z),temple=.13*Math.exp(-((y-.33)**2)*15),cheek=.10*Math.exp(-((y+.20)**2)*28),jaw=.095*Math.exp(-((y+.63)**2)*20),w=(.52+.47*clamp((y+1)*.62)**.70)*(1+temple+cheek-jaw),ridge=.105*Math.exp(-((y-.38)**2)*40-((ax-.38)**2)*15),orbital=.085*Math.exp(-((y-.07)**2)*19-((ax-.43)**2)*23),zygoma=.094*Math.exp(-((y+.24)**2)*48-((ax-.48)**2)*16),asym=.014*Math.sin(x*5+y*8+z*2);p.setXYZ(i,x*w+asym,y*(1.06+.05*Math.max(0,y)),z*(.81+.19*clamp((y+1)*.65))+front*(ridge+zygoma-orbital));}head.computeVertexNormals();g.head=head;
 const lens=g.sphere.clone(),ep=lens.attributes.position;for(let i=0;i<ep.count;i++){const x=ep.getX(i),y=ep.getY(i),z=ep.getZ(i),w=.68+.32*Math.pow(Math.max(0,1-Math.abs(y)),.65);ep.setXYZ(i,x*w,y,z*(.82+.18*w));}lens.computeVertexNormals();g.lens=lens;
 const m={red:skin(0x7d3029,.82),black:skin(0x282022,.90),dark:skin(0x392020,.88),edge:skin(0x9d4739,.83),ash:skin(0x75423b,.90),eye:new T.MeshPhysicalMaterial({color:0x08070b,metalness:0,roughness:.17,clearcoat:.65,clearcoatRoughness:.16}),hot:light(0xff4311,1.47),orange:light(0xff952d,1.15),warning:light(0xff2444,2.1),dim:light(0xb55236,.40),beamCore:light(0xfff0ab,2.9)};m.body=high?dryMaterial(m.red):m.red;m.bodyDark=high?dryMaterial(m.dark):m.dark;m.bodyEdge=high?dryMaterial(m.edge):m.edge;m.limb=high?dryMaterial(m.red,true):m.red;m.limbEdge=high?dryMaterial(m.edge,true):m.edge;m.limbDark=high?dryMaterial(m.dark,true):m.dark;const r={g,m,tier};TIERS.set(tier,r);return r;}
// Cache-only idle preparation. No actor, lights, state or visible objects.
export function prepareMarsBossArtStep(quality='medium',budgetMs=6){const tier=quality==='high'?'high':quality==='low'?'low':'medium';if(TIERS.has(tier))return true;
 if(tier==='high'){
  if(!wear){texture();return false;}
  const deadline=performance.now()+Math.max(1,Math.min(14,budgetMs));
  if(!skinMaps.has('body')){advanceSkinJob(false,deadline);return false;}
  if(!skinMaps.has('limb')){advanceSkinJob(true,deadline);return false;}
 }
 resources(tier);return true;
}
function mesh(p,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=true;p.add(o);return o;}
function group(p,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);p.add(o);return o;}
function bar(o,a,b,r=.04){const v=b.clone().sub(a),n=v.length();o.position.copy(a).lerp(b,.5);o.scale.set(r,Math.max(.001,n),r);if(n>.001)o.quaternion.setFromUnitVectors(UP,v.divideScalar(n));}
function link(p,g,m,a,b,r){const q=mesh(p,g,m);bar(q,new T.Vector3(...a),new T.Vector3(...b),r);return q;}
function torsoGeometry(tier){
 // One continuous living shape with a wide upper chest and defined waist.
 // No plate seams, machine joints, or bolted surfaces.
 const rings=[[-1.10,.66,.54],[-.90,.96,.72],[-.57,1.07,.77],[-.23,1.07,.79],[.13,1.19,.88],[.50,1.50,1.01],[.83,1.72,1.03],[1.13,1.76,.94],[1.43,1.39,.75],[1.69,.76,.53],[1.96,.43,.38],[2.05,.37,.31]],N=tier==='high'?54:32,M=tier==='high'?42:26,v=[],uv=[],idx=[];
 for(let j=0;j<=M;j++){
  const t=j/M*(rings.length-1),k=Math.min(rings.length-2,Math.floor(t)),p=t-k,a=rings[k],b=rings[k+1],y=a[0]+(b[0]-a[0])*p,rx=a[1]+(b[1]-a[1])*ease(p),rz=a[2]+(b[2]-a[2])*ease(p);
  for(let i=0;i<=N;i++){const angle=i/N*TAU,x=Math.sin(angle),z=Math.cos(angle),skin=.014*Math.sin(angle*7+y*6)+.012*Math.cos(angle*11-y*8),chest=Math.exp(-((y-.76)**2)*4.5)*Math.max(0,z),fold=.018*Math.sin(y*17+2.2*x)*Math.max(0,1-Math.abs(x)*2.1)*Math.max(0,z),tilt=.045*Math.sin(y*2.7);v.push(x*rx*(1+skin),y,rz*z*(1+skin)+chest*.10*Math.sin(x*5.2)**2+fold+tilt);uv.push(i/N,j/M);if(i<N&&j<M){const k0=j*(N+1)+i;idx.push(k0,k0+1,k0+N+1,k0+1,k0+N+2,k0+N+1);}}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function softLimb(o,a,b,rx,rz){const d=b.clone().sub(a),n=d.length();o.position.copy(a).lerp(b,.5);o.scale.set(rx,n*.57+.12,rz);if(n>.001)o.quaternion.setFromUnitVectors(UP,d.normalize());}
export function createMarsBossArt(quality='high'){
 const {g,m,tier}=resources(quality),root=new T.Group();root.name='MARS: Ember Warden · original organic alien';root.scale.setScalar(1.04);
 const torso=group(root,0,3.52,0),chest=group(torso,0,.62,0),head=group(torso,0,2.60,.12),detail=group(torso);detail.visible=tier==='high';
 const bodyGeo=torsoGeometry(tier),body=mesh(torso,bodyGeo,m.body);body.name='Continuous organic muscular torso';
 mesh(torso,g.sphere,m.bodyDark,0,-.83,0,.98,.44,.69);
 for(const s of [-1,1]){
  // Broad muscle groups, organic folds at the sides and raised collarbones.
  const shoulder=mesh(torso,g.sphere,m.body,s*1.49,1.04,.01,.68,.69,.66);shoulder.rotation.z=s*.28;
  const pectoral=mesh(chest,g.sphere,m.body,s*.73,.20,.63,.74,.72,.44);pectoral.rotation.z=-s*.22;
  const side=mesh(torso,g.sphere,m.bodyDark,s*.93,-.33,.16,.29,.67,.40);side.rotation.z=-s*.21;
  const neckTendon=mesh(torso,g.sphere,m.bodyEdge,s*.39,1.72,.24,.28,.46,.32);neckTendon.rotation.z=s*.26;
 }
 // A luminous living organ is recessed in the sternum; the warm skin ridges
 // are soft, not rings of metal. Light grows only for the chest attack.
 mesh(chest,g.sphere,m.bodyDark,0,.17,.91,.46,.60,.25);const core=mesh(chest,g.sphere,m.hot,0,.17,1.11,.34,.45,.095);mesh(chest,g.sphere,m.orange,0,.22,1.177,.22,.30,.055);
 for(const s of [-1,1]){const rib=mesh(chest,g.sphere,m.bodyEdge,s*.34,.16,1.018,.16,.56,.11);rib.rotation.z=s*.18;}
 const charge=mesh(chest,g.sphere,m.hot,0,.17,1.48,.001,.001,.001);charge.visible=false;
 const halo=createMarsEyeGlow({opacity:.78,size:1.55});halo.position.set(0,.17,1.60);halo.visible=false;chest.add(halo);
 // Elongated frontal cranium, tucked jaw, black almond eyes fitted on the
 // actual skin envelope instead of hovering or projecting like goggles.
 mesh(head,g.head,m.red,0,.00,0,.95,.95,.79);mesh(head,g.sphere,m.dark,0,-.22,-.11,.54,.67,.46);
 const eyes=[],eyeOrigins=[],eyeGlows=[];
 for(const s of [-1,1]){
  const e=group(head,s*.350,.11,.610);e.rotation.z=-s*.32;e.rotation.y=s*.33;
  mesh(e,g.lens,m.red,0,.006,0,.345,.518,.116);mesh(e,g.lens,m.eye,0,.006,.065,.315,.477,.104);
  const warn=mesh(e,g.lens,m.warning,0,.006,.139,.239,.361,.035);warn.visible=false;eyes.push(warn);
  const origin=group(e,0,.006,.176);eyeOrigins.push(origin);const glow=createMarsEyeGlow({opacity:.9,size:.65});glow.position.z=.04;glow.visible=false;origin.add(glow);eyeGlows.push(glow);

 }
 mesh(head,g.sphere,m.dark,0,-.22,.600,.080,.108,.041);mesh(head,g.sphere,m.dark,0,-.48,.600,.059,.089,.030);
 // Restrained organic crease curves: no exposed skeletal/gory material.
 const privateGeos=[bodyGeo];function fold(parent,points,r,material){const gg=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q))),tier==='high'?16:8,r,6,false);privateGeos.push(gg);return mesh(parent,gg,material);}
 for(const s of [-1,1]){fold(detail,[[s*.34,.96,.81],[s*.50,1.04,.79],[s*.78,1.17,.65],[s*1.05,1.19,.55]],.022,m.edge);fold(detail,[[s*.37,-.10,.76],[s*.61,-.20,.71],[s*.82,-.24,.57]],.027,m.dark);fold(detail,[[s*.27,-.55,.70],[s*.53,-.63,.65],[s*.73,-.60,.54]],.020,m.edge);fold(head,[[s*.095,.73,.38],[s*.28,.63,.54],[s*.52,.50,.48]],.021,m.edge);fold(head,[[s*.54,-.22,.54],[s*.39,-.32,.56],[s*.27,-.55,.47]],.018,m.dark);}
 const legs=[];for(const s of [-1,1]){const q={s,hip:mesh(root,g.sphere,m.limb,0,0,0,.57,.60,.52),upper:mesh(root,g.sphere,m.limb),knee:mesh(root,g.sphere,m.limbEdge,0,0,0,.41,.49,.40),shin:mesh(root,g.sphere,m.limb),ankle:mesh(root,g.sphere,m.limbDark,0,0,0,.29,.35,.30),foot:mesh(root,g.sphere,m.limb,0,0,0,.54,.28,.70),toes:[]};for(let k=0;k<3;k++)q.toes.push(mesh(root,g.sphere,m.limbEdge,0,0,0,.18,.19,.35));legs.push(q);}
 // Six continuous tapered organic tentacles, all with separate flowing phases.
 // Deform a texture-mapped smooth tube buffer rather than exposing beads,
 // hinges, rigid segments, or a stack of armor collars.
 const arms=6,S=tier==='high'?29:tier==='low'?13:21,R=tier==='high'?14:tier==='low'?8:11,stride=(S+1)*(R+1),count=arms*stride,positions=new Float32Array(count*3),normals=new Float32Array(count*3),colors=new Float32Array(count*3),uvs=new Float32Array(count*2),idx=[];
 const lo=new T.Color(0x9d4739),hi=new T.Color(0xf1a58b),tone=new T.Color();
 for(let arm=0;arm<arms;arm++)for(let j=0;j<=S;j++)for(let k=0;k<=R;k++){const a=arm*stride+j*(R+1)+k,u=j/S,ang=k/R*TAU,i=a*3;uvs[a*2]=k/R;uvs[a*2+1]=u*2.3;const v=.34+.18*Math.sin(ang*3+u*7+arm)+.28*Math.sin(u*Math.PI);tone.copy(lo).lerp(hi,clamp(v));colors[i]=tone.r;colors[i+1]=tone.g;colors[i+2]=tone.b;if(j<S&&k<R)idx.push(a,a+1,a+R+1,a+1,a+R+2,a+R+1);}
 const tube=new T.BufferGeometry();tube.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));tube.setAttribute('normal',new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage));tube.setAttribute('color',new T.BufferAttribute(colors,3));tube.setAttribute('uv',new T.BufferAttribute(uvs,2));tube.setIndex(idx);privateGeos.push(tube);
 const tentacleMat=m.red.clone();tentacleMat.vertexColors=true;tentacleMat.side=T.DoubleSide;const segments=mesh(root,tube,tentacleMat);segments.name='Six seamless flowing organic tentacles';segments.frustumCulled=false;
 const pts=Array.from({length:S+1},()=>new T.Vector3()),tang=new T.Vector3(),right=new T.Vector3(),ortho=new T.Vector3(),ref=new T.Vector3(1,0,0),v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3();
 function curve(out,i,n,t,move,bob,attack,grabTarget){const s=i%2?-1:1,arm=Math.floor(i/2),ph=t*(1.55+.18*arm)+i*1.72,wig=Math.sin(ph-n*4.5)*.18*n,wig2=Math.sin(ph*.71+n*5.4)*.15*n;v0.set(s*(1.35-.13*arm),4.75-.55*arm+bob,-.14-.13*arm);v1.set(s*(2.08+.14*arm),4.66-.56*arm+bob,-.15+wig*.9);v2.set(s*(2.48+.08*arm),3.12-.54*arm+wig2,-.12+wig);v3.set(s*(1.91+.30*arm)+s*wig,2.10-.57*arm+wig2,.72-.27*arm+wig);if(arm===0&&(attack?.kind==='tentacle'||attack?.kind==='grab')){const q=attack.phase==='hold'?1:attack.phase==='extend'?ease(attack.progress):attack.phase==='strike'?Math.sin(Math.PI*attack.progress):0;v1.z+=.48*q;v2.y-=.50*q;v2.z+=1.2*q;v3.x*=1-.62*q;v3.z+=2.7*q;v3.y+=.50*q;if(attack.kind==='grab'&&i===(attack.grabSide===-1?1:0)&&grabTarget){const far=clamp((grabTarget.distanceTo(v0)-4.5)/5.5);v3.lerp(grabTarget,q);v1.lerp(grabTarget,.12*q*far);v2.lerp(grabTarget,(.43+.16*far)*q);}}const k=1-n;return out.set(0,0,0).addScaledVector(v0,k*k*k).addScaledVector(v1,3*k*k*n).addScaledVector(v2,3*k*n*n).addScaledVector(v3,n*n*n).add(new T.Vector3(s*wig,Math.sin(ph+n*5.1)*(.063+.038*move)*n,wig2));}
 function paintTubes(time,move,bob,attack,grabTarget){for(let arm=0;arm<arms;arm++){for(let j=0;j<=S;j++)curve(pts[j],arm,j/S,time,move,bob,attack,grabTarget);for(let j=0;j<=S;j++){const u=j/S,o=pts[j];tang.subVectors(pts[Math.min(S,j+1)],pts[Math.max(0,j-1)]).normalize();right.crossVectors(tang,Math.abs(tang.y)<.91?UP:ref).normalize();ortho.crossVectors(tang,right).normalize();const radius=(.286-.205*u)*(.92+.08*Math.sin(u*19+arm))*Math.min(1,(1-u)*7+.16);for(let k=0;k<=R;k++){const ang=k/R*TAU,co=Math.cos(ang),si=Math.sin(ang),r=radius*(1+.045*Math.sin(ang*3+u*12+arm)+.027*Math.sin(u*48+arm)*Math.sin(ang*2+u*6)),nx=right.x*co+ortho.x*si,ny=right.y*co+ortho.y*si,nz=right.z*co+ortho.z*si,i=(arm*stride+j*(R+1)+k)*3;positions[i]=o.x+nx*r;positions[i+1]=o.y+ny*r;positions[i+2]=o.z+nz*r;normals[i]=nx;normals[i+1]=ny;normals[i+2]=nz;}}}tube.attributes.position.needsUpdate=tube.attributes.normal.needsUpdate=true;tube.computeBoundingSphere();}
 function pose({time=0,cycle=0,move=0,attack=null,grabTarget=null,flash=0,shutdown=0,reduced=false}={}){const t=reduced?0:time,w=clamp(move),osc=Math.sin(cycle*TAU),bob=w*.10*Math.abs(osc)+(reduced?0:.028*Math.sin(t*2.7));torso.position.y=3.52+bob-.44*shutdown;torso.rotation.y=.035*w*osc;head.rotation.y=reduced?0:.045*Math.sin(t*.95);head.rotation.z=-.18*shutdown;core.visible=shutdown<.8;core.scale.z=.095+.028*flash+.009*Math.sin(t*4.4);const p=clamp(attack?.progress||0),orb=attack?.kind==='orb'&&attack.phase==='charge',beam=attack?.kind==='laser'&&(attack.phase==='charge'||attack.phase==='beam');charge.visible=halo.visible=orb;if(orb){charge.scale.setScalar(.14+.55*ease(p));halo.scale.setScalar(1.1+1.12*p);}for(let i=0;i<eyes.length;i++){eyes[i].visible=!!beam;eyeGlows[i].visible=!!beam;eyeGlows[i].material.opacity=beam?.56+.40*p:0;eyeGlows[i].scale.setScalar(.51+.25*p);}
  for(const l of legs){const s=l.s,phase=(cycle+(s>0?.5:0))%1,stance=phase<.56,u=stance?phase/.56:(phase-.56)/.44,z=stance?.55*(1-2*u):.55*(-1+2*u),lift=stance?0:Math.sin(Math.PI*u)*.31,hip=new T.Vector3(s*.82,3.00+bob-.44*shutdown,0),ank=new T.Vector3(s*.89,.33+lift*w,z*w-.03),knee=new T.Vector3(s*.94,1.73+bob*.40+lift*.36,.38+z*.37*w);l.hip.position.copy(hip);softLimb(l.upper,hip,knee,.55,.51);l.knee.position.copy(knee);softLimb(l.shin,knee,ank,.43,.39);l.ankle.position.copy(ank);l.foot.position.copy(ank).z+=.23;for(let i=0;i<3;i++)l.toes[i].position.copy(ank).add(new T.Vector3((i-1)*.27,-.11,.67+(.13*(1-Math.abs(i-1)))));}
  paintTubes(t,w,bob,attack,grabTarget);
 }
 function dispose(){for(const q of privateGeos)q.dispose();tentacleMat.dispose();for(const q of [...eyeGlows,halo])q.material.dispose();root.removeFromParent();}
 pose();return {root,pose,dispose,head,chest,segments,joints:null,collars:null,tips:null,charge,eyes,eyeOrigins};
}

const ATTACKS=Object.freeze({tentacle:{range:4.7,charge:.67,damage:16},orb:{range:19.2,charge:1.10,damage:19},laser:{range:22,charge:1.20,damage:19},grab:{range:C.grabReach,charge:.28,damage:C.grabDamage}});
export class MarsBoss{
 constructor(scene,arena,{quality='medium',difficulty='normal',maxHp=null,bounds=null,reducedMotion=()=>false,onDamage=()=>{},onKill=()=>{},onTelegraph=()=>{},onHit=()=>{},onAction=()=>{},onStep=()=>{}}={}){
  if(!scene||!arena)throw Error('MarsBoss requires the actual fictional world');this.scene=scene;this.arena=arena;this.quality=quality;this.maxHp=Number.isFinite(maxHp)&&maxHp>0?maxHp:(MARS_BOSS_HP[difficulty]||MARS_BOSS_HP.normal);this.reducedMotion=reducedMotion;this.onDamage=onDamage;this.onKill=onKill;this.onTelegraph=onTelegraph;this.onHit=onHit;this.onAction=onAction;this.onStep=onStep;
  const b=arena.getBounds?.()||{minX:-30,maxX:30,minZ:-26,maxZ:26};this.bounds=bounds||{...b,maxZ:Math.min(b.maxZ,11.0)};this.units=[];this.root=new T.Group();this.root.name='Mars guardian controller';scene.add(this.root);this.fx=group(this.root);this.clock=0;this.active=false;this.hold=null;this.projectiles=[];this.pulses=[];this.ray=new T.Ray();this.raycaster=new T.Raycaster();this.sphere=new T.Sphere();this.tmp=new T.Vector3();this.grid=null;
  this.beamVisual=createMarsEyeBeam(this.fx,{coreRadius:.018,glowRadius:.10,quality:this.quality});this.beam=this.beamVisual.root;this.beamEnds=[];
 }
 get aliveCount(){return this.units.reduce((n,u)=>n+(u.alive?1:0),0);}
 canPlace(x,z){const r=C.radius,b=this.bounds;if(!Number.isFinite(x)||!Number.isFinite(z)||x-r<b.minX||x+r>b.maxX||z-r<b.minZ||z+r>b.maxZ)return null;
  let y=this.arena.groundHeightAt?.(x,z)??0;for(const o of this.arena.obstacles||[])if(o.walkable&&o.maxY<=.20+y&&x+r>o.minX&&x-r<o.maxX&&z+r>o.minZ&&z-r<o.maxZ)y=Math.max(y,o.maxY);return this.arena.blocked(x,z,r,y,C.height)?null:y;
 }
 spawn(x=0,z=-5){if(this.units.length)return null;let y=this.canPlace(x,z);if(y===null)return null;const art=createMarsBossArt(this.quality),position=new T.Vector3(x,y,z),u={id:'mars-boss',kind:'boss',type:'boss',alive:true,hp:this.maxHp,maxHp:this.maxHp,config:C,position,x,z,art,group:art.root,heading:Math.PI,cycle:0,motion:0,attackPhase:'idle',attackKind:null,attackTime:0,attackDuration:0,aim:null,cool:.95,grabCool:0,sequence:0,flash:0,dead:0,path:[],replan:0};this.root.add(u.group);u.group.position.copy(position);u.group.rotation.y=u.heading;this.units.push(u);return u;}
 spawnAtOpen(){for(const [x,z] of [[0,-5],[0,-3],[-1,-6],[2,-7],[-2,1],[4,-2],[-4,-3],[0,2]]){const u=this.spawn(x,z);if(u)return u;}return null;}
 setQuality(tier){if(this.quality===tier)return;this.quality=tier;const visible=this.beam.visible;this.beamVisual.dispose();this.beamVisual=createMarsEyeBeam(this.fx,{coreRadius:.018,glowRadius:.10,quality:tier});this.beam=this.beamVisual.root;for(let i=0;i<this.beamEnds.length;i++)this.beamVisual.setLine(i,...this.beamEnds[i]);this.beamVisual.setVisible(visible);for(const u of this.units){if(u.finaleControlled)continue;u.art.dispose();u.art=createMarsBossArt(tier);u.group=u.art.root;this.root.add(u.group);u.group.position.copy(u.position);u.group.rotation.y=u.heading;this.pose(u);}}
 clearFX(){this.beam.visible=false;for(const e of [...this.projectiles,...this.pulses]){e.mesh.removeFromParent();e.glow?.material.dispose();}this.projectiles.length=this.pulses.length=0;}
 setActive(active){this.active=!!active;if(!this.active){this.releaseGrab(false);for(const u of this.units){u.attackPhase='idle';u.attackKind=null;u.aim=null;u.cool=Math.max(u.cool,.7);}this.clearFX();}return this.active;}
 reset(){this.setActive(false);for(const u of this.units)u.art.dispose();this.units.length=0;this.clock=0;this.grid=null;}
 dispose(){this.reset();this.beamVisual.dispose();this.root.removeFromParent();}
 invalidateNavigation(){this.grid=null;for(const u of this.units)u.replan=0;}
 clearLine(x,z,tx,tz){const n=Math.max(1,Math.ceil(Math.hypot(tx-x,tz-z)/.50));for(let i=1;i<=n;i++)if(this.canPlace(x+(tx-x)*i/n,z+(tz-z)*i/n)===null)return false;return true;}
 navGrid(){if(this.grid)return this.grid;const b=this.bounds,cell=1.1,nx=Math.floor((b.maxX-b.minX)/cell)+1,nz=Math.floor((b.maxZ-b.minZ)/cell)+1,blocked=new Uint8Array(nx*nz);for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)blocked[z*nx+x]=this.canPlace(b.minX+x*cell,b.minZ+z*cell)===null?1:0;return this.grid={b,cell,nx,nz,blocked};}
 plan(u,tx,tz,qy=0){const p=u.position;if(this.clearLine(p.x,p.z,tx,tz)){u.path=[{x:tx,z:tz}];return;}const G=this.navGrid(),{b,cell,nx,nz,blocked}=G,point=k=>({x:b.minX+k%nx*cell,z:b.minZ+Math.floor(k/nx)*cell});let start=-1,startD=Infinity;for(let i=0;i<blocked.length;i++)if(!blocked[i]){const q=point(i),d=Math.hypot(q.x-p.x,q.z-p.z);if(d<startD&&this.clearLine(p.x,p.z,q.x,q.z)){startD=d;start=i;}}if(start<0){u.path=[];return;}const parents=new Int32Array(blocked.length);parents.fill(-2);parents[start]=-1;const list=[start];let goal=start,best=Infinity;for(let j=0;j<list.length;j++){const k=list[j],q=point(k),D=Math.hypot(q.x-tx,q.z-tz),visible=D<ATTACKS.laser.range&&this.sight(new T.Vector3(q.x,6.45,q.z),new T.Vector3(tx,qy+.90,tz)),merit=D+(visible?0:22);if(merit<best){best=merit;goal=k;}const x=k%nx,z=Math.floor(k/nx);for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){const a=x+dx,c=z+dz,i=c*nx+a;if(a<0||a>=nx||c<0||c>=nz||blocked[i]||parents[i]!==-2)continue;parents[i]=k;list.push(i);}}const result=[];for(let k=goal;k>=0&&k!==start;k=parents[k])result.push(point(k));u.path=result.reverse();}
 step(u,dt,q){const p=u.position,targetDist=Math.hypot(q.x-p.x,q.z-p.z),stop=this.sight(this.origin(u,'laser'),this.toCenter(q))?3.45:0;if(targetDist<=stop)return 0;u.replan-=dt;let planned=false;
  // A genuinely empty search result observes the existing retry interval;
  // a successful path that was just exhausted can still be replanned at once.
  if(u.replan<=0||(!u.path.length&&!u.noRouteWait)){const b=this.bounds;this.plan(u,clamp(q.x,b.minX+C.radius,b.maxX-C.radius),clamp(q.z,b.minZ+C.radius,b.maxZ-C.radius),q.y||0);u.replan=.78;u.noRouteWait=!u.path.length;planned=true;}
  while(u.path.length&&Math.hypot(u.path[0].x-p.x,u.path[0].z-p.z)<.25)u.path.shift();const dest=u.path[0];if(!dest){if(planned)u.noRouteWait=true;return 0;}u.noRouteWait=false;const len=Math.hypot(dest.x-p.x,dest.z-p.z);if(len<.001)return 0;const yaw=Math.atan2(dest.x-p.x,dest.z-p.z),dist=Math.min(C.speed*dt,targetDist-stop,len),ox=p.x,oz=p.z;
  for(const off of [0,.28,-.28,.55,-.55,1.0,-1.0]){const xx=p.x+Math.sin(yaw+off)*dist,zz=p.z+Math.cos(yaw+off)*dist,y=this.canPlace(xx,zz);if(y!==null&&this.canPlace((p.x+xx)/2,(p.z+zz)/2)!==null&&Math.abs(y-p.y)<.22){p.set(xx,y,zz);break;}}if(Math.hypot(p.x-ox,p.z-oz)<.001)u.replan=Math.min(u.replan,.10);return Math.hypot(p.x-ox,p.z-oz);}
 toCenter(q){return new T.Vector3(q.x,(q.y||0)+.90,q.z);}
 origin(u,kind,side=0){u.group.updateWorldMatrix(true,true);if(kind==='laser'){const a=u.art.eyeOrigins[0].getWorldPosition(new T.Vector3()),b=u.art.eyeOrigins[1].getWorldPosition(new T.Vector3());return side<0?a:side>0?b:a.lerp(b,.5);}const node=kind==='orb'?u.art.chest:u.group,local=kind==='orb'?new T.Vector3(0,.17,1.49):new T.Vector3(side*1.35,3.8,.25);return node.localToWorld(local);}
 sight(from,to){const d=to.clone().sub(from),n=d.length();if(n<.001)return true;d.divideScalar(n);return (this.arena.blockDistance?.(from,d,n)??n)>=n-.025;}
 pulse(at){const {g,m}=resources('medium');if(this.pulses.length>=8)return;const q=mesh(this.fx,g.sphere,m.orange,at.x,at.y,at.z,.08,.08,.08);q.castShadow=false;const glow=createMarsEyeGlow({opacity:.58,size:2.4});q.add(glow);this.pulses.push({mesh:q,t:.28,glow});}
 launchOrb(u){if(this.projectiles.length>=4)return;const {g,m}=resources('medium'),from=this.origin(u,'orb'),d=u.aim.clone().sub(from);if(d.lengthSq()<.001)return;d.normalize();const p=group(this.fx,from.x,from.y,from.z);mesh(p,g.sphere,m.hot,0,0,0,.33,.33,.33).castShadow=false;mesh(p,g.sphere,m.beamCore,0,0,0,.20,.20,.20).castShadow=false;const r=mesh(p,g.ring,m.orange,0,0,0,.40,.40,.40);r.rotation.x=Math.PI/2;r.castShadow=false;this.projectiles.push({mesh:p,d,life:3.65,u});this.onAction(u,'orb-release');}
 fireBeam(u,q){const from=this.origin(u,'laser'),d=u.aim.clone().sub(from);if(d.lengthSq()<.001)return;d.normalize();const max=ATTACKS.laser.range,wall=Math.min(max,this.arena.blockDistance?.(from,d,max)??max),contact=this.ray.set(from,d).intersectSphere(this.sphere.set(this.toCenter(q),.58),this.tmp),h=contact?contact.distanceTo(from):Infinity,end=from.clone().addScaledVector(d,Math.min(wall,h));let reaches=false;for(let i=0;i<2;i++){const o=this.origin(u,'laser',i?1:-1),v=end.clone().sub(o),len=v.length();if(len>.001)v.divideScalar(len);const stop=this.arena.blockDistance?.(o,v,len)??len,target=o.clone().addScaledVector(v,Math.min(len,stop));if(stop>=len-.02)reaches=true;this.beamEnds[i]=[o.clone(),target.clone()];this.beamVisual.setLine(i,o,target);}this.beamVisual.setVisible(true);this.pulse(end);this.onAction(u,'laser-release');if(reaches&&h<=wall+.01&&h<=max)this.onDamage(ATTACKS.laser.damage,u,'laser');}
 updateFX(dt,q){for(let i=this.projectiles.length-1;i>=0;i--){const a=this.projectiles[i],from=a.mesh.position,len=6.9*dt,wall=this.arena.blockDistance?.(from,a.d,len)??len,hit=q?this.ray.set(from,a.d).intersectSphere(this.sphere.set(this.toCenter(q),.68),this.tmp):null,h=hit?from.distanceTo(hit):Infinity;a.life-=dt;if(h<=len&&h<=wall+.003){this.onDamage(ATTACKS.orb.damage,a.u,'orb');this.pulse(hit.clone());a.life=0;}else if(wall<len-.002){from.addScaledVector(a.d,wall);this.pulse(from.clone());a.life=0;}else{from.addScaledVector(a.d,len);a.mesh.rotation.z+=dt*6.4;}if(a.life<=0){a.mesh.removeFromParent();this.projectiles.splice(i,1);}}
  for(let i=this.pulses.length-1;i>=0;i--){const a=this.pulses[i];a.t-=dt;if(a.t<=0){a.mesh.removeFromParent();a.glow?.material.dispose();this.pulses.splice(i,1);}else a.mesh.scale.setScalar(.08+.48*Math.sin(Math.PI*(1-a.t/.28)));}}
 startAttack(u,kind,q,side=1){u.attackKind=kind;u.attackPhase=kind==='grab'?'extend':'charge';u.attackDuration=ATTACKS[kind].charge;u.attackTime=u.attackDuration;u.aim=this.toCenter(q);u.struck=false;if(kind==='grab'){u.grabSide=side;}else this.onTelegraph(u,kind);}
 // The cooldown is earned on a real hold, not merely on the cosmetic reach.
 // A failed attempt can try again after a short, fair recovery. Select the
 // clear side that is nearest the player; never reach through geometry.
 grabLift(u,player){const p=player.position,chest=this.origin(u,'orb').y,desired=clamp(chest-p.y-1.62,.30,3.10),safe=y=>typeof player.blockedAt==='function'?!player.blockedAt(p.x,p.z,y):!this.arena.blocked(p.x,p.z,.43,y,1.69);let lift=0;
  // Match the actual living chest, but sweep the entire upright player body
  // through existing geometry rather than teleporting above an obstruction.
  for(let h=.05;h<desired;h+=.05){if(!safe(p.y+h))return Math.max(0,lift-.015);lift=h;}return safe(p.y+desired)?desired:Math.max(0,lift-.015);}
 grabClear(u,side,p,lift=0){const from=this.origin(u,'tentacle',side),target=this.toCenter(p),n=Math.max(1,Math.ceil(lift/.25));for(let i=0;i<=n;i++){const to=target.clone();to.y+=lift*i/n;if(!this.sight(from,to))return false;}return true;}
 grabSide(u,player,q,dist){if(u.grabCool>1e-6||dist>C.grabReach||!player?.position||player.grabbed||player.health<=0)return 0;const lift=player.shieldRemaining>0?0:this.grabLift(u,player);if(!(player.shieldRemaining>0)&&lift<.18)return 0;const target=this.toCenter(q),sides=[-1,1].map(side=>({side,origin:this.origin(u,'tentacle',side)})).filter(a=>this.grabClear(u,a.side,q,lift)).sort((a,b)=>a.origin.distanceToSquared(target)-b.origin.distanceToSquared(target));return sides[0]?.side||0;}
 recover(u,duration=.90){u.attackPhase='recover';u.attackDuration=u.attackTime=duration;u.aim=null;this.beam.visible=false;}
 beginGrab(u,player){const retry=()=>{u.grabCool=C.grabRetry;return false;};if(!player?.position||player.grabbed||player.health<=0||this.hold)return retry();const p=player.position,q=this.toCenter(p),dist=Math.hypot(p.x-u.x,p.z-u.z),side=u.grabSide===-1?-1:1;if(dist>C.grabReach||!this.sight(this.origin(u,'tentacle',side),q))return retry();
  if(player.shieldRemaining>0){u.grabCool=C.grabBlockedCooldown;this.onDamage(C.grabDamage,u,'grab');return false;}
  const lift=this.grabLift(u,player);if(lift<.18||!this.grabClear(u,side,p,lift))return retry();
  this.hold={player,u,x:p.x,z:p.z,base:p.y,side,lift,elapsed:0};player.grabbed=true;player.clearInput?.();player.velocity?.set(0,0,0);player.impulse?.set(0,0);player.grounded=false;u.attackPhase='hold';u.attackDuration=u.attackTime=C.grabHold;this.onAction(u,'grab');return true;
 }
 releaseGrab(damage=false){const a=this.hold;if(!a)return false;this.hold=null;const p=a.player;p.grabbed=false;p.clearInput?.();p.velocity?.set(0,0,0);p.impulse?.set(0,0);p.grounded=false;p.syncCamera?.(0);a.u.grabCool=Math.max(a.u.grabCool,C.grabCooldown);this.recover(a.u,1.1);if(damage&&a.u.alive&&this.active&&p.health>0)this.onDamage(C.grabDamage,a.u,'grab');return true;}
 holdTick(dt){const a=this.hold;if(!a)return false;const p=a.player;if(!a.u.alive||p.health<=0||!this.active){this.releaseGrab(false);return false;}a.elapsed=Math.min(C.grabHold,a.elapsed+dt);const y=a.base+a.lift*ease(a.elapsed/.52);const safe=typeof p.blockedAt==='function'?!p.blockedAt(a.x,a.z,y):!this.arena.blocked(a.x,a.z,.43,y,1.69);if(!safe||!this.grabClear(a.u,a.side,{x:a.x,y,z:a.z})){this.releaseGrab(false);return false;}p.position.set(a.x,y,a.z);p.velocity?.set(0,0,0);p.impulse?.set(0,0);p.clearInput?.();p.grounded=false;p.syncCamera?.(0);a.u.attackTime=C.grabHold-a.elapsed;if(a.elapsed>=C.grabHold-1e-6)this.releaseGrab(true);return true;}
 attack(u,dt,player,q,dist){u.cool=Math.max(0,u.cool-dt);u.grabCool=Math.max(0,u.grabCool-dt);if(u.attackPhase==='hold'){this.holdTick(dt);return true;}
  // Give an already-visible ranged power time to resolve. If the player
  // has approached, however, don't spend the whole remaining ranged recovery
  // and a second idle delay before the sudden close grab can happen.
  const idle=u.attackPhase==='idle'&&u.cool<=0,readyRecover=u.attackPhase==='recover'&&u.attackKind!=='grab'&&u.attackDuration-u.attackTime>=.40;
  if(idle||readyRecover){const side=this.grabSide(u,player,q,dist);if(side){u.sequence++;this.startAttack(u,'grab',q,side);return true;}}
  if(idle){const near=dist<=ATTACKS.tentacle.range&&this.sight(this.origin(u,'tentacle',1),this.toCenter(q));let kind=null;if(near&&u.sequence%3!==2)kind='tentacle';else{const order=u.sequence%2?['laser','orb']:['orb','laser'];kind=order.find(k=>dist<=ATTACKS[k].range&&this.sight(this.origin(u,k),this.toCenter(q)))||null;}
   if(kind){u.sequence++;this.startAttack(u,kind,q);return true;}}
  if(u.attackPhase==='charge'||u.attackPhase==='extend'){u.attackTime=Math.max(0,u.attackTime-dt);const kind=u.attackKind;if(kind!=='laser'||u.attackTime>.40)u.aim.copy(this.toCenter(q));if(u.attackTime>0)return true;
   if(kind==='grab'){if(!this.beginGrab(u,player))this.recover(u,.70);return true;}
   if(kind==='tentacle'){u.attackPhase='strike';u.attackDuration=u.attackTime=.36;return true;}
   if(kind==='orb'){this.launchOrb(u);this.recover(u,1.4);return true;}
   if(kind==='laser'){u.attackPhase='beam';u.attackDuration=u.attackTime=.27;this.fireBeam(u,q);return true;}}
  if(u.attackPhase!=='idle'){u.attackTime=Math.max(0,u.attackTime-dt);if(u.attackPhase==='strike'&&u.attackTime<=.19&&!u.struck){u.struck=true;this.onAction(u,'tentacle');if(dist<=ATTACKS.tentacle.range&&this.sight(this.origin(u,'tentacle',1),this.toCenter(q))){this.onDamage(ATTACKS.tentacle.damage,u,'tentacle');this.pulse(this.toCenter(q));}}
   if(u.attackTime<=0){if(u.attackPhase==='strike'||u.attackPhase==='beam'){this.recover(u,1.0);return true;}u.attackPhase='idle';u.attackKind=null;u.aim=null;u.cool=.45;this.beam.visible=false;}return true;}return false;
 }
 pose(u){let target=null;if(u.attackKind==='grab'&&(this.hold||u.aim)){const p=this.hold?this.toCenter(this.hold.player.position):u.aim;u.group.updateWorldMatrix(true,true);target=u.group.worldToLocal(p.clone());}u.art.pose({time:this.clock,cycle:u.cycle,move:u.motion,reduced:this.reducedMotion(),flash:u.flash/.20,attack:{kind:u.attackKind,phase:u.attackPhase,grabSide:u.grabSide,progress:1-clamp(u.attackTime/Math.max(.001,u.attackDuration))},grabTarget:target,shutdown:u.alive?0:ease(1-u.dead/1.30)});}
 update(dt,player){dt=clamp(Number(dt)||0,0,.10);if(!dt)return;this.clock+=dt;this.beamVisual.setTime(this.clock,this.reducedMotion());const q=player?.position||player,ok=q&&Number.isFinite(q.x)&&Number.isFinite(q.z);for(const u of [...this.units]){if(!u.alive){if(u.finaleControlled)continue;u.dead-=dt;const f=ease(1-u.dead/1.30);u.group.rotation.order='YXZ';u.group.rotation.y=u.heading;u.group.rotation.z=f*1.47;u.group.position.y=u.position.y+Math.sin(f*1.47)*C.radius*.48;this.pose(u);if(f>.96&&!u.collapsed){u.collapsed=true;this.onAction(u,'collapse');}if(u.dead<=0){u.art.dispose();this.units.splice(this.units.indexOf(u),1);}continue;}
   let moved=0;const ox=u.x,oz=u.z;if(this.active&&ok){const dist=Math.hypot(q.x-u.position.x,q.z-u.position.z),locked=this.attack(u,dt,player,q,dist);if(!locked)moved=this.step(u,dt,q);const yaw=moved>.001?Math.atan2(u.position.x-ox,u.position.z-oz):Math.atan2(q.x-u.position.x,q.z-u.position.z),delta=Math.atan2(Math.sin(yaw-u.heading),Math.cos(yaw-u.heading));u.heading+=delta*(1-Math.exp(-11*dt));}
   const gait=u.cycle+moved/2.5;if(moved>.001&&Math.floor(gait*2)!==Math.floor(u.cycle*2))this.onStep(u,Math.floor(gait*2)%2?1:-1);u.cycle=gait%1;u.motion+=(Math.min(1,moved/Math.max(.001,C.speed*dt))-u.motion)*(1-Math.exp(-9*dt));u.x=u.position.x;u.z=u.position.z;u.flash=Math.max(0,u.flash-dt);u.group.position.copy(u.position);u.group.rotation.y=u.heading;this.pose(u);
  }if(this.active)this.updateFX(dt,ok?q:null);
 }
 // The original, non-interactive death remains the fallback. The campaign
 // finale may claim exactly one already defeated visual; it never revives it.
 claimFinale(u){if(!u||u.alive||u.finaleControlled||!this.units.includes(u))return false;u.finaleControlled=true;this.releaseGrab(false);this.clearFX();return true;}
 presentFinale(u,progress,time,reduced=false){if(!u?.finaleControlled||!this.units.includes(u))return false;const p=clamp(progress),q=reduced?0:Math.sin(time*8.6)*Math.sin(Math.PI*p)*.045;u.group.position.copy(u.position);u.group.rotation.order='YXZ';u.group.rotation.set(-.085*p+q,u.heading,.09*p+q*.5);u.art.pose({time,move:0,shutdown:.44*p,flash:.2+Math.sin(Math.PI*p)*.35,reduced});return true;}
 releaseFinale(u){if(!u?.finaleControlled||!this.units.includes(u))return false;u.finaleControlled=false;u.art.dispose();this.units.splice(this.units.indexOf(u),1);return true;}
 hit(u,amount=1){if(!this.active||!u?.alive||!this.units.includes(u)||!Number.isFinite(amount)||amount<=0)return false;u.hp=Math.max(0,u.hp-amount);u.flash=.20;this.onHit(u,amount);if(u.hp<=0){u.alive=false;u.dead=1.30;u.collapsed=false;u.attackPhase='idle';u.attackKind=null;this.releaseGrab(false);this.clearFX();this.pulse(u.position.clone().add(new T.Vector3(0,3.9,0)));this.onKill(u);}return true;}
 raycast(origin,direction,max=100){this.raycaster.ray.set(origin,direction.clone().normalize());this.raycaster.near=0;this.raycaster.far=max;let best=null;for(const u of this.units){if(!u.alive)continue;u.group.updateWorldMatrix(true,true);u.art.segments.geometry.computeBoundingSphere();for(const h of this.raycaster.intersectObject(u.group,true)){let visible=true,region='body';for(let o=h.object;o&&o!==u.group;o=o.parent){if(!o.visible){visible=false;break;}if(o===u.art.head)region='head';}if(!visible||h.distance>=max)continue;if(!best||h.distance<best.distance)best={target:u,distance:h.distance,region,point:h.point.clone(),surfaceObject:h.object};break;}}return best;}
}
