import * as THREE from 'three';
import {BOUNDS,SPAWN} from './arena.js';
export const PLAYER_RADIUS=.43,PLAYER_HEIGHT=1.69,GRAVITY=18.0,WALK=5.1,SPRINT=8.2,JUMP=6.9;
const moveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyR','KeyQ']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const CONTACT=1e-4,STEP_HEIGHT=.20,MAX_SWEEP=PLAYER_RADIUS*.45;
export class Player{
 constructor(camera,arena){this.camera=camera;this.arena=arena;this.position=new THREE.Vector3();this.velocity=new THREE.Vector3();this.impulse=new THREE.Vector2();this.keys=new Set();this.yaw=0;this.pitch=0;this.active=false;this.jumpQueued=false;this.reset();}
 reset(){this.position.set(SPAWN.x,this.arena.spawnFloor??SPAWN.y,SPAWN.z);this.velocity.set(0,0,0);this.impulse.set(0,0);this.yaw=0;this.pitch=0;this.bob=0;this.airborneGravity=GRAVITY;this.landingAge=1;this.grounded=true;this.health=100;this.shieldCd=0;this.shieldRemaining=0;this.grabbed=false;this.sprinting=false;this.keys.clear();this.jumpQueued=false;this.camera.fov=72;this.camera.updateProjectionMatrix();this.syncCamera(0);}
 bind(canvas,isPlaying,action){
  document.addEventListener('keydown',e=>{if(!isPlaying()||document.pointerLockElement!==canvas)return;if(moveKeys.has(e.code))e.preventDefault();if(!e.repeat){if(e.code==='Space')this.jumpQueued=true;else if(e.code==='KeyR'||e.code==='KeyQ')action(e.code);}this.keys.add(e.code);});
  document.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='Space')this.jumpQueued=false;});
  document.addEventListener('mousemove',e=>{if(!isPlaying()||document.pointerLockElement!==canvas)return;this.yaw-=e.movementX*.00235;this.pitch=clamp(this.pitch-e.movementY*.00235,-1.47,1.47);});
 }
 clearInput(){this.keys.clear();this.jumpQueued=false;this.velocity.x=0;this.velocity.z=0;this.sprinting=false;}
 activateShield(){if(this.shieldCd>0||this.grabbed)return false;this.shieldRemaining=2.65;this.shieldCd=14;return true;}
 hurt(amount){if(this.shieldRemaining>0)return 'shield';this.health=Math.max(0,this.health-amount);return 'hit';}
 knock(x,z,speed=9.6){const len=Math.hypot(x,z)||1;this.impulse.set(x/len*speed,z/len*speed);this.velocity.y=Math.max(this.velocity.y,4.0);this.grounded=false;this.grabbed=false;}
 overlap(o,x=this.position.x,z=this.position.z){return x+PLAYER_RADIUS>o.minX+.0001&&x-PLAYER_RADIUS<o.maxX-.0001&&z+PLAYER_RADIUS>o.minZ+.0001&&z-PLAYER_RADIUS<o.maxZ-.0001;}
 groundAt(x=this.position.x,z=this.position.z){return this.arena.groundHeightAt?.(x,z)??0;}
 blockedAt(x,z,foot=this.position.y){return foot<this.groundAt(x,z)-CONTACT||(this.arena.playerBlocked||this.arena.blocked).call(this.arena,x,z,PLAYER_RADIUS,foot,PLAYER_HEIGHT);}
 tryStep(x,z){
  const p=this.position;if(!this.grounded||this.velocity.y>CONTACT)return false;
  let top=p.y;const terrain=this.groundAt(x,z);if(terrain>top&&terrain-p.y<=STEP_HEIGHT+CONTACT)top=terrain;
  for(const o of this.arena.obstacles){if(o.walkable&&o.maxY>top&&o.maxY-p.y<=STEP_HEIGHT+CONTACT&&this.overlap(o,x,z))top=o.maxY;}
  if(top<=p.y+CONTACT||this.blockedAt(p.x,p.z,top)||this.blockedAt(x,z,top))return false;
  // A low riser may be stepped onto only if the head has clearance throughout.
  for(const o of this.arena.obstacles)if(this.overlap(o)&&o.minY>=p.y+PLAYER_HEIGHT-CONTACT&&o.minY<top+PLAYER_HEIGHT-CONTACT)return false;
  p.y=top;this.velocity.y=0;return true;
 }
 axisMove(axis,amount){
  if(!amount)return;const p=this.position,bounds=this.arena.getBounds?.()??BOUNDS,lo=axis==='x'?bounds.minX+PLAYER_RADIUS:bounds.minZ+PLAYER_RADIUS,hi=axis==='x'?bounds.maxX-PLAYER_RADIUS:bounds.maxZ-PLAYER_RADIUS;
  // Sweep in pieces shorter than the player's radius. Testing only the end
  // point can miss a thin wall on fast impulses or frames near the step cap.
  const pieces=Math.max(1,Math.ceil(Math.abs(amount)/MAX_SWEEP)),part=amount/pieces;
  for(let n=0;n<pieces;n++){
   const old=p[axis],v=clamp(old+part,lo,hi),x=axis==='x'?v:p.x,z=axis==='z'?v:p.z;
   if(!this.blockedAt(x,z)||this.tryStep(x,z)){p[axis]=v;continue;}
   let a=old,b=v;for(let i=0;i<10;i++){const m=(a+b)/2,xx=axis==='x'?m:p.x,zz=axis==='z'?m:p.z;if(this.blockedAt(xx,zz))b=m;else a=m;}p[axis]=a;
   if(axis==='x')this.impulse.x=0;else this.impulse.y=0;
   break;
  }
 }
 jumpGravity(){return this.arena.jumpProfile?.(this.position)?.gravityScale===.5?GRAVITY*.5:GRAVITY;}
 moveVertical(sub){
  const p=this.position,prev=p.y,wasGrounded=this.grounded;if(wasGrounded)this.airborneGravity=this.jumpGravity();this.velocity.y-=(this.airborneGravity??GRAVITY)*sub;
  const next=prev+this.velocity.y*sub;this.grounded=false;
  if(next>prev){
   // Earliest ceiling contact while ascending, with full head clearance.
   let cap=next;
   for(const o of this.arena.obstacles)if(this.overlap(o)&&prev+PLAYER_HEIGHT<=o.minY+CONTACT&&next+PLAYER_HEIGHT>o.minY-CONTACT)cap=Math.min(cap,Math.max(prev,o.minY-PLAYER_HEIGHT-CONTACT));
   p.y=cap;if(cap<next)this.velocity.y=0;
   return;
  }
  // Resolve the highest crossed top, not the last obstacle in array order.
  // This also stabilizes the several overlapping deck plates and crate lids.
  let floor=this.groundAt();
  for(const o of this.arena.obstacles)if(this.overlap(o)&&prev>=o.maxY-CONTACT&&next<=o.maxY+CONTACT)floor=Math.max(floor,o.maxY);
  if(next<=floor+CONTACT){if(!wasGrounded&&this.airborneGravity<GRAVITY&&this.velocity.y<-2&&this.jumpGravity()<GRAVITY)this.landingAge=0;p.y=floor;this.velocity.y=0;this.grounded=true;}else p.y=next;
 }
 update(dt){
  dt=clamp(dt,0,.1);this.shieldCd=Math.max(0,this.shieldCd-dt);this.shieldRemaining=Math.max(0,this.shieldRemaining-dt);
  let forward=(this.keys.has('KeyW')||this.keys.has('ArrowUp')?1:0)-(this.keys.has('KeyS')||this.keys.has('ArrowDown')?1:0),
      right=(this.keys.has('KeyD')||this.keys.has('ArrowRight')?1:0)-(this.keys.has('KeyA')||this.keys.has('ArrowLeft')?1:0);
  if(this.grabbed){forward=right=0;this.jumpQueued=false}
  const move=Math.hypot(forward,right);if(move>1){forward/=move;right/=move}
  this.sprinting=move>0&&!this.grabbed&&(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'));
  const speed=this.sprinting?SPRINT:WALK,cos=Math.cos(this.yaw),sin=Math.sin(this.yaw),tx=(right*cos-forward*sin)*speed,tz=(-forward*cos-right*sin)*speed;
  const smoothing=1-Math.exp(-22*dt);this.velocity.x+=(tx-this.velocity.x)*smoothing;this.velocity.z+=(tz-this.velocity.z)*smoothing;
  if(this.jumpQueued&&this.grounded&&!this.grabbed){this.airborneGravity=this.jumpGravity();this.velocity.y=JUMP;this.grounded=false;}this.jumpQueued=false;
  const steps=Math.max(1,Math.ceil(dt/.025)),sub=dt/steps;
  for(let i=0;i<steps;i++){
   const p=this.position;this.moveVertical(sub);
   this.axisMove('x',(this.velocity.x+this.impulse.x)*sub);this.axisMove('z',(this.velocity.z+this.impulse.y)*sub);
   // Horizontal movement may leave the supporting top. Re-evaluate the
   // grounded state immediately so a player cannot jump off empty space.
   if(this.grounded&&Math.abs(p.y-this.groundAt())>CONTACT&&!this.arena.obstacles.some(o=>Math.abs(p.y-o.maxY)<=CONTACT&&this.overlap(o)))this.grounded=false;
   this.impulse.multiplyScalar(Math.exp(-4.3*sub));
  }
  this.bob+=dt*(this.sprinting?14:9)*Math.min(1,Math.hypot(this.velocity.x,this.velocity.z)/3);this.syncCamera(dt);
 }
 syncCamera(dt){
  const speed=Math.hypot(this.velocity.x,this.velocity.z),motion=this.grounded&&!this.grabbed?Math.min(speed/5,1.35):0;
  const landing=this.jumpGravity()<GRAVITY&&this.landingAge<.26?.065*Math.sin(Math.PI*this.landingAge/.26):0;this.landingAge=Math.min(1,this.landingAge+(dt||0));
  this.camera.position.set(this.position.x,this.position.y+1.62+Math.sin(this.bob)*.026*motion-landing,this.position.z);
  this.camera.rotation.order='YXZ';this.camera.rotation.set(this.pitch,this.yaw,this.grabbed?.045*Math.sin(this.bob*2):0);
  const target=72+(this.sprinting?4:0);if(dt){this.camera.fov+=(target-this.camera.fov)*(1-Math.exp(-7*dt));this.camera.updateProjectionMatrix()}
 }
}
