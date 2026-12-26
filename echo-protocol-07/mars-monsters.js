import * as THREE from 'three';
import {createMarsEyeBeam,createMarsEyeGlow} from './mars-eye-beam.js';

// Original fictional biomechanical visitors for the Mars chapter. This is
// intentionally independent from the original Challenge and Campaign waves.
// All combat is stylized fictional game mechanics, gated by setActive().
export const MARS_MONSTER_TYPES=Object.freeze({
 small:Object.freeze({scale:1,speed:3.20,radius:.91,height:2.38,arms:4,stride:.78,hp:2,damage:7,range:1.90,stop:1.50,charge:.37,period:1.45,attack:'tentacle'}),
 medium:Object.freeze({scale:1.27,speed:2.20,radius:1.16,height:2.94,arms:4,stride:.91,hp:3,damage:10,range:12,stop:5.1,charge:.84,period:3.65,attack:'orb'}),
 large:Object.freeze({scale:1.58,speed:2.20,radius:1.44,height:3.83,arms:6,stride:1.06,hp:5,damage:14,range:14.5,stop:7.1,charge:.64,period:3.0,attack:'laser'}),
});
export const MARS_MONSTER_BOUNDS=Object.freeze({minX:-21,maxX:21,minZ:-17.8,maxZ:10.4});
const UP=new THREE.Vector3(0,1,0),TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const geomCache=new Map(),materialCache=new Map();
function rgbaNoise(){const n=256,a=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const h=(Math.imul(x+17,1597334677)^Math.imul(y+31,3812015801))>>>0,s=((h^(h>>>13))>>>0)/4294967295,v=Math.max(85,Math.min(255,210+(s-.5)*43+Math.sin(x*.19)*14+Math.sin(y*.091+x*.072)*13-((x*13+y*7)%137<3?55:0)-((x+y*11)%117<3?27:0))),i=(y*n+x)*4;a[i]=a[i+1]=a[i+2]=v;a[i+3]=255;
 }const t=new THREE.DataTexture(a,n,n,THREE.RGBAFormat);t.colorSpace=THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;}
let wear=null;
function palette(tier){if(materialCache.has(tier))return materialCache.get(tier);
 const high=tier==='high',map=high?(wear||=rgbaNoise()):null;
 const metal=(color,metalness=0,roughness=.80)=>new THREE.MeshStandardMaterial({color,metalness:0,roughness:Math.max(.69,roughness),map,roughnessMap:map,bumpMap:map,bumpScale:high?.020:0}),light=(color,power)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:power,roughness:.43,metalness:.18});
 const m={red:metal(0x87362d,0,.81),shell:metal(0x4a2421,0,.82),basalt:metal(0x37221f,0,.89),ember:light(0xcc3615,.55),dark:metal(0x392020,0,.90),edge:metal(0xa65241,0,.84),black:metal(0x291716,0,.86),eye:new THREE.MeshPhysicalMaterial({color:0x050408,metalness:0,roughness:.16,clearcoat:1,clearcoatRoughness:.10}),hot:light(0xff511c,1.50),amber:light(0xffa13d,1.06),laser:light(0xff173d,2.4),dim:light(0x8e2513,.38),worn:metal(0x64352d,0,.91),tendril:new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:0,roughness:.82,map,bumpMap:map,bumpScale:high?.015:0})};materialCache.set(tier,m);return m;
}
// Authored nonhuman skull rings rather than an egg-shaped sphere. The
// upper temple is broad, the lower jaw is distinctly narrow, and paired
// shallow orbital recesses leave a sculpted brow and cheek.
const SKULL=[[-1,.015,.045],[-.90,.20,.27],[-.73,.34,.45],[-.53,.47,.58],[-.34,.59,.70],[-.17,.73,.80],[.02,.85,.85],[.20,.95,.89],[.40,.99,.93],[.60,.92,.89],[.76,.78,.77],[.90,.52,.52],[1,.015,.035]];
function skullPoint(x,y,z){const radial=Math.sqrt(Math.max(0,1-y*y));if(radial<.0001)return new THREE.Vector3(0,y,-.04*Math.max(0,y));let i=1;while(i<SKULL.length-1&&y>SKULL[i][0])i++;const a=SKULL[i-1],b=SKULL[i],t=clamp((y-a[0])/(b[0]-a[0]),0,1),w=a[1]+(b[1]-a[1])*t,d=a[2]+(b[2]-a[2])*t,azx=x/radial,azz=z/radial;let X=azx*w*(1+.024*Math.sin(5*y+azx*3)),Z=azz*d-.055*Math.max(0,y);if(azz>0){const orbit=Math.exp(-(((Math.abs(X)-.40)/.20)**2+((y-.08)/.37)**2)),cheek=Math.exp(-(((Math.abs(X)-.61)/.20)**2+((y+.22)/.17)**2)),brow=Math.exp(-(((Math.abs(X)-.43)/.23)**2+((y-.38)/.16)**2));Z+=-.075*orbit+.035*cheek+.045*brow;}return new THREE.Vector3(X,y,Z);}
function geos(tier){if(geomCache.has(tier))return geomCache.get(tier);const n=tier==='high'?32:tier==='low'?14:22,rows=tier==='high'?20:tier==='low'?9:14,c=tier==='low'?6:12;
 const sphere=new THREE.SphereGeometry(1,n,rows),head=sphere.clone(),p=head.attributes.position;
 // Broad upper cranium and narrow tapered lower jaw. A subtly flattened
 // face provides a believable surface for the two glossy almond visors.
 for(let i=0;i<p.count;i++){const q=skullPoint(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,q.x,q.y,q.z);}head.computeVertexNormals();head.computeBoundingSphere();
 const result={sphere,head,cylinder:new THREE.CylinderGeometry(1,1,1,c,1),taper:new THREE.CylinderGeometry(.70,1,1,c,1),box:new THREE.BoxGeometry(1,1,1),ring:new THREE.TorusGeometry(1,.095,tier==='low'?4:6,tier==='low'?12:20),capsule:new THREE.CapsuleGeometry(.50,.45,tier==='low'?3:5,c),cone:new THREE.ConeGeometry(1,1,c),facet:new THREE.IcosahedronGeometry(1,tier==='low'?0:1),foot:new THREE.DodecahedronGeometry(1,0)};geomCache.set(tier,result);return result;}
function child(parent,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const group=(parent,x=0,y=0,z=0)=>{const a=new THREE.Group();a.position.set(x,y,z);parent.add(a);return a;};
function bar(o,a,b,r=.04){o.position.copy(a).lerp(b,.5);const v=b.clone().sub(a);o.scale.set(r,Math.max(.001,v.length()),r);o.quaternion.setFromUnitVectors(UP,v.normalize());}
function mark(p,g,m,a,b,r=.018){const q=child(p,g.cylinder,m);bar(q,new THREE.Vector3(...a),new THREE.Vector3(...b),r);return q;}
const headLineCache=new Map();
function surfaceHead(theta,phi,size,offset=.011){const q=skullPoint(Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi));return new THREE.Vector3(q.x*(size[0]+offset),q.y*(size[1]+offset)+.015,q.z*(size[2]+offset));}
function headLine(kind,tier,size,side,n){const key=[kind,tier,side,n].join('/');if(headLineCache.has(key))return headLineCache.get(key);const points=[],count=tier==='low'?6:12;for(let i=0;i<=count;i++){const u=i/count,theta=(n===0?.34:.53)+u*(n===0?(side<0?.48:.73):.92),phi=side*((n===0?.25:.89)+.14*Math.sin(u*Math.PI)+.10*u);points.push(surfaceHead(theta,phi,size,n===0?.006:.005));}const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),count,n===0?.006:.008,tier==='low'?4:6,false);headLineCache.set(key,geo);return geo;}
const normalizedTier=t=>t==='low'?'low':(t==='high'?'high':'medium');
/** The authored alien art, with a humanoid-scale smaller body and a broader,
 * significantly taller crawler. No copied models or character assets. */
// Prepare shared geometry/texture cache without spawning an actor or FX.
export function prepareMarsMonsterArtStep(quality='medium'){const tier=normalizedTier(quality);if(!geomCache.has(tier)){geos(tier);return false;}if(!materialCache.has(tier)){palette(tier);return false;}return true;}
export function createMarsMonsterArt(kind='small',quality='high'){
 const cfg=MARS_MONSTER_TYPES[kind];if(!cfg)throw new Error('Unknown Mars monster archetype');const tier=normalizedTier(quality),g=geos(tier),m=palette(tier),big=kind==='large',medium=kind==='medium',legLift=big?.14:medium?.05:.10,root=new THREE.Group();root.name=`Mars ${kind} · original biomechanical creature`;root.scale.setScalar(cfg.scale);
 const body=group(root,0,.98+legLift,0);body.scale.x=medium?.94:big?.84:.78;body.scale.z=medium?.96:.83;body.name='articulated alien torso';
 child(body,g.sphere,m.shell,0,.01,0,.15,.19,.12);child(body,g.sphere,m.shell,0,.24,.0,medium?.29:big?.265:.23,.34,.17);
 // Scorched curved red armor is separate from the mechanical spine.
 child(body,g.sphere,medium?m.red:m.shell,0,.27,.11,medium?.24:.195,.235,.133);
 // Keep the large glowing reactor exclusive to the medium caster. The
 // agile scout has only a pin-like status slit; the tall laser unit has
 // graphite chest plating and asymmetric faint ember ribs.
 const core=child(body,g.sphere,medium?m.hot:m.dim,0,.285,.254,medium?.104:.026,medium?.130:.040,.030);
 if(medium){child(body,g.sphere,m.shell,0,.285,.225,.139,.174,.046);core.position.z=.270;child(body,g.sphere,m.amber,0,.313,.295,.042,.065,.012);}else{child(body,g.sphere,m.shell,0,.255,.222,.090,.139,.043);core.position.set(big?-.052:.018,.300,.258);core.scale.set(.016,.036,.027);}
 const chargeOrb=child(body,g.sphere,m.hot,0,.28,.40,.001,.001,.001);chargeOrb.visible=false;const orbHalo=child(body,g.ring,m.amber,0,.28,.42,.001,.001,.001);orbHalo.visible=false;
 for(const side of [-1,1]){
  const chestPlate=child(body,g.sphere,big?m.shell:m.red,side*.17,.32,.115,.087,.235,.101);chestPlate.rotation.z=-side*.23;
  mark(body,g,m.edge,[side*.084,.45,.183],[side*.173,.37,.188],.017);
  mark(body,g,medium?m.ember:m.worn,[side*.19,.28,.17],[side*.11,.15,.185],.009);
  const shoulder=child(body,g.sphere,m.red,side*(big?.247:.216),.39,-.015,big?.130:.10,.164,.125);shoulder.rotation.z=side*.19;
  child(body,g.sphere,m.shell,side*.220,.385,.044,.058,.081,.066);
  for(let i=0;i<3;i++){const rib=child(body,g.sphere,m.shell,side*(.105+i*.035),.065+i*.046,-.034,.055,.033,.145);rib.rotation.z=side*.28;}
 }
 child(body,g.sphere,m.shell,0,.54,0,.110,.17,.105);for(let i=0;i<3;i++){const fold=child(body,g.ring,m.worn,0,.47+i*.027,0,.094,.084,.022);fold.rotation.x=Math.PI/2;}
 const h=group(body,0,.76,.045);h.name='oversized alien-like cranium';
 const headSize=big?[.379,.458,.325]:medium?[.385,.413,.321]:[.338,.438,.290];child(h,g.head,m.red,0,.015,0,...headSize);for(const side of [-1,1]){if(side<0||big)child(h,headLine(kind,tier,headSize,side,0),m.edge);if(tier!=='low')child(h,headLine(kind,tier,headSize,side,1),m.worn);}
 // Dark, deeply inset almond-like eyes with graphite rims, not luminous pupils.
 const warningEyes=[],eyeGlows=[];for(const side of [-1,1]){
  const eye=group(h,side*(big?.145:medium?.145:.124),.025,medium?.224:big?.228:.213);eye.rotation.y=side*.30;eye.rotation.z=-side*.36;
  child(eye,g.sphere,m.shell,0,0,0,big?.130:.120,big?.236:.202,.044);child(eye,g.sphere,m.eye,0,.003,.031,big?.108:.099,big?.204:.180,.037);const brow=child(h,g.sphere,m.red,side*(big?.137:.126),.197,medium?.217:big?.224:.205,.125,.043,.053);brow.rotation.z=-side*.25;const warning=child(eye,g.sphere,m.laser,0,.003,.074,.028,.040,.018);warning.visible=false;warningEyes.push(warning);const halo=createMarsEyeGlow({opacity:.34,size:.31});halo.position.set(0,.006,.097);eye.add(halo);halo.visible=false;eyeGlows.push(halo);
  const edge=child(eye,g.sphere,m.shell,side*.097,.016,-.016,.036,.137,.049);edge.rotation.z=side*.12;
  // Bent glowing seam is inset in the crown armor rather than an eyeball.
  mark(h,g,m.hot,[side*.064,.281,.171],[side*.132,.195,.246],.012);
  mark(h,g,m.dim,[side*.132,.195,.246],[side*.203,.165,.211],.009);
  const cheek=child(h,g.sphere,m.shell,side*.129,-.157,.159,.079,.114,.067);cheek.rotation.z=side*.37;
  mark(h,g,m.edge,[side*.143,-.205,.185],[side*.060,-.288,.191],.013);
 }
 child(h,g.sphere,m.dark,0,-.207,.174,.014,.020,.012);const chin=child(h,g.sphere,m.red,.012,-.279,.115,.060,.086,.055);chin.rotation.z=.12;
 // A dark metallic spine stripe gives the head a machine-made silhouette.
 for(let j=0;j<4;j++){const y=.315-j*.045,z=-.145-j*.029;const s=child(h,g.sphere,m.red,0,y,z,.047,.034,.060);s.rotation.x=.45;}
 if(big){for(const side of [-1,1]){const nasal=child(h,g.sphere,m.shell,side*.235,.155,-.068,.059,.174,.077);nasal.rotation.z=side*.20;}}
 if(tier==='high'){const fold=child(h,g.sphere,m.worn,-.180,.255,.154,.043,.115,.017);fold.rotation.set(.15,-.38,.29);}
 const details=group(body);details.name='subtle organic folds';details.visible=tier==='high';
 for(const side of [-1,1])for(let i=0;i<4;i++){const fold=child(details,g.sphere,m.worn,side*.18,.12+i*.045,.102,.047,.009,.012);fold.rotation.z=side*.22;}
 // Two articulated mechanical digitigrade legs; contact feet are animated
 // by a two-bone geometric pose rather than sliding a rigid body along.
 const legs=[];for(const side of [-1,1]){
  const q={side,upper:child(root,g.capsule,m.red),knee:child(root,g.sphere,m.shell,0,0,0,.072,.089,.070),lower:child(root,g.capsule,m.red),ankle:child(root,g.sphere,m.shell,0,0,0,.048,.065,.048),foot:child(root,g.sphere,m.shell,0,0,0,.102,.062,.171),shinGlow:child(root,g.capsule,m.worn),toe:child(root,g.sphere,m.red,0,0,0,.091,.041,.092)};legs.push(q);
 }
 // Segments, joints and bright metal collars share three instanced batches.
 // Four tendrils on the small, six on the large; the shape is visibly
 // biomechanical without many separate draw calls for every joint.
 const seg=tier==='low'?4:tier==='medium'?5:6,total=cfg.arms*seg,segments=new THREE.InstancedMesh(g.taper,m.red,total),joints=new THREE.InstancedMesh(g.sphere,m.dark,total+cfg.arms),collars=new THREE.InstancedMesh(g.cylinder,m.dim,total),tips=new THREE.InstancedMesh(g.taper,m.edge,cfg.arms);
 for(let i=0;i<total;i++){const shade=(i%7===2||i%11===5)?.43:.74+(i%5)*.045;segments.setColorAt(i,new THREE.Color(shade,shade,shade));}segments.instanceColor.needsUpdate=true;
 for(const ins of [segments,joints,collars,tips]){ins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);ins.castShadow=ins!==collars;ins.receiveShadow=true;ins.frustumCulled=false;root.add(ins);}
 // The previous articulation batches remain non-rendering pose anchors for
 // compatibility. Each tendril now has one seamless deforming skin mesh.
 for(const ins of [segments,joints,collars,tips])ins.visible=false;
 const sides=tier==='high'?14:tier==='medium'?10:7,rings=tier==='high'?23:tier==='medium'?17:11,tendrils=[];
 for(let arm=0;arm<cfg.arms;arm++){const geo=new THREE.BufferGeometry(),positions=new Float32Array((rings+1)*(sides+1)*3),normals=new Float32Array(positions.length),colors=new Float32Array(positions.length),uvs=new Float32Array((rings+1)*(sides+1)*2),idx=[];for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){const k=i*(sides+1)+j,u=i/rings,angle=j/sides*TAU,tint=new THREE.Color().setRGB(.21+.09*Math.sin(u*Math.PI)+.035*Math.cos(angle+u*7+arm)-.025*Math.pow(Math.max(0,Math.sin(angle*2+u*11+arm)),10),.056+.027*u,.045+.020*u);colors.set(tint.toArray(),k*3);uvs.set([j/sides,u],k*2);if(i<rings&&j<sides){const a=k,b=k+1,c=k+sides+1,d=c+1;idx.push(a,b,c,b,d,c);}}geo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('normal',new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.setAttribute('uv',new THREE.BufferAttribute(uvs,2));geo.setIndex(idx);const shell=child(root,geo,m.tendril);shell.frustumCulled=false;tendrils.push({shell,geo,positions,normals,points:Array.from({length:rings+1},()=>new THREE.Vector3())});}
 const tangent=new THREE.Vector3(),normal=new THREE.Vector3(),binormal=new THREE.Vector3(),radial=new THREE.Vector3(),basis=new THREE.Vector3(0,0,1);
 const O=new THREE.Object3D(),a=new THREE.Vector3(),b=new THREE.Vector3(),v=new THREE.Vector3(),p0=new THREE.Vector3(),p1=new THREE.Vector3(),p2=new THREE.Vector3(),p3=new THREE.Vector3();
 function point(out,u,side,index,time,move,bob,strike){const ph=time*(1.9+index*.17)+side*.97+index*1.7,wiggle=Math.sin(ph-u*2.7)*.092*u;
  if(index===0){p0.set(side*.205,1.36+bob+legLift,.02);p1.set(side*(medium?.50:.42),1.27+bob+legLift,-.06);p2.set(side*(.59+side*.021),.78+side*.035,-.04);p3.set(side*(.37-.15*strike),.40+.80*strike+side*.036,.29+wiggle+side*.065+strike*.79);p2.z+=.28*strike;p2.y+=.21*strike;}
  else if(index===1){p0.set(side*.15,1.28+bob+legLift,-.13);p1.set(side*.47,1.53+bob+legLift,-.31);p2.set(side*.82,1.30+side*.04,-.19+side*.04);p3.set(side*.72,(medium?.79:.69)+side*.056,.12+wiggle-side*.05);}
  else{p0.set(side*.16,1.08+bob+legLift,-.18);p1.set(side*.37,.84,-.30);p2.set(side*.70,.43,-.16);p3.set(side*.59,.25,.26+wiggle);}
  const k=1-u;out.set(0,0,0).addScaledVector(p0,k*k*k).addScaledVector(p1,3*k*k*u).addScaledVector(p2,3*k*u*u).addScaledVector(p3,u*u*u);
  out.x+=side*(wiggle+move*Math.sin(ph+u*2)*.053*u);out.y+=.085*Math.sin(ph+u*2.1)*u;return out;
 }
 function matrix(ins,index,position,sx,sy,sz,dir=null){O.position.copy(position);O.scale.set(sx,Math.max(.001,sy),sz);if(dir)O.quaternion.setFromUnitVectors(UP,dir);else O.quaternion.identity();O.updateMatrix();ins.setMatrixAt(index,O.matrix);}
 function pose({time=0,cycle=0,move=0,reduced=false,flash=0,attack=null,shutdown=0}={}){
  const t=reduced?0:time,walk=clamp(move,0,1),osc=reduced?0:Math.sin(cycle*TAU),bob=walk*.024*Math.abs(osc)+(reduced?0:Math.sin(t*2.3)*.008);body.position.y=.98+legLift+bob-.13*shutdown;body.rotation.y=walk*.065*osc;body.rotation.x=walk*.06;h.rotation.y=reduced?0:.09*Math.sin(t*.92);h.rotation.z=walk*.026*osc+shutdown*.25;core.visible=shutdown<.78;collars.visible=false;core.scale.z=.030+.006*flash+(!reduced?.004*Math.sin(t*4.3):0);
  const orb=attack?.kind==='orb'&&attack.phase==='charge',q=clamp(attack?.progress||0,0,1),laser=attack?.kind==='laser'&&(attack.phase==='charge'||attack.phase==='beam'),strike=attack?.kind==='tentacle'&&attack.phase==='strike'?(reduced?.65:Math.sin(Math.PI*q)):0;
  chargeOrb.visible=orb;orbHalo.visible=orb;if(orb){chargeOrb.scale.setScalar(.06+q*.17);orbHalo.scale.setScalar(.08+q*.20);orbHalo.rotation.z=t*1.6;}for(let i=0;i<warningEyes.length;i++){const eye=warningEyes[i],halo=eyeGlows[i],power=attack?.phase==='beam'?1:.45+.55*q;eye.visible=halo.visible=laser;eye.scale.set(.025+.013*power,.036+.017*power,.017);halo.scale.setScalar(.23+.15*power);halo.material.opacity=.20+.38*power;}
  for(const leg of legs){const s=leg.side,phase=((cycle+(s>0?.5:0))%1+1)%1,stance=phase<.56,u=stance?phase/.56:(phase-.56)/.44,z=stance?.20*(1-2*u):.20*(-1+2*u),lift=stance?0:Math.sin(Math.PI*u)*.125;
   const hip=new THREE.Vector3(s*.135,.97+legLift+bob-.13*shutdown,0),ank=new THREE.Vector3(s*.155,.081+lift*walk,z*walk-.015),dy=ank.y-hip.y,dz=ank.z-hip.z,d=Math.min(.97+legLift,Math.hypot(dy,dz)),L=.49+legLift*.46,L2=.50+legLift*.54,along=(L*L-L2*L2+d*d)/(2*d),bend=Math.sqrt(Math.max(.001,L*L-along*along)),uy=dy/d,uz=dz/d,knee=new THREE.Vector3(s*.16,hip.y+uy*along+uz*bend,hip.z+uz*along-uy*bend);
   bar(leg.upper,hip,knee,medium?.160:.143);bar(leg.lower,knee,ank,.111);leg.knee.position.copy(knee);leg.ankle.position.copy(ank);leg.foot.position.copy(ank).z+=.075;leg.foot.rotation.x=stance?0:-.12*Math.sin(Math.PI*u)*walk;leg.toe.position.copy(ank).add(new THREE.Vector3(0,-.023,.18));
   const pa=knee.clone().lerp(ank,.12).add(new THREE.Vector3(0,0,.055)),pb=knee.clone().lerp(ank,.77).add(new THREE.Vector3(0,0,.062));bar(leg.shinGlow,pa,pb,.025);
  }
  for(let n=0;n<cfg.arms;n++){const side=n%2===0?-1:1,arm=Math.floor(n/2);point(a,0,side,arm,t,walk,bob,strike);matrix(joints,n*(seg+1),a,.064,.064,.064);for(let j=0;j<seg;j++){point(b,(j+1)/seg,side,arm,t,walk,bob,strike);v.subVectors(b,a);const len=v.length(),rad=.073-(j/seg)*.030;v.normalize();p0.copy(a).lerp(b,.5);matrix(segments,n*seg+j,p0,rad,len*.93,rad,v);p0.copy(a).lerp(b,.30);const band=(j+n*2+(big?1:0))%3===0;matrix(collars,n*seg+j,p0,band?rad*1.06:.0001,band?.010:.001,band?rad*1.06:.0001,v);matrix(joints,n*(seg+1)+j+1,b,rad*.86,rad*.86,rad*.86);if(j===seg-1){p0.copy(b).addScaledVector(v,.033);matrix(tips,n,p0,rad*.76,.072,rad*.76,v);}a.copy(b);}}
  segments.instanceMatrix.needsUpdate=joints.instanceMatrix.needsUpdate=collars.instanceMatrix.needsUpdate=tips.instanceMatrix.needsUpdate=true;
  for(let n=0;n<tendrils.length;n++){const q=tendrils[n],side=n%2===0?-1:1,arm=Math.floor(n/2);for(let i=0;i<=rings;i++)point(q.points[i],i/rings,side,arm,t,walk,bob,strike);for(let i=0;i<=rings;i++){const u=i/rings,center=q.points[i];tangent.subVectors(q.points[Math.min(rings,i+1)],q.points[Math.max(0,i-1)]).normalize();normal.crossVectors(tangent,basis);if(normal.lengthSq()<.001)normal.crossVectors(tangent,UP);normal.normalize();binormal.crossVectors(tangent,normal).normalize();const radius=(.098*(1-u)**.56+.004)*(1+.055*Math.sin(u*TAU*3+n)+.032*Math.sin(u*TAU*11+n*.73));for(let j=0;j<=sides;j++){const a=j/sides*TAU,k=(i*(sides+1)+j)*3;radial.copy(normal).multiplyScalar(Math.cos(a)).addScaledVector(binormal,Math.sin(a));const skinRadius=radius*(1+.045*Math.sin(u*TAU*(7+n%3)+Math.sin(a*3+u*5))+.026*Math.cos(a*4+u*15+n));q.positions[k]=center.x+skinRadius*radial.x;q.positions[k+1]=center.y+skinRadius*radial.y;q.positions[k+2]=center.z+skinRadius*radial.z;q.normals[k]=radial.x;q.normals[k+1]=radial.y;q.normals[k+2]=radial.z;}}q.geo.attributes.position.needsUpdate=q.geo.attributes.normal.needsUpdate=true; q.geo.computeBoundingSphere();}

 }
 function dispose(){segments.dispose();joints.dispose();collars.dispose();tips.dispose();for(const t of tendrils)t.geo.dispose();for(const h of eyeGlows)h.material.dispose();root.removeFromParent();}
 pose();return {root,pose,dispose,kind,config:cfg,head:h,body,segments,joints,collars,tips,tendrils,chargeOrb,warningEyes,eyeGlows};
}

// Deterministic collision-aware navigation across the *real* Mars arena.
// Walkable metal supports are respected; no teleportation through walls and
// no attacks are performed. The modest local grid is reused by each size.
function terrainFoot(arena,x,z,r){let y=arena.groundHeightAt?.(x,z)||0;for(const o of arena.obstacles||[]){if(o.walkable&&o.maxY<=y+.30&&x+r>o.minX&&x-r<o.maxX&&z+r>o.minZ&&z-r<o.maxZ)y=Math.max(y,o.maxY);}return y;}
const inside=(b,x,z,r)=>x-r>=b.minX&&x+r<=b.maxX&&z-r>=b.minZ&&z+r<=b.maxZ;
function allowed(arena,bounds,c,x,z){if(!inside(bounds,x,z,c.radius))return null;const y=terrainFoot(arena,x,z,c.radius);return arena.blocked?.(x,z,c.radius,y,c.height)?null:y;}
function gridFor(arena,bounds,c){const cell=.83,nx=Math.floor((bounds.maxX-bounds.minX)/cell)+1,nz=Math.floor((bounds.maxZ-bounds.minZ)/cell)+1,blocked=new Uint8Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)blocked[j*nx+i]=allowed(arena,bounds,c,bounds.minX+i*cell,bounds.minZ+j*cell)===null?1:0;return {nx,nz,cell,blocked,bounds};}
function cellPoint(g,k){return {x:g.bounds.minX+(k%g.nx)*g.cell,z:g.bounds.minZ+Math.floor(k/g.nx)*g.cell};}
function nearest(g,x,z){const ix=clamp(Math.round((x-g.bounds.minX)/g.cell),0,g.nx-1),iz=clamp(Math.round((z-g.bounds.minZ)/g.cell),0,g.nz-1);let best=-1,dist=Infinity;for(let ring=0;ring<=10;ring++){for(let j=Math.max(0,iz-ring);j<=Math.min(g.nz-1,iz+ring);j++)for(let i=Math.max(0,ix-ring);i<=Math.min(g.nx-1,ix+ring);i++){if(Math.max(Math.abs(j-iz),Math.abs(i-ix))!==ring)continue;const k=j*g.nx+i;if(g.blocked[k])continue;const p=cellPoint(g,k),d=(p.x-x)**2+(p.z-z)**2;if(d<dist){best=k;dist=d;}}if(best>=0)return best;}return -1;}
function pathfind(g,start,goal){if(start<0||goal<0)return [];if(start===goal)return [cellPoint(g,goal)];const total=g.blocked.length,cost=new Float32Array(total),parent=new Int32Array(total),closed=new Uint8Array(total),heap=[];cost.fill(Infinity);parent.fill(-1);cost[start]=0;const hx=goal%g.nx,hz=(goal/g.nx)|0,heur=k=>Math.hypot(k%g.nx-hx,((k/g.nx)|0)-hz);const push=(k,f)=>{let i=heap.length;heap.push([k,f]);while(i){const p=(i-1)>>1;if(heap[p][1]<=f)break;heap[i]=heap[p];i=p;}heap[i]=[k,f];};const pop=()=>{const v=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;if(heap[j][1]>=last[1])break;heap[i]=heap[j];i=j;}heap[i]=last;}return v;};push(start,heur(start));
 const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
 while(heap.length){const [k]=pop();if(closed[k])continue;if(k===goal){const a=[];for(let c=k;c!==start&&c!==-1;c=parent[c])a.push(cellPoint(g,c));return a.reverse();}closed[k]=1;const x=k%g.nx,z=(k/g.nx)|0;for(const [dx,dz] of dirs){const u=x+dx,v=z+dz;if(u<0||u>=g.nx||v<0||v>=g.nz)continue;const j=v*g.nx+u;if(g.blocked[j]||closed[j]||dx&&dz&&(g.blocked[z*g.nx+u]||g.blocked[v*g.nx+x]))continue;const n=cost[k]+(dx&&dz?Math.SQRT2:1);if(n>=cost[j])continue;cost[j]=n;parent[j]=k;push(j,n+heur(j));}}
 return [];
}
function clearLine(arena,bounds,c,x,z,tx,tz){const n=Math.max(1,Math.ceil(Math.hypot(tx-x,tz-z)/.40));for(let i=1;i<=n;i++)if(allowed(arena,bounds,c,x+(tx-x)*i/n,z+(tz-z)*i/n)===null)return false;return true;}
export class MarsMonsters{
 constructor(scene,arena,{quality='medium',limit=12,bounds=null,reducedMotion=()=>false,onDamage=()=>{},onKill=()=>{},onTelegraph=()=>{},onHit=()=>{},onAction=()=>{},onStep=()=>{}}={}){if(!scene||!arena)throw new Error('Mars monsters require an actual scene and arena');this.scene=scene;this.arena=arena;this.quality=normalizedTier(quality);this.limit=clamp(Math.trunc(limit)||12,1,32);const world=arena.getBounds?.()||MARS_MONSTER_BOUNDS;this.bounds=bounds||{minX:world.minX,maxX:world.maxX,minZ:world.minZ,maxZ:Math.min(world.maxZ,11.0)};this.reducedMotion=reducedMotion;this.root=new THREE.Group();this.root.name='Mars alien robots';scene.add(this.root);this.units=[];this.serial=0;this.grids=new Map();this.clock=0;this.ray=new THREE.Ray();this.targetRay=new THREE.Raycaster();this.box=new THREE.Box3();this.hitPoint=new THREE.Vector3();this.active=false;this.onDamage=onDamage;this.onKill=onKill;this.onTelegraph=onTelegraph;this.onHit=onHit;this.onAction=onAction;this.onStep=onStep;this.projectiles=[];this.pulses=[];this.fxRoot=new THREE.Group();this.fxRoot.name='Mars fictional attack effects';this.root.add(this.fxRoot);this.fpSphere=new THREE.Sphere();}
 canPlace(kind,x,z,except=null){const c=MARS_MONSTER_TYPES[kind];if(!c||!Number.isFinite(x)||!Number.isFinite(z))return null;const y=allowed(this.arena,this.bounds,c,x,z);if(y===null)return null;for(const u of this.units)if(u!==except&&u.alive&&Math.hypot(x-u.position.x,z-u.position.z)<c.radius+u.config.radius+.035)return null;return y;}
 spawn(kind,x,z){if(this.units.length>=this.limit)return null;const cfg=MARS_MONSTER_TYPES[kind],y=this.canPlace(kind,x,z);if(!cfg||y===null)return null;const art=createMarsMonsterArt(kind,this.quality),position=new THREE.Vector3(x,y,z);art.root.position.copy(position);this.root.add(art.root);const id=++this.serial,u={id,kind,type:kind,config:cfg,alive:true,position,x,z,art,group:art.root,heading:Math.PI,cycle:0,motion:0,replan:0,goal:null,path:[],direct:false,visualFlash:0,hp:cfg.hp,maxHp:cfg.hp,attackPhase:'idle',attackTime:0,cool:.65+(id%5)*.24,aim:null,beam:null,dead:0};if(kind==='large')u.beam=createMarsEyeBeam(this.fxRoot,{coreRadius:.011,glowRadius:.073,quality:this.quality});this.units.push(u);return u;}
 setQuality(tier){const next=normalizedTier(tier);if(this.quality===next)return;this.quality=next;for(const u of this.units){u.beam?.setQuality(next);u.art.dispose();u.art=createMarsMonsterArt(u.kind,next);u.group=u.art.root;this.root.add(u.group);u.group.position.copy(u.position);u.group.rotation.y=u.heading;u.beam?.setTime(this.clock,this.reducedMotion());u.art.pose({time:this.clock+u.id*.71,cycle:u.cycle,move:u.motion,reduced:this.reducedMotion(),attack:{kind:u.config.attack,phase:u.attackPhase,progress:this.attackProgress(u)}});}}
 // The campaign's idle preparer performs at most one actual collision grid
 // per call. Same data/cell rules as on-demand planning; no new actors or
 // updates are run. Ordinary planning still falls back if a run starts fast.
 prepareNavigationStep(){for(const kind of Object.keys(MARS_MONSTER_TYPES)){if(this.grids.has(kind))continue;this.grids.set(kind,gridFor(this.arena,this.bounds,MARS_MONSTER_TYPES[kind]));return this.grids.size===Object.keys(MARS_MONSTER_TYPES).length;}return true;}
 invalidateNavigation(){this.grids.clear();for(const u of this.units)u.replan=0;}
 remove(u){const i=this.units.indexOf(u);if(i<0)return false;u.alive=false;u.art.dispose();u.beam?.dispose();this.units.splice(i,1);return true;}
 reset(){this.setActive(false);for(const u of [...this.units])this.remove(u);this.clock=0;this.invalidateNavigation();}
 dispose(){this.reset();this.root.removeFromParent();}
 flash(u){if(u?.alive&&this.units.includes(u)){u.visualFlash=.20;return true;}return false;}
 plan(u,tx,tz){const p=u.position,c=u.config;u.goal={x:tx,z:tz};u.direct=clearLine(this.arena,this.bounds,c,p.x,p.z,tx,tz);u.path=[];if(u.direct)return;let g=this.grids.get(u.kind);if(!g){g=gridFor(this.arena,this.bounds,c);this.grids.set(u.kind,g);}const start=nearest(g,p.x,p.z),goal=nearest(g,tx,tz);u.path=pathfind(g,start,goal);}
 step(u,dt,tx,tz,stop=u.config.stop){const p=u.position,c=u.config,dist=Math.hypot(tx-p.x,tz-p.z);if(dist<=stop)return 0;u.replan-=dt;if(u.replan<=0||!u.goal||Math.hypot(tx-u.goal.x,tz-u.goal.z)>.95){this.plan(u,tx,tz);u.replan=.53+(u.id%4)*.08;}
  while(u.path.length&&Math.hypot(u.path[0].x-p.x,u.path[0].z-p.z)<.26)u.path.shift();const dest=u.direct?{x:tx,z:tz}:u.path[0];if(!dest)return 0;let dx=dest.x-p.x,dz=dest.z-p.z,len=Math.hypot(dx,dz);if(len<.001)return 0;dx/=len;dz/=len;const step=Math.min(c.speed*dt,Math.max(0,dist-stop),len+.02),base=Math.atan2(dx,dz),oldX=p.x,oldZ=p.z;
  for(const off of [0,.38,-.38,.80,-.80,1.25,-1.25]){const theta=base+off,xx=p.x+Math.sin(theta)*step,zz=p.z+Math.cos(theta)*step;const mid=this.canPlace(u.kind,(p.x+xx)*.5,(p.z+zz)*.5,u),y=this.canPlace(u.kind,xx,zz,u);if(y!==null&&mid!==null&&Math.abs(y-p.y)<.31){p.set(xx,y,zz);break;}}
  const travelled=Math.hypot(p.x-oldX,p.z-oldZ);if(travelled<.0002)u.replan=Math.min(u.replan,.10);return travelled;
 }
 setActive(active){this.active=!!active;if(!this.active){for(const u of this.units){u.attackPhase='idle';u.attackTime=0;u.aim=null;if(u.beam)u.beam.root.visible=false;}for(const p of this.projectiles)p.mesh.removeFromParent();for(const f of this.pulses){f.mesh.removeFromParent();if(f.laser)f.mesh.material.dispose();}this.projectiles.length=this.pulses.length=0;}return this.active;}
 get aliveCount(){return this.units.reduce((n,u)=>n+(u.alive?1:0),0);}
 attackProgress(u){const total=u.attackPhase==='charge'?u.config.charge:u.attackPhase==='strike'?.26:u.attackPhase==='beam'?.22:1;return 1-clamp(u.attackTime/total,0,1);}
 aimOrigin(u,side=0){const c=u.config;if(c.attack==='laser'&&u.art.eyeGlows?.length===2){u.group.updateWorldMatrix(true,true);const a=u.art.eyeGlows[0].getWorldPosition(new THREE.Vector3()),b=u.art.eyeGlows[1].getWorldPosition(new THREE.Vector3());return side<0?a:side>0?b:a.lerp(b,.5);}const head=c.attack==='laser',h=head?1.93:1.32,s=c.scale,k=head?.22:.30,localX=side*.15*s,localZ=k*s;return new THREE.Vector3(u.position.x+localX*Math.cos(u.heading)+localZ*Math.sin(u.heading),u.position.y+h*s,u.position.z-localX*Math.sin(u.heading)+localZ*Math.cos(u.heading));}
 targetCenter(q){return new THREE.Vector3(q.x,(q.y||0)+.90,q.z);}
 clearSight(from,to){const d=to.clone().sub(from),len=d.length();if(len<.01)return true;d.normalize();return (this.arena.blockDistance?.(from,d,len)??len)>=len-.012;}
 pulse(at,large=false){if(this.pulses.length>=20)return;const g=geos('low'),m=palette('medium'),mesh=large?createMarsEyeGlow({size:.13,opacity:.58}):child(this.fxRoot,g.sphere,m.hot,at.x,at.y,at.z,.02,.02,.02);if(large){mesh.position.copy(at);this.fxRoot.add(mesh);}mesh.castShadow=false;this.pulses.push({mesh,time:large?.20:.19,length:large?.20:.19,laser:large});}
 launchOrb(u,aim){if(this.projectiles.length>=24)return;const g=geos('medium'),m=palette('medium'),origin=this.aimOrigin(u),dir=aim.clone().sub(origin);if(dir.lengthSq()<.01)return;dir.normalize();const mesh=group(this.fxRoot,origin.x,origin.y,origin.z);child(mesh,g.sphere,m.hot,0,0,0,.15,.15,.15);child(mesh,g.sphere,m.amber,0,0,0,.09,.09,.09);const rim=child(mesh,g.ring,m.hot,0,0,0,.20,.20,.20);rim.rotation.x=Math.PI/2;this.projectiles.push({mesh,dir,unit:u,life:3.25,speed:5.0});this.onAction(u,'orb-release');}
 fireBeam(u,q){const aim=u.aim||this.targetCenter(q),endLimit=u.config.range,origin=this.aimOrigin(u),dir=aim.clone().sub(origin);if(dir.lengthSq()<.001)return;dir.normalize();const wall=Math.min(endLimit,this.arena.blockDistance?.(origin,dir,endLimit)??endLimit),hit=this.ray.set(origin,dir).intersectSphere(this.fpSphere.set(this.targetCenter(q),.58),this.hitPoint),distance=hit?origin.distanceTo(hit):Infinity,end=origin.clone().addScaledVector(dir,Math.min(wall,distance));
  let reaches=false;for(let i=0;i<2;i++){const start=this.aimOrigin(u,i===0?-1:1),v=end.clone().sub(start),len=v.length();v.normalize();const stop=this.arena.blockDistance?.(start,v,len)??len;if(stop>=len-.02)reaches=true;u.beam.setLine(i,start,start.clone().addScaledVector(v,Math.min(len,stop)));}u.beam.setVisible(true);u.beam.setTime(this.clock,this.reducedMotion());this.pulse(end,true);this.onAction(u,'laser-release');if(reaches&&distance<=wall+.001&&distance<=endLimit)this.onDamage(u.config.damage,u,'laser');}
 attack(u,dt,q,dist){u.cool=Math.max(0,u.cool-dt);const c=u.config,from=this.aimOrigin(u),to=this.targetCenter(q),visible=dist<=c.range&&this.clearSight(from,to);
  if(u.attackPhase==='idle'&&u.cool<=0&&visible){u.attackPhase='charge';u.attackTime=c.charge;u.aim=to.clone();u.cool=c.period;this.onTelegraph(u,c.attack);return true;}
  if(u.attackPhase==='charge'){u.attackTime=Math.max(0,u.attackTime-dt);if(c.attack!=='laser')u.aim.copy(to);else if(u.attackTime>.19)u.aim.copy(to);if(u.attackTime>0)return true;
   if(c.attack==='tentacle'){u.attackPhase=visible?'strike':'idle';u.attackTime=.26;u.struck=false;}
   else if(c.attack==='orb'){u.attackPhase='recover';u.attackTime=.30;this.launchOrb(u,u.aim);}
   else{u.attackPhase='beam';u.attackTime=.22;this.fireBeam(u,q);}return true;
  }
  if(u.attackPhase!=='idle'){u.attackTime=Math.max(0,u.attackTime-dt);if(u.attackPhase==='strike'&&u.attackTime<=.13&&!u.struck){u.struck=true;this.onAction(u,'tentacle');if(visible){this.onDamage(c.damage,u,'tentacle');this.pulse(to);}}if(u.attackTime<=0){u.attackPhase='idle';u.aim=null;if(u.beam)u.beam.root.visible=false;}return true;}return false;
 }
 updateEffects(dt,q){for(let i=this.projectiles.length-1;i>=0;i--){const o=this.projectiles[i],from=o.mesh.position,len=o.speed*dt,wall=this.arena.blockDistance?.(from,o.dir,len)??len;let hit=null;if(q)hit=this.ray.set(from,o.dir).intersectSphere(this.fpSphere.set(this.targetCenter(q),.66),this.hitPoint);const d=hit?from.distanceTo(hit):Infinity;o.life-=dt;if(d<=len&&d<=wall+.001){this.onDamage(o.unit.config.damage,o.unit,'orb');this.pulse(hit.clone());o.life=0;}else if(wall<len-.001){from.addScaledVector(o.dir,wall);this.pulse(from.clone());o.life=0;}else{from.addScaledVector(o.dir,len);o.mesh.rotation.z+=dt*6;}
   if(o.life<=0){o.mesh.removeFromParent();this.projectiles.splice(i,1);}}
  for(let i=this.pulses.length-1;i>=0;i--){const f=this.pulses[i];f.time-=dt;if(f.time<=0){f.mesh.removeFromParent();if(f.laser)f.mesh.material.dispose();this.pulses.splice(i,1);continue;}f.mesh.scale.setScalar(f.laser?.055+.16*Math.sin(Math.PI*(1-f.time/f.length)):.045+.20*Math.sin(Math.PI*(1-f.time/f.length)));if(f.laser)f.mesh.material.opacity=.58*f.time/f.length;}}
 hit(u,amount=1){if(!this.active||!u?.alive||!this.units.includes(u)||!Number.isFinite(amount)||amount<=0)return false;u.hp=Math.max(0,u.hp-amount);this.flash(u);this.onHit(u,amount);if(u.hp<=0){u.alive=false;u.dead=.92;u.collapsed=false;u.fallSide=u.id%2?1:-1;u.attackPhase='idle';if(u.beam)u.beam.root.visible=false;this.pulse(u.position.clone().add(new THREE.Vector3(0,u.config.height*.6,0)),true);this.onKill(u);}return true;}
 update(dt,target){dt=clamp(Number(dt)||0,0,.10);if(!dt)return;this.clock+=dt;const q=target?.position||target,ok=q&&Number.isFinite(q.x)&&Number.isFinite(q.z);for(const u of [...this.units]){if(!u.alive){u.dead-=dt;const q=clamp((.92-u.dead)/.64,0,1),fall=q*q*(3-2*q);u.group.rotation.order='YXZ';u.group.rotation.y=u.heading;u.group.rotation.z=u.fallSide*1.42*fall;u.group.position.y=u.position.y+Math.sin(1.42*fall)*u.config.radius*.47;u.art.pose({time:this.clock,cycle:u.cycle,move:0,reduced:this.reducedMotion(),shutdown:fall});if(q>=.98&&!u.collapsed){u.collapsed=true;this.onAction(u,'collapse');}if(u.dead<=0)this.remove(u);continue;}const p=u.position,ox=p.x,oz=p.z;let travelled=0;if(this.active&&ok){const tx=clamp(q.x,this.bounds.minX+u.config.radius,this.bounds.maxX-u.config.radius),tz=clamp(q.z,this.bounds.minZ+u.config.radius,this.bounds.maxZ-u.config.radius),dist=Math.hypot(q.x-p.x,q.z-p.z),visible=this.clearSight(this.aimOrigin(u),this.targetCenter(q)),locked=this.attack(u,dt,q,dist);if(!locked)travelled=this.step(u,dt,tx,tz,visible?u.config.stop:u.config.radius+.60);const yaw=travelled>.001?Math.atan2(p.x-ox,p.z-oz):Math.atan2(q.x-p.x,q.z-p.z),delta=Math.atan2(Math.sin(yaw-u.heading),Math.cos(yaw-u.heading));u.heading+=delta*(1-Math.exp(-13*dt));}
   const gait=u.cycle+travelled/u.config.stride;if(travelled>.001&&Math.floor(gait*2)!==Math.floor(u.cycle*2))this.onStep(u,Math.floor(gait*2)%2?1:-1);u.cycle=gait%1;u.motion+=(Math.min(1,travelled/Math.max(.001,u.config.speed*dt))-u.motion)*(1-Math.exp(-13*dt));u.visualFlash=Math.max(0,u.visualFlash-dt);u.x=p.x;u.z=p.z;u.group.position.copy(p);u.group.rotation.y=u.heading;u.beam?.setTime(this.clock,this.reducedMotion());u.art.pose({time:this.clock+u.id*.71,cycle:u.cycle,move:u.motion,reduced:this.reducedMotion(),flash:u.visualFlash/.20,attack:{kind:u.config.attack,phase:u.attackPhase,progress:this.attackProgress(u)}});}if(this.active)this.updateEffects(dt,ok?q:null);}
 /** Selection for the Mars-only gameplay controller. */
 raycast(origin,direction,max=100){this.ray.set(origin,direction.clone().normalize());this.targetRay.ray.copy(this.ray);this.targetRay.near=0;this.targetRay.far=max;let best=null;for(const u of this.units){if(!u.alive)continue;const c=u.config,p=u.position;this.box.min.set(p.x-c.radius,p.y,p.z-c.radius);this.box.max.set(p.x+c.radius,p.y+c.height,p.z+c.radius);if(!this.ray.intersectsBox(this.box))continue;
   // First the bounded broad phase, then actual visible meshes of the
   // animated actor. Empty air between tentacles is not counted as a hit.
   u.group.updateWorldMatrix(true,true);for(const ins of [u.art.segments,u.art.joints,u.art.collars,u.art.tips])ins.computeBoundingSphere();for(const hit of this.targetRay.intersectObject(u.group,true)){let visible=true,region='body';for(let obj=hit.object;obj&&obj!==u.group;obj=obj.parent){if(!obj.visible){visible=false;break;}if(obj===u.art.head)region='head';}if(!visible||hit.distance>=max)continue;if(!best||hit.distance<best.distance)best={target:u,distance:hit.distance,region,point:hit.point.clone(),surfaceObject:hit.object};break;}}
  return best;}

}
