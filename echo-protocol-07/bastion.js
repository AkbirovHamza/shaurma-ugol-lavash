import * as THREE from 'three';
const RADIUS=1.65, WINDUP=.80, AIR=.52, RECOVER=.47, APEX=1.08, PLATE_TIME=.67;
const ringGeo=new THREE.RingGeometry(RADIUS-.08,RADIUS,40);
const ringMat=new THREE.MeshBasicMaterial({color:0xffbd66,transparent:true,opacity:.91,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
const squeeze=x=>Math.max(0,Math.min(1,x)), smooth=x=>x*x*(3-2*x);
const rayFrom=new THREE.Vector3(),rayDir=new THREE.Vector3();
export function makeHeavyFX(u,scene,campaign){
 const holder=new THREE.Group();holder.name='Bastion reusable warning and loose panels';scene.add(holder);
 const plates=u.heavyPlates.map((mesh,i)=>({mesh,side:i?1:-1,phase:'mounted',t:0,origin:new THREE.Vector3(),dir:new THREE.Vector3(),spin:0}));
 let hop=null;if(campaign){const marker=new THREE.Mesh(ringGeo,ringMat);marker.name='Bastion single-hop landing marker';marker.rotation.x=-Math.PI/2;marker.visible=false;holder.add(marker);
 hop={marker,used:false,phase:'ready',t:0,sx:0,sz:0,ex:0,ez:0,headX:0,headZ:1};}return{plates,hop,holder,wait:0};
}
export function damageHeavyPlates(u,scene,reduced){
 const parts=u.heavyFX.plates,loss=Math.min(2,u.maxHp-u.hp);u.group.updateWorldMatrix(true,true);
 for(let i=0;i<loss;i++){const p=parts[i];if(p.phase!=='mounted')continue;
  p.mesh.getWorldPosition(p.origin);u.group.getWorldQuaternion(p.mesh.userData.dropQuat||(p.mesh.userData.dropQuat=new THREE.Quaternion()));
  p.dir.set(p.side,0,-.12).applyQuaternion(p.mesh.userData.dropQuat);p.dir.y=0;p.dir.normalize();
  u.heavyFX.holder.attach(p.mesh);p.startQ=p.mesh.quaternion.clone();p.startScale=p.mesh.scale.clone();p.phase='fall';p.t=0;p.reduced=reduced;
 }
}
export function stepHeavyPlates(u,dt){
 for(const p of u.heavyFX.plates){if(p.phase!=='fall')continue;
  p.t=Math.min(1,p.t+dt/PLATE_TIME);const t=p.t,reach=(p.reduced?.32:.93)*(1-(1-t)*(1-t));
  p.mesh.position.copy(p.origin).addScaledVector(p.dir,reach);p.mesh.position.y=(1-t)*p.origin.y+t*.065+(p.reduced?.09:.38)*Math.sin(Math.PI*t);
  p.mesh.quaternion.copy(p.startQ);p.mesh.rotateZ(p.side*t*(p.reduced?.36:2.1));p.mesh.rotateX(t*(p.reduced?.17:1.75));
  p.mesh.scale.copy(p.startScale).multiplyScalar(1-.94*smooth(squeeze((t-.63)/.37)));
  if(t===1){p.phase='gone';p.mesh.removeFromParent();}
 }
}
export function cancelHeavyHop(u){const h=u.heavyFX?.hop;if(h){h.phase='done';h.marker.visible=false;u.slamY=0;}}
export function releaseHeavyFX(u){const fx=u.heavyFX;fx.holder.removeFromParent();if(fx.hop)fx.hop.marker.removeFromParent();for(const p of fx.plates)p.mesh.removeFromParent();}
// One committed, dodgeable body-check in Campaign only. The locked floor marker and
// the actual push use exactly RADIUS. No HP callback and no hit through cover.
export function stepHeavyHop(u,p,robots,dt,visible,dist){
 const fx=u.heavyFX,h=fx.hop;if(!h||h.phase==='done')return false;
 if(h.phase==='ready'){
  if(!visible||u.telegraph>0||p.grabbed||p.position.y>.85||dist<2.1||dist>6.35)return false;
  fx.wait=Math.max(0,fx.wait-dt);if(fx.wait>0)return false;fx.wait=.3;
  const dx=(p.position.x-u.x)/dist,dz=(p.position.z-u.z)/dist,reach=Math.min(5.4,dist-.48);
  const steps=Math.ceil(reach/.30);for(let i=0;i<=steps;i++){const q=i/steps,x=u.x+reach*q*dx,z=u.z+reach*q*dz;
   if(robots.arena.blocked(x,z,u.radius,0,1.67+APEX*Math.sin(Math.PI*q)))return false;}
  const ex=u.x+dx*reach,ez=u.z+dz*reach;
  if(robots.units.some(other=>other!==u&&other.alive&&Math.hypot(ex-other.x,ez-other.z)<u.radius+other.radius))return false;
  h.used=true;h.phase='windup';h.t=0;h.sx=u.x;h.sz=u.z;h.ex=ex;h.ez=ez;h.headX=dx;h.headZ=dz;
  h.marker.position.set(ex,.098,ez);h.marker.visible=true;u.telegraph=0;robots.onTelegraph('БАСТИОН · отойдите из янтарного кольца');
  return true;
 }
 h.t+=dt;
 if(h.phase==='windup'){if(h.t>=WINDUP-1e-8){h.phase='air';h.t=0;}return true;}
 if(h.phase==='air'){
  const t=squeeze(h.t/AIR),k=smooth(t);u.x=h.sx+(h.ex-h.sx)*k;u.z=h.sz+(h.ez-h.sz)*k;u.slamY=APEX*Math.sin(Math.PI*t);
  if(t>=1-1e-8){u.x=h.ex;u.z=h.ez;u.slamY=0;h.marker.visible=false;h.phase='recovery';h.t=0;
   const x=p.position.x-u.x,z=p.position.z-u.z,d=Math.hypot(x,z);
   rayFrom.set(u.x,.85,u.z);rayDir.set(x,0,z);if(d>.001)rayDir.multiplyScalar(1/d);
   const clear=d<.001||robots.arena.blockDistance(rayFrom,rayDir,d+.03)>=d-.02;
   if(clear&&!p.grabbed&&p.shieldRemaining<=0&&p.health>0&&p.position.y<1.0&&d<=RADIUS){
    p.knock(d>.01?x:h.headX,d>.01?z:h.headZ,5.6);
   }
  }return true;
 }
 if(h.phase==='recovery'){if(h.t>=RECOVER-1e-8)h.phase='done';return true;}return false;
}
