import * as THREE from 'three';
import {KeypadSequence,KEYPAD_OPEN_AT} from './airlock-keypad.js';

// Original fictional shuttle hatch: a sectional curtain travels upward into
// its header. The very same visible remaining curtain is the world obstacle.
export const AIRLOCK_Z=14.65,AIRLOCK_WIDTH=3.60,AIRLOCK_BOTTOM=.105,AIRLOCK_TOP=3.35,AIRLOCK_DEPTH=.29,AIRLOCK_TIME=1.38;
const SECTIONS=8,HEIGHT=AIRLOCK_TOP-AIRLOCK_BOTTOM,SLAT=HEIGHT/SECTIONS;
const boxGeo=new THREE.BoxGeometry(1,1,1);
const COLUMN_X=2.295,COLUMN_WIDTH=1.02,PORTAL_Z=14.77,PORTAL_DEPTH=.88;
const blend=t=>t*t*(3-2*t);
export class Airlock{
 constructor(ship,obstacles,{steel,panel,dark,amber}){
  this.obstacles=obstacles;this.root=new THREE.Group();this.root.name='ECHO campaign sectional airlock';ship.add(this.root);
  this.curtain=new THREE.Group();this.curtain.name='Rising sectional shutter';this.root.add(this.curtain);
  this.frame=new THREE.Group();this.frame.name='ECHO fixed portal arch / jambs';this.root.add(this.frame);
  const armor=new THREE.MeshStandardMaterial({color:0x35444a,metalness:.63,roughness:.65,map:panel.map||null});
  const light=new THREE.MeshStandardMaterial({color:0x7d2229,emissive:0xff243f,emissiveIntensity:2.1,roughness:.45});
  this.light=light;
  const make=(parent,material,x,y,z,w,h,d,shadow=false)=>{
   const m=new THREE.Mesh(boxGeo,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
  };
  this.slats=[];
  for(let i=0;i<SECTIONS;i++){
   const slat=new THREE.Group();slat.name='Hatch section '+i;this.curtain.add(slat);this.slats.push(slat);
   make(slat,i%2?armor:panel,0,0,AIRLOCK_Z,AIRLOCK_WIDTH,SLAT,AIRLOCK_DEPTH,true);
   const detail=.5*(SLAT-.07);
   make(slat,dark,0,-detail,AIRLOCK_Z+.159,AIRLOCK_WIDTH-.06,.032,.035);
   make(slat,steel,0,detail,AIRLOCK_Z+.153,AIRLOCK_WIDTH-.07,.035,.027);
   // Slim uninterrupted lip; the entire geometry is a moving illustration.
   for(const side of [-1,1])make(slat,armor,side*(AIRLOCK_WIDTH*.36),0,AIRLOCK_Z+.164,.31,SLAT-.075,.026);
  }
  // The moving shutter ends at +/-1.80. Both substantial fixed metal
  // columns, the header and the right-hand console are separate architecture.
  this.fixedColliders=[];
  const solid=(id,material,x,y,z,w,h,d)=>{
   const m=make(this.frame,material,x,y,z,w,h,d,true);
   const o={id,surface:'metal',minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2,box:new THREE.Box3()};
   this.fixedColliders.push(o);return m;
  };
  for(const sign of [-1,1]){
   const x=sign*COLUMN_X;
   solid(sign>0?'campaign-airlock-right-jamb':'campaign-airlock-left-jamb',steel,x,1.98,PORTAL_Z,COLUMN_WIDTH,3.94,PORTAL_DEPTH);
   // Broad face plates and narrow fixed guide channel make the silhouette
   // of the doorway clear from the cockpit rather than reading as a wall.
   make(this.frame,panel,x,1.99,PORTAL_Z+PORTAL_DEPTH/2+.033,.83,3.70,.066);
   make(this.frame,dark,sign*1.855,1.78,PORTAL_Z+.22,.12,3.46,.53);
   make(this.frame,armor,sign*2.72,1.98,PORTAL_Z+.47,.08,3.65,.085);
   for(const y of [.24,3.16])make(this.frame,dark,x,y,PORTAL_Z+.485,.79,.19,.075);
   for(let j=0;j<3;j++)make(this.frame,amber,x+sign*(-.25+j*.25),3.12,PORTAL_Z+.531,.13,.085,.025).rotation.z=sign*.25;
  }
  solid('campaign-airlock-header',steel,0,3.685,PORTAL_Z,5.61,.67,PORTAL_DEPTH);
  make(this.frame,dark,0,3.705,PORTAL_Z+.475,3.48,.39,.07);
  make(this.frame,armor,0,3.924,PORTAL_Z+.476,5.31,.10,.08);
  make(this.frame,light,0,3.47,PORTAL_Z+.535,1.70,.075,.05);
  // Fixed right pillar, outside of the moving clear opening. The console
  // never inherits the shutter's transform, and its projecting case is solid.
  this.control=new THREE.Vector3(COLUMN_X,1.54,PORTAL_Z+PORTAL_DEPTH/2+.125);
  solid('campaign-airlock-console',dark,this.control.x,1.67,this.control.z,.68,.91,.20);
  make(this.frame,steel,this.control.x,1.67,this.control.z+.098,.60,.83,.035);
  this.keypad=new KeypadSequence(this.frame,this.control);
  make(this.frame,light,this.control.x,2.00,this.control.z+.149,.45,.064,.03);
  make(this.frame,light,-COLUMN_X,2.65,PORTAL_Z+.531,.07,.53,.07);
  this.collider={id:'campaign-airlock-door',surface:'metal',minX:-AIRLOCK_WIDTH/2,maxX:AIRLOCK_WIDTH/2,minY:AIRLOCK_BOTTOM,maxY:AIRLOCK_TOP,minZ:AIRLOCK_Z-AIRLOCK_DEPTH/2,maxZ:AIRLOCK_Z+AIRLOCK_DEPTH/2,box:new THREE.Box3()};
  this.reset('campaign');
 }
 get open(){return this.phase==='open'}
 get enabled(){return this.mode==='campaign'}
 get progress(){return this.enabled?Math.min(1,this.elapsed/AIRLOCK_TIME):1}
 reset(mode='campaign'){
  this.mode=mode;this.elapsed=mode==='campaign'?0:AIRLOCK_TIME;this.phase=mode==='campaign'?'closed':'open';
  this.sequenceTime=0;this.busy=false;this.root.visible=this.enabled;this.keypad.reset();this.setLight(this.open);this.syncFrame();this.sync();
 }
 setLight(green){
  this.light.color.setHex(green?0x258451:0x7d2229);this.light.emissive.setHex(green?0x25ff86:0xff243f);

 }
 syncFrame(){
  for(const o of this.fixedColliders){
   if(this.enabled){
    o.box.min.set(o.minX,o.minY,o.minZ);o.box.max.set(o.maxX,o.maxY,o.maxZ);
    if(!this.obstacles.includes(o))this.obstacles.push(o);
   }else{
    o.box.makeEmpty();const i=this.obstacles.indexOf(o);if(i>=0)this.obstacles.splice(i,1);
   }
  }
 }
 sync(){
  const lift=HEIGHT*blend(this.progress),bottom=AIRLOCK_BOTTOM+lift;
  for(let i=0;i<SECTIONS;i++){
   const slat=this.slats[i],y=bottom+i*SLAT,h=Math.min(SLAT,AIRLOCK_TOP-y);slat.visible=this.enabled&&h>1e-4;
   if(slat.visible){slat.scale.y=h/SLAT;slat.position.y=y+h/2;}
  }
  const o=this.collider;
  if(this.enabled&&bottom<AIRLOCK_TOP-1e-4){
   o.minY=bottom;o.maxY=AIRLOCK_TOP;o.box.min.set(o.minX,o.minY,o.minZ);o.box.max.set(o.maxX,o.maxY,o.maxZ);
   if(!this.obstacles.includes(o))this.obstacles.push(o);
  }else{
   o.box.makeEmpty();const i=this.obstacles.indexOf(o);if(i>=0)this.obstacles.splice(i,1);
  }
 }
 near(p){return this.enabled&&p.z>=AIRLOCK_Z&&p.z<18.6&&Math.hypot(p.x-this.control.x,p.z-this.control.z)<=2.9&&p.y<1.6;}
 tryOpen(p,camera,reducedMotion=false){
  if(this.busy||this.phase!=='closed'||!this.near(p))return false;
  if(reducedMotion){this.keypad.accepted();this.setLight(true);this.elapsed=AIRLOCK_TIME;this.phase='open';this.sync();return true;}
  this.busy=true;this.sequenceTime=0;this.keypad.begin(camera);return true;
 }
 tick(dt,camera){
  dt=Math.max(0,Math.min(.1,dt));
  if(!this.busy&&this.phase!=='opening')return false;
  if(this.busy){
   this.sequenceTime+=dt;this.keypad.tick(this.sequenceTime,camera);
   if(this.phase==='closed'&&this.sequenceTime>=KEYPAD_OPEN_AT){this.phase='opening';this.setLight(true);}
  }
  if(this.phase==='opening'){
   this.elapsed=Math.min(AIRLOCK_TIME,this.busy?Math.max(0,this.sequenceTime-KEYPAD_OPEN_AT):this.elapsed+dt);
   if(this.elapsed>=AIRLOCK_TIME-1e-6){this.elapsed=AIRLOCK_TIME;this.phase='open';}
   this.sync();
  }
  if(this.busy&&this.phase==='open'){this.keypad.finish(camera);this.busy=false;}
  return true;
 }
 hint(p){
  if(!this.enabled)return '';
  if(this.busy&&this.phase==='closed')return 'ВВОД КОДА · ДОЖДИТЕСЬ ПОДТВЕРЖДЕНИЯ';
  if(this.phase==='closed')return this.near(p)?'E · ВВЕСТИ КОД ШЛЮЗА':'Подойдите к зелёной панели у шлюза.';
  return this.phase==='opening'?'ШЛЮЗ ОТКРЫВАЕТСЯ':'ШЛЮЗ ОТКРЫТ · Выйдите на поверхность.';
 }
}
