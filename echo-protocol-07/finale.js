import * as THREE from 'three';
import {BOUNDS} from './arena.js';
import {instrumentGloves} from './astronaut-glove.js';

// Final campaign: a fictional field emitter, selectable red sky symbol, and
// a scripted planetary light tableau. No combat hit, damage, physics or real
// weapon mechanism; the centered symbol is a screen-space UI gate.
export const PICKUP_RADIUS=2.1,PULSE_TIME=8.0,TRANSFER_TIME=1.4,SKY_FRAME_TIME=TRANSFER_TIME;
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
const G={
 box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,20),
 cone:new THREE.ConeGeometry(1,1,12),ring:new THREE.TorusGeometry(1,.055,6,40),
 oct:new THREE.CylinderGeometry(1,1,1,8),
 arc:new THREE.TorusGeometry(1,.064,6,20,Math.PI*.205),arcBack:new THREE.TorusGeometry(1,.115,7,22,Math.PI*.205),
 sphere:new THREE.SphereGeometry(1,16,10),crystal:new THREE.IcosahedronGeometry(1,1),
 beam:new THREE.CylinderGeometry(1,1,1,24,1,true),plane:new THREE.PlaneGeometry(1,1)
};
const metal=(color,metalness=.6,roughness=.38)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const emit=(color,power=2.2)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:power,roughness:.36});
const vivid=(color,opacity=.7)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
const glow=(color,opacity=.7)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
const M={dark:metal(0x142633,.32,.6),case:metal(0x3c6171),silver:metal(0xa6c8c8),white:metal(0xe4e4cd,.24,.47),cyan:emit(0x54f3ff),gold:emit(0xffbd62,1.8),purple:emit(0xa6a0ff,2.1),crystal:emit(0x9efdff,3.8)};
function mesh(parent,geo,mat,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function flatRing(parent,mat,r,y=.05){const m=mesh(parent,G.ring,mat,0,y,0,r,r,r);m.rotation.x=-Math.PI/2;return m;}
function angular(parent,mat,x,y,z,sx,sy,sz,a=0){const m=mesh(parent,G.box,mat,x,y,z,sx,sy,sz);m.rotation.z=a;return m;}
function resonator(){const root=new THREE.Group(),face=new THREE.Group(),spindle=new THREE.Group();root.add(face,spindle);
 // Distinct compact circular scientific instrument, not a gun or tube/drum.
 // A crystal inside an open tri-lobed antenna, with a ceramic handle.
 const back=mesh(root,G.cylinder,M.case,0,.025,.045,.112,.075,.112);back.rotation.x=Math.PI/2;
 const plate=mesh(root,G.cylinder,M.white,0,.025,-.010,.136,.045,.136);plate.rotation.x=Math.PI/2;
 mesh(face,G.ring,M.silver,0,.025,-.059,.137);
 mesh(face,G.ring,M.cyan,0,.025,-.077,.104);
 mesh(face,G.ring,M.gold,0,.025,-.042,.157);
 const jewel=mesh(spindle,G.crystal,M.crystal,0,.025,-.115,.077,.077,.092);jewel.rotation.z=.35;
 for(let j=0;j<3;j++){
  const a=j*TAU/3+.26,x=Math.cos(a),y=Math.sin(a);
  angular(face,M.dark,x*.137,.025+y*.137,-.047,.07,.092,.063,a-Math.PI/2);
  angular(face,M.silver,x*.163,.025+y*.163,-.063,.055,.041,.067,a-Math.PI/2);
  angular(face,M.purple,x*.168,.025+y*.168,-.105,.035,.021,.013,a-Math.PI/2);
 }
 angular(root,M.case,.035,-.105,.072,.10,.126,.118,.24);angular(root,M.white,.036,-.119,.127,.073,.131,.037,.24);
 angular(root,M.cyan,.039,-.118,.149,.032,.075,.012,.24);
 root.userData.spindle=spindle;root.userData.face=face;return root;
}
function makeContainer(){
 const root=new THREE.Group();root.name='rescue signal supply case';
 mesh(root,G.box,M.dark,0,.23,0,1.50,.46,1.0);mesh(root,G.box,M.case,0,.43,0,1.56,.075,1.06);
 mesh(root,G.box,M.silver,0,.07,0,1.56,.10,1.06);
 for(const x of [-.65,.65]){mesh(root,G.box,M.white,x,.27,0,.115,.39,1.08);mesh(root,G.box,M.cyan,x,.30,-.54,.07,.18,.025);}
 mesh(root,G.box,M.dark,0,.31,-.52,.68,.18,.045);mesh(root,G.box,M.gold,0,.31,-.55,.40,.047,.03);
 const lid=new THREE.Group();lid.position.set(0,.47,.49);lid.rotation.x=1.03;root.add(lid);
 mesh(lid,G.box,M.case,0,.03,-.48,1.50,.105,.99);mesh(lid,G.box,M.white,0,.095,-.48,1.34,.04,.86);
 mesh(lid,G.box,M.dark,0,-.045,-.48,1.27,.05,.79);mesh(lid,G.box,M.cyan,0,-.082,-.48,.08,.019,.59);
 const floating=resonator();floating.position.set(0,1.04,-.05);floating.scale.setScalar(2.5);root.add(floating);
 return {root,floating};
}
function mechGrip(parent){
 angular(parent,M.dark,.08,-.13,.14,.12,.15,.145,.22);
 angular(parent,M.case,.095,-.186,.20,.155,.095,.15,.13);
 angular(parent,M.silver,.10,-.14,.245,.13,.035,.10,.13);
 angular(parent,M.cyan,.103,-.113,.246,.05,.013,.055,.13);
 for(let i=0;i<3;i++){angular(parent,M.silver,.105,-.095-i*.035,.11,.08,.023,.072,.22);angular(parent,M.dark,.108,-.106-i*.037,.075,.047,.013,.04,.22);}
}
function safe(arena,x,z,r=.8){return Number.isFinite(x)&&Number.isFinite(z)&&x-r>=BOUNDS.minX&&x+r<=BOUNDS.maxX&&z-r>=BOUNDS.minZ&&z+r<=BOUNDS.maxZ&&!(arena.blocked?.(x,z,r,0,1.7));}
function directWalk(arena,sx,sz,x,z){const length=Math.hypot(x-sx,z-sz);for(let t=.65;t<length;t+=.42){const u=t/length;if(!safe(arena,mix(sx,x,u),mix(sz,z,u),.48))return false;}return true;}
function directionOf(camera){const f=new THREE.Vector3();camera.getWorldDirection(f);const length=Math.hypot(f.x,f.z);return length>.01?{x:f.x/length,z:f.z/length}:{x:0,z:-1};}
function placeNear(arena,position,forward,{distances=[5.5,7.5,4,9,3,2],radius=1.12}={}){
 const sx=Number(position?.x)||0,sz=Number(position?.z)||0,base=Math.atan2(forward.z,forward.x);
 let fallback=null,fallbackD=Infinity;
 // Prefer a short, genuinely walkable route in the player's forward half.
 const offsets=[0,.42,-.42,.84,-.84,1.26,-1.26,1.72,-1.72,2.28,-2.28,Math.PI];
 for(const d of distances)for(const off of offsets){const x=sx+Math.cos(base+off)*d,z=sz+Math.sin(base+off)*d;if(!safe(arena,x,z,radius))continue;
  if(directWalk(arena,sx,sz,x,z))return {x,z};if(d<fallbackD){fallback={x,z};fallbackD=d;}
 }
 // A player standing atop low cover may not have a ground-level straight line;
 // choose the nearest verified clear patch rather than spawn inside cover.
 if(fallback)return fallback;
 for(let d=0;d<25;d+=.65)for(const off of offsets){const x=sx+Math.cos(base+off)*d,z=sz+Math.sin(base+off)*d;if(safe(arena,x,z,radius))return {x,z};}
 // Verified flat arena has open patches; if a mock/full invalid scene has none,
 // no world object is placed. A virtual pickup fallback below keeps finale usable.
 return null;
}
// A remote, open patch for the rescue beacon. This is placement of a
// VFX landmark, not a projectile or combat target.
function unobscured(arena,eye,point){
 if(typeof arena.blockDistance!=='function')return true;
 const dir=new THREE.Vector3().subVectors(point,eye),length=dir.length();
 if(length<.1)return false;
 return arena.blockDistance(eye,dir.normalize(),length)>=length-.08;
}
function arrowTo(camera,position,target){
 const f=directionOf(camera),dx=target.x-position.x,dz=target.z-position.z;
 const angle=Math.atan2(-f.z*dx+f.x*dz,f.x*dx+f.z*dz);
 return Math.abs(angle)<.35?'↑':Math.abs(angle)>2.35?'↶':angle>0?'→':'←';
}

// Bespoke, procedural decorative materials. A brushed anisotropic-look grain
// with faceted highlights; no downloaded textures, real product likeness,
// brand or firearm components. All surfaces are a solid sealed sci-fi prop.
function brushedTexture(){
 const size=128,data=new Uint8Array(size*size*4);let state=0x45621;
 const r=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
 const rows=Array.from({length:size},()=>r());
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,v=Math.round(150+rows[y]*48+18*Math.sin(x*.13+y*.47)+r()*21);
  data[i]=v;data[i+1]=Math.min(255,v+3);data[i+2]=Math.min(255,v+7);data[i+3]=255;
 }
 const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);tex.colorSpace=THREE.SRGBColorSpace;
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
function markingTexture(){
 const w=256,h=64,data=new Uint8Array(w*h*4);
 const glyphs={'E':['11111','10000','10000','11110','10000','10000','11111'],'C':['01111','10000','10000','10000','10000','10000','01111'],'H':['10001','10001','10001','11111','10001','10001','10001'],'O':['01110','10001','10001','10001','10001','10001','01110'],'0':['01110','10001','10011','10101','11001','10001','01110'],'7':['11111','00001','00010','00100','01000','01000','01000']};
 function fill(x,y,ww,hh,r,g,b){for(let j=y;j<y+hh;j++)for(let i=x;i<x+ww;i++){if(i<0||j<0||i>=w||j>=h)continue;const k=((h-1-j)*w+i)*4;data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;}}
 fill(0,0,w,h,14,23,29);fill(6,7,244,1,96,132,140);fill(6,56,244,1,96,132,140);
 fill(12,14,7,36,240,172,78);fill(231,17,12,30,45,91,97);
 let x=30;for(const c of 'ECHO 07'){const g=glyphs[c];if(g)g.forEach((row,j)=>[...row].forEach((v,k)=>{if(v==='1')fill(x+k*4,18+j*4,4,4,200,222,224);}));x+=27;}
 const tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;return tex;
}
const brush=brushedTexture(),labelTexture=markingTexture();
const P={
 shell:new THREE.MeshStandardMaterial({color:0x45535d,map:brush,metalness:.57,roughness:.43}),
 gunmetal:new THREE.MeshStandardMaterial({color:0x24323d,map:brush,metalness:.45,roughness:.51}),
 titanium:new THREE.MeshStandardMaterial({color:0x8c9ca2,map:brush,metalness:.66,roughness:.38}),
 graphite:metal(0x1c242c,.20,.71),copper:metal(0x936b42,.64,.44),
 amber:emit(0xff9f40,1.08),aqua:emit(0x43cde1,1.15),
 label:new THREE.MeshBasicMaterial({map:labelTexture,toneMapped:false})
};
function roundSection(parent,geometry,mat,z,r,length,elliptic=1){
 const o=mesh(parent,geometry,mat,0,.014,z,r,length,r*elliptic);o.rotation.x=Math.PI/2;return o;
}
function rail(parent,mat,x,y,z,w,h,d,angle=0){return angular(parent,mat,x,y,z,w,h,d,angle);}
// Long, faceted, shoulder-carried orbital field instrument. The solid front
// lens, layered closed casing, luminous crystal and angular grips are
// sculptural VFX design, not a functional weapon or firing mechanism.
function instrument(){
 const root=new THREE.Group(),face=new THREE.Group(),spindle=new THREE.Group();
 root.add(face,spindle);root.userData.spindle=spindle;
 // Closed elongated capsule, visibly larger than the pistols. Broad, dark
 // octagonal surfaces capture the game's lunar key light.
 roundSection(root,G.oct,P.shell,-.16,.192,.67,.95);
 roundSection(root,G.oct,P.gunmetal,.145,.206,.17,.98);
 roundSection(root,G.oct,P.titanium,.234,.178,.038,.97);
 roundSection(root,G.oct,P.graphite,.256,.139,.028,.95);
 // Solid rear status plaque, no hollow aperture.
 mesh(root,G.ring,P.copper,0,.014,.277,.133);
 roundSection(root,G.cylinder,P.gunmetal,.276,.114,.019);
 mesh(root,G.crystal,P.aqua,0,.014,.302,.058,.058,.036);
 // Sculpted orbital-energy head. The face is a solid faceted crystal; the
 // surrounding ribs and floating rings are ornamental, not mechanical.
 roundSection(root,G.oct,P.gunmetal,-.535,.218,.14,.95);
 roundSection(root,G.oct,P.titanium,-.620,.205,.046,.99);
 roundSection(root,G.oct,P.shell,-.663,.182,.046);
 roundSection(face,G.cylinder,P.aqua,-.694,.134,.025);
 mesh(spindle,G.crystal,M.crystal,0,.014,-.731,.115,.115,.071);
 mesh(face,G.ring,P.copper,0,.014,-.720,.162);
 mesh(face,G.ring,P.aqua,0,.014,-.736,.144);
 mesh(face,G.ring,P.titanium,0,.014,-.590,.198);
 // Four sculptural bearing-like bands around the sealed body; narrow belts
 // are decorative and give strong silhouettes when viewed from the side.
 for(const z of [.061,-.244,-.470]){
  roundSection(root,G.oct,P.graphite,z,.209,.048,.96);
  roundSection(root,G.oct,P.titanium,z-.019,.204,.014,.96);
 }
 // Brushed side armor, asymmetric raised insets and electric-blue accents.
 // Purposeful grouping gives a cohesive industrial orbital-tool silhouette.
 for(const side of [-1,1]){
  const panel=rail(root,P.gunmetal,side*.174,-.005,-.169,.087,.164,.49,side*.045);
  panel.rotation.y=side*.035;
  rail(root,P.shell,side*.211,.028,-.166,.041,.086,.423,side*.060);
  rail(root,P.titanium,side*.232,.032,-.17,.017,.032,.398,side*.05);
  for(const z of [-.305,-.171,-.037])rail(root,P.aqua,side*.242,.034,z,.012,.014,.102);
  rail(root,P.graphite,side*.219,-.049,-.129,.032,.055,.21);
  const label=mesh(root,G.plane,P.label,side*.238,-.043,-.104,.198,.049,1);label.rotation.y=side*Math.PI/2;
  for(const z of [-.43,.035])rail(root,P.copper,side*.214,-.075,z,.022,.028,.052,side*.05);
  rail(root,P.graphite,side*.156,-.155,.10,.118,.074,.15,side*.24);
 }
 // Top splines and small luminous geometric status ticks (not sights).
 rail(root,P.gunmetal,0,.193,-.16,.15,.067,.49);
 rail(root,P.titanium,0,.23,-.183,.092,.019,.42);
 rail(root,P.graphite,0,.245,-.183,.063,.012,.35);
 for(const z of [-.32,-.205,-.09])rail(root,P.aqua,0,.252,z,.042,.008,.076);
 rail(root,P.copper,0,.21,.08,.105,.043,.082);
 // Large shoulder-side sculpted contour and lower solid wrap.
 rail(root,P.gunmetal,0,-.183,.125,.32,.106,.28,.015);
 rail(root,P.titanium,0,-.225,.17,.25,.033,.20,.012);
 rail(root,P.graphite,0,-.176,-.29,.19,.09,.24);
 rail(root,P.aqua,0,-.224,-.29,.09,.009,.15);
 return root;
}
const red=new THREE.MeshBasicMaterial({color:0xff3648,toneMapped:false,transparent:true,opacity:1,depthWrite:false,depthTest:false});
const redDim=new THREE.MeshBasicMaterial({color:0xff6879,toneMapped:false,transparent:true,opacity:.44,depthWrite:false,depthTest:false});
const redDark=new THREE.MeshBasicMaterial({color:0x5b1226,toneMapped:false,transparent:true,opacity:.90,depthWrite:false,depthTest:false});
function makeSkyMarker(){
 const group=new THREE.Group();group.name='red selectable sky symbol';
 // Four SHORT independent arcs, each with a dark outline and slim bright
 // red core. The center is entirely empty; the player's crosshair is visible.
 for(let i=0;i<4;i++){
  const angle=i*TAU/4+Math.PI*.1475;
  const outline=mesh(group,G.arcBack,redDark,0,0,-.025,1);outline.rotation.z=angle;outline.renderOrder=1200;
  const glowArc=mesh(group,G.arcBack,redDim,0,0,-.016,1.02);glowArc.rotation.z=angle;glowArc.renderOrder=1201;
  const segment=mesh(group,G.arc,red,0,0,.025,1);segment.rotation.z=angle;segment.renderOrder=1202;
 }
 return group;
}
const finite=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
function planetPosition(arena){
 try{const p=arena.planetCenter?.(new THREE.Vector3());if(finite(p))return new THREE.Vector3(p.x,p.y,p.z);}catch{}
 return null;
}
export class Finale{
 constructor(camera,scene,arena,{onHint=()=>{},onVictory=()=>{},onPulse=()=>{},onMiss=()=>{},onSkyFrame=()=>null,reducedMotion=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false}={}){
  this.camera=camera;this.scene=scene;this.arena=arena;this.onHint=onHint;this.onVictory=onVictory;this.onPulse=onPulse;this.onMiss=onMiss;this.onSkyFrame=onSkyFrame;this.reducedMotion=reducedMotion;
  this.world=new THREE.Group();this.world.name='decorative sky finale';scene.add(this.world);
  const c=makeContainer();this.case=c.root;this.floating=c.floating;this.world.add(this.case);
  // Same marked pickup mechanic; original V5 field instrument now visible
  // both hovering above the case and in the player's astronaut gloves.
  this.case.remove(this.floating);this.floating=instrument();this.floating.position.set(0,1.03,-.05);this.floating.scale.setScalar(1.56);this.case.add(this.floating);
  this.pickupMarker=new THREE.Group();this.world.add(this.pickupMarker);
  this.pickupRing=flatRing(this.pickupMarker,glow(0x70eaff,.88),1.22,.07);
  this.pickupOuter=flatRing(this.pickupMarker,glow(0xffd57a,.68),1.49,.08);
  mesh(this.pickupMarker,G.beam,glow(0x57d8ff,.065),0,1.32,0,.78,2.58,.78);
  this.pickupChevron=mesh(this.pickupMarker,G.cone,M.gold,0,2.60,0,.22,.38,.22);this.pickupChevron.rotation.z=Math.PI;
  this.heldRoot=new THREE.Group();this.heldRoot.name='held original field instrument';camera.add(this.heldRoot);
  this.device=instrument();this.heldRoot.add(this.device);instrumentGloves(this.heldRoot);
  this.targetMarker=makeSkyMarker();this.world.add(this.targetMarker);
  this.markerRadius=4.2;this.markerVisualRadius=3.12;this.center=new THREE.Vector3();this.targetPos=new THREE.Vector3();this.markNdc=new THREE.Vector3();this.edgeNdc=new THREE.Vector3();this.cameraEye=new THREE.Vector3();
  this.effect=new THREE.Group();this.world.add(this.effect);
  this.orb=mesh(this.effect,G.crystal,vivid(0xffde81,.99),0,0,0,.08);
  this.orbHalo=mesh(this.effect,G.sphere,glow(0x6ad9ff,.34),0,0,0,.14);
  this.trailData=new Float32Array(32*3);this.trailGeometry=new THREE.BufferGeometry();this.trailGeometry.setAttribute('position',new THREE.BufferAttribute(this.trailData,3));this.trailGeometry.setDrawRange(0,0);
  this.trail=new THREE.Line(this.trailGeometry,new THREE.LineBasicMaterial({color:0xffd57b,transparent:true,opacity:.94,depthWrite:false,toneMapped:false}));this.trail.frustumCulled=false;this.effect.add(this.trail);
  // Separate visible luminous beads, stronger than pixel-thin lines on low quality.
  this.beads=Array.from({length:7},()=>mesh(this.effect,G.sphere,vivid(0x71ddff,.65),0,0,0,.06));
  this.start=new THREE.Vector3();this.destination=new THREE.Vector3();this.tmp=new THREE.Vector3();this.frameEye=new THREE.Vector3();this.frameAim=new THREE.Vector3();this.startAim=new THREE.Vector3();
  this.wash={visible:false,material:{opacity:0}};this.lastHint='';this.reset();
 }
 get active(){return ['pickup','ready','pulse'].includes(this.phase)}
 get deviceHeld(){return this.phase==='ready'||(this.phase==='pulse'&&this.pulseElapsed<TRANSFER_TIME)}
 hint(value){if(value!==this.lastHint){this.lastHint=value;this.onHint(value);}}
 reset(){
  if(Number.isFinite(this.savedFov)){this.camera.fov=this.savedFov;this.camera.updateProjectionMatrix();this.savedFov=null;}
  this.phase='idle';this.time=0;this.pulseElapsed=0;this.player=null;this.pickupPos=null;this.virtual=false;this.skyPresented=false;this.markerVisible=false;this.markerCentered=false;this.markerOccluded=false;this.missUntil=0;
  this.world.visible=false;this.case.visible=false;this.pickupMarker.visible=false;this.heldRoot.visible=false;this.targetMarker.visible=false;this.effect.visible=false;
  this.heldRoot.position.set(.63,-.18,-1.32);this.heldRoot.rotation.set(.18,.48,-.11);this.heldRoot.scale.setScalar(1.05);
  this.device.userData.spindle.rotation.z=0;this.trailGeometry.setDrawRange(0,0);this.hint('');
 }
 begin(player){
  if(this.phase!=='idle')return false;
  this.player=player;this.time=0;this.pulseElapsed=0;this.phase='pickup';this.world.visible=true;
  this.pickupPos=placeNear(this.arena,player?.position,directionOf(this.camera));this.virtual=!this.pickupPos;
  this.case.visible=this.pickupMarker.visible=!this.virtual;
  if(this.pickupPos){const {x,z}=this.pickupPos;this.case.position.set(x,0,z);this.case.rotation.y=Math.atan2((player?.position.x??0)-x,(player?.position.z??0)-z)+Math.PI;this.pickupMarker.position.set(x,0,z);}
  this.update(0,player);return true;
 }
 tryPick(player=this.player){
  if(this.phase!=='pickup')return false;
  const pos=player?.position;if(!this.virtual&&(!pos||Math.hypot(pos.x-this.pickupPos.x,pos.z-this.pickupPos.z)>PICKUP_RADIUS))return false;
  this.player=player;this.phase='ready';this.time=0;this.case.visible=false;this.pickupMarker.visible=false;this.heldRoot.visible=true;
  this.refreshSymbol();
  this.hint('РЕЗОНАТОР В РУКАХ · найдите красную метку в центре Земли и наведите на неё игровой прицел.');
  return true;
 }
 /** Red glyph placed on the viewer-facing planet surface, never auto-targeted. */
 refreshSymbol(){
  const planet=planetPosition(this.arena);
  if(!planet){this.targetMarker.visible=this.markerVisible=this.markerCentered=false;return false;}
  this.center.copy(planet);
  this.camera.updateWorldMatrix(true,false);this.camera.getWorldPosition(this.cameraEye);
  const face=this.tmp.subVectors(this.cameraEye,this.center);
  if(face.lengthSq()<1){this.targetMarker.visible=this.markerVisible=this.markerCentered=false;return false;}
  // Use the rendered sphere's visual radius. The viewer-facing marker simply
  // looks attached to Earth from any player position, with no simulation.
  let radius=28.7;
  try{const surface=this.arena.planetVisualTarget?.(new THREE.Vector3());if(finite(surface))radius=Math.max(26,Math.min(33,surface.distanceTo(this.center)+.5));}catch{}
  this.targetPos.copy(this.center).addScaledVector(face.normalize(),radius);
  this.targetMarker.position.copy(this.targetPos);this.targetMarker.lookAt(this.cameraEye);// Visual symbol is smaller; retain the existing selection radius so the
  // open center/brackets do not make manual selection needlessly fiddly.
  const reduced=typeof this.reducedMotion==='function'?!!this.reducedMotion():!!this.reducedMotion;
  const pulse=reduced?1:1+.045*Math.sin(this.time*3.1);
  this.targetMarker.scale.setScalar(this.markerVisualRadius*pulse);
  this.markNdc.copy(this.targetPos).project(this.camera);
  const up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion()));
  this.edgeNdc.copy(this.targetPos).addScaledVector(up,this.markerRadius).project(this.camera);
  const tolerance=Math.max(.020,Math.abs(this.edgeNdc.y-this.markNdc.y));
  // A screen-space circle test equivalent to clicking a visible UI symbol.
  // The red mission UI stays readable even when local set dressing covers
  // Earth, so there is no designated firing position or distance. It still
  // requires the player to center the visible red icon manually.
  const forward=this.camera.getWorldDirection(new THREE.Vector3());
  const inFront=forward.dot(this.tmp.subVectors(this.targetPos,this.cameraEye))>0;
  this.markerVisible=inFront&&this.markNdc.z>=-1&&this.markNdc.z<=1&&Math.abs(this.markNdc.x)<=1.11&&Math.abs(this.markNdc.y)<=1.11;
  this.markerOccluded=!unobscured(this.arena,this.cameraEye,this.targetPos);
  this.markerCentered=this.markerVisible&&Math.hypot(this.markNdc.x*(this.camera.aspect||1),this.markNdc.y)<=tolerance;
  this.targetMarker.visible=this.markerVisible;
  return this.markerCentered;
 }
 tryPulse(){
  if(this.phase!=='ready')return false;
  // Miss/occlusion produces ONLY feedback. No ammo, damage, trajectory,
  // automatic snap, camera freeze or victory is triggered.
  if(!this.refreshSymbol()){
   if(this.time>=this.missUntil){this.onMiss();this.missUntil=this.time+.72;}
   this.hint('МЕТКА НЕ В ПРИЦЕЛЕ · наведите центр экрана на красный символ Земли и повторите ЛКМ.');
   return false;
  }
  this.phase='pulse';this.pulseElapsed=0;this.effect.visible=true;
  this.camera.getWorldPosition(this.frameEye);
  const direction=this.camera.getWorldDirection(new THREE.Vector3());
  this.frameAim.copy(this.frameEye).addScaledVector(direction,120);
  // Only after the UI selection is accepted, reveal the sky from a
  // safe cinematic angle if local scenery hid Earth from the player.
  if(this.markerOccluded){
   const candidate=this.frameEye.clone();
   for(const y of [5.5,8,12,17,24,30]){
    candidate.y=Math.max(this.frameEye.y,y);
    if(unobscured(this.arena,candidate,this.center)){
     this.frameEye.copy(candidate);this.frameAim.copy(this.center);this.frameDisplay();this.refreshSymbol();break;
    }
   }
  }
  this.startAim.copy(this.frameAim);
  this.camera.updateWorldMatrix(true,false);this.heldRoot.updateWorldMatrix(true,true);
  this.device.getWorldPosition(this.start);
  this.destination.copy(this.targetPos);
  this.orb.position.copy(this.start);this.orbHalo.position.copy(this.start);this.orb.visible=this.orbHalo.visible=this.trail.visible=true;
  this.orb.scale.setScalar(.05);this.orbHalo.scale.setScalar(.09);this.trailGeometry.setDrawRange(0,0);
  this.beads.forEach(b=>{b.position.copy(this.start);b.visible=false;});
  this.hint('СИГНАЛ ПЕРЕДАЁТСЯ К ЗЕМЛЕ');this.onPulse();return true;
 }
 frameDisplay(shake=0){
  this.camera.position.copy(this.frameEye);
  if(shake>0){const t=this.pulseElapsed-TRANSFER_TIME;this.camera.position.x+=Math.sin(t*73)*.065*shake;this.camera.position.y+=Math.sin(t*61)*.045*shake;}
  this.camera.lookAt(this.frameAim);
  if(shake>0)this.camera.rotation.z+=Math.sin((this.pulseElapsed-TRANSFER_TIME)*86)*.014*shake;
  this.camera.updateWorldMatrix(true,false);
 }
 // Only a decorative lerp through a known start/end UI animation. There is no
 // projectile simulation, aiming calculation, world collision or damage.
 transferPoint(u,out){u=clamp(u);return out.lerpVectors(this.start,this.destination,u);}
 update(dt,player=this.player){
  if(!this.active)return;
  this.player=player??this.player;dt=Math.max(0,Number(dt)||0);this.time+=dt;
  const reduced=typeof this.reducedMotion==='function'?!!this.reducedMotion():!!this.reducedMotion;
  if(this.phase==='pickup'){
   this.floating.position.y=1.08+(reduced?0:Math.sin(this.time*2.2)*.10);
   this.floating.rotation.y=.35+(reduced?0:this.time*.70);
   this.floating.userData.spindle.rotation.z=reduced?0:this.time*.83;
   this.pickupChevron.position.y=2.60+(reduced?0:Math.sin(this.time*2.7)*.14);
   this.pickupOuter.scale.setScalar(1.49*(reduced?1:1+.055*Math.sin(this.time*2.7)));
   if(this.virtual){this.hint('РЕЗОНАТОР ДОСТУПЕН · нажмите E, чтобы забрать его.');return;}
   if(player?.position){const d=Math.hypot(player.position.x-this.pickupPos.x,player.position.z-this.pickupPos.z);
    this.hint(d<=PICKUP_RADIUS?'КОНТЕЙНЕР НАЙДЕН · E — взять сигнальный резонатор.':
     'КОНТЕЙНЕР '+arrowTo(this.camera,player.position,this.pickupPos)+' · '+Math.ceil(d)+' м · подойдите и нажмите E.');
   }return;
  }
  if(this.phase==='ready'){
   this.heldRoot.position.y=-.18+(reduced?0:Math.sin(this.time*1.7)*.007);
   this.device.userData.spindle.rotation.z=reduced?0:this.time*.94;
   this.refreshSymbol();
   if(this.time<this.missUntil)return;
   if(this.markerCentered)this.hint('КРАСНАЯ МЕТКА В ЦЕНТРЕ · ЛКМ — передать световой сигнал.');
   else if(this.markerVisible)this.hint('НАВЕДИТЕ ЦЕНТР ПРИЦЕЛА НА КРАСНУЮ МЕТКУ ЗЕМЛИ · ЛКМ.');
   else this.hint('НАЙДИТЕ ЗЕМЛЮ В НЕБЕ · красный символ на планете. Можно свободно перемещаться.');
   return;
  }
  this.pulseElapsed=Math.min(PULSE_TIME,this.pulseElapsed+dt);const t=this.pulseElapsed;this.frameDisplay();
  if(t<TRANSFER_TIME){
   const u=t/TRANSFER_TIME;this.transferPoint(u,this.tmp);this.orb.position.copy(this.tmp);this.orbHalo.position.copy(this.tmp);
   // Increase display size with depth to keep the traveling light readable.
   const size=mix(.05,3.8,ease(u));this.orb.scale.setScalar(size);this.orb.rotation.z=u*5;this.orbHalo.scale.setScalar(size*1.5);
   this.device.userData.spindle.rotation.z=reduced?0:this.time*2;
   this.heldRoot.position.y=-.18-.035*ease(t/.18);this.heldRoot.rotation.x=.18-.095*Math.sin(Math.PI*clamp(t/.34));
   const count=32;for(let i=0;i<count;i++){const v=u-.35*(1-i/(count-1));this.transferPoint(v,this.tmp);this.trailData.set([this.tmp.x,this.tmp.y,this.tmp.z],i*3);}
   this.trailGeometry.attributes.position.needsUpdate=true;this.trailGeometry.setDrawRange(0,count);
   this.beads.forEach((b,i)=>{const v=u-(i+1)*.056;b.visible=v>0;this.transferPoint(v,b.position);const r=mix(.03,1.25,ease(clamp(v)))*(1-i*.085);b.scale.setScalar(r);});
  }else if(!this.skyPresented){
   this.skyPresented=true;this.effect.visible=false;this.targetMarker.visible=false;this.heldRoot.visible=false;this.trailGeometry.setDrawRange(0,0);
   const frame=this.onSkyFrame({position:this.destination.clone(),camera:this.camera,elapsed:t});
   const aim=frame?.aim??frame,eye=frame?.eye;
   if(finite(eye))this.frameEye.set(eye.x,eye.y,eye.z);
   this.frameAim.copy(finite(aim)?aim:this.center);
   if(this.frameEye.distanceToSquared(this.frameAim)>.01){
    // Earth's center was manually selected already; a modest presentation
    // zoom at arrival makes the harmless fractured-planet tableau readable.
    if(Number.isFinite(this.camera.fov)){this.savedFov=this.camera.fov;this.camera.fov=52;this.camera.updateProjectionMatrix();}
    this.frameDisplay();
   }
   this.hint('СИГНАЛ ДОСТИГ ЗЕМЛИ · наблюдайте протокол ЭХО');
  }
  // One bounded visual impact tremor; no player state or health mutation.
  if(t>=TRANSFER_TIME&&t<TRANSFER_TIME+.40&&!reduced){
   const u=(t-TRANSFER_TIME)/.40;this.frameDisplay((1-u)*Math.exp(-u*2.7));
  }
  if(t>=PULSE_TIME-1e-8){
   this.phase='victory';this.world.visible=false;this.heldRoot.visible=false;this.effect.visible=false;this.targetMarker.visible=false;this.hint('');this.onVictory();
  }
 }
}
