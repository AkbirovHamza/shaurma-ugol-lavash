import * as T from 'three';
import {geologyMaterial,detailedCanyon} from './mars-geology-high.js';
const TAU=Math.PI*2,C=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),S=x=>{x=C(x);return x*x*(3-2*x)};
function h(x,y,s=0){let a=(Math.imul(x,1597334677)^Math.imul(y,3812015801)^Math.imul(s,1234567))>>>0;a=Math.imul(a^(a>>>13),2246822519);return ((a^(a>>>16))>>>0)/4294967295}
function n(x,y,k=0,p=0){let ix=Math.floor(x),iy=Math.floor(y),u=S(x-ix),v=S(y-iy),w=i=>p?((i%p)+p)%p:i,a=h(w(ix),w(iy),k),b=h(w(ix+1),w(iy),k),c=h(w(ix),w(iy+1),k),d=h(w(ix+1),w(iy+1),k);return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v}
function fb(x,y,k=0){return .55*n(x,y,k)+.28*n(x*2.1,y*2.1,k+3)+.12*n(x*4.3,y*4.3,k+7)+.05*n(x*9,y*9,k+17)}
function maps(type,size){
 const color=new Uint8Array(size*size*4),height=new Uint8Array(color.length),rough=new Uint8Array(color.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,i=(y*size+x)*4,g=h(x,y,12)-.5,p=n(u*7,v*7,11,7),q=n(u*31,v*31,23,31),d=n(u*101,v*101,43,101),f=n(u*213,v*213,61,213);
  let rr,gg,bb,bump,ro;
  if(type==='soil'){
   // Sorted gravel beds, wind-combed dust, angular mineral chips and fine grit.
   const cx=u*92,cy=v*92,ix=Math.floor(cx),iy=Math.floor(cy);let stone=0,st=0;
   for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){const a=ix+k,b=iy+j,aa=(a+92)%92,bb=(b+92)%92,rx=h(aa,bb,67),ry=h(aa,bb,87),s=h(aa,bb,119),dx=cx-a-rx,dy=cy-b-ry,dist=Math.hypot(dx*1.14+dy*.35,dy*.88);const t=S((.14+s*.27-dist)*8)*(s>.40?1:0);if(t>stone){stone=t;st=s}}
   const ripple=Math.sin(TAU*(u*49+v*17)+p*16+q*2)*.5+.5,base=.79+.23*p+.11*q+.075*d+.065*f+g*.095;
   const dark=stone*(.13+.2*st),shade=base-dark+.035*ripple;
   rr=178*shade;gg=115*shade;bb=78*shade;
   bump=.34+.09*q+.10*d+.09*f+.07*g+.05*ripple+stone*.29;ro=.91-.15*stone+.07*g;
  }else if(type==='stone'){
   const vein=Math.sin(TAU*(v*8+u*2)+p*12+q*3)*.5+.5,base=.54+.33*p+.17*q+.12*d+.12*f+.13*vein+g*.08;
   rr=202*base;gg=170*base;bb=144*base;bump=.27+.17*p+.20*q+.13*d+.12*f+.08*g;ro=.86+.08*d;
  }else{
   const seam=Math.min(u% .25,.25-u%.25,v%.25,.25-v%.25),joint=1-S(seam/.005);
   const bolts=Math.max(0,1-Math.hypot((u%.25)-.017,(v%.25)-.017)/.009),scratches=h(Math.floor(x/11),y,99)>.965&&q>.31? .10:0;
   const brushed=.72+.12*p+.07*q+.045*g+scratches-joint*.39+bolts*.23;
   rr=203*brushed;gg=209*brushed;bb=211*brushed;bump=.47-joint*.31+.16*bolts+.035*g+.085*f;ro=.62+.20*q+.08*g+joint*.18;
  }
  color[i]=C(rr,0,255);color[i+1]=C(gg,0,255);color[i+2]=C(bb,0,255);color[i+3]=255;
  const b=Math.round(C(bump)*255),r=Math.round(C(ro)*255);height[i]=height[i+1]=height[i+2]=b;height[i+3]=255;rough[i]=rough[i+1]=rough[i+2]=r;rough[i+3]=255;
 }
 function make(data,srgb){const t=new T.DataTexture(data,size,size,T.RGBAFormat,T.UnsignedByteType);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t}
 return {map:make(color,true),bumpMap:make(height,false),roughnessMap:make(rough,false)}
}
function ridges(mat){
 // A layered, broad weathered plateau at the nearer rim, irregular dissected
 // hills beyond and a low dusty valley between them. The slope varies by
 // sector; it is not a repeating row of triangular peaks.
 const pts=[],indices=[],colors=[],uv=[],N=272,M=75;
 const light=new T.Color(0xdac0ab),dark=new T.Color(0x958477),c=new T.Color();
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const a=i/N*TAU,t=j/M,inner=45+3.1*Math.sin(a*2+1.3)+2.4*Math.cos(a*5),r=inner+69*t,x=Math.cos(a)*r,z=Math.sin(a)*r;
  const sector=fb(Math.cos(a)*2.8+3,Math.sin(a)*2.8+6,81),mass=fb(Math.cos(a)*5.25+3,Math.sin(a)*5.25+6,91),wide=fb(x*.057,z*.057,72),scar=fb(x*.16,z*.16,55),ribs=fb(x*.33,z*.33,121);
  const crest=8.5+17*Math.pow(C((sector-.12)*1.25),1.55),plateau=S((t-.015)/(.20+.09*mass))*(1-S((t-.43-.09*wide)/(.22+.03*scar)));
  const spurs=Math.pow(S((wide-.20)*1.65),1.4)*Math.exp(-(((t-.23-.08*mass)/(.19+.05*scar))**2));
  const cut=S((scar-.24)*2.1)*(.25+.75*plateau),erosion=(ribs-.52)*2.2*plateau-2.0*cut;
  const terrace=(Math.floor((crest*plateau+(.8*scar))*2.0)/2.0-crest*plateau)*.42;
  const back=S((t-.60)/.17)*(1-S((t-.88)/.13))*(9+14*wide+4*mass);
  let y=-.12+S(t/.08)*(crest*plateau+spurs*5.7+erosion+terrace+back);
  // Far weathered ridges taper into the ground beyond the camera's arena.
  y*=1-S((t-.95)/.05);
  pts.push(x,y,z);uv.push(x/8,z/8);c.copy(dark).lerp(light,C(.23+wide*.43+scar*.18+t*.15));colors.push(c.r,c.g,c.b);
  if(i<N&&j<M){const k=j*(N+1)+i;indices.push(k,k+N+1,k+1,k+1,k+N+1,k+N+2);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;return mesh
}
function rockGeo(seed,detail=2){
 const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position;
 for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);let a=fb(x*2.6+y*.7,z*2.6-y*.8,seed),b=fb(x*7.1,z*7.1+y*4.5,seed+20),k=.81+.32*a+.10*b;let yy=Math.max(-.55,y*k*.79+Math.sin(x*5+z*2)*.07);p.setXYZ(i,x*k+.13*y,yy,z*k-.19*y)}
 g.computeVertexNormals();return g
}
export function createMarsHighArt({scene,terrain,ridge,root,details,craft,materials,expansion}){
 const art=new T.Group();art.name='Mars High: mineral geology and fabricated surfaces';scene.add(art);art.visible=false;
 const soil=maps('soil',2048),metal=maps('metal',1024);
 const disposables=[...Object.values(soil),...Object.values(metal)];
 const repeat=(m,x,y=x)=>Object.values(m).forEach(t=>t.repeat.set(x,y));
 repeat(soil,64);repeat(metal,2);
 const ridgeMat=geologyMaterial({color:new T.Color(0xe4c3a9),vertexColors:true},{far:true});
 const mountain=ridges(ridgeMat);art.add(mountain);
 const rockMat=geologyMaterial({color:new T.Color(0xd9c2aa)});
 const canyonMat=geologyMaterial({color:new T.Color(0xe4c6ab),vertexColors:true}),canyonSources=[],rockSwaps=[],uniqueRockMats=new Map();
 for(const source of expansion?.root?.children||[]){
  if(source.name==='Natural continuous eroded canyon rim'){
   canyonSources.push({source,visible:source.visible});art.add(detailedCanyon(source,canyonMat));continue;
  }
  if(!source.isMesh||!expansion.rockMaterials.includes(source.material))continue;
  let replacement=uniqueRockMats.get(source.material);if(!replacement){replacement=geologyMaterial(source.material);uniqueRockMats.set(source.material,replacement);}
  rockSwaps.push({mesh:source,original:source.material,replacement});
 }
 const tmp=new T.Object3D(),col=new T.Color(),count=1040;
 for(let k=0;k<4;k++){
  const geo=rockGeo(43+k*80,2),mesh=new T.InstancedMesh(geo,rockMat,count/4);
  for(let i=0;i<count/4;i++){
   const ix=i+k*200;let x,z,s;
   if(i<100){const a=h(ix,7,5)*TAU,r=43+12*h(ix,3,6);x=Math.cos(a)*r;z=Math.sin(a)*r;s=.14+Math.pow(h(ix,6,9),2.2)*.78}
   else{let j=0;do{x=(h(ix,j,76)-.5)*58;z=(h(ix,j++,54)-.5)*50}while(j<70&&((Math.abs(x)<10&&z>4)||(Math.abs(x+9)<2&&z>-.8&&z<6.2)||(Math.abs(x-6.1)<2&&z>-4&&z<9)));s=.025+.071*Math.pow(h(ix,19,7),2)}
   tmp.position.set(x,s*.17-.035,z);tmp.rotation.set(.33*(h(ix,3)-.5),TAU*h(ix,9),.29*(h(ix,4)-.5));tmp.scale.set(s*(1+.88*h(ix,11)),s*(.55+.45*h(ix,12)),s*(.8+.55*h(ix,13)));tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);col.setHSL(.06+.027*h(ix,7),.12+.26*h(ix,8),.50+.32*h(ix,15));mesh.setColorAt(i,col)
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.castShadow=false;art.add(mesh)
 }
 // Upgrade already-solid habitat, landing pad and vehicle material surfaces only;
 // their existing meshes, collision boxes, and labels remain untouched.
 const swaps=new Map();
 function addSwap(mat,maps,bump,roughness){if(!mat||swaps.has(mat))return;swaps.set(mat,{before:{map:mat.map,bumpMap:mat.bumpMap,roughnessMap:mat.roughnessMap,bumpScale:mat.bumpScale,roughness:mat.roughness},after:{...maps,bumpScale:bump,roughness}})}
 addSwap(terrain,soil,.125,.99);

 const M=materials||{};for(const key of ['paper','shell','rib','deck','dark','rust','black','foam'])if(M[key])addSwap(M[key],metal,key==='deck'?.018:.009,key==='deck'?.82:.70);
 if(!Object.keys(M).length)for(const obj of [root,craft])obj?.traverse(o=>{if(o.isMesh&&o.material?.isMeshStandardMaterial&&o.material.map&&!o.material.transparent&&!o.material.emissiveIntensity)addSwap(o.material,metal,.009,.72)});
 let active=false,oldRidge=ridge?.visible;const oldFog=scene.fog?{density:scene.fog.density,color:scene.fog.color.clone()}:null;
 function setVisible(high){high=!!high;if(active===high)return;if(high)oldRidge=ridge?.visible;active=high;art.visible=high;if(ridge)ridge.visible=high?false:oldRidge;for(const q of canyonSources)q.source.visible=high?false:q.visible;for(const q of rockSwaps)q.mesh.material=high?q.replacement:q.original;if(scene.fog&&oldFog){scene.fog.density=high?.0134:oldFog.density;scene.fog.color.copy(high?new T.Color(0xb39c90):oldFog.color);}for(const [mat,s] of swaps){Object.assign(mat,high?s.after:s.before);mat.needsUpdate=true}}
 function dispose(){setVisible(false);scene.remove(art);art.traverse(o=>{if(o.geometry)o.geometry.dispose()});ridgeMat.dispose();rockMat.dispose();canyonMat.dispose();for(const m of uniqueRockMats.values())m.dispose();for(const t of disposables)t.dispose()}
 return {setVisible,dispose,art,textureSize:2048}
}
