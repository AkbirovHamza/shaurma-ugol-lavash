import * as THREE from 'three';
import {makeShotSurfaceProbe} from './shot-surfaces.js';

// Fictional energy ability for ECHO PROTOCOL 07. All distances and values are
// abstract game-space units; the travelling shape is a visual interpolation,
// not a simulation of a physical projectile or an explosive.
export const ULTIMATE_COOLDOWN=10;
export const ULTIMATE_RADIUS=5;
export const ULTIMATE_NORMAL_DAMAGE=3;
export const ULTIMATE_BOSS_DAMAGE=8;
export const ULTIMATE_REACH=24;
export const ULTIMATE_SELF_RADIUS=2.65,ULTIMATE_SELF_DAMAGE=12;
export const ULTIMATE_SPARKS=64;
const BURST_TIME=.78, MIN_CAST=.38, MIN_SURFACE_CAST=.18, SURFACE_GAP=.12, GROUND=0, FLOOR_FX_LIFT=.055, EPS=1e-6;
const ROBOT_TYPES=new Set(['normal','small','heavy','boss']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const unitValid=u=>Boolean(u&&u.alive===true&&ROBOT_TYPES.has(u.type)&&Number.isSafeInteger(u.id)&&u.id>0&&Number.isFinite(u.x)&&Number.isFinite(u.z)&&Number.isFinite(u.size)&&u.size>0);
const center=(u,out)=>out.set(u.x,.79*u.size+(Number.isFinite(u.slamY)?u.slamY:0),u.z);
const vectorFinite=v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
function glowMaterial(color,opacity){return new THREE.MeshBasicMaterial({color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});}
function dotTexture(){
 const size=32,pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const r=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1),a=Math.max(0,1-r),i=(y*size+x)*4;
  pixels[i]=255;pixels[i+1]=255;pixels[i+2]=255;pixels[i+3]=Math.round(255*a*a);
 }
 const texture=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);texture.needsUpdate=true;return texture;
}
// These are bounded, ornamental particles only. No particle is a projectile,
// damage source, rigid body, or input to the ability's gameplay calculation.
const DUST_COUNT=28,FRAGMENT_SLOTS=12,FRAGMENTS_PER_TARGET=14;
const DUST_SIZE=96;
const mix=(a,b,t)=>a+(b-a)*t;
const hash=(x,y,n=0)=>{let h=Math.imul(x+31,1597334677)^Math.imul(y+71,3812015801)^Math.imul(n+17,2654435761);h=Math.imul(h^(h>>>16),2246822519);return ((h^(h>>>13))>>>0)/4294967295;};
function noise(x,y,n){const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(hash(i,j,n),hash(i+1,j,n),a),mix(hash(i,j+1,n),hash(i+1,j+1,n),a),b);}
function flashTexture(){
 const size=64,d=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1,r=Math.hypot(u,v),i=(y*size+x)*4;
  const glow=Math.exp(-r*r*5.2)*Math.max(0,1-r*r),pin=Math.exp(-r*r*46),flare=.08*Math.exp(-Math.abs(v)*35-u*u*3)*(1-r*r);
  d[i]=255;d[i+1]=Math.round(230+24*pin);d[i+2]=Math.round(191+60*pin);d[i+3]=Math.round(255*clamp(.65*glow+.40*pin+flare,0,1));
 }
 const t=new THREE.DataTexture(d,size,size,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
function dustTexture(){
 const d=new Uint8Array(DUST_SIZE*DUST_SIZE*4);
 for(let y=0;y<DUST_SIZE;y++)for(let x=0;x<DUST_SIZE;x++){
  const u=(x+.5)/DUST_SIZE*2-1,v=(y+.5)/DUST_SIZE*2-1,r=Math.hypot(u,v),i=(y*DUST_SIZE+x)*4;
  const n=.56*noise(u*3.1+8,v*3.1+5,4)+.29*noise(u*7.7+7,v*7.7+6,10)+.15*noise(u*17+2,v*17+3,23);
  const edge=clamp((1-r)*2.1,0,1),shape=clamp((1-r*1.17+n*.46)*1.15,0,1),a=edge*edge*shape*(.30+n*.70);
  const val=Math.round(185+46*n+9*(-v));d[i]=val;d[i+1]=Math.max(0,val-6);d[i+2]=Math.max(0,val-12);d[i+3]=Math.round(215*a);
 }
 const t=new THREE.DataTexture(d,DUST_SIZE,DUST_SIZE,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
function fireflyVectors(){
 const v=new Float32Array(ULTIMATE_SPARKS*4),phi=Math.PI*(3-Math.sqrt(5));
 for(let i=0;i<ULTIMATE_SPARKS;i++){
  const a=i*phi+.42*hash(i,3,7),y=-.12+1.04*hash(i,1,1),r=Math.sqrt(Math.max(.04,1-y*y)),j=i*4;
  v[j]=Math.cos(a)*r;v[j+1]=y;v[j+2]=Math.sin(a)*r;v[j+3]=.27+.71*hash(i,2,19);
 }return v;
}
function brokenPanel(){
 // Thin, asymmetric, beveled fictional armor plate: not a spherical rock.
 const sh=new THREE.Shape();sh.moveTo(-.52,-.30);sh.lineTo(-.28,-.48);sh.lineTo(.49,-.38);sh.lineTo(.55,.14);sh.lineTo(.20,.46);sh.lineTo(-.48,.29);sh.closePath();
 const g=new THREE.ExtrudeGeometry(sh,{depth:.15,bevelEnabled:true,bevelThickness:.045,bevelSize:.038,bevelSegments:1,steps:1});g.center();g.computeVertexNormals();return g;
}

export class Ultimate{
 constructor(scene,camera,arena,{getTargets=()=>[],raycastTarget=()=>null,onHit=()=>{},getPlayer=()=>null,onSelfDamage=()=>{},onActivate=()=>{},onBurst=()=>{},reducedMotion=()=>false}={}){
  this.scene=scene;this.camera=camera;this.arena=arena;this.getTargets=getTargets;this.raycastTarget=raycastTarget;this.onHit=onHit;this.getPlayer=getPlayer;this.onSelfDamage=onSelfDamage;this.onActivate=onActivate;this.onBurst=onBurst;this.reducedMotion=reducedMotion;
  this.origin=new THREE.Vector3();this.dir=new THREE.Vector3();this.start=new THREE.Vector3();this.impact=new THREE.Vector3();this.visualImpact=new THREE.Vector3();this.impactKind='air';this.point=new THREE.Vector3();this.toTarget=new THREE.Vector3();
  this.visibleSurfaces=Array.isArray(arena.walls?.shotSurfaces);this.surfaceProbe=makeShotSurfaceProbe(arena);this.surfaceNormal=new THREE.Vector3();this.selfPoint=new THREE.Vector3();this.selfRay=new THREE.Vector3();
  this._cooldown=0;this.phase='idle';this.flightElapsed=0;this.flightDuration=0;this.burstElapsed=0;this.disposed=false;
  // Original VFX use a small directional traveling light, compact flash,
  // particulate cloud and actual disabled-robot coordinates. Everything was
  // allocated here once; no new meshes, geometry or materials during a cast.
  this.root=new THREE.Group();this.root.name='Solar Pulse FX';scene.add(this.root);
  this.orb=new THREE.Group();this.orb.name='Solar pulse compact traveling light';this.root.add(this.orb);
  this.sphereGeo=new THREE.SphereGeometry(1,16,10);this.coreMat=new THREE.MeshBasicMaterial({color:0xfff5e7,toneMapped:false});
  this.innerMat=glowMaterial(0xffbe7a,.20);this.core=new THREE.Mesh(this.sphereGeo,this.coreMat);this.core.scale.set(.045,.045,.15);
  this.inner=new THREE.Mesh(this.sphereGeo,this.innerMat);this.inner.scale.set(.095,.095,.34);this.orb.add(this.inner,this.core);
  this.flashTexture=flashTexture();this.haloMat=new THREE.SpriteMaterial({map:this.flashTexture,color:0xffc28c,opacity:.38,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  this.halo=new THREE.Sprite(this.haloMat);this.halo.scale.set(.7,.7,1);this.orb.add(this.halo);
  this.tailGeo=new THREE.ConeGeometry(.047,.72,9,1,true);this.tailGeo.rotateX(Math.PI/2);this.tailGeo.translate(0,0,-.36);
  this.tailMat=glowMaterial(0xffc887,.26);this.tail=new THREE.Mesh(this.tailGeo,this.tailMat);this.tail.material.side=THREE.DoubleSide;this.orb.add(this.tail);
  this.burstFx=new THREE.Group();this.burstFx.name='Solar pulse localized discharge';this.root.add(this.burstFx);
  this.burstHaloMat=new THREE.SpriteMaterial({map:this.flashTexture,color:0xffe2bd,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  this.burstHalo=new THREE.Sprite(this.burstHaloMat);this.burstFx.add(this.burstHalo);
  this.shellMat=new THREE.SpriteMaterial({map:this.flashTexture,color:0xffffff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  this.shell=new THREE.Sprite(this.shellMat);this.burstFx.add(this.shell);
  this.burstLight=new THREE.PointLight(0xffd0a4,0,7,2);this.burstLight.position.y=.24;this.burstFx.add(this.burstLight);
  this.ringGeo=new THREE.RingGeometry(.955,1,96);this.ringMat=glowMaterial(0xc9d2cd,0);this.ringMat.side=THREE.DoubleSide;
  this.ring=new THREE.Mesh(this.ringGeo,this.ringMat);this.ring.rotation.x=-Math.PI/2;this.burstFx.add(this.ring);
  this.sparkGeo=new THREE.BufferGeometry();this.sparkPositions=new Float32Array(ULTIMATE_SPARKS*3);this.sparkAttr=new THREE.BufferAttribute(this.sparkPositions,3);this.sparkAttr.setUsage(THREE.DynamicDrawUsage);this.sparkGeo.setAttribute('position',this.sparkAttr);this.sparkVectors=fireflyVectors();
  this.sparkTexture=dotTexture();this.sparkMat=new THREE.PointsMaterial({color:0xffd6a2,size:.055,map:this.sparkTexture,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  this.sparks=new THREE.Points(this.sparkGeo,this.sparkMat);this.sparks.frustumCulled=false;this.burstFx.add(this.sparks);
  this.streakGeo=new THREE.BufferGeometry();this.streakPositions=new Float32Array(ULTIMATE_SPARKS*6);this.streakAttr=new THREE.BufferAttribute(this.streakPositions,3);this.streakAttr.setUsage(THREE.DynamicDrawUsage);this.streakGeo.setAttribute('position',this.streakAttr);
  const cols=new Float32Array(ULTIMATE_SPARKS*6);for(let i=0;i<ULTIMATE_SPARKS;i++){const j=i*6;cols.set([1,.83+.14*hash(i,4),.56,.10,.045,.015],j);}this.streakGeo.setAttribute('color',new THREE.BufferAttribute(cols,3));
  this.streakMat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});this.streaks=new THREE.LineSegments(this.streakGeo,this.streakMat);this.streaks.frustumCulled=false;this.burstFx.add(this.streaks);
  this.dustTexture=dustTexture();this.dustPuffs=[];
  for(let i=0;i<DUST_COUNT;i++){
   const mat=new THREE.SpriteMaterial({map:this.dustTexture,color:new THREE.Color().setRGB(.49+.13*hash(i,7),.48+.11*hash(i,7),.47+.10*hash(i,7)),transparent:true,opacity:0,depthWrite:false,rotation:hash(i,5)*Math.PI*2});
   const p=new THREE.Sprite(mat);p.renderOrder=1;this.burstFx.add(p);this.dustPuffs.push(p);
  }
  this.fragmentsGeo=brokenPanel();this.fragmentsMat=new THREE.MeshStandardMaterial({color:0xb1b5b7,metalness:.71,roughness:.48,emissive:0x27323a,emissiveIntensity:.23});
  this.fragments=new THREE.InstancedMesh(this.fragmentsGeo,this.fragmentsMat,FRAGMENT_SLOTS*FRAGMENTS_PER_TARGET);this.fragments.frustumCulled=false;this.fragments.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.fragments.count=0;this.burstFx.add(this.fragments);
  this.deaths=Array.from({length:FRAGMENT_SLOTS},()=>({id:0,x:0,y:0,z:0,size:1}));this.deathCount=0;this.debrisDummy=new THREE.Object3D();this.debrisColor=new THREE.Color();this.fragments.setColorAt(0,this.debrisColor);this.forward=new THREE.Vector3(0,0,1);
  this.reset();
 }
 get cooldown(){return this._cooldown;}
 get active(){return this.phase!=='idle';}
 get ready(){return !this.disposed&&this._cooldown<=EPS&&!this.active;}
 reset(){
  this._cooldown=0;this.phase='idle';this.selfResolved=false;this.impactKind='air';this.flightElapsed=0;this.flightDuration=0;this.burstElapsed=0;this.root.visible=false;this.orb.visible=false;this.burstFx.visible=false;this.sparkMat.opacity=0;this.sparkPositions.fill(0);this.sparkAttr.needsUpdate=true;this.streakPositions.fill(0);this.streakAttr.needsUpdate=true;this.deathCount=0;this.fragments.count=0;this.burstLight.intensity=0;this.streakMat.opacity=0;for(const puff of this.dustPuffs)puff.material.opacity=0;
 }
 /**
  * The caller must pass the live game's combined gate explicitly. Default is
  * deny: menu/dead/final/challenge/grabbed/otherwise blocked cannot use F.
  */
 activate({allowed=false,visualOrigin=null}={}){
  if(allowed!==true||!this.ready||typeof this.arena?.blockDistance!=='function')return false;
  this.camera.getWorldPosition(this.origin);this.camera.getWorldDirection(this.dir);
  if(!vectorFinite(this.origin)||!vectorFinite(this.dir)||this.dir.lengthSq()<EPS)return false;this.dir.normalize();
  if(this.arena.blocked?.(this.origin.x,this.origin.z,.025,this.origin.y-.025,.05))return false;
  // The travelling light ends at the first genuinely visible game surface;
  // high containment proxies have no visual hit. Keep the legacy logical
  // floor fallback only for reduced test/adapter arenas with no artwork map.
  const queryReach=ULTIMATE_REACH+SURFACE_GAP;
  let wall=this.surfaceProbe(this.origin,this.dir,queryReach,this.surfaceNormal);
  if(!Number.isFinite(wall)||wall<0)return false;wall=clamp(wall,0,queryReach);
  const legacyFloor=!this.visibleSurfaces&&this.dir.y<-.001&&this.origin.y>GROUND?(this.origin.y-GROUND)/(-this.dir.y):Infinity;
  const wallFirst=wall<queryReach-EPS&&wall<=legacyFloor+EPS;
  let kind='air',limit=ULTIMATE_REACH;
  if(wallFirst){
   if(this.visibleSurfaces&&this.dir.y<0&&this.surfaceNormal.y>.55&&wall<=ULTIMATE_REACH+EPS){limit=Math.min(ULTIMATE_REACH,wall);kind='floor';}
   else{limit=Math.min(ULTIMATE_REACH,Math.max(0,wall-SURFACE_GAP));kind='wall';}
  }else if(legacyFloor<=ULTIMATE_REACH+EPS){limit=Math.min(ULTIMATE_REACH,legacyFloor);kind='floor';}
  // A legitimate nearby surface still casts, at the same lit-side point;
  // reject camera-inside-geometry/degenerate zero-distance casts as before.
  const minCast=this.visibleSurfaces&&kind==='wall'?MIN_SURFACE_CAST:MIN_CAST;
  if(limit<minCast)return false;
  // A visible live robot can be the nearest point, but never behind that wall
  // or floor. The static wall keeps a small inward clearance for the effect.
  const direct=this.raycastTarget(this.origin,this.dir,limit),units=this.getTargets();
  if(direct&&Array.isArray(units)&&units.includes(direct.target)&&unitValid(direct.target)&&Number.isFinite(direct.distance)&&direct.distance>=0&&direct.distance<limit){limit=direct.distance;kind='robot';}
  if(limit<(kind==='wall'?minCast:MIN_CAST))return false;
  this.impactKind=kind;this.impact.copy(this.origin).addScaledVector(this.dir,limit);
  if(kind==='floor'&&!this.visibleSurfaces)this.impact.y=GROUND;
  this.visualImpact.copy(this.impact);if(kind==='floor')this.visualImpact.y+=FLOOR_FX_LIFT;
  // The rendered orb may start between the two emitter apertures supplied by
  // Weapon. This world-space snapshot never participates in eligibility,
  // selecting the destination, the cover ray, radius or damage callbacks.
  this.start.copy(this.origin).addScaledVector(this.dir,Math.min(.46,limit));
  if(visualOrigin?.isVector3===true&&vectorFinite(visualOrigin))this.start.copy(visualOrigin);
  // Fixed-duration visual easing, unrelated to any physical acceleration/speed.
  this.flightDuration=clamp(.19+limit*.022,.20,.50);this.flightElapsed=0;this.burstElapsed=0;this._cooldown=ULTIMATE_COOLDOWN;this.selfResolved=false;this.phase='flight';
  this.root.visible=true;this.orb.visible=true;this.burstFx.visible=false;this.orb.position.copy(this.start);this.orb.scale.setScalar(1);this.orb.quaternion.setFromUnitVectors(this.forward,this.dir);this.deathCount=0;this.fragments.count=0;
  this.onActivate();return true;
 }
 visibleTarget(){
  this.toTarget.copy(this.point).sub(this.impact);const dist=this.toTarget.length();if(dist>ULTIMATE_RADIUS+EPS)return false;if(dist<=EPS)return true;
  this.toTarget.divideScalar(dist);const clear=this.arena.blockDistance(this.impact,this.toTarget,dist+EPS);
  return Number.isFinite(clear)&&clear>=dist-EPS;
 }
 burst(){
  if(this.phase!=='flight')return;
  // Transition before callbacks so this one simulation event cannot hit twice.
  this.phase='burst';this.burstElapsed=0;this.orb.visible=false;this.burstFx.visible=true;this.burstFx.position.copy(this.visualImpact);this.paintBurst(0);
  const units=this.getTargets(),seen=new Set(),hits=[];
  if(Array.isArray(units))for(const u of [...units]){
   if(this.phase!=='burst'||this.disposed)break;if(!unitValid(u)||seen.has(u.id))continue;seen.add(u.id);center(u,this.point);
   // The pulse radius is precisely 5 in 3D game space, measured to the same
   // logical robot centre the existing targeting code uses. Cover is respected.
   if(!this.visibleTarget())continue;
   const damage=u.type==='boss'?ULTIMATE_BOSS_DAMAGE:ULTIMATE_NORMAL_DAMAGE;hits.push({id:u.id,type:u.type,damage});
   const oldX=u.x,oldY=this.point.y,oldZ=u.z,oldSize=u.size,oldId=u.id;
   this.onHit(u,damage);
   // Only a confirmed transition from the actual live-hit callback earns the
   // additional metal effect. A surviving, covered, or already-dead target
   // never produces it. Particle coordinates never affect damage or radius.
   if(this.phase==='burst'&&!this.disposed&&u.alive===false&&u.hp===0&&this.deathCount<FRAGMENT_SLOTS){const q=this.deaths[this.deathCount++];q.id=oldId;q.x=oldX;q.y=oldY;q.z=oldZ;q.size=oldSize;}
  }
  if(this.phase==='burst'&&!this.disposed){this.paintDebris(0);this.onBurst({position:this.impact.clone(),hits});}
  // The player's avatar may also be inside this exact rendered burst.
  // Read its live centre at burst time, not the earlier cast position.
  // Only one callback, through the ordinary game's damage/shield handling.
  if(this.phase==='burst'&&!this.disposed)this.checkSelfImpact();

 }
 checkSelfImpact(){
  if(this.phase!=='burst'||this.selfResolved)return false;this.selfResolved=true;
  const player=this.getPlayer(),p=player?.position;
  if(!p||!vectorFinite(p)||!Number.isFinite(player.health)||player.health<=0)return false;
  this.selfPoint.copy(p).y+=.845;this.selfRay.copy(this.selfPoint).sub(this.visualImpact);
  const distance=this.selfRay.length();if(distance>ULTIMATE_SELF_RADIUS+EPS)return false;
  if(distance>EPS){
   this.selfRay.divideScalar(distance);
   const clear=this.surfaceProbe(this.visualImpact,this.selfRay,distance+EPS,this.surfaceNormal);
   if(!Number.isFinite(clear)||clear<distance-EPS)return false;
  }
  this.onSelfDamage(ULTIMATE_SELF_DAMAGE);return true;
 }
 paintFlight(){
  const t=clamp(this.flightElapsed/this.flightDuration,0,1),p=t*t*(3-2*t);
  this.orb.position.copy(this.start).lerp(this.visualImpact,p);
  this.orb.scale.setScalar(1+(this.reducedMotion()?0:.035)*Math.sin(t*Math.PI*4));
  this.tail.scale.z=.56+.44*Math.sin(Math.PI*t);this.haloMat.opacity=this.reducedMotion()?.19:.34;
 }
 paintDebris(p){
  const reduced=this.reducedMotion(),each=reduced?4:FRAGMENTS_PER_TARGET,o=this.debrisDummy;let count=0;
  const reach=1-Math.pow(1-p,2),fade=1-clamp((p-.64)/.36,0,1);const minY=.045-this.visualImpact.y;
  for(let i=0;i<this.deathCount;i++){
   const q=this.deaths[i],id=q.id,size=Math.min(2.4,q.size),baseX=q.x-this.visualImpact.x,baseY=q.y-this.visualImpact.y,baseZ=q.z-this.visualImpact.z;
   for(let j=0;j<each;j++){
    const a=2.399963*j+id*.69+hash(j,id,5)*.8,k=.42+hash(j,id,8)*.58;
    const r=(reduced?.65:2.55)*size*k*reach,h=(reduced?.2:.98)*Math.sin(Math.PI*p)*size*(.35+.65*hash(j,id,9));
    const offset=.16*(hash(j,id,13)-.5)*size;
    o.position.set(baseX+Math.cos(a)*(r+.09)+offset,Math.max(minY,baseY*(1-p)+h+p*minY+offset),baseZ+Math.sin(a)*(r+.09)-offset);
    o.rotation.set(a+j*.29+p*(2.5+hash(j,id,1)*4),a*.4+p*3.8+j*.3,a*.6+p*4.3);
    const v=(.10+.18*hash(j,id,2))*size*Math.max(.015,fade);o.scale.set(v*(.72+hash(j,id,4)*1.12),v*(.65+hash(j,id,16)*.76),v*(.48+hash(j,id,12)*.44));o.updateMatrix();
    this.fragments.setMatrixAt(count,o.matrix);const tone=.40+.48*hash(j,id,20);this.debrisColor.setRGB(tone*.92,tone*.98,tone*(1.025+.08*hash(j,id,17)));this.fragments.setColorAt(count,this.debrisColor);count++;
   }
  }
  this.fragments.count=count;if(count){this.fragments.instanceMatrix.needsUpdate=true;if(this.fragments.instanceColor)this.fragments.instanceColor.needsUpdate=true;}
 }
 paintBurst(t){
  const p=clamp(t,0,1),reduced=this.reducedMotion(),alpha=1-p,rad=ULTIMATE_RADIUS*Math.max(.045,1-Math.pow(1-p,2.7));
  const flash=Math.max(0,1-p/.24),hot=Math.max(0,1-p/.13),ground=this.impactKind==='floor'||this.impactKind==='robot';
  // Bright but spatially compact. No transparent expanding orange sphere.
  this.burstHalo.scale.set(1.0+1.1*(1-flash),1.0+1.1*(1-flash),1);this.burstHaloMat.opacity=(reduced?.24:.70)*flash*flash;
  this.shell.scale.set(.34+.38*(1-hot),.34+.38*(1-hot),1);this.shellMat.opacity=(reduced?.32:.93)*hot;
  this.burstLight.intensity=(reduced?1.1:7.8)*flash*flash;this.burstHalo.visible=flash>0;this.shell.visible=hot>0;
  // A thin, restrained boundary on the ground, not a solid circular fill.
  this.ring.visible=ground&&this.visualImpact.y<2.8;this.ring.position.y=Math.max(-this.visualImpact.y+.075,-2.8);this.ring.scale.setScalar(rad);
  this.ringMat.opacity=(reduced?.12:.29)*Math.sin(Math.PI*Math.min(1,p/.84))*alpha;
  const sparkFade=Math.pow(alpha,1.8);this.sparkMat.opacity=(reduced?.30:.86)*sparkFade;this.sparkMat.size=reduced?.043:.064;
  this.streakMat.opacity=(reduced?.0:.70)*Math.pow(alpha,2.2);this.streakGeo.setDrawRange(0,(reduced?16:ULTIMATE_SPARKS)*2);this.sparkGeo.setDrawRange(0,reduced?16:ULTIMATE_SPARKS);
  const extent=(1-Math.pow(alpha,1.85))*(reduced?1.0:3.85);const minY=.035-this.visualImpact.y;
  for(let i=0;i<ULTIMATE_SPARKS;i++){
   const j=i*4,k=i*3,h=i*6,span=extent*this.sparkVectors[j+3],dx=this.sparkVectors[j],dy=this.sparkVectors[j+1],dz=this.sparkVectors[j+2],x=dx*span,y=Math.max(minY,dy*span-.9*p*p),z=dz*span;
   this.sparkPositions[k]=x;this.sparkPositions[k+1]=y;this.sparkPositions[k+2]=z;
   const tail=(.06+.20*hash(i,3,6))*Math.sin(Math.PI*p)*alpha;
   this.streakPositions[h]=x;this.streakPositions[h+1]=y;this.streakPositions[h+2]=z;this.streakPositions[h+3]=x-dx*tail;this.streakPositions[h+4]=Math.max(minY,y-dy*tail);this.streakPositions[h+5]=z-dz*tail;
  }
  this.sparkAttr.needsUpdate=true;this.streakAttr.needsUpdate=true;
  // Non-uniform soft gray particulate curls. On floors the cloud hugs the
  // surface and lifts; in empty sky it stays a smaller mechanical plume.
  for(let i=0;i<DUST_COUNT;i++){
   const puff=this.dustPuffs[i],a=i*2.399963+.56*hash(i,2,5),k=.24+.76*hash(i,3,11),v=hash(i,6,9),delay=.13*hash(i,8,7),q=clamp((p-delay)/(1-delay),0,1),grow=1-Math.pow(1-q,1.7),d=(ground?2.45:1.55)*k*grow*(reduced?.62:1),lift=ground?.24+.67*v:.06+.9*(v-.5);
   puff.visible=(!reduced||i<12)&&q>0&&q<1;puff.position.set(Math.cos(a)*d,Math.max(minY+.09,lift*grow+.07),Math.sin(a)*d);const size=(.32+.59*k)*(1+1.72*grow);puff.scale.set(size*(.88+.42*v),size*(.72+.48*k),1);
   puff.material.opacity=(reduced?.15:.34)*Math.sin(Math.PI*Math.pow(q,.68))*(.5+.5*k);puff.material.rotation=hash(i,5)*Math.PI*2+q*(i%2?.28:-.24);
  }
  this.paintDebris(p);
 }
 /** dt is the already-clamped simulation delta; no wall-clock timers. */
 update(dt,{playing=true}={}){
  if(this.disposed||playing!==true||!Number.isFinite(dt)||dt<=0)return;
  this._cooldown=Math.max(0,this._cooldown-dt);if(this._cooldown<EPS)this._cooldown=0;
  let remain=dt;
  if(this.phase==='flight'){
   const step=Math.min(remain,Math.max(0,this.flightDuration-this.flightElapsed));this.flightElapsed+=step;remain-=step;this.paintFlight();
   if(this.flightElapsed+EPS>=this.flightDuration)this.burst();
  }
  if(this.phase==='burst'){
   this.burstElapsed=Math.min(BURST_TIME,this.burstElapsed+remain);this.paintBurst(this.burstElapsed/BURST_TIME);
   if(this.burstElapsed+EPS>=BURST_TIME){this.phase='idle';this.root.visible=false;this.orb.visible=false;this.burstFx.visible=false;this.sparkMat.opacity=0;this.streakMat.opacity=0;this.burstLight.intensity=0;this.fragments.count=0;this.deathCount=0;}
  }
 }
 dispose(){
  if(this.disposed)return;this.reset();this.disposed=true;this.scene.remove(this.root);
  for(const geo of [this.sphereGeo,this.tailGeo,this.ringGeo,this.sparkGeo,this.streakGeo,this.fragmentsGeo])geo.dispose();
  for(const mat of [this.coreMat,this.innerMat,this.haloMat,this.tailMat,this.burstHaloMat,this.shellMat,this.ringMat,this.sparkMat,this.streakMat,this.fragmentsMat,...this.dustPuffs.map(p=>p.material)])mat.dispose();
  this.fragments.dispose();this.flashTexture.dispose();this.sparkTexture.dispose();this.dustTexture.dispose();
 }
}
