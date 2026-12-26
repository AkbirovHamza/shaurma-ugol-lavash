import * as THREE from 'three';

// In-world cosmetic HUD selector. Picking a sign chooses an icon only;
// all combat, accuracy, hitboxes, ammunition and score remain external.
export const CROSSHAIR_STYLES=Object.freeze(['dot','cross','ring','diamond']);
export const CROSSHAIR_LABELS=Object.freeze({dot:'Точка',cross:'Крест',ring:'Кольцо',diamond:'Ромб'});
export const CROSSHAIR_STORAGE_KEY='echo-protocol-07.crosshair';
export const PANEL_POSITION=Object.freeze({x:21.02,y:1.72,z:2,yaw:-Math.PI/2});
export const PANEL_FACE_Z=.137;
const TILE_X=Object.freeze([-1.53,-.51,.51,1.53]),TILE_Y=-.075,TILE_HALF=.435;
const B=new THREE.BoxGeometry(1,1,1),R=new THREE.TorusGeometry(1,.08,6,36),S=new THREE.SphereGeometry(1,12,8),P=new THREE.PlaneGeometry(1,1);
const metal=(color,metalness=.6,roughness=.42)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const emit=(color,intensity=1.6)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.43});
const M={frame:metal(0x56707e),body:metal(0x182b38,.40,.52),trim:metal(0xacc4c4,.44,.38),dark:metal(0x0d1d2b,.14,.63),tile:metal(0x254557,.26,.54),cyan:emit(0x81edff,2.0),muted:emit(0x357f9b,.54),gold:emit(0xffcb7a,1.9)};
function mesh(parent,geo,mat,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function bar(parent,mat,x,y,z,w,h,d,rot=0){const m=mesh(parent,B,mat,x,y,z,w,h,d);m.rotation.z=rot;return m;}
function storageOrNull(){try{return globalThis.localStorage??null;}catch{return null;}}
function valid(style){return typeof style==='string'&&CROSSHAIR_STYLES.includes(style);}
function readChoice(storage){try{const v=storage?.getItem(CROSSHAIR_STORAGE_KEY);return valid(v)?v:'cross';}catch{return 'cross';}}
function writeChoice(storage,style){try{storage?.setItem(CROSSHAIR_STORAGE_KEY,style);}catch{/* storage can be disabled; keep session choice */}}

// Local text is painted once into a lightweight, original label texture.
// Node/non-DOM tests retain geometric glyphs with no external font or asset.
function labels(parent){
 try{
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=420;const c=canvas.getContext('2d');if(!c)return;
  c.clearRect(0,0,canvas.width,canvas.height);c.textAlign='center';c.textBaseline='middle';
  c.font='700 54px system-ui, sans-serif';c.fillStyle='#d2f8fc';c.fillText('ПРИЦЕЛЫ',512,47);
  c.font='600 23px system-ui, sans-serif';c.fillStyle='#8cd3e4';c.fillText('ВЫСТРЕЛ ПО ЗНАЧКУ — ВЫБОР',512,98);
  c.font='700 25px system-ui, sans-serif';c.fillStyle='#c9e6ef';
  for(let i=0;i<4;i++){const x=512+TILE_X[i]/4.45*1024;c.fillText(CROSSHAIR_LABELS[CROSSHAIR_STYLES[i]].toUpperCase(),x,355);}
  c.font='500 17px system-ui, sans-serif';c.fillStyle='#8bb9c8';c.fillText('КОСМЕТИЧЕСКАЯ НАСТРОЙКА • ЭХО 07',512,393);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.minFilter=THREE.LinearFilter;
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,alphaTest:.04});
  const m=mesh(parent,P,mat,0,0,.165,4.45,1.83,1);m.renderOrder=2;
 }catch{/* no canvas support; the four 3D glyphs still work */}
}
function makeGlyph(group,style){
 const z=.18,light=M.cyan;
 if(style==='dot'){mesh(group,S,light,0,0,z,.092,.092,.043);}
 else if(style==='cross'){
  for(const s of [-1,1]){bar(group,light,0,s*.175,z,.046,.16,.045);bar(group,light,s*.175,0,z,.16,.046,.045);}
  mesh(group,S,light,0,0,z,.038,.038,.028);
 }else if(style==='ring'){
  mesh(group,R,light,0,0,z,.224,.224,.30);
  mesh(group,S,light,0,0,z,.032,.032,.025);
 }else{
  const d=.166;for(const [x,y,a] of [[d,d,-Math.PI/4],[d,-d,Math.PI/4],[-d,-d,-Math.PI/4],[-d,d,Math.PI/4]])bar(group,light,x,y,z,.30,.043,.045,a);
 }
}
export class CrosshairPanel{
 constructor(scene,arena,{onSelect=()=>{},storage=storageOrNull(),position=PANEL_POSITION}={}){
  this.scene=scene;this.arena=arena;this.onSelect=onSelect;this.storage=storage;
  this.root=new THREE.Group();this.root.name='ECHО 07 cosmetic reticle console';
  this.root.position.set(position.x,position.y,position.z);this.root.rotation.y=position.yaw??PANEL_POSITION.yaw;scene.add(this.root);
  this.root.updateWorldMatrix(true,false);this.inverse=new THREE.Matrix4();this.ray=new THREE.Ray();this.localPoint=new THREE.Vector3();this.worldPoint=new THREE.Vector3();this.unit=new THREE.Vector3();
  // Compact wall-mounted UI at the inside of the converted existing module.
  mesh(this.root,B,M.body,0,0,-.045,4.45,1.84,.16);
  mesh(this.root,B,M.dark,0,0,.052,4.28,1.68,.04);
  for(const x of [-2.20,2.20]){bar(this.root,M.trim,x,0,.044,.08,1.84,.13);bar(this.root,M.cyan,x*.98,0,.13,.025,1.64,.025);}
  for(const y of [-.89,.89]){bar(this.root,M.frame,0,y,.048,4.45,.065,.14);bar(this.root,M.muted,0,y*.97,.132,4.14,.018,.020);}
  // Board ornaments and mounts face the entrance, independent of collision.
  for(const x of [-1.97,1.97]){bar(this.root,M.trim,x,.63,.123,.16,.32,.034);bar(this.root,M.gold,x,.66,.149,.055,.16,.018);}
  bar(this.root,M.muted,0,.313,.134,3.98,.016,.018);
  this.tiles=[];
  for(let index=0;index<CROSSHAIR_STYLES.length;index++){
   const id=CROSSHAIR_STYLES[index],group=new THREE.Group();group.position.set(TILE_X[index],TILE_Y,0);this.root.add(group);
   mesh(group,B,M.frame,0,0,.091,.90,.90,.09);mesh(group,B,M.tile,0,0,.128,.81,.81,.025);
   mesh(group,B,M.dark,0,0,.144,.70,.70,.007);
   const bars=[];
   for(const sign of [-1,1]){bars.push(bar(group,M.muted,sign*.402,0,.154,.028,.79,.023));bars.push(bar(group,M.muted,0,sign*.402,.154,.79,.028,.023));}
   // Individual indicator on top edge follows selected tile; no color-only cue
   // (small bright raised diamond plus same selection mirrored in HUD/pause select).
   const indicator=bar(group,M.gold,0,.388,.181,.085,.085,.04,Math.PI/4);indicator.visible=false;
   makeGlyph(group,id);
   this.tiles.push({id,index,group,bars,indicator,target:Object.freeze({kind:'crosshair',crosshairStyle:id})});
  }
  labels(this.root);
  this._style=readChoice(this.storage);this.flash=0;this.sync();this.onSelect(this._style);
 }
 get style(){return this._style}
 sync(){for(const tile of this.tiles){const active=tile.id===this._style;for(const b of tile.bars)b.material=active?M.gold:M.muted;tile.indicator.visible=active;tile.indicator.scale.set(.085,.085,.04);}}
 setStyle(style){if(!valid(style))return false;if(style===this._style)return true;this._style=style;writeChoice(this.storage,style);this.flash=.26;this.sync();this.onSelect(style);return true;}
 // Accept only this panel's own marker identity. Never interpret arbitrary
 // target objects as settings commands or mutate the game's enemy state.
 hit(target){const tile=this.tiles.find(t=>t.target===target);if(!tile)return false;this.setStyle(tile.id);this.flash=.26;return true;}
 update(dt){this.flash=Math.max(0,this.flash-Math.max(0,Number(dt)||0));const selected=this.tiles.find(t=>t.id===this._style);if(selected){const f=1+.22*Math.sin(Math.PI*this.flash/.26);selected.indicator.scale.set(.085*f,.085*f,.04);}}
 reset(){this.flash=0;this.sync();}
 // Rectangular UI picking in the *front face* of the in-world sign, not an
 // additional combat/physics mechanism. Main combines this with its preexisting
 // robots and wall limit and consumes a normal in-game shot.
 raycast(origin,direction,maxDistance=Infinity){
  if(!this.root.visible||!origin?.isVector3||!direction?.isVector3||direction.lengthSq()<1e-12||!(maxDistance>0))return null;
  this.unit.copy(direction).normalize();this.root.updateWorldMatrix(true,false);this.inverse.copy(this.root.matrixWorld).invert();this.ray.set(origin,this.unit).applyMatrix4(this.inverse);
  if(this.ray.direction.z>=-1e-7||this.ray.origin.z<=PANEL_FACE_Z)return null;
  const t=(PANEL_FACE_Z-this.ray.origin.z)/this.ray.direction.z;if(t<=0)return null;
  this.ray.at(t,this.localPoint);if(Math.abs(this.localPoint.y-TILE_Y)>TILE_HALF)return null;
  const tile=this.tiles.find(i=>Math.abs(this.localPoint.x-TILE_X[i.index])<=TILE_HALF);if(!tile)return null;
  this.worldPoint.copy(this.localPoint).applyMatrix4(this.root.matrixWorld);const distance=this.worldPoint.distanceTo(origin);
  // Respect the wall/visibility bound, including when a caller has omitted it.
  let limit=maxDistance;
  if(typeof this.arena?.blockDistance==='function')limit=Math.min(limit,this.arena.blockDistance(origin,this.unit,Number.isFinite(maxDistance)?maxDistance:100));
  if(!Number.isFinite(distance)||distance>=limit-1e-6)return null;
  return {target:tile.target,distance};
 }
}
