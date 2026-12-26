import * as THREE from 'three';
import {propMetal,setPropFinish} from './prop-finish.js';
import {getSuitMaterials} from './suit-finish.js';
import {BladeContactFX} from './blade-contact.js';
const SUIT=getSuitMaterials(),SUIT_MATERIALS=new Set(Object.values(SUIT));

// ECHO's REVENANT is a wholly fictional energy construct. All values below are
// visual or game-balance units, not real equipment measurements.
export const BLADE_RANGE=3.15,BLADE_DAMAGE=2,BLADE_BOSS_DAMAGE=1,BLADE_COOLDOWN=.63,BLADE_SWING_TIME=.54;
export const BLADE_INSPECT_TIME=2.0;
const DRAW_TIME=.43,HOLSTER_TIME=.33,IMPACT_TIME=.23,SMOKE_MAX=24,WIDE_COS=Math.cos(Math.PI/3);
const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n);};
const lerp=(a,b,t)=>a+(b-a)*t;
const robotTypes=new Set(['normal','small','heavy','boss']);

// Merge static ornaments by surface. The model stays a small number of draw
// calls while preserving facets, machined-looking panels and lit circuitry.
function bake(group){
 const batches=new Map();for(const obj of group.children){if(!obj.isMesh)continue;const list=batches.get(obj.material)||[];list.push(obj);batches.set(obj.material,list);}
 for(const [mat,items] of batches){
  const positions=[],normals=[],uvs=[];let total=0;
  for(const item of items){item.updateMatrix();const g=item.geometry.index?item.geometry.toNonIndexed():item.geometry.clone();g.applyMatrix4(item.matrix);positions.push(g.attributes.position.array);normals.push(g.attributes.normal.array);uvs.push(g.attributes.uv?.array||new Float32Array(g.attributes.position.count*2));total+=g.attributes.position.array.length;g.dispose();group.remove(item);}
  const p=new Float32Array(total),n=new Float32Array(total),uv=new Float32Array(total/3*2);let at=0;
  for(let i=0;i<positions.length;i++){p.set(positions[i],at);n.set(normals[i],at);uv.set(uvs[i],at/3*2);at+=positions[i].length;}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(p,3));geometry.setAttribute('normal',new THREE.BufferAttribute(n,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.computeBoundingSphere();group.add(new THREE.Mesh(geometry,mat));
 }
}
function part(parent,geometry,mat,x,y,z,sx,sy,sz){const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}

// Swept faceted solid profile, not a flat quad. Deliberately fantastical red
// field filaments lie against a brushed dark-metal-looking core surface.
const stations=[
 {y:.19,x:0,w:.104,d:.036},{y:.27,x:.001,w:.116,d:.040},
 {y:.50,x:.012,w:.113,d:.037},{y:.77,x:.030,w:.108,d:.033},
 {y:1.04,x:.065,w:.096,d:.028},{y:1.25,x:.106,w:.080,d:.023},
 {y:1.40,x:.143,w:.051,d:.015},{y:1.49,x:.184,w:.004,d:.004}
];
function surface(points,section){
 // Each closed section is connected with a faceted strip and capped. Use a
 // symmetric octagonal section so the silver highlights read from both sides.
 const rings=points.map(section),pos=[];const tri=(a,b,c)=>pos.push(...a,...b,...c);
 for(let i=0;i<rings.length-1;i++){const a=rings[i],b=rings[i+1];for(let j=0;j<a.length;j++){const k=(j+1)%a.length;tri(a[j],b[j],a[k]);tri(a[k],b[j],b[k]);}}
 const first=rings[0],last=rings[rings.length-1];for(let j=1;j<first.length-1;j++){tri(first[0],first[j],first[j+1]);tri(last[0],last[j+1],last[j]);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));const uv=[];for(let i=0;i<pos.length;i+=3){uv.push((pos[i+1]-.19)/1.30,(pos[i]+pos[i+2]*.7)*5+.5);}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function coreSection({x,y,w,d}){return [
 [x-w*.50,y,0],[x-w*.32,y,-d*.50],[x+w*.15,y,-d*.47],[x+w*.50,y,0],
 [x+w*.15,y,d*.47],[x-w*.32,y,d*.50]
];}
function filament(points,offset,width,depth,z){return surface(points,p=>{const x=p.x+p.w*offset,w=Math.max(.001,width*p.w/.102),d=Math.max(.001,depth*p.d/.036),zz=typeof z==='function'?z(p):z;return [[x-w,y(p),zz-d],[x+w,y(p),zz-d],[x+w,y(p),zz+d],[x-w,y(p),zz+d]];});}
function y(p){return p.y;}
// Original cosmetic astronaut glove surfaces. Soft continuous textile volumes,
// with a taper at the wrist and fingertips, rather than spherical robot joints.
function glovePalm(){
 const rings=[
  [.047,.054,.045,.032,.021], [.024,.063,.056,.068,.036],
  [-.021,.072,.060,.080,.047],[-.068,.072,.060,.078,.045],
  [-.111,.086,.076,.067,.039],[-.147,.103,.101,.052,.034],[-.166,.109,.114,.035,.025]
 ];const N=12,pos=[],uv=[],ix=[];for(let i=0;i<rings.length;i++){
  const [y,x,z,w,d]=rings[i];for(let j=0;j<=N;j++){const a=j*Math.PI*2/N,cc=Math.cos(a),ss=Math.sin(a);pos.push(x+w*Math.sign(cc)*Math.pow(Math.abs(cc),.88),y,z+d*Math.sign(ss)*Math.pow(Math.abs(ss),.92));uv.push(j/N,i/(rings.length-1));}
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j,b=(i+1)*(N+1)+j;ix.push(a,a+1,b,a+1,b+1,b);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function softDigit(points,radius,segments=12,sides=8){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),frames=curve.computeFrenetFrames(segments,false),pos=[],uv=[],ix=[];
 for(let i=0;i<=segments;i++){
  const u=i/segments,center=curve.getPointAt(u),tip=u>.88?Math.max(.06,Math.sqrt(Math.max(0,1-Math.pow((u-.88)/.12,2)))):1,crease=1-.060*Math.exp(-Math.pow((u-.39)/.075,2))-.072*Math.exp(-Math.pow((u-.67)/.067,2)),r=radius*(1-.23*u)*tip*crease;
  for(let j=0;j<=sides;j++){const a=j*Math.PI*2/sides,v=center.clone().addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r*.90);pos.push(v.x,v.y,v.z);uv.push(j/sides,u);}
 }
 for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=(i+1)*(sides+1)+j;ix.push(a,a+1,b,a+1,b+1,b);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function gloveHand(group,bevel){
 // The palm contacts the closed fictional emitter. Four independent curved
 // glove fingers wrap across its near face; the thumb separately curls around
 // the upper end of this grip. There is no intervening hard dorsal plate.
 group.add(new THREE.Mesh(glovePalm(),SUIT.leather));
 // Thin padded textile back, gently contoured rather than a metal shell.
 const padding=new THREE.Mesh(softDigit([[.112,-.018,.091],[.126,-.050,.092],[.121,-.091,.095]],.014,8,8),SUIT.padded);group.add(padding);
 const textileFold=new THREE.Mesh(softDigit([[.086,-.111,.113],[.104,-.122,.126],[.125,-.121,.122]],.0027,6,6),SUIT.seam);group.add(textileFold);
 for(let j=0;j<4;j++){
  const yy=.004-j*.042,curve=[.007,-.004,.003,.012][j],r=.0218-[0,0,.001,.0035][j];
  const path=[[.081,yy,.045],[.029,yy+.005,.077],[-.043-curve,yy-.004,.061],[-.071-curve,yy-.012,.009],[-.043,yy-.018,-.033]];
  const digit=new THREE.Mesh(softDigit(path,r),SUIT.padded);digit.name='Curled fabric finger '+(j+1);group.add(digit);
  // Subtle small curved reinforcement on the visible outer finger pad.
  const seamPath=[[.025,yy+.008,.093],[-.005,yy+.006,.094],[-.035-curve,yy+.001,.079]];
  const padLine=new THREE.Mesh(softDigit(seamPath,.0024,6,6),SUIT.seam);group.add(padLine);
 }
 // Curved, separate thumb at the upper end, wraps naturally back into the
 // grip. It is not a straight-up finger or a metallic ball.
 const thumbPath=[[.090,.029,.041],[.060,.047,.061],[.012,.055,.060],[-.029,.045,.045],[-.050,.025,.010],[-.039,.016,-.022]];
 const thumb=new THREE.Mesh(softDigit(thumbPath,.0235,15,9),SUIT.padded);thumb.name='Upper curled thumb';group.add(thumb);
 const thumbStitch=new THREE.Mesh(softDigit([[.060,.065,.069],[.041,.071,.074],[.012,.073,.069]],.0024,6,6),SUIT.seam);group.add(thumbStitch);
 // Soft wrist transition and narrow visible stitch strip, distinct from
 // the grip, whose separate sleeve follows the same animated hand rig.
 const wrist=part(group,bevel,SUIT.leather,.106,-.145,.106,.099,.063,.082);wrist.rotation.z=.13;
 const line=part(group,bevel,SUIT.seam,.113,-.128,.145,.074,.005,.006);line.rotation.z=.13;
}
// Small rounded fabric creases, shaded by the original suit material, give
// the sleeves a more natural tapered cloth silhouette. Decorative only.
function foldedSuitSleeve(){
 const R=18,N=16,pos=[],uv=[],ix=[];
 for(let i=0;i<=R;i++){
  const u=i/R,y=u-.5,base=.064+.039*u;
  const crease=.0038*Math.sin(u*11*Math.PI)*Math.sin(Math.PI*u)**.7;
  for(let j=0;j<=N;j++){const a=j*Math.PI*2/N,r=base+crease*(.68+.32*Math.cos(a*2+u*7))+.002*Math.sin(a*3+u*9)*Math.sin(Math.PI*u);pos.push(Math.cos(a)*r,y,Math.sin(a)*r*.94);uv.push(j/N,u);}
 }
 for(let i=0;i<R;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j,b=(i+1)*(N+1)+j;ix.push(a,b,a+1,a+1,b,b+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function createModel(){
 const view=new THREE.Group(),arm=new THREE.Group(),leftHand=new THREE.Group(),hilt=new THREE.Group(),blade=new THREE.Group(),supportRig=new THREE.Group(),rightRig=new THREE.Group();
 view.name='REVENANT / viewmodel';arm.name='Mechanical gauntlet';arm.userData.handSide='right';leftHand.name='Left support gauntlet';leftHand.userData.handSide='left';hilt.name='Energy emitter grip';blade.name='Titanium-look energy field';supportRig.name='Left support forearm';rightRig.name='Right support forearm';view.add(arm,leftHand,hilt,blade,supportRig,rightRig);
 const mats={
  dark:propMetal(0x09131e,{metalness:.58,roughness:.85,reflection:.34,economyMetalness:.21,bump:.0007}),
  graphite:propMetal(0x293d4d,{metalness:.90,roughness:.45,reflection:1.30,economyMetalness:.59}),
  titanium:propMetal(0x60788f,{metalness:.94,roughness:.36,reflection:1.50,economyMetalness:.64}),
  silver:propMetal(0x96aabc,{metalness:.97,roughness:.26,reflection:1.57,economyMetalness:.69}),
  ceramic:propMetal(0x202c38,{metalness:.52,roughness:.70,reflection:.70,economyMetalness:.27}),
  bladeSteel:propMetal(0x9aaab7,{metalness:.97,roughness:.31,reflection:1.79,economyMetalness:.61,bump:.0009}),
  red:new THREE.MeshStandardMaterial({color:0xd54d58,roughness:.41,metalness:.22,emissive:0xf21d37,emissiveIntensity:1.02}),
  filament:new THREE.MeshBasicMaterial({color:0xff6378}), heat:new THREE.MeshBasicMaterial({color:0xe31438}),
  aura:new THREE.MeshBasicMaterial({color:0xfb1436,transparent:true,opacity:.055,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})
 };
 // A sculpted grip and wrist, angular robot armor plates, articulated-looking
 // finger sections and tiny crimson indicator seams. No imported model/art.
 const box=new THREE.BoxGeometry(1,1,1),oct=new THREE.CylinderGeometry(1,1,1,8),orb=new THREE.SphereGeometry(1,10,7);
 const bevelShape=new THREE.Shape();[[-.5,-.31],[-.31,-.5],[.31,-.5],[.5,-.31],[.5,.31],[.31,.5],[-.31,.5],[-.5,.31]].forEach(([a,b],i)=>i?bevelShape.lineTo(a,b):bevelShape.moveTo(a,b));bevelShape.closePath();
 const bevel=new THREE.ExtrudeGeometry(bevelShape,{depth:.82,bevelEnabled:true,bevelSize:.065,bevelThickness:.065,bevelSegments:1,steps:1});bevel.translate(0,0,-.41);
 // The fictional visual emitter has room for two independent armoured hands.
 part(hilt,oct,mats.dark,0,-.155,0,.048,.55,.041);
 for(let j=0;j<9;j++){part(hilt,bevel,j%2?mats.graphite:mats.ceramic,0,-.39+j*.052,0,.094,.035,.077).rotation.z=(j%2?1:-1)*.19;}
 part(hilt,bevel,mats.titanium,0,-.431,0,.103,.057,.091);
 part(hilt,bevel,mats.graphite,0,-.462,0,.088,.022,.073);
 part(hilt,bevel,mats.red,.005,-.456,.046,.039,.015,.008);
 // The emitter's distinctive offset crown and paired energised side panels.
 part(hilt,bevel,mats.dark,0,.143,0,.221,.044,.103);
 part(hilt,bevel,mats.titanium,0,.158,0,.201,.026,.097);
 part(hilt,bevel,mats.graphite,0,.184,0,.143,.065,.069);
 part(hilt,bevel,mats.silver,0,.211,0,.120,.025,.060);
 for(const side of [-1,1]){
  const outer=part(hilt,bevel,mats.graphite,side*.084,.169,0,.072,.062,.093);outer.rotation.z=side*-.22;
  part(hilt,bevel,mats.red,side*.084,.174,.049,.043,.012,.008).rotation.z=side*-.22;
  part(hilt,bevel,mats.red,side*.055,.206,-.039,.014,.042,.008);
 }
 // Two distinct textile-gloved human hands in the original reference pose.
 // Mirrored local anatomy places each palm on the opposite side of the same
 // visual hilt; left supports the lower grip and both thumbs curl at its top.
 leftHand.position.y=-.245;leftHand.scale.x=-1;
 gloveHand(arm,bevel);gloveHand(leftHand,bevel);
 const rightJoint=new THREE.Vector3(.112,-.145,.112),supportJoint=new THREE.Vector3(-.110,-.390,.112);
 // Tapered flexible spacesuit sleeves, narrow wrist cuffs and fine cloth
 // sections instead of shiny angular mechanical forearm panels.
 const sleeveGeo=foldedSuitSleeve(),cuffGeo=new THREE.CylinderGeometry(1,1,1,16,1);
 for(const [rig,side] of [[supportRig,-1],[rightRig,1]]){
  part(rig,sleeveGeo,SUIT.fabric,0,.50,0,1,1,1);
  part(rig,cuffGeo,SUIT.fabricDark,0,.057,0,.072,.10,.071);
  part(rig,cuffGeo,SUIT.cuffTrim,0,.127,0,.076,.023,.075);
  // Quiet padded panel and restrained two stitched sections across the sleeve.
  const panel=part(rig,bevel,SUIT.fabricDark,0,.53,.076,.116,.48,.034);panel.rotation.z=side*.035;
  for(const yy of [.27,.71])part(rig,cuffGeo,SUIT.fabricDark,0,yy,0,.073+yy*.036,.025,.073+yy*.036);
 }
 bake(arm);bake(leftHand);bake(supportRig);bake(rightRig);sleeveGeo.dispose();cuffGeo.dispose();
 bake(hilt);[box,oct,orb,bevel].forEach(g=>g.dispose());
 const solid=new THREE.Mesh(surface(stations,coreSection),mats.bladeSteel);solid.name='Sculpted metallic silhouette';blade.add(solid);
 // Dark longitudinal spine and a polished silver facet create a readable
 // silhouette even in the cold, shadowy arena. Thin hot-red trace, pale core.
 blade.add(new THREE.Mesh(filament(stations,-.34,.011,.013,p=>p.d*.16),mats.graphite));
 blade.add(new THREE.Mesh(filament(stations,-.34,.011,.013,p=>-p.d*.16),mats.graphite));
 for(const side of [-1,1]){
  blade.add(new THREE.Mesh(filament(stations,.015,.0038,.002,p=>side*p.d*.493),mats.silver));
  blade.add(new THREE.Mesh(filament(stations,.33,.0037,.003,p=>side*p.d*.26),mats.heat));
 }
 blade.add(new THREE.Mesh(filament(stations,.48,.0031,.006,0),mats.filament));
 blade.add(new THREE.Mesh(filament(stations,.54,.009,.012,0),mats.aura));
 // A small stylised etched pattern near the emitter, not real blade markings.
 const sigil=new THREE.Group();blade.add(sigil);const cub=new THREE.BoxGeometry(1,1,1);
 for(let i=0;i<4;i++){const p=part(sigil,cub,i===3?mats.red:mats.dark,-.012,.29+i*.034,.020,.023,.005,.002);p.rotation.z=i===3?-.46:.36;}
 bake(sigil);cub.dispose();
 // The larger visual field starts at the same emitter crown. Its size does
 // not enter the game ray or the game's separate interaction range.
 blade.scale.set(1.16,1.26,1.12);blade.position.y=-.19*(1.26-1);
 return {view,blade,hilt,mats,leftHand,supportRig,supportJoint,rightRig,rightJoint,supportTarget:new THREE.Vector3(),supportDirection:new THREE.Vector3(),supportUp:new THREE.Vector3(0,1,0),supportInverse:new THREE.Matrix4()};
}

// One progressive, tapering holographic ribbon per swipe. Both surfaces are
// reused; the streak never persists as world geometry or affects collision.
const SEGMENTS=22;
function makeRibbon(width,color,opacity,kind='down'){
 const pos=[],wide=kind==='wide';const p=(t,s)=>{const a=Math.PI*t,w=width*Math.pow(Math.sin(a),.62);if(wide)return [lerp(1.12,-1.06,t),-.18+.24*Math.sin(a)-w*s,-1.34-.18*Math.sin(a)];const u=kind==='down'?t:1-t;return [lerp(.44,.24,u)+.10*Math.sin(Math.PI*u)+w*s,lerp(.61,-.58,u),-1.30-.17*Math.sin(a)];};
 for(let i=0;i<SEGMENTS;i++){const a=i/SEGMENTS,b=(i+1)/SEGMENTS;pos.push(...p(a,-1),...p(a,1),...p(b,-1),...p(b,-1),...p(a,1),...p(b,1));}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeBoundingSphere();
 const m=new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});const mesh=new THREE.Mesh(g,m);mesh.visible=false;mesh.frustumCulled=false;return {mesh,geometry:g,material:m,opacity,wide,kind};
}

// Soft procedural crimson wisps, no textures, scene lights, particles outside
// the viewmodel, or frame allocations. The small pool is quality-aware.
function smokeEmitter(blade){
 const positions=new Float32Array(SMOKE_MAX*3),alpha=new Float32Array(SMOKE_MAX),size=new Float32Array(SMOKE_MAX),seeds=new Float32Array(SMOKE_MAX),g=new THREE.BufferGeometry();
 for(let i=0;i<SMOKE_MAX;i++){seeds[i]=((i*37+13)%101)/101;size[i]=.9+((i*19+5)%43)/43*.8;}
 g.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aOpacity',new THREE.BufferAttribute(alpha,1).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aSize',new THREE.BufferAttribute(size,1));g.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:THREE.NormalBlending,uniforms:{uTime:{value:0},uStrength:{value:1}},vertexShader:`
 attribute float aOpacity;attribute float aSize;attribute float aSeed;varying float vOpacity;varying float vSeed;
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*38.0/max(.70,-mv.z),10.0,52.0);vOpacity=aOpacity;vSeed=aSeed;}
 `,fragmentShader:`
 uniform float uTime;uniform float uStrength;varying float vOpacity;varying float vSeed;
 void main(){vec2 q=gl_PointCoord*2.0-1.0;float r=length(q*vec2(.80,1.13));float wobble=.07*sin(q.x*9.0+q.y*8.0+vSeed*17.0+uTime*1.8);float density=exp(-3.3*(r+wobble)*(r+wobble))*(1.0-smoothstep(.57,1.0,r));float curl=.68+.32*sin(q.y*5.0+q.x*3.0+vSeed*14.0-uTime*1.1);vec3 tint=mix(vec3(.42,.008,.025),vec3(1.0,.045,.095),density*.80);gl_FragColor=vec4(tint,clamp(density*curl*vOpacity*uStrength,0.0,.34));}
 `});
 const mesh=new THREE.Points(g,m);mesh.name='Crimson filament mist';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2;blade.add(mesh);
 return {mesh,g,m,positions,alpha,seeds};
}

export class Blade{
 constructor(camera,scene,arena,{onHit=()=>{},onSwing=()=>{},onContact=()=>{},reducedMotion=()=>false}={}){
  this.camera=camera;this.scene=scene;this.arena=arena;this.onHit=onHit;this.onSwing=onSwing;this.reducedMotion=typeof reducedMotion==='function'?reducedMotion:()=>!!reducedMotion;
  this.root=new THREE.Group();this.root.name='REVENANT energy blade';camera.add(this.root);
  this.model=createModel();this.root.add(this.model.view);this.smoke=smokeEmitter(this.model.blade);
  this.ribbons=[makeRibbon(.069,0xf20b3a,.44,"down"),makeRibbon(.020,0xff9aa7,.89,"down"),makeRibbon(.069,0xf20b3a,.44,"up"),makeRibbon(.020,0xff9aa7,.89,"up"),makeRibbon(.094,0xff073c,.47,"wide"),makeRibbon(.026,0xffbbc1,.94,"wide")];this.ribbons.forEach(r=>this.root.add(r.mesh));
  this.surfaceFX=new BladeContactFX(scene,arena,{onContact,reducedMotion:this.reducedMotion});
  this.origin=new THREE.Vector3();this.dir=new THREE.Vector3();this.forward=new THREE.Vector3();this.center=new THREE.Vector3();this.delta=new THREE.Vector3();this.contact=new THREE.Vector3();this.sphere=new THREE.Sphere();this.ray=new THREE.Ray();this.quality='auto';this.particleCount=SMOKE_MAX;this.disposed=false;this.reset();
 }
 get active(){return this.selected&&!this.disposed;}
 get attacking(){return this.swingTime>=0&&!this.disposed;}
 get inspecting(){return this.inspectTime>=0&&!this.disposed;}
 get inspectProgress(){return this.inspecting?clamp(this.inspectTime/BLADE_INSPECT_TIME):0;}
 get cooldown(){return this.cool;}
 get combo(){return this.nextCombo;}
 get swingCombo(){return this.lastCombo;}
 get wide(){return this.attacking&&this.lastCombo===3;}
 get ready(){return this.active&&this.draw>=.999&&!this.attacking&&!this.inspecting&&this.cool<=1e-6;}
 setQuality(tier){this.surfaceFX.setQuality(tier);this.quality=tier;this.particleCount=tier==='low'?8:tier==='medium'?16:SMOKE_MAX;this.smoke.g.setDrawRange(0,this.particleCount);setPropFinish(this.model.mats,tier);}
 clearInput(){/* No held/queued attacks. A cosmetic inspection is cancelled on pause/focus changes. */this.cancelInspection();}
 /** First-person cosmetic showcase only. It never advances the combo, sends
  * a swing callback, moves the player, or asks for collision/damage tests. */
 tryInspect(player=null){if(!this.ready||!this.root.visible||this.shieldPresentation>1e-6||player?.shieldRemaining>0||player?.grabbed||player?.health<=0)return false;this.inspectTime=0;this.pose(player);return true;}
 cancelInspection(){if(!this.inspecting)return false;this.inspectTime=-1;if(this.root.visible)this.pose(null);return true;}
 stopSwing(){this.swingTime=-1;this.hitProcessed=true;for(const r of this.ribbons){r.mesh.visible=false;r.material.opacity=0;r.geometry.setDrawRange(0,0);}}
 reset(){if(this.disposed)return;this.surfaceFX.reset();this.shieldPresentation=0;this.selected=false;this.draw=0;this.cool=0;this.time=0;this.nextCombo=1;this.lastCombo=0;this.inspectTime=-1;this.stopSwing();this.smoke.mesh.visible=false;this.smoke.m.uniforms.uTime.value=0;this.root.visible=false;this.pose(null);}
 visible(value,immediate=false){if(this.disposed)return;
  this.selected=!!value;if(this.selected){this.root.visible=true;if(immediate)this.draw=1;}
  else{this.cancelInspection();this.stopSwing();this.smoke.mesh.visible=false;if(immediate){this.draw=0;this.root.visible=false;}}
  this.pose(null);
 }
 trySlash(robots,player){if(!this.ready||player?.grabbed||player?.health<=0)return false;
  if(!robots||typeof robots.raycast!=='function'||typeof robots.hit!=='function')return false;
  this.swingTime=0;this.lastCombo=this.nextCombo;this.nextCombo=this.nextCombo%3+1;this.hitProcessed=false;this.cool=BLADE_COOLDOWN;this.onSwing(this.lastCombo);return true;
 }
 resolveHit(robots,player){
  if(this.hitProcessed)return;this.hitProcessed=true;
  if(!this.active||player?.grabbed||player?.health<=0||!robots||typeof robots.raycast!=='function'||typeof robots.hit!=='function'||typeof this.arena?.blockDistance!=='function')return;
  this.camera.getWorldPosition(this.origin);this.camera.getWorldDirection(this.dir).normalize();
  if(this.lastCombo===3){this.surfaceFX.tryContact(this.camera,this.lastCombo,BLADE_RANGE);this.resolveWide(robots);return;}
  const wall=this.arena.blockDistance(this.origin,this.dir,BLADE_RANGE);if(!Number.isFinite(wall)||wall<=0)return;
  const max=Math.min(BLADE_RANGE,wall),hit=robots.raycast(this.origin,this.dir,max);
  if(!hit?.target?.alive||!robotTypes.has(hit.target.type)||!Number.isFinite(hit.distance)||hit.distance<0||hit.distance>=max){this.surfaceFX.tryContact(this.camera,this.lastCombo,BLADE_RANGE);return;}
  this.applyHit(robots,hit.target);
 }
 applyHit(robots,target){const amount=target.type==='boss'?BLADE_BOSS_DAMAGE:BLADE_DAMAGE;robots.hit(target,amount);this.onHit(target,amount);}
 resolveWide(robots){
  // Game-only sector test against the exact abstract robot spheres used by
  // Robots.raycast. Per-robot line-of-sight; no world movement/cover changes.
  if(!Array.isArray(robots.units))return;
  this.forward.copy(this.dir);this.forward.y=0;if(this.forward.lengthSq()<1e-6)return;this.forward.normalize();
  const seen=new Set(),ids=new Set();
  for(const u of robots.units){
   if(!this.active||!this.attacking)break; // callbacks may end/reset the run
   if(!u?.alive||!robotTypes.has(u.type)||seen.has(u)||u.id!=null&&ids.has(u.id)||!Number.isFinite(u.x)||!Number.isFinite(u.z)||!Number.isFinite(u.size)||u.size<=0)continue;
   seen.add(u);if(u.id!=null)ids.add(u.id);
   this.center.set(u.x,.79*u.size+(Number.isFinite(u.slamY)?u.slamY:0),u.z);this.delta.copy(this.center).sub(this.origin);
   const planar=Math.hypot(this.delta.x,this.delta.z);if(planar<1e-6||this.forward.x*this.delta.x+this.forward.z*this.delta.z<planar*WIDE_COS)continue;
   const len=this.delta.length(),radius=.85*u.size;if(len-radius>=BLADE_RANGE||len<1e-6)continue;
   this.delta.multiplyScalar(1/len);this.ray.origin.copy(this.origin);this.ray.direction.copy(this.delta);this.sphere.center.copy(this.center);this.sphere.radius=radius;
   let distance=0;if(!this.sphere.containsPoint(this.origin)){if(!this.ray.intersectSphere(this.sphere,this.contact))continue;distance=this.origin.distanceTo(this.contact);}
   const wall=this.arena.blockDistance(this.origin,this.delta,BLADE_RANGE);if(!Number.isFinite(wall)||wall<=0||distance>=Math.min(BLADE_RANGE,wall))continue;
   this.applyHit(robots,u);
  }
 }
 pose(player){
  const g=this.model.view,k=ease(this.draw),narrow=this.camera.aspect<1.15?.82:1,move=Math.min(1,Math.hypot(player?.velocity?.x||0,player?.velocity?.z||0)/5),sprint=!!player?.sprinting,small=this.reducedMotion();
  const bob=small?0:Math.sin(this.time*(sprint?12:7.6))*move*.018,breath=small?0:Math.sin(this.time*1.65)*.004;
  // Natural two-handed reference presentation. The glove rig remains nearly
  // camera-frontal, independent of the decorative blade's axial orientation.
  const lowWidth=Math.min(1,Math.max(.50,this.camera.aspect/(16/9)));
  let x=.41*lowWidth+.025*(1-lowWidth),y=-.12+(sprint?-.035:0)+bob+breath,z=-1.12,rx=-.38,ry=-.04,rz=0;
  if(this.attacking){const p=clamp(this.swingTime/BLADE_SWING_TIME),wide=this.lastCombo===3,up=this.lastCombo===2;
   // Two readable vertical cinematic swipes alternate down/up. Only the
   // third is a broad horizontal arc. Arm and field share the same transform.
   const wind=wide?{x:.54*narrow,y:-.30,z:-.83,rx:-.82,ry:.20,rz:-.96}:up?{x:.35*narrow,y:-.53,z:-.84,rx:-1.35,ry:.12,rz:-.12}:{x:.34*narrow,y:-.15,z:-.87,rx:-.17,ry:.04,rz:-.06};
   const follow=wide?{x:-.39*narrow,y:-.34,z:-.87,rx:-1.12,ry:-.30,rz:1.34}:up?{x:.31*narrow,y:-.16,z:-.92,rx:-.26,ry:-.12,rz:-.18}:{x:.32*narrow,y:-.58,z:-.82,rx:-1.42,ry:-.13,rz:.10};
   if(p<.24){const a=ease(p/.24);x=lerp(x,wind.x,a);y=lerp(y,wind.y,a);z=lerp(z,wind.z,a);rx=lerp(rx,wind.rx,a);ry=lerp(ry,wind.ry,a);rz=lerp(rz,wind.rz,a);}
   else if(p<.65){const a=ease((p-.24)/.41);x=lerp(wind.x,follow.x,a);y=lerp(wind.y,follow.y,a);z=lerp(wind.z,follow.z,a);rx=lerp(wind.rx,follow.rx,a);ry=lerp(wind.ry,follow.ry,a);rz=lerp(wind.rz,follow.rz,a);}
   else{const a=ease((p-.65)/.35);x=lerp(follow.x,x,a);y=lerp(follow.y,y,a);z=lerp(follow.z,z,a);rx=lerp(follow.rx,rx,a);ry=lerp(follow.ry,ry,a);rz=lerp(follow.rz,rz,a);}
  }
  // G: 2-second non-combat review. Bring the single existing viewmodel
  // near centre, tilt the field diagonally to fit its full profile in view,
  // and turn the decorative face back toward the camera. Both hands remain
  // attached to the same emitter throughout; this is never an attack pose.
  const ip=this.inspectProgress,inspection=this.inspecting?ease(ip/.25)*(1-ease((ip-.74)/.26)):0;
  if(inspection>0){const turn=ease((ip-.26)/.46),tilt=small?-.45:lerp(-.61,-.48,turn);
   x=lerp(x,(-.13+.035*turn)*lowWidth,inspection);y=lerp(y,-.32+(small?0:.028*Math.sin(Math.PI*turn)),inspection);z=lerp(z,-1.34,inspection);
   rx=lerp(rx,-.31,inspection);ry=lerp(ry,small?-.04:lerp(-.10,.11,turn),inspection);rz=lerp(rz,tilt,inspection);
  }
  // The hand draws the complete prop from below/right in a curved motion.
  // The stowed endpoint is out of frame; reduced motion uses a plain lift.
  const arc=small?0:Math.sin(Math.PI*k),shield=ease(this.shieldPresentation||0);g.position.set(lerp(.55*narrow,x,k)+.085*arc+.20*shield,lerp(-1.43,y,k)+.08*arc-.76*shield,lerp(-.87,z,k)-.045*arc);g.rotation.set(lerp(-.18,rx,k)-.18*arc-.52*shield,lerp(.19,ry,k)+.13*arc,lerp(small?-.28:-1.36,rz,k)-.17*arc-.63*shield,'XYZ');
  // Cosmetic forearm posing. Both distinct hands stay attached to the
  // same visual emitter; their armored sleeves enter from opposing lower
  // edges of the camera as the original lift/sweep transitions progress.
  const m=this.model,target=m.supportTarget,dir=m.supportDirection;
  const sweepProgress=this.attacking?clamp(this.swingTime/BLADE_SWING_TIME):0,sweepLift=this.attacking?ease(sweepProgress/.24)*(1-ease((sweepProgress-.65)/.35)):0;
  // Twist the fictional visual emitter and its attached field, not the wrists.
  // The curved textile fingers remain around its nearly circular grip. Return
  // the field smoothly to broad-face presentation during the same swipes.
  const artYaw=lerp(-1.84*k*(1-sweepLift),small?-.36:lerp(-.29,.34,ease((ip-.27)/.43)),inspection);m.blade.rotation.y=artYaw;m.hilt.rotation.y=artYaw;
  g.updateMatrix();m.supportInverse.copy(g.matrix).invert();
  const sleeve=(rig,joint,side)=>{
   const idleAnchor=side<0?-.38:.86,entry=lerp(idleAnchor,side*.68,Math.max(sweepLift,inspection*.85));
   target.set(entry*lowWidth,-.79-(1-k)*1.10-.76*shield,-.57).applyMatrix4(m.supportInverse);
   dir.subVectors(target,joint);const armLength=Math.max(.001,dir.length());rig.position.copy(joint);rig.quaternion.setFromUnitVectors(m.supportUp,dir.multiplyScalar(1/armLength));rig.scale.set(.75,armLength,.75);
  };
  sleeve(m.supportRig,m.supportJoint,-1);sleeve(m.rightRig,m.rightJoint,1);
  // Red crystalline material stays luminous; the weak idle pulse is optional.
  this.model.mats.aura.opacity=.048+(small?0:.014*Math.sin(this.time*2.6));
  const p=this.attacking?this.swingTime/BLADE_SWING_TIME:0,show=!small&&this.active&&this.attacking&&p>=.24&&p<.84,amount=clamp((p-.24)/.40),fade=1-ease((p-.62)/.22);
  const kind=this.lastCombo===3?'wide':this.lastCombo===2?'up':'down';for(const r of this.ribbons){const visible=show&&r.kind===kind;r.mesh.visible=visible;r.material.opacity=visible?r.opacity*fade:0;r.geometry.setDrawRange(0,visible?Math.min(SEGMENTS,Math.ceil(amount*SEGMENTS))*6:0);}
 }
 updateSmoke(){const s=this.smoke,shown=this.active&&this.draw>.52&&this.root.visible&&!this.reducedMotion();s.mesh.visible=shown;if(!shown)return;
  const strength=ease((this.draw-.52)/.48),p=this.attacking?clamp(this.swingTime/BLADE_SWING_TIME):0;
  // Keep the attached crimson mist modest in the upright pose, then raise its opacity smoothly
  // while the same blade lifts through the existing cosmetic swipe; never emit
  // from a separate location or retain detached wisps after holstering.
  const lifted=this.attacking?ease(p/.24)*(1-ease((p-.65)/.35)):0;
  s.m.uniforms.uTime.value=this.time;s.m.uniforms.uStrength.value=strength*lerp(.50,1,lifted);
  for(let i=0;i<this.particleCount;i++){
   const seed=s.seeds[i],t=(this.time*(.22+seed*.12)+seed)%1,y=.26+t*1.11,station=clamp((y-.19)/1.30),bend=.16*station*station,angle=i*2.399+this.time*(.40+seed*.31),radius=.042+.123*t;
   s.positions[i*3]=bend+.028+Math.sin(angle)*radius;s.positions[i*3+1]=y;s.positions[i*3+2]=Math.cos(angle)*radius*.80;
   s.alpha[i]=Math.sin(Math.PI*t)*(.21+seed*.12);
  }
  s.g.attributes.position.needsUpdate=true;s.g.attributes.aOpacity.needsUpdate=true;
 }
 update(dt,robots,player){if(this.disposed||!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);this.time+=dt;this.cool=Math.max(0,this.cool-dt);this.surfaceFX.update(dt);
  this.draw=clamp(this.draw+(this.active?dt/DRAW_TIME:-dt/HOLSTER_TIME));if(!this.active&&this.draw<=1e-6)this.root.visible=false;
  if(this.inspecting){if(!this.active||this.shieldPresentation>1e-6||player?.shieldRemaining>0||player?.grabbed||player?.health<=0)this.cancelInspection();else{this.inspectTime+=dt;if(this.inspectTime>=BLADE_INSPECT_TIME-1e-6)this.cancelInspection();}}
  if(this.attacking){this.swingTime=Math.min(BLADE_SWING_TIME,this.swingTime+dt);if(this.swingTime>=IMPACT_TIME)this.resolveHit(robots,player);if(this.swingTime>=BLADE_SWING_TIME-1e-6)this.stopSwing();}
  if(this.root.visible){this.pose(player);this.updateSmoke();}else this.smoke.mesh.visible=false;
 }
 dispose(){if(this.disposed)return;this.reset();this.disposed=true;this.surfaceFX.dispose();this.camera.remove(this.root);const g=new Set(),m=new Set();this.root.traverse(o=>{if(o.geometry)g.add(o.geometry);if(o.material)m.add(o.material);});g.forEach(v=>v.dispose());m.forEach(v=>{if(!SUIT_MATERIALS.has(v))v.dispose();});this.root.clear();}
}
