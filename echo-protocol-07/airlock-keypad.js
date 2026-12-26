import * as THREE from 'three';
import {getSuitMaterials} from './suit-finish.js';

// A scripted, purely fictional story animation; not a real access system.
const STORY_CODE='6767';
const KEYS=['1','2','3','4','5','6','7','8','9','C','0','↵'];
const W=512,H=640,PANEL_W=.535,PANEL_H=.683;
const APPROACH=.62,ENTRY=.72,SLOT=.34,ACCEPT=2.14,RETURN=2.35,RETURN_END=3.04;
export const KEYPAD_OPEN_AT=2.22;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const suit=getSuitMaterials();
// Slightly brighter seams remain matte textile in the close-up; the same
// woven and leather grain maps as the other astronaut equipment are used.
suit.leather.color.setHex(0x3a434c);suit.leatherDark.color.setHex(0x2d353d);
suit.padded.color.setHex(0x46525c);suit.seam.color.setHex(0x57616a);

function keyCenter(key){const i=KEYS.indexOf(key);return [28+(i%3)*154+69,213+Math.floor(i/3)*91+37];}
function loft(parent,material,knots,sides=12,steps=14){
 const points=knots.map(k=>new THREE.Vector3(k[0],k[1],k[2])),path=new THREE.CatmullRomCurve3(points,false,'centripetal');
 const pos=[],uv=[],ix=[],u=new THREE.Vector3(),v=new THREE.Vector3();
 for(let j=0;j<=steps;j++){
  const t=j/steps,p=path.getPoint(t),axis=path.getTangent(t).normalize();u.set(1,0,0).addScaledVector(axis,-axis.x);if(u.lengthSq()<1e-5)u.set(0,1,0).addScaledVector(axis,-axis.y);u.normalize();v.crossVectors(axis,u);
  const k=t*(knots.length-1),a=Math.min(knots.length-2,Math.floor(k)),f=k-a,rx=THREE.MathUtils.lerp(knots[a][3],knots[a+1][3],f),ry=THREE.MathUtils.lerp(knots[a][4],knots[a+1][4],f);
  for(let i=0;i<=sides;i++){const phi=2*Math.PI*i/sides,x=rx*Math.cos(phi),y=ry*Math.sin(phi);pos.push(p.x+u.x*x+v.x*y,p.y+u.y*x+v.y*y,p.z+u.z*x+v.z*y);uv.push(i/sides,t);}
 }
 for(let j=0;j<steps;j++)for(let i=0;i<sides;i++){const a=j*(sides+1)+i,b=a+1,c=a+sides+1,d=c+1;ix.push(a,b,c,b,d,c);}
 const start=pos.length/3,end=start+1,a=points[0],b=points.at(-1);pos.push(a.x,a.y,a.z,b.x,b.y,b.z);uv.push(.5,0,.5,1);
 for(let i=0;i<sides;i++){ix.push(start,i+1,i);const k=steps*(sides+1)+i;ix.push(end,k,k+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
 // Average the duplicate UV seam normals, retaining the smooth cloth shape.
 const normals=g.attributes.normal,seam=new THREE.Vector3();for(let j=0;j<=steps;j++){const v1=j*(sides+1),v2=v1+sides;seam.set(normals.getX(v1)+normals.getX(v2),normals.getY(v1)+normals.getY(v2),normals.getZ(v1)+normals.getZ(v2)).normalize();normals.setXYZ(v1,seam.x,seam.y,seam.z);normals.setXYZ(v2,seam.x,seam.y,seam.z);}
 g.computeBoundingSphere();const mesh=new THREE.Mesh(g,material);parent.add(mesh);return mesh;
}
// The pressed shape is a small smooth flex of the middle index joint,
// preserving the fingertip and the knuckle connection. Both positions and
// normals morph together; no dislocated segments or forward claw.
function pressableLoft(parent,material,knots,sides,steps){
 const mesh=loft(parent,material,knots,sides,steps),tmp=new THREE.Group();
 const bent=knots.map(k=>[k[0],k[1]-.004* Math.sin(Math.PI*clamp((k[2]-.018)/.101)),k[2],k[3],k[4]]);
 const alt=loft(tmp,material,bent,sides,steps);
 mesh.geometry.morphAttributes.position=[alt.geometry.attributes.position.clone()];
 mesh.geometry.morphAttributes.normal=[alt.geometry.attributes.normal.clone()];
 mesh.updateMorphTargets();alt.geometry.dispose();return mesh;
}
export function pointingGlove(parent){
 const root=new THREE.Group();root.name='Right astronaut glove entering scripted keypad';parent.add(root);
 // The actual fingertip plane is local z≈0. A tightly sampled round cap
 // transitions into twelve full oval sections through the three phalanges.
 // The rounded tip has the shape of the end of a padded fabric finger, not
 // a cone, and all other digits fold below the palm.
 const indexKnots=[
  [0,0,.001,.001,.001],[0,0,.003,.0075,.0070],[0,0,.006,.0105,.0100],
  [0,0,.010,.0130,.0122],[0,0,.015,.0145,.0133],[0,0,.028,.0144,.0134],
  [.001,-.001,.043,.0137,.0129],[.002,-.001,.050,.0156,.0145],
  [.003,-.003,.063,.0155,.0143],[.005,-.005,.077,.0148,.0137],
  [.008,-.009,.085,.0165,.0149],[.010,-.012,.102,.0175,.0153],
  [.015,-.018,.117,.0183,.0162],[.019,-.025,.132,.0195,.0168]
 ];
 const finger=pressableLoft(root,suit.leather,indexKnots,18,42);finger.name='Rounded articulated index finger';
 const fingertipPad=pressableLoft(root,suit.leatherDark,[[0,-.009,.003,.004,.0015],[0,-.012,.012,.010,.002],[0,-.013,.023,.011,.002],[0,-.010,.035,.008,.0015]],13,18);
 const indexTop=pressableLoft(root,suit.padded,[[0,.013,.017,.008,.002],[0,.014,.029,.010,.003],[.001,.013,.041,.009,.002]],12,15);
 const middleTop=pressableLoft(root,suit.padded,[[.002,.013,.054,.010,.002],[.004,.012,.064,.010,.003],[.006,.010,.074,.009,.002]],12,13);
 const proximalTop=pressableLoft(root,suit.padded,[[.009,.005,.091,.010,.002],[.013,.002,.104,.012,.003],[.015,-.003,.115,.010,.002]],12,13);
 const flexMeshes=[finger,fingertipPad,indexTop,middleTop,proximalTop];
 // Both soft phalange creases curve across the top of the continuous finger.
 for(const [x,y,z,half] of [[.001,.012,.047,.012],[.006,.010,.079,.013]]){
  flexMeshes.push(pressableLoft(root,suit.seam,[[x-half,y-.003,z,.0011,.0011],[x-half*.48,y+.001,z,.0011,.0011],[x,y+.002,z,.0011,.0011],[x+half*.48,y+.001,z,.0011,.0011],[x+half,y-.003,z,.0011,.0011]],8,16));
 }
 root.userData.flexMeshes=flexMeshes;
 // Broad palm and dorsal flex pad, both slim in profile. The index knuckle
 // and palm surface overlap smoothly; fingers grow from inside the palm.
 loft(root,suit.leather,[[.035,-.028,.116,.032,.023],[.044,-.035,.140,.045,.026],[.058,-.047,.177,.047,.026],[.078,-.065,.219,.038,.024],[.090,-.079,.243,.033,.025]],18,23);
 loft(root,suit.padded,[[.032,-.005,.126,.017,.003],[.044,-.008,.150,.034,.007],[.061,-.021,.18,.030,.007],[.076,-.042,.212,.013,.003]],16,19);
 for(const side of [-1,1])loft(root,suit.seam,[[.037+side*.020,-.006,.132,.0018,.0018],[.051+side*.030,-.014,.159,.0018,.0018],[.066+side*.022,-.033,.190,.0018,.0018]],8,13);
 // Individually tapered, softly curled middle, ring and little fingers.
 // Their tips rest against the underside of the palm rather than sticking out.
 for(let i=0;i<3;i++){
  const x=.034+i*.025,r=[.0145,.0130,.0110][i],z=.116+i*.017,y=-.027-i*.003;
  loft(root,suit.leatherDark,[[x,y,z+.024,r*.87,r],[x+.003,y-.006,z+.003,r,r],[x+.005,y-.021,z-.019,r*.96,r*.90],[x+.006,y-.046,z-.014,r*.90,r*.84],[x+.001,y-.058,z+.007,r*.78,r*.75],[x-.006,y-.052,z+.032,r*.66,r*.64],[x-.009,y-.049,z+.039,.006,.006],[x-.010,y-.046,z+.042,.001,.001]],15,23);
  loft(root,suit.padded,[[x+.001,y+.007,z+.020,r*.64,.003],[x+.004,y+.001,z-.003,r*.62,.004],[x+.006,y-.010,z-.015,r*.49,.002]],10,13);
 }
 // Natural opposing thumb rooted in the lower palm, folding diagonally
 // across the curled fingers. The rounded tip is tucked, not a side claw.
 loft(root,suit.leather,[[.035,-.061,.188,.021,.020],[.021,-.062,.172,.020,.018],[.012,-.071,.153,.017,.015],[.018,-.087,.135,.015,.013],[.037,-.090,.128,.012,.011],[.045,-.088,.132,.008,.008],[.049,-.087,.137,.001,.001]],16,22);
 loft(root,suit.padded,[[.027,-.045,.176,.010,.004],[.017,-.057,.154,.012,.004],[.022,-.074,.136,.009,.003]],11,12);
 // Wrist remains in line with the palm. Woven folds, thin stitching and a
 // soft gasket make it a pressure-suit glove, rather than a mechanical rig.
 loft(root,suit.rubber,[[.086,-.073,.228,.035,.026],[.098,-.087,.251,.040,.030],[.111,-.101,.273,.038,.029]],16,13);
 loft(root,suit.fabric,[[.109,-.100,.270,.041,.032],[.139,-.132,.324,.053,.041],[.184,-.177,.414,.062,.051],[.249,-.241,.560,.071,.061],[.355,-.361,.795,.079,.070]],20,30);
 loft(root,suit.fabricDark,[[.132,-.117,.307,.041,.005],[.171,-.150,.387,.051,.009],[.233,-.212,.513,.043,.007]],14,17);
 for(const [x,y,z] of [[.124,-.112,.299],[.142,-.132,.338],[.164,-.145,.374]])loft(root,suit.fabricDark,[[x-.004,y+.006,z-.007,.046,.033],[x,y,z,.049,.036],[x+.004,y-.006,z+.007,.047,.034]],16,6);
 loft(root,suit.seam,[[.130,-.079,.311,.0022,.0022],[.173,-.108,.384,.0022,.0022],[.224,-.154,.478,.0022,.0022],[.295,-.223,.614,.0022,.0022]],8,19);
 loft(root,suit.seam,[[.108,-.079,.286,.0018,.0018],[.133,-.106,.330,.0018,.0018],[.160,-.127,.370,.0018,.0018]],8,12);
 root.visible=false;return root;
}
export class KeypadSequence{
 constructor(parent,control,{code=STORY_CODE}={}){
  this.control=control;this.code=typeof code==='string'&&/^\d{4}$/.test(code)?code:STORY_CODE;this.center=new THREE.Vector3(control.x,1.64,control.z+.123);
  // A non-DOM adapter is available for deterministic state/collision tests.
  // Browser scenes retain the identical original canvas keypad and glove.
  if(typeof document!=='undefined'){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;this.ctx=canvas.getContext('2d');this.texture=new THREE.CanvasTexture(canvas);}
  else{this.ctx=null;this.texture=new THREE.DataTexture(new Uint8Array([0,44,33,255]),1,1,THREE.RGBAFormat);}
  this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.needsUpdate=true;
  this.face=new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W,PANEL_H),new THREE.MeshBasicMaterial({map:this.texture}));this.face.position.copy(this.center);parent.add(this.face);
  this.hand=pointingGlove(parent);
  const tint=new THREE.PointLight(0xa1dbc5,.83,1.6,2);tint.position.copy(this.center).add(new THREE.Vector3(0,0,.28));parent.add(tint);
  this.handFill=new THREE.PointLight(0xd6e8fa,1.35,1.65,2);this.handFill.position.copy(this.center).add(new THREE.Vector3(-.40,.32,.5));this.handFill.visible=false;parent.add(this.handFill);
  this.savedEye=new THREE.Vector3();this.savedQ=new THREE.Quaternion();this.closeEye=new THREE.Vector3(this.center.x-.50,this.center.y+.14,this.center.z+1.04);
  this.closeQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(this.closeEye,this.center,new THREE.Vector3(0,1,0)));
  this.previous=new THREE.Vector3();this.target=new THREE.Vector3();this.input='';this.activeKey='';this.status='';this.reset();
 }
 draw(input='',status='waiting',active=''){
  if(this.input===input&&this.status===status&&this.activeKey===active)return;
  this.input=input;this.status=status;this.activeKey=active;
  const c=this.ctx;if(!c)return;
  c.fillStyle='#0c3327';c.fillRect(0,0,W,H);c.fillStyle='#1f7152';c.fillRect(8,8,W-16,H-16);
  c.fillStyle='#123f31';c.fillRect(17,17,W-34,H-34);
  c.fillStyle='#c1ffe4';c.font='bold 34px monospace';c.textAlign='left';c.textBaseline='middle';c.fillText('ECHO // 07',29,41);
  c.fillStyle='#081f1a';c.fillRect(28,78,456,111);
  c.fillStyle=status==='accepted'?'#86ffb7':'#9edfc2';c.font='bold 24px sans-serif';c.fillText(status==='accepted'?'КОД ПРИНЯТ':status==='entry'?'ВВОД КОДА':'КОД ДОСТУПА',43,100);
  c.font='bold 60px monospace';c.textAlign='center';c.fillStyle='#c5ffe1';c.fillText((input+'····').slice(0,4),256,151);
  KEYS.forEach((key,i)=>{
   const [x,y]=keyCenter(key);c.fillStyle=active===key?'#b8ffcd':'#3eae78';c.fillRect(x-69,y-36,138,72);
   c.fillStyle=active===key?'#12503a':'#1d6e50';c.fillRect(x-64,y-31,128,62);
   c.fillStyle=active===key?'#eafff0':'#b8ffdb';c.font='bold 43px sans-serif';c.fillText(key,x,y);
  });
  c.fillStyle=status==='accepted'?'#a1ffc2':'#9bdfbe';c.font='bold 26px sans-serif';c.fillText(status==='accepted'?'✓ ОТКРЫТ':status==='entry'?'СЧИТЫВАНИЕ':'E · ВВЕСТИ КОД',256,608);this.texture.needsUpdate=true;
 }
 keyPosition(key,out){const [x,y]=keyCenter(key);return out.set(this.center.x+(x/W-.5)*PANEL_W,this.center.y+(.5-y/H)*PANEL_H,this.center.z+.002);}
 begin(camera){this.savedEye.copy(camera.position);this.savedQ.copy(camera.quaternion);this.savedFov=camera.fov;this.draw('','entry');}
 accepted(){this.draw(this.code,'accepted','');}
 reset(){this.hand.visible=false;this.handFill.visible=false;this.draw('','waiting','');}
 tick(t,camera){
  const approach=ease(t/APPROACH),returning=ease((t-RETURN)/(RETURN_END-RETURN)),view=approach*(1-returning);
  camera.position.copy(this.savedEye).lerp(this.closeEye,view);camera.quaternion.copy(this.savedQ).slerp(this.closeQ,view);camera.fov=THREE.MathUtils.lerp(this.savedFov,55,view);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  if(t<ENTRY-.12){this.hand.visible=false;this.handFill.visible=false;return;}
  if(t>=ACCEPT){this.hand.visible=false;this.handFill.visible=false;this.accepted();return;}
  const index=Math.max(0,Math.min(this.code.length-1,Math.floor((t-ENTRY)/SLOT))),progress=clamp((t-ENTRY-index*SLOT)/SLOT);
  this.keyPosition(this.code[index],this.target);
  if(index)this.keyPosition(this.code[index-1],this.previous);else this.previous.copy(this.target).add(new THREE.Vector3(.13,-.11,0));
  const move=ease(progress/.36),press=ease((progress-.35)/.21)*(1-ease((progress-.75)/.25));
  this.hand.position.copy(this.previous).lerp(this.target,move);this.hand.position.z+=.155*(1-press);
  this.hand.visible=true;this.handFill.visible=true;
  for(const mesh of this.hand.userData.flexMeshes)mesh.morphTargetInfluences[0]=press;
  const count=Math.max(0,Math.min(this.code.length,Math.floor((t-ENTRY+SLOT*.44)/SLOT)));
  const pressed=progress>.51&&progress<.79?this.code[index]:'';
  this.draw(this.code.slice(0,count),'entry',pressed);
 }
 finish(camera){this.hand.visible=false;this.handFill.visible=false;this.accepted();camera.position.copy(this.savedEye);camera.quaternion.copy(this.savedQ);camera.fov=this.savedFov;camera.updateProjectionMatrix();}
}
