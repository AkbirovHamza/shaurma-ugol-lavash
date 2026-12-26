import * as THREE from 'three';
import {BOUNDS} from './arena.js';
import {DIFFICULTIES} from './settings.js';
import {makeHeavyFX,releaseHeavyFX,damageHeavyPlates,stepHeavyPlates,stepHeavyHop,cancelHeavyHop} from './bastion.js';
import {RobotHighFinish} from './robot-high-finish.js';
import {makeShotSurfaceProbe} from './shot-surfaces.js';
export const MAX_ACTIVE=12,ROBOT_HP=3,BOSS_HP=120,TELEGRAPH=.5;
const sphere=new THREE.SphereGeometry(1,14,9),joint=new THREE.SphereGeometry(1,9,7),box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,9),torus=new THREE.TorusGeometry(1,.08,6,24),octo=new THREE.OctahedronGeometry(1,0);
const armor=new THREE.MeshStandardMaterial({color:0x202c38,metalness:.73,roughness:.43}),
 metal=new THREE.MeshStandardMaterial({color:0x69767e,metalness:.82,roughness:.36}),
 dark=new THREE.MeshStandardMaterial({color:0x090f17,metalness:.35,roughness:.66}),
 blue=new THREE.MeshStandardMaterial({color:0x266a8c,emissive:0x47c6d4,emissiveIntensity:1.75,roughness:.35}),
 red=new THREE.MeshStandardMaterial({color:0xf18e4c,emissive:0xff713b,emissiveIntensity:2,roughness:.38});
const UP=new THREE.Vector3(0,1,0),FORWARD_AXIS=new THREE.Vector3(0,0,1),SEGMENT_DELTA=new THREE.Vector3();
const GAIT_PROFILES=Object.freeze({small:{stride:.64,lift:.30,bob:.065,sway:.055,coil:.11},normal:{stride:.85,lift:.26,bob:.075,sway:.053,coil:.13},heavy:{stride:1.04,lift:.25,bob:.105,sway:.081,coil:.16}});
const smooth=x=>x*x*(3-2*x),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// The three colors, fittings and shoulder offsets below are visual only.
// The original center-origin fan points, warning footprints and capture tests stay unchanged.
const FAN_VIS_COLORS=[0xffc36c,0xff653b,0xff718c];
const FAN_VIS_MATS=FAN_VIS_COLORS.map(color=>new THREE.MeshBasicMaterial({color,toneMapped:false}));
const BOSS_RANGE=14.5,BOSS_FIRST_GRAB=2.2,BOSS_WINDUP=.90,BOSS_TRACK=.55,BOSS_DODGE_RADIUS=1.9;
export const BOSS_DEATH_FX=1.25;export const WALKER_DEATH_FX=.72,WALKER_FX_SLOTS=12;const FAN_ANGLES=[0,-.62,.62],FAN_SIDE_RADIUS=1.5,FAN_STRIP=.52;
export const SLAM_RADIUS=5.2,SLAM_DAMAGE=20,SLAM_CLEARANCE=1.10;const SLAM_WINDUP=.95,SLAM_AIR=.88,SLAM_COOLDOWN=7.6;
function mesh(parent,geo,mat,x,y,z,sx,sy,sz,cast=false){const a=new THREE.Mesh(geo,mat);a.position.set(x,y,z);a.scale.set(sx,sy,sz);a.castShadow=cast;a.receiveShadow=true;parent.add(a);return a}
function segment(parent,mat,r){const obj=mesh(parent,cylinder,mat,0,0,0,r,.5,r);return obj}
function align(obj,a,b,r){const delta=SEGMENT_DELTA.subVectors(b,a),len=delta.length();obj.position.copy(a).add(b).multiplyScalar(.5);obj.scale.set(r,len,r);obj.quaternion.setFromUnitVectors(UP,delta.normalize());}
function fanFittings(root,accent,chain){
 const base=new THREE.Group(),claw=new THREE.Group();root.add(base,claw);
 // Bright mechanical sockets and a claw silhouette, made entirely from the
 // game's original primitives. Distinct near-body cuffs stay visible when a
 // far tip leaves the player's field of view.
 mesh(base,octo,metal,0,0,0,.33,.32,.30);
 mesh(base,torus,accent,0,0,.15,.29,.29,.29);
 mesh(base,sphere,dark,0,0,.20,.21,.21,.15);
 mesh(claw,octo,metal,0,0,0,.25,.23,.27);
 mesh(claw,torus,accent,0,0,-.08,.24,.24,.24);
 mesh(claw,sphere,accent,0,0,.13,.10,.10,.10);
 const jaws=[];
 for(let i=0;i<3;i++){
  const spoke=new THREE.Group();spoke.rotation.z=i*Math.PI*2/3;claw.add(spoke);
  const hinge=new THREE.Group();hinge.position.set(.13,0,.075);spoke.add(hinge);jaws.push(hinge);
  mesh(hinge,box,metal,.035,0,.12,.12,.13,.29).rotation.y=.24;
  mesh(hinge,box,metal,.02,0,.285,.10,.12,.21).rotation.y=-.55;
  mesh(hinge,octo,accent,-.038,0,.385,.056,.06,.085);
 }
 for(let i=1;i<chain.length-1;i+=3){const cuff=mesh(root,torus,accent,0,0,0,.20,.20,.20);chain[i].cuff=cuff;}
 return {base,claw,jaws,accent};
}
function model(type){
 const group=new THREE.Group(),body=new THREE.Group();group.add(body);const optic=red.clone(),flash=armor.clone();const small=type==='small',heavy=type==='heavy';
 if(small){optic.color.setHex(0x54d6df);optic.emissive.setHex(0x30c6d4);flash.color.setHex(0x244650);}else if(heavy){optic.color.setHex(0xf5c079);optic.emissive.setHex(0xff9f40);flash.color.setHex(0x584d43);}
 mesh(body,sphere,flash,0,.76,0,.61,.37,.70,true);
 mesh(body,sphere,dark,0,.62,.20,.43,.22,.48);
 mesh(body,sphere,metal,0,.92,-.22,.46,.22,.49);
 // Segmented, unmistakably manufactured carapace with numbered sensor rails.
 for(const side of [-1,1]){
  for(let i=0;i<3;i++){const p=mesh(body,sphere,metal,side*(.29+i*.095),.83-i*.05,-.27+i*.32,.23,.14,.23);p.rotation.z=side*-.3;}
  const slit=mesh(body,box,blue,side*.44,.69,.36,.25,.045,.055);slit.rotation.y=side*.45;
 }
 // The sensor's own gimbal looks independently of the chassis. The boss
 // keeps its previous silhouette and transforms untouched.
 const headRig=type==='boss'?null:new THREE.Group(),headParent=headRig||body;
 if(headRig){headRig.position.set(0,.78,.46);body.add(headRig);}
 const yy=headRig?0:.78,zz=headRig?.16:.62;
 mesh(headParent,box,dark,0,yy,zz,.57,.235,.18);
 for(let n=0;n<5;n++)mesh(headParent,box,optic,-.206+n*.102,yy+.01,zz+.105,.052,.095,.03);
 const sensor=mesh(headParent,sphere,optic,0,yy+.16,zz-.10,.11,.11,.095);
 const crown=mesh(body,torus,blue,0,1.05,-.12,.39,.39,.39);crown.rotation.x=Math.PI/2;
 // Ordinary legs are attached to a separate articulated chassis, not to the
 // bobbing shell: planted feet stay on the ground while hips follow the body.
 const legs=[],legRoot=type==='boss'?body:group;
 for(const sign of [-1,1])for(const i of (small?[0,2]:[0,1,2])){
  const z=-.43+i*.43,spread=small?1.10:heavy?1.09:1,hip=new THREE.Vector3(sign*.43,.69,z),knee=new THREE.Vector3(sign*.78*spread,.46,z+(i-1)*.09),foot=new THREE.Vector3(sign*.91*spread,.09,z+(i-1)*.19);
  const a=segment(legRoot,metal,.078),b=segment(legRoot,dark,.061),j=mesh(legRoot,joint,armor,knee.x,knee.y,knee.z,.111,.111,.111),toe=mesh(legRoot,box,metal,foot.x,.065,foot.z,.18,.12,.17);
  legs.push({sign,i,z,hip,knee,foot,a,b,j,toe,hipAnim:hip.clone(),kneeAnim:knee.clone(),footAnim:foot.clone()});align(a,hip,knee,.078);align(b,knee,foot,.061);
 }
 const chargeRing=mesh(body,torus,optic,0,.1,0,.77,.77,.77);chargeRing.rotation.x=Math.PI/2;chargeRing.visible=false;
 let size=type==='small'?.79:type==='heavy'?1.16:type==='boss'?2.35:1;group.scale.setScalar(size);
 const tentacles=[],fins=[],heavyPlates=[];
 if(small){
  // Scuttler: four broad articulated feet, swept paired sensor fins, blue core.
  for(const sign of [-1,1]){const fin=mesh(body,octo,metal,sign*.55,1.00,-.28,.19,.40,.48);fin.rotation.z=sign*.65;fins.push({mesh:fin,sign});mesh(body,box,blue,sign*.62,.89,-.30,.035,.15,.23);}
  mesh(body,sphere,blue,0,1.11,.12,.19,.095,.25);
 }else if(heavy){
  // Bastion: heavy ceramic shoulders, angular back plate and amber grilles.
  for(const sign of [-1,1]){
   const plate=new THREE.Group();plate.position.set(sign*.50,.92,-.13);body.add(plate);heavyPlates.push(plate);
   mesh(plate,sphere,flash,0,0,0,.37,.31,.52,true).rotation.z=sign*.25;
   mesh(plate,box,metal,sign*.10,-.14,.39,.23,.22,.21);mesh(plate,box,optic,sign*.11,-.13,.51,.16,.045,.02);
   mesh(body,box,dark,sign*.46,.87,-.08,.24,.14,.40); // fixed exposed mounting bracket
  }
  mesh(body,octo,metal,0,1.15,-.32,.37,.28,.48);
 }
 if(type==='boss'){
  mesh(body,sphere,flash,0,1.06,-.18,.73,.60,.68,true);
  mesh(body,torus,blue,0,1.37,-.1,.54,.54,.54).rotation.x=Math.PI/2;
  for(let i=0;i<5;i++){const q=mesh(body,octo,metal,-.48+i*.24,1.23,.25,.20,.38,.18);q.rotation.z=(i-2)*.14;}
  // Four permanently visible articulated mechanical tendrils, unlike the long
  // attack chain. Each is built from original metal joints and rods.
  for(let i=0;i<4;i++){const a=i*Math.PI/2+.5,chain=[];for(let j=0;j<4;j++){chain.push({rod:segment(body,j%2?armor:metal,.057),joint:mesh(body,joint,j%2?metal:blue,0,0,0,.071,.071,.071)});}tentacles.push({a,chain});}
 }
 return {group,body,optic,flash,legs,crown,chargeRing,sensor,headRig,fins,size,tentacles,heavyPlates};
}
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const CELL=1.6,X0=BOUNDS.minX+1,Z0=BOUNDS.minZ+1,NX=Math.floor((BOUNDS.maxX-X0)/CELL),NZ=Math.floor((BOUNDS.maxZ-Z0)/CELL);
// The Architect is wider/taller than a walker. Its eye can see above a low
// crate while its chassis cannot pass it. Keep ray visibility independent
// from actual ground clearance, and route only the boss around solid cover.
const BOSS_NAV_HEIGHT=2.4,BOSS_NAV_CELL=.8,BOSS_NAV_MARGIN=.055,BOSS_REPATH=.55;
function bossSegmentClear(arena,x,z,nx,nz,radius){
 if(arena.blocked(nx,nz,radius,0,BOSS_NAV_HEIGHT))return false;
 const dx=nx-x,dz=nz-z,eps=.0001;
 // Exact rectangle sweep for the arena's square-radius colliders: even a
 // short diagonal cannot cut across the corner of the crate or ship wing.
 for(const o of arena.obstacles||[]){
  if(o.walkable||o.playerOnly||o.maxY<=eps||o.minY>=BOSS_NAV_HEIGHT-eps)continue;
  if(![o.minX,o.maxX,o.minZ,o.maxZ].every(Number.isFinite))continue;
  const a=o.minX-radius+eps,b=o.maxX+radius-eps,c=o.minZ-radius+eps,d=o.maxZ+radius-eps;
  let lo=0,hi=1;
  if(Math.abs(dx)<1e-9){if(x<=a||x>=b)continue;}else{const t=(a-x)/dx,v=(b-x)/dx;lo=Math.max(lo,Math.min(t,v));hi=Math.min(hi,Math.max(t,v));}
  if(Math.abs(dz)<1e-9){if(z<=c||z>=d)continue;}else{const t=(c-z)/dz,v=(d-z)/dz;lo=Math.max(lo,Math.min(t,v));hi=Math.min(hi,Math.max(t,v));}
  if(hi-lo>1e-9)return false;
 }
 // Retain the arena API as the authority, including dynamic or test geometry.
 const samples=Math.ceil(Math.hypot(dx,dz)/.24);
 for(let i=1;i<samples;i++){const t=i/samples;if(arena.blocked(x+dx*t,z+dz*t,radius,0,BOSS_NAV_HEIGHT))return false;}
 return true;
}
function bossRoute(arena,u,player){
 // One bounded search from the boss's actual continuous position. Unlike a
 // field rooted blindly at the player, this never chooses a disconnected
 // section of the ship/calibration room. A fine grid is built only on repath.
 const r=u.radius+BOSS_NAV_MARGIN,step=BOSS_NAV_CELL,x0=BOUNDS.minX+r,z0=BOUNDS.minZ+r,nx=Math.floor((BOUNDS.maxX-r-x0)/step)+1,nz=Math.floor((BOUNDS.maxZ-r-z0)/step)+1,count=nx*nz;
 const walkable=new Uint8Array(count),parent=new Int32Array(count),depth=new Int16Array(count),queue=new Int32Array(count),starts=[];
 parent.fill(-1);let head=0,tail=0,best=-1,score=Infinity;
 const point=k=>({x:x0+k%nx*step,z:z0+((k/nx)|0)*step});
 for(let k=0;k<count;k++){
  const p=point(k);if(arena.blocked(p.x,p.z,r,0,BOSS_NAV_HEIGHT))continue;walkable[k]=1;
  const d=Math.hypot(p.x-u.x,p.z-u.z);
  if(d<=2.6&&bossSegmentClear(arena,u.x,u.z,p.x,p.z,u.radius))starts.push({k,d});
 }
 starts.sort((a,b)=>a.d-b.d);for(const {k} of starts){parent[k]=-2;queue[tail++]=k;}
 const px=player.position.x,pz=player.position.z;
 while(head<tail){
  const k=queue[head++],p=point(k),v=Math.hypot(px-p.x,pz-p.z)+depth[k]*.006;
  if(v<score){score=v;best=k;}
  const i=k%nx,j=(k/nx)|0;
  for(const [a,b] of dirs){const ii=i+a,jj=j+b;if(ii<0||jj<0||ii>=nx||jj>=nz)continue;const n=jj*nx+ii;if(!walkable[n]||parent[n]!==-1)continue;
   const q=point(n);if(!bossSegmentClear(arena,p.x,p.z,q.x,q.z,r))continue;
   parent[n]=k;depth[n]=depth[k]+1;queue[tail++]=n;
  }
 }
 if(best<0)return [];
 const raw=[];for(let k=best;k>=0;k=parent[k])raw.push(point(k));raw.reverse();
 // Smooth safe segments instead of chasing adjacent rounded cells. This
 // prevents zig-zagging against the lip of an impassable narrow corridor.
 const route=[];let x=u.x,z=u.z,i=0;
 while(i<raw.length){let j=raw.length-1;for(;j>i;j--)if(bossSegmentClear(arena,x,z,raw[j].x,raw[j].z,u.radius))break;
  const p=raw[j];if(!bossSegmentClear(arena,x,z,p.x,p.z,u.radius))break;route.push(p);x=p.x;z=p.z;i=j+1;
 }
 return route;
}

export class Robots{
 constructor(scene,arena,{onKill=()=>{},onDamage=()=>{},onTelegraph=()=>{},onShot=()=>{},onEnemyImpact=()=>{},onGrab=()=>{},onSlam=()=>{},reducedMotion=()=>false}={}){
  this.scene=scene;this.arena=arena;this.onKill=onKill;this.onDamage=onDamage;this.onTelegraph=onTelegraph;this.onShot=onShot;this.onEnemyImpact=onEnemyImpact;this.onGrab=onGrab;this.onSlam=onSlam;this.reducedMotion=reducedMotion;this.units=[];
  this.grid=new Int16Array(NX*NZ);this.dist=new Int16Array(NX*NZ);this.bossGrid=new Int16Array(NX*NZ);this.bossDist=new Int16Array(NX*NZ);this.grid.fill(0);this.dist.fill(-1);this.bossDist.fill(-1);
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const {x,z}=this.center(i,j);if(arena.blocked(x,z,.82,0,1.4))this.grid[j*NX+i]=1;if(arena.blocked(x,z,1.55,0,2.4))this.bossGrid[j*NX+i]=1;}
  this.projectiles=[];for(let i=0;i<40;i++){const obj=new THREE.Mesh(sphere,red);obj.scale.setScalar(.115);obj.visible=false;scene.add(obj);this.projectiles.push({obj,p:new THREE.Vector3(),v:new THREE.Vector3(),life:0,volley:0});}
  // Incoming fictional pulses share the same actual visible surface probe as
  // the player's energy effects. One tiny reusable spark burst per contact,
  // never another damaging projectile or an explosive gameplay effect.
  this.enemySurfaceProbe=makeShotSurfaceProbe(arena);this.enemyHitNormal=new THREE.Vector3();this.enemyHitMaterial={kind:null};this.enemyImpactPoint=new THREE.Vector3();this.enemyPulseDir=new THREE.Vector3();
  this.enemyImpactCursor=0;this.enemyImpacts=Array.from({length:12},()=>({life:0,p:new THREE.Vector3(),n:new THREE.Vector3(),t:new THREE.Vector3(),b:new THREE.Vector3()}));
  this.enemySparkMesh=new THREE.InstancedMesh(octo,new THREE.MeshBasicMaterial({color:0xffc36a,toneMapped:false}),12*5);this.enemySparkMesh.count=0;this.enemySparkMesh.frustumCulled=false;this.enemySparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(this.enemySparkMesh);this.enemySparkTmp=new THREE.Object3D();

  // Giant mechanical tentacle is an independent chain of visible 3D segments.
  const tentacle=new THREE.Group();scene.add(tentacle);this.chain=[];
  for(let i=0;i<12;i++){const a=mesh(tentacle,cylinder,i%2?metal:armor,0,0,0,.17,.4,.17),j=mesh(tentacle,joint,red,0,0,0,.17,.17,.17);this.chain.push({a,j});}this.chainRoot=tentacle;this.chainRig=fanFittings(tentacle,FAN_VIS_MATS[0],this.chain);tentacle.visible=false;
  // Phase 2: two extra articulated arms join the central arm. Separate
  // ground-projected lanes and endpoint rings mark their actual hit regions.
  this.fanArms=[];for(let a=0;a<2;a++){const root=new THREE.Group(),chain=[];scene.add(root);root.visible=false;
   for(let j=0;j<10;j++){const rod=mesh(root,cylinder,j%2?metal:armor,0,0,0,.15,.4,.15),pivot=mesh(root,joint,j%2?red:metal,0,0,0,.15,.15,.15);chain.push({a:rod,j:pivot});}this.fanArms.push({root,chain,rig:fanFittings(root,FAN_VIS_MATS[a+1],chain)});}
  this.fanWarnRoot=new THREE.Group();this.fanWarnRoot.visible=false;scene.add(this.fanWarnRoot);this.fanWarnings=[];
  for(let i=0;i<3;i++){const color=FAN_VIS_COLORS[i],mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide});
   const line=mesh(this.fanWarnRoot,box,mat,0,.15,0,FAN_STRIP*2,.018,1);const stripe=mesh(this.fanWarnRoot,box,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.88,depthWrite:false,toneMapped:false}),0,.17,0,.09,.014,1);const radius=i===0?BOSS_DODGE_RADIUS:FAN_SIDE_RADIUS;
   const disk=new THREE.Mesh(new THREE.CircleGeometry(radius,36),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.20,depthWrite:false,side:THREE.DoubleSide}));disk.rotation.x=-Math.PI/2;disk.position.y=.12;this.fanWarnRoot.add(disk);
   const edge=new THREE.Mesh(new THREE.RingGeometry(radius-.07,radius+.06,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));edge.rotation.x=-Math.PI/2;edge.position.y=.14;this.fanWarnRoot.add(edge);this.fanWarnings.push({line,stripe,disk,edge});}
  // Pooled, purely fantastical mechanical dispersal. No damage or simulated
  // explosives: just emissive shards, a soft core and two expanding rings.
  this.deathRoot=new THREE.Group();this.deathRoot.visible=false;scene.add(this.deathRoot);
  this.deathShards=new THREE.InstancedMesh(octo,new THREE.MeshBasicMaterial({color:0x9be5ed}),36);this.deathShards.frustumCulled=false;this.deathRoot.add(this.deathShards);
  this.deathCore=mesh(this.deathRoot,sphere,new THREE.MeshBasicMaterial({color:0x80e5ed,transparent:true,opacity:.78,depthWrite:false}),0,1.3,0,.5,.5,.5);
  this.deathRings=[];for(let i=0;i<2;i++){const ring=new THREE.Mesh(new THREE.RingGeometry(.87,1.13,48),new THREE.MeshBasicMaterial({color:i?0xffbf79:0x8edce9,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.17+i*.05;this.deathRoot.add(ring);this.deathRings.push(ring);}
  this.deathTmp=new THREE.Object3D();this.bossDeathRemaining=0;
  // Two reusable draw calls for every ordinary mechanical shutdown. These
  // pieces are decorative 3D geometry only, not projectiles or collision bodies.
  this.walkerBursts=Array.from({length:WALKER_FX_SLOTS},()=>({left:0,x:0,z:0,size:1,id:0}));this.walkerBurstCursor=0;this.quality='auto';this.highFinish=new RobotHighFinish({armor,metal,dark},{sphere,joint,cylinder,torus});
  this.walkerMetal=new THREE.InstancedMesh(octo,new THREE.MeshStandardMaterial({color:0x9caab4,metalness:.78,roughness:.36,emissive:0x263e48,emissiveIntensity:.75}),WALKER_FX_SLOTS*12);
  this.walkerSparks=new THREE.InstancedMesh(octo,new THREE.MeshBasicMaterial({color:0xffbb78,toneMapped:false}),WALKER_FX_SLOTS*6);
  for(const q of [this.walkerMetal,this.walkerSparks]){q.frustumCulled=false;q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);q.count=0;scene.add(q);}

  // Ground warning and fictional energy-wave FX share the exact same radius.
  // The impact rim flashes once at the affected boundary, then only fades.
  this.slamZone=new THREE.Group();scene.add(this.slamZone);this.slamZone.visible=false;
  this.zoneFill=new THREE.Mesh(new THREE.CircleGeometry(SLAM_RADIUS,48),new THREE.MeshBasicMaterial({color:0xff7b3d,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide}));this.zoneFill.rotation.x=-Math.PI/2;this.zoneFill.position.y=.12;this.slamZone.add(this.zoneFill);
  this.zoneEdge=new THREE.Mesh(new THREE.RingGeometry(SLAM_RADIUS-.13,SLAM_RADIUS,64),new THREE.MeshBasicMaterial({color:0xffd69a,transparent:true,opacity:.94,depthWrite:false,side:THREE.DoubleSide}));this.zoneEdge.rotation.x=-Math.PI/2;this.zoneEdge.position.y=.13;this.slamZone.add(this.zoneEdge);
  this.impactRing=new THREE.Mesh(new THREE.RingGeometry(SLAM_RADIUS-.15,SLAM_RADIUS,64),new THREE.MeshBasicMaterial({color:0xffbd76,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide}));this.impactRing.rotation.x=-Math.PI/2;this.impactRing.visible=false;scene.add(this.impactRing);
  this.dust=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0xbdc3bd,size:.23,transparent:true,opacity:0,depthWrite:false}));this.dustPos=new Float32Array(84);this.dust.geometry.setAttribute('position',new THREE.BufferAttribute(this.dustPos,3));this.dust.visible=false;this.dust.frustumCulled=false;scene.add(this.dust);this.slamFxTime=0;
  this.origin=new THREE.Vector3();this.dir=new THREE.Vector3();this.tmp=new THREE.Vector3();this.ray=new THREE.Ray();
  this.time=0;this.nextGrid=0;this.nextId=1;this.boss=null;this.mode="campaign";this.difficulty='normal';this.volleySeq=0;this.hitVolleys=new Set();
 }
 center(i,j){return {x:X0+i*CELL,z:Z0+j*CELL}}
 cell(x,z){return {i:Math.max(0,Math.min(NX-1,Math.round((x-X0)/CELL))),j:Math.max(0,Math.min(NZ-1,Math.round((z-Z0)/CELL)))}}
 reset(player){for(const u of this.units)this.remove(u);this.units=[];this.boss=null;this.time=0;this.nextGrid=0;this.nextId=1;this.chainRoot.visible=false;this.hideFan();this.bossDeathRemaining=0;this.deathRoot.visible=false;this.walkerBurstCursor=0;for(const b of this.walkerBursts)b.left=0;this.walkerMetal.count=0;this.walkerSparks.count=0;this.slamZone.visible=false;this.impactRing.visible=false;this.dust.visible=false;this.slamFxTime=0;this.volleySeq=0;this.hitVolleys.clear();for(const p of this.projectiles){p.life=0;p.obj.visible=false;p.volley=0;}this.clearEnemyImpacts();if(player)player.grabbed=false;}
 setQuality(tier){this.quality=tier;this.highFinish.setQuality(tier,this.units,[this.chainRoot,...this.fanArms.map(a=>a.root)]);}
 startWalkerDeath(u){const b=this.walkerBursts[this.walkerBurstCursor++%WALKER_FX_SLOTS];b.left=WALKER_DEATH_FX;b.x=u.x;b.z=u.z;b.size=u.size;b.id=u.id;}
 walkerDeathFx(dt){
  const reduced=this.reducedMotion(),metalCount=reduced?3:this.quality==='low'?5:this.quality==='high'?12:9,sparkCount=reduced?0:this.quality==='low'?2:this.quality==='high'?6:4;
  let m=0,k=0;const o=this.deathTmp;
  for(const b of this.walkerBursts){if(b.left<=0)continue;b.left=Math.max(0,b.left-dt);if(b.left<=1e-6)continue;
   const t=clamp(1-b.left/WALKER_DEATH_FX,0,1),reach=(reduced?.5:2.9)*(1-(1-t)*(1-t)),fade=Math.max(.015,1-smooth(t));
   for(let j=0;j<metalCount;j++){const a=j*2.399963+b.id*.67,rad=reach*(.42+.075*(j%8))*b.size,h=(reduced?.11:.75)+(reduced?.3:1.75)*Math.sin(Math.PI*t)*(.6+.13*(j%6));
    o.position.set(b.x+Math.cos(a)*rad,Math.max(.06,h*b.size-.45*t),b.z+Math.sin(a)*rad);o.rotation.set(a+t*4,a*.6+t*3,a*.2+t*5);const v=(.12+.043*(j%4))*b.size*fade;o.scale.set(v*(1+j%2*.5),v*.48,v*1.35);o.updateMatrix();this.walkerMetal.setMatrixAt(m++,o.matrix);}
   for(let j=0;j<sparkCount;j++){const a=j*2.399963+b.id*.31+.9,rad=reach*(.88+.09*(j%3))*b.size;const v=.044*b.size*fade;o.position.set(b.x+Math.cos(a)*rad,.55+Math.sin(Math.PI*t)*1.25*b.size,b.z+Math.sin(a)*rad);o.rotation.set(0,-a,0);o.scale.set(v*3,v*.75,v);o.updateMatrix();this.walkerSparks.setMatrixAt(k++,o.matrix);}
  }
  this.walkerMetal.count=m;this.walkerSparks.count=k;if(m)this.walkerMetal.instanceMatrix.needsUpdate=true;if(k)this.walkerSparks.instanceMatrix.needsUpdate=true;
 }
 remove(u){if(u.heavyFX)releaseHeavyFX(u);this.scene.remove(u.group);u.optic.dispose();u.flash.dispose();}
 clearEnemyImpacts(){this.enemyImpactCursor=0;for(const e of this.enemyImpacts)e.life=0;this.enemySparkMesh.count=0;}
 clearProjectiles(){for(const q of this.projectiles){q.life=0;q.obj.visible=false;}this.clearEnemyImpacts();}
 get active(){return this.units.reduce((n,u)=>n+Number(u.alive),0)}
 get bossInfo(){return this.boss?.alive?{hp:this.boss.hp,maxHp:this.boss.maxHp,phase:this.boss.phase,attack:this.boss.slamPhase!=='none'?('slam-'+this.boss.slamPhase):this.boss.grabPhase}:null}
 spawn(player,type='normal'){
  if(this.active>=MAX_ACTIVE)return false;
  const radius=type==='boss'?1.55:type==='heavy'?.79:type==='small'?.56:.70;
  let p=null,minDist=type==='boss'?10.5:10;
  const clear=(x,z)=>Math.hypot(x-player.position.x,z-player.position.z)>=minDist&&!this.arena.blocked(x,z,radius,0,type==='boss'?2.4:1.6)&&!this.units.some(q=>q.alive&&Math.hypot(x-q.x,z-q.z)<radius+q.radius+.75);
  // Boss arrives near enough to engage instead of being stranded behind the
  // relay. Look for an open line of sight at 11–15 m; never spawn in the shuttle.
  if(type==='boss'){
   let fallback=null;const offset=Math.random()*Math.PI*2;
   for(let i=0;i<60;i++){const a=offset+i*Math.PI*2/20,dist=11.4+(i%3)*1.45,x=player.position.x+Math.cos(a)*dist,z=player.position.z+Math.sin(a)*dist;
    if(z>12.8||!clear(x,z))continue;fallback||={x,z};const from=new THREE.Vector3(x,2.2,z),v=new THREE.Vector3(player.position.x,player.position.y+1.04,player.position.z).sub(from),len=v.length();v.normalize();
    if(this.arena.blockDistance(from,v,len+.03)>=len-.02){p={x,z};break;}
   }p||=fallback;
  }
  if(!p)for(let i=0;i<120;i++){let x=BOUNDS.minX+2+Math.random()*(BOUNDS.maxX-BOUNDS.minX-4),z=BOUNDS.minZ+2+Math.random()*31; // never spawn inside the shuttle
   if(type==='boss'&&i<6){x=[0,-10,10,-16,16,0][i];z=[-13,-15,-15,-9,-9,10][i]}
   if(!clear(x,z))continue;p={x,z};break;
  }if(!p)return false;
  const cfg=DIFFICULTIES[this.difficulty]||DIFFICULTIES.normal;
  const u={...model(type),id:this.nextId++,type,x:p.x,z:p.z,radius,hp:type==='boss'?cfg.bossHp:ROBOT_HP,maxHp:type==='boss'?cfg.bossHp:ROBOT_HP,cfg,alive:true,dead:0,gait:Math.random()*6.28,telegraph:0,cool:(type==='boss'?1.0:1.25+Math.random()*2.2)*cfg.cadence,hit:0,yaw:0,speed:(type==='small'?3.25:type==='heavy'?1.72:type==='boss'?2.65:2.35)*(type==='boss'?cfg.bossMove:cfg.speed),phase:1,grabCooldown:cfg.grabFirst,grabPhase:'none',grabTime:0,grabLocked:false,grabBranch:0,grabEnd:new THREE.Vector3(),slamCooldown:cfg.slamFirst,slamPhase:'none',slamTime:0,slamY:0,slamStart:new THREE.Vector3(),slamEnd:new THREE.Vector3(),animCycle:0,animMove:0,animVX:0,animVZ:0,animTurn:0,visualRecoil:0,visualImpact:0,animVisible:false,deathLength:0};
  if(type==='heavy')u.heavyFX=makeHeavyFX(u,this.scene,this.mode==='campaign');
  this.highFinish.present(u);
  u.group.position.set(p.x,0,p.z);this.scene.add(u.group);this.units.push(u);if(type==='boss')this.boss=u;return true;
 }
 field(player,wide=false){
  const grid=wide?this.bossGrid:this.grid,dist=wide?this.bossDist:this.dist;dist.fill(-1);let {i,j}=this.cell(player.position.x,player.position.z),start=j*NX+i;
  if(grid[start]){let best=Infinity,idx=-1;for(let k=0;k<grid.length;k++){if(grid[k])continue;const q=this.center(k%NX,(k/NX)|0),d=Math.hypot(q.x-player.position.x,q.z-player.position.z);if(d<best){best=d;idx=k;}}if(idx<0)return;start=idx;}
  const queue=new Int16Array(dist.length);let head=0,tail=0;queue[tail++]=start;dist[start]=0;
  while(head<tail){const k=queue[head++],x=k%NX,z=(k/NX)|0;for(const [dx,dz] of dirs.slice(0,4)){const a=x+dx,b=z+dz;if(a<0||b<0||a>=NX||b>=NZ)continue;const n=b*NX+a;if(grid[n]||dist[n]!==-1)continue;dist[n]=dist[k]+1;queue[tail++]=n;}}
 }
 follow(u,player){
  const dist=u.type==='boss'?this.bossDist:this.dist,c=this.cell(u.x,u.z),k=c.j*NX+c.i;let best=null,v=dist[k]>=0?dist[k]:10000;
  for(const [di,dj] of dirs){const i=c.i+di,j=c.j+dj;if(i<0||j<0||i>=NX||j>=NZ)continue;const d=dist[j*NX+i];if(d<0||d>=v)continue;const p=this.center(i,j);if(this.arena.blocked(p.x,p.z,u.radius,0,1.4))continue;v=d;best=p}
  if(best)return {x:best.x-u.x,z:best.z-u.z};
  return {x:player.position.x-u.x,z:player.position.z-u.z};
 }
 see(u,player){
  this.origin.set(u.x,u.type==='boss'?2.2:.93*u.size,u.z);this.dir.set(player.position.x,player.position.y+1.04,player.position.z).sub(this.origin);
  const d=this.dir.length();if(d<.04)return true;this.dir.normalize();return this.arena.blockDistance(this.origin,this.dir,d+.03)>=d-.02;
 }
 walkBoss(u,player,dt,visible,dist){
  const nav=u.bossNav||={route:[],index:0,wait:0,px:Infinity,pz:Infinity,stall:0,escape:0,escapeAngle:0,orbitSign:u.id%2?1:-1};
  nav.wait=Math.max(0,nav.wait-dt);nav.escape=Math.max(0,nav.escape-dt);
  const px=player.position.x,pz=player.position.z,tx=px-u.x,tz=pz-u.z,chase=!visible||dist>5.9,speed=u.speed*(u.telegraph>0?.23:1),travel=speed*dt;
  let x=tx,z=tz,limit=travel;
  if(!chase){nav.route=[];nav.index=0;if(dist<3.4){x=-tx;z=-tz;}else{x=tz*nav.orbitSign*.46;z=-tx*nav.orbitSign*.46;}}
  else {
   // When the real body can reach its usual standoff directly, preserve the
   // original chase speed/spacing; otherwise commit to a collision-safe route.
   const len=Math.hypot(tx,tz)||1,reach=Math.max(0,len-(visible?5.8:0));
   const direct=visible&&bossSegmentClear(this.arena,u.x,u.z,u.x+tx/len*reach,u.z+tz/len*reach,u.radius);
   if(direct){nav.route=[];nav.index=0;}
   else {
    while(nav.index<nav.route.length&&Math.hypot(nav.route[nav.index].x-u.x,nav.route[nav.index].z-u.z)<.10)nav.index++;
    const next=nav.route[nav.index],changed=Math.hypot(px-nav.px,pz-nav.pz)>2.0,blocked=next&&!bossSegmentClear(this.arena,u.x,u.z,next.x,next.z,u.radius);
    if(nav.wait<=0&&(!next||changed||blocked||nav.stall>.65)){
     nav.route=bossRoute(this.arena,u,player);nav.index=0;nav.px=px;nav.pz=pz;nav.wait=BOSS_REPATH;nav.stall=0;nav.escape=0;
    }
    const p=nav.route[nav.index];if(p){x=p.x-u.x;z=p.z-u.z;limit=Math.min(travel,Math.hypot(x,z));}
   }
  }
  const len=Math.hypot(x,z)||1;x/=len;z/=len;
  const oldX=u.x,oldZ=u.z,move=(dx,dz)=>{const a=u.x+dx,b=u.z+dz;if(!bossSegmentClear(this.arena,u.x,u.z,a,b,u.radius))return false;u.x=a;u.z=b;return true;};
  // An escape, chosen only after a real blocked step, is briefly committed
  // instead of reversing on the very next frame. In the normal orbit band
  // the simplest escape is circling the other way, not forcing a crate gap.
  let stepped=false;
  if(limit>1e-6&&nav.escape>0&&!nav.route[nav.index]){
   stepped=move(Math.cos(nav.escapeAngle)*limit,Math.sin(nav.escapeAngle)*limit);if(!stepped)nav.escape=0;
  }
  if(limit>1e-6&&!stepped)stepped=move(x*limit,z*limit);
  if(limit>1e-6&&!stepped){
   const base=Math.atan2(z,x),steer=u.id%2?1:-1,orbit=!chase&&dist>=3.4,choices=orbit?[base+Math.PI]:[];
   for(const bend of [steer*.48,-steer*.48,steer*.96,-steer*.96,steer*1.57,-steer*1.57,steer*2.35,-steer*2.35,Math.PI])choices.push(base+bend);
   for(const a of choices){const dx=Math.cos(a),dz=Math.sin(a),probe=Math.max(limit,.75);if(!bossSegmentClear(this.arena,u.x,u.z,u.x+dx*probe,u.z+dz*probe,u.radius))continue;
    if(move(dx*limit,dz*limit)){if(orbit&&a===choices[0])nav.orbitSign*=-1;nav.escapeAngle=a;nav.escape=.52;break;}}
  }
  const moved=Math.hypot(u.x-oldX,u.z-oldZ);nav.stall=moved<travel*.2&&limit>.015?nav.stall+dt:0;
  u.gait+=moved*6.8;
 }
 walk(u,player,dt,visible,dist){
  if(u.type==='boss'){this.walkBoss(u,player,dt,visible,dist);return;}
  let x=0,z=0;
  if(!visible){const f=this.follow(u,player);x=f.x;z=f.z;}
  else if(dist>(u.type==='boss'?5.9:6.3)){x=player.position.x-u.x;z=player.position.z-u.z;}
  else if(dist<(u.type==='boss'?3.4:4.3)){x=u.x-player.position.x;z=u.z-player.position.z;}
  else {const dx=player.position.x-u.x,dz=player.position.z-u.z;const sign=u.id%2?1:-1;x=dz*sign*.46;z=-dx*sign*.46;}
  let len=Math.hypot(x,z)||1;x/=len;z/=len;
  for(const other of this.units){if(!other.alive||other===u)continue;let dx=u.x-other.x,dz=u.z-other.z,d=Math.hypot(dx,dz),sep=u.radius+other.radius+.55;if(d<sep&&d>.001){let k=(sep-d)/sep*1.25;x+=dx/d*k;z+=dz/d*k;}}
  len=Math.max(1,Math.hypot(x,z));const speed=u.speed*(u.telegraph>0?.23:1),dx=x/len*speed*dt,dz=z/len*speed*dt;
  const oldX=u.x,oldZ=u.z;
  if(!this.arena.blocked(u.x+dx,u.z,u.radius,0,1.6))u.x+=dx;
  if(!this.arena.blocked(u.x,u.z+dz,u.radius,0,1.6))u.z+=dz;
  if(Math.abs(u.x-oldX)+Math.abs(u.z-oldZ)<.0001&&!visible){const base=Math.atan2(z,x),steer=u.id%2?1:-1;for(const bend of (u.type==='boss'?[steer*.65,-steer*.65,steer*1.35,-steer*1.35,Math.PI]:[steer*1.12])){const a=base+bend,nx=u.x+Math.cos(a)*speed*dt,nz=u.z+Math.sin(a)*speed*dt;if(!this.arena.blocked(nx,nz,u.radius,0,1.6)){u.x=nx;u.z=nz;break;}}}
  u.gait+=Math.hypot(u.x-oldX,u.z-oldZ)*6.8;
 }
 fire(u,player){
  if(!this.see(u,player))return;const boss=u.type==='boss',count=boss&&u.phase===2?3:1;
  let volley=boss?++this.volleySeq:0;
  // A legible fictional pulse fan in the second phase. The slight lead
  // follows lateral movement but is capped; cover and sidestepping still work.
  const source=new THREE.Vector3(u.x,boss?2.2:.94*u.size,u.z),aim=new THREE.Vector3(player.position.x,player.position.y+.93,player.position.z);
  if(boss&&!player.grabbed){const velocity=player.velocity||{x:0,z:0};const lead=new THREE.Vector2(velocity.x*.18,velocity.z*.18);if(lead.length()>1.05)lead.setLength(1.05);aim.x+=lead.x;aim.z+=lead.y;}
  const heading=aim.sub(source).normalize();
  let launched=false;
  for(let i=0;i<count;i++){const p=this.projectiles.find(p=>p.life<=0);if(!p)break;
   const v=heading.clone();if(count>1)v.applyAxisAngle(UP,(i-1)*.16);
   p.p.copy(source);p.v.copy(v).multiplyScalar(boss?(u.phase===2?16.5:15):11.2);p.life=4.5;p.volley=volley;p.obj.scale.setScalar(boss?.16:.115);
   // The former visual muzzle offset skipped this first short segment. Trace
   // it too, so no pulse can appear beyond a nearby real surface.
   const len=p.v.length()*.045,trace=this.traceEnemySurface(p.p,v,len,p.obj.scale.x);
   if(trace.stop)this.stopEnemyPulse(p,v,trace);else p.p.addScaledVector(v,len);
   p.obj.position.copy(p.p);p.obj.visible=p.life>0;launched=true;
  }if(launched){if(!boss)u.visualRecoil=1;this.onShot();}
 }

 traceEnemySurface(origin,dir,len,radius){
  // Starting inside a solid is never a license to travel to its far exit.
  // This guard matters for thin/dynamic surfaces and exact-face contacts.
  if((this.arena.obstacles||[]).some(o=>!o.playerOnly&&o.box?.containsPoint?.(origin)))return {stop:true,block:0,real:false,contact:0};
  const reach=len+Math.max(0,radius)+.001;
  this.enemyHitMaterial.kind=null;
  const surface=this.enemySurfaceProbe(origin,dir,reach,this.enemyHitNormal,this.enemyHitMaterial);
  const kind=this.enemyHitMaterial.kind,real=Boolean(kind&&surface<reach);
  // Keep the old containment guard, but do not paint an impact on its
  // invisible volume. The true fence/plate/ground/obstacle face wins first.
  const oldBlock=this.arena.blockDistance(origin,dir,reach),block=Math.min(oldBlock,real?surface:reach);
  const contact=real?Math.max(0,surface-radius):Infinity;
  if(real&&contact<=len+1e-6&&contact<=oldBlock+1e-6)return {stop:true,block,real:true,contact,surface,kind};
  return {stop:oldBlock<=len+1e-6,block,real:false,contact:Math.min(len,oldBlock)};
 }
 stopEnemyPulse(p,dir,trace){
  if(trace.real){this.enemyImpactPoint.copy(p.p).addScaledVector(dir,trace.surface);this.enemyImpact(this.enemyImpactPoint,this.enemyHitNormal,trace.kind);}
  p.p.addScaledVector(dir,trace.contact);p.obj.position.copy(p.p);p.life=0;p.obj.visible=false;
 }
 enemyImpact(point,normal,kind){
  const e=this.enemyImpacts[this.enemyImpactCursor++%this.enemyImpacts.length];e.life=.19;e.p.copy(point);e.n.copy(normal).normalize();if(e.n.lengthSq()<.5)e.n.set(0,1,0);
  e.t.crossVectors(e.n,Math.abs(e.n.y)>.9?FORWARD_AXIS:UP).normalize();e.b.crossVectors(e.n,e.t).normalize();this.onEnemyImpact(kind,point);
 }
 enemyImpactsTick(dt){
  for(const e of this.enemyImpacts)e.life=Math.max(0,e.life-dt);
 }
 drawEnemyImpacts(){
  const reduced=this.reducedMotion(),sparks=reduced?1:this.quality==='low'?3:5,o=this.enemySparkTmp;let n=0;
  for(const e of this.enemyImpacts){if(e.life<=0)continue;const f=clamp(1-e.life/.19,0,1),fade=1-f;
   for(let j=0;j<sparks;j++){const a=j*2.399963,reach=j===0?0:.19*f;o.position.copy(e.p).addScaledVector(e.n,.035+.13*f).addScaledVector(e.t,Math.cos(a)*reach).addScaledVector(e.b,Math.sin(a)*reach);o.rotation.set(a,f*3,0);const s=(j===0?.085:.028+.012*(j%3))*Math.max(.06,fade);o.scale.setScalar(s);o.updateMatrix();this.enemySparkMesh.setMatrixAt(n++,o.matrix);}
  }
  this.enemySparkMesh.count=n;if(n)this.enemySparkMesh.instanceMatrix.needsUpdate=true;
 }
 projectilesTick(dt,player){
  this.enemyImpactsTick(dt);
  const target=new THREE.Sphere(new THREE.Vector3(player.position.x,player.position.y+.92,player.position.z),.64);
  for(const p of this.projectiles){if(p.life<=0)continue;const len=p.v.length()*dt,dir=this.enemyPulseDir.copy(p.v).normalize(),trace=this.traceEnemySurface(p.p,dir,len,p.obj.scale.x);
   this.ray.set(p.p,dir);const hit=this.ray.intersectSphere(target,this.tmp),d=hit?p.p.distanceTo(hit):Infinity;
   // Preserve the original hit ordering/damage and one-hit-per-boss-volley.
   // Only the rendered pulse is retired slightly before the true wall face.
   if(d<=len&&d<trace.block){if(!p.volley||!this.hitVolleys.has(p.volley)){if(p.volley)this.hitVolleys.add(p.volley);this.onDamage(10);}p.life=0;}else if(trace.stop){this.stopEnemyPulse(p,dir,trace);}else{p.p.addScaledVector(dir,len);p.obj.position.copy(p.p);p.life=Math.max(0,p.life-dt);}
   p.obj.visible=p.life>0;
  }
  this.drawEnemyImpacts();
 }
 // Gait is driven by actual collision-resolved travel: alternating tripod
 // support, swing arcs, individual stride lengths and weight transfer.
 // Only mesh transforms change; the world position/raycast sphere/AI stay fixed.
 animateWalker(u,dt,player,diff){
  const g=GAIT_PROFILES[u.type]||GAIT_PROFILES.normal;
  const co=Math.cos(u.group.rotation.y),si=Math.sin(u.group.rotation.y);
  const vx=u.animVX*co-u.animVZ*si,vz=u.animVX*si+u.animVZ*co,mag=Math.hypot(vx,vz);
  const forwardX=mag>.03?vx/mag:0,forwardZ=mag>.03?vz/mag:1;
  const turn=clamp(diff/.9,-1,1),blend=1-Math.exp(-7.5*dt);
  u.animTurn+=(turn-u.animTurn)*blend;
  u.visualRecoil=Math.max(0,u.visualRecoil-dt*4.8);u.visualImpact=Math.max(0,u.visualImpact-dt*3.8);
  const charged=u.telegraph>0,charge=charged?clamp(1-u.telegraph/TELEGRAPH,0,1):0,walk=u.animMove,tau=u.animCycle*Math.PI*2;
  const bodyBob=walk*g.bob*(.5+.5*Math.cos(tau*2)),idle=Math.sin(this.time*2.15+u.id*.71)*.02;
  u.body.position.set(Math.sin(tau)*g.sway*walk+.035*u.animTurn,.012+bodyBob+idle-g.coil*charge,-.06*u.visualRecoil+.028*Math.sin(this.time*37+u.id)*u.visualImpact);
  u.body.rotation.set((Math.sin(tau*2)*.07*walk)-charge*.20-u.visualRecoil*.19,Math.sin(tau)*.085*walk,.11*Math.sin(tau)*walk-.095*u.animTurn+Math.sin(this.time*28+u.id)*.09*u.visualImpact);
  // Upper sensor scans the environment independently, then locks on during charge.
  if(u.headRig){
   const relative=((u.yaw-u.group.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;
   const look=u.animVisible?clamp(relative,-.36,.36):Math.sin(this.time*(u.type==='small'?3.3:1.75)+u.id)*.34;
   const pitch=clamp(-Math.atan2(player.position.y+.9-(.78*u.size),Math.max(1,Math.hypot(player.position.x-u.x,player.position.z-u.z))),-.28,.28);
   u.headRig.rotation.y+=(look-u.headRig.rotation.y)*Math.min(1,dt*11);
   u.headRig.rotation.x+=(pitch-charge*.13-u.visualRecoil*.17-u.headRig.rotation.x)*Math.min(1,dt*10);
   u.sensor.scale.set(.11*(1+charge*.45),.11*(1+charge*.45),.095*(1+u.visualRecoil*.65));
  }
  u.crown.rotation.z=this.time*(u.type==='small'?2.8:u.type==='heavy'?.8:1.65);
  u.crown.rotation.y=.12*Math.sin(this.time*1.7+u.id);
  for(const fin of u.fins||[])fin.mesh.rotation.z=fin.sign*(.65-.19*walk*Math.sin(tau+fin.sign)+.18*charge);
  for(const l of u.legs){
   // During a swing the toe moves from the rear to the front of the stride;
   // during support it travels backwards relative to the moving chassis.
   const group=((u.type==='small'?(l.i===2?1:0):l.i)+(l.sign<0?1:0))%2,cycle=(u.animCycle+group*.5+(u.type==='heavy'?.07*l.i:0))%1;
   const swing=cycle<.42,p=swing?cycle/.42:(cycle-.42)/.58,along=swing?(smooth(p)*2-1):(1-2*p);
   const length=g.stride*.48*walk,air=swing?Math.sin(p*Math.PI)*g.lift*walk:0;
   const turnStep=u.animTurn*Math.sin(tau+group*Math.PI)*.105*(1-walk);
   l.hipAnim.copy(l.hip).applyEuler(u.body.rotation).add(u.body.position);
   l.footAnim.copy(l.foot);l.footAnim.x+=forwardX*along*length+l.sign*(air*.19+charge*.045)+turnStep;
   l.footAnim.z+=forwardZ*along*length+turnStep*l.sign;l.footAnim.y+=air;
   // A mechanical bracing step is visible at rest but no gliding animation.
   if(walk<.18)l.footAnim.y+=Math.max(0,Math.sin(this.time*2.8+u.id+l.i*1.7+l.sign))* .022*(1-walk);
   l.footAnim.x=clamp(l.footAnim.x,-1.23,1.23);
   l.kneeAnim.copy(l.knee);l.kneeAnim.x+=forwardX*along*length*.46+l.sign*air*.12;
   l.kneeAnim.z+=forwardZ*along*length*.52;l.kneeAnim.y+=air*.58-g.coil*charge*.38;
   align(l.a,l.hipAnim,l.kneeAnim,.078);align(l.b,l.kneeAnim,l.footAnim,.061);l.j.position.copy(l.kneeAnim);l.toe.position.copy(l.footAnim);l.toe.rotation.x=-air*.6;
  }
  u.hit=Math.max(0,u.hit-dt);const glow=charged||u.visualRecoil>.35;
  u.optic.emissive.setHex(charged?0xffd49c:u.type==='small'?0x30c6d4:u.type==='heavy'?0xff9f40:0xff713b);
  u.optic.emissiveIntensity=charged?3.5+charge*2.2:2+u.visualRecoil*1.1;
  u.flash.emissive.setHex(u.visualImpact>0?0x4fe9f3:0x000000);u.flash.emissiveIntensity=u.visualImpact*1.65;
  u.chargeRing.visible=glow;u.chargeRing.scale.setScalar(.77+charge*.14+Math.sin(this.time*25)*.065);
 }
 collapseWalker(u){
  const p=clamp(1-u.dead/u.deathLength,0,1),fold=smooth(Math.min(1,p/.75)),side=u.id%2?1:-1;
  u.group.position.set(u.x,-.11*fold,u.z);u.group.scale.setScalar(u.size*(p<.72?1:Math.max(.09,1-(p-.72)/.28)));
  u.body.position.set(side*.09*fold,-.28*fold,-.10*fold);u.body.rotation.set(.68*fold,side*.12*fold,side*.83*fold);
  for(const l of u.legs){l.hipAnim.copy(l.hip).applyEuler(u.body.rotation).add(u.body.position);l.kneeAnim.copy(l.knee).multiplyScalar(1-.38*fold);l.kneeAnim.y=Math.max(.086,l.kneeAnim.y*(1-.65*fold));
   l.footAnim.copy(l.foot);l.footAnim.x*=1-.48*fold;l.footAnim.z*=1-.3*fold;l.footAnim.y=Math.max(.045,l.footAnim.y*(1-.55*fold));
   align(l.a,l.hipAnim,l.kneeAnim,.078);align(l.b,l.kneeAnim,l.footAnim,.061);l.j.position.copy(l.kneeAnim);l.toe.position.copy(l.footAnim);l.toe.rotation.z=l.sign*fold*.85;}
  if(u.headRig){u.headRig.rotation.x=fold*.52;u.headRig.rotation.y=side*.22*fold;}
  u.optic.emissiveIntensity=Math.max(0,(1-p)*(p<.42?2+Math.sin(p*35)*.6:.6));u.flash.emissiveIntensity=Math.max(0,(1-fold)*1.5);u.chargeRing.visible=false;
 }
 animate(u,dt,player){
  u.yaw=Math.atan2(player.position.x-u.x,player.position.z-u.z);let diff=((u.yaw-u.group.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;u.group.rotation.y+=diff*Math.min(1,dt*7);
  u.group.position.set(u.x,u.slamY||0,u.z);if(u.type!=='boss'){this.animateWalker(u,dt,player,diff);return;}u.crown.rotation.z=this.time*1.5;u.body.position.y=.024*Math.sin(u.gait*2);
  for(const l of u.legs){const gait=Math.sin(u.gait+(l.i%2?Math.PI:0)+(l.sign<0?Math.PI:0));const swing=Math.cos(u.gait+(l.i%2?Math.PI:0)+(l.sign<0?Math.PI:0))*.105;const foot=l.foot.clone();foot.z+=swing;foot.y+=Math.max(0,gait)*.12;const knee=l.knee.clone();knee.y+=Math.max(0,gait)*.08;knee.z+=swing*.5;align(l.a,l.hip,knee,.078);align(l.b,knee,foot,.061);l.j.position.copy(knee);l.toe.position.copy(foot);}
  if(u.tentacles?.length){for(let i=0;i<u.tentacles.length;i++){const q=u.tentacles[i];let prev=new THREE.Vector3(Math.cos(q.a)*.47,.56,Math.sin(q.a)*.47);for(let j=0;j<q.chain.length;j++){const v=(j+1)/q.chain.length,arc=q.a+Math.sin(this.time*2+i+j*.42)*.22,next=new THREE.Vector3(Math.cos(arc)*(.52+v*.74),.60+Math.sin(v*Math.PI)*.52+Math.sin(this.time*2.7+j*.8+i)*.12,Math.sin(arc)*(.52+v*.74));align(q.chain[j].rod,prev,next,.057*(1-v*.38));q.chain[j].joint.position.copy(next);prev=next;}}}
  u.hit=Math.max(0,u.hit-dt);const glowing=u.telegraph>0||u.grabPhase==='windup'||u.slamPhase==='windup';
  u.optic.emissive.setHex(glowing?0xffd49c:u.type==='boss'&&u.phase===2?0xff3158:u.type==='small'?0x30c6d4:u.type==='heavy'?0xff9f40:0xff713b);u.optic.emissiveIntensity=glowing?4:u.type==='boss'&&u.phase===2?2.9:2;
  u.flash.emissive.setHex(u.hit>0?0x4fe9f3:0x000000);u.flash.emissiveIntensity=u.hit>0?1.8:0;
  u.chargeRing.visible=glowing;u.chargeRing.scale.setScalar(.77+Math.sin(this.time*25)*.065);
 }
 hideFan(){this.fanWarnRoot.visible=false;for(const arm of this.fanArms)arm.root.visible=false;}
 fanPoints(u){
  const origin=new THREE.Vector3(u.x,1.83,u.z),dx=u.grabEnd.x-u.x,dz=u.grabEnd.z-u.z;
  return FAN_ANGLES.map(angle=>{
   const co=Math.cos(angle),si=Math.sin(angle),goal=new THREE.Vector3(u.x+dx*co+dz*si,u.grabEnd.y,u.z+dz*co-dx*si);
   const vector=goal.clone().sub(origin),len=vector.length();if(len>.05){vector.normalize();const block=this.arena.blockDistance(origin,vector,len+.03);if(block<len-.02)goal.copy(origin).addScaledVector(vector,Math.max(0,block-.14));}
   return goal;
  });
 }
 fanHit(u,player,points){
  // At impact, narrow lanes plus endpoint discs are the only marked hit areas.
  // Never apply more than one grab event even at lane intersections.
  for(let i=0;i<points.length;i++){const p=points[i],x=player.position.x,z=player.position.z,dx=p.x-u.x,dz=p.z-u.z,len2=dx*dx+dz*dz;
   if(Math.hypot(x-p.x,z-p.z)<=(i===0?BOSS_DODGE_RADIUS:FAN_SIDE_RADIUS))return i;
   if(len2>4){const t=((x-u.x)*dx+(z-u.z)*dz)/len2;if(t>.17&&t<1&&Math.hypot(x-u.x-dx*t,z-u.z-dz*t)<=FAN_STRIP)return i;}
  }return -1;
 }
 fanTelegraph(u,points){
  this.fanWarnRoot.visible=true;
  for(let i=0;i<points.length;i++){const p=points[i],w=this.fanWarnings[i],dx=p.x-u.x,dz=p.z-u.z,d=Math.hypot(dx,dz);w.line.scale.z=Math.max(.08,d*.83);w.line.position.set(u.x+dx*.585,.145,u.z+dz*.585);w.line.rotation.y=Math.atan2(dx,dz);w.stripe.scale.z=w.line.scale.z;w.stripe.position.copy(w.line.position);w.stripe.position.y=.17;w.stripe.rotation.y=w.line.rotation.y;w.disk.position.set(p.x,.12,p.z);w.edge.position.set(p.x,.14,p.z);}
 }
 visualFanAnchor(u,slot){
  const center=new THREE.Vector3(u.x,1.83,u.z);
  if(u.phase!==2)return center;
  // Face the already locked game target, not the camera. Shoulders are
  // inside the existing boss radius, with a fallback if a wall is adjacent.
  const forward=new THREE.Vector3(u.grabEnd.x-u.x,0,u.grabEnd.z-u.z);
  if(forward.lengthSq()<1e-6)forward.set(0,0,1);else forward.normalize();
  const right=new THREE.Vector3(forward.z,0,-forward.x),side=slot===0?0:slot===1?-1:1;
  const offset=new THREE.Vector3(0,side?.50:.12,0).addScaledVector(forward,side?.38:.88).addScaledVector(right,1.28*side);
  const len=offset.length(),dir=offset.clone().normalize(),block=this.arena.blockDistance(center,dir,len+.03);
  return center.addScaledVector(dir,Math.min(len,Math.max(0,block-.04)));
 }
 poseArm(chain,root,a,goal,fraction,rig=null){
  const b=a.clone().lerp(goal,fraction),mid=a.clone().lerp(b,.5);mid.y+=Math.sin(Math.PI*fraction)*2.1+.8*fraction;root.visible=fraction>.02;
  // Visual-only geometry: no collision body or altered attack reach.
  let prev=a,lastDir=new THREE.Vector3().subVectors(goal,a);
  if(lastDir.lengthSq()<1e-8)lastDir.set(0,0,1);else lastDir.normalize();
  if(rig){rig.base.position.copy(a);rig.base.quaternion.setFromUnitVectors(FORWARD_AXIS,lastDir);}
  for(let i=0;i<chain.length;i++){const t=(i+1)/chain.length;const next=a.clone().multiplyScalar((1-t)*(1-t)).addScaledVector(mid,2*(1-t)*t).addScaledVector(b,t*t);next.y+=Math.sin(t*7+this.time*8)*.16*fraction;
   const seg=chain[i],r=.18*(1-t*.58),d=next.clone().sub(prev);if(d.lengthSq()>1e-8)lastDir=d.normalize();
   align(seg.a,prev,next,r);seg.j.position.copy(next);seg.j.scale.setScalar(r*1.08);
   if(seg.cuff){seg.cuff.position.copy(next);seg.cuff.quaternion.setFromUnitVectors(FORWARD_AXIS,lastDir);seg.cuff.scale.setScalar(r+.115);}
   prev=next;
  }
  if(rig){
   rig.claw.position.copy(prev);rig.claw.quaternion.setFromUnitVectors(FORWARD_AXIS,lastDir);
   const spread=.18+.54*Math.sin(Math.PI*clamp(fraction,0,1)/2);
   for(const jaw of rig.jaws)jaw.rotation.y=spread;
   rig.claw.scale.setScalar(.78+.22*fraction);
  }
 }
 chainPose(u,player,fraction,retract=false){
  const hold=u.grabPhase==='hold',playerPoint=new THREE.Vector3(player.position.x,player.position.y+.90,player.position.z);
  if(u.phase!==2){this.hideFan();this.poseArm(this.chain,this.chainRoot,this.visualFanAnchor(u,0),hold?playerPoint:u.grabEnd,fraction,this.chainRig);return;}
  const points=this.fanPoints(u);if(u.grabPhase==='windup')this.fanTelegraph(u,points);else this.fanWarnRoot.visible=false;
  this.poseArm(this.chain,this.chainRoot,this.visualFanAnchor(u,0),hold&&u.grabBranch===0?playerPoint:points[0],fraction,this.chainRig);
  for(let i=0;i<2;i++){const arm=this.fanArms[i];this.poseArm(arm.chain,arm.root,this.visualFanAnchor(u,i+1),hold&&u.grabBranch===i+1?playerPoint:points[i+1],fraction,arm.rig);}
 }
 startBossDeath(u){
  this.chainRoot.visible=false;this.hideFan();this.slamZone.visible=false;this.impactRing.visible=false;this.dust.visible=false;this.slamFxTime=0;this.clearProjectiles();
  this.bossDeathRemaining=BOSS_DEATH_FX;this.deathRoot.position.set(u.x,0,u.z);this.deathRoot.visible=true;
  const motion=this.reducedMotion();this.deathShards.visible=!motion;this.deathCore.material.opacity=motion?.32:.74;
  this.deathCore.scale.setScalar(.35);for(const q of this.deathRings){q.scale.setScalar(.1);q.material.opacity=motion?.28:.65;}
 }
 deathFx(dt){
  if(this.bossDeathRemaining<=0)return;this.bossDeathRemaining=Math.max(0,this.bossDeathRemaining-dt);
  const t=clamp(1-this.bossDeathRemaining/BOSS_DEATH_FX,0,1),reduced=this.reducedMotion(),rad=smooth(t)*5.5;
  this.deathCore.scale.setScalar(.35+(reduced?1.8:3.4)*Math.sin(Math.PI*t));this.deathCore.material.opacity=(reduced?.32:.74)*(1-t);
  for(let i=0;i<2;i++){const ring=this.deathRings[i],p=clamp((t-i*.13)/.87,0,1);ring.scale.setScalar(.1+p*(reduced?3.5:6.4));ring.material.opacity=(reduced?.28:.65)*Math.sin(Math.PI*p);}
  this.deathShards.visible=!reduced;
  if(!reduced){for(let i=0;i<this.deathShards.count;i++){const a=i*2.399963,reach=rad*(.48+(i%7)*.087),o=this.deathTmp;o.position.set(Math.cos(a)*reach,.9+Math.sin(Math.PI*t)*(1.7+(i%5)*.43)-t*.75,Math.sin(a)*reach);o.scale.setScalar((.06+(i%4)*.045)*Math.max(.06,1-t));o.rotation.set(a+t*4,a*.7+t*6,a*.5+t*3);o.updateMatrix();this.deathShards.setMatrixAt(i,o.matrix);}this.deathShards.instanceMatrix.needsUpdate=true;}
  if(this.bossDeathRemaining<=1e-6){this.bossDeathRemaining=0;this.deathRoot.visible=false;}
 }

 findLanding(u,player){
  const sx=u.x,sz=u.z,dx=player.position.x-sx,dz=player.position.z-sz,len=Math.hypot(dx,dz)||1,reach=Math.min(9.2,Math.max(1,len-.85)),angle=Math.atan2(dz,dx);
  // Walkable launch corridor: even while airborne do not clip through station
  // modules or land in a crate. Search toward the player with small deviations.
  let best=null,score=Infinity;
  for(const bend of [0,.38,-.38,.75,-.75,1.2,-1.2]){
   let x=sx,z=sz;const a=angle+bend;
   for(let j=.45;j<=reach;j+=.45){const nx=sx+Math.cos(a)*j,nz=sz+Math.sin(a)*j;if(this.arena.blocked(nx,nz,u.radius,0,2.4))break;x=nx;z=nz;}
   const toPlayer=Math.hypot(x-player.position.x,z-player.position.z);
   if(toPlayer<score){score=toPlayer;best={x,z};}
  }
  return best&&score<SLAM_RADIUS+3.5?best:null;
 }
 beginSlam(u,player){
  const spot=this.findLanding(u,player);if(!spot)return false;
  u.slamPhase='windup';u.slamTime=SLAM_WINDUP;u.slamCooldown=u.cfg.slamCycle;u.slamY=0;u.slamStart.set(u.x,0,u.z);u.slamEnd.set(spot.x,0,spot.z);u.telegraph=0;
  this.slamZone.position.set(spot.x,0,spot.z);this.slamZone.visible=true;
  this.onTelegraph('Босс готовит ПРЫЖОК — выйдите из оранжевого круга или включите Q');return true;
 }
 impactSlam(u,player){
  this.slamZone.visible=false;this.slamFxTime=.68;this.impactRing.position.set(u.x,.15,u.z);this.impactRing.scale.setScalar(1);this.impactRing.material.opacity=.8;this.impactRing.visible=true;
  this.dust.position.set(u.x,0,u.z);this.dust.visible=true;
  // Exactly one damage event, only in the advertised landing zone. Shelter
  // outside the zone, a charged shield, or jumping above the shock all help.
  const dist=Math.hypot(player.position.x-u.x,player.position.z-u.z);
  const reached=dist<=SLAM_RADIUS&&player.position.y<SLAM_CLEARANCE,shielded=player.shieldRemaining>0;
  if(reached){this.onDamage(SLAM_DAMAGE);if(!shielded&&player.health>0){const dx=player.position.x-u.x,dz=player.position.z-u.z;player.knock(dx,dz||(!dx?1:0),Math.min(21,(u.cfg.knockSpeed||11)*1.28));}}
  this.onSlam(dist);this.onGrab(false);u.slamY=0;u.slamPhase='recover';u.slamTime=.65;
  // These labels describe the just-resolved result, not a lingering hit.
  this.onTelegraph(reached?(shielded?'ЩИТ ПОГЛОТИЛ УДАР':'УДАР БОССА · 20 УРОНА'):dist>SLAM_RADIUS?'УКЛОНЕНИЕ · ВНЕ ЗОНЫ УДАРА':'УКЛОНЕНИЕ · ВЫШЕ УДАРНОЙ ВОЛНЫ');
 }
 slamFX(dt){
  if(this.slamFxTime<=0)return;this.slamFxTime=Math.max(0,this.slamFxTime-dt);const p=1-this.slamFxTime/.68,rad=.7+(SLAM_RADIUS-.7)*p;this.impactRing.scale.setScalar(1);this.impactRing.material.opacity=.8*(1-p);this.dust.material.opacity=.5*(1-p);
  for(let i=0;i<this.dustPos.length/3;i++){const a=i*2.399963,reach=Math.min(SLAM_RADIUS,rad*(.56+(i%6)*.09));this.dustPos[i*3]=Math.cos(a)*reach;this.dustPos[i*3+1]=Math.sin(Math.PI*p)*(.5+(i%4)*.26)+.08;this.dustPos[i*3+2]=Math.sin(a)*reach;}
  this.dust.geometry.attributes.position.needsUpdate=true;
  if(this.slamFxTime<=1e-6){this.impactRing.visible=false;this.dust.visible=false;}
 }
 bossSlam(u,player,dt,dist){
  u.slamCooldown=Math.max(0,u.slamCooldown-dt);
  if(u.slamPhase==='none'&&u.grabPhase==='none'&&u.slamCooldown===0&&dist<17){if(!this.beginSlam(u,player))u.slamCooldown=.6;}
  if(u.slamPhase==='windup'){
   u.slamTime=Math.max(0,u.slamTime-dt);const p=1-u.slamTime/SLAM_WINDUP;this.zoneEdge.material.opacity=.68+.28*Math.sin(p*15);this.zoneFill.material.opacity=.11+.06*Math.sin(p*12);
   if(u.slamTime<=1e-6){u.slamPhase='air';u.slamTime=SLAM_AIR;this.onTelegraph('ПРИЗЕМЛЕНИЕ — покиньте круг!');}
  }else if(u.slamPhase==='air'){
   u.slamTime=Math.max(0,u.slamTime-dt);const p=1-u.slamTime/SLAM_AIR,t=p*p*(3-2*p);u.x=u.slamStart.x+(u.slamEnd.x-u.slamStart.x)*t;u.z=u.slamStart.z+(u.slamEnd.z-u.slamStart.z)*t;u.slamY=Math.sin(Math.PI*p)*3.1;
   if(u.slamTime<=1e-6){u.x=u.slamEnd.x;u.z=u.slamEnd.z;this.impactSlam(u,player);}
  }else if(u.slamPhase==='recover'){u.slamTime=Math.max(0,u.slamTime-dt);if(u.slamTime<=1e-6)u.slamPhase='none';}
 }
 bossAttack(u,player,dt,dist,visible){
  u.grabCooldown=Math.max(0,u.grabCooldown-dt);
  if(u.grabPhase==='none'&&u.grabCooldown===0&&dist<BOSS_RANGE&&visible){u.grabPhase='windup';u.grabTime=BOSS_WINDUP;u.grabLocked=false;u.grabBranch=0;u.grabEnd.set(player.position.x,player.position.y+.9,player.position.z);u.grabCooldown=u.cfg.grabCycle;this.onTelegraph(u.phase===2?'ВЕЕР ×3 — три щупальца! Уйдите в просвет между линиями или нажмите Q':'Босс наводит щупальце — готовьте уклонение или Q');}
  if(u.grabPhase==='windup'){
   u.grabTime=Math.max(0,u.grabTime-dt);const elapsed=BOSS_WINDUP-u.grabTime;
   // The mechanical arm follows only in the first part of the warning.
   // Its final locked position is shown for .35 seconds to dodge.
   if(!u.grabLocked&&visible&&elapsed<=BOSS_TRACK){u.grabEnd.set(player.position.x,player.position.y+.9,player.position.z);}
   if(!u.grabLocked&&elapsed>=BOSS_TRACK){u.grabLocked=true;this.onTelegraph(u.phase===2?'ВЕЕР ×3 ЗАФИКСИРОВАН — уйдите из отмеченных линий!':'ЩУПАЛЬЦЕ ЗАФИКСИРОВАНО — уклонитесь сейчас!');}
   this.chainPose(u,player,Math.min(1,elapsed/BOSS_WINDUP));
   if(u.grabTime<=1e-6){
    const branch=u.phase===2?this.fanHit(u,player,this.fanPoints(u)):(Math.hypot(player.position.x-u.grabEnd.x,player.position.z-u.grabEnd.z)<=BOSS_DODGE_RADIUS?0:-1);u.grabBranch=Math.max(0,branch);
    const reachable=branch>=0&&dist<BOSS_RANGE+.2&&this.see(u,player);this.fanWarnRoot.visible=false;
    if(reachable&&player.shieldRemaining<=0){player.grabbed=true;u.grabPhase='hold';u.grabTime=.55;this.onGrab(true);}
    else {if(reachable&&player.shieldRemaining>0)this.onDamage(30);u.grabPhase='retract';u.grabTime=.38;}
   }
  }else if(u.grabPhase==='hold'){
   // Pull the caught avatar through the same swept collision path used for motion.
   const dx=u.x-player.position.x,dz=u.z-player.position.z,near=Math.hypot(dx,dz);
   if(near>2.25&&typeof player.axisMove==='function'){const step=Math.min(near-2.25,Math.min(dt,u.grabTime)*7.5);player.axisMove('x',dx/near*step);player.axisMove('z',dz/near*step);}
   this.chainPose(u,player,1);u.grabTime=Math.max(0,u.grabTime-dt);
   if(u.grabTime<=1e-6){player.grabbed=false;this.onDamage(30);player.knock(player.position.x-u.x,player.position.z-u.z,Math.min(22,(u.cfg.knockSpeed||11)*1.25));this.onGrab(false);u.grabPhase='retract';u.grabTime=.38;}
  }else if(u.grabPhase==='retract'){u.grabTime=Math.max(0,u.grabTime-dt);this.chainPose(u,player,u.grabTime/.38,true);if(u.grabTime<=1e-6){u.grabPhase='none';this.chainRoot.visible=false;this.hideFan();this.onGrab(false);}}
 }

 update(dt,player){
  this.time+=dt;if(this.time>=this.nextGrid){this.field(player);if(this.boss?.alive)this.field(player,true);this.nextGrid=this.time+.45}
  for(const u of this.units){
   if(u.heavyFX)stepHeavyPlates(u,dt);
   if(!u.alive){u.dead-=dt;if(u.type==='boss'){const progress=clamp(1-u.dead/BOSS_DEATH_FX,0,1);u.group.position.y=-.32*progress;u.group.rotation.z=.18*Math.sin(Math.PI*progress);u.group.scale.setScalar(u.size*Math.max(.08,1-smooth(progress)));u.optic.emissiveIntensity=Math.max(0,2*(1-progress));}else this.collapseWalker(u);continue;}
   const dist=Math.hypot(player.position.x-u.x,player.position.z-u.z),visible=this.see(u,player);
   if(u.type==='boss'){if(u.hp<=u.maxHp/2&&u.phase===1){u.phase=2;u.speed=3.15*u.cfg.bossMove;u.flash.color.setHex(0x482a37);u.cool=Math.min(u.cool,.7);this.onTelegraph('АРХИТЕКТОР: ФАЗА 2 — ТРИ ЩУПАЛЬЦА И ТРОЙНОЙ ИМПУЛЬС!');}if(u.slamPhase==='none')this.bossAttack(u,player,dt,dist,visible);else u.grabCooldown=Math.max(0,u.grabCooldown-dt);this.bossSlam(u,player,dt,dist);}
   const oldX=u.x,oldZ=u.z;
   const hopping=Boolean(u.heavyFX?.hop&&stepHeavyHop(u,player,this,dt,visible,dist));
   if(!hopping&&(u.type!=='boss'||(u.grabPhase==='none'&&u.slamPhase==='none')))this.walk(u,player,dt,visible,dist);
   if(u.type!=='boss'){
    const dx=u.x-oldX,dz=u.z-oldZ,travel=Math.hypot(dx,dz),g=GAIT_PROFILES[u.type]||GAIT_PROFILES.normal,blend=1-Math.exp(-12*dt);
    u.animCycle=(u.animCycle+travel/(g.stride*u.size))%1;
    u.animMove+=(Math.min(1,travel/Math.max(.001,dt*u.speed*.93))-u.animMove)*blend;
    u.animVX+=(dx/Math.max(.001,dt)-u.animVX)*blend;u.animVZ+=(dz/Math.max(.001,dt)-u.animVZ)*blend;u.animVisible=visible;
   }
   if(hopping){u.telegraph=0;u.cool=Math.max(u.cool,.65);}
   else if(u.telegraph>0){u.telegraph=Math.max(0,u.telegraph-dt);if(!visible||(u.type==='boss'&&(u.grabPhase!=='none'||u.slamPhase!=='none'))){u.telegraph=0;u.cool=.75;}else if(u.telegraph===0){this.fire(u,player);u.cool=(u.type==='boss'?(u.phase===2?1.65:2.0):(this.mode==='campaign'?2.65:1.95)+(u.id%4)*.35)*u.cfg.cadence;}}
   else{u.cool=Math.max(0,u.cool-dt);if(u.cool===0&&visible&&dist<19&&(u.type!=='boss'||(u.grabPhase==='none'&&u.slamPhase==='none')))u.telegraph=TELEGRAPH;}
   this.animate(u,dt,player);
  }
  this.deathFx(dt);this.walkerDeathFx(dt);this.slamFX(dt);this.projectilesTick(dt,player);this.units=this.units.filter(u=>{if(!u.alive&&u.dead<=0){this.remove(u);return false;}return true;});
 }
 raycast(origin,direction,max){const ray=new THREE.Ray(origin,direction),p=new THREE.Vector3();let best=null;
  for(const u of this.units){if(!u.alive)continue;const sphere=new THREE.Sphere(new THREE.Vector3(u.x,.79*u.size+(u.slamY||0),u.z),.85*u.size);if(!ray.intersectSphere(sphere,p))continue;const d=origin.distanceTo(p);if(d<max&&(!best||d<best.distance))best={target:u,distance:d};}
  return best;
 }
 hit(u,amount=1){if(!u?.alive||!Number.isSafeInteger(amount)||amount<1||amount>8)return;u.hp=Math.max(0,u.hp-amount);if(u.heavyFX)damageHeavyPlates(u,this.scene,this.reducedMotion());u.hit=.14;if(u.type!=='boss')u.visualImpact=1;if(u.hp<=0){if(u.heavyFX)cancelHeavyHop(u);u.hp=0;u.alive=false;u.deathLength=u.type==='boss'?BOSS_DEATH_FX:WALKER_DEATH_FX;u.dead=u.deathLength;if(u===this.boss)this.startBossDeath(u);else this.startWalkerDeath(u);this.onKill(u);}}
}
