import * as THREE from 'three';
import {propMetal,setPropFinish} from './prop-finish.js';
import {pistolGlove} from './astronaut-glove.js';
import {makeShotSurfaceProbe,makeImpactStamp} from './shot-surfaces.js';
export const CAPACITY=30,SIDE_CAPACITY=15,FIRE_INTERVAL=.125,RELOAD_TIME=1.5,MAX_IMPACTS=50,PISTOL_INSPECT_TIME=2;
// Procedural fictional sci-fi props. Static ornament is merged once by material;
// the reload pieces remain separate animated meshes (no imported art or textures).
const BOX=new THREE.BoxGeometry(1,1,1),C=new THREE.CylinderGeometry(1,1,1,14),S=new THREE.SphereGeometry(1,14,9);
const FX_STAMP_FORWARD=new THREE.Vector3(0,0,1);
const T=new THREE.TorusGeometry(1,.105,6,24),ARC=new THREE.TorusGeometry(1,.145,5,14,Math.PI*.89);
const bevelShape=new THREE.Shape();
[[-.43,-.29],[-.29,-.43],[.29,-.43],[.43,-.29],[.43,.29],[.29,.43],[-.29,.43],[-.43,.29]]
 .forEach(([x,y],i)=>i?bevelShape.lineTo(x,y):bevelShape.moveTo(x,y));bevelShape.closePath();
const B=new THREE.ExtrudeGeometry(bevelShape,{depth:.86,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:3,steps:1});
B.translate(0,0,-.43);
const materials={
 armor:propMetal(0x50565b,{metalness:.76,roughness:.65,reflection:.98,economyMetalness:.43,bump:.00135}),
 plate:propMetal(0x919a9c,{metalness:.89,roughness:.50,reflection:1.06,economyMetalness:.57,bump:.0011}),
 ceramic:propMetal(0x383e42,{metalness:.28,roughness:.87,reflection:.44,economyMetalness:.13,bump:.0018}), // matte ceramic composite
 dark:propMetal(0x252a2d,{metalness:.25,roughness:.86,reflection:.42,economyMetalness:.10,bump:.0015}),
 trim:propMetal(0x767d80,{metalness:.82,roughness:.52,reflection:.98,economyMetalness:.48,bump:.0011}),
 cyan:new THREE.MeshStandardMaterial({color:0x467077,emissive:0x218fa1,emissiveIntensity:.70,metalness:.12,roughness:.54}),
 amber:new THREE.MeshStandardMaterial({color:0x907b51,emissive:0xaa7033,emissiveIntensity:.40,metalness:.40,roughness:.54}),
 flash:new THREE.MeshBasicMaterial({color:0xfff0ce,transparent:true,opacity:.91,blending:THREE.AdditiveBlending,depthWrite:false}),
 haloFlash:new THREE.MeshBasicMaterial({color:0x9fe0f0,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}),
 warmArc:new THREE.MeshBasicMaterial({color:0xffae54,transparent:true,opacity:.86,blending:THREE.AdditiveBlending,depthWrite:false}),
 warmCore:new THREE.MeshBasicMaterial({color:0xffe6a8,transparent:true,opacity:.90,blending:THREE.AdditiveBlending,depthWrite:false}),
 warmAura:new THREE.MeshBasicMaterial({color:0xff7d27,transparent:true,opacity:.24,blending:THREE.AdditiveBlending,depthWrite:false}),
 capsule:new THREE.MeshStandardMaterial({color:0xc9f9ff,emissive:0x55dcff,emissiveIntensity:3.3,roughness:.23}),
};
// Shared, lazy, fictional prop artwork. Fine satin grain and sparse etched
// scuffs give a tactile surface instead of flat blue plastic; no external
// assets or per-frame texture generation. The original lighting and finish
// system still supplies environment reflections and lower-tier materials.
let pistolMaps=null;
const surfaceRandom=(x,y,n=0)=>{let a=Math.imul(x+23,1597334677)^Math.imul(y+51,3812015801)^Math.imul(n+29,3266489917);a=Math.imul(a^(a>>>13),2246822519);return ((a^(a>>>16))>>>0)/4294967295;};
function makePistolMaps(){
 const n=512,tone=new Uint8Array(n*n*4),rough=new Uint8Array(tone.length);
 const scuffs=Array.from({length:15},(_,j)=>({x:15+Math.floor(surfaceRandom(j,0,1)*330),y:15+Math.floor(surfaceRandom(j,0,2)*470),len:24+surfaceRandom(j,0,3)*132,slope:(surfaceRandom(j,0,4)-.5)*.11,width:.40+surfaceRandom(j,0,5)*.81}));
 const byte=v=>Math.max(0,Math.min(255,Math.round(v)));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,fine=surfaceRandom(x,y,1)-.5,streak=surfaceRandom(x>>3,y,2)-.5,brush=surfaceRandom(0,y,3)-.5;
  const cloud=Math.sin(x*.041+Math.cos(y*.029)*1.8)*.55+Math.cos(y*.066-x*.017)*.45;
  let wear=0;for(const g of scuffs){const t=(x-g.x)/g.len;if(t<=0||t>=1)continue;const d=Math.abs(y-g.y-(x-g.x)*g.slope);if(d<g.width){wear=Math.max(wear,Math.sin(Math.PI*t)*(1-d/g.width));}}
  const shade=byte(239+fine*12+streak*6+brush*8+cloud*7+wear*15),rug=byte(220+fine*14+streak*8+brush*7+cloud*17-wear*36);
  tone[i]=shade;tone[i+1]=shade;tone[i+2]=shade;tone[i+3]=255;
  rough[i]=rug;rough[i+1]=rug;rough[i+2]=rug;rough[i+3]=255;
 }
 const tex=(bytes,srgb)=>{const t=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;};
 return {tone:tex(tone,true),rough:tex(rough,false)};
}
function setPistolFinish(tier){
 setPropFinish(materials,tier);
 if(tier!=='high'&&tier!=='auto')return;
 if(!pistolMaps)pistolMaps=makePistolMaps();
 for(const mat of [materials.armor,materials.plate,materials.ceramic,materials.dark,materials.trim]){
  mat.map=pistolMaps.tone;mat.roughnessMap=pistolMaps.rough;mat.bumpMap=pistolMaps.rough;
 }
}
function m(parent,geo,mat,x,y,z,sx,sy,sz){const a=new THREE.Mesh(geo,mat);a.position.set(x,y,z);a.scale.set(sx,sy,sz);parent.add(a);return a}
function tube(parent,mat,x,y,z,r,len){const p=m(parent,C,mat,x,y,z,r,len,r);p.rotation.x=Math.PI/2;return p;}
function bake(parent){
 const by=new Map();for(const mesh of parent.children){if(!mesh.isMesh)continue;const list=by.get(mesh.material)||[];list.push(mesh);by.set(mesh.material,list)}
 for(const [mat,list] of by){
  if(list.length<2)continue;
  const pp=[],nn=[],tt=[];let total=0;
  for(const mesh of list){mesh.updateMatrix();const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
   g.applyMatrix4(mesh.matrix);const p=g.attributes.position.array,n=g.attributes.normal.array,uv=g.attributes.uv?.array||new Float32Array(p.length/3*2);pp.push(p);nn.push(n);tt.push(uv);total+=p.length;g.dispose();}
  const pos=new Float32Array(total),normal=new Float32Array(total),uv=new Float32Array(total/3*2);let at=0;
  for(let i=0;i<pp.length;i++){pos.set(pp[i],at);normal.set(nn[i],at);uv.set(tt[i],at/3*2);at+=pp[i].length}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.computeBoundingSphere();
  for(const mesh of list)parent.remove(mesh);parent.add(new THREE.Mesh(geometry,mat));
 }
}
// Purely decorative, bounded game visuals. No simulation of a real projectile:
 // every streak is anchored to the single, already-resolved camera ray.
 const FX_TRACE_TIME=.105,FX_IMPACT_TIME=.21,FX_SPARK_CAP=14,FX_SHARD_CAP=6,FX_UP=new THREE.Vector3(0,1,0);
 const fxGlow=(color,opacity)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
const lerp=(a,b,t)=>a+(b-a)*t;
function capsuleModel(parent){
 // Invented luminous crystal capsule, enclosed by two ceramic collars.
 tube(parent,materials.capsule,0,0,0,.033,.125);
 m(parent,S,materials.capsule,0,0,-.063,.033,.033,.036);m(parent,S,materials.capsule,0,0,.063,.033,.033,.036);
 for(const sign of [-1,1]){
  tube(parent,materials.trim,0,0,sign*.057,.039,.025);
  m(parent,T,materials.amber,0,0,sign*.069,.039,.039,.039);
  tube(parent,materials.ceramic,0,0,sign*.079,.026,.014);
 }
 // Outer ribs run along the glassy energy core; they make its travel easy to read.
 for(let j=0;j<3;j++){const a=j*Math.PI*2/3;const rib=m(parent,B,materials.plate,Math.cos(a)*.036,Math.sin(a)*.036,0,.011,.011,.095);rib.rotation.z=a}
 bake(parent);
}
// Rear displays belong to the two animated fictional prop meshes, not the HUD.
// Only sixteen immutable numeric states exist; share lazily created textures,
// but keep separate materials, so a change on the left cannot alter the right.
// Draw the original geometric lettering locally; no DOM/font/load dependency.
const AMMO_PANEL_GEO=new THREE.PlaneGeometry(.119,.078);
const AMMO_PANEL_MAPS=[];
const AMMO_DIGITS=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const AMMO_SEGMENTS={a:[8,5,32,5],b:[37,10,37,29],c:[37,37,37,56],d:[8,61,32,61],e:[3,37,3,56],f:[3,10,3,29],g:[8,33,32,33]};
function segmentCoverage(x,y,[x1,y1,x2,y2]){
 const dx=x2-x1,dy=y2-y1,t=clamp(((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy));
 return clamp(4.65-Math.hypot(x-x1-dx*t,y-y1-dy*t));
}
function ammoPanelMap(value){
 if(AMMO_PANEL_MAPS[value])return AMMO_PANEL_MAPS[value];
 const w=160,h=104,data=new Uint8Array(w*h*4),digits=String(value).padStart(2,'0');
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,edge=Math.min(x,w-1-x,y,h-1-y),corner=Math.min(x,w-1-x)+Math.min(y,h-1-y);
  let r=7,g=25+Math.round(y/h*8),b=33+Math.round(y/h*11);
  // A deep teal glass face, subtle scan texture and thin chamfered bezel.
  if((y&3)===0){g-=2;b-=2;}
  if(edge<2||corner<7){r=12;g=37;b=45;}
  else if((edge<4&&corner>7)||(corner>=7&&corner<9)){r=40;g=123;b=135;}
  if(y>=9&&y<83&&x>=21&&x<139){
   const q=x<80?0:1,xx=x-(q===0?34:87),yy=y-12,on=AMMO_DIGITS[Number(digits[q])];let lit=0,ghost=0;
   for(const [key,shape] of Object.entries(AMMO_SEGMENTS)){const cov=segmentCoverage(xx,yy,shape);if(on.includes(key))lit=Math.max(lit,cov);else ghost=Math.max(ghost,cov);}
   if(ghost>0){r+=2*ghost;g+=14*ghost;b+=17*ghost;}
   if(lit>0){r=(1-lit)*r+lit*185;g=(1-lit)*g+lit*248;b=(1-lit)*b+lit*255;}
  }
  // Restrained segmented reserve line under the numeral; never a fake charge.
  if(y>=87&&y<=92&&x>=20&&x<140&&(x-20)%8<6){
   const active=Math.floor((x-20)/8)<value;
   r=active?66:15;g=active?181:43;b=active?191:52;
  }
  data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255;
 }
 const tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);
 tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=true;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 tex.name='Echo numeric chamber '+value;tex.userData.ammo=value;AMMO_PANEL_MAPS[value]=tex;return tex;
}
function makeAmmoPanel(parent,side){
 const display=m(parent,AMMO_PANEL_GEO,new THREE.MeshBasicMaterial({map:ammoPanelMap(SIDE_CAPACITY),toneMapped:false}),0,.214,.139,1,1,1);
 display.name=side<0?'Echo L chamber display':'Echo R chamber display';display.userData.ammo=SIDE_CAPACITY;return display;
}
function setAmmoPanel(display,value){
 if(display.userData.ammo===value)return;
 // The authoritative per-side value changed. No texture regeneration, DOM
 // work or material updates occur each frame.
 display.material.map=ammoPanelMap(value);display.userData.ammo=value;
}
function createEmitter(side){
 const group=new THREE.Group(),body=new THREE.Group(),grip=new THREE.Group(),fixed=new THREE.Group();
 group.name=side<0?'Echo L':'Echo R';group.add(body,grip);body.add(fixed);
 // Central graphite chassis with a sloped, bright ceramic top crown and a stepped heel.
 m(fixed,B,materials.dark,0,.005,.012,.162,.13,.223);
 m(fixed,B,materials.armor,0,.04,-.055,.186,.127,.258);
 m(fixed,B,materials.plate,0,.093,.017,.155,.044,.18);
 m(fixed,B,materials.ceramic,0,.119,.022,.126,.024,.153);
 m(fixed,B,materials.armor,0,.08,-.09,.17,.073,.105).rotation.x=.20;
 m(fixed,B,materials.dark,0,.136,.013,.046,.006,.12);
 m(fixed,B,materials.cyan,0,.14,.012,.028,.007,.08);
 m(fixed,B,materials.amber,0,.142,.077,.034,.008,.024);
 // Rear housing remains physically attached; the readable inlaid cyan
 // numeric face replaces the former decorative parallel marks.
 m(fixed,B,materials.trim,0,.012,.123,.130,.090,.012);
 m(fixed,B,materials.dark,0,.012,.130,.116,.077,.006);
 // The actual HUD covers the previous lower face at laptop-height viewports.
 // Place the same numeric rear screen in an integrated raised tail holder
 // just over the dark crown; the center of the playfield remains clear.
 m(fixed,B,materials.trim,0,.135,.096,.116,.047,.080);
 m(fixed,B,materials.armor,0,.170,.106,.094,.061,.041);
 m(fixed,B,materials.trim,0,.214,.122,.136,.092,.032);
 m(fixed,B,materials.dark,0,.214,.132,.122,.080,.012);
 const ammoPanel=makeAmmoPanel(fixed,side);

 for(const sign of [-1,1]){
  m(fixed,B,materials.trim,sign*.078,-.007,.035,.041,.086,.173);
  m(fixed,B,materials.ceramic,sign*.093,.045,-.012,.025,.067,.20).rotation.z=sign*.12;
  m(fixed,B,materials.dark,sign*.108,.035,-.028,.008,.036,.145);
  m(fixed,B,materials.cyan,sign*.115,.045,-.035,.007,.015,.111);
  for(let j=0;j<3;j++)m(fixed,B,materials.plate,sign*.112,.009,.021-j*.037,.009,.013,.011).rotation.x=.30;
  m(fixed,B,materials.amber,sign*.107,.083,.045,.009,.025,.028);
 }
 // Open-energy cradle, two rails and illuminated socket under the moving petals.
 m(fixed,B,materials.dark,0,-.016,-.24,.146,.069,.267);
 m(fixed,B,materials.trim,0,.023,-.24,.132,.032,.221);
 m(fixed,B,materials.cyan,0,.045,-.24,.029,.009,.188);
 for(const sign of [-1,1]){
  m(fixed,B,materials.plate,sign*.06,.047,-.237,.025,.028,.23);
  m(fixed,B,materials.cyan,sign*.063,.069,-.237,.012,.012,.175);
 }
 // Distinct skeletal nose around the fictional field aperture, held by short forks.
 for(const sign of [-1,1]){
  m(fixed,B,materials.armor,sign*.073,.04,-.405,.058,.081,.11);
  m(fixed,B,materials.plate,sign*.09,.059,-.411,.025,.056,.075).rotation.z=sign*.16;
  m(fixed,B,materials.amber,sign*.102,.083,-.42,.012,.013,.058);
 }
 m(fixed,T,materials.trim,0,.073,-.454,.086,.086,.086);
 m(fixed,T,materials.ceramic,0,.073,-.468,.080,.080,.080);
 m(fixed,T,materials.cyan,0,.073,-.483,.062,.062,.062);
 bake(fixed);

 const core=new THREE.Group();core.name='seated crystal';core.position.set(0,.075,-.237);body.add(core);capsuleModel(core);
 const rings=[],wings=[];
 for(const sign of [-1,1]){
  // Each half has its own articulated arm: silver arc, segmented armor and live trace.
  const pivot=new THREE.Group(),shell=new THREE.Group();pivot.name=sign<0?'chamber left petal':'chamber right petal';
  body.add(pivot);pivot.add(shell);
  m(shell,B,materials.armor,sign*.027,.005,-.003,.061,.126,.217);
  m(shell,B,materials.plate,sign*.057,.034,-.012,.032,.059,.18).rotation.z=sign*.15;
  m(shell,B,materials.ceramic,sign*.026,.065,-.010,.061,.032,.17).rotation.z=sign*.16;
  m(shell,B,materials.dark,sign*.031,.083,-.011,.029,.008,.143);
  m(shell,B,materials.cyan,sign*.030,.090,-.013,.018,.008,.119);
  for(let j=0;j<3;j++){
   const zz=.076-j*.078;
   const arc=m(shell,ARC,materials.trim,-sign*.060,0,zz,.089,.089,.089);
   arc.rotation.z=sign>0?-Math.PI*.445:Math.PI*.555;
   const glow=m(shell,ARC,materials.cyan,-sign*.060,0,zz-.010,.072,.072,.072);
   glow.rotation.z=arc.rotation.z;
  }
  m(shell,B,materials.amber,sign*.052,.063,.075,.016,.018,.032);
  bake(shell);
  // Brief, abstract luminous overlay on the existing fictional coil half.
  const warmGlow=m(shell,ARC,materials.warmArc,-sign*.06,0,-.013,.091,.091,.091);warmGlow.rotation.z=sign>0?-Math.PI*.445:Math.PI*.555;warmGlow.visible=false;
  wings.push({pivot,sign,warmGlow});
 }
 // A visible stationary field ring at the crystal entry, animated only while seating.
 const seatHalo=m(body,T,materials.amber,0,.075,-.153,.063,.063,.063);seatHalo.visible=false;
 const ring=m(body,T,materials.cyan,0,.073,-.49,.045,.045,.045);rings.push(ring);
 const muzzle=new THREE.Group();muzzle.position.set(0,.073,-.503);body.add(muzzle);
 const burst=m(muzzle,T,materials.haloFlash.clone(),0,0,0,.12,.12,.12);burst.visible=false;
 const flare=m(muzzle,S,materials.flash.clone(),0,0,-.023,.072,.072,.155);flare.visible=false;
 // A tiny layered luminous pulse, kept on the lateral emitter rather than a
 // centered screen overlay. The crossed glints are abstract light geometry.
 const flashAura=m(muzzle,S,fxGlow(0x56dfff,.22),0,0,-.035,.09,.09,.14);flashAura.visible=false;
 const flashGeom=new THREE.BufferGeometry(),star=[];
 for(let j=0;j<6;j++){const a=j*Math.PI/3+.15;star.push(Math.cos(a)*.045,Math.sin(a)*.045,-.035,Math.cos(a)*.135,Math.sin(a)*.135,-.050);}
 flashGeom.setAttribute('position',new THREE.Float32BufferAttribute(star,3));
 const flashStar=new THREE.LineSegments(flashGeom,new THREE.LineBasicMaterial({color:0xc9f9ff,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));muzzle.add(flashStar);flashStar.visible=false;

 // Original astronaut glove, articulated cloth silhouette; the existing
 // complete grip transform and all its animations remain untouched.
 pistolGlove(grip,side);

 // Reload crystal is a separate physical mesh; the seated crystal appears only after
 // it reaches exactly the same position, rather than merely scaling the whole prop.
 const insert=new THREE.Group();insert.name='incoming crystal';body.add(insert);capsuleModel(insert);insert.visible=false;
 return {group,body,grip,core,rings,wings,muzzle,burst,flare,flashAura,flashStar,insert,seatHalo,ammoPanel,side,recoil:0,flash:0};
}
export class Weapon{
 constructor(camera,scene,arena,{onShot=()=>{},onHit=()=>{},onFloorImpact=()=>{},onEmpty=()=>{},reducedMotion=()=>false}={}){
  this.camera=camera;this.scene=scene;this.arena=arena;this.onShot=onShot;this.onHit=onHit;this.onFloorImpact=onFloorImpact;this.surfaceMaterial={kind:null};this.onEmpty=onEmpty;this.reducedMotion=reducedMotion;this.equipProgress=1;this.shieldPresentation=0;this.lastSprint=false;this.lastMove=0;
  this.root=new THREE.Group();camera.add(this.root);this.emitters=[createEmitter(-1),createEmitter(1)];this.emitters.forEach(e=>this.root.add(e.group));
  // Ability ornament only: an amber light knot between the paired resonators.
  // The actual travelling effect is owned elsewhere. This group cannot hit,
  // change resources, advance cooldowns, or affect the normal shot path.
  this.ultimateFx=0;this.ultimateSpan=.48;this.ultimateCenter=new THREE.Vector3();this.ultimateOther=new THREE.Vector3();
  this.ultimateCore=new THREE.Group();this.ultimateCore.name='echo visual convergence';this.ultimateCore.visible=false;this.root.add(this.ultimateCore);
  const hot=m(this.ultimateCore,S,materials.warmCore,0,0,0,.063,.063,.063),aura=m(this.ultimateCore,S,materials.warmAura,0,0,0,.113,.113,.113);
  const arc1=m(this.ultimateCore,T,materials.warmArc,0,0,0,.10,.10,.10),arc2=m(this.ultimateCore,T,materials.warmArc,0,0,0,.086,.086,.086);arc2.rotation.y=Math.PI/2;
  this.ultimateDecor={hot,aura,arc1,arc2};
  this.dir=new THREE.Vector3();this.origin=new THREE.Vector3();this.end=new THREE.Vector3();this.surfaceNormal=new THREE.Vector3();this.surfaceProbe=makeShotSurfaceProbe(arena);
  // Render-only pooled energy streaks and starburst glints. Their end point
  // is the already-resolved game hit; neither effect does collision or damage.
  this.fxQuality='auto';this.trails=[];for(let i=0;i<8;i++){
   const obj=new THREE.Group(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array([.13,.53,.85,.85,1,1]),3));
   const line=new THREE.Line(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));line.frustumCulled=false;obj.add(line);
   // Short volumetric light streak with a pale energy kernel and cool sheath.
   const core=m(obj,C,fxGlow(0xc9faff,.92),0,0,0,.023,.20,.023),sheath=m(obj,C,fxGlow(0x229eff,.25),0,0,0,.065,.20,.065),head=m(obj,S,fxGlow(0xe4fdff,.92),0,0,0,.037,.075,.037);
   core.frustumCulled=sheath.frustumCulled=head.frustumCulled=false;obj.visible=false;scene.add(obj);
   this.trails.push({obj,line,g,core,sheath,head,life:0,from:new THREE.Vector3(),to:new THREE.Vector3()});
  }
  this.tokens=[];const paint=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide}),impactShape=makeImpactStamp();
  for(let i=0;i<MAX_IMPACTS;i++){const obj=new THREE.Mesh(impactShape,paint);obj.visible=false;scene.add(obj);this.tokens.push({obj,life:0});}
  this.sparkles=[];for(let i=0;i<8;i++){const obj=new THREE.Group(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6*FX_SPARK_CAP),3));
   const colors=[];for(let j=0;j<FX_SPARK_CAP;j++)colors.push(...(j%3===0?[.68,.96,1,.13,.43,.62]:[1,.86,.49,.35,.15,.035]));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
   const lines=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.88,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));lines.frustumCulled=false;obj.add(lines);
   const glint=m(obj,S,fxGlow(0xffdf96,.8),0,0,0,.10,.10,.10),halo=m(obj,S,fxGlow(0x63d7ff,.27),0,0,0,.16,.16,.16);
   obj.visible=false;scene.add(obj);this.sparkles.push({obj,g,lines,glint,halo,life:0,scale:1,rebound:new THREE.Vector3(),floor:false,center:new THREE.Vector3(),axis:new THREE.Vector3(),basisX:new THREE.Vector3(),basisY:new THREE.Vector3()});
  }
  // One bounded instanced call for decorative metallic glimmers, High only.
  // They drift along analytic artwork curves and never interact with the level.
  this.impactShards=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0xbac8d0,metalness:.78,roughness:.36,emissive:0x56748c,emissiveIntensity:.8}),this.sparkles.length*FX_SHARD_CAP);
  this.impactShards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.impactShards.frustumCulled=false;this.impactShards.count=0;scene.add(this.impactShards);this.shardDummy=new THREE.Object3D();
  this.fxScratchA=new THREE.Vector3();this.fxScratchB=new THREE.Vector3();this.fxScratchC=new THREE.Vector3();this.fxEye=new THREE.Vector3();
  this.reset();
 }
 setQuality(tier){setPistolFinish(tier);this.fxQuality=['low','medium','high','auto'].includes(tier)?tier:'auto';if(this.fxQuality!=='high'||this.reducedMotion())this.impactShards.count=0;for(const s of this.sparkles)s.g.setDrawRange(0,this.sparkCount()*2);}
 sparkCount(){return this.reducedMotion()?4:this.fxQuality==='high'?FX_SPARK_CAP:this.fxQuality==='low'?5:8;}
 get ammo(){return this.mag[0]+this.mag[1]} get left(){return this.mag[0]} get right(){return this.mag[1]}
 syncAmmoPanels(){for(let i=0;i<2;i++)setAmmoPanel(this.emitters[i].ammoPanel,this.mag[i]);}
 reset(){this.inspectRemaining=0;this.equipProgress=1;this.shieldPresentation=0;this.root.visible=true;this.ultimateFx=0;this.ultimateCore.visible=false;this.mag=[SIDE_CAPACITY,SIDE_CAPACITY];this.syncAmmoPanels();this.next=0;this.cool=0;this.reload=0;this.held=false;this.queued=false;this.time=0;this.impactCursor=0;this.trailCursor=0;for(const e of this.emitters){e.recoil=e.flash=0;e.insert.visible=false;e.burst.visible=e.flare.visible=e.flashAura.visible=e.flashStar.visible=false;}for(const q of [...this.tokens,...this.trails,...this.sparkles]){q.life=0;q.obj.visible=false;}this.impactShards.count=0;this.pose(false,0);}
 // The two complete gauntlet/energy assemblies travel as one visual unit each.
 // A controller-owned normalized equip progress makes their mirrored draw
 // and holster reversible, pause-safe, and independent of all combat values.
 setEquipProgress(progress){this.equipProgress=clamp(Number.isFinite(progress)?progress:0);if(this.equipProgress<.999)this.cancelInspection();this.root.visible=this.equipProgress>1e-6;this.pose(this.lastSprint,this.lastMove);}
 visible(v){if(v)this.setEquipProgress(1);else{this.cancelInspection();this.equipProgress=0;this.root.visible=false;}}
 clearInput(){this.held=false;this.queued=false}
 get inspecting(){return this.inspectRemaining>1e-6;}
 tryInspect(player){if(this.inspecting||!this.root.visible||this.equipProgress<.999||this.shieldPresentation>1e-5||this.reload>0||this.cool>1e-6||this.ultimateFx>0||player?.grabbed||player?.shieldRemaining>0||player?.health<=0)return false;this.clearInput();this.inspectRemaining=PISTOL_INSPECT_TIME;this.pose(this.lastSprint,this.lastMove);return true;}
 cancelInspection(){if(!this.inspecting)return false;this.inspectRemaining=0;this.clearInput();this.pose(this.lastSprint,this.lastMove);return true;}
 // Model-only inspection: the two original complete held groups take turns
 // rotating. No detached hands, new weapon geometry, action or ammo change.
 inspectPose(e){const t=1-this.inspectRemaining/PISTOL_INSPECT_TIME,side=e.side,g=e.group,reduced=this.reducedMotion(),begin=side<0?.035:.45;
  const u=clamp((t-begin)/.515),v=clamp((t-(side<0?.45:.035))/.515),lift=Math.sin(Math.PI*u)**1.25,rest=Math.sin(Math.PI*v)**1.25,turn=Math.sin(2*Math.PI*u)*lift,k=reduced?.42:1;
  g.position.x-=side*(.139*lift-.030*rest)*k;g.position.y+=(.095*lift-.095*rest)*k;g.position.z-=.105*lift*k;
  g.rotation.x+=(.21*lift-.055*rest)*k;g.rotation.y+=side*(.96*turn+.25*lift)*k;g.rotation.z+=side*(.36*turn+.11*lift)*k;
 }
 bind(canvas,isPlaying){
  canvas.addEventListener('mousedown',e=>{if(e.button===0&&isPlaying()&&document.pointerLockElement===canvas){e.preventDefault();if(!this.reload&&!this.inspecting){this.held=true;this.queued=true;}}});
  document.addEventListener('mouseup',e=>{if(e.button===0)this.held=false;});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
 }
 reloading(){return this.reload>0}
 startReload(){if(this.inspecting||this.reload>0||this.ammo===CAPACITY)return false;this.ultimateFx=0;this.ultimateCore.visible=false;this.reload=RELOAD_TIME;this.queued=false;this.held=false;return true;}
 // Visual contract for the main controller. Snapshot the midpoint only to
 // place the ability ornament; never use this helper for its hit logic.
 triggerUltimate(){if(this.inspecting||this.reload>0)return false;this.ultimateFx=this.ultimateSpan;return true;}
 ultimateOrigin(target=new THREE.Vector3()){this.emitters[0].muzzle.getWorldPosition(target);this.emitters[1].muzzle.getWorldPosition(this.ultimateOther);return target.add(this.ultimateOther).multiplyScalar(.5);}
 shoot(targets,player){
  if(this.inspecting||this.reload>0||this.cool>1e-6||player?.grabbed)return false;
  if(this.ammo===0){this.cool=FIRE_INTERVAL;this.onEmpty();return false;}
  let i=this.next;if(!this.mag[i])i=1-i;if(!this.mag[i])return false;
  this.mag[i]--;setAmmoPanel(this.emitters[i].ammoPanel,this.mag[i]);this.next=1-i;this.cool=FIRE_INTERVAL;
  this.camera.getWorldPosition(this.origin);this.camera.getWorldDirection(this.dir).normalize();let distance=this.surfaceProbe(this.origin,this.dir,100,this.surfaceNormal,this.surfaceMaterial);
  const target=targets?.raycast(this.origin,this.dir,distance),hitTarget=Boolean(target&&target.distance<distance);
  if(hitTarget){distance=target.distance;this.surfaceMaterial.kind=null;this.surfaceNormal.copy(this.dir).negate();targets.hit(target.target);this.onHit();}
  this.end.copy(this.origin).addScaledVector(this.dir,distance);
  const e=this.emitters[i];e.recoil=1;e.flash=.105;this.muzzlePose(e);this.onShot(i);
  const fxIndex=this.trailCursor++%this.trails.length,trail=this.trails[fxIndex];e.muzzle.getWorldPosition(trail.from);trail.to.copy(this.end);
  trail.life=FX_TRACE_TIME;trail.obj.visible=true;this.tracePose(trail,0);
  const spark=this.sparkles[fxIndex];
  // Paint an impact only where the existing game ray actually resolves a
  // robot/target or level surface, never at the arbitrary open-air limit.
  if(hitTarget||distance<100-1e-4){
   const impact=this.tokens[this.impactCursor++%MAX_IMPACTS];impact.obj.position.copy(this.end).addScaledVector(this.surfaceNormal,.003);impact.obj.quaternion.setFromUnitVectors(FX_STAMP_FORWARD,this.surfaceNormal);impact.obj.rotateZ(this.impactCursor*2.399963);impact.obj.scale.setScalar(hitTarget?.64:1);impact.life=hitTarget?.2:6;impact.obj.visible=true;
   spark.center.copy(this.end).addScaledVector(this.surfaceNormal,.018);spark.axis.copy(this.surfaceNormal);spark.scale=Math.max(.04,Math.min(1,distance/2.5))*(this.reducedMotion()?.68:1);
   spark.basisX.crossVectors(spark.axis,Math.abs(spark.axis.y)>.92?this.fxScratchC.set(1,0,0):this.fxScratchC.set(0,1,0)).normalize();
   spark.basisY.crossVectors(spark.axis,spark.basisX).normalize();
   spark.floor=!hitTarget&&this.surfaceNormal.y>.55&&this.dir.y<-.00001&&!!this.surfaceMaterial.kind;
   if(spark.floor){
    this.onFloorImpact(this.surfaceMaterial.kind,distance);
    // Decorative non-interactive skip in the existing spark batch, never a second shot.
    spark.rebound.copy(this.dir).reflect(this.surfaceNormal).addScaledVector(this.surfaceNormal,.22);
    if(Math.abs(spark.rebound.dot(spark.basisX))+Math.abs(spark.rebound.dot(spark.basisY))<.32)spark.rebound.addScaledVector(spark.basisX,.59);
    spark.rebound.normalize();
   }
   spark.life=FX_IMPACT_TIME;spark.obj.visible=true;this.sparkPose(spark,0);
  }else{spark.life=0;spark.obj.visible=false;}
  this.shardPose();
  return true;
 }
 tracePose(trail,progress){
  // A timed graphic only, ending exactly at the original single hit. The
  // tail has a fixed visual length cap even on a long empty-space ray.
  const p=clamp(progress),length=trail.from.distanceTo(trail.to);
  if(length<.012){trail.obj.visible=false;return;}
  const front=length*(.065+.935*p),tail=Math.min(front,Math.max(.09,Math.min(.92,length*.105)));
  const b=this.fxScratchB.copy(trail.from).lerp(trail.to,front/length),a=this.fxScratchA.copy(trail.from).lerp(trail.to,(front-tail)/length);
  trail.g.attributes.position.setXYZ(0,a.x,a.y,a.z);trail.g.attributes.position.setXYZ(1,b.x,b.y,b.z);trail.g.attributes.position.needsUpdate=true;
  const direction=this.fxScratchC.subVectors(b,a).normalize(),fade=Math.pow(1-p,.72);
  this.camera.getWorldPosition(this.fxEye);const cameraGap=this.fxEye.distanceTo(b),nearScale=Math.max(.08,Math.min(1,cameraGap/.85)),width=nearScale*(this.reducedMotion()?.68:1);
  // A near surface can be immediately in front of the reticle. Never
  // magnify the decorative sheath/head into a full-screen flash.
  trail.head.visible=cameraGap>.19;trail.sheath.visible=cameraGap>.15;
  for(const [part,radius,opacity] of [[trail.core,.012,.92],[trail.sheath,.030,.17]]){
   part.position.copy(a).lerp(b,.5);part.quaternion.setFromUnitVectors(FX_UP,direction);part.scale.set(radius*width,tail,radius*width);part.material.opacity=opacity*fade;
  }
  trail.head.position.copy(b);trail.head.quaternion.setFromUnitVectors(FX_UP,direction);trail.head.scale.set(.019*width,.042*width,.019*width);trail.head.material.opacity=.87*fade;
  trail.line.material.opacity=.72*fade;
 }
 muzzlePose(e){
  const q=clamp(e.flash/.105),show=q>0,p=1-q,width=this.reducedMotion()?.70:1;
  e.flare.visible=e.burst.visible=e.flashAura.visible=show;e.flashStar.visible=show&&q>.22&&!this.reducedMotion();
  e.burst.scale.setScalar((.047+p*.081)*width);e.burst.material.opacity=.55*q;
  e.flare.scale.set((.049+q*.018)*width,(.049+q*.018)*width,(.095+q*.062)*width);e.flare.material.opacity=.93*Math.sqrt(q);
  e.flashAura.scale.set((.085+p*.021)*width,(.085+p*.021)*width,(.12+q*.028)*width);e.flashAura.material.opacity=.23*q;
  e.flashStar.scale.setScalar(.78+p*.24);e.flashStar.material.opacity=.82*q;
 }
 sparkPose(spark,progress){
  const p=clamp(progress),pos=spark.g.attributes.position,r=(.045+.37*Math.sin(Math.PI*p*.67))*spark.scale,scale=1-p*.72;
  const count=this.sparkCount();spark.g.setDrawRange(0,count*2);
  for(let j=0;j<count;j++){
   const angle=j*2.399963,dr=r*(.55+(j%4)*.15);
   const v=this.fxScratchC.copy(spark.basisX).multiplyScalar(Math.cos(angle)*dr).addScaledVector(spark.basisY,Math.sin(angle)*dr);
   const a=this.fxScratchA.copy(spark.center).addScaledVector(v,.33).addScaledVector(spark.axis,(.01+p*.065)*spark.scale);
   const b=this.fxScratchB.copy(spark.center).addScaledVector(v,1+scale*.72).addScaledVector(spark.axis,(.04+p*.13)*spark.scale);
   if(spark.floor&&j===0){const rise=spark.scale*(.022+.66*p),tail=spark.scale*(.012+.40*p);
    a.copy(spark.center).addScaledVector(spark.rebound,tail);b.copy(spark.center).addScaledVector(spark.rebound,rise);
   }
   pos.setXYZ(j*2,a.x,a.y,a.z);pos.setXYZ(j*2+1,b.x,b.y,b.z);
  }
  pos.needsUpdate=true;const fade=Math.pow(1-p,.65);spark.lines.material.opacity=.88*fade;
  spark.glint.position.copy(spark.center).addScaledVector(spark.axis,.025);spark.glint.scale.setScalar((.075+.045*(1-p))*spark.scale);spark.glint.material.opacity=.82*Math.pow(1-p,2.4);
  spark.halo.position.copy(spark.glint.position);spark.halo.scale.setScalar((.115+.095*p)*spark.scale);spark.halo.material.opacity=.24*Math.pow(1-p,1.8);
 }
 shardPose(){
  let count=0;if(this.fxQuality!=='high'||this.reducedMotion()){this.impactShards.count=0;return;}
  const o=this.shardDummy;
  for(let i=0;i<this.sparkles.length;i++){
   const s=this.sparkles[i];if(s.life<=0)continue;const p=clamp(1-s.life/FX_IMPACT_TIME),fade=1-p;
   for(let j=0;j<FX_SHARD_CAP;j++){
    const a=j*2.399963+i*.31,r=(.045+.29*p)*(.74+j*.05)*s.scale;
    o.position.copy(s.center).addScaledVector(s.basisX,Math.cos(a)*r).addScaledVector(s.basisY,Math.sin(a)*r).addScaledVector(s.axis,(.04+.095*p)*s.scale);
    o.rotation.set(j*.8+p*.85,a+p*.65,j*.43+p);const z=.035*fade*s.scale;o.scale.set(z*.72,z*1.25,z);
    o.updateMatrix();this.impactShards.setMatrixAt(count++,o.matrix);
   }
  }this.impactShards.count=count;if(count)this.impactShards.instanceMatrix.needsUpdate=true;
 }
 pose(sprint,move){
  this.lastSprint=sprint;this.lastMove=move;
  const narrow=this.camera.aspect<1.15?.86:1,walk=Math.sin(this.time*(sprint?13:8))*Math.min(move,1)*.025,breath=Math.sin(this.time*1.7)*.004;
  const active=this.reload>0,p=active?clamp(1-this.reload/RELOAD_TIME):0;
  const ultimate=!active&&this.ultimateFx>0,u=ultimate?clamp(1-this.ultimateFx/this.ultimateSpan):0;
  const pulse=ultimate?(u<.22?ease(u/.22):u<.59?1:1-ease((u-.59)/.41)):0;
  for(const e of this.emitters){
   const side=e.side,g=e.group,dip=sprint?.072:0;
   g.position.set(side*(.355*narrow+dip*.45),-.263-dip+walk+breath,-.60+e.recoil*.065);
   g.rotation.set(-.04+e.recoil*.11,side*(-.035),side*(.04+walk*.35));
   // Stagger the mechanical wrists slightly and lower both props fully out
   // of the frame. Transform their complete glove/prop assemblies together.
   const reduced=this.reducedMotion(),stagger=reduced?0:(side<0?.075:0),carry=ease(clamp((this.equipProgress-stagger)/(1-stagger))),hide=1-carry,arc=reduced?0:Math.sin(Math.PI*carry);
   g.position.x+=side*(.22*hide+.038*arc);g.position.y-=.70*hide-.04*arc;g.position.z-=.08*hide;
   g.rotation.x-=.88*hide+.11*arc;g.rotation.y+=side*.26*hide;g.rotation.z+=side*(.49*hide+.10*arc);
   // Q presentation only: idle paired assemblies leave room for the wrist
   // sequence; the controller clears this offset before any active action.
   const shield=ease(clamp(this.shieldPresentation||0));g.position.x+=side*.18*shield;g.position.y-=.64*shield;g.rotation.x-=.65*shield;g.rotation.z+=side*.36*shield;
   e.body.rotation.set(0,0,0);e.grip.rotation.set(0,0,0);
   if(this.inspecting&&!active&&!ultimate&&this.equipProgress>.999&&shield<1e-5)this.inspectPose(e);
   let opening=0,spin=0;
   e.insert.visible=false;e.core.visible=true;e.seatHalo.visible=false;
   if(active){
    // 0–270 ms open; 285–780 ms capsule arrival; 825–1035 ms close;
    // 1035–1440 ms flourish spin, then 60 ms settle. Total: exactly 1500 ms.
    opening=p<.18?ease(p/.18):p<.55?1:1-ease((p-.55)/.14);
    const lift=Math.sin(Math.PI*clamp(p/.69));
    const turn=Math.sin(Math.PI*clamp((p-.68)/.29));
    g.position.y+=.057*lift-.077*turn;g.position.x+=side*(.040*lift+.034*turn);
    g.rotation.x+=.21*lift-.12*turn;
    // Turn the open bay inward toward the player instead of hiding the capsule.
    g.rotation.z+=side*(-.20*lift);
    spin=2*Math.PI*ease((p-.69)/.27);
    e.body.rotation.z=side*spin;e.grip.rotation.z=side*spin;
    e.grip.rotation.x=-.11*lift+.06*turn;
    // Empty bay, then a clearly travelling glowing capsule aligns, locks and remains.
    e.core.visible=p<.14||p>=.52;
    if(p>=.19&&p<.52){
     const u=ease((p-.19)/.33),arc=Math.sin(Math.PI*u);
     e.insert.visible=true;
     e.insert.position.set(side*(.085*(1-u)),lerp(.244,.075,u)+.027*arc,lerp(-.099,-.237,u));
     e.insert.rotation.set(-.35*(1-u),side*.72*(1-u),side*.6*(1-u));
    }
    if(p>=.50&&p<.65){
     const q=clamp((p-.50)/.15);e.seatHalo.visible=true;
     e.seatHalo.scale.setScalar(.063+.022*Math.sin(Math.PI*q));
    }
   }else if(ultimate){
    // Both luminous halves drift outwards and return smoothly, without
    // altering any of the reload transforms when that animation is active.
    opening=pulse;g.position.x+=side*.034*pulse;g.position.y+=.018*pulse;g.rotation.z+=side*.15*pulse;
   }
   for(const w of e.wings){
    w.warmGlow.visible=ultimate&&pulse>.015;
    w.warmGlow.scale.setScalar(.091*(.92+.19*pulse));
    w.pivot.position.set(w.sign*(.060+.083*opening),.075+.031*opening,-.237+.014*opening);
    w.pivot.rotation.set(0,-w.sign*.61*opening,-w.sign*.67*opening);
   }
   e.core.scale.setScalar(1+Math.sin(this.time*6)*.022);
   e.rings.forEach((r,j)=>r.rotation.z=this.time*(j%2?-1:1)*(ultimate?5.8:1.8));
   this.muzzlePose(e);
  }
  // A warm visual knot grows between the open rings, then dissolves as the
  // main-controller ability visual departs. Motion is purely decorative.
  this.ultimateCore.visible=ultimate&&u<.70&&pulse>.015;
  if(this.ultimateCore.visible){
   this.ultimateOrigin(this.ultimateCenter);this.root.worldToLocal(this.ultimateCenter);
   this.ultimateCore.position.copy(this.ultimateCenter);this.ultimateCore.position.z-=.12*ease(u/.70);
   const grow=Math.sin(Math.PI*clamp(u/.70)),size=.45+1.05*grow;
   this.ultimateCore.scale.setScalar(size);
   this.ultimateDecor.arc1.rotation.z=this.time*7;this.ultimateDecor.arc1.rotation.x=.45;
   this.ultimateDecor.arc2.rotation.y=Math.PI/2+this.time*5;
   this.ultimateDecor.aura.scale.setScalar(.113*(1+.12*Math.sin(this.time*28)));
  }
 }
 update(dt,targets,player){
  this.ultimateFx=Math.max(0,this.ultimateFx-dt);this.time+=dt;
  if(this.inspecting){if(player?.grabbed||player?.shieldRemaining>0||player?.health<=0||!this.root.visible||this.equipProgress<.999||this.shieldPresentation>1e-5)this.cancelInspection();else{this.clearInput();this.inspectRemaining=Math.max(0,this.inspectRemaining-dt);if(this.inspectRemaining<=1e-6)this.inspectRemaining=0;}}this.cool=Math.max(0,this.cool-dt);
  if(this.reload>0){this.reload=Math.max(0,this.reload-dt);if(this.reload<=1e-6){this.reload=0;this.mag=[SIDE_CAPACITY,SIDE_CAPACITY];this.syncAmmoPanels();}}
  for(const e of this.emitters){e.recoil*=Math.exp(-14*dt);e.flash=Math.max(0,e.flash-dt)}
  this.pose(player?.sprinting,Math.min(1,Math.hypot(player?.velocity.x||0,player?.velocity.z||0)/4));
  // Age already-existing render effects before a newly resolved shot, so even
  // a slow frame presents a fresh brief glint instead of consuming it instantly.
  for(const t of this.trails){if(t.life<=0)continue;t.life=Math.max(0,t.life-dt);t.obj.visible=t.life>0;if(t.life>0)this.tracePose(t,1-t.life/FX_TRACE_TIME);}
  for(const s of this.sparkles){if(s.life<=0)continue;s.life=Math.max(0,s.life-dt);s.obj.visible=s.life>0;if(s.life>0)this.sparkPose(s,1-s.life/FX_IMPACT_TIME);}
  for(const t of this.tokens){if(t.life<=0)continue;t.life=Math.max(0,t.life-dt);t.obj.visible=t.life>0;}
  this.shardPose();
  if(!this.inspecting&&(this.held||this.queued)&&this.cool<=1e-6&&this.reload===0){this.queued=false;this.shoot(targets,player);}
 }
}
