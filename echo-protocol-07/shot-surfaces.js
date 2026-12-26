import * as THREE from 'three';

// Only the four tall arena containment volumes are invisible. For pistol
// pulses use actual fence panels and uprights, snapshot before static batching.
// Robots, panel selection, combat caps and navigation use their original paths.
const unit=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
function faceNormal(p,box,out){
 let gap=Math.abs(p.x-box.min.x);out.set(-1,0,0);
 const test=(v,x,y,z)=>{if(v<gap){gap=v;out.set(x,y,z);}};
 test(Math.abs(p.x-box.max.x),1,0,0);test(Math.abs(p.y-box.min.y),0,-1,0);
 test(Math.abs(p.y-box.max.y),0,1,0);test(Math.abs(p.z-box.min.z),0,0,-1);
 test(Math.abs(p.z-box.max.z),0,0,1);return out;
}
// Save only flush plates and shallow trim on playable supports before batching.
// Bounds come from the actual visible meshes, including instanced lane paint.
// Landed poses are appropriate: the game does not enable input during docking.
export function captureShotFloors(terrain,boxGeo,staticRoot,ship,obstacles){
 const plates=[],unitMat=new THREE.Matrix4(),localMat=new THREE.Matrix4(),crates=obstacles.filter(o=>o.id==='crate');
 const record=m=>{
  const e=m.elements;
  if(Math.abs(e[1])+Math.abs(e[4])+Math.abs(e[6])+Math.abs(e[9])>.0001||Math.abs(e[5])>.28)return;
  if(e[13]>.28&&!crates.some(o=>Math.abs(o.maxY-e[13])<.13&&e[12]>=o.minX&&e[12]<=o.maxX&&e[14]>=o.minZ&&e[14]<=o.maxZ))return;
  plates.push(unit.clone().applyMatrix4(m));
 };
 for(const root of [staticRoot,ship])for(const mesh of root.children){
  if(mesh.geometry!==boxGeo||!mesh.visible)continue;mesh.updateWorldMatrix(true,false);
  if(mesh.isInstancedMesh){for(let n=0;n<mesh.count;n++){mesh.getMatrixAt(n,localMat);record(unitMat.multiplyMatrices(mesh.matrixWorld,localMat));}}
  else record(mesh.matrixWorld);
 }
 terrain.updateWorldMatrix(true,false);terrain.geometry.computeBoundingBox();
 const bounds=terrain.geometry.boundingBox.clone().applyMatrix4(terrain.matrixWorld);
 return {plates,terrain,bounds,flatY:terrain.geometry.attributes.position.getY(Math.floor(terrain.geometry.attributes.position.count/2))};
}
export function makeShotSurfaceProbe(arena){
 const visible=arena.walls?.shotSurfaces, floor=arena.walls?.shotFloor;
 if(!visible){return (o,d,limit,normal,material)=>{normal.copy(d).negate();const n=arena.blockDistance(o,d,limit);if(material)material.kind=n<limit?'metal':null;return n;};}
 const fence=visible.map(m=>({matrix:m,inv:m.clone().invert(),norm:new THREE.Matrix3().getNormalMatrix(m),broad:unit.clone().applyMatrix4(m)}));
 const ray=new THREE.Ray(),local=new THREE.Ray(),p=new THREE.Vector3(),world=new THREE.Vector3(),picker=new THREE.Raycaster(),hits=[];
 const insideFlat=p=>Math.abs(p.x)<24.5&&Math.abs(p.z)<23.5;
 return function surfaceDistance(origin,direction,max,normal,material){
  ray.origin.copy(origin);ray.direction.copy(direction).normalize();normal.copy(ray.direction).negate();
  let nearest=max,kind=null;
  for(const o of arena.obstacles){
   if(o.playerOnly||!o.box||!ray.intersectBox(o.box,p))continue;
   const d=p.distanceTo(origin);if(d<=.0001||d>=nearest)continue;nearest=d;kind=o.surface==='lunar'?'lunar':'metal';faceNormal(p,o.box,normal);
  }
  for(const f of fence){
   if(!ray.intersectsBox(f.broad))continue;
   local.copy(ray).applyMatrix4(f.inv);if(!local.intersectBox(unit,p))continue;
   const d=world.copy(p).applyMatrix4(f.matrix).distanceTo(origin);if(d<=.0001||d>=nearest)continue;
   nearest=d;kind='metal';faceNormal(p,unit,normal).applyNormalMatrix(f.norm);
  }
  if(floor&&ray.direction.y<-.00001){
   // Test the finitely bounded, actual top faces, not a world-wide metal plane.
   for(const b of floor.plates){const d=(b.max.y-origin.y)/ray.direction.y;if(d<=.0001||d>=nearest)continue;
    ray.at(d,p);if(p.x<b.min.x||p.x>b.max.x||p.z<b.min.z||p.z>b.max.z)continue;
    nearest=d;kind='metal';normal.set(0,1,0);
   }
   const t=(floor.flatY-origin.y)/ray.direction.y;ray.at(t,p);
   if(insideFlat(origin)&&insideFlat(p)){
    if(t>.0001&&t<nearest){nearest=t;kind='lunar';normal.set(0,1,0);}
   }else if(ray.intersectsBox(floor.bounds)){
    // Outside the truly flat playable patch use the existing relief triangles.
    picker.ray.copy(ray);picker.near=.0001;picker.far=nearest;hits.length=0;floor.terrain.raycast(picker,hits);
    for(const h of hits)if(h.distance<nearest){nearest=h.distance;kind='lunar';normal.copy(h.face.normal);}
   }
  }
  if(normal.dot(ray.direction)>0)normal.negate();if(material)material.kind=kind;return nearest;
 };
}

// One compact flat stamp: a charred center, an irregular exposed-metal rim,
// and a feathered-looking outer stain. The fifty existing slots are reused.
export function makeImpactStamp(){
 const n=13,pos=[0,0,0],colors=[.009,.013,.016],idx=[];
 const rings=[.034,.043,.076,.085],iron=new THREE.Color(0x90959b),soot=new THREE.Color(0x292a2b);
 const color=new THREE.Color();
 for(let r=0;r<4;r++)for(let j=0;j<n;j++){
  const t=2*Math.PI*j/n,fac=.91+.105*Math.sin(3*t+.4)+.065*Math.cos(5*t);
  const a=rings[r]*fac;pos.push(a*Math.cos(t),a*.84*Math.sin(t),0);
  if(r===0)color.setHex(0x211c1a);else if(r===1)color.copy(iron).multiplyScalar(j%5<2?.83:.26);
  else if(r===2)color.setHex(0x272323);else color.copy(soot);
  colors.push(color.r,color.g,color.b);
 }
 for(let j=0;j<n;j++){const k=(j+1)%n;idx.push(0,1+j,1+k);
  for(let r=0;r<3;r++){const s=1+r*n;idx.push(s+j,s+n+j,s+n+k,s+j,s+n+k,s+k);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeBoundingSphere();return g;
}
