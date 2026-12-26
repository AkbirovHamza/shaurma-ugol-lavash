import * as THREE from 'three';
import {createFlightHighArt,createLandedCraftHighArt} from './mars-cabin-art.js';
import {createMarsHighArt} from './mars-terrain-art.js';
import {createSeleneTransportExterior,decorateSeleneHatchLeaf} from './selene-transport-art.js';
import {MarsAirlock} from './mars-airlock.js';
import {createMarsExpansion} from './mars-expansion-art.js';

// Fictional, purely authored visual scenes. No flight/propulsion simulation,
// external models, media, textures or network access. The caller owns input
// during the story, and restores normal exploration only after onArrive.
const FLIGHT=5,BLACK=.30,LANDING=3.65,ARRIVAL=.75;
export const MARS_TRANSFER_TIMES=Object.freeze({flight:FLIGHT,black:BLACK,landing:LANDING,arrival:ARRIVAL});
export const MARS_SPAWN=Object.freeze({x:0,y:.15,z:17.65});
export const MARS_EXIT=Object.freeze({x:0,y:.08,z:9.55});
export const MARS_BOUNDS=Object.freeze({minX:-30,maxX:30,minZ:-26,maxZ:26});
const TAU=Math.PI*2;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const rnd=seed=>()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
function hash(x,y,s){let a=Math.imul(x+17,1597334677)^Math.imul(y+71,3812015801)^Math.imul(s+29,3266489917);a=Math.imul(a^(a>>>13),2246822519);return ((a^(a>>>16))>>>0)/4294967295;}
function noise(x,y,s){
 const ix=Math.floor(x),iy=Math.floor(y),u=ease(x-ix),v=ease(y-iy);
 return mix(mix(hash(ix,iy,s),hash(ix+1,iy,s),u),mix(hash(ix,iy+1,s),hash(ix+1,iy+1,s),u),v);
}
function fBm(x,y,s){return .51*noise(x,y,s)+.27*noise(x*2.03,y*2.03,s+5)+.14*noise(x*4.4,y*4.4,s+19)+.08*noise(x*8.6,y*8.6,s+37);}
function tileNoise(u,v,cells,s){
 const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y),a=ease(x-ix),b=ease(y-iy),wrap=i=>((i%cells)+cells)%cells;
 return mix(mix(hash(wrap(ix),wrap(iy),s),hash(wrap(ix+1),wrap(iy),s),a),mix(hash(wrap(ix),wrap(iy+1),s),hash(wrap(ix+1),wrap(iy+1),s),a),b);
}
function tileFbm(u,v,n,s){return .51*tileNoise(u,v,n,s)+.27*tileNoise(u,v,n*2,s+5)+.14*tileNoise(u,v,n*4,s+19)+.08*tileNoise(u,v,n*8,s+37);}

const armorOutline=new THREE.Shape();[[-.43,-.30],[-.30,-.43],[.30,-.43],[.43,-.30],[.43,.30],[.30,.43],[-.30,.43],[-.43,.30]].forEach(([x,y],i)=>i?armorOutline.lineTo(x,y):armorOutline.moveTo(x,y));armorOutline.closePath();
const BEVEL=new THREE.ExtrudeGeometry(armorOutline,{depth:.86,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:3,steps:1});BEVEL.translate(0,0,-.43);
const BOX=new THREE.BoxGeometry(1,1,1),SPHERE=new THREE.SphereGeometry(1,24,16),CYLINDER=new THREE.CylinderGeometry(1,1,1,24),OCT=new THREE.CylinderGeometry(1,1,1,8),RING=new THREE.TorusGeometry(1,.018,8,64);
function material(color,metal=.38,rough=.7,extra={}){return new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough,...extra});}
function glow(color,intensity=.9){return material(color,.18,.52,{emissive:color,emissiveIntensity:intensity});}
function object(parent,geo,mat,x,y,z,sx=1,sy=1,sz=1){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
const box=(p,m,x,y,z,w,h,d)=>object(p,BOX,m,x,y,z,w,h,d);
const armored=(p,m,x,y,z,w,h,d)=>object(p,BEVEL,m,x,y,z,w,h,d);
function contour(p,m,points,z0,depth){
 const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:2,steps:1});
 return object(p,geo,m,0,0,z0);
}
function surfacePlate(p,m,points,y,thickness){
 const n=points.length,pos=[],idx=[];
 for(const a of [y-thickness/2,y+thickness/2])for(const [x,z] of points)pos.push(x,a,z);
 for(let i=1;i<n-1;i++){idx.push(0,i,i+1,n,n+i+1,n+i);}
 for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,n+j,i,n+j,n+i);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 return object(p,g,m,0,0,0);
}

const cyl=(p,m,x,y,z,r,h)=>object(p,CYLINDER,m,x,y,z,r,h,r);
const sphere=(p,m,x,y,z,r)=>object(p,SPHERE,m,x,y,z,r,r,r);
const group=(p,x=0,y=0,z=0)=>{const a=new THREE.Group();a.position.set(x,y,z);p.add(a);return a;};
function dataTex(w,h,paint,repeat=false){
 const a=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,v=paint(x/w,y/h,x,y);a[i]=Math.round(v[0]);a[i+1]=Math.round(v[1]);a[i+2]=Math.round(v[2]);a[i+3]=255;}
 const t=new THREE.DataTexture(a,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=THREE.SRGBColorSpace;t.flipY=true;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;
 if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;
}
function marsGlobeTexture(){
 const scars=Array.from({length:28},(_,i)=>({x:hash(i,8,4),y:.12+hash(i,2,7)*.76,r:.015+hash(i,8,6)*.064,d:.07+hash(i,8,2)*.21}));
 return dataTex(768,384,(u,v,x,y)=>{
  const lon=u*TAU,lat=(v-.5)*Math.PI,a=Math.cos(lon)*2.5,b=Math.sin(lon)*2.5;
  const broad=fBm(a+5,b+v*5,73),fine=fBm(u*19,v*10,54),dust=fBm(a*3+12,b*3+v*8,11);
  const bands=.5+.5*Math.sin(lat*8+2.2*broad+Math.sin(lon*2.3)*.65),dark=ease((.54-broad)*5)*.49;
  let c=.48+.19*broad+.13*dust+.11*fine+.055*bands-dark*.45;
  for(const s of scars){let dx=Math.abs(u-s.x);dx=Math.min(dx,1-dx)*1.8;const d=Math.hypot(dx,v-s.y)/s.r;if(d<1.46)c-=s.d*(1-clamp(d))*.32-.062*Math.exp(-((d-1)**2)*44);}
  const polar=ease((Math.abs(lat)-1.21)*4.3)*(.64+.36*dust),r=clamp(c*1.27+.11),g=clamp(.17+.49*c),bl=clamp(.10+.35*c);
  return [255*mix(r,.87,polar),255*mix(g,.81,polar),255*mix(bl,.73,polar)];
 });
}
function regolithMap(){
 return dataTex(768,768,(u,v,x,y)=>{
  const broad=tileFbm(u,v,7,72),streak=tileFbm(u+Math.sin(v*TAU)*.035,v,16,190),grain=hash(x,y,145)-.5;
  const dust=.5+.5*Math.sin((u+v*.47)*TAU*7+9*broad+2*streak),stone=hash(x>>1,y>>1,244);
  const c=.33+.35*broad+.17*streak+.10*grain+.045*dust+(stone>.985?.07:0);
  return [255*clamp(.22+c*.73),255*clamp(.13+c*.55),255*clamp(.08+c*.41)];
 },true);
}
function metalMap(){
 return dataTex(256,256,(u,v,x,y)=>{
  const n=hash(x,y,78)-.5,streak=.45*(hash(x>>3,y,9)-.5),wide=fBm(u*6,v*9,88)-.5;
  const line=(x%53<1&&y%12<6)?.09:0,shade=.78+.10*n+.10*streak+.15*wide-line;
  return [255*shade,255*(shade+.01),255*(shade+.02)];
 },true);
}
function sign(root,text,x,y,z,w,h,{color='#b9e8e8',bg='#141c22',yaw=0}={}){
 if(typeof document==='undefined')return null;
 const cv=document.createElement('canvas');cv.width=512;cv.height=128;
 const c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,512,128);c.strokeStyle='#6e8586';c.lineWidth=3;c.strokeRect(4,4,504,120);
 c.textAlign='center';c.textBaseline='middle';c.font='bold 43px monospace';c.fillStyle=color;c.fillText(text,256,57);c.font='14px monospace';c.fillStyle='#809499';c.fillText('ECHO  ·  SELENE TRANSIT',256,100);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
 const q=object(root,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false}),x,y,z);q.rotation.y=yaw;q.castShadow=false;return q;
}
function starField(scene){
 const r=rnd(2219),p=[],colors=[];for(let i=0;i<2000;i++){
  const z=r()*2-1,a=r()*TAU,d=200+r()*70,k=Math.sqrt(1-z*z),v=.28+r()*.70;
  p.push(Math.cos(a)*k*d,z*d,Math.sin(a)*k*d);colors.push(v*.86,v*.94,v);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 scene.add(new THREE.Points(g,new THREE.PointsMaterial({vertexColors:true,size:1.55,sizeAttenuation:false})));
}
function lights(scene,{mars=false}={}){
 scene.add(new THREE.HemisphereLight(mars?0xf9dfcc:0xb4cae5,mars?0x80665a:0x455b6a,mars?1.68:2.1));
 const key=new THREE.DirectionalLight(mars?0xffe0c8:0xe9f3ff,mars?2.25:2.65);key.position.set(-25,38,-18);key.castShadow=mars;
 key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=mars?-45:-38;key.shadow.camera.right=mars?45:38;key.shadow.camera.top=mars?45:38;key.shadow.camera.bottom=mars?-45:-38;key.shadow.camera.near=.1;key.shadow.camera.far=110;key.shadow.bias=-.00015;key.shadow.normalBias=.035;scene.add(key,key.target);
 const fill=new THREE.DirectionalLight(mars?0xcad3dc:0x94c6ef,mars?.96:1.60);fill.position.set(17,9,24);scene.add(fill);return key;
}
function palette(){
 const map=metalMap();
 return {shell:material(0x7d9196,.61,.59,{map}),dark:material(0x19252c,.35,.82),rib:material(0x566367,.62,.56,{map}),paper:material(0xbbbeb3,.43,.70,{map}),rust:material(0x8d4a2d,.36,.78,{map}),foam:material(0x353c3b,.1,.94),glass:material(0x739da4,.14,.12,{transparent:true,opacity:.11,depthWrite:false}),cyan:glow(0x65d4e4,1.3),amber:glow(0xf7ba66,1.05),blue:glow(0x468dba,.72),deck:material(0x465158,.48,.78,{map}),black:material(0x141d20,.32,.88)};
}
function seat(root,M,x,z){
 const p=group(root,x,0,z);box(p,M.rib,0,.24,0,.68,.43,.68);box(p,M.dark,0,.51,0,.76,.14,.78);
 box(p,M.foam,0,.66,.23,.70,.18,.73);const back=box(p,M.foam,0,1.02,.52,.65,.82,.16);back.rotation.x=-.11;
 for(const side of [-1,1]){box(p,M.rib,side*.37,.91,.15,.09,.16,.50);box(p,M.cyan,side*.37,1.02,-.03,.026,.027,.20);}
}
function flightScene(){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x03070b);starField(scene);lights(scene);
 const root=group(scene),M=palette();
 const cabinFill=new THREE.PointLight(0xc1dbff,14,13,2);cabinFill.position.set(0,2.75,.65);scene.add(cabinFill);
 box(root,M.deck,0,-.09,0,7.4,.18,12);box(root,M.dark,0,3.8,0,7.4,.22,12);
 // Cabin rear is also sealed throughout the space transit; the front
 // panoramic view is glazing, not an open passage to the sky.
 box(root,M.rib,0,1.84,5.84,7.26,3.69,.23);
 armored(root,M.shell,0,1.72,5.66,3.72,3.21,.12);
 box(root,M.dark,0,1.72,5.58,.045,2.88,.018);
 for(const side of [-1,1]){box(root,M.amber,side*1.63,1.6,5.58,.054,2.31,.021);armored(root,M.dark,side*1.28,1.28,5.56,.36,.33,.06);}
 sign(root,'TRANSIT / SEALED',0,3.24,5.57,2.78,.30,{yaw:Math.PI,color:'#edd8a8'});

 for(const side of [-1,1]){
  const x=side*3.65;box(root,M.rib,x,1.88,1.05,.26,3.76,9.3);
  box(root,M.paper,x,1.45,-2.4,.33,1.4,2.1);box(root,M.dark,x,2.9,-2.4,.31,1.36,2.1);
  for(let j=0;j<4;j++){const z=-3.6+j*2.5;
   box(root,M.dark,side*3.42,1.50,z,.22,2.42,.85);box(root,M.rib,side*3.48,1.51,z,.30,3.45,.14);
   box(root,M.amber,side*3.36,.44,z,.055,.10,.55);box(root,M.cyan,side*3.27,2.96,z,.045,.045,1.42);
  }
  for(const z of [-3.6,-.4,2.5,5]){const beam=box(root,M.rib,side*3.19,3.46,z,.23,.70,.21);beam.rotation.z=side*.51;}
  armored(root,M.dark,side*2.75,.39,-3.15,1.00,.64,2.72);
  const top=armored(root,M.shell,side*2.75,.76,-3.17,.98,.14,2.69);top.rotation.z=side*.07;
  for(let j=0;j<7;j++){box(root,j%2?M.cyan:M.amber,side*2.67,.85,-4.10+j*.28,.14,.035,.15);}
  for(let j=0;j<4;j++){armored(root,M.rib,side*3.39,1.42,-3.2+j*1.78,.16,1.10,1.42);armored(root,M.dark,side*3.26,1.53,-3.2+j*1.78,.11,.73,1.18);
   for(let k=0;k<4;k++)box(root,M.shell,side*3.19,1.22+k*.13,-3.2+j*1.78,.038,.045,.85);}
  for(const y of [2.67,2.84]){const pipe=object(root,CYLINDER,M.rib,side*3.24,y,.12,.068,8.4,.068);pipe.rotation.x=Math.PI/2;}

  seat(root,M,side*1.56,1.35);seat(root,M,side*1.58,4.0);
 }
 for(let z=-4.5;z<5.4;z+=1.2){box(root,M.rib,0,.006,z,3.0,.03,.075);box(root,M.dark,0,.012,z,2.73,.032,.025);}
 for(const side of [-1,1]){box(root,M.cyan,side*2.13,3.66,0,.058,.020,8.7);box(root,M.amber,side*2.65,.025,1,.045,.022,7.3);}
 for(const z of [-4.6,-1.7,1.2,4.1])box(root,M.rib,0,3.63,z,6.8,.31,.14);
 // Panoramic cockpit, not a closed blank wall. Four forward windows show Mars.
 box(root,M.shell,0,.38,-5.65,7.4,.76,.38);box(root,M.shell,0,3.55,-5.65,7.4,.42,.38);
 for(const x of [-3.42,-1.77,1.77,3.42])box(root,M.paper,x,2.05,-5.65,.18,2.85,.35);
 for(const x of [-2.57,0,2.57]){
  box(root,M.glass,x,2.08,-5.75,x===0?3.34:1.42,2.76,.035).castShadow=false;
  box(root,M.cyan,x,3.31,-5.43,x===0?3.10:1.29,.033,.036);
 }
 box(root,M.dark,0,.86,-4.96,4.8,.37,1.14);const dashboard=box(root,M.rib,0,1.04,-4.96,4.48,.13,.98);dashboard.rotation.x=.15;
 for(const x of [-1.52,-.72,.72,1.52]){
  box(root,M.black,x,1.13,-4.84,.58,.033,.41);
  for(let j=0;j<6;j++)box(root,j===1||j===5?M.amber:M.blue,x-.18+j*.071,1.153,-4.84,.045,.013,.21);
 }
 sign(root,'SELENE 07  /  TRANSIT',0,3.55,-5.42,2.80,.36,{color:'#b8e4ed'});
 const light=new THREE.PointLight(0x9deaff,9,12,2);light.position.set(0,3.2,1.1);scene.add(light);
 const tex=marsGlobeTexture(),planet=new THREE.Mesh(new THREE.SphereGeometry(1,72,48),new THREE.ShaderMaterial({
  uniforms:{globe:{value:tex},lightDir:{value:new THREE.Vector3(-.72,.42,.55).normalize()}},
  vertexShader:'varying vec2 vUV;varying vec3 vN;varying vec3 vView;void main(){vUV=uv;vN=normal;vec4 p=modelViewMatrix*vec4(position,1.);vView=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader:'uniform sampler2D globe;uniform vec3 lightDir;varying vec2 vUV;varying vec3 vN;varying vec3 vView;void main(){vec3 n=normalize(vN);float day=smoothstep(-.14,.18,dot(n,lightDir));vec3 c=texture2D(globe,vUV).rgb*vec3(1.,.79,.70)*(.075+day*.94);float limb=pow(1.-clamp(dot(n,vView),0.,1.),4.);gl_FragColor=vec4(c+limb*vec3(.17,.067,.028)*(.3+.7*day),1.);#include <colorspace_fragment>\n}'.replace(';#include',';\n#include')
 }));planet.position.set(0,5,-91);planet.scale.setScalar(7);scene.add(planet);
 // Local optional NASA/USGS/JPL-Caltech Viking texture for 3D models. The
 // procedural map remains a fast offline fallback. Credit and direct source:
 // https://science.nasa.gov/3d-resources/mars/
 if(typeof document!=='undefined')new THREE.TextureLoader().load(new URL('./mars-viking-nasa.jpg',import.meta.url).href,loaded=>{
  if(planet.material.userData.released){loaded.dispose();return;}
  loaded.colorSpace=THREE.SRGBColorSpace;loaded.anisotropy=4;planet.material.uniforms.globe.value=loaded;tex.dispose();
 },undefined,()=>{});

 const halo=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.ShaderMaterial({transparent:true,side:THREE.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n;varying vec3 v;void main(){float a=pow(1.-abs(dot(normalize(n),normalize(v))),4.)*.20;gl_FragColor=vec4(1.,.30,.12,a);}' }));scene.add(halo);
 return{scene,planet,halo,root,materials:M,highArt:null};
}
function skyDome(scene){
 const geo=new THREE.SphereGeometry(145,48,24),sm=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
 vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 v;void main(){float h=normalize(v).y;vec3 horizon=vec3(.76,.38,.22),mid=vec3(.37,.17,.12),top=vec3(.12,.07,.07);float g=smoothstep(0.,.48,h),u=smoothstep(.22,.91,h);vec3 c=mix(mix(horizon,mid,g),top,u);float sun=pow(max(0.,dot(normalize(v),normalize(vec3(-.56,.30,-.76)))),40.);float disk=smoothstep(.9983,.9991,dot(normalize(v),normalize(vec3(-.56,.30,-.76))));c+=sun*vec3(.44,.16,.06)+disk*vec3(.9,.65,.43);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'});
 const o=new THREE.Mesh(geo,sm);o.frustumCulled=false;scene.add(o);
}
function ground(scene,map){
 map.repeat.set(34,34);const rough=material(0xc8bcb1,.02,.98,{map,bumpMap:map,bumpScale:.27});
 const g=new THREE.PlaneGeometry(228,228,100,100);g.rotateX(-Math.PI/2);const p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),out=ease((Math.max(Math.abs(x),Math.abs(z))-32)/17);
  let y=-.035+out*(fBm(x*.072,z*.072,125)-.35)*5;
  for(const [cx,cz,size] of [[41,-32,12],[-45,-34,11],[39,31,9],[-32,51,13]]){
   const d=Math.hypot(x-cx,z-cz)/size;y+=out*(-Math.max(0,1-d)*2.25+.70*Math.exp(-((d-1)**2)*29));}
  p.setY(i,y);
 }g.computeVertexNormals();const obj=new THREE.Mesh(g,rough);obj.receiveShadow=true;scene.add(obj);
 return rough;
}
function highlands(scene,mat){
 // Eroded connected canyon rims with flat terraces and rounded spurs rather
 // than isolated pyramids. Geometry remains beyond navigable boundaries.
 const pts=[],color=[],uv=[],idx=[],rows=23,cols=160,c=new THREE.Color(),red=new THREE.Color(0x925c45),sand=new THREE.Color(0xc69573);
 for(let u=0;u<=cols;u++){
  const a=u/cols*TAU;
  for(let v=0;v<=rows;v++){
   const k=v/rows,r=43+k*64+3*Math.sin(a*7)+4*Math.cos(a*4-.7),x=Math.cos(a)*r,z=Math.sin(a)*r;
   const arch=.65+.35*Math.cos(a+1.5),b=fBm(Math.cos(a)*5+3,Math.sin(a)*5-2,209),rough=fBm(x*.12,z*.12,207);
   const mound=Math.sin(k*Math.PI)**.66*(.78+.22*Math.sin(k*17+2.5*b));
   const mesa=ease((k-.1)/.15)*(1-ease((k-.55)/.3))*(.55+.45*b);
   let y=-.14+(5+16*b)*mound*arch+7*mesa+(rough-.5)*4.5*mound;
   pts.push(x,y,z);uv.push(u/cols,v/rows);c.copy(red).lerp(sand,clamp(.15+.40*k+.29*rough+.20*Math.sin(y*1.65+rough)));color.push(c.r,c.g,c.b);
   if(u<cols&&v<rows){const j=u*(rows+1)+v;idx.push(j,j+rows+1,j+1,j+1,j+rows+1,j+rows+2);}
  }
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
 const map=mat.map.clone();map.repeat.set(31,8);map.needsUpdate=true;const m=material(0xffffff,.01,.96,{vertexColors:true,side:THREE.DoubleSide,map,bumpMap:map,bumpScale:.14}),o=new THREE.Mesh(geo,m);o.receiveShadow=true;scene.add(o);return o;
}
function rockGeometry(seed){
 const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),j=fBm(x*2.2+y*.9,z*2.3-y*.8,seed),s=.78+j*.4;const h=(y*s)*.86; p.setXYZ(i,x*s+y*.14,Math.max(-.57,h),z*s-y*.12);}
 g.computeVertexNormals();
 // Weld normals across the non-indexed triangles, so rock faces read as
 // rough, rounded geology rather than a row of angular low-poly chips.
 const n=g.attributes.normal,acc=new Map(),key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(':');
 for(let i=0;i<p.count;i++){const k=key(i),v=acc.get(k)||new THREE.Vector3();v.add(new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i)));acc.set(k,v);}
 for(let i=0;i<p.count;i++){const v=acc.get(key(i)).clone().normalize().multiplyScalar(.78).addScaledVector(new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i)),.22).normalize();n.setXYZ(i,v.x,v.y,v.z);}return g;
}
function rocks(scene,details,addObstacle){
 const r=rnd(611),m=material(0xc3ac98,.04,.94),c=new THREE.Color();
 for(let groupId=0;groupId<3;groupId++){
  const N=65,ins=new THREE.InstancedMesh(rockGeometry(151+groupId*9),m,N),t=new THREE.Object3D();
  for(let i=0;i<N;i++){
   const a=r()*TAU,dist=43+r()*35,x=Math.cos(a)*dist,z=Math.sin(a)*dist,k=.16+Math.pow(r(),2.3)*2.0;
   t.position.set(x,k*.30,z);t.rotation.set((r()-.5)*.26,r()*TAU,(r()-.5)*.24);t.scale.set(k*(1.15+r()*.5),k*.86,k*(.8+r()*.66));t.updateMatrix();ins.setMatrixAt(i,t.matrix);
   c.setHSL(.055+r()*.025,.24+r()*.24,.34+r()*.19);ins.setColorAt(i,c);
  }
  ins.instanceMatrix.needsUpdate=true;ins.instanceColor.needsUpdate=true;ins.computeBoundingSphere();ins.castShadow=groupId===0;ins.receiveShadow=true;(groupId===0?scene:details).add(ins);
 }
}
function createMarsSurface(){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x8e5039);scene.fog=new THREE.FogExp2(0xa08273,.0105);skyDome(scene);const sun=lights(scene,{mars:true});
 const M=palette(),terrain=ground(scene,regolithMap()),ridge=highlands(scene,terrain),root=group(scene),details=group(scene),craft=group(scene);craft.name='fictional Selene transport landed on Mars';
 const legacyExterior=group(craft);legacyExterior.name='former optional exterior artwork';legacyExterior.visible=false;
 const obstacles=[],metalAreas=[],walls=[];
 const v=new THREE.Vector3(),ray=new THREE.Ray();
 function addObstacle(x,y,z,w,h,d,id='structure',walkable=false,metal=true){
  const min=new THREE.Vector3(x-w/2,y-h/2,z-d/2),max=new THREE.Vector3(x+w/2,y+h/2,z+d/2),o={id,walkable,surface:metal?'metal':'lunar',minX:min.x,maxX:max.x,minY:min.y,maxY:max.y,minZ:min.z,maxZ:max.z,box:new THREE.Box3(min,max)};obstacles.push(o);return o;
 }
 function solid(p,m,x,y,z,w,h,d,id='structure',walkable=false){const a=box(p,m,x,y,z,w,h,d);addObstacle(x,y,z,w,h,d,id,walkable);return a;}
 function deck(x,z,w,d,top=.075,m=M.deck){
  const q=box(root,m,x,top*.5,z,w,top,d);q.receiveShadow=true;addObstacle(x,top*.5,z,w,top,d,'mars-pad',true);
  metalAreas.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});return q;
 }
 rocks(scene,details,addObstacle);
 // Ground scatter near equipment and the edge of the service lane: tiny
 // procedural pebbles, original stone and sand color variations, instanced.
 const pr=rnd(7602),pebble=rockGeometry(177),stoneMat=material(0xac9b8a,.015,.96),peb=new THREE.InstancedMesh(pebble,stoneMat,160),pt=new THREE.Object3D(),pc=new THREE.Color();
 for(let i=0;i<160;i++){let x,z;do{x=(pr()-.5)*58;z=(pr()-.5)*50;}while((Math.abs(x)<8.6&&z>6)||(Math.abs(x)<5.4&&z>2&&z<7));
  const k=.032+Math.pow(pr(),1.7)*.125;pt.position.set(x,.004+k*.35,z);pt.rotation.y=pr()*TAU;pt.scale.set(k*1.7,k*.75,k*(.8+pr()));pt.updateMatrix();peb.setMatrixAt(i,pt.matrix);pc.setHSL(.055+pr()*.03,.25+pr()*.18,.28+pr()*.25);peb.setColorAt(i,pc);}
 peb.instanceMatrix.needsUpdate=true;peb.instanceColor.needsUpdate=true;peb.computeBoundingSphere();peb.receiveShadow=true;details.add(peb);

 // Purposeful segmented landing apron: different from Selene's square
 // walkway: asymmetrical beveled side service bays and warm lane markings.
 deck(0,17,14.4,10.8,.075);deck(-8.1,17,1.8,10.2,.06,M.dark);deck(8.15,13.7,3.2,4.5,.075,M.deck);deck(0,10.1,5.5,4.4,.07);
 deck(-3.2,5.5,11.9,2.85,.055);deck(-9.0,2.5,2.7,7,.055);deck(6.1,2.3,3.1,11.5,.055);
 // Readable, diegetic base name at the open pedestrian aperture. The
 // outboard support legs and overhead lintel are genuine solid objects.
 for(const side of [-1,1]){
  solid(root,M.rib,side*5.45,1.65,5.6,.64,3.30,.72,'access-gantry');
  box(root,M.paper,side*5.45,1.55,5.99,.40,2.50,.08);
  box(root,M.amber,side*5.45,2.58,6.06,.22,.64,.06);
 }
 solid(root,M.shell,0,3.46,5.6,11.55,.47,.74,'access-gantry-header');
 box(root,M.dark,0,3.32,6.01,10.36,.62,.12);
 sign(root,'AI DEVELOPERS BASE',0,3.32,6.085,9.78,.57,{color:'#def0ee'});
 sign(root,'AI DEVELOPERS BASE',0,3.32,5.15,9.78,.57,{color:'#def0ee',yaw:Math.PI});
 box(root,M.amber,0,3.03,6.08,9.50,.047,.05);

 for(const side of [-1,1]){
  for(let j=0;j<8;j++){const z=11.8+j*1.4;box(root,M.amber,side*7.0,.088,z,.16,.025,.79);box(root,M.dark,side*6.70,.085,z,.16,.022,.28);}
  for(let j=0;j<5;j++){const z=7.1+j*.82;box(root,M.paper,side*2.64,.080,z,.36,.018,.50);}
  const x=side*8.8,z=side<0?14.0:19.2;
  solid(root,M.dark,x,.58,z,1.2,1.16,.85,'pad-beacon');box(root,M.rib,x,.98,z,1.32,.19,.95);
  box(root,M.amber,x,1.14,z,.82,.10,.59);box(root,M.paper,x,.38,z,1.28,.19,.91);
  const l=new THREE.PointLight(0xffc183,6,7,2);l.position.set(x,1.53,z);scene.add(l);
 }
 for(let j=0;j<6;j++){const z=12.58+j*1.72;box(root,M.rib,0,.082,z,13.50,.018,.04);}
 for(const side of [-1,1])for(let i=0;i<6;i++){const stroke=box(root,M.paper,side*(5.6+i*.24),.087,11.86,.12,.018,.81);stroke.rotation.y=side*.51;}
 for(const x of [-4.6,4.6])for(const z of [13,20.85]){box(root,M.dark,x,.094,z,1.12,.026,.81);box(root,M.cyan,x,.105,z,.71,.023,.12);}
 const ring=object(root,RING,M.amber,0,.087,17,4.92,4.92,4.92);ring.rotation.x=Math.PI/2;
 const padRing=object(root,RING,M.dark,0,.092,17,5.19,5.19,5.19);padRing.rotation.x=Math.PI/2;
 for(let j=0;j<7;j++)box(root,M.dark,0,.086,8.49+j*.42,4.7,.015,.045);
 // Landed counterpart of the transport cabin. Actual ship walkable floor,
 // long outer body and open front aperture are modeled and collide.
 box(craft,M.rib,0,.075,17.22,5.9,.15,8.55);addObstacle(0,.075,17.4,6.75,.15,9.0,'transport-deck',true);metalAreas.push({minX:-3.38,maxX:3.38,minZ:12.9,maxZ:21.9});
 const rampMesh=box(craft,M.deck,0,.063,11.7,5.3,.126,2.75),rampCollider=addObstacle(0,.063,11.7,5.3,.126,2.75,'transport-ramp',true);
 // Promise the same shared exterior silhouette in both scenes; the only
 // separate part is the real interior/exit needed on playable Mars.
 const commonExterior=createSeleneTransportExterior({closedHatch:false});commonExterior.position.z=17.4;craft.add(commonExterior);
 addObstacle(0,1.80,22.05,5.15,3.58,.72,'transport-rounded-nose');
 addObstacle(0,1.83,22.50,2.22,2.60,.36,'transport-rounded-nose-tip');
 for(const side of [-1,1]){
  box(craft,M.shell,side*3.03,1.64,17.17,.54,3.28,8.3);addObstacle(side*3.03,1.64,17.4,.66,3.28,8.8,'transport-hull');
  const cover=box(legacyExterior,M.paper,side*3.70,1.58,17.5,1.03,2.48,8.1);cover.rotation.z=side*-.14;addObstacle(side*3.70,1.58,17.5,1.41,2.63,8.1,'transport-outer-hull');
  box(legacyExterior,M.rust,side*3.73,.54,17.5,.91,.33,7.91);
  for(let j=0;j<4;j++){box(legacyExterior,M.dark,side*3.91,2.16,14.8+j*1.65,.14,.54,1.13);box(legacyExterior,M.cyan,side*4.0,2.23,14.8+j*1.65,.07,.066,1.00);}
  box(legacyExterior,M.rib,side*3.3,3.42,17.4,1.34,.4,8.6);
  const pod=box(legacyExterior,M.rib,side*4.38,.94,18.3,1.23,.86,6.5);pod.rotation.z=side*.09;addObstacle(side*4.38,.94,18.3,1.31,1.0,6.5,'transport-side-pod');
  box(legacyExterior,M.dark,side*4.58,.44,18.6,1.40,.27,4.7);box(legacyExterior,M.amber,side*4.61,.62,15.97,.94,.06,.22);
  for(const z of [14.2,20.75]){cyl(legacyExterior,M.dark,side*2.7,.27,z,.31,.34);box(legacyExterior,M.shell,side*2.7,.11,z,.9,.20,.74);}
  for(const z of [14.25,18.4,20.5]){
   box(craft,M.dark,side*2.67,1.34,z,.15,1.27,1.17);box(craft,M.cyan,side*2.55,1.66,z,.063,.085,.99);
   box(craft,M.rib,side*2.57,2.78,z,.12,.19,.96);box(craft,M.amber,side*2.58,.48,z,.055,.24,.64);
  }
  box(craft,M.amber,side*2.7,1.47,12.95,.11,2.79,.15);
  for(let j=0;j<4;j++)box(craft,M.dark,side*2.50,.144,10.8+j*.66,.23,.022,.35);
 }
 // Silhouette and armor skin: sloping forward crown, faceted dorsal
 // shoulder and swept side sections. These are ornamental spaceship forms.
 for(const side of [-1,1]){
  contour(legacyExterior,M.paper,[[side*2.88,3.33],[side*3.44,3.78],[side*4.05,3.11],[side*4.51,2.38],[side*4.12,.91],[side*3.42,.41],[side*3.36,.98],[side*3.76,2.33],[side*3.39,3.16]],13.17,8.35);
  contour(legacyExterior,M.rib,[[side*3.55,.55],[side*4.40,.76],[side*4.74,1.04],[side*4.40,1.25],[side*3.49,1.10]],14.1,7.15);
  surfacePlate(legacyExterior,M.shell,[[side*3.62,15.05],[side*6.32,16.72],[side*6.56,20.02],[side*3.77,20.9]],1.63,.24);
  surfacePlate(legacyExterior,M.rib,[[side*3.93,15.4],[side*5.82,16.98],[side*6.11,19.65],[side*4.12,20.23]],1.78,.075);
  addObstacle(side*5.0,1.63,18.05,2.65,.34,4.4,'transport-swept-panel');
  for(const z of [14.08,16.2,18.4,20.52]){
   const accent=armored(legacyExterior,M.dark,side*4.20,2.15,z,.17,.48,1.40);accent.rotation.z=side*-.22;
   armored(legacyExterior,M.cyan,side*4.31,2.19,z,.060,.08,1.18);
   armored(legacyExterior,M.amber,side*4.40,1.24,z,.095,.08,.54);
  }
  for(const z of [16.4,18.15,19.9]){const unit=object(legacyExterior,CYLINDER,M.dark,side*4.67,1.01,z,.46,.66,.46);unit.rotation.x=Math.PI/2;const trim=object(legacyExterior,CYLINDER,M.rib,side*4.67,1.01,z+.37,.51,.10,.51);trim.rotation.x=Math.PI/2;}
 }
 contour(legacyExterior,M.paper,[[-3.23,3.4],[-2.25,4.16],[2.25,4.16],[3.23,3.4],[2.85,3.27],[-2.85,3.27]],13.0,8.86);
 contour(legacyExterior,M.dark,[[-.82,4.15],[-.46,4.37],[.46,4.37],[.82,4.15]],14.1,6.95);
 box(craft,M.shell,0,3.48,17.10,5.80,.28,8.30);addObstacle(0,3.52,17.4,6.45,.46,9.0,'transport-ceiling');

 const cap=object(legacyExterior,OCT,M.paper,0,3.76,17.4,3.38,.64,4.2);cap.rotation.y=Math.PI/8;
 armored(craft,M.rib,0,1.67,21.53,5.68,3.12,.41);addObstacle(0,1.67,21.64,6.1,3.34,.45,'transport-rear');
 solid(craft,M.paper,0,3.22,12.98,5.96,.43,.65,'transport-open-header');
 // Four nested fictional hatch leaves visibly seal the entire opening
 // while the spacecraft is in transit / touchdown. They telescope into
 // the side housings only after craft y=0. Each travelling leaf carries
 // its own physical AABB, including during the cosmetic animation.
 const hatch={progress:0,leaves:[]};
 for(const side of [-1,1])for(const i of [0,1]){
  const cx=side*(.675+i*1.35),leaf=group(craft,cx,1.575,12.95);
  const {lamp,closedMaterial,openMaterial}=decorateSeleneHatchLeaf(leaf,side,i);
  const a=addObstacle(cx,1.575,12.95,1.38,2.85,.29,'transport-hatch',false,true);
  hatch.leaves.push({side,i,cx,leaf,collider:a,lamp,closedMaterial,openMaterial});
 }
 function setHatch(amount){
  const p=craft.position.y>.001?0:clamp(amount);hatch.progress=p;
  // The actual exit platform retracts as part of the shared craft profile
  // until the safely landed hatch animation starts; clear path at ready.
  const length=2.75*ease(p);rampMesh.visible=length>.018;rampMesh.scale.z=Math.max(.001,length);rampMesh.position.z=13.075-length/2;
  rampCollider.minZ=13.075-length;rampCollider.maxZ=13.075;rampCollider.minY=craft.position.y;rampCollider.maxY=craft.position.y+.126;
  rampCollider.box.min.set(rampCollider.minX,rampCollider.minY,rampCollider.minZ);rampCollider.box.max.set(rampCollider.maxX,rampCollider.maxY,rampCollider.maxZ);

  for(const q of hatch.leaves){
   const f=q.i===1?ease(p/.75):ease((p-.11)/.89),end=q.side*(3.44+q.i*.055);
   // Both leaves are tucked into different shallow pockets, rather than
   // protruding in front of the metal cladding when open.
   const x=mix(q.cx,end,f),z=12.95+(q.i===1?.10:.38)*ease(p/.18),y=1.575+craft.position.y,o=q.collider;
   q.leaf.position.set(x,1.575,z);q.lamp.material=p>.98?q.openMaterial:q.closedMaterial;
   o.minX=x-.69;o.maxX=x+.69;o.minY=y-1.425;o.maxY=y+1.425;o.minZ=z-.145;o.maxZ=z+.145;
   o.box.min.set(o.minX,o.minY,o.minZ);o.box.max.set(o.maxX,o.maxY,o.maxZ);
  }
 }
 setHatch(0);
 const airlock=new MarsAirlock(craft,M,addObstacle,setHatch);

 sign(legacyExterior,'SELENE 07',0,3.22,12.60,2.26,.27,{yaw:Math.PI});
 sign(craft,'MARS  ·  ARRIVAL',0,3.17,13.35,2.65,.30);
 sign(legacyExterior,'SELENE 07',3.96,1.62,17.7,2.05,.32,{yaw:Math.PI/2,color:'#efdfc3'});
 for(const z of [14.15,16.9,19.65]){box(craft,M.cyan,0,3.29,z,3.8,.07,.09);box(craft,M.dark,0,.156,z,4.75,.012,.06);}
 for(const side of [-1,1])for(const z of [17.9,20.25]){seat(craft,M,side*1.94,z);addObstacle(side*1.94,.76,z+.06,.84,1.50,1.09,'transport-seat');}
 const light=new THREE.PointLight(0x92e4f2,8.5,11,2);light.position.set(0,2.8,17.8);craft.add(light);
 // Habitat outposts and open service route under a red atmosphere. Their
 // credible visible shell is solid, with a walkable route between modules.
 const expansion=createMarsExpansion({root,details,materials:M,addObstacle,metalAreas});
 function habitat(x,z,w,d,label){
  solid(root,M.paper,x,1.75,z,w,3.5,d,'habitat');
  addObstacle(x,3.64,z,w*1.05,.30,d*1.03,'habitat-roof',true);addObstacle(x,3.83,z,w*.94,.34,d*.90,'habitat-roof',true);
  box(root,M.dark,x,1.5,z+d*.52,w*.82,1.75,.18);
  for(const side of [-1,1]){box(root,M.rust,x+side*w*.44,1.7,z+d*.52,.21,2.8,.15);box(root,M.cyan,x+side*w*.31,2.37,z+d*.54,w*.27,.095,.07);}
  box(root,M.rib,x,3.61,z,w*1.05,.26,d*1.03);
  armored(root,M.shell,x,3.83,z,w*.94,.34,d*.90);
  for(const side of [-1,1]){
   armored(root,M.rib,x+side*w*.50,1.60,z,.26,2.78,d*.87);
   for(let j=0;j<4;j++){const zz=z+d*(j-1.5)*.19;
    armored(root,M.dark,x+side*w*.53,2.16,zz,.12,.61,d*.14);
    armored(root,M.blue,x+side*w*.54,2.19,zz,.054,.15,d*.11);
    for(let k=0;k<3;k++)box(root,M.shell,x+side*w*.54,1.19+k*.12,zz,.045,.037,d*.11);
   }
  }
  for(let j=0;j<5;j++)box(root,M.dark,x+w*(j-2)*.16,3.94,z,.05,.04,d*.77);

  sign(root,label,x,2.96,z+d*.535,w*.76,.43,{color:'#eddab2'});
  for(let j=0;j<3;j++){box(root,M.dark,x-w*.31+j*w*.31,2.11,z+d*.54,w*.20,.65,.11);box(root,M.blue,x-w*.31+j*w*.31,2.36,z+d*.55,w*.17,.08,.07);}
 }
 habitat(-14.9,-3.2,7.4,7.8,'ARES / HABITAT');habitat(15.45,-4.7,8.4,7.0,'MARS / LAB 02');
 const dom=group(root,-11,0,-14);cyl(dom,M.rust,0,1.04,0,3.15,2.08);addObstacle(-11,1.8,-14,6.1,3.6,6.1,'habitat-dome');
 for(const [y,h,r] of [[4.13,1.07,5.48],[5.00,.67,4.76],[5.62,.57,3.94],[6.06,.31,2.77]])addObstacle(-11,y,-14,r,h,r,'habitat-dome-crown');
 const capD=sphere(dom,M.paper,0,2.13,0,3.08);capD.scale.y=1.44;
 for(let i=0;i<12;i++){const a=i/12*TAU;box(dom,M.rib,Math.cos(a)*3.11,1.19,Math.sin(a)*3.11,.22,2.08,.22);box(dom,M.amber,Math.cos(a)*3.23,1.3,Math.sin(a)*3.23,.13,.17,.13);}
 // Cantilevered blue photovoltaic arrays and compact sensor tower stand out
 // against a rusty canyon horizon, without placing the player in a maze.
 for(const x of [11,17.8]){
  solid(root,M.dark,x,1.30,-13.1,.36,2.60,.36,'panel-support');const mount=group(root,x,2.74,-13.1);mount.rotation.x=-.32;
  box(mount,M.shell,0,0,0,4.65,.20,2.0);addObstacle(x,2.74,-13.1,4.65,.84,2.03,'raised-panel');
  for(let i=0;i<8;i++)for(let j=0;j<3;j++)box(mount,M.blue,-1.96+i*.56,.13,-.65+j*.65,.52,.035,.61);
 }
 solid(root,M.dark,0,1.9,-14.5,3.5,3.8,3.5,'relay');
 cyl(root,M.rib,0,4.3,-14.5,.73,1.4);addObstacle(0,4.3,-14.5,1.46,1.4,1.46,'relay-column');cyl(root,M.shell,0,5.48,-14.5,.18,2.0);addObstacle(0,5.48,-14.5,.36,2.0,.36,'relay-mast');
 const dish=object(root,new THREE.SphereGeometry(1,30,18,0,TAU,0,Math.PI*.48),M.paper,0,6.22,-14.5,1.70,.58,1.70);dish.rotation.x=.60;
 sphere(root,M.amber,0,6.64,-14.0,.16);
 sign(root,'ARES RELAY',0,2.68,-12.71,2.8,.42);
 for(const [x,z] of [[-8.1,-.4],[8.6,4.6],[-4,-13.1],[5.3,-6]]){
  solid(root,M.rib,x,1.4,z,.15,2.8,.15,'light-post');box(root,M.shell,x,2.74,z,.58,.18,.17);box(root,M.amber,x,2.71,z+.102,.43,.085,.05);
 }
 // Dust is a short bounded visual wash around touchdown, not a physical plume
 // or flight model. It only changes decorative material opacity and points.
 const dustGroup=group(scene,0,.18,17),dustData=new Float32Array(150*3),r=rnd(902);
 for(let i=0;i<150;i++){const a=r()*TAU,q=.5+r()*6;dustData[3*i]=Math.cos(a)*q;dustData[3*i+1]=r()*.58;dustData[3*i+2]=Math.sin(a)*q;}
 const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dustData,3));
 const dp=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4,d=Math.hypot((x-31.5)/31.5,(y-31.5)/31.5),a=(1-ease(d))**2.1;dp[i]=dp[i+1]=dp[i+2]=255;dp[i+3]=255*a;}
 const disc=new THREE.DataTexture(dp,64,64,THREE.RGBAFormat,THREE.UnsignedByteType);disc.needsUpdate=true;disc.minFilter=disc.magFilter=THREE.LinearFilter;
 const dust=new THREE.Points(dg,new THREE.PointsMaterial({map:disc,color:0xdfa98b,size:.74,transparent:true,opacity:0,depthWrite:false}));dustGroup.add(dust);dustGroup.visible=false;
 function blocked(x,z,radius=.43,foot=0,height=1.69){
  if(x-radius<MARS_BOUNDS.minX||x+radius>MARS_BOUNDS.maxX||z-radius<MARS_BOUNDS.minZ||z+radius>MARS_BOUNDS.maxZ)return true;
  return obstacles.some(o=>foot<o.maxY-.001&&foot+height>o.minY&&x+radius>o.minX&&x-radius<o.maxX&&z+radius>o.minZ&&z-radius<o.maxZ);
 }
 function blockDistance(o,d,max=100){ray.origin.copy(o);ray.direction.copy(d).normalize();let n=max;for(const b of obstacles){if(!ray.intersectBox(b.box,v))continue;const t=v.distanceTo(o);if(t>.0001&&t<n)n=t;}return n;}
 function footstepSurface(p,grounded){if(!grounded)return null;if(obstacles.some(o=>o.surface==='metal'&&Math.abs(o.maxY-p.y)<.045&&p.x>=o.minX-.25&&p.x<=o.maxX+.25&&p.z>=o.minZ-.25&&p.z<=o.maxZ+.25))return 'metal';return metalAreas.some(o=>p.x>=o.minX&&p.x<=o.maxX&&p.z>=o.minZ&&p.z<=o.maxZ)?'metal':'mars';}
 const outdoor=p=>!(Math.abs(p.x)<3.54&&p.z>=12.88&&p.z<=22.70&&p.y<3.72);
 const arena={obstacles,walls,blocked,playerBlocked:blocked,blockDistance,footstepSurface,spawnFloor:MARS_SPAWN.y,getBounds:()=>MARS_BOUNDS,jumpProfile:p=>outdoor(p)?{gravityScale:.5}:null};
 return {scene,arena,craft,dustGroup,dust,details,sun,ridge,hatch,setHatch,commonExterior,rampMesh,terrain,root,materials:M,highArt:null,highCraft:null,airlock,expansion};
}

export class MarsTransfer{
 constructor({camera=null,reducedMotion=()=>false,onFade=()=>{},onPhase=()=>{},onArrive=()=>{}}={}){
  this.camera=camera||new THREE.PerspectiveCamera(72,16/9,.045,330);
  this.reducedMotion=reducedMotion;this.onFade=onFade;this.onPhase=onPhase;this.onArrive=onArrive;this.phase='idle';this.time=0;this.fade=0;this.quality='medium';this.flight=null;this.surface=null;this.arrived=false;
  this.spawn=new THREE.Vector3(MARS_SPAWN.x,MARS_SPAWN.y,MARS_SPAWN.z);this.exit=new THREE.Vector3(MARS_EXIT.x,MARS_EXIT.y,MARS_EXIT.z);
 }
 get active(){return this.phase!=='idle';}
 get cinematic(){return this.active&&this.phase!=='ready';}
 get airlock(){return this.surface?.airlock;}
 get airlockBusy(){return this.phase==='ready'&&!!this.airlock?.busy;}
 get canMove(){return this.phase==='ready'&&!this.airlockBusy;}
 tryOpenAirlock(position){return this.canMove&&this.airlock.tryOpen(position,this.camera,!!this.reducedMotion());}
 updateAirlock(dt){return this.phase==='ready'&&this.airlock.tick(dt,this.camera);}
 airlockHint(position){return this.phase==='ready'?this.airlock.hint(position):'';}

 get scene(){return (this.phase==='flight'||this.phase==='black')?this.flight?.scene:this.surface?.scene;}
 get arena(){return this.surface?.arena;}
 // Stage large original-art allocations before boarding; a caller may run
 // one stage at a time between idle frames or during an obscured wake scene.
 prepareStep(){
  if(!this.flight){this.flight=flightScene();return false;}
  if(!this.surface){this.surface=createMarsSurface();return false;}
  if(this.quality==='high'){
   if(!this.flight.highArt){this.flight.highArt=createFlightHighArt(this.flight);return false;}
   if(!this.surface.highCraft){this.surface.highCraft=createLandedCraftHighArt(this.surface);return false;}
   if(!this.surface.highArt){this.surface.highArt=createMarsHighArt(this.surface);return false;}
  }
  this.setQuality(this.quality);return true;
 }
 prepare(){for(let i=0;i<8;i++)if(this.prepareStep())return true;return false;}
 setQuality(tier){this.quality=['low','medium','high','auto'].includes(tier)?tier:'medium';if(!this.surface)return;const low=this.quality==='low',size=this.quality==='high'?3072:low?512:1024;this.surface.details.visible=!low;this.surface.sun.castShadow=!low;
  if(this.surface.sun.shadow.mapSize.x!==size){this.surface.sun.shadow.mapSize.set(size,size);this.surface.sun.shadow.map?.dispose();this.surface.sun.shadow.map=null;this.surface.sun.shadow.needsUpdate=true;}
  this.surface.dust.geometry.setDrawRange(0,low?48:150);
  const high=this.quality==='high';
  if(high){
   this.flight.highArt||=createFlightHighArt(this.flight);
   this.surface.highCraft||=createLandedCraftHighArt(this.surface);
   this.surface.highArt||=createMarsHighArt(this.surface);
  }
  this.flight.highArt?.setVisible(high);this.surface.highCraft?.setVisible(high);this.surface.highArt?.setVisible(high);this.surface.expansion?.setHigh(high);

 }
 setFade(alpha){alpha=clamp(alpha);if(Math.abs(alpha-this.fade)<1e-5)return;this.fade=alpha;this.onFade(alpha);}
 setPhase(p){this.phase=p;this.time=0;this.onPhase(p);}
 begin(info={}){if(this.active)return false;if(info.camera)this.camera=info.camera;this.prepare();this.arrived=false;this.surface.craft.position.y=0;this.airlock.reset();this.surface.dustGroup.visible=false;this.fromSelene=info.fromSelene===true;this.setFade(this.fromSelene?1:0);this.setPhase('flight');this.poseFlight(0);return true;}
 poseFlight(t){
  const q=clamp(t/FLIGHT),p=ease(q),cam=this.camera,move=this.reducedMotion()?0:1,shake=(.019+.019*Math.sin(q*Math.PI))*move;
  cam.fov=65;cam.updateProjectionMatrix();cam.position.set(.03+Math.sin(t*21)*shake,1.76+Math.sin(t*28)*shake*.73,2.0-1.10*p+Math.sin(t*13)*shake*.40);
  cam.lookAt(.08+Math.sin(t*14)*shake,1.98+Math.sin(t*17)*shake,-11);
  if(move)cam.rotateZ(Math.sin(t*23)*.0057);
  const planet=this.flight.planet;planet.position.set(-1.6+1.6*p,6.3-1.7*p,-88);planet.scale.setScalar(7.5+17.0*p);planet.rotation.y=.35+p*.18;
  this.flight.halo.position.copy(planet.position);this.flight.halo.scale.setScalar(planet.scale.x*1.034);
 }
 poseLanding(t){
  const q=clamp(t/LANDING),settled=ease(Math.min(1,q/.80)),cam=this.camera;
  this.surface.craft.position.y=6.4*(1-settled);this.surface.setHatch(0);
  const dustP=clamp((q-.47)/.48);this.surface.dustGroup.visible=dustP>0&&dustP<1;
  this.surface.dustGroup.scale.set(1+.85*dustP,1+.40*dustP,1+.85*dustP);
  this.surface.dust.material.opacity=this.surface.dustGroup.visible?Math.sin(dustP*Math.PI)*.64:0;
  cam.fov=57;cam.updateProjectionMatrix();
  // Exterior camera starts by the blue canopy and rounded nose, then
  // arcs toward the rear hatch so both the common silhouette and sealed
  // arrival are visible in one continuous landing shot.
  const a=2.31-1.34*ease(q),r=21.8-3.1*ease(q);
  cam.position.set(Math.sin(a)*r,8.05-2.82*ease(q),17-Math.cos(a)*r);
  cam.lookAt(0,1.62+this.surface.craft.position.y*.66,17);
 }
 poseArrival(t=0){
  const cam=this.camera;this.surface.craft.position.y=0;this.surface.setHatch(0);this.surface.dustGroup.visible=false;cam.fov=72;cam.updateProjectionMatrix();
  cam.position.set(this.spawn.x,this.spawn.y+1.62,this.spawn.z);cam.rotation.order='YXZ';cam.rotation.set(0,0,0);
 }
 update(dt){
  if(!this.cinematic||!Number.isFinite(dt)||dt<=0)return;this.time+=Math.min(.10,dt);
  if(this.phase==='flight'){
   this.poseFlight(this.time);this.setFade(Math.max(this.fromSelene?1-ease(this.time/.50):0,ease((this.time-(FLIGHT-.48))/.48)));
   if(this.time>=FLIGHT-1e-6){this.setFade(1);this.setPhase('black');}
  }else if(this.phase==='black'){
   if(this.time>=BLACK-1e-6){this.setPhase('landing');this.poseLanding(0);}
  }else if(this.phase==='landing'){
   this.poseLanding(this.time);const q=this.time;
   this.setFade(Math.max(1-ease(q/.40),ease((q-(LANDING-.35))/.35)));
   if(q>=LANDING-1e-6){this.setFade(1);this.poseArrival();this.setPhase('arrival');}
  }else if(this.phase==='arrival'){
   this.poseArrival(this.time);this.setFade(1-ease(this.time/.26));
   if(this.time>=ARRIVAL-1e-6){this.surface.setHatch(0);this.setFade(0);this.setPhase('ready');if(!this.arrived){this.arrived=true;this.onArrive({scene:this.surface.scene,arena:this.surface.arena,spawn:this.spawn.clone(),exit:this.exit.clone()});}}
  }
 }
 render(renderer){if(this.active&&this.scene)renderer.render(this.scene,this.camera);}
 /** Resume a saved playable Mars visit. No replay of the cinematic and no
  * mutation of saved health, score or mechanical resources. Validate the
  * saved position against the actual landed scene before accepting it. */
 restore(checkpoint={}){
  if(this.active)this.reset();this.prepare();this.surface.craft.position.y=0;this.airlock.reset();this.surface.dustGroup.visible=false;
  const raw=checkpoint.position||checkpoint.spawn,coords=Array.isArray(raw)?raw:raw?[raw.x,raw.y,raw.z]:[];
  let location=this.spawn.clone();
  if(coords.length===3&&coords.every(Number.isFinite)){
   const [x,y,z]=coords;
   // The existing checkpoint represents arrival, before the new keypad.
   // Never silently restore outside a still-sealed doorway; an older
   // outside position falls back to the same safely landed cabin spawn.
   if(y>=0&&y<=2&&Math.abs(x)<2.55&&z>=13.70&&z<=21.10&&!this.arena.blocked(x,z,.43,y,1.69)){
    const supported=Math.abs(y)<.025||this.arena.obstacles.some(o=>Math.abs(o.maxY-y)<.035&&x+.43>o.minX&&x-.43<o.maxX&&z+.43>o.minZ&&z-.43<o.maxZ);
    if(supported)location.set(x,y,z);
   }
  }
  const yaw=Number.isFinite(checkpoint.yaw)?((checkpoint.yaw%TAU)+TAU)%TAU:0,pitch=Number.isFinite(checkpoint.pitch)?Math.max(-1.47,Math.min(1.47,checkpoint.pitch)):0;
  this.camera.fov=72;this.camera.updateProjectionMatrix();this.camera.position.copy(location).y+=1.62;this.camera.rotation.order='YXZ';this.camera.rotation.set(pitch,yaw,0);
  this.setFade(0);this.setPhase('ready');this.arrived=true;this.onArrive({scene:this.surface.scene,arena:this.arena,spawn:location.clone(),exit:this.exit.clone(),yaw,pitch,restored:true});return true;
 }
 reset(){if(!this.active)return;this.arrived=false;this.setFade(0);this.setPhase('idle');if(this.surface){this.surface.craft.position.y=0;this.airlock.reset(this.camera);this.surface.dustGroup.visible=false;}}
 dispose(){
  this.reset();this.surface?.highArt?.dispose();const textures=new Set(),mats=new Set(),geos=new Set();for(const field of [this.flight,this.surface])field?.scene.traverse(o=>{
   if(o.geometry&&![BOX,BEVEL,SPHERE,CYLINDER,OCT,RING].includes(o.geometry))geos.add(o.geometry);
   const list=Array.isArray(o.material)?o.material:[o.material];for(const m of list){if(!m||mats.has(m))continue;mats.add(m);for(const v of Object.values(m)){if(v?.isTexture)textures.add(v);}for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)textures.add(u.value);}
  });
  for(const g of geos)g.dispose();for(const m of mats){m.userData.released=true;m.dispose();}for(const t of textures)t.dispose();this.flight=null;this.surface=null;
 }
}
