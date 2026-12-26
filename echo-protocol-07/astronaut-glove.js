import * as THREE from 'three';
import {getSuitMaterials} from './suit-finish.js';

// Original textile space-suit gloves. Their geometry is decorative only and
// lives inside the existing held-prop transforms; no control or physics code.
// A smooth elliptical loft makes continuous cloth silhouettes with tapered
// fingertips rather than separate spherical joints or mechanical plates.
const SUIT=getSuitMaterials(),V=(a)=>new THREE.Vector3(...a),TAU=Math.PI*2;
function loft(parent,material,knots,widthAxis=[1,0,0],steps=12,sides=12){
 const points=knots.map(k=>V(k.slice(0,3))),path=new THREE.CatmullRomCurve3(points,false,'centripetal');
 const width=V(widthAxis).normalize(),p=[],uv=[],ix=[],u=new THREE.Vector3(),v=new THREE.Vector3();
 for(let j=0;j<=steps;j++){
  const t=j/steps,pos=path.getPoint(t),axis=path.getTangent(t).normalize();
  u.copy(width).addScaledVector(axis,-width.dot(axis));if(u.lengthSq()<1e-5)u.set(0,1,0).addScaledVector(axis,-axis.y);u.normalize();v.crossVectors(axis,u).normalize();
  const k=t*(knots.length-1),a=Math.min(knots.length-2,Math.floor(k)),f=k-a,rx=THREE.MathUtils.lerp(knots[a][3],knots[a+1][3],f),ry=THREE.MathUtils.lerp(knots[a][4],knots[a+1][4],f);
  for(let i=0;i<=sides;i++){const phi=i/sides*TAU,x=rx*Math.cos(phi),y=ry*Math.sin(phi);p.push(pos.x+u.x*x+v.x*y,pos.y+u.y*x+v.y*y,pos.z+u.z*x+v.z*y);uv.push(i/sides,t);}
 }
 for(let j=0;j<steps;j++)for(let i=0;i<sides;i++){const a=j*(sides+1)+i,b=a+1,c=a+sides+1,d=c+1;ix.push(a,b,c,b,d,c);}
 const start=p.length/3,first=points[0],last=points.at(-1),end=start+1;p.push(first.x,first.y,first.z,last.x,last.y,last.z);uv.push(.5,0,.5,1);
 for(let i=0;i<sides;i++){ix.push(start,i+1,i);const a=steps*(sides+1)+i;ix.push(end,a,a+1);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingSphere();
 // The texture seam does not create a visible hard-normal ridge.
 const normals=geo.attributes.normal;for(let j=0;j<=steps;j++){const a=j*(sides+1),b=a+sides;const n=new THREE.Vector3(normals.getX(a)+normals.getX(b),normals.getY(a)+normals.getY(b),normals.getZ(a)+normals.getZ(b)).normalize();normals.setXYZ(a,n.x,n.y,n.z);normals.setXYZ(b,n.x,n.y,n.z);}
 const m=new THREE.Mesh(geo,material);parent.add(m);return m;
}
const line=(parent,material,points,r=.0018,widthAxis=[1,0,0])=>loft(parent,material,points.map(p=>[...p,r,r]),widthAxis,Math.max(4,points.length*2),6);
function merge(parent){
 const by=new Map();for(const mesh of parent.children){const a=by.get(mesh.material)||[];a.push(mesh);by.set(mesh.material,a);}
 for(const [mat,list] of by){if(list.length<2)continue;const pos=[],normal=[],uv=[];for(const m of list){const g=m.geometry.toNonIndexed();pos.push(g.attributes.position.array);normal.push(g.attributes.normal.array);uv.push(g.attributes.uv.array);g.dispose();}
  const len=pos.reduce((n,a)=>n+a.length,0),p=new Float32Array(len),n=new Float32Array(len),u=new Float32Array(len/3*2);let o=0;for(let i=0;i<pos.length;i++){p.set(pos[i],o);n.set(normal[i],o);u.set(uv[i],o/3*2);o+=pos[i].length;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.computeBoundingSphere();for(const m of list){parent.remove(m);m.geometry.dispose();}parent.add(new THREE.Mesh(g,mat));
 }
}
// All positions are in the previous glove's compact visual envelope. Mirrored
// hands use different anatomical thumb sides; finger lengths are graded.
function sculpt(parent,side,{origin=[0,0,0],scale=1,tilt=0,wide=1,forearm=false}={}){
 const s=SUIT,g=new THREE.Group(),arm=new THREE.Group();g.name=side<0?'left astronaut glove / textile':'right astronaut glove / textile';g.add(arm);parent.add(g);g.position.set(...origin);g.scale.setScalar(scale);g.rotation.z=tilt;
 const mirror=k=>[side*k[0]*wide,k[1],k[2],k[3]*wide,k[4]],shape=(mat,ks,axis=[1,0,0],steps=12,sides=12)=>loft(arm,mat,ks.map(mirror),axis,steps,sides),seam=(mat,ks,r)=>line(arm,mat,ks.map(k=>[side*k[0]*wide,k[1],k[2]]),r);
 // Sleeve tapers to a soft articulated wrist. The cuff stays below the palm.
 const sleeve=[[.008,-.226,.320,.073,.052],[.005,-.208,.280,.072,.054],[.003,-.174,.229,.064,.047],[0,-.146,.177,.054,.039]];
 // The two hands of the much larger finale instrument need visibly continuous
 // fabric forearms extending naturally past the lower frame edge. Otherwise a
 // short cuff end appears to float on screen. The previous wrist/hand positions
 // remain exact; these proximal-only folds do not touch the objective symbol.
 if(forearm)sleeve.unshift(...(side<0?[[.04,-.56,.60,.084,.064],[.03,-.48,.57,.081,.061],[.018,-.40,.48,.078,.059],[.008,-.31,.39,.075,.055]]:[[.02,-.435,.50,.083,.061],[.012,-.36,.44,.079,.057],[.008,-.29,.37,.075,.055]]));
 shape(s.fabric,sleeve,[1,0,0],forearm?24:12,14).name='astronaut sleeve / intentional screen edge';
 shape(s.fabricDark,[[.002,-.182,.246,.064,.049],[.001,-.177,.236,.065,.050],[0,-.165,.223,.060,.047]], [1,0,0],5,14);
 shape(s.cuffTrim,[[0,-.166,.218,.061,.047],[0,-.159,.207,.059,.046],[0,-.155,.200,.056,.042]], [1,0,0],5,14);
 // Subtle concave sleeve seams and muted textile reinforcement tracks.
 seam(s.seam,[[.053,-.210,.31],[.05,-.198,.263],[.045,-.164,.226]],.0019);
 seam(s.seam,[[-.055,-.212,.31],[-.05,-.195,.268],[-.043,-.166,.225]],.0017);
 if(forearm){const ext=side<0?[[.065,-.54,.59],[.057,-.46,.55],[.052,-.38,.46],[.052,-.28,.36],[.053,-.210,.31]]:[[.075,-.41,.49],[.063,-.34,.425],[.055,-.265,.35],[.053,-.210,.31]];seam(s.seam,ext,.0019);}

 // Tapered palm: a single connected surface from the fingers to the wrist.
 shape(s.leather,[[.014,-.079,.021,.022,.028],[.011,-.080,.047,.046,.048],[.008,-.103,.100,.059,.050],[.003,-.126,.142,.054,.043],[0,-.146,.185,.049,.036]], [1,0,0],14,14);
 // Matte flexible dorsal padding. Thin cloth panel, not a hard metal plate.
 shape(s.padded,[[.005,-.045,.073,.025,.009],[.002,-.058,.103,.043,.012],[0,-.088,.143,.035,.009],[0,-.112,.167,.019,.005]], [1,0,0],10,10);
 seam(s.seam,[[.034,-.047,.082],[.045,-.071,.11],[.037,-.102,.14],[.022,-.127,.165]],.0018);
 seam(s.seam,[[-.025,-.049,.082],[-.038,-.071,.11],[-.030,-.10,.14],[-.018,-.128,.165]],.0018);
 // Four curved textile fingers with softer grip-side pads. Fingertips taper
 // progressively; no bulbous knuckles or disconnected spherical segments.
 const lengths=[.078,.087,.082,.068];
 for(let i=0;i<4;i++){
  const y=-.058-i*.026,z=.106+i*.003,r=[.014,.0145,.0136,.0121][i],end=z-lengths[i];
  shape(s.leatherDark,[[.027,y,z+.016,r*.72,r*.78],[.052,y+.003,z,r,r],[.065,y+.001,z-.027,r*.96,r*.90],[.057,y-.004,end+.014,r*.81,r*.75],[.032,y-.005,end,r*.53,r*.60],[.024,y-.005,end-.003,.0015,.0015]], [0,1,0],15,11);
  shape(s.padded,[[.064,y+.001,z-.010,r*.57,.0045],[.068,y+.001,z-.025,r*.68,.005],[.065,y-.002,z-.041,r*.52,.004]], [0,1,0],6,9);
  seam(s.seam,[[.070,y+.003,z-.026],[.070,y+.003,z-.038],[.065,y-.001,z-.049]],.00115);
 }
 // One opposing tapered thumb, curving in naturally across the palm.
 shape(s.leather,[[ -.024,-.095,.138,.011,.014],[-.048,-.081,.105,.019,.018],[-.057,-.054,.077,.016,.015],[-.045,-.034,.058,.013,.012],[-.025,-.030,.049,.008,.009],[-.018,-.030,.048,.0015,.0015]], [0,1,0],14,12);
 shape(s.rubber,[[-.053,-.060,.083,.008,.005],[-.049,-.045,.070,.009,.005],[-.036,-.034,.058,.006,.003]], [0,1,0],6,8);
 // Restrained identification stripe and stitching, textile only.
 shape(s.accent,[[.010,-.139,.221,.016,.002],[.010,-.130,.215,.017,.002],[.010,-.125,.211,.009,.001]], [1,0,0],5,7);
 merge(arm);return g;
}
export function pistolGlove(parent,side){return sculpt(parent,side,{scale:.98,wide:.93});}
export function instrumentGloves(parent){
 // Both hands support the same original imaginary prop at its previous visual
 // attachment locations. No controls, functional model or geometry changes.
 const support=sculpt(parent,-1,{origin:[-.169,-.079,-.336],scale:.96,tilt:-.14,wide:1.04,forearm:true});
 const rear=sculpt(parent,1,{origin:[.170,-.085,.067],scale:1.02,tilt:.16,wide:1.02,forearm:true});
 return [support,rear];
}
