import * as THREE from 'three';
import {createSeleneTransportExterior,decorateSeleneHatchLeaf} from './selene-transport-art.js';
import {createLandedCraftHighArt} from './mars-cabin-art.js';
import {pointingGlove} from './airlock-keypad.js';

// The same decorative 1:1 fictional exterior as landing. All measurements
// below are scene/game art units; no actual flight-system simulation.
export const BOARD_POINT=Object.freeze({x:15,y:.09,z:-45.70});
const CENTER_Z=-52,CENTER_X=15,HATCH_Z=4.45,OPEN_TIME=1.38,LAUNCH_TIME=2.42;
const BOX=new THREE.BoxGeometry(1,1,1);
const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;
const P=new THREE.Vector3(),Q=new THREE.Quaternion();
function material(color,metalness=.5,roughness=.65){return new THREE.MeshStandardMaterial({color,metalness,roughness});}
function glow(color,intensity=.9){return new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.48});}
function box(root,m,x,y,z,w,h,d){const o=new THREE.Mesh(BOX,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;root.add(o);return o;}
function sign(root,text,x,y,z,w,h,tint='#d4eced'){
 const cv=document.createElement('canvas');cv.width=768;cv.height=132;const c=cv.getContext('2d');c.fillStyle='#13262f';c.fillRect(0,0,768,132);c.strokeStyle='#6d9ba4';c.lineWidth=4;c.strokeRect(4,4,760,124);c.textAlign='center';c.textBaseline='middle';c.font='bold 54px monospace';c.fillStyle=tint;c.fillText(text,384,66);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false}));o.position.set(x,y,z);root.add(o);return o;
}
function makeCollider(x,y,z,w,h,d,id,walkable=false){const a={id,walkable,surface:'metal',minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2,box:new THREE.Box3()};syncBox(a);return a;}
function syncBox(a){a.box.min.set(a.minX,a.minY,a.minZ);a.box.max.set(a.maxX,a.maxY,a.maxZ);}
export class SeleneBoarding{
 constructor(parent,materials,colliders){
  this.root=new THREE.Group();this.root.name='SELENE-07 actual playable 1:1 transport';parent.add(this.root);
  const a=createSeleneTransportExterior({closedHatch:false});a.rotation.y=Math.PI;a.scale.setScalar(1);this.root.add(a);this.appearance=a;
  const local=new THREE.Box3().setFromObject(a,true);this.root.position.set(CENTER_X,.134-local.min.y,CENTER_Z);
  const y0=this.root.position.y;this.colliders=colliders;this.baseY=y0;
  const M=this.M={wall:materials.wall,steel:materials.steel,black:materials.dark,white:materials.white,deck:materials.floor,amber:materials.amber,cyan:materials.cyan,cloth:material(0x303e47,.10,.95),red:glow(0xf47742,1.30),green:glow(0x6ff5ce,1.15),screen:material(0x193740,.35,.32)};
  const add=(x,y,z,w,h,d,id,walkable=false)=>{const a=makeCollider(CENTER_X+x,y0+y,CENTER_Z+z,w,h,d,id,walkable);colliders.push(a);return a;};
  const solid=(m,x,y,z,w,h,d,id,walkable=false)=>{const o=box(this.root,m,x,y,z,w,h,d);add(x,y,z,w,h,d,id,walkable);return o;};
  // Walkable interior and actual surrounding shell, not one invisible cuboid.
  solid(M.deck,0,.075,.05,5.90,.15,8.70,'selene-cabin-deck',true);
  solid(M.wall,0,3.54,.02,6.45,.40,8.85,'selene-cabin-ceiling');
  solid(M.wall,0,1.67,-4.22,5.68,3.30,.42,'selene-cabin-front');
  add(0,1.80,-4.65,5.15,3.58,.72,'selene-nose');add(0,1.83,-5.10,2.22,2.60,.36,'selene-nose-tip');
  solid(M.white,0,3.22,HATCH_Z-.03,5.96,.43,.65,'selene-cabin-header');
  for(const s of [-1,1]){
   solid(M.wall,s*3.03,1.64,.02,.66,3.28,8.8,'selene-cabin-side');
   add(s*3.70,1.58,-.10,1.41,2.63,8.1,'selene-outer-hull');
   add(s*4.38,.94,-.90,1.31,1.0,6.5,'selene-side-pod');
   add(s*5.0,1.68,-.65,2.65,.42,4.4,'selene-swept-panel');
   for(let j=0;j<5;j++){
    const z=3.45-j*1.65;
    box(this.root,M.black,s*2.67,1.55,z,.15,2.37,1.42);box(this.root,M.steel,s*2.56,1.52,z,.13,1.72,1.25);
    box(this.root,M.wall,s*2.49,1.52,z,.04,1.51,1.09);box(this.root,M.cyan,s*2.46,2.12,z,.035,.075,.96);
    box(this.root,M.steel,s*2.62,2.92,z,.20,.22,.85);box(this.root,M.amber,s*2.53,.39,z,.025,.11,.45);
   }
   for(const z of [-2.85,-.50]){
    box(this.root,M.black,s*1.96,.37,z,.71,.50,.70);
    solid(M.cloth,s*1.96,.69,z,.84,.21,.76,'selene-seat',true);
    solid(M.cloth,s*1.96,1.10,z-.38,.79,.79,.18,'selene-seat-back');
    box(this.root,M.steel,s*2.36,.98,z,.08,.105,.60);box(this.root,M.steel,s*1.55,.98,z,.08,.105,.60);
   }
   box(this.root,M.cyan,s*1.94,3.315,.05,.058,.035,8.10);
   box(this.root,M.amber,s*1.18,.158,.05,.05,.014,7.90);
  }
  for(const z of [-3.34,-1.68,0,1.68,3.34]){
   box(this.root,M.steel,0,3.32,z,5.75,.28,.14);
   box(this.root,M.cyan,0,3.17,z,2.65,.03,.075);
   box(this.root,M.black,0,.158,z,4.6,.01,.05);
  }
  sign(this.root,'SELENE 07  /  ТРАНЗИТ',0,2.71,-4.0,4.25,.42);
  sign(this.root,'ВЫХОД  /  ШЛЮЗ',0,3.18,4.21,2.9,.26).rotation.y=Math.PI;
  const fill=new THREE.PointLight(0xbde9fa,18,11,2);fill.position.set(0,2.70,1.8);this.root.add(fill);
  const fill2=new THREE.PointLight(0xc5eaff,15,10,2);fill2.position.set(0,2.77,-2.3);this.root.add(fill2);
  // Four physical segmented leaves from the EXACT common cosmetic factory.
  this.leaves=[];
  for(const side of [-1,1])for(const i of [0,1]){
   const cx=side*(.675+i*1.35),leaf=new THREE.Group();this.root.add(leaf);leaf.rotation.y=Math.PI;const art=decorateSeleneHatchLeaf(leaf,side,i);
   const collider=add(cx,1.575,HATCH_Z,1.38,2.85,.29,'selene-hatch');
   this.leaves.push({cx,side,i,leaf,collider,...art});
  }
  // Deck top .15 inside. Retractable two-level ramp reduces each step to
  // ≤ .20 so an avatar can enter from the original hangar without jumping.
  this.ramp=[];for(let i=0;i<2;i++){
   const height=.07,top=(i===0?.285:.190)-this.baseY,mesh=box(this.root,M.deck,0,top-height*.5,4.4,5.3,height,.001),c=add(0,top-height*.5,4.4,5.3,height,.001,'selene-ramp',true);
   this.ramp.push({mesh,collider:c,height,top});
  }
  // The actual console, a prominent fictional button. Face is visible from
  // the aisle; activation is deliberately just one local story E action.
  solid(M.black,0,.66,-3.22,1.72,1.32,.68,'selene-launch-console');
  box(this.root,M.steel,0,1.38,-3.23,1.86,.20,.75);box(this.root,M.screen,0,1.41,-3.03,1.48,.57,.15);
  sign(this.root,'ЗАПУСК',0,1.68,-2.927,1.38,.25,'#fce5aa');
  box(this.root,M.black,0,1.32,-2.91,.54,.35,.12);
  this.button=box(this.root,M.red,0,1.32,-2.825,.36,.25,.082);
  this.buttonCenter=new THREE.Vector3(0,1.32,-2.775);
  for(const side of [-1,1]){box(this.root,M.cyan,side*.58,1.40,-2.935,.19,.075,.035);box(this.root,M.steel,side*.59,1.25,-2.935,.22,.066,.028);}
  this.hand=pointingGlove(this.root);this.hand.visible=false;
  this.savedEye=new THREE.Vector3();this.savedQ=new THREE.Quaternion();this.closeEye=new THREE.Vector3();this.closeQ=new THREE.Quaternion();this.buttonWorld=new THREE.Vector3();this.fov=72;
  this.phase='closed';this.progress=0;this.elapsed=0;this.launching=false;this.pressed=false;this.high=null;
  const marker=new THREE.Mesh(new THREE.RingGeometry(.48,.59,40),new THREE.MeshBasicMaterial({color:0x8cf5de,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));marker.rotation.x=-Math.PI/2;marker.position.set(BOARD_POINT.x,.106,BOARD_POINT.z);parent.add(marker);this.marker=marker;
  this.reset();
 }
 setQuality(tier){if(tier==='high'&&!this.high){
   // Shared landed High material/art in its original absolute cabin coordinates,
   // rotated to the same rear-facing lunar transport. Collision shell is fixed.
   const mount=new THREE.Group();mount.rotation.y=Math.PI;mount.position.z=17.4;this.root.add(mount);this.high=createLandedCraftHighArt({craft:mount});
  }this.high?.setVisible(tier==='high');}
 setHatch(amount){const p=this.progress=clamp(amount);for(const q of this.leaves){
  const f=q.i===1?ease(p/.75):ease((p-.11)/.89),end=q.side*(3.44+q.i*.055),x=mix(q.cx,end,f),z=HATCH_Z-(q.i===1?.10:.38)*ease(p/.18),y=1.575+this.baseY,o=q.collider;
  q.leaf.position.set(x,1.575,z);q.lamp.material=p>.98?q.openMaterial:q.closedMaterial;
  o.minX=CENTER_X+x-.69;o.maxX=CENTER_X+x+.69;o.minY=y-1.425;o.maxY=y+1.425;o.minZ=CENTER_Z+z-.145;o.maxZ=CENTER_Z+z+.145;syncBox(o);
 }
 const total=2.58*ease(p);for(let i=0;i<2;i++){
  const q=this.ramp[i],l=Math.max(0,Math.min(total-1.29*i,1.29)),z=4.325+1.29*i+l*.5;const vis=l>.018;
  q.mesh.visible=vis;q.mesh.scale.z=Math.max(.001,l);q.mesh.position.z=z;
  const c=q.collider;c.minZ=CENTER_Z+z-l*.5;c.maxZ=CENTER_Z+z+l*.5;c.minY=vis?this.baseY+q.top-q.height:-10;c.maxY=vis?this.baseY+q.top:-10;syncBox(c);
 }
 this.marker.visible=p<.98&&!this.launching;
 }
 supportMovingRamp(player){if(!player.grounded)return;const p=player.position;if(this.ramp.some(q=>q.mesh.visible&&q.collider.maxY>p.y+.0002&&q.collider.maxY-p.y<=.20&&player.overlap(q.collider)))player.tryStep(p.x,p.z);}
 get opening(){return this.phase==='opening';}
 get motor(){return this.phase==='opening'||this.phase==='closing'&&this.elapsed>=.75&&this.progress>0;}
 get open(){return this.phase==='open';}
 nearDoor(p){return this.phase==='closed'&&Math.hypot(p.x-BOARD_POINT.x,p.z-BOARD_POINT.z)<1.70&&Math.abs(p.y-BOARD_POINT.y)<.45;}
 inside(p){return Math.abs(p.x-CENTER_X)<2.55&&p.z>=CENTER_Z-3.1&&p.z<=CENTER_Z+3.68&&Math.abs(p.y-(this.baseY+.15))<.55;}
 nearLaunch(p){return this.open&&this.inside(p)&&Math.hypot(p.x-CENTER_X,p.z-(CENTER_Z-2.45))<1.38;}
 openDoor(){if(this.phase!=='closed')return false;this.phase='opening';this.elapsed=0;return true;}
 tickDoor(dt,reduced=false){if(!this.opening)return false;this.elapsed+=dt;this.setHatch(this.elapsed/(reduced?.35:OPEN_TIME));if(this.progress>=1){this.phase='open';this.marker.visible=false;}return true;}
 beginLaunch(camera){if(!this.open||this.launching)return false;this.launching=true;this.elapsed=0;this.pressed=false;this.phase='closing';this.savedEye.copy(camera.position);this.savedQ.copy(camera.quaternion);this.fov=camera.fov;
  this.buttonWorld.copy(this.buttonCenter);this.root.localToWorld(this.buttonWorld);
  this.closeEye.copy(this.buttonWorld).add(new THREE.Vector3(-.32,.40,1.10));this.closeQ.setFromRotationMatrix(new THREE.Matrix4().lookAt(this.closeEye,this.buttonWorld,new THREE.Vector3(0,1,0)));return true;}
 tickLaunch(dt,camera,reduced=false){
  if(!this.launching)return {done:false,pressed:false,fade:0};this.elapsed+=dt;const t=this.elapsed;
  const press=ease((t-.49)/.19)*(1-ease((t-.78)/.17)),view=ease(t/.42)*(1-ease((t-1.04)/.48));
  camera.position.copy(this.savedEye).lerp(this.closeEye,view);camera.quaternion.copy(this.savedQ).slerp(this.closeQ,view);
  camera.fov=mix(this.fov,58,view);camera.updateProjectionMatrix();this.hand.visible=!reduced&&t>.25&&t<1.05;
  this.hand.position.copy(this.buttonCenter);this.hand.position.z+=.17*(1-press);this.hand.position.x+=.12*(1-ease(t/.48));this.hand.position.y-=.10*(1-ease(t/.48));
  for(const m of this.hand.userData.flexMeshes)m.morphTargetInfluences[0]=press;
  this.button.position.z=-2.825-.031*press;const pressed=!this.pressed&&t>=.66;if(pressed){this.pressed=true;this.button.material=this.M.green;}
  this.setHatch(1-ease((t-.75)/1.44));
  if(t>1.45&&!reduced){const q=ease((t-1.45)/.42);camera.position.y+=Math.sin(t*35)*.019*q;camera.rotateZ(Math.sin(t*28)*.006*q);}
  const fade=ease((t-1.77)/.58);if(t>=LAUNCH_TIME){this.setHatch(0);this.hand.visible=false;this.phase='sealed';this.launching=false;return {done:true,pressed,fade:1};}return {done:false,pressed,fade};
 }
 updateMarker(t){if(this.marker.visible)this.marker.material.opacity=.76+.16*Math.sin(t*3);}
 reset(){this.phase='closed';this.elapsed=0;this.launching=false;this.pressed=false;this.hand.visible=false;this.button.material=this.M.red;this.button.position.z=-2.825;this.setHatch(0);}
}
