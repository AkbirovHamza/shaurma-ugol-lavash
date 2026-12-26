import * as THREE from 'three';

// Shared original fictional SELENE transporter exterior. The same geometry,
// paint scheme, markings and hatch artwork are used in both game scenes.
// This is an ornamental three-dimensional game prop, not an engineering
// model, vehicle specification or physical flight simulation.
const TAU=Math.PI*2;
const shape=new THREE.Shape();[[-.43,-.30],[-.30,-.43],[.30,-.43],[.43,-.30],[.43,.30],[.30,.43],[-.30,.43],[-.43,.30]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
const BEVEL=new THREE.ExtrudeGeometry(shape,{depth:.86,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:3,steps:1});BEVEL.translate(0,0,-.43);
const BOX=new THREE.BoxGeometry(1,1,1),SPHERE=new THREE.SphereGeometry(1,40,24),CYLINDER=new THREE.CylinderGeometry(1,1,1,24);
function hash(x,y,n=0){let a=Math.imul(x+23,1597334677)^Math.imul(y+51,3812015801)^Math.imul(n+29,3266489917);a=Math.imul(a^(a>>>13),2246822519);return ((a^(a>>>16))>>>0)/4294967295;}
function makeMap(rough=false){
 const n=512,a=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,v=(rough?174:232)+(hash(x,y,11)-.5)*(rough?27:12)+(hash(x>>3,y,17)-.5)*10+(hash(x>>6,y>>4,21)-.5)*7,k=Math.max(0,Math.min(255,v));a[i]=a[i+1]=a[i+2]=k;a[i+3]=255;
 }
 const t=new THREE.DataTexture(a,n,n,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=rough?THREE.NoColorSpace:THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true;return t;
}
function makeMaterials(){
 const map=makeMap(),rough=makeMap(true),steel=(color,metalness=.6,roughness=.59)=>new THREE.MeshStandardMaterial({color,metalness,roughness,map,roughnessMap:rough,bumpMap:rough,bumpScale:.0018}),emit=(color,intensity=.8)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.48,metalness:.18});
 return {ivory:steel(0xd0d5d0,.52,.62),rib:steel(0x89969a,.76,.53),dark:steel(0x26373e,.61,.67),black:steel(0x141d24,.43,.75),trim:steel(0x586d78,.68,.53),cyan:emit(0x77d8ec,1.05),amber:emit(0xe4b26d,.73),rust:steel(0x8c533a,.33,.79),glass:new THREE.MeshPhysicalMaterial({color:0x154e69,metalness:.62,roughness:.16,clearcoat:1,clearcoatRoughness:.12,emissive:0x0b263e,emissiveIntensity:.28})};
}
let M=null;
const palette=()=>M||=(makeMaterials());
function mesh(p,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.receiveShadow=o.castShadow=true;p.add(o);return o;}
const armor=(p,m,x,y,z,w,h,d)=>mesh(p,BEVEL,m,x,y,z,w,h,d);
const box=(p,m,x,y,z,w,h,d)=>mesh(p,BOX,m,x,y,z,w,h,d);
const group=(p,x=0,y=0,z=0)=>{const a=new THREE.Group();a.position.set(x,y,z);p.add(a);return a;};
function line(p,m,a,b,r=.028){const v=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(v),o=mesh(p,CYLINDER,m,v.x+d.x*.5,v.y+d.y*.5,v.z+d.z*.5,r,d.length(),r);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o;}
const SECTIONS=Object.freeze([
 [-4.47,3.39,1.85,1.87],[-4.22,3.70,2.01,2.03],[-3.70,3.85,2.15,2.10],[-2.80,3.91,2.17,2.11],[-1.60,3.94,2.17,2.11],[-.20,3.92,2.12,2.10],[1.20,3.87,2.09,2.08],[2.65,3.74,2.05,2.06],[3.57,3.53,1.98,2.02],[4.20,3.18,1.81,1.97],[4.73,2.35,1.42,1.97],[5.06,1.33,.88,2.00],[5.25,.04,.05,2.01]
]);
function curve(z){
 if(z<=SECTIONS[0][0])return SECTIONS[0];
 for(let i=1;i<SECTIONS.length;i++){const a=SECTIONS[i-1],b=SECTIONS[i];if(z<=b[0]){const u=(z-a[0])/(b[0]-a[0]);return [z,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u,a[3]+(b[3]-a[3])*u];}}
 return SECTIONS.at(-1);
}
function surface(z,a,offset=0){const [,rx,ry,cy]=curve(z),co=Math.cos(a),si=Math.sin(a),superellipse=(x,e)=>Math.sign(x)*Math.abs(x)**e,exp=.66+Math.max(0,(z-3.1)/2.15)*.20;
 return new THREE.Vector3((rx+offset)*superellipse(co,exp),cy+(ry+offset)*superellipse(si,exp),z);
}
function loft(sections,materialList,offset=0){
 const n=84,pos=[],uv=[],idx=[],g=new THREE.BufferGeometry();
 for(let j=0;j<sections.length;j++){const z=sections[j];for(let i=0;i<=n;i++){const a=i/n*TAU,v=surface(z,a,offset);pos.push(v.x,v.y,v.z);uv.push(i/n,z*.38);}}
 for(let j=0;j<sections.length-1;j++)for(let i=0;i<n;i++){
  const k=j*(n+1)+i,sin=Math.sin((i+.5)/n*TAU),index=materialList.length===1?0:sin<-.32?1:sin<-.09?2:0,start=idx.length;idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);g.addGroup(start,6,index);
 }
 // Merge adjacent material spans to avoid dozens of redundant draw groups.
 const merged=[];for(const q of g.groups){const p=merged.at(-1);if(p&&p.materialIndex===q.materialIndex&&p.start+p.count===q.start)p.count+=q.count;else merged.push({...q});}g.groups=merged;
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function polyPath(points,Class=THREE.Shape){const s=new Class();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;}
function frame(p,M){
 const out=[[-2.94,.04],[-3.41,.45],[-3.49,2.78],[-2.80,3.59],[-1.6,3.82],[1.6,3.82],[2.80,3.59],[3.49,2.78],[3.41,.45],[2.94,.04]];
 const inner=[[-2.70,.15],[-2.70,2.91],[-2.50,3.02],[2.50,3.02],[2.70,2.91],[2.70,.15]];
 const s=polyPath(out);s.holes.push(polyPath(inner.slice().reverse(),THREE.Path));const geo=new THREE.ExtrudeGeometry(s,{depth:.15,bevelEnabled:true,bevelThickness:.045,bevelSize:.045,bevelSegments:3,steps:1});mesh(p,geo,M.trim,0,0,-4.55);
 for(const side of [-1,1]){armor(p,M.black,side*2.85,1.58,-4.62,.16,2.65,.083);box(p,M.cyan,side*2.85,1.59,-4.669,.045,2.45,.035);}
 box(p,M.black,0,3.18,-4.64,4.90,.17,.078);
}
function wingShape(p,M,side){
 const pts=[[3.54,-1.62],[5.10,-1.00],[6.26,1.90],[5.94,2.65],[3.65,2.86]].map(([x,z])=>[x*side,z]);
 const n=pts.length,positions=[],uv=[],indices=[];
 for(const y of [1.50,1.71])for(const [x,z] of pts){positions.push(x,y+(Math.abs(x)-3.5)*.045,z);uv.push(Math.abs(x)*.25,z*.24);}
 for(let i=1;i<n-1;i++){if(side>0)indices.push(0,i,i+1,n,n+i+1,n+i);else indices.push(0,i+1,i,n,n+i,n+i+1);}
 for(let i=0;i<n;i++){const j=(i+1)%n;if(side>0)indices.push(i,j,n+j,i,n+j,n+i);else indices.push(i,n+j,j,i,n+i,n+j);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();mesh(p,geo,M.dark);
 line(p,M.rib,[side*3.65,1.74,-1.50],[side*5.12,1.82,-.91],.042);line(p,M.rib,[side*5.12,1.82,-.91],[side*6.15,1.86,1.89],.04);line(p,M.cyan,[side*5.93,1.85,1.96],[side*5.75,1.85,2.41],.028);
 for(let i=0;i<4;i++)armor(p,M.black,side*(4.67+i*.13),1.80,.16+i*.43,.46,.035,.08);
}
function caption(parent,text,x,y,z,w,h,yaw=0){
 if(typeof document==='undefined')return;
 const cv=document.createElement('canvas');cv.width=512;cv.height=132;const c=cv.getContext('2d');c.fillStyle='#13262f';c.fillRect(0,0,512,132);c.strokeStyle='#6997a4';c.lineWidth=4;c.strokeRect(4,4,504,124);c.textAlign='center';c.textBaseline='middle';c.font='bold 43px monospace';c.fillStyle='#b9e8ef';c.fillText(text,256,56);c.font='15px monospace';c.fillStyle='#84a9b5';c.fillText('ECHO  ·  07',256,104);
 const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;const q=mesh(parent,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,toneMapped:false}),x,y,z);q.rotation.y=yaw;q.castShadow=false;return q;
}
/** Common graphic on each leaf, both in the Moon hangar and Mars arrival. */
export function decorateSeleneHatchLeaf(leaf,side,i){
 const M=palette();box(leaf,M.dark,0,0,0,1.37,2.85,.22);
 armor(leaf,M.ivory,0,0,-.135,1.31,2.78,.10);
 armor(leaf,M.rib,0,0,.135,1.30,2.76,.10);
 armor(leaf,M.dark,0,.38,-.194,.97,.94,.055);
 armor(leaf,M.trim,0,.38,-.231,.84,.83,.032);
 for(const z of [-.24,.19]){box(leaf,M.dark,0,-.78,z,1.06,.12,.038);for(let j=0;j<4;j++){const mark=box(leaf,j%2?M.ivory:M.rust,-.36+j*.24,-.78,z-.024,.105,.075,.026);mark.rotation.z=.42;}}
 const lamp=box(leaf,M.amber,side*.36,.95,-.238,.11,.21,.036);box(leaf,M.cyan,0,.94,.19,.54,.04,.034);
 return {lamp,closedMaterial:M.amber,openMaterial:M.cyan};
}

export function createSeleneTransportExterior({closedHatch=false}={}){
 const root=new THREE.Group();root.name='Shared SELENE / MARS transporter silhouette';const M=palette();
 mesh(root,loft(SECTIONS.map(s=>s[0]),[M.ivory,M.black,M.dark]),[M.ivory,M.black,M.dark]);
 for(const z of [-3.78,-1.55,1.83,3.59])mesh(root,loft([z-.043,z+.043],[M.rib],.025),M.rib);
 // Curved sapphire canopy and its graphite surround are immediately
 // recognizable from the same two missions; purely decorative windows.
 const brim=mesh(root,SPHERE,M.dark,0,3.90,2.37,2.12,.55,2.08);brim.rotation.x=-.07;
 const canopy=mesh(root,SPHERE,M.glass,0,4.04,2.43,1.98,.53,1.92);canopy.rotation.x=-.08;
 line(root,M.trim,[0,4.36,.86],[0,4.49,2.72],.041);line(root,M.trim,[0,4.49,2.72],[0,4.16,4.18],.040);
 for(const side of [-1,1]){
  wingShape(root,M,side);
  for(const z of [-3.7,-2.1,-.4,1.35]){
   const v=surface(z,side>0?TAU-.15:Math.PI+.15,.055),o=armor(root,M.black,v.x,v.y,z,.14,.56,1.36);o.rotation.z=side*-.05;
   armor(root,M.trim,side*(Math.abs(v.x)+.06),v.y+.02,z,.055,.44,1.25);
   if(z!==-2.1)armor(root,M.cyan,side*(Math.abs(v.x)+.09),v.y+.14,z,.031,.060,1.14);
  }
  // Passenger hatch identification panel and restrained broad side markings.
  const sideLogo=surface(-.95,side>0?.09:Math.PI-.09,.06);const plate=armor(root,M.dark,side*(Math.abs(sideLogo.x)+.035),sideLogo.y,-.92,.17,.58,2.25);plate.rotation.z=side*.035;
  caption(root,'SELENE / MARS',side*(Math.abs(sideLogo.x)+.128),sideLogo.y,-.92,2.06,.46,side*Math.PI/2);
  const mark=surface(2.20,side>0?.32:Math.PI-.32,.055),door=armor(root,M.rib,mark.x,mark.y,2.17,.085,.98,1.03);door.rotation.z=side*-.21;
  armor(root,M.dark,mark.x+side*.055,mark.y,2.17,.052,.83,.89).rotation.z=side*-.21;
  armor(root,M.cyan,mark.x+side*.09,mark.y+.27,2.17,.031,.075,.76);
  // Lower ornamental contrast and sturdy visual touchdown supports.
  for(const z of [-2.30,2.37]){armor(root,M.black,side*2.48,.29,z,.59,.56,.83);armor(root,M.rib,side*2.48,.08,z,1.13,.14,1.18);}
  const railA=surface(-3.75,side>0?.50:Math.PI-.50,.08),railB=surface(3.43,side>0?.50:Math.PI-.50,.08);
  line(root,M.trim,[railA.x,railA.y,railA.z],[railB.x,railB.y,railB.z],.053);
 }
 frame(root,M);caption(root,'SELENE / MARS',0,3.38,-4.69,2.38,.29,Math.PI);
 if(closedHatch){for(const side of [-1,1])for(const i of [0,1]){const leaf=group(root,side*(.675+i*1.35),1.575,-4.45);decorateSeleneHatchLeaf(leaf,side,i);}}
 // No duplicated hidden geometry, physics, or external network access.
 return root;
}
