import * as THREE from 'three';
import {makeShotSurfaceProbe} from './shot-surfaces.js';

// Bounded artwork for an imagined energy blade touching the visible level.
// Direction samples match the game animation (two vertical swipes, then a
// horizontal sweep); the contact is a cosmetic cue, never a gameplay hit.
const SWIPE={
 1:[[0,0,-1],[0,-.34,-1],[0,.24,-1]],
 2:[[0,0,-1],[0,.34,-1],[0,-.24,-1]],
 3:[[0,0,-1],[-.65,0,-1],[.65,0,-1],[-.32,0,-1],[.32,0,-1]]
};
const COUNT=12,DURATION=.25;
const clamp=t=>Math.max(0,Math.min(1,t));
function softDisc(){
 const n=24,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1);
  data[i]=data[i+1]=data[i+2]=255;data[i+3]=255*Math.pow(clamp(1-r),1.8);
 }
 const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);t.needsUpdate=true;return t;
}
export class BladeContactFX{
 constructor(scene,arena,{onContact=()=>{},reducedMotion=()=>false}={}){
  this.scene=scene;this.probe=makeShotSurfaceProbe(arena);this.onContact=onContact;this.reducedMotion=reducedMotion;this.quality='auto';
  this.origin=new THREE.Vector3();this.dir=new THREE.Vector3();this.bestDir=new THREE.Vector3();
  this.normal=new THREE.Vector3();this.bestNormal=new THREE.Vector3();this.aim=new THREE.Quaternion();
  this.tangent=new THREE.Vector3();this.bitangent=new THREE.Vector3();this.work=new THREE.Vector3();
  this.sample={kind:null};this.kind=null;this.distance=0;this.life=0;
  this.root=new THREE.Group();this.root.name='ECHO blade surface accent';this.root.visible=false;scene.add(this.root);
  this.lineGeo=new THREE.BufferGeometry();this.lineGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(COUNT*6),3).setUsage(THREE.DynamicDrawUsage));
  this.lines=new THREE.LineSegments(this.lineGeo,new THREE.LineBasicMaterial({color:0xffae72,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));this.lines.frustumCulled=false;this.root.add(this.lines);
  this.dotGeo=new THREE.BufferGeometry();this.dotGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(COUNT*3),3).setUsage(THREE.DynamicDrawUsage));
  this.disc=softDisc();this.dots=new THREE.Points(this.dotGeo,new THREE.PointsMaterial({color:0xe9a080,map:this.disc,size:.08,transparent:true,opacity:.65,depthWrite:false,sizeAttenuation:true}));this.dots.frustumCulled=false;this.root.add(this.dots);
  this.flash=new THREE.Sprite(new THREE.SpriteMaterial({map:this.disc,color:0xffecb2,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}));this.root.add(this.flash);
 }
 reset(){this.life=0;this.kind=null;this.distance=0;this.root.visible=false;}
 setQuality(tier){this.quality=tier;}
 tryContact(camera,combo,range){
  if(!SWIPE[combo]||!Number.isFinite(range)||range<=0)return false;
  camera.getWorldPosition(this.origin);camera.getWorldQuaternion(this.aim);
  let nearest=range,kind=null;
  for(const sample of SWIPE[combo]){
   this.dir.fromArray(sample).normalize().applyQuaternion(this.aim);this.sample.kind=null;
   const d=this.probe(this.origin,this.dir,range,this.normal,this.sample);
   if(!Number.isFinite(d)||d<.01||d>=nearest||!this.sample.kind)continue;
   nearest=d;kind=this.sample.kind;this.bestDir.copy(this.dir);this.bestNormal.copy(this.normal);
  }
  if(!kind)return false;
  this.kind=kind;this.distance=nearest;this.life=DURATION;
  this.root.position.copy(this.origin).addScaledVector(this.bestDir,nearest).addScaledVector(this.bestNormal,.014);
  this.tangent.crossVectors(this.bestNormal,Math.abs(this.bestNormal.y)>.9?this.work.set(1,0,0):this.work.set(0,1,0)).normalize();
  this.bitangent.crossVectors(this.bestNormal,this.tangent).normalize();
  this.lines.material.color.setHex(kind==='metal'?0xffbb75:0xd9a489);
  this.dots.material.color.setHex(kind==='metal'?0xffd69f:0xbead97);
  this.flash.material.color.setHex(kind==='metal'?0xffdfad:0xe5ccab);
  this.root.visible=true;this.pose(0);this.onContact(kind,nearest);return true;
 }
 pose(p){
  const metal=this.kind==='metal',reduced=this.reducedMotion(),count=reduced?4:this.quality==='low'?5:this.quality==='medium'?8:COUNT;
  const scale=Math.max(.22,Math.min(1,this.distance/.8)),progress=reduced?.10:p,
        radius=(.025+(metal?.29:.21)*progress)*scale,height=(.03+.16*progress)*scale,fade=Math.pow(1-p,.82);
  const a=this.lineGeo.attributes.position,b=this.dotGeo.attributes.position;
  this.lineGeo.setDrawRange(0,count*2);this.dotGeo.setDrawRange(0,count);
  for(let i=0;i<count;i++){
   const angle=i*2.399963,rand=.50+(i%5)*.11;
   this.work.copy(this.tangent).multiplyScalar(Math.cos(angle)*radius*rand)
    .addScaledVector(this.bitangent,Math.sin(angle)*radius*rand).addScaledVector(this.bestNormal,height*(.64+(i%3)*.17));
   const x=this.work.x,y=this.work.y,z=this.work.z; a.setXYZ(i*2,x*.33,y*.33,z*.33);a.setXYZ(i*2+1,x,y,z);b.setXYZ(i,x,y,z);
  }
  a.needsUpdate=b.needsUpdate=true;
  this.lines.visible=metal&&!reduced;this.lines.material.opacity=.86*fade;
  this.dots.material.size=(metal?.043:.105)*scale*(1+.4*p);this.dots.material.opacity=(metal?.68:.74)*fade;
  this.flash.scale.setScalar((metal?.115:.145)*scale*(1+.60*p));this.flash.material.opacity=(metal?.94:.49)*Math.pow(1-p,2.4);
 }
 update(dt){if(this.life<=0)return;this.life=Math.max(0,this.life-Math.max(0,Math.min(.1,dt)));if(!this.life)this.root.visible=false;else this.pose(clamp(1-this.life/DURATION));}
 dispose(){this.reset();this.scene.remove(this.root);this.lineGeo.dispose();this.dotGeo.dispose();this.lines.material.dispose();this.dots.material.dispose();this.flash.material.dispose();this.disc.dispose();}
}
