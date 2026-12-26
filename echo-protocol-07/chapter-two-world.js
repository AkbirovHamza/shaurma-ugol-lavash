import * as THREE from 'three';
import {SeleneBoarding,BOARD_POINT} from './selene-boarding.js';
export {BOARD_POINT};

// Authored science-fiction aftermath; no engineering or trajectory model.
export const CRATER=Object.freeze({x:12,z:4,radius:5.8,depth:2.55});
export const SELENE_DOOR=Object.freeze({x:15,z:-30.45});
export const HANGAR_CLEARANCE=Object.freeze({minX:4.15,maxX:25.85,minZ:-60.75,maxZ:-30.48});
export const CHAPTER_BOUNDS=Object.freeze({minX:-30,maxX:30,minZ:-61.5,maxZ:28});
const CRATER_PATCH={minX:0,maxX:24,minZ:-8,maxZ:16,nx:96,nz:96};
const FOUNDATION_PATCH={minX:2,maxX:30,minZ:-66,maxZ:-24,nx:56,nz:84};
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const angleDifference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function craterShape(x,z,base){
 const dx=x-CRATER.x,dz=z-CRATER.z,r=Math.hypot(dx,dz),a=Math.atan2(dz,dx);
 const R=CRATER.radius*(1+.075*Math.sin(a*3+.4)+.06*Math.cos(a*7-.8)+.027*Math.sin(a*13));
 const s=r/R,north=Math.exp(-((angleDifference(a,-1.80)/.42)**2)),rim=Math.exp(-(((s-.95)/.108)**2));
 const bowl=-CRATER.depth*Math.pow(Math.max(0,1-s*s),1.31);
 const wall=smooth((s-.23)/.25)*(1-smooth((s-.83)/.25));
 const facets=.13*Math.sin(a*11+s*13)+.10*Math.sin(a*19-s*8)+.09*Math.cos(a*6+s*29);
 const crest=(.64+.16*Math.sin(a*9)+.11*Math.cos(a*17))*(1-.82*north),outer=.065*Math.sin(a*23+s*34)*Math.exp(-(((s-1.11)/.34)**2));
 const y=base+bowl+rim*crest+wall*facets+outer;
 return s>=1.55?base:mix(y,base,smooth((s-1.25)/.30));
}
function inside(x,z,b){return x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ;}
function craterColor(x,z){const dx=x-CRATER.x,dz=z-CRATER.z,r=Math.hypot(dx,dz),a=Math.atan2(dz,dx),s=r/CRATER.radius;
 const burn=1-smooth((s-.12)/.65),rim=Math.exp(-(((s-.91)/.19)**2)),band=Math.sin(s*42+a*7)*.5+.5,chip=Math.sin(x*5.7+z*2.9)*Math.cos(z*4.8-x*.71)*.05;
 const shade=1-.50*burn-.12*rim+.055*rim*band+chip*(1-smooth((s-1.1)/.4));
 return [Math.max(.25,shade)*(1-.05*burn),Math.max(.24,shade)*(1-.13*burn),Math.max(.23,shade)*(1-.19*burn)];}
function cutGround(geometry,rects){const g=geometry.clone(),pos=g.attributes.position,index=g.index.array,filtered=[];
 for(let i=0;i<index.length;i+=3){const ia=index[i],ib=index[i+1],ic=index[i+2],x=(pos.getX(ia)+pos.getX(ib)+pos.getX(ic))/3,z=(pos.getZ(ia)+pos.getZ(ib)+pos.getZ(ic))/3;if(!rects.some(b=>inside(x,z,b)))filtered.push(ia,ib,ic);}
 g.setIndex(filtered);g.computeVertexNormals();return g;}
// Geometry and support sampler use identical triangles, not a flat collider.
function patch(rect,heightFn,material,{colorFn=null}={}){
 const {minX,maxX,minZ,maxZ,nx,nz}=rect,w=maxX-minX,d=maxZ-minZ,geo=new THREE.PlaneGeometry(w,d,nx,nz);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,uv=geo.attributes.uv,heights=new Float32Array(p.count),colors=colorFn?new Float32Array(p.count*3):null;
 for(let i=0;i<p.count;i++){const x=p.getX(i)+(minX+maxX)/2,z=p.getZ(i)+(minZ+maxZ)/2,y=heightFn(x,z);p.setXYZ(i,x,y,z);uv.setXY(i,(x+110)/220,(110-z)/220);heights[i]=y;if(colors)colors.set(colorFn(x,z),i*3);}
 if(colors)geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();geo.computeBoundingSphere();const mesh=new THREE.Mesh(geo,material);mesh.receiveShadow=true;
 function sample(x,z){const gx=Math.max(0,Math.min(nx-1e-6,(x-minX)*nx/w)),gz=Math.max(0,Math.min(nz-1e-6,(z-minZ)*nz/d)),i=Math.floor(gx),j=Math.floor(gz),u=gx-i,v=gz-j,k=j*(nx+1)+i,a=heights[k],b=heights[k+nx+1],c=heights[k+1],e=heights[k+nx+2];return u+v<=1?a+(c-a)*u+(b-a)*v:e+(b-e)*(1-u)+(c-e)*(1-v);}
 return {mesh,sample,rect};
}
const mat=(color,metalness=.5,roughness=.65)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const glow=(color,intensity=1.5)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.5});
function textPlate(text,tint='#8ae4e8'){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=132;const c=canvas.getContext('2d');c.fillStyle='#13242d';c.fillRect(0,0,768,132);c.fillStyle=tint;c.fillRect(12,10,744,3);c.fillRect(12,119,744,3);c.font='bold 59px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(text,384,68);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,toneMapped:false});
}
function boxCollision(x,y,z,w,h,d,id,opts={}){return {id,surface:opts.surface||'metal',walkable:!!opts.walkable,minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2,box:new THREE.Box3(new THREE.Vector3(x-w/2,y-h/2,z-d/2),new THREE.Vector3(x+w/2,y+h/2,z+d/2))};}
function normalizedLunarStone(){const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=.93+.13*Math.sin(x*9+y*17+z*13)+.052*Math.cos(x*21-z*19);p.setXYZ(i,x*n,y*n,z*n);}g.computeVertexNormals();return g;}
function instanceBatch(root,g,m,items){if(!items.length)return null;const inst=new THREE.InstancedMesh(g,m,items.length),o=new THREE.Object3D();inst.castShadow=true;inst.receiveShadow=true;for(let i=0;i<items.length;i++){const z=items[i];o.position.set(...z.p);o.rotation.set(...z.r);o.scale.set(...z.s);o.updateMatrix();inst.setMatrixAt(i,o.matrix);if(z.color)inst.setColorAt(i,new THREE.Color(z.color));}inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();root.add(inst);return inst;}

export class ChapterTwoWorld{
 constructor(scene,arena){this.scene=scene;this.arena=arena;this.base=arena.chapterTwoBase;if(!this.base)throw Error('Chapter II requires reversible aftermath arena hook');this.root=new THREE.Group();this.root.name='CHAPTER II · SELENE aftermath';this.root.visible=false;scene.add(this.root);this.active=false;this.built=false;this.colliders=[];this.originalGround=null;this.t=0;}
 heightAt(x,z){if(this.crater&&inside(x,z,this.crater.rect))return this.crater.sample(x,z);if(this.foundation&&inside(x,z,this.foundation.rect))return this.foundation.sample(x,z);return this.base.groundHeightAt(x,z);}
 build(){if(this.built)return;this.built=true;const original=this.base.ground,baseH=this.base.groundHeightAt;this.originalGround=original.geometry;this.cutGeometry=cutGround(original.geometry,[CRATER_PATCH,FOUNDATION_PATCH]);
  this.craterMaterial=original.material.clone();this.craterMaterial.vertexColors=true;this.crater=this.makeCrater(baseH);this.root.add(this.crater.mesh);
  this.foundationMaterial=original.material.clone();this.foundation=patch(FOUNDATION_PATCH,(x,z)=>{const edge=Math.min(x-FOUNDATION_PATCH.minX,FOUNDATION_PATCH.maxX-x,z-FOUNDATION_PATCH.minZ,FOUNDATION_PATCH.maxZ-z);return mix(baseH(x,z),-.07,smooth(edge/2.5));},this.foundationMaterial);this.root.add(this.foundation.mesh);
  this.makeWreckage();this.makeSelene();this.makeDust();if(this.quality)this.boarding.setQuality(this.quality);
 }
 makeCrater(baseH){return patch(CRATER_PATCH,(x,z)=>craterShape(x,z,baseH(x,z)),this.craterMaterial,{colorFn:craterColor});}
 syncSurfaceMaterials(){for(const m of [this.craterMaterial,this.foundationMaterial]){const original=this.base.ground.material;for(const k of ['map','normalMap','roughnessMap','bumpMap','roughness','metalness','bumpScale','envMap','envMapIntensity'])m[k]=original[k];m.normalScale.copy(original.normalScale);m.needsUpdate=true;}this.lastSurfaceMap=this.base.ground.material.map;if(this.rockMaterial){for(const k of ['map','normalMap','roughnessMap','bumpMap']){this.rockMaterial[k]?.dispose();const tex=this.base.ground.material[k];this.rockMaterial[k]=tex?.clone()||null;if(this.rockMaterial[k]){this.rockMaterial[k].repeat.set(1.65,1.65);this.rockMaterial[k].needsUpdate=true;}}this.rockMaterial.normalScale.set(.66,.66);this.rockMaterial.bumpScale=.035;this.rockMaterial.needsUpdate=true;}}
 activate(){if(this.active)return false;this.build();this.syncSurfaceMaterials();this.base.ground.geometry=this.cutGeometry;this.root.visible=true;this.boarding.reset();this.base.setPhysics(true,{bounds:CHAPTER_BOUNDS,groundHeight:(x,z)=>this.heightAt(x,z),colliders:this.colliders,interiorClearance:HANGAR_CLEARANCE});this.base.enterSkyAftermath();this.active=true;this.t=0;
  // The wearer is not on a flat y=0 plane any more; preserve metal support
  // sounds outside the crater and lunar footfalls on its actual depressed floor.
  this.oldFootstepSurface=this.arena.footstepSurface;this.arena.footstepSurface=p=>{for(const o of this.arena.obstacles){if(o.surface==='metal'&&Math.abs(o.maxY-p.y)<.06&&p.x+.43>o.minX&&p.x-.43<o.maxX&&p.z+.43>o.minZ&&p.z-.43<o.maxZ)return 'metal';}if(Math.abs(p.y-this.heightAt(p.x,p.z))>.065)return null;const metal=(Math.abs(p.x)<4.5&&p.z>=-18&&p.z<=6)||(Math.abs(p.x)<7.5&&p.z>=12.15&&p.z<=22.65);return metal?'metal':'lunar';};return true;}
 deactivate(){if(!this.active)return false;this.root.visible=false;this.base.ground.geometry=this.originalGround;this.base.setPhysics(false);if(this.oldFootstepSurface)this.arena.footstepSurface=this.oldFootstepSurface;else delete this.arena.footstepSurface;this.active=false;return true;}
 makeWreckage(){const rand=rng(8707),stoneGeo=normalizedLunarStone(),stones=[],steel=[],black=[],warning=[];const o=[];
  for(let i=0;i<155;i++){const a=rand()*Math.PI*2,r=1.35+Math.pow(rand(),.62)*7.0;const north=Math.abs(angleDifference(a,-1.8))<.27;if(north&&r>2.0)continue;const x=CRATER.x+Math.cos(a)*r,z=CRATER.z+Math.sin(a)*r,major=i%15===0&&!(z<CRATER.z-1.6&&Math.abs(x-CRATER.x)<1.55),s=major?.36+rand()*.31:.055+Math.pow(rand(),1.7)*.24,sy=s*(.38+rand()*.8),sx=s*(.7+rand()*.7),sz=s*(.75+rand()*.7),y=this.heightAt(x,z)+sy*.26;
   const tint=new THREE.Color(major?0x677078:0x85817d).multiplyScalar(.69+rand()*.34);stones.push({p:[x,y,z],r:[rand()*.9,rand()*6.28,rand()*.85],s:[sx,sy,sz],color:tint});if(major)this.colliders.push(boxCollision(x,y+.13,z,sx*1.65,sy*1.6,sz*1.65,'impact-rock',{surface:'lunar'}));}
  // Broken ring is a discontinuous field of bent posts and separated rails.
  // Leave the north passage to the industrial building quite visibly clear.
  for(const z of [-20,23])for(let x=-22;x<23;x+=4.5){if(z<0&&x>7&&x<20)continue;const zz=z+(rand()-.5)*1.25,yy=this.heightAt(x,zz),a=(rand()-.5)*1.8;
   steel.push({p:[x,yy+.23,zz],r:[.06,a,.18*(rand()-.5)],s:[1.2+rand()*1.8,.33,.41]});if(rand()>.36){const ht=.7+rand()*1.15;black.push({p:[x+.35,yy+ht*.44,zz],r:[.25*(rand()-.5),a,.48*(rand()-.5)],s:[.28,ht,.38]});this.colliders.push(boxCollision(x+.35,yy+ht*.44,zz,.42,ht,.51,'perimeter-wreck'));}if(rand()>.3)warning.push({p:[x,yy+.43,zz],r:[0,a,.1],s:[.57,.055,.11]});}
  for(const x of [-24,24])for(let z=-18;z<23;z+=4.5){if(rand()<.25)continue;const xx=x+(rand()-.5)*1.15,y=this.heightAt(xx,z),a=Math.PI/2+(rand()-.5)*.8;steel.push({p:[xx,y+.22,z],r:[.04,a,.1*(rand()-.5)],s:[1.2+rand()*1.4,.31,.44]});black.push({p:[xx,y+.55,z+.4],r:[.25,a,.41*(rand()-.5)],s:[.24,.95,.27]});}
  // Two impact-adjacent container shells became non-interactive scattered
  // fragments, not floating intact crates over the crater's sidewalls.
  for(const [x,z] of [[8,10],[14,-2]])for(let i=0;i<13;i++){const xx=x+(rand()-.5)*3.3,zz=z+(rand()-.5)*2.6,y=this.heightAt(xx,zz);black.push({p:[xx,y+.15,zz],r:[rand(),rand()*6,rand()*.7],s:[.18+rand()*.37,.12+rand()*.25,.23+rand()*.67]});}
  this.rockMaterial=mat(0xc8c3bd,.03,.96);instanceBatch(this.root,stoneGeo,this.rockMaterial,stones);const box=new THREE.BoxGeometry(1,1,1);instanceBatch(this.root,box,mat(0x687683,.63,.79),steel);instanceBatch(this.root,box,mat(0x303740,.48,.89),black);instanceBatch(this.root,box,glow(0x884a22,.32),warning);
 }
 makeSelene(){const group=new THREE.Group();group.name='SELENE 07 open corridor and launch hangar';this.root.add(group);const geom=new THREE.BoxGeometry(1,1,1),m={wall:mat(0x46525b,.55,.72),panel:mat(0x283641,.51,.73),steel:mat(0xa6aeb2,.66,.48),dark:mat(0x101b23,.36,.78),floor:mat(0x59636a,.48,.81),amber:glow(0xff9f42,1.15),cyan:glow(0x88d7e8,1.55),soft:glow(0xd0edf3,1.3),white:mat(0xc0c6c6,.4,.59),glass:mat(0x0d334b,.75,.22)};
  const wallMap=this.base.metalMap?.clone(),floorMap=this.base.deckMap?.clone();if(wallMap){wallMap.repeat.set(3.2,3.2);wallMap.needsUpdate=true;}if(floorMap){floorMap.repeat.set(6,7);floorMap.needsUpdate=true;}for(const k of ['wall','panel','steel','dark','white'])m[k].map=wallMap||null;m.floor.map=floorMap||null;
  const add=(x,y,z,w,h,d,material,collision='',opts={})=>{const mesh=new THREE.Mesh(geom,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=!!collision&&!opts.walkable;mesh.receiveShadow=true;group.add(mesh);if(collision)this.colliders.push(boxCollision(x,y,z,w,h,d,collision,opts));return mesh;};
  const floor={walkable:true,surface:'metal'};
  add(15,.01,-35.0,19,.16,9,m.floor,'selene-floor',floor);
  add(15,.01,-50,21.4,.16,21,m.floor,'selene-floor',floor);
  add(15,.005,-29.3,6,.12,2.4,m.steel,'selene-threshold',floor);
  // The actual Chapter I hangar's canopy, towers, roof, jambs, cyan panels
  // and its original sign still stand in place in arena.js. Replace only
  // its previously solid 19 × 5.2 × 9 volume with a matching hollow shell,
  // exactly along the same face at z=-30.5; extend the bay *behind* it.
  const outer=this.base.hangarMaterials?.dark||m.wall,shutter=this.base.hangarMaterials?.black||m.dark,rails=this.base.hangarMaterials?.steel||m.steel;
  for(const side of [-1,1]){
   add(15+side*9.27,2.6,-35.12,.46,5.2,9.24,outer,'selene-wall');
   add(15+side*6.65,2.6,-30.73,5.7,5.2,.46,outer,'selene-facade');
   // Taller full-size annex begins *behind* the unchanged original roof,
   // with wider shoulders to preserve clear passage around the transporter.
   add(15+side*10.47,2.95,-50,.46,5.9,21,outer,'selene-bay-side');
   add(15+side*9.97,2.95,-39.55,1.46,5.9,.46,outer,'selene-bay-shoulder');
  }
  add(15,4.67,-30.73,7.6,1.06,.46,outer,'selene-lintel');add(15,2.95,-60.5,21.4,5.9,.46,outer,'selene-back');
  // The exact original canopy and sign remain untouched. Only the rear
  // roof rises within its existing distant upper silhouette.
  add(15,5.04,-35.0,19,.24,9,outer,'selene-ceiling');
  add(15,5.48,-39.55,19,.66,.42,outer,'selene-shoulder-header');
  add(15,5.8,-50,21.4,.30,21,outer,'selene-ceiling');
  add(15,6.00,-50,20.8,.15,20.8,rails);
  // The exact same black sectional shutter is now partly retracted beyond
  // its jamb. Reuse its original rail material, spacing and visual profile.
  // No new sign or fake arch covers the existing SELENE 07 insignia.
  for(const side of [-1,1]){
   const x=15+side*3.65;
   add(x,2.43,-30.45,1.3,4.55,.14,shutter,'selene-open-door-panel');
   for(let j=0;j<8;j++)add(x,0.48+j*.49,-30.34,1.25,.055,.14,rails);
   add(15+side*3.03,2.2,-30.34,.075,4.1,.12,rails);
  }
  // The outer solar wings remain the old meshes. Their small ground posts
  // are now physical objects beyond the broken perimeter; the middle array
  // fell clear of the route, leaving two broken segments along its edges.
  for(const side of [-1,1]){
   const x=15+side*5.7;
   const post=add(x,1.8,-27.1,.22,3.6,.22,rails,'selene-solar-post');post.visible=!this.base.solarDetailsVisible;(this.lowSolarPosts||(this.lowSolarPosts=[])).push(post);
   const xx=15+side*4.65,z=-26.9+side*.52,y=this.heightAt(xx,z);
   const scrap=add(xx,y+.13,z,1.8,.13,.92,rails);scrap.rotation.y=side*.37;scrap.rotation.z=side*.10;
   const bent=add(xx+side*.16,y+.23,z-.04,1.55,.075,.76,shutter);bent.rotation.copy(scrap.rotation);
  }
  // Straight corridor into a broad launch bay. Raised illuminated ribs
  // provide depth cues rather than an invented objective or extra gameplay.
  for(const side of [-1,1]){
   add(15+side*3.35,2.05,-34.9,.26,4.10,8.35,m.panel,'selene-corridor-wall');
   for(let j=0;j<5;j++){const z=-31.4-j*1.70;add(15+side*3.14,2.03,z,.19,4.08,.14,m.steel);add(15+side*3.18,1.15,z,.05,.22,.52,m.cyan);}
   for(let j=0;j<7;j++){const z=-40.2-j*2.9;add(15+side*10.12,2.73,z,.22,5.46,.24,m.steel);add(15+side*9.90,4.07,z,.12,.20,1.5,m.soft);}
  }
  for(let j=0;j<5;j++){const z=-31.2-j*1.85;add(15,4.12,z,6.42,.19,.26,m.steel,'selene-corridor-header');add(15,4.0,z,2.45,.04,.16,m.soft);}
  for(let j=0;j<8;j++){const z=-30.7-j*2.0;for(const side of [-1,1])add(15+side*2.15,.095,z,.075,.025,.75,m.cyan);}
  for(let j=0;j<7;j++){const z=-40.2-j*2.9;add(15,5.45,z,19.5,.23,.27,m.steel);add(15,5.28,z,7.3,.06,.22,m.soft);}
  // Storage is well outside the exact full-size wing and walking envelope.
  for(const side of [-1,1])for(let j=0;j<3;j++){const x=15+side*8.85,z=-43.0-j*5.25;add(x,.66,z,1.7,1.3,1.28,m.panel,'selene-storage');add(x,1.32,z,1.68,.07,1.26,m.steel);add(x,.85,z+.651,.76,.17,.025,m.amber);}
  for(const [x,y,z,power,color] of [[15,3.7,-32.8,34,0x9fe0ff],[15,3.7,-37.4,32,0xc0e8ff],[15,5.0,-44,58,0xd2e6ef],[15,5.0,-50,42,0x75bce4],[15,5.05,-56,46,0xd2e6ef]]){const l=new THREE.PointLight(color,power,12,2);l.position.set(x,y,z);group.add(l);}
  this.makeTransport(group,m,add);
  // Simple decorative exterior approach beacons, all physically out of the
  // walking centerline and the broken northern fence's clear passage.
  for(const z of [-22.3,-25.5,-28.3])for(const side of [-1,1]){const x=15+side*2.9,y=this.heightAt(x,z);add(x,y+.21,z,.15,.41,.15,m.steel);add(x,y+.45,z,.24,.14,.24,m.cyan);}
 }
 makeTransport(group,m,add){
  add(15,.112,-52,14.4,.044,11.5,m.dark,'selene-launch-pad',{walkable:true,surface:'metal'});for(const side of [-1,1])add(15+side*7.1,.145,-52,.09,.024,11.5,m.amber);
  this.boarding=new SeleneBoarding(group,m,this.colliders);this.vehicle=this.boarding.root;this.boardMarker=this.boarding.marker;
 }
 setQuality(tier){this.quality=tier;this.boarding?.setQuality(tier);}

 makeDust(){const rand=rng(3307),positions=[];for(let i=0;i<90;i++){const a=rand()*6.28,r=1+rand()*7,x=CRATER.x+Math.cos(a)*r,z=CRATER.z+Math.sin(a)*r;positions.push(x,this.heightAt(x,z)+.07+rand()*2.2,z);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));const n=32,pix=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,d=Math.hypot((x+.5)/n-.5,(y+.5)/n-.5)*2;pix[i]=pix[i+1]=pix[i+2]=255;pix[i+3]=Math.round(255*Math.max(0,1-d)**2);}const sprite=new THREE.DataTexture(pix,n,n,THREE.RGBAFormat);sprite.needsUpdate=true;this.dust=new THREE.Points(g,new THREE.PointsMaterial({map:sprite,color:0xaeb9be,size:.065,transparent:true,opacity:.23,depthWrite:false}));this.dust.frustumCulled=false;this.root.add(this.dust);}
 update(dt,reduced=false){if(!this.active)return;for(const post of this.lowSolarPosts||[])post.visible=!this.base.solarDetailsVisible;if(this.lastSurfaceMap!==this.base.ground.material.map)this.syncSurfaceMaterials();this.t+=dt;if(this.dust){this.dust.visible=!reduced&&this.t<22;this.dust.material.opacity=.26*(1-smooth((this.t-6)/16));this.dust.position.y=reduced?0:Math.min(.54,this.t*.027);}this.boarding?.updateMarker(this.t);}
}
