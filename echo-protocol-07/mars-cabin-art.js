import * as THREE from 'three';

// High-quality, cosmetic set dressing for the fictional transit cabin and
// the landed spacecraft. None of these meshes change collider geometry,
// resource state, controller movement, chapter timing or any combat rule.
const TAU=Math.PI*2;
const boxGeo=new THREE.BoxGeometry(1,1,1),cylGeo=new THREE.CylinderGeometry(1,1,1,24),sphereGeo=new THREE.SphereGeometry(1,24,16);
const shape=new THREE.Shape();[[-.43,-.31],[-.31,-.43],[.31,-.43],[.43,-.31],[.43,.31],[.31,.43],[-.31,.43],[-.43,.31]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
const beveled=new THREE.ExtrudeGeometry(shape,{depth:.86,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:4,steps:1});beveled.translate(0,0,-.43);
const clamp=t=>Math.max(0,Math.min(1,t));
function hash(x,y,n=0){let a=Math.imul(x+23,1597334677)^Math.imul(y+51,3812015801)^Math.imul(n+29,3266489917);a=Math.imul(a^(a>>>13),2246822519);return ((a^(a>>>16))>>>0)/4294967295;}
function texture(w,h,paint,repeat=false,srgb=true){
 const a=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,v=paint(x,y,w,h);a[i]=v[0];a[i+1]=v[1];a[i+2]=v[2];a[i+3]=255;}
 const t=new THREE.DataTexture(a,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;t.flipY=true;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;
}
function materials(){
 const marks=Array.from({length:44},(_,j)=>({x:hash(j,12,6)*1024,y:hash(j,13,7)*1024,l:20+hash(j,14,8)*95,s:(hash(j,14,91)-.5)*.24}));
 const surface=texture(1024,1024,(x,y)=>{const grain=(hash(x,y,91)-.5)*15,brushed=(hash(x>>3,y,17)-.5)*11,cloud=(Math.cos(x*.023+y*.013)+Math.sin(y*.019-x*.007))*2.7;let scuff=0;for(const m of marks){const dx=x-m.x;if(dx>0&&dx<m.l){const d=Math.abs(y-m.y-dx*m.s);if(d<.95)scuff=Math.max(scuff,9*Math.sin(dx/m.l*Math.PI)*(1-d/.95));}}const v=Math.round(229+grain+brushed+cloud+scuff);return [v,v,v];},true);
 const rough=texture(1024,1024,(x,y)=>{const v=Math.round(175+(hash(x,y,41)-.5)*27+(hash(x>>5,y>>2,12)-.5)*18);return [v,v,v];},true,false);
 const weave=texture(512,512,(x,y)=>{const n=(hash(x,y,5)-.5)*14,thread=((x%5<2)?6:-4)+((y%5<2)?7:-4),v=Math.round(186+n+thread);return [v,v,v];},true);
 const steel=(color,metalness=.6,roughness=.61,opts={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,map:surface,roughnessMap:rough,bumpMap:rough,bumpScale:.0018,...opts});
 const emissive=(color,emissiveIntensity=.9)=>new THREE.MeshStandardMaterial({color,roughness:.43,metalness:.1,emissive:color,emissiveIntensity});
 return {ivory:steel(0xbcc9c8,.35,.68),panel:steel(0x879a9d,.49,.59),steel:steel(0x657981,.76,.53),dark:steel(0x243b45,.54,.73),black:steel(0x101a22,.22,.85),amber:emissive(0xdcb474,.87),cold:emissive(0x8dddea,.95),white:emissive(0xe4f2ee,.76),red:emissive(0xe06b45,.6),muted:emissive(0x3c7889,.34),cloth:new THREE.MeshStandardMaterial({color:0x30454e,map:weave,bumpMap:weave,bumpScale:.012,roughness:.98,metalness:0}),lightCloth:new THREE.MeshStandardMaterial({color:0x6a726f,map:weave,bumpMap:weave,bumpScale:.008,roughness:.96,metalness:0})};
}
function group(p,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g;}
function mesh(p,g,m,x,y,z,sx=1,sy=1,sz=1){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=true;p.add(o);return o;}
const plate=(p,m,x,y,z,w,h,d)=>mesh(p,beveled,m,x,y,z,w,h,d);
const box=(p,m,x,y,z,w,h,d)=>mesh(p,boxGeo,m,x,y,z,w,h,d);
function cylinder(p,m,x,y,z,r,h,rotX=0){const o=mesh(p,cylGeo,m,x,y,z,r,h,r);o.rotation.x=rotX;return o;}
function panelXY(p,m,a,b,z,depth,thick=.11){
 const dx=b[0]-a[0],dy=b[1]-a[1],o=plate(p,m,(a[0]+b[0])/2,(a[1]+b[1])/2,z,Math.hypot(dx,dy),thick,depth);o.rotation.z=Math.atan2(dy,dx);return o;
}
function line3(p,m,a,b,r=.04){const v=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(v),o=mesh(p,cylGeo,m,v.x+d.x*.5,v.y+d.y*.5,v.z+d.z*.5,r,d.length(),r);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o;}
function poly(points){const s=new THREE.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;}
function ringFrame(p,m,outer,inner,z,depth=.17,bevel=.035){
 const s=poly(outer),hole=new THREE.Path();inner.slice().reverse().forEach(([x,y],i)=>i?hole.lineTo(x,y):hole.moveTo(x,y));hole.closePath();s.holes.push(hole);
 const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,steps:1});return mesh(p,g,m,0,0,z);
}
function displayTexture(kind,serial=0){
 if(typeof document==='undefined')return texture(128,64,(x,y)=>{const c=x%9===0||y%8===0;return c?[32,71,79]:[7,19,23];});
 const cv=document.createElement('canvas');cv.width=512;cv.height=256;const c=cv.getContext('2d'),rng=i=>hash(i,serial,28);
 const g=c.createLinearGradient(0,0,512,256);g.addColorStop(0,'#11282d');g.addColorStop(1,'#060e17');c.fillStyle=g;c.fillRect(0,0,512,256);
 c.strokeStyle='#4b9298';c.lineWidth=2;c.strokeRect(7,7,498,242);c.fillStyle='#a5d5d8';c.font='bold 22px monospace';c.fillText(kind.toUpperCase(),22,34);
 c.strokeStyle='rgba(126,199,208,.16)';for(let x=20;x<495;x+=24){c.beginPath();c.moveTo(x,50);c.lineTo(x,232);c.stroke();}for(let y=58;y<241;y+=23){c.beginPath();c.moveTo(20,y);c.lineTo(493,y);c.stroke();}
 if(serial%3===0){
  c.strokeStyle='#ffd696';c.lineWidth=3;c.beginPath();for(let i=0;i<42;i++){const x=28+i*10.6,y=145+Math.sin(i*.47)*30+Math.cos(i*.18)*20+(rng(i)-.5)*7;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
  c.strokeStyle='#8cd8e4';c.lineWidth=1.5;c.beginPath();for(let i=0;i<36;i++){const x=29+i*12.5,y=187+Math.sin(i*.34+1)*13+(rng(i+25)-.5)*4;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
  c.fillStyle='#7edce0';c.font='14px monospace';c.fillText('LINK 07     STATUS // NOMINAL',23,234);
 }else if(serial%3===1){
  for(let i=0;i<8;i++){const x=28+i*58,h=20+rng(i)*113;c.fillStyle=i%3===0?'#d8ae68':'#356f7e';c.fillRect(x,206-h,31,h);c.fillStyle='#b8e4e6';c.fillRect(x,201-h,31,2);}
  c.fillStyle='#d5b983';c.fillText('DATA ARCHIVE',28,79);c.fillStyle='#b5e3e1';c.font='18px monospace';c.fillText('TRANSIT / SECURE',29,235);
 }else{
  c.strokeStyle='#8bd7df';c.lineWidth=2;for(let i=0;i<3;i++){c.beginPath();c.arc(245,143,32+i*29,0,TAU);c.stroke();}
  for(let i=0;i<13;i++){const a=i/13*TAU;c.beginPath();c.moveTo(245+Math.cos(a)*84,143+Math.sin(a)*84);c.lineTo(245+Math.cos(a)*93,143+Math.sin(a)*93);c.stroke();}
  c.fillStyle='#e2b875';c.beginPath();c.arc(245,143,28,0,TAU);c.fill();c.fillStyle='#b3d8d6';c.font='17px monospace';c.fillText('SELENE / 07',28,235);
 }
 for(let i=0;i<3;i++){const x=419+i*23;c.fillStyle=i===2?'#d5a25c':'#80d6d3';c.fillRect(x,17,14,12);}
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;return t;
}
function display(p,M,kind,serial,x,y,z,w,h,tilt=-.48,yaw=0){
 const mount=group(p,x,y,z);mount.rotation.set(tilt,yaw,0);
 plate(mount,M.black,0,0,0,w*1.12,h*1.14,.095);plate(mount,M.steel,0,0,.050,w*1.035,h*1.04,.024);
 const mat=new THREE.MeshBasicMaterial({map:displayTexture(kind,serial),toneMapped:false});const screen=mesh(mount,new THREE.PlaneGeometry(w,h),mat,0,0,.067);screen.castShadow=false;return mount;
}
function caption(p,text,x,y,z,w,h){
 if(typeof document==='undefined')return;
 const cv=document.createElement('canvas');cv.width=512;cv.height=96;const c=cv.getContext('2d');c.fillStyle='#14282f';c.fillRect(0,0,512,96);c.strokeStyle='#65888c';c.lineWidth=3;c.strokeRect(3,3,506,90);c.fillStyle='#d0e9e9';c.font='bold 30px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,47);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;const o=mesh(p,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false}),x,y,z);o.castShadow=false;return o;
}
function cushion(p,M,x,y,z,w,h,d,color='cloth'){return plate(p,M[color],x,y,z,w,h,d);}
function chair(p,M,x,z,side){
 const c=group(p,x,0,z);c.rotation.y=side*.09;
 plate(c,M.black,0,.27,0,.68,.49,.59);plate(c,M.steel,0,.56,.05,.79,.13,.86);
 cushion(c,M,0,.67,.07,.74,.19,.85);cushion(c,M,0,1.05,.48,.67,.76,.22);
 const head=cushion(c,M,0,1.51,.49,.52,.25,.20,'lightCloth');head.rotation.x=.07;
 for(const s of [-1,1]){plate(c,M.steel,s*.34,.93,.49,.11,.68,.12);plate(c,M.lightCloth,s*.32,.90,.11,.13,.15,.65);line3(c,M.panel,[s*.34,.73,.02],[s*.39,.89,.02],.041);box(c,M.amber,s*.318,.995,-.04,.025,.025,.27);}
 for(let j=0;j<3;j++)box(c,M.dark,0,.785,-.15+j*.16,.47,.008,.018);return c;
}
let highMaterials=null;
export function getMarsCabinMaterials(){return highMaterials||=(materials());}

export function createFlightHighArt(flight){
 const {scene}=flight,M=getMarsCabinMaterials(),root=group(scene);root.name='Selene transit / high-detail cabin';root.visible=false;
 // Octagonal sectional cabin shell, architectural seams and contoured
 // structural ribs. The high cabin replaces the old sparse square insert.
 const shell=[[-3.65,.18],[-3.78,1.06],[-3.65,2.38],[-2.58,3.54],[-1.42,3.84],[1.42,3.84],[2.58,3.54],[3.65,2.38],[3.78,1.06],[3.65,.18]];
 box(root,M.black,0,-.11,0,7.56,.20,12.25);
 for(let j=0;j<6;j++){
  const z=-4.85+j*2.00;for(let i=0;i<shell.length-1;i++){
   const a=shell[i],b=shell[i+1],m=i===3||i===4||i===5?M.ivory:i===1||i===7?M.dark:M.panel;
   panelXY(root,m,a,b,z,1.96,.14);
   panelXY(root,M.steel,a,b,z-.97,.095,.21);
  }
  for(const s of [-1,1]){
   const face=plate(root,M.black,s*3.58,1.51,z,.13,.83,1.55);face.rotation.z=s*.07;
   plate(root,M.steel,s*3.49,1.54,z,.085,.73,1.44);
   plate(root,M.panel,s*3.43,1.55,z,.035,.68,1.36);
   for(let k=0;k<6;k++){box(root,M.dark,s*3.396,1.28+k*.105,z,.029,.045,1.22);}
   for(const dz of [-.87,.87]){cylinder(root,M.steel,s*3.39,1.63,z+dz,.052,.045,Math.PI/2).rotation.z=Math.PI/2;}
   plate(root,M.dark,s*2.86,3.15,z,.14,.53,1.71).rotation.z=s*.69;
   box(root,M.cold,s*2.57,3.27,z,.075,.035,1.70);
  }
 }
 // Recessed floor with central aisle, metal deck tile joins and warm
 // orientation markings rather than a blanket plane.
 for(let j=0;j<10;j++){const z=-5.4+j*1.16;plate(root,M.steel,0,.015,z,2.35,.055,1.13);
  box(root,M.black,0,.046,z-.53,2.19,.014,.025);for(const s of [-1,1]){plate(root,M.dark,s*2.58,.014,z,2.58,.054,1.11);box(root,M.amber,s*1.37,.049,z,.042,.016,.42);}
 }
 for(const s of [-1,1]){
  line3(root,M.dark,[s*3.17,2.75,-5.45],[s*3.17,2.75,5.75],.085);
  line3(root,M.steel,[s*3.24,2.58,-5.45],[s*3.24,2.58,5.75],.061);
  line3(root,M.ivory,[s*1.21,3.82,-5.54],[s*1.21,3.82,5.60],.082);
  for(let z=-4.7;z<5.4;z+=2.2){plate(root,M.black,s*1.84,3.69,z,.38,.075,1.67);box(root,M.white,s*1.84,3.63,z,.27,.030,1.56);}
 }
 // Glazed, gently contoured windshield, nickel edges and a deep visor.
 const outer=[[-3.65,.12],[-3.59,2.52],[-2.75,3.48],[-1.45,3.80],[1.45,3.80],[2.75,3.48],[3.59,2.52],[3.65,.12]];
 const inner=[[-3.22,1.12],[-3.14,2.42],[-2.52,3.15],[-1.36,3.33],[1.36,3.33],[2.52,3.15],[3.14,2.42],[3.22,1.12]];
 ringFrame(root,M.ivory,outer,inner,-5.75,.22,.055);ringFrame(root,M.dark,outer.map(([x,y])=>[x*.98,y*.96+.06]),inner.map(([x,y])=>[x*1.012,y*.99+.02]),-5.50,.085,.022);
 const glass=new THREE.MeshPhysicalMaterial({color:0x9ac4d1,metalness:.08,roughness:.14,clearcoat:.65,transparent:true,opacity:.08,depthWrite:false,side:THREE.DoubleSide});
 const pane=mesh(root,new THREE.ShapeGeometry(poly(inner)),glass,0,0,-5.78);pane.castShadow=false;
 for(const s of [-1,1]){
  panelXY(root,M.steel,[s*2.33,1.12],[s*2.73,3.18],-5.40,.17,.10);
  panelXY(root,M.dark,[s*2.37,1.16],[s*2.76,3.12],-5.28,.045,.045);
  line3(root,M.cold,[s*3.08,1.18,-5.34],[s*3.01,2.24,-5.34],.024);
 }
 const shade=plate(root,M.black,0,3.44,-5.22,3.22,.19,.44);shade.rotation.x=-.11;caption(root,'SELENE 07   /   TRANSIT',0,3.48,-4.98,2.7,.21);
 // Curved front console with actual recessed screens and illuminated
 // mechanical buttons. All screens are purely environmental graphics.
 plate(root,M.dark,0,.62,-4.73,5.88,1.16,1.12);plate(root,M.steel,0,1.05,-4.66,5.76,.21,1.13);
 for(let i=0;i<5;i++){
  const x=(i-2)*1.02,pod=group(root,x,1.12,-4.38+Math.abs(i-2)*.12);pod.rotation.y=(2-i)*.08;
  plate(pod,M.black,0,0,0,.97,.22,.77);display(pod,M,['CARGO / SECURE','CABIN STATUS','MARS APPROACH','SYSTEM LINKS','TRANSIT LOG'][i],i,0,.16,.22,.84,.40,-.64,0);
  for(let k=0;k<4;k++){plate(pod,k===0?M.amber:M.muted,-.30+k*.194,.137,.54,.12,.038,.10);}
 }
 // Two side workstations curve toward the viewer, with textured raised
 // frames, under-console trim, recessed screens, and small real buttons.
 for(const s of [-1,1]){
  const console=group(root,s*2.66,0,-1.95);console.rotation.y=s*.10;
  plate(console,M.dark,0,.48,0,1.31,.94,3.25);
  plate(console,M.steel,0,.95,0,1.31,.18,3.30);plate(console,M.ivory,0,1.04,-.05,1.20,.12,3.17);
  plate(console,M.black,s*-.07,1.103,.11,1.01,.066,2.91);
  display(console,M,s<0?'TRANSIT LOG':'CABIN SYSTEM',s<0?6:8,0,1.16,-.64,.85,.58,-1.04,0);
  display(console,M,s<0?'LINK 07':'CREW STATUS',s<0?7:9,0,1.145,.53,.86,.49,-1.13,0);
  for(let j=0;j<4;j++)for(let k=0;k<3;k++){
   const mm=(j===0&&k===1)?M.amber:(j+k)%4===0?M.cold:M.panel;
   plate(console,mm,-.38+k*.18,1.15,.88+j*.13,.12,.036,.087);
  }
  cylinder(console,M.black,.33,1.15,1.22,.075,.068);cylinder(console,M.steel,.33,1.203,1.22,.061,.038);plate(console,M.amber,.33,1.229,1.22,.018,.012,.06);
  box(console,M.cold,-s*.54,.64,.04,.027,.049,2.57);
  chair(root,M,s*2.12,.98,s);
  const local=new THREE.PointLight(0x65b9d1,4.0,6,2);local.position.set(s*2.35,1.75,-2.05);root.add(local);
  const rim=new THREE.PointLight(0xfde5c5,5.0,7,2);rim.position.set(s*2.5,2.73,2.20);root.add(rim);
 }
 // Closed rear bulkhead with recessed access ornament. No exposed vacuum.
 plate(root,M.ivory,0,1.89,5.84,7.20,3.60,.29);plate(root,M.steel,0,1.67,5.62,3.58,3.04,.13);plate(root,M.black,0,1.67,5.53,3.18,2.70,.08);
 for(const s of [-1,1]){plate(root,M.panel,s*.78,1.67,5.47,1.56,2.65,.12);box(root,M.amber,s*1.35,1.67,5.37,.056,2.36,.034);}
 const ambient=new THREE.PointLight(0xd4e8f4,7,9,2);ambient.position.set(0,3.19,1.04);root.add(ambient);
 const key=new THREE.SpotLight(0xe4f2ff,22,12,.91,.72,2);key.position.set(0,3.43,1.76);key.target.position.set(.4,.52,-2.16);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.near=.1;key.shadow.camera.far=13;key.shadow.bias=-.00015;key.shadow.normalBias=.023;root.add(key,key.target);

 return {root,setVisible(v){root.visible=!!v;flight.root.visible=!v;}};
}

export function createLandedCraftHighArt(surface){
 const M=getMarsCabinMaterials(),{craft}=surface,root=group(craft);root.name='SELENE 07 / textured armor and cabin high detail';root.visible=false;
 // Same shared SELENE exterior is rendered at every quality; High adds
 // only detail inside the existing pressurized walkable cabin.
 for(const s of [-1,1]){
  // Flush inner wall panels, arch ribs, padded seat backs and floor details
  // are set against the actual collision shell, not into the walk lane.
  for(let j=0;j<5;j++){const z=13.92+j*1.64;
   plate(root,M.panel,s*2.73,1.69,z,.091,2.59,1.58);
   plate(root,M.black,s*2.680,1.67,z,.034,1.66,1.24);
   plate(root,M.steel,s*2.655,1.70,z,.022,1.48,1.15);
   plate(root,M.dark,s*2.638,1.71,z,.019,1.31,1.05);
   for(let k=0;k<5;k++)box(root,M.panel,s*2.626,1.23+k*.12,z,.018,.045,.88);
   box(root,M.cold,s*2.607,2.23,z,.026,.067,1.04);
   panelXY(root,M.steel,[s*2.61,2.87],[s*1.88,3.18],z-.74,.12,.13);
   plate(root,M.ivory,s*1.96,3.17,z,.63,.075,1.53);
   box(root,M.white,s*2.22,3.10,z,.07,.025,1.38);
  }
  for(const z of [17.90,20.25]){
   cushion(root,M,s*1.94,.683,z+.073,.69,.15,.72);
   cushion(root,M,s*1.94,1.045,z+.48,.61,.65,.13);
   cushion(root,M,s*1.94,1.45,z+.51,.49,.19,.14,'lightCloth');
  }
  for(let j=0;j<6;j++){const z=13.43+j*1.36;box(root,M.amber,s*1.18,.158,z,.048,.009,.39);box(root,M.black,s*.54,.158,z,.024,.009,1.13);}
 }
 // The shared hatch surround is outside this room. Keep two subtle
 // in-cabin lamps just above the existing clearance.
 for(const side of [-1,1]){const l=new THREE.PointLight(0xa1dce4,3.0,5,2);l.position.set(side*2.1,2.74,16.3);root.add(l);}
 const floor=plate(root,M.steel,0,.151,16.9,1.96,.013,6.6);floor.castShadow=false;
 for(let j=0;j<8;j++)box(root,M.black,0,.161,13.74+j*.85,1.90,.006,.028);
 return {root,setVisible(v){root.visible=!!v;}};
}
