// Footfalls are a non-gameplay read of actual locomotion and supporting surface.
// No edits to player physics, collision, velocity or input.
import {PLAYER_RADIUS} from './player.js';

// Match the actual flush metal pad, walkway, shuttle ramp and kiosk-floor
// meshes in arena.js. Their rendered tops are slightly above y=0 while the
// existing physics deliberately treats all flush surfaces as ground.
export const FLUSH_METAL_REGIONS=Object.freeze([
 Object.freeze({name:'landing pad and ship deck',minX:-7.5,maxX:7.5,minZ:12.15,maxZ:22.65}),
 Object.freeze({name:'central metal walkway',minX:-4.5,maxX:4.5,minZ:-18,maxZ:6}),
 Object.freeze({name:'shuttle ramp',minX:-2.7,maxX:2.7,minZ:11.45,maxZ:14.45}),
 Object.freeze({name:'right module interior floor',minX:18.89,maxX:21.11,minZ:-.36,maxZ:4.36})
]);
const METAL_SUPPORTS=new Set(['crate','relay-plinth','reactor','module','shuttle-wall','shuttle-rear','crosshair-room']);
const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
function hasIntent(player){
 // Production Player.keys is a Set. Allow a velocity-only adapter when a
 // caller provides no input model, but never play from grabbed body motion.
 if(player?.keys&&typeof player.keys.has==='function')return [...movement].some(k=>player.keys.has(k));
 return Math.hypot(player?.velocity?.x||0,player?.velocity?.z||0)>.40;
}
function inside(p,r){return p.x>=r.minX&&p.x<=r.maxX&&p.z>=r.minZ&&p.z<=r.maxZ;}
function overlaps(player,o){
 if(typeof player.overlap==='function')return player.overlap(o);
 const p=player.position,r=PLAYER_RADIUS;
 return p.x+r>o.minX+.0001&&p.x-r<o.maxX-.0001&&p.z+r>o.minZ+.0001&&p.z-r<o.maxZ-.0001;
}
/** 'metal'|'lunar'|'mars'|null, only when actual grounded support is verified. */
export function supportSurface(arena,player){
 const p=player?.position;
 if(!p||!player.grounded||player.grabbed||![p.x,p.y,p.z].every(Number.isFinite))return null;
 if(typeof arena?.footstepSurface==='function'){
  const type=arena.footstepSurface(p,true);
  return type==='metal'||type==='lunar'||type==='mars'?type:null;
 }
 // Resolve obstacle tops first. A crate's x/z footprint alone never counts:
 // the player's actual foot y must match the collision support height.
 if(p.y>.055){
  let support=null;
  for(const o of arena?.obstacles||[]){
   if(!Number.isFinite(o.maxY)||Math.abs(o.maxY-p.y)>.045||!overlaps(player,o))continue;
   if(!support||o.maxY>support.maxY)support=o;
  }
  if(!support)return null;
  if(support.surface==='metal'||METAL_SUPPORTS.has(support.id)||String(support.id||'').includes('module'))return 'metal';
  return support.surface==='lunar'?'lunar':null;
 }
 if(Math.abs(p.y)>.055)return null;
 return FLUSH_METAL_REGIONS.some(r=>inside(p,r))?'metal':'lunar';
}
export class Footsteps{
 constructor(arena,audio){this.arena=arena;this.audio=audio;this.reset();}
 reset(){this.last=null;this.distance=0;this.moving=false;this.airTime=0;this.side=-1;this.since=1;this.audio?.stopFootsteps?.();}
 emit(surface,player,landing=false){
  if(this.audio?.muted||!surface)return false;
  this.side=-this.side;this.since=0;
  this.audio?.footstep?.(surface,{sprint:!!player.sprinting,landing,side:this.side});
  return true;
 }
 update(dt,player){
  const pos=player?.position;
  if(!pos||![pos.x,pos.y,pos.z].every(Number.isFinite)){this.reset();return;}
  dt=Number.isFinite(dt)?Math.max(0,Math.min(.10,dt)):0;
  const prev=this.last;this.last={x:pos.x,y:pos.y,z:pos.z,grounded:!!player.grounded,grabbed:!!player.grabbed};
  if(this.audio?.muted||player.grabbed){this.distance=0;this.moving=false;this.airTime=0;this.since=1;return;}
  if(!prev||dt<=0){this.distance=0;this.moving=false;this.airTime=0;return;}
  this.since+=dt;
  const dx=pos.x-prev.x,dz=pos.z-prev.z,travel=Math.hypot(dx,dz);
  // Reset on teleport/restart/long discontinuity rather than playing a burst
  // of accumulated steps. The cap is well beyond any one actual game frame.
  if(travel>1.8||Math.abs(pos.y-prev.y)>2.0){this.distance=0;this.moving=false;this.airTime=0;return;}
  const surface=supportSurface(this.arena,player);
  if(!surface){this.distance=0;this.moving=false;if(!player.grounded&&!player.grabbed)this.airTime+=dt;else this.airTime=0;return;}
  if(!prev.grounded&&this.airTime>=.075&&!prev.grabbed){
   this.airTime=0;this.distance=0;this.moving=false;
   if(this.since>=.12)this.emit(surface,player,true);
   return;
  }
  this.airTime=0;
  const speed=travel/Math.max(dt,.001);
  if(!hasIntent(player)||speed<.34||travel<.002){this.distance=0;this.moving=false;return;}
  if(!this.moving){this.moving=true;this.distance=0;}
  this.distance+=travel;
  // Natural travel-based cadence, faster at sprint speed; at most one step
  // per actual frame, no catch-up on pause/slow frames.
  const stride=player.sprinting?2.36:2.12;
  const threshold=this.since>=.60?Math.min(stride,.52):stride;
  if(this.since>=.145&&this.distance>=threshold){
   this.distance=0;this.emit(surface,player,false);
  }
 }
}

