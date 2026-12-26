import * as THREE from 'three';
import {instrumentGloves} from './astronaut-glove.js';
import {propMetal,setPropFinish} from './prop-finish.js';

// Original fictional magnetic-plasma instrument, render-only in Chapters II/III.
// This is an ornamental energy prop and light animation, not a functional
// weapon, firearm mechanism, physical projectile, or combat simulation.
export const PLASMA_DAMAGE=1.25,PLASMA_HEAD_BONUS=1.25,PLASMA_VISUAL_RANGE=18,PLASMA_CHARGE_TIME=3,PLASMA_ULTIMATE_COOLDOWN=10,PLASMA_ULTIMATE_RADIUS=3.2,PLASMA_CAPACITY=30,PLASMA_RELOAD_TIME=1.35; // abstract game unit, one accepted trigger in either mode
export const PLASMA_PICKUP=Object.freeze({x:12.15,y:.09,z:-41.50});
const PICKUP_RADIUS=2.35,INSPECT_TIME=2,VIEW_LAYER=8,PI=Math.PI,TAU=PI*2,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const BOX=new THREE.BoxGeometry(1,1,1),OCT=new THREE.CylinderGeometry(1,1,1,8,1),ROUND=new THREE.CylinderGeometry(1,1,1,32,1),RING=new THREE.TorusGeometry(1,.044,8,48),CRYSTAL=new THREE.IcosahedronGeometry(1,1),SPHERE=new THREE.SphereGeometry(1,18,12);
const shape=new THREE.Shape();[[-.43,-.29],[-.29,-.43],[.29,-.43],[.43,-.29],[.43,.29],[.29,.43],[-.29,.43],[-.43,.29]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
const BEVEL=new THREE.ExtrudeGeometry(shape,{depth:.88,bevelEnabled:true,bevelThickness:.055,bevelSize:.055,bevelSegments:2,steps:1});BEVEL.translate(0,0,-.44);
const mesh=(p,g,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx)=>{const a=new THREE.Mesh(g,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);p.add(a);return a;};
const block=(p,m,x,y,z,w,h,d)=>mesh(p,BEVEL,m,x,y,z,w,h,d);
const disk=(p,m,z,r,length,y=0,g=ROUND,x=0)=>{const a=mesh(p,g,m,x,y,z,r,length,r);a.rotation.x=PI/2;return a;};
const ring=(p,m,z,r,y=0,x=0)=>mesh(p,RING,m,x,y,z,r,r,r);
const tint=(color,intensity=.9)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.36,metalness:.18});
function panelTexture(){if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=384;c.height=144;const g=c.getContext('2d');g.fillStyle='#061d27';g.fillRect(0,0,384,144);g.strokeStyle='#50858f';g.lineWidth=4;g.strokeRect(4,4,376,136);g.fillStyle='#72dfd7';g.font='600 30px monospace';g.fillText('M-PULSE  / 07',20,49);g.fillStyle='#c2e8e4';g.font='18px monospace';g.fillText('CAPSULE FIELD',21,85);for(let n=0;n<6;n++){g.fillStyle=n===5?'#dfbc76':'#4de3d5';g.fillRect(24+58*n,107,39,12);}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
// Original diegetic two-digit game interface. Only the displayed energy
// counter is represented; no simulated controls or physical mechanism.
// Cache at most 31 tiny immutable textures, allocated on first use.
const readoutMaps=Array(PLASMA_CAPACITY+1);
const SEGMENTS=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const SEVEN={a:[8,5,50,10],b:[54,14,10,30],c:[54,49,10,30],d:[8,83,50,10],e:[2,49,10,30],f:[2,14,10,30],g:[8,44,50,10]};
function softRect(x,y,r){const [l,t,w,h]=r,corner=Math.min(w,h)*.42,dx=Math.abs(x-l-w*.5)-w*.5+corner,dy=Math.abs(y-t-h*.5)-h*.5+corner,d=Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(Math.max(dx,dy),0)-corner;return clamp(.75-d);}
export function plasmaReadoutMap(charges){
 const value=Number.isFinite(charges)?Math.max(0,Math.min(PLASMA_CAPACITY,Math.round(charges))):0;if(readoutMaps[value])return readoutMaps[value];
 const w=192,h=112,pix=new Uint8Array(w*h*4),digits=String(value).padStart(2,'0');
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=((h-1-y)*w+x)*4,edge=Math.min(x,y,w-1-x,h-1-y),border=edge<2?.68:edge<4?.27:0,ix=x<96?0:1,xx=x-(ix?101:22),yy=y-7;
  let lit=0,ghost=0;for(const [key,r] of Object.entries(SEVEN)){const a=softRect(xx,yy,r);if(SEGMENTS[Number(digits[ix])].includes(key))lit=Math.max(lit,a);else ghost=Math.max(ghost,a);}
  const haze=.04*Math.exp(-Math.pow((x-96)/85,4)-Math.pow((y-56)/51,4)),v=Math.max(0,Math.min(1,lit));
  pix[i]=Math.min(255,Math.round(7+7*haze+19*border+7*ghost+203*v));pix[i+1]=Math.min(255,Math.round(22+12*haze+88*border+22*ghost+223*v));pix[i+2]=Math.min(255,Math.round(28+15*haze+81*border+22*ghost+219*v));pix[i+3]=255;
 }
 const map=new THREE.DataTexture(pix,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);map.name='M-PULSE energy display '+digits;map.colorSpace=THREE.SRGBColorSpace;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;map.userData.charges=value;readoutMaps[value]=map;return map;
}
function palette(){const panel=panelTexture();return { graphite:propMetal(0x26343e,{metalness:.70,roughness:.66,reflection:.72,bump:.002}),dark:propMetal(0x101b23,{metalness:.56,roughness:.75,reflection:.45}),body:propMetal(0x738b96,{metalness:.88,roughness:.40,reflection:1.04}),ceramic:propMetal(0xb7c5c7,{metalness:.38,economyMetalness:.24,roughness:.57,reflection:.57}),trim:propMetal(0x344953,{metalness:.85,roughness:.50}),bronze:propMetal(0xb58a50,{metalness:.66,roughness:.53}),field:tint(0x53e6dc,.86),ion:tint(0x91fbed,1.56),dim:tint(0x276d79,.35),violet:tint(0x628bba,.65),glass:new THREE.MeshPhysicalMaterial({color:0x5ec6c8,metalness:.16,roughness:.22,clearcoat:1,emissive:0x175c66,emissiveIntensity:.42,transparent:true,opacity:.58,depthWrite:false}),rubber:new THREE.MeshStandardMaterial({color:0x1b2428,roughness:.93}),panel:new THREE.MeshBasicMaterial({color:panel?0xffffff:0x84e7dc,map:panel,toneMapped:false})};}
function buildInstrument(M){
 const root=new THREE.Group(),drum=new THREE.Group(),detail=new THREE.Group();root.name='Original M-PULSE / magnetic capsule instrument';root.add(drum,detail);
 // Wide sculptural graphite rear and angular porcelain-alloy end shells.
 // There is no modeled bore, cartridge path or real mechanism; the face is solid light artwork.
 disk(root,M.graphite,.225,.150,.25,0,OCT);disk(root,M.ceramic,.276,.154,.10,0,OCT);disk(root,M.body,.346,.111,.03,0,OCT);
 // Recessed rear display lies on the existing solid cap, facing the player.
 // It stays inside the approved cap silhouette in either visual mode.
 block(root,M.dark,0,.001,.367,.178,.108,.015);
 const chargeDisplay=mesh(root,new THREE.PlaneGeometry(.154,.090),new THREE.MeshBasicMaterial({map:plasmaReadoutMap(PLASMA_CAPACITY),toneMapped:false}),0,.001,.378);chargeDisplay.name='M-PULSE rear shared energy readout';chargeDisplay.userData.charges=PLASMA_CAPACITY;
 disk(root,M.dark,.100,.194,.075,0,OCT);ring(root,M.trim,.072,.190);disk(root,M.body,.055,.196,.035,0,OCT);
 disk(root,M.graphite,-.481,.207,.13,0,OCT);disk(root,M.ceramic,-.544,.194,.108,.005,OCT);disk(root,M.trim,-.624,.169,.054,.005,OCT);
 disk(root,M.body,-.665,.15,.036,.005,OCT);ring(root,M.bronze,-.688,.143,.005);disk(root,M.dark,-.688,.127,.025,.005,OCT);
 const face=mesh(root,CRYSTAL,M.ion,0,.005,-.716,.107,.099,.030);face.rotation.z=.24;ring(root,M.field,-.713,.117,.005);
 // Large central free-standing magnetic display drum with six original glowing capsules.
 // Its steady ornament animation is independent of every gameplay action.
 drum.name='Visible continuously revolving magnetic capsule display';drum.position.set(0,.026,-.215);
 disk(drum,M.dark,0,.091,.35);for(const z of [-.169,.169]){ring(drum,M.body,z,.176);ring(drum,M.dim,z+(z>0?.004:-.004),.163);disk(drum,M.trim,z,.158,.019,0,OCT);}
 for(let i=0;i<6;i++){
  const a=i*TAU/6,x=Math.cos(a)*.138,y=Math.sin(a)*.138;const cell=new THREE.Group();cell.position.set(x,y,0);cell.rotation.z=a;drum.add(cell);
  disk(cell,M.glass,0,.049,.245,0,ROUND);disk(cell,M.ion,0,.024,.200,0,ROUND);
  // Distinct capsule colors remain muted and look like glowing fantasy minerals.
  for(const z of [-.127,.127]){disk(cell,M.graphite,z,.052,.041,0,OCT);ring(cell,M.bronze,z,.050);}
  for(const z of [-.070,.070])ring(cell,M.field,z,.046);
  const cap=mesh(cell,CRYSTAL,i%3===0?M.violet:M.field,0,0,.105,.032,.032,.030);cap.rotation.z=i;
 }
 // Open upper center exposes the spinning face from the first-person view.
 // Two lower side braces, layered small fasteners and tactile grips remain
 // outside the display so neither glove can intersect the rotating crystals.
 for(const side of [-1,1]){
  const b=block(root,M.graphite,side*.186,-.094,-.207,.11,.08,.51);b.rotation.z=side*.19;
  block(root,M.ceramic,side*.232,-.069,-.195,.044,.072,.49).rotation.z=side*.12;
  for(const z of [-.459,.034]){block(root,M.body,side*.173,.084,z,.10,.174,.095).rotation.z=side*.18;block(root,M.trim,side*.217,.080,z,.025,.118,.074);}
  for(const z of [-.536,-.480,.071,.228,.296]){mesh(detail,ROUND,M.trim,side*.177,.109,z,.015,.013,.015).rotation.z=PI/2;}
  for(const z of [-.54,-.58,.22,.26])block(root,M.dim,side*.177,.033,z,.017,.024,.028);
  block(root,M.bronze,side*.195,-.11,.104,.038,.045,.112).rotation.z=side*.15;
  block(root,M.graphite,side*.167,-.154,.068,.106,.10,.166).rotation.z=side*.20;
 }
 // Both contact pads are visibly part of the entirely fictional prop. The
 // suit-hand transforms use the existing anatomical large instrument gloves.
 block(root,M.graphite,.224,-.004,.205,.135,.078,.202).rotation.z=.14;
 block(root,M.rubber,.266,-.008,.246,.115,.125,.169).rotation.z=.20;
 block(root,M.body,.259,-.045,.319,.127,.032,.05).rotation.z=.20;
 block(root,M.rubber,-.205,-.126,-.342,.135,.095,.152).rotation.z=-.19;
 for(let i=0;i<4;i++){block(detail,M.body,.171,-.158,.02+i*.026,.057,.014,.010).rotation.z=.2;block(detail,M.body,-.173,-.140,-.394+i*.027,.060,.014,.010).rotation.z=-.2;}
 block(root,M.graphite,0,-.161,-.205,.18,.108,.36);block(root,M.ceramic,0,-.211,-.186,.145,.038,.27);block(root,M.bronze,0,-.229,-.245,.065,.014,.09);
 const panelBase=block(root,M.dark,0,.156,.208,.228,.057,.204);panelBase.rotation.x=-.14;
 const display=mesh(root,new THREE.PlaneGeometry(.204,.091),M.panel,0,.191,.217);display.rotation.x=-PI/2-.14;
 for(const z of [.085,.34,-.53])block(root,M.body,0,.181,z,.102,.035,.075);
 for(let i=0;i<5;i++){block(detail,M.trim,0,.198,.104+i*.036,.069,.009,.012);}
 // The front light artwork opens into two decorative solid lens petals.
 const outlets=[],links=[];for(const side of [-1,1]){const petal=new THREE.Group();petal.name=side<0?'Left ornamental light outlet':'Right ornamental light outlet';petal.position.set(side*.035,.005,-.706);root.add(petal);disk(petal,M.ceramic,-.015,.090,.065,0,OCT);disk(petal,M.trim,-.054,.077,.022,0,OCT);ring(petal,M.field,-.070,.064);mesh(petal,CRYSTAL,M.ion,0,0,-.076,.046,.046,.020);petal.visible=false;outlets.push(petal);const link=mesh(root,BOX,M.trim,side*.09,.03,-.69,.06,.045,.045);link.visible=false;links.push(link);}
 root.scale.set(.60,.60,1); // narrower shared sculptural body; unchanged longitudinal silhouette
 return {root,drum,detail,face,outlets,links,chargeDisplay};
}
function makeRack(M){
 const root=new THREE.Group();root.name='SELENE supply rack for M-PULSE';root.position.set(PLASMA_PICKUP.x,PLASMA_PICKUP.y,PLASMA_PICKUP.z);
 block(root,M.dark,0,.40,0,1.26,.79,.78);block(root,M.graphite,0,.65,0,1.30,.26,.81);block(root,M.body,0,.82,0,1.52,.095,.91);
 for(const side of [-1,1]){block(root,M.trim,side*.64,.21,0,.09,.38,.77);block(root,M.ceramic,side*.46,.84,0,.075,.09,.73);block(root,M.field,side*.58,.64,.412,.12,.026,.016);}
 block(root,M.rubber,0,.88,0,1.34,.04,.65);block(root,M.dim,0,.56,.418,.85,.085,.021);
 const label=mesh(root,new THREE.PlaneGeometry(.86,.25),M.panel,0,.53,.434);label.rotation.y=0;
 const item=buildInstrument(M);item.root.position.set(0,1.07,0);item.root.rotation.y=.35;root.add(item.root);
 const halo=mesh(root,new THREE.RingGeometry(.39,.425,56),new THREE.MeshBasicMaterial({color:0x6aebdd,transparent:true,opacity:.86,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),0,.043,.66);halo.rotation.x=-PI/2;
 return {root,item,halo};
}
// Preserve wrist/palm/fingers exactly; compress only the proximal
// textile forearm extending away from each glove. No skeletal/game changes.
function shortenSleeve(hand,side){
 // Shorten the sleeve along its existing smooth anatomical centerline. The
 // uniform proximal compression avoids reversing the curve at the elbow.
 // Soft weights based on the sleeve axis keep its cross-sections coherent.
 const distal=side<0?[-.0416,-.56,.60]:[.0204,-.435,.50],ay=distal[1]+.155,az=distal[2]-.175,length=ay*ay+az*az,parts=[];
 hand.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;const g=o.geometry,a=g.attributes.position,indices=[],base=[],weights=[];
  for(let i=0;i<a.count;i++){const y=a.getY(i),z=a.getZ(i),t=clamp(((y+.155)*ay+(z-.175)*az)/length);if(t>0&&y<-.15&&z>.17){const gate=ease(t/.18),yy=-.155+(y+.155)*(1-.50*gate),zz=.175+(z-.175)*(1-.52*gate);a.setY(i,yy);a.setZ(i,zz);indices.push(i);base.push(a.getX(i),yy,zz);weights.push(ease(t));}}
  a.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();if(indices.length){o.frustumCulled=false;parts.push({a,indices:Uint32Array.from(indices),base:Float32Array.from(base),weights:Float32Array.from(weights)});}});
 const anchor=new THREE.Vector3(distal[0],-.155+ay*.50,.175+az*.48);
 return {hand,anchor,parts,delta:new THREE.Vector3(),cap:new THREE.Vector3(),desired:new THREE.Vector3(),scratch:new THREE.Vector3()};
}

// The right sleeve is a single continuous cloth surface from its preserved
// glove cuff to the camera-space shoulder anchor. This replaces only the
// proximal textile triangles of the old large-prop sleeve, not its glove,
// fingers, cuff pads or rig. A smooth Bézier centerline avoids visible joints.
function continuousRightSleeve(a){
 const hand=a.hand,start=new THREE.Vector3(.006,-.158,.205),axis=a.anchor.clone().sub(start),len2=axis.lengthSq();let selected=null,most=0;const originals=[];hand.traverse(o=>{if(o.isMesh&&o.geometry?.attributes?.position)originals.push(o);});
 for(const o of originals){const old=o.geometry,n=old.index?old.toNonIndexed():old,pos=n.attributes.position,norm=n.attributes.normal,uv=n.attributes.uv;if(!norm||!uv){if(n!==old)n.dispose();continue;}const ps=[],ns=[],us=[];let removed=0;
  for(let i=0;i<pos.count;i+=3){const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3,z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3;const t=((x-start.x)*axis.x+(y-start.y)*axis.y+(z-start.z)*axis.z)/len2;if(t>.32&&y<-.174&&z>.222){removed++;continue;}for(let j=i;j<i+3;j++){ps.push(pos.getX(j),pos.getY(j),pos.getZ(j));ns.push(norm.getX(j),norm.getY(j),norm.getZ(j));us.push(uv.getX(j),uv.getY(j));}}
  if(removed){if(removed>most){most=removed;selected=o.material;}if(ps.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(us,2));g.computeBoundingSphere();g.computeBoundingBox();o.geometry=g;}else{o.visible=false;}if(o.geometry!==old)old.dispose();}if(n!==old)n.dispose();
 }
 const sides=16,steps=24,count=(sides+1)*(steps+1)+1,positions=new Float32Array(count*3),normals=new Float32Array(count*3),uvs=new Float32Array(count*2),idx=[];
 for(let t=0;t<=steps;t++)for(let j=0;j<=sides;j++){const k=t*(sides+1)+j;uvs[k*2]=j/sides;uvs[k*2+1]=t/steps;}
 for(let t=0;t<steps;t++)for(let j=0;j<sides;j++){const k=t*(sides+1)+j;idx.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}const cap=count-1;for(let j=0;j<sides;j++)idx.push(cap,steps*(sides+1)+j,steps*(sides+1)+j+1);
 const geo=new THREE.BufferGeometry(),pa=new THREE.BufferAttribute(positions,3),na=new THREE.BufferAttribute(normals,3);pa.setUsage(THREE.DynamicDrawUsage);na.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('position',pa);geo.setAttribute('normal',na);geo.setAttribute('uv',new THREE.BufferAttribute(uvs,2));geo.setIndex(idx);
 const cloth=selected||new THREE.MeshStandardMaterial({color:0x26343e,roughness:.94});const sleeve=new THREE.Mesh(geo,cloth);sleeve.name='continuous soft right astronaut forearm';sleeve.frustumCulled=false;hand.add(sleeve);a.parts=[];
 a.elbow={mesh:sleeve,start,sides,steps,cap,pa,na,lastRing:steps*(sides+1),p1:new THREE.Vector3(),p2:new THREE.Vector3(),end:new THREE.Vector3(),axis:new THREE.Vector3(),tangent:new THREE.Vector3(),center:new THREE.Vector3(),u:new THREE.Vector3(),v:new THREE.Vector3(),normal:new THREE.Vector3(),temp:new THREE.Vector3()};updateContinuousRight(a);
}
function updateContinuousRight(a){const s=a.elbow;if(!s)return;const {start,p1,p2,end,axis,tangent,center,u,v,normal,temp,pa,na,sides,steps,cap}=s;end.copy(a.anchor).add(a.delta);axis.copy(end).sub(start);let length=Math.max(.06,axis.length());axis.divideScalar(length);
 tangent.set(.03,-.57,.82).multiplyScalar(.52).addScaledVector(axis,.48).normalize();p1.copy(start).addScaledVector(tangent,length*.30);p2.copy(start).lerp(end,.72);
 for(let k=0;k<=steps;k++){const t=k/steps,r=1-t;center.copy(start).multiplyScalar(r*r*r).addScaledVector(p1,3*r*r*t).addScaledVector(p2,3*r*t*t).addScaledVector(end,t*t*t);tangent.copy(p1).sub(start).multiplyScalar(3*r*r).addScaledVector(temp.copy(p2).sub(p1),6*r*t).addScaledVector(temp.copy(end).sub(p2),3*t*t).normalize();u.set(1,0,0).addScaledVector(tangent,-tangent.x);if(u.lengthSq()<1e-6)u.set(0,1,0).addScaledVector(tangent,-tangent.y);u.normalize();v.crossVectors(tangent,u).normalize();const rx=.055+.017*ease(t),ry=.044+.014*ease(t);
  for(let j=0;j<=sides;j++){const phi=j*TAU/sides,c=Math.cos(phi),d=Math.sin(phi),i=k*(sides+1)+j;temp.copy(center).addScaledVector(u,rx*c).addScaledVector(v,ry*d);pa.setXYZ(i,temp.x,temp.y,temp.z);normal.copy(u).multiplyScalar(c/rx).addScaledVector(v,d/ry).normalize();na.setXYZ(i,normal.x,normal.y,normal.z);}}
 pa.setXYZ(cap,end.x,end.y,end.z);na.setXYZ(cap,tangent.x,tangent.y,tangent.z);pa.needsUpdate=true;na.needsUpdate=true;
}

function rackCollider(){const p=PLASMA_PICKUP,lo=new THREE.Vector3(p.x-.76,p.y,p.z-.46),hi=new THREE.Vector3(p.x+.76,p.y+.88,p.z+.46);return {id:'selene-plasma-rack',surface:'metal',walkable:true,minX:lo.x,maxX:hi.x,minY:lo.y,maxY:hi.y,minZ:lo.z,maxZ:hi.z,box:new THREE.Box3(lo,hi)};}
function glowTexture(){const n=64,a=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),k=clamp((1-r)*1.15),i=(y*n+x)*4;a[i]=a[i+1]=a[i+2]=255;a[i+3]=Math.round(255*k*k*k);}const t=new THREE.DataTexture(a,n,n,THREE.RGBAFormat);t.needsUpdate=true;return t;}
// Pull only a visible decorative destination from the scene's existing AABBs
// and authored walkable surface. The light effect never touches HP, enemies,
// score, inventory charges, explosion radius, or any physical game body.
export function decorativeSurface(arena,origin,dir,maxVisual=PLASMA_VISUAL_RANGE){const ray=new THREE.Ray(origin.clone(),dir.clone().normalize()),tmp=new THREE.Vector3();let nearest=maxVisual,kind='air';for(const o of arena?.obstacles||[]){if(o.playerOnly||!o.box||o.box.isEmpty()||!ray.intersectBox(o.box,tmp))continue;const d=tmp.distanceTo(origin);if(d>.035&&d<nearest){nearest=d;kind=o.surface==='lunar'?'lunar':'metal';}}
 const terrain=(x,z)=>arena?.groundHeightAt?.(x,z)??0;if(dir.y<-.01){let t0=.05;for(let t=.10;t<nearest+.001;t+=.20){ray.at(t,tmp);if(tmp.y<=terrain(tmp.x,tmp.z)){let lo=t0,hi=t;for(let i=0;i<10;i++){const m=(lo+hi)/2;ray.at(m,tmp);if(tmp.y>terrain(tmp.x,tmp.z))lo=m;else hi=m;}if(hi<nearest){nearest=hi;kind='lunar';}break;}t0=t;}}
 return {position:ray.at(nearest,new THREE.Vector3()),kind,distance:nearest};}
export class PlasmaBlaster{
 constructor({scene,camera,world,reducedMotion=()=>false,onCast=()=>{},onImpact=()=>{},onInspect=()=>{},onReload=()=>{},onEmpty=()=>{},raycastTarget=()=>null,getTargets=()=>[],onHit=()=>{},onDeactivate=null}={}){this.scene=scene;this.camera=camera;this.world=world;this.reducedMotion=reducedMotion;this.onCast=onCast;this.onImpact=onImpact;this.onInspect=onInspect;this.onReload=onReload;this.onEmpty=onEmpty;this.raycastTarget=raycastTarget;this.getTargets=getTargets;this.onHit=onHit;this.onDeactivate=onDeactivate;this.materials=palette();const M=this.materials;this.rack=makeRack(M);world.root.add(this.rack.root);this.collider=rackCollider();world.colliders.push(this.collider);
  this.heldRoot=new THREE.Group();this.heldRoot.name='Held M-PULSE and both astronaut gloves';this.heldRoot.visible=false;camera.add(this.heldRoot);this.held=buildInstrument(M);this.heldRoot.add(this.held.root);this.hands=instrumentGloves(this.heldRoot);
  // Pose the two padded cuffs slightly outside the casing, like a heavy
  // carried instrument supported underneath by the forward hand. Keep each
  // anatomically built glove attached to its own decorative hand-hold.
  this.hands[0].position.set(-.128,-.046,-.337);this.hands[0].rotation.z=-.18;
  this.hands[1].position.set(.170,.039,.246);this.hands[1].rotation.z=.22;
  this.sleeveAnchors=this.hands.map((hand,i)=>{const a=shortenSleeve(hand,i===0?-1:1);hand.scale.multiplyScalar(.94);if(i===1)continuousRightSleeve(a);return a;});
  this.chargeRoot=new THREE.Group();this.chargeRoot.name='Fantasy blue charge sphere';this.chargeRoot.position.set(0,.01,-.81);this.chargeOrb=mesh(this.chargeRoot,SPHERE,new THREE.MeshBasicMaterial({color:0x9fe5ff,toneMapped:false}),0,0,0,.03,.03,.03);this.chargeCrown=mesh(this.chargeRoot,CRYSTAL,new THREE.MeshBasicMaterial({color:0x61bfff,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),0,0,0,.04,.04,.04);this.held.root.add(this.chargeRoot);
  this.heldRoot.traverse(o=>o.layers.set(VIEW_LAYER));
  // Soft, view-layer-only light improves fabric detail even in dark hangars.
  const fill=new THREE.PointLight(0xb9d8e9,1.55,3.8,2);fill.position.set(-.42,.25,-.28);fill.layers.set(VIEW_LAYER);camera.add(fill);const rim=new THREE.PointLight(0xdac6a6,.62,3.1,2);rim.position.set(.66,-.02,-.40);rim.layers.set(VIEW_LAYER);camera.add(rim);
  this.effects=new THREE.Group();this.effects.name='Non-combat plasma light presentation';scene.add(this.effects);const fxmap=glowTexture();this.fxMap=fxmap;this.chargeAura=new THREE.Sprite(new THREE.SpriteMaterial({map:fxmap,color:0x6abaff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));this.chargeAura.layers.set(VIEW_LAYER);this.chargeRoot.add(this.chargeAura);
  this.flight=new THREE.Group();this.effects.add(this.flight);this.energyCore=mesh(this.flight,CRYSTAL,new THREE.MeshBasicMaterial({color:0xc9ffec,toneMapped:false}),0,0,0,.068,.068,.13);const glowMat=new THREE.SpriteMaterial({map:fxmap,color:0x64f5d6,opacity:.72,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});this.energyGlow=new THREE.Sprite(glowMat);this.energyGlow.scale.set(.53,.53,1);this.flight.add(this.energyGlow);
  this.doublePulse=[];for(const side of [-1,1]){const pulse=new THREE.Group();pulse.position.x=side*.095;const dot=mesh(pulse,CRYSTAL,new THREE.MeshBasicMaterial({color:0xb8ffef,toneMapped:false}),0,0,0,.023,.023,.21);const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:fxmap,color:0x61d7ce,opacity:.67,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));glow.scale.set(.20,.30,1);pulse.add(glow);this.flight.add(pulse);this.doublePulse.push(pulse);}
  const trailGeo=new THREE.BufferGeometry();this.trailArray=new Float32Array(20*3);this.trailAttr=new THREE.BufferAttribute(this.trailArray,3);this.trailAttr.setUsage(THREE.DynamicDrawUsage);trailGeo.setAttribute('position',this.trailAttr);this.trail=new THREE.Line(trailGeo,new THREE.LineBasicMaterial({color:0x86dfd3,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));this.trail.frustumCulled=false;this.effects.add(this.trail);
  this.splash=new THREE.Group();this.effects.add(this.splash);this.flash=new THREE.Sprite(new THREE.SpriteMaterial({map:fxmap,color:0xb8fff0,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));this.splash.add(this.flash);this.haze=new THREE.Sprite(new THREE.SpriteMaterial({map:fxmap,color:0x84a8ae,transparent:true,opacity:0,depthWrite:false}));this.splash.add(this.haze);
  this.sparkPos=new Float32Array(18*6);const g=new THREE.BufferGeometry();this.sparkAttr=new THREE.BufferAttribute(this.sparkPos,3);this.sparkAttr.setUsage(THREE.DynamicDrawUsage);g.setAttribute('position',this.sparkAttr);this.sparks=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x9addd6,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));this.sparks.frustumCulled=false;this.splash.add(this.sparks);
  this.origin=new THREE.Vector3();this.dir=new THREE.Vector3();this.from=new THREE.Vector3();this.to=new THREE.Vector3();this.mid=new THREE.Vector3();this.head=new THREE.Vector3(0,.005,-.718);this.z=new THREE.Vector3(0,0,-1);this.linkAxis=new THREE.Vector3(1,0,0);this.linkDir=new THREE.Vector3();this.litScenes=new WeakSet();this.quality='medium';this.stage=null;this.activeScene=scene;this.arena=null;this.enabled=false;this.reset();
 }
 get charging(){return this.pressed&&this.chargeEligible&&!this.pressResolved;}
 get capacity(){return PLASMA_CAPACITY;}
 get ammo(){return this.charges;}
 get reloading(){return this.reloadRemaining>1e-6;}
 get actionReady(){return this.picked&&this.drawn&&this.draw>=.995&&this.enabled&&!this.shieldBlocked&&!this.inspecting&&!this.reloading&&this.phase==='idle'&&this.cooldown<=1e-6&&Math.abs(this.modeMix-(this.mode==='dual'?1:0))<.025;}
 get ready(){return this.actionReady&&this.charges>0;}
 get ultimateReady(){return this.actionReady&&this.mode==='capsule'&&this.ultimateCooldown<=1e-6;}
 get visible(){return this.heldRoot.visible;}
 setQuality(tier){this.quality=tier;setPropFinish(this.materials,tier);this.rack.item.detail.visible=this.held.detail.visible=tier==='high'||tier==='auto';}
 near(p){return this.stage==='moon'&&this.enabled&&!this.picked&&Math.abs(p.y-PLASMA_PICKUP.y)<1.1&&Math.hypot(p.x-PLASMA_PICKUP.x,p.z-PLASMA_PICKUP.z)<PICKUP_RADIUS;}
 tryPick(p){if(!this.near(p))return false;this.picked=true;this.drawn=true;this.rack.item.root.visible=false;this.rack.halo.visible=false;this.draw=0;this.beginInspection(true);this.sync();return true;}
 beginInspection(first=false){if(this.shieldBlocked||!this.enabled||!this.picked||!this.drawn||this.inspecting||this.reloading||this.phase!=='idle'||(!first&&(this.draw<.995||this.cooldown>1e-6||Math.abs(this.modeMix-(this.mode==='dual'?1:0))>.025)))return false;this.cancelCharge();this.inspecting=true;this.inspectTime=0;this.onInspect();return true;}
 tryInspect(){return this.beginInspection(false);}
 toggleMode(){if(this.shieldBlocked||!this.enabled||!this.picked||this.inspecting||this.reloading||this.phase!=='idle')return false;this.cancelCharge();this.mode=this.mode==='capsule'?'dual':'capsule';return true;}
 toggle(){if(this.shieldBlocked||!this.enabled||!this.picked||this.inspecting||this.reloading)return false;this.cancelCharge();this.drawn=!this.drawn;if(this.drawn)this.draw=0;this.sync();return true;}
 restore(picked,charges=PLASMA_CAPACITY){this.shieldBlocked=false;this.inspecting=false;this.inspectTime=0;this.reloadRemaining=0;this.picked=picked===true;this.charges=this.picked&&Number.isInteger(charges)&&charges>=0&&charges<=PLASMA_CAPACITY?charges:PLASMA_CAPACITY;this.drawn=this.picked;this.draw=this.drawn?1:0;this.rack.item.root.visible=!this.picked;this.rack.halo.visible=!this.picked;this.sync();}
 cancelCharge(){this.pressed=false;this.chargeEligible=false;this.pressResolved=false;this.chargeTime=0;this.chargeRoot.visible=false;this.chargeAura.material.opacity=0;}
 resetFx(){this.cancelCharge();this.reloadRemaining=0;this.phase='idle';this.elapsed=0;this.cooldown=0;this.target=null;this.targetRegion='body';this.targetAnchor=null;this.hitResolved=false;this.effects.visible=false;this.flight.visible=this.trail.visible=this.splash.visible=false;this.recoil=0;}
 reset(){this.stage=null;this.enabled=false;this.shieldBlocked=false;this.inspecting=false;this.inspectTime=0;this.picked=false;this.drawn=false;this.draw=0;this.angle=0;this.mode='capsule';this.modeMix=0;this.ultimateCooldown=0;this.charges=PLASMA_CAPACITY;this.reloadRemaining=0;this.paintMode();this.rack.item.root.visible=true;this.rack.halo.visible=true;this.resetFx();this.sync();}
 setContext(stage,scene,arena,enabled){if(stage!==this.stage||scene!==this.activeScene){this.resetFx();this.stage=stage;this.activeScene=scene||this.scene;if(this.effects.parent!==this.activeScene)this.activeScene.add(this.effects);}this.arena=arena;this.enabled=enabled===true&&(stage==='moon'||stage==='mars');if(!this.enabled){if(this.phase!=='idle'||this.reloading)this.resetFx();else this.cancelCharge();if(this.inspecting){this.inspecting=false;this.inspectTime=0;this.draw=1;}}this.sync();}
 // The old player shield owns the view while deploying, held, or fading.
 // Cancel uncommitted actions only; a released ordinary/ultimate effect still
 // resolves in the world. The selected mode, ammo and cooldown stay intact.
 setShieldBlocked(blocked){blocked=blocked===true;if(blocked===this.shieldBlocked)return;this.shieldBlocked=blocked;if(blocked){this.cancelCharge();this.inspecting=false;this.inspectTime=0;this.reloadRemaining=0;if(this.drawn)this.draw=1;}this.sync();}
 sync(){this.heldRoot.visible=!!(this.enabled&&this.picked&&this.drawn&&!this.shieldBlocked);this.rack.item.root.visible=!this.picked;this.rack.halo.visible=!this.picked;}
 startReload(){if(!this.actionReady||this.charges>=PLASMA_CAPACITY)return false;this.cancelCharge();this.reloadRemaining=PLASMA_RELOAD_TIME;this.onReload();return true;}
 tryReload(){return this.startReload();}
 beginPress(){if(this.pressed||!this.actionReady)return false;if(!this.ready&&!this.ultimateReady){this.onEmpty();return false;}this.pressed=true;this.pressResolved=false;this.chargeTime=0;this.chargeEligible=this.ultimateReady;if(this.mode==='dual'){this.pressResolved=true;return this.tryCast();}return true;}
 releasePress(){if(!this.pressed)return false;const fire=!this.pressResolved&&this.enabled;this.cancelCharge();return fire?this.tryCast():false;}
 tryCast({ultimate=false}={}){if(!this.arena||!this.actionReady)return false;if(ultimate?!this.ultimateReady:!this.ready){if(!ultimate&&this.charges===0)this.onEmpty();return false;}this.camera.getWorldPosition(this.origin);this.camera.getWorldDirection(this.dir);if(![this.origin.x,this.origin.y,this.origin.z,this.dir.x,this.dir.y,this.dir.z].every(Number.isFinite))return false;
  this.heldRoot.updateWorldMatrix(true,true);this.from.copy(this.head);this.held.root.localToWorld(this.from);const target=decorativeSurface(this.arena,this.origin,this.dir);this.to.copy(target.position);this.kind=target.kind;this.target=null;this.targetRegion='body';this.targetAnchor=null;this.hitResolved=false;
  // Optional virtual Mars robot callback only. In both ornamental modes one
  // accepted trigger can resolve at most one abstract game hit; the two light
  // traces are never separate attacks. Existing physical decoration is cover.
  if(this.stage==='mars'){const hit=this.raycastTarget(this.origin,this.dir,target.distance);if(hit?.target&&hit.target.alive!==false&&Number.isFinite(hit.distance)&&hit.distance>.035&&hit.distance<target.distance){this.target=hit.target;this.targetRegion=hit.region==='head'?'head':'body';this.to.copy(this.origin).addScaledVector(this.dir,hit.distance);this.captureContact(hit);this.kind='robot';}}
  this.shotMode=ultimate?'ultimate':this.mode;if(ultimate)this.ultimateCooldown=PLASMA_ULTIMATE_COOLDOWN;else this.charges--;const dual=this.shotMode==='dual',big=this.shotMode==='ultimate';this.energyCore.material.color.setHex(big?0xc1ebff:0xc9ffec);this.energyCore.scale.set(big?.15:.043,big?.15:.043,big?.21:.165);this.energyGlow.material.color.setHex(big?0x77bbff:0x64f5d6);this.energyGlow.scale.set(big?.84:.26,big?.84:.36,1);this.flash.material.color.setHex(big?0xabd6ff:0xb8fff0);this.trail.material.color.setHex(big?0x76bfff:0x86dfd3);this.duration=dual?.17+.006*Math.min(18,this.origin.distanceTo(this.to)):.52+.018*Math.min(18,this.origin.distanceTo(this.to));this.splashDuration=dual?.24:.40;this.phase='flight';this.elapsed=0;this.cooldown=dual?.48:1.05;this.energyCore.visible=this.energyGlow.visible=!dual;for(const item of this.doublePulse)item.visible=dual;this.recoil=1;this.flight.position.copy(this.from);this.flight.quaternion.setFromUnitVectors(this.z,this.dir);this.effects.visible=this.flight.visible=this.trail.visible=true;this.splash.visible=false;this.paintFlight(0);this.onCast();return true;}
 // Visual continuity for the already accepted abstract game hit.
 // Use the originally selected animated actor's own scene coordinates, never
 // an additional damage query. Scene rebuilds fall back to its stable root.
 captureContact(hit){const root=hit.target?.group; if(!root?.isObject3D)return;root.updateWorldMatrix(true,false);const point=hit.point?.isVector3?hit.point:this.to,o=hit.surfaceObject;let local=null;if(o?.isObject3D){o.updateWorldMatrix(true,false);local=o.worldToLocal(point.clone());}this.targetAnchor={surface:o,local,rootLocal:root.worldToLocal(point.clone())};}
 trackContact(){const a=this.targetAnchor,u=this.target,root=u?.group;if(!a||!u?.alive||!root?.isObject3D)return;let usable=!!a.local,ancestor=a.surface;for(;ancestor&&ancestor!==root;ancestor=ancestor.parent)if(!ancestor.visible){usable=false;break;}if(ancestor!==root)usable=false;const point=(usable?a.surface:root).localToWorld((usable?a.local:a.rootLocal).clone()),delta=point.clone().sub(this.origin),length=delta.length();if(!Number.isFinite(length)||length<.035)return;const surface=decorativeSurface(this.arena,this.origin,delta.multiplyScalar(1/length),length+.08);
  // A genuinely intervening world object terminates the visible light effect
  // rather than showing an impossible contact on the occluded actor.
  if(surface.kind!=='air'&&surface.distance<length-.048){this.to.copy(surface.position);this.kind=surface.kind;this.target=null;this.targetRegion='body';this.targetAnchor=null;return;}
  this.to.copy(point);
 }
 paintFlight(p){const t=clamp(p),u=ease(t);this.flight.position.copy(this.from).lerp(this.to,u);this.linkDir.copy(this.to).sub(this.from);if(this.linkDir.lengthSq()>1e-8)this.flight.quaternion.setFromUnitVectors(this.z,this.linkDir.normalize());this.energyCore.rotation.z=t*4;this.energyGlow.material.opacity=.58+.14*Math.sin(t*PI);const dual=this.shotMode==='dual';for(const [i,pulse] of this.doublePulse.entries())pulse.position.x=(i===0?-1:1)*.17*(1-t);this.trail.visible=!dual;for(let i=0;i<20;i++){const q=Math.max(0,u-(19-i)*.012);this.mid.copy(this.from).lerp(this.to,q);this.trailArray.set(this.mid.toArray(),i*3);}this.trailAttr.needsUpdate=true;this.trail.material.opacity=.58*(.40+.60*t);}
 paintSplash(p){const t=clamp(p),a=1-t,reduced=this.reducedMotion(),contact=this.kind==='robot',big=this.shotMode==='ultimate',dual=this.shotMode==='dual';if(this.kind==='air'){this.flash.material.opacity=this.haze.material.opacity=this.sparks.material.opacity=0;return;}
  const scale=!contact?.48:big?1.85:dual?.66:.92,hot=contact&&!big;
  this.flash.scale.set(((hot?.55:.42)+.57*t)*scale,((hot?.55:.42)+.57*t)*scale,1);this.flash.material.opacity=(reduced?.38:hot?1:.88)*a*a*a;
  this.haze.scale.set(.22+.64*t,.17+.48*t,1);this.haze.material.opacity=(reduced?.06:hot?.085:.19)*Math.sin(PI*t);this.haze.position.y=.075+.18*t;this.sparks.material.color.setHex(contact?0xd4faff:0x9addd6);
  for(let j=0;j<18;j++){const ang=j*2.399963,span=((hot?.22:.15)+(hot?.70:.46)*(j%7)/6)*ease(t)*(reduced?.55:1)*scale,x=Math.cos(ang)*span,z=Math.sin(ang)*span,y=Math.max(.012,Math.sin(PI*t)*(.07+.22*(j%5)/4))*scale,k=hot?.38:.62;this.sparkPos.set([x,y,z,x*k,y*k,z*k],j*6);}this.sparkAttr.needsUpdate=true;this.sparks.material.opacity=(reduced?.30:hot?.98:.73)*Math.pow(a,1.3);
 }
 paintCharge(){const t=clamp(this.chargeTime/PLASMA_CHARGE_TIME);this.chargeRoot.visible=this.charging&&this.chargeTime>.15;const r=.027+.145*ease(t);this.chargeOrb.scale.setScalar(r);this.chargeCrown.scale.setScalar(r*1.17);this.chargeCrown.rotation.set(t*PI,t*2,t*1.2);this.chargeAura.scale.set(.12+.54*t,.12+.54*t,1);this.chargeAura.material.opacity=(this.reducedMotion()?.22:.55)*t;}
 // Only the abstract, live Mars robot collection can receive this optional
 // fictional group event; a missed shot, other chapter, cover and stale robot
 // all deny the group effect. The decorative trails never participate in hits.
 resolveTarget(){if(this.hitResolved||!this.target||this.target.alive===false)return;this.hitResolved=true;const target=this.target;if(this.shotMode!=='ultimate'){const amount=PLASMA_DAMAGE*(this.stage==='mars'&&this.targetRegion==='head'?PLASMA_HEAD_BONUS:1);this.onHit(target,amount);return;}
  const point=u=>{const p=u?.group?.position||u?.root?.position||u?.position;const x=Number.isFinite(u?.x)?u.x:p?.x,z=Number.isFinite(u?.z)?u.z:p?.z;if(!Number.isFinite(x)||!Number.isFinite(z))return null;const y=Number.isFinite(u?.y)?u.y:Number.isFinite(p?.y)?p.y:0;return new THREE.Vector3(x,y+Math.max(.35,Math.min(2.5,Number.isFinite(u?.config?.height)?u.config.height*.55:(Number(u?.size)||1)*.70)),z);};
  const center=point(target)||this.to.clone(),seen=new Set(),kill=u=>{if(!u||u.alive===false||seen.has(u))return;seen.add(u);if(typeof this.onDeactivate==='function')this.onDeactivate(u);else this.onHit(u,Math.max(1,Math.ceil(Number(u.hp)||1)));};
  kill(target);const units=this.getTargets();if(!Array.isArray(units))return;
  for(const u of [...units]){if(!u||u.alive===false||seen.has(u))continue;const p=point(u);if(!p)continue;const d=p.clone().sub(center),n=d.length();if(n>PLASMA_ULTIMATE_RADIUS+1e-6)continue;if(n>.035){d.divideScalar(n);const surface=decorativeSurface(this.arena,center,d,n+.02);if(surface.distance<n-.02)continue;}kill(u);}
 }
 // The player's shoulders belong behind the camera frame, not to the
 // instrument. While inspecting, subtly redirect ONLY each proximal sleeve
 // to a safe point below the first-person image if its compressed end would
 // enter view. The cuffs and hands stay fixed to their individual contacts.
 anchorSleeves(){
  if(!this.visible)return;this.camera.updateWorldMatrix(true,false);this.heldRoot.updateWorldMatrix(true,true);
  const tan=Math.tan((this.camera.fov||72)*PI/360);
  for(const a of this.sleeveAnchors){
   a.cap.copy(a.anchor);a.hand.localToWorld(a.cap);this.camera.worldToLocal(a.cap);
   const initialZ=Math.min(-.16,a.cap.z),limit=-tan*(-initialZ)*1.34-.105;
   a.desired.copy(a.cap);if(a.cap.y>limit||a.cap.z>-.12){const z=Math.min(-.18,Math.max(-.58,a.cap.z));a.desired.y=Math.min(a.cap.y,-tan*(-z)*1.38-.105);a.desired.z=z;}
   this.camera.localToWorld(a.desired);a.hand.worldToLocal(a.desired);a.desired.sub(a.anchor);
   if(a.desired.distanceToSquared(a.delta)<1e-8)continue;a.delta.copy(a.desired);
   for(const part of a.parts){for(let j=0;j<part.indices.length;j++){const k=j*3,w=part.weights[j];part.a.setXYZ(part.indices[j],part.base[k]+a.delta.x*w,part.base[k+1]+a.delta.y*w,part.base[k+2]+a.delta.z*w);}part.a.needsUpdate=true;}
   updateContinuousRight(a);
  }
 }
 paintMode(){const p=ease(this.modeMix||0);const face=this.held.face;face.visible=p<.97;face.scale.set(.107*(1-.80*p),.099*(1-.80*p),.030);for(let i=0;i<2;i++){const o=this.held.outlets[i],side=i?1:-1;o.visible=p>.035;o.position.x=side*(.04+.23*p);o.position.y=.005+.145*p;o.position.z=-.706-.065*p;o.scale.setScalar(Math.max(.02,p));const link=this.held.links[i],ax=side*.09,ay=.03,az=-.67,dx=o.position.x-ax,dy=o.position.y-ay,dz=o.position.z-az,n=Math.max(.001,Math.hypot(dx,dy,dz));link.visible=p>.035;link.position.set(ax+dx*.5,ay+dy*.5,az+dz*.5);link.quaternion.setFromUnitVectors(this.linkAxis,this.linkDir.set(dx/n,dy/n,dz/n));link.scale.set(n,.050,.048);}}
 update(dt){if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.10,dt);const reduced=this.reducedMotion();if(this.stage==='moon'||this.stage==='mars'){this.angle=(this.angle+dt*(reduced?.42:this.reloading?3.5:1.48))%TAU;this.rack.item.drum.rotation.z=this.held.drum.rotation.z=this.angle;}if(!this.enabled)return;const modeTarget=this.mode==='dual'?1:0;this.modeMix=modeTarget>this.modeMix?Math.min(modeTarget,this.modeMix+dt/.36):Math.max(modeTarget,this.modeMix-dt/.36);this.paintMode();this.cooldown=Math.max(0,this.cooldown-dt);this.ultimateCooldown=Math.max(0,this.ultimateCooldown-dt);if(this.reloading){this.reloadRemaining=Math.max(0,this.reloadRemaining-dt);if(this.reloadRemaining<=1e-6){this.reloadRemaining=0;this.charges=PLASMA_CAPACITY;}}if(this.charging){this.chargeTime=Math.min(PLASMA_CHARGE_TIME,this.chargeTime+dt);this.paintCharge();if(this.chargeTime>=PLASMA_CHARGE_TIME-1e-6){this.pressResolved=true;this.chargeRoot.visible=false;this.tryCast({ultimate:true});}}this.draw=Math.min(1,this.draw+dt/(reduced?.15:.43));this.recoil=Math.max(0,this.recoil-dt*3.1);const bob=reduced?0:Math.sin(this.angle*1.7)*.006,rec=this.recoil*this.recoil;this.heldRoot.position.set(.22,-.220-(1-ease(this.draw))*.49+bob,-.82+rec*.041);this.heldRoot.rotation.set(.050-rec*.043,.16,-.048+rec*.016);
  // One short first-time inspection, on the whole held prop and both gloves.
  // No player position, camera, physics, or combat state is moved by it.
  if(this.inspecting){const duration=INSPECT_TIME;this.inspectTime=Math.min(duration,this.inspectTime+dt);const t=clamp(this.inspectTime/duration),raise=ease(t/.18)*(1-ease((t-.78)/.22));const turn=reduced?0:Math.sin(t*TAU)*.80*raise;this.heldRoot.position.set(.22-.01*raise,-.220+.105*raise-(1-ease(t/.16))*.44,-.82-.14*raise);this.heldRoot.rotation.set(.050-.11*raise,.16+turn,-.048-.10*Math.sin(t*TAU)*raise);if(t>=1){this.inspecting=false;this.inspectTime=0;this.draw=1;this.heldRoot.position.set(.22,-.220,-.82);this.heldRoot.rotation.set(.050,.16,-.048);}this.anchorSleeves();return;}
  // Fictional recharge presentation: lower the held artifact a little,
  // with a faster luminous capsule display. The two glove contacts stay fixed.
  if(this.reloading){const t=1-this.reloadRemaining/PLASMA_RELOAD_TIME,k=(this.reducedMotion()?.35:1)*Math.sin(PI*t);this.heldRoot.position.y-=.16*k;this.heldRoot.rotation.x+=.22*k;this.heldRoot.rotation.z-=.055*k;}
  this.anchorSleeves();

  if(this.phase==='flight'){this.trackContact();this.elapsed+=dt;this.paintFlight(this.elapsed/this.duration);if(this.elapsed>=this.duration){this.phase='splash';this.elapsed=0;this.flight.visible=this.trail.visible=false;this.splash.visible=this.kind!=='air';this.splash.position.copy(this.to);this.paintSplash(0);this.resolveTarget();if(this.kind!=='air')this.onImpact(this.kind);}}
  else if(this.phase==='splash'){this.elapsed+=dt;this.paintSplash(this.elapsed/this.splashDuration);if(this.elapsed>=this.splashDuration){this.phase='idle';this.effects.visible=this.splash.visible=false;}}
 }
 // Same isolated held-prop depth presentation as the game's other equipment.
 // This scene component has no physics. Keep the existing renderer/lights;
 // camera aspect/FOV, shadows and background are restored after the pass.
 syncReadout(){const display=this.held.chargeDisplay,value=Number.isFinite(this.charges)?Math.max(0,Math.min(PLASMA_CAPACITY,Math.round(this.charges))):0;if(display.userData.charges!==value){display.material.map=plasmaReadoutMap(value);display.userData.charges=value;}return display;}
 renderHeld(renderer,scene){if(!this.visible||!scene)return;this.syncReadout();const camera=this.camera;if(!this.litScenes.has(scene)){scene.traverse(o=>{if(o.isLight)o.layers.enable(VIEW_LAYER)});this.litScenes.add(scene);}const mask=camera.layers.mask,bg=scene.background,auto=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate;try{camera.layers.set(VIEW_LAYER);scene.background=null;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;renderer.clearDepth();renderer.render(scene,camera);}finally{camera.layers.mask=mask;scene.background=bg;renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadow;}}
}
