import * as THREE from 'three';

// Camera-mounted illustration only. The first-person artwork owns a small
// foreground pass with its own depth, so static walls/cover cannot cut holes
// through the hands, field or held instrument. World effects and hits remain
// in the original pass. Keep lighting, internal hand/prop self-occlusion,
// original animation transforms and game raycasts unchanged.
const VIEW_LAYER=7;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
export function nearWallTarget(eye,forward,boxes,nearest,delta){
 let result=0;
 for(const box of boxes){
  box.clampPoint(eye,nearest);delta.subVectors(nearest,eye);const distance=delta.length();
  if(distance>=1.55)continue;
  // Include side/corner walls, including those outside the central reticle,
  // but do not lower the prop unnecessarily for a wall wholly behind us.
  const facing=distance>.0001?delta.dot(forward)/distance:1;
  const amount=ease((1.55-distance)/1.07)*ease((facing+.28)/.55);
  result=Math.max(result,amount);
 }
 return result;
}
export class ViewObstruction{
 constructor(camera,scene,arena,{roots=[],hasView=()=>true,reducedMotion=()=>false}={}){
  this.camera=camera;this.scene=scene;this.hasView=hasView;this.reducedMotion=reducedMotion;
  this.root=new THREE.Group();this.root.name='ECHO isolated foreground presentation';
  camera.add(this.root);for(const root of roots){this.root.add(root);root.traverse(o=>o.layers.set(VIEW_LAYER));}
  this.root.layers.set(VIEW_LAYER);
  scene.traverse(o=>{if(o.isLight)o.layers.enable(VIEW_LAYER)});
  // Read current arena boxes (including the ship and elevated lintels).
  // Copies are only references: no collider is modified.
  this.boxes=[...(arena.obstacles||[]).map(o=>o.box||new THREE.Box3(new THREE.Vector3(o.minX,o.minY,o.minZ),new THREE.Vector3(o.maxX,o.maxY,o.maxZ))),...(arena.walls||[])];
  this.eye=new THREE.Vector3();this.forward=new THREE.Vector3();this.nearest=new THREE.Vector3();this.delta=new THREE.Vector3();this.amount=0;
 }
 reset(){this.amount=0;}
 tick(dt){
  this.camera.getWorldPosition(this.eye);this.camera.getWorldDirection(this.forward);
  const target=nearWallTarget(this.eye,this.forward,this.boxes,this.nearest,this.delta);
  // Retreat on proximity; ease back to the original pose without frame-rate
  // dependence. Reduced-motion mode skips this cosmetic motion.
  this.amount=this.reducedMotion()?0:THREE.MathUtils.lerp(this.amount,target,1-Math.exp(-Math.max(0,Math.min(.1,dt))*19));
  if(this.amount<1e-5)this.amount=0;
 }
 render(renderer){
  // Normal camera layers and one ordinary scene/shadow render.
  const camera=this.camera,scene=this.scene;
  renderer.render(scene,camera);
  if(!this.hasView())return;
  const oldMask=camera.layers.mask,oldBackground=scene.background,oldAuto=renderer.autoClear,
        oldShadow=renderer.shadowMap.autoUpdate;
  try{
   // No copy of the hand geometry. The actual existing animated roots are
   // rendered once over the world, retaining depth between their own parts.
   this.root.position.set(0,-this.amount*.18,0);this.root.rotation.x=-this.amount*.12;
   camera.layers.set(VIEW_LAYER);scene.background=null;renderer.autoClear=false;
   renderer.shadowMap.autoUpdate=false;renderer.clearDepth();renderer.render(scene,camera);
  }finally{
   // Identity restored before any input/shot/update. Logical transforms of
   // the original roots and world coordinates are not changed by display.
   this.root.position.set(0,0,0);this.root.rotation.x=0;this.root.updateMatrixWorld(true);
   camera.layers.mask=oldMask;scene.background=oldBackground;renderer.autoClear=oldAuto;renderer.shadowMap.autoUpdate=oldShadow;
  }
 }
}
