import * as THREE from 'three';
import {KeypadSequence,KEYPAD_OPEN_AT} from './airlock-keypad.js';

// A scripted fictional scene interaction. The Mars code is authored story
// content, not a real access system. Reuse the established astronaut glove
// and timing; move the very same visible obstacle after acceptance.
export const MARS_AIRLOCK_CODE='5267',MARS_AIRLOCK_TIME=1.38;
const BOX=new THREE.BoxGeometry(1,1,1),clamp=t=>Math.max(0,Math.min(1,t));
function box(root,mat,x,y,z,w,h,d){
 const o=new THREE.Mesh(BOX,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;root.add(o);return o;
}
export class MarsAirlock{
 constructor(craft,materials,addObstacle,setHatch){
  this.craft=craft;this.setHatch=setHatch;this.root=new THREE.Group();this.root.name='Mars arrival fixed story keypad';craft.add(this.root);
  const M=materials;this.control=new THREE.Vector3(2.24,1.54,13.43);
  // Mount on the fixed internal right jamb. It is not attached to any moving
  // hatch leaf or ramp, and its actual projecting panel case is solid.
  box(this.root,M.rib,2.60,1.66,13.33,.25,2.93,.36);addObstacle(2.60,1.66,13.33,.25,2.93,.36,'mars-airlock-jamb');
  box(this.root,M.dark,2.43,1.67,13.36,.41,.62,.20);
  box(this.root,M.dark,this.control.x,1.67,this.control.z,.68,.91,.20);
  box(this.root,M.rib,this.control.x,1.67,this.control.z+.098,.60,.83,.035);
  addObstacle(this.control.x,1.67,this.control.z,.68,.91,.20,'mars-airlock-console');
  this.indicator=new THREE.MeshStandardMaterial({color:0x7d2229,emissive:0xff243f,emissiveIntensity:2.1,roughness:.45});
  box(this.root,this.indicator,this.control.x,2.04,this.control.z+.145,.46,.066,.028);
  this.keypad=new KeypadSequence(this.root,this.control,{code:MARS_AIRLOCK_CODE});
  this.busy=false;this.elapsed=0;this.sequenceTime=0;this.phase='closed';this.reset();
 }
 get open(){return this.phase==='open';}
 get progress(){return clamp(this.elapsed/MARS_AIRLOCK_TIME);}
 setLight(accepted){
  this.indicator.color.setHex(accepted?0x258451:0x7d2229);this.indicator.emissive.setHex(accepted?0x25ff86:0xff243f);
 }
 reset(camera=null){
  if(this.busy&&camera)this.keypad.finish(camera);
  this.busy=false;this.elapsed=0;this.sequenceTime=0;this.phase='closed';this.keypad.reset();this.setLight(false);this.setHatch(0);
 }
 near(p){return !!p&&this.craft.position.y<=.001&&p.y>=0&&p.y<1.6&&Math.abs(p.x)<2.65&&p.z>=13.40&&p.z<17.0&&Math.hypot(p.x-this.control.x,p.z-this.control.z)<=2.65;}
 tryOpen(p,camera,reducedMotion=false){
  if(this.busy||this.phase!=='closed'||!this.near(p))return false;
  if(reducedMotion){this.keypad.accepted();this.setLight(true);this.elapsed=MARS_AIRLOCK_TIME;this.phase='open';this.setHatch(1);return true;}
  this.busy=true;this.sequenceTime=0;this.keypad.begin(camera);return true;
 }
 tick(dt,camera){
  if((!this.busy&&this.phase!=='opening')||!Number.isFinite(dt)||dt<=0)return false;dt=Math.min(.1,dt);
  if(this.busy){
   this.sequenceTime+=dt;this.keypad.tick(this.sequenceTime,camera);
   if(this.phase==='closed'&&this.keypad.status==='accepted')this.setLight(true);
   if(this.phase==='closed'&&this.sequenceTime>=KEYPAD_OPEN_AT-1e-6){this.phase='opening';this.setLight(true);}
  }
  if(this.phase==='opening'){
   this.elapsed=Math.min(MARS_AIRLOCK_TIME,this.busy?Math.max(0,this.sequenceTime-KEYPAD_OPEN_AT):this.elapsed+dt);
   if(this.elapsed>=MARS_AIRLOCK_TIME-1e-6){this.elapsed=MARS_AIRLOCK_TIME;this.phase='open';}
   this.setHatch(this.progress);
  }
  if(this.busy&&this.open){this.keypad.finish(camera);this.busy=false;}
  return true;
 }
 hint(p){
  if(this.busy&&this.phase==='closed')return 'ВВОД КОДА · ДОЖДИТЕСЬ ПОДТВЕРЖДЕНИЯ';
  if(this.phase==='closed')return this.near(p)?'E · ВВЕСТИ КОД ШЛЮЗА':'МАРС · Подойдите к зелёной панели у шлюза.';
  if(this.phase==='opening')return 'КОД ПРИНЯТ · ШЛЮЗ ОТКРЫВАЕТСЯ';
  return p?.z>=10.3&&p?.z<=22.6?'ШЛЮЗ ОТКРЫТ · Выйдите на поверхность.':'';
 }
}
