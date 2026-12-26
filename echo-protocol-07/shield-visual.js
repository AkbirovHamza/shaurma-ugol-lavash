import * as THREE from 'three';
import {getSuitMaterials} from './suit-finish.js';
const SUIT=getSuitMaterials();

// Original, entirely cosmetic protective field animation for ECHO 07.
// It never reads/writes player health, cooldown, duration, weapons or inputs.
export const SHIELD_PREP_VISUAL_TIME=.14,SHIELD_DEPLOY_VISUAL_TIME=1.02,SHIELD_RETRACT_VISUAL_TIME=.15,SHIELD_RETURN_VISUAL_TIME=.18,SHIELD_FADE_VISUAL_TIME=.23;
const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;
const G={
 box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,10),
 hex:new THREE.CylinderGeometry(1,1,1,6),ball:new THREE.SphereGeometry(1,14,9),
 rim:new THREE.TorusGeometry(1,.08,6,30),crystal:new THREE.OctahedronGeometry(1,0),
 ring:new THREE.RingGeometry(.925,1,6),thinRing:new THREE.RingGeometry(.973,1,6)
};
// Rounded textile/pad shapes are shared by both hands; clipped corner radii
// are softly bevelled, while flat central areas remain visibly padded fabric.
function softPadGeometry(){
 const g=new THREE.BoxGeometry(1,1,1,6,6,6),p=g.attributes.position,n=g.attributes.normal,r=.245,c=.5-r;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.max(-c,Math.min(c,x)),b=Math.max(-c,Math.min(c,y)),d=Math.max(-c,Math.min(c,z)),dx=x-a,dy=y-b,dz=z-d,l=Math.hypot(dx,dy,dz)||1;
  p.setXYZ(i,a+r*dx/l,b+r*dy/l,d+r*dz/l);n.setXYZ(i,dx/l,dy/l,dz/l);
 }
 p.needsUpdate=n.needsUpdate=true;return g;
}
G.pad=softPadGeometry();G.sleeve=new THREE.CylinderGeometry(1,.67,1,18,1);
const brushed=(()=>{const n=128,bytes=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const k=(y*n+x)*4,v=((Math.imul(x+13,73856093)^Math.imul(y+7,19349663))>>>7)&127;
 const stripe=192+22*Math.sin(y*1.41)+v*.10+7*Math.sin(x*.043+y*.09);
 bytes[k]=bytes[k+1]=bytes[k+2]=Math.max(145,Math.min(244,stripe));bytes[k+3]=255;
 }const t=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;})();
const metal=(color,rough=.44,met=.55)=>new THREE.MeshStandardMaterial({color,map:brushed,roughness:rough,metalness:met});
const glow=(color,power=2.1)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:power,roughness:.36,metalness:.1});
const M={graphite:metal(0x64737b,.48,.42),dark:metal(0x35424a,.65,.27),steel:metal(0xb3c3c6,.35,.60),silver:metal(0x85969d,.32,.6),amber:glow(0xf5c682,1.4),cyan:glow(0x64e4fa,2),ice:glow(0xc5faff,2.4)};
const basic=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
function mesh(p,g,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){const a=new THREE.Mesh(g,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);p.add(a);return a}
function block(p,m,x,y,z,w,h,d,rx=0,rz=0){const a=mesh(p,G.box,m,x,y,z,w,h,d);a.rotation.x=rx;a.rotation.z=rz;return a}
function cuff(side){
 const group=new THREE.Group(),arm=new THREE.Group();group.name=side<0?'Left astronaut shield glove':'Right astronaut shield glove';group.userData.handSide=side<0?'left':'right';group.add(arm);
 const pad=(m,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>{const o=mesh(arm,G.pad,m,x,y,z,w,h,d);o.rotation.set(rx,ry,rz);return o;};
 // Continuous tapered cloth sleeve, darker flex zone and compact wrist gasket.
 // No hard armor shell, spherical joints, floating plates or metallic fingers.
 const sleeve=mesh(arm,G.sleeve,SUIT.fabric,0,-.015,.186,.098,.365,.080);sleeve.rotation.x=Math.PI/2;
 const cuff=mesh(arm,G.cylinder,SUIT.rubber,0,-.016,.031,.067,.067,.061);cuff.rotation.x=Math.PI/2;
 pad(SUIT.fabric,0,.045,.150,.103,.015,.193,.025);
 pad(SUIT.fabricDark,0,.053,.118,.09,.011,.102,.025);
 for(const sign of [-1,1]){
  pad(SUIT.fabricDark,sign*.071,-.011,.185,.020,.051,.215,.03,sign*.08);
  pad(SUIT.seam,sign*.081,.019,.185,.005,.006,.180,.025,sign*.08);
  // Narrow cuff fabric ridges suggest the flexible join, not mechanical rings.
  for(let i=0;i<2;i++)pad(SUIT.fabricDark,sign*.05,.013,.043+i*.026,.028,.052,.017,.05,sign*.06);
 }
 pad(SUIT.cuffTrim,0,.059,.275,.093,.011,.029,.035);
 pad(SUIT.accent,side*.039,.065,.274,.021,.008,.019);
 // Low-proportioned palm and padded back-of-hand panel blend into the
 // gasket. Four distinct, naturally staggered fingers and a mirrored thumb.
 pad(SUIT.leather,0,-.016,-.061,.144,.073,.135,-.025);
 pad(SUIT.leatherDark,0,-.045,-.065,.128,.021,.096,-.015);
 pad(SUIT.padded,0,.016,-.072,.120,.019,.091,-.025);
 pad(SUIT.seam,0,.031,-.102,.112,.006,.008);
 const lengths=[.086,.096,.086,.068],widths=[.031,.031,.029,.025];
 for(let i=0;i<4;i++){
  const x=side*(.052-i*.035),len=lengths[i],w=widths[i],base=-.119;
  const digit=new THREE.Group();digit.name=['index padded finger','middle padded finger','ring padded finger','little padded finger'][i];digit.position.set(x,-.019,base);digit.rotation.set(-.065,side*(.09-i*.054),side*(.012-i*.008));arm.add(digit);
  const segment=(m,y,z,ww,h,d,rx)=>{const o=mesh(digit,G.pad,m,0,y,z,ww,h,d);o.rotation.x=rx;return o;};
  segment(SUIT.leather,.002,-len*.24,w,.040,len*.53,-.075);
  segment(SUIT.padded,.021,-len*.23,w*.88,.013,len*.33,-.1);
  segment(SUIT.leatherDark,-.009,-len*.64,w*.92,.038,len*.38,-.29);
  segment(SUIT.leather,-.019,-len*.88,w*.85,.033,len*.30,-.46);
  segment(SUIT.seam,.009,-len*.51,w*.79,.005,.006,-.19);
 }
 const thumb=new THREE.Group();thumb.name='mirrored padded thumb';thumb.position.set(side*.065,-.021,-.047);thumb.rotation.set(-.18,-side*.54,side*.07);arm.add(thumb);
 const thumbBone=(m,x,y,z,w,h,d,rx)=>{const o=mesh(thumb,G.pad,m,x,y,z,w,h,d);o.rotation.x=rx;return o;};
 thumbBone(SUIT.leather,0,0,-.025,.038,.047,.061,-.12);
 thumbBone(SUIT.padded,0,.024,-.023,.031,.014,.038,-.12);
 thumbBone(SUIT.leatherDark,-side*.006,-.011,-.065,.032,.039,.042,-.35);
 // The actual decorative field-module dock lives on its unchanged rig.
 return group;
}
function moduleModel(){
 const group=new THREE.Group();group.name='ECHО wrist field module';
 const base=mesh(group,G.hex,M.dark,0,0,0,.088,.035,.088);base.rotation.y=Math.PI/6;
 const top=mesh(group,G.hex,M.steel,0,.026,0,.079,.023,.079);top.rotation.y=Math.PI/6;
 const cradle=mesh(group,G.rim,M.silver,0,.04,0,.066);cradle.rotation.x=-Math.PI/2;
 const ring=mesh(group,G.rim,M.cyan,0,.049,0,.053);ring.rotation.x=-Math.PI/2;
 const jewel=mesh(group,G.crystal,M.ice,0,.053,0,.034,.025,.034);jewel.rotation.y=.35;
 for(let j=0;j<3;j++){const a=j*Math.PI*2/3+.15;const fin=block(group,M.graphite,Math.cos(a)*.065,.024,Math.sin(a)*.065,.035,.041,.045);fin.rotation.y=-a;
  const glint=block(group,M.amber,Math.cos(a)*.074,.039,Math.sin(a)*.074,.014,.009,.025);glint.rotation.y=-a;}
 return {group,jewel,ring};
}
function hexShape(){
 const s=new THREE.Shape();for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3,x=Math.cos(a),y=Math.sin(a);i?s.lineTo(x,y):s.moveTo(x,y)}s.closePath();return new THREE.ShapeGeometry(s);
}
function honeycomb(){
 const pts=[];const R=.28;function cell(x,y,r){for(let j=0;j<6;j++){const a=Math.PI/6+j*Math.PI/3,b=a+Math.PI/3;pts.push(x+r*Math.cos(a),y+r*Math.sin(a),.012,x+r*Math.cos(b),y+r*Math.sin(b),.012);}}
 cell(0,0,R);for(let i=0;i<6;i++){const a=i*Math.PI/3;cell(Math.cos(a)*.47,Math.sin(a)*.47,R)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));return g;
}
function field(){
 const group=new THREE.Group();group.name='ECHО hex protective light';
 const face=mesh(group,hexShape(),basic(0x2a9bf7,.11),0,0,0,1);face.renderOrder=2;
 const ring=mesh(group,G.ring,basic(0x84f4ff,.75),0,0,.015,1);ring.rotation.z=Math.PI/6;ring.renderOrder=3;
 const inner=mesh(group,G.thinRing,basic(0x45bce7,.45),0,0,.026,.87);inner.rotation.z=Math.PI/6;inner.renderOrder=4;
 const grid=new THREE.LineSegments(honeycomb(),new THREE.LineBasicMaterial({color:0x84ebfa,transparent:true,opacity:.37,blending:THREE.AdditiveBlending,depthWrite:false}));grid.frustumCulled=false;grid.renderOrder=3;group.add(grid);
 const pointGeo=new THREE.BufferGeometry(),pts=[];for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3;const v=[Math.cos(a),Math.sin(a)];pts.push(v[0],v[1],.035);}
 pointGeo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
 const points=new THREE.Points(pointGeo,new THREE.PointsMaterial({color:0xb5faff,size:.034,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}));points.renderOrder=5;group.add(points);
 return {group,face,ring,inner,grid,points};
}
const v=(x,y,z)=>new THREE.Vector3(x,y,z);
export class ShieldVisual{
 constructor(camera,scene,{reducedMotion=()=>false}={}){
  this.camera=camera;this.scene=scene;this.reducedMotion=reducedMotion;this.root=new THREE.Group();this.root.name='ECHО first-person protective-field sequence';camera.add(this.root);
  this.left=cuff(-1);this.right=cuff(1);this.root.add(this.left,this.right);
  this.dock=new THREE.Group();this.dock.position.set(0,.091,.083);this.left.add(this.dock);
  const dockPad=mesh(this.dock,G.hex,M.dark,0,-.006,0,.082,.022,.081);dockPad.rotation.y=Math.PI/6;
  for(const sign of [-1,1])block(this.dock,M.amber,sign*.068,.012,0,.015,.01,.036);
  this.seated=moduleModel();this.dock.add(this.seated.group);
  this.carry=moduleModel();this.root.add(this.carry.group);
  this.shield=field();this.root.add(this.shield.group);
  this.snapGlow=mesh(this.root,G.ball,basic(0xffda86,.46),0,0,0,.081,.081,.081);
  this.linkRing=mesh(this.root,G.rim,basic(0x83eaf4,.24),0,0,0,.105);this.linkRing.rotation.x=-Math.PI/2;
  this.localDock=new THREE.Vector3();this.dockQuat=new THREE.Quaternion();this.rootQuat=new THREE.Quaternion();this.startQuat=new THREE.Quaternion().setFromEuler(new THREE.Euler(.88,.12,.53));this.temp=new THREE.Vector3();
  this.enabled=true;this.reset();
 }
 get active(){return this.phase!=='idle'}
 get preparing(){return this.phase==='preparing'}
 get deploying(){return this.phase==='deploy'||this.phase==='retract'}
 get visualTime(){return this.elapsed}
 get handCount(){return this.root.visible?Number(this.left.visible)+Number(this.right.visible):0;}
 get handsVisible(){return this.handCount>0;}
 get presentation(){
  const showing=this.enabled&&this.active;
  const preparing=this.phase==='preparing';
  // The actual field outlives the donning animation. Do not expose a pistol
  // or two-handed sword in the same space until the protective field fades.
  const holster=showing?(preparing?ease(this.elapsed/Math.max(.001,this.prepDelay)):1):0;
  return {stage:this.phase,maskWeapons:showing&&!preparing,holster,handCount:this.handCount};
 }
 motionReduced(){return typeof this.reducedMotion==='function'?!!this.reducedMotion():!!this.reducedMotion}
 visible(on){this.enabled=!!on;this.root.visible=this.enabled&&this.active;this.applyHandsMode();}
 reset(){
  this.phase='idle';this.elapsed=0;this.prepDelay=SHIELD_PREP_VISUAL_TIME;this.fade=0;this.hitFlash=0;this.handsMode='none';this.root.visible=false;
  this.left.visible=false;this.right.visible=false;this.carry.group.visible=false;this.seated.group.visible=false;this.shield.group.visible=false;this.snapGlow.visible=false;this.linkRing.visible=false;
 }
 // Main owns the presentation arbitration. These modes only decide which
 // decorative hands exist in the rendered view, not any gameplay state.
 setHandsMode(mode){this.handsMode=['both','left','none'].includes(mode)?mode:'none';this.applyHandsMode();return this.handCount;}
 setPresentation(mode){return this.setHandsMode(mode==='cinematic'?'both':mode==='blade'?'left':'none');}
 applyHandsMode(){
  const t=Math.max(0,this.elapsed-this.prepDelay);
  const enabled=this.enabled&&this.active&&!this.motionReduced()&&this.phase!=='preparing';
  const left=enabled&&(this.handsMode==='both'||this.handsMode==='left'&&t>=.48);
  const right=enabled&&this.handsMode==='both'&&this.phase==='deploy'&&t<.83;
  this.left.visible=left;this.right.visible=right;
  this.carry.group.visible=right&&t<.54;
  this.seated.group.visible=left&&t>=.54;
  this.snapGlow.visible=left&&this.phase==='deploy'&&t>=.48&&t<=.73;
  this.linkRing.visible=left&&t>.49;
 }
 phaseAtTime(){
  if(this.motionReduced())return 'held';
  const t=this.elapsed-this.prepDelay;
  if(t<0)return 'preparing';if(t<SHIELD_DEPLOY_VISUAL_TIME)return 'deploy';
  if(t<SHIELD_DEPLOY_VISUAL_TIME+SHIELD_RETRACT_VISUAL_TIME)return 'retract';
  if(t<SHIELD_DEPLOY_VISUAL_TIME+SHIELD_RETRACT_VISUAL_TIME+SHIELD_RETURN_VISUAL_TIME)return 'returning';return 'held';
 }
 trigger({presentationDelay=SHIELD_PREP_VISUAL_TIME,handsMode='both'}={}){
  this.enabled=true;this.handsMode=this.motionReduced()?'none':(['both','left','none'].includes(handsMode)?handsMode:'both');this.prepDelay=Math.min(.25,Math.max(0,Number(presentationDelay)||0));
  this.elapsed=this.motionReduced()?this.prepDelay+SHIELD_DEPLOY_VISUAL_TIME+SHIELD_RETRACT_VISUAL_TIME+SHIELD_RETURN_VISUAL_TIME:0;this.fade=0;this.hitFlash=0;this.phase=this.phaseAtTime();this.root.visible=true;this.pose(1);return true;
 }
 impact(){if(this.active)this.hitFlash=.22;}
 dockLocal(){
  this.dock.getWorldPosition(this.localDock);this.root.worldToLocal(this.localDock);
  this.dock.getWorldQuaternion(this.dockQuat);this.root.getWorldQuaternion(this.rootQuat);this.dockQuat.premultiply(this.rootQuat.invert());
 }
 pose(alpha){
  const reduced=this.motionReduced(),t=Math.max(0,this.elapsed-this.prepDelay),rise=ease(t/.27),insert=ease((t-.18)/.36),withdraw=ease((t-.53)/.29),settle=ease((t-.70)/.32),grow=reduced?1:ease((t-.47)/.35),latched=t>=.54;
  this.left.position.set(mix(-.27,-.115,rise)-.27*settle,mix(-.46,-.265,rise)-.078*settle-.24*(1-alpha),mix(-.60,-.81,rise)+.06*settle);
  this.left.rotation.set(mix(.08,.51,rise)-.13*settle,-.14+.24*settle,.05+.25*rise-.15*settle);
  this.left.scale.setScalar(.84);
  this.dockLocal();
  this.carry.group.position.set(mix(.22,this.localDock.x,insert),mix(-.315,this.localDock.y,insert)+.047*Math.sin(Math.PI*insert),mix(-.69,this.localDock.z,insert));
  this.carry.group.quaternion.copy(this.startQuat).slerp(this.dockQuat,insert);
  this.seated.jewel.rotation.y=.35+t*1.4;this.seated.ring.rotation.z=t*.75;
  this.right.position.copy(latched?this.localDock:this.carry.group.position).add(v(.087+.27*withdraw,-.074-.28*withdraw,.064+.14*withdraw));
  this.right.rotation.set(.28+.26*withdraw,.25-.17*withdraw,-.53+.43*withdraw);
  this.right.scale.setScalar(.64);
  const snap=!reduced&&t>=.48&&t<=.73;
  this.snapGlow.position.copy(this.localDock).add(v(0,.045,-.012));
  this.snapGlow.scale.setScalar(.047+.038*Math.sin(Math.PI*clamp((t-.48)/.25)));
  this.snapGlow.material.opacity=snap?.34*Math.sin(Math.PI*clamp((t-.48)/.25)):0;
  this.linkRing.position.copy(this.localDock).add(v(0,.058,-.025));this.linkRing.scale.setScalar(.08+.024*grow);
  // Side-mounted translucent plane, central aim stays unobscured.
  this.shield.group.visible=grow>.01&&alpha>.01;
  this.shield.group.position.set(mix(-.35,-.465,settle),mix(-.19,-.08,settle)-.18*(1-alpha),mix(-.86,-1.03,settle));
  this.shield.group.rotation.set(-.08,.24+.11*settle,.09-.14*settle);
  const scale=(.07+.28*grow)*(1-.18*(1-alpha));this.shield.group.scale.setScalar(scale);
  const shimmer=reduced?1:.93+.07*Math.sin(t*7),flash=clamp(this.hitFlash/.22);
  this.shield.face.material.opacity=(.09+.16*flash)*grow*alpha;
  this.shield.ring.material.opacity=(.74+.22*flash)*grow*alpha;
  this.shield.inner.material.opacity=.39*grow*alpha*shimmer;
  this.shield.grid.material.opacity=(.29+.22*flash)*grow*alpha;
  this.shield.points.material.opacity=.83*grow*alpha;
  this.root.visible=this.enabled&&this.active;this.applyHandsMode();
 }
 update(dt,{shieldActive=true}={}){
  if(!this.active)return;dt=Math.max(0,Math.min(.1,Number(dt)||0));this.hitFlash=Math.max(0,this.hitFlash-dt);
  if(!shieldActive&&this.phase!=='fade'){this.phase='fade';this.fade=0;this.elapsed=Math.max(this.elapsed,this.prepDelay+SHIELD_DEPLOY_VISUAL_TIME+SHIELD_RETRACT_VISUAL_TIME+SHIELD_RETURN_VISUAL_TIME);}
  if(this.phase==='fade'){
   this.fade=Math.min(SHIELD_FADE_VISUAL_TIME,this.fade+dt);
   if(this.fade>=SHIELD_FADE_VISUAL_TIME-1e-6){this.reset();return;}
   this.pose(1-ease(this.fade/SHIELD_FADE_VISUAL_TIME));return;
  }
  this.elapsed+=dt;this.phase=this.phaseAtTime();this.pose(1);
 }
}

