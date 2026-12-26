import * as THREE from 'three';
// PDF intermediate stage: exactly three reversible stationary electronic targets.
export class Targets{
 constructor(scene){this.scene=scene;this.targets=[[-6,4],[6,2],[-7,-6]].map(([x,z])=>{const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);const mat=new THREE.MeshStandardMaterial({color:0xf0ac58,emissive:0x8c4f15});const stand=new THREE.Mesh(new THREE.BoxGeometry(.8,1.3,.22),new THREE.MeshStandardMaterial({color:0x263743}));stand.position.y=.65;const disk=new THREE.Mesh(new THREE.CylinderGeometry(.56,.56,.14,24),mat);disk.rotation.x=Math.PI/2;disk.position.y=1.43;group.add(stand,disk);return{group,stand,disk,mat,down:0,hitbox:new THREE.Sphere(new THREE.Vector3(x,1.43,z),.64)};});}
 raycast(origin,dir,max){const ray=new THREE.Ray(origin,dir),p=new THREE.Vector3();let best=null;for(const t of this.targets){if(t.down>0||!ray.intersectSphere(t.hitbox,p))continue;const d=origin.distanceTo(p);if(d<max&&(!best||d<best.distance))best={target:t,distance:d};}return best}
 hit(t){if(t.down>0)return;t.down=3;t.mat.emissive.setHex(0x55ffee);t.group.rotation.x=Math.PI/2}
 update(dt){for(const t of this.targets){if(t.down<=0)continue;t.down=Math.max(0,t.down-dt);if(t.down<=1e-6){t.down=0;t.group.rotation.x=0;t.mat.emissive.setHex(0x8c4f15)}}}
 dispose(){for(const t of this.targets){this.scene.remove(t.group);t.stand.geometry.dispose();t.stand.material.dispose();t.disk.geometry.dispose();t.mat.dispose()}}
}
