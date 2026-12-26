import * as THREE from 'three';
// Original, abstract videogame healing item; no real medication/technology.
export const MEDICAL_PICKUP=Object.freeze({x:12.15,y:.09,z:-44.40});
const RADIUS=1.65,BOX=new THREE.BoxGeometry(1,1,1),CYLINDER=new THREE.CylinderGeometry(1,1,1,24);
const m=(color,metalness=.5,roughness=.65)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const emit=(color,intensity=.8)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.48});
const box=(p,mat,x,y,z,w,h,d)=>mesh(p,BOX,mat,x,y,z,w,h,d);
function mesh(p,g,mat,x,y,z,w=1,h=1,d=1){const o=new THREE.Mesh(g,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;p.add(o);return o;}
function sign(root){
 const cv=document.createElement('canvas');cv.width=512;cv.height=160;const c=cv.getContext('2d');c.fillStyle='#13262f';c.fillRect(0,0,512,160);c.strokeStyle='#5eab9b';c.lineWidth=4;c.strokeRect(4,4,504,152);
 c.fillStyle='#90f1c8';c.font='bold 38px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText('МЕДКАПСУЛА',256,52);c.fillStyle='#b8d7ce';c.font='bold 24px monospace';c.fillText('ЛЕЧЕНИЕ · 100%',256,115);
 const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;const o=new THREE.Mesh(new THREE.PlaneGeometry(1.13,.35),new THREE.MeshBasicMaterial({map:tex,toneMapped:false,side:THREE.DoubleSide}));o.position.set(0,.70,.405);root.add(o);return o;
}
export class SeleneMedical{
 constructor(world,{onUse=()=>{},reducedMotion=()=>false}={}){
  this.onUse=onUse;this.reducedMotion=reducedMotion;this.root=new THREE.Group();this.root.name='SELENE medical station / optional one-time story healing';this.root.position.set(MEDICAL_PICKUP.x,MEDICAL_PICKUP.y,MEDICAL_PICKUP.z);world.root.add(this.root);
  const dark=m(0x283941,.53,.73),steel=m(0x8a9b97,.63,.54),black=m(0x18272b,.35,.80),green=emit(0x53e6a8,.68),white=emit(0xe4f6e8,.42);
  box(this.root,dark,0,.36,0,1.10,.72,.76);box(this.root,steel,0,.76,0,1.20,.12,.87);box(this.root,black,0,.11,0,1.20,.21,.87);
  box(this.root,black,0,.43,.392,.61,.41,.035);
  box(this.root,white,0,.44,.423,.22,.35,.022);box(this.root,white,0,.44,.423,.37,.21,.022);
  sign(this.root);
  for(const s of [-1,1]){box(this.root,green,s*.51,.76,.447,.084,.085,.023);box(this.root,steel,s*.52,.44,.408,.055,.55,.03);}
  this.item=new THREE.Group();this.root.add(this.item);this.item.position.y=1.15;
  const room=new THREE.MeshPhysicalMaterial({color:0xb8ffdc,transparent:true,opacity:.27,metalness:.1,roughness:.12,clearcoat:1,depthWrite:false,side:THREE.DoubleSide,emissive:0x27694e,emissiveIntensity:.40});
  const casing=mesh(this.item,new THREE.CapsuleGeometry(.19,.42,8,24),room,0,0,0);casing.castShadow=false;casing.renderOrder=3;
  const core=mesh(this.item,new THREE.CapsuleGeometry(.127,.35,8,24),green,0,0,0);
  for(const y of [-.35,.35]){mesh(this.item,CYLINDER,steel,0,y,0,.23,.13,.23);mesh(this.item,CYLINDER,black,0,y+Math.sign(y)*.045,0,.205,.065,.205);}
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const r=.202;const beam=box(this.item,steel,Math.cos(a)*r,0,Math.sin(a)*r,.032,.50,.032);beam.rotation.y=a;}
  box(this.item,white,0,.01,.198,.095,.24,.018);box(this.item,white,0,.01,.198,.23,.095,.018);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.35,.023,8,32),new THREE.MeshBasicMaterial({color:0x6ee5ad,toneMapped:false}));ring.rotation.x=Math.PI/2;ring.position.y=.87;this.root.add(ring);this.ring=ring;
  const light=new THREE.PointLight(0x79f7bc,1.4,2.4,2);light.position.y=1.13;this.root.add(light);this.light=light;
  const p=MEDICAL_PICKUP,lo=new THREE.Vector3(p.x-.60,p.y,p.z-.435),hi=new THREE.Vector3(p.x+.60,p.y+.82,p.z+.435);
  this.collider={id:'selene-medical-station',surface:'metal',walkable:true,minX:lo.x,maxX:hi.x,minY:lo.y,maxY:hi.y,minZ:lo.z,maxZ:hi.z,box:new THREE.Box3(lo,hi)};world.colliders.push(this.collider);
  this.reset();
 }
 distance(p){return Math.hypot(p.x-MEDICAL_PICKUP.x,p.z-MEDICAL_PICKUP.z);}
 near(p,allowed){return allowed&&!this.used&&p.y>=MEDICAL_PICKUP.y-.20&&Math.abs(p.y-MEDICAL_PICKUP.y)<1.1&&this.distance(p)<RADIUS;}
 hint(health){return health>=100?'МЕДКАПСУЛА · ЗДОРОВЬЕ УЖЕ ПОЛНОЕ':'E · ИСПОЛЬЗОВАТЬ МЕДКАПСУЛУ (+ ДО 100%)';}
 tryUse(player,allowed){if(!this.near(player.position,allowed)||player.health<=0)return false;if(player.health>=100){this.notice='ЗДОРОВЬЕ УЖЕ ПОЛНОЕ · КАПСУЛА НЕ ИЗРАСХОДОВАНА';this.noticeTime=1.9;return true;}player.health=100;this.used=true;this.item.visible=this.ring.visible=false;/* Keep the PointLight slot stable: zero power is visually dark without recompiling scene shaders. */this.light.intensity=0;this.notice='МЕДКАПСУЛА · ЗДОРОВЬЕ ВОССТАНОВЛЕНО ДО 100%';this.noticeTime=2.7;this.onUse();return true;}
 update(dt){this.noticeTime=Math.max(0,this.noticeTime-dt);if(this.used||this.reducedMotion())return;this.time+=dt;this.item.rotation.y=this.time*.47;this.item.position.y=1.15+.035*Math.sin(this.time*2.7);this.ring.rotation.z=this.time*.45;}
 reset(){this.used=false;this.notice='';this.noticeTime=0;this.time=0;this.item.rotation.y=0;this.item.position.y=1.15;this.item.visible=this.ring.visible=this.light.visible=true;this.light.intensity=1.4;}
}
