import * as T from 'three';

// Original non-repeating, world-space mineral surfaces. Visual reference:
// NASA/JPL's Singing Canyon (PIA26835), Broom Point (PIA26755) and the
// Curiosity Naukluft Plateau vista. No photographs are embedded in the game.
const C=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),S=v=>{v=C(v);return v*v*(3-2*v);};
function H(x,y,s){let a=(Math.imul(x,1597334677)^Math.imul(y,3812015801)^Math.imul(s,1234567))>>>0;a=Math.imul(a^(a>>>13),2246822519);return ((a^(a>>>16))>>>0)/4294967295;}
function n(x,y,s){const a=Math.floor(x),b=Math.floor(y),u=S(x-a),v=S(y-b),q=H(a,b,s),r=H(a+1,b,s),t=H(a,b+1,s),w=H(a+1,b+1,s);return q+(r-q)*u+v*(t+(w-t)*u-q-(r-q)*u);}
function f(x,y,s){return .58*n(x,y,s)+.26*n(x*2.07,y*2.07,s+11)+.11*n(x*4.29,y*4.29,s+51)+.05*n(x*8.81,y*8.81,s+83);}
const GLSL=`
varying vec3 vMarsMineralWorld;
float mGeoHash(vec3 x){x=fract(x*.1031);x+=dot(x,x.yzx+33.33);return fract((x.x+x.y)*x.z);}
float mGeoNoise(vec3 x){vec3 i=floor(x),u=fract(x);u=u*u*(3.0-2.0*u);return mix(mix(mix(mGeoHash(i),mGeoHash(i+vec3(1,0,0)),u.x),mix(mGeoHash(i+vec3(0,1,0)),mGeoHash(i+vec3(1,1,0)),u.x),u.y),mix(mix(mGeoHash(i+vec3(0,0,1)),mGeoHash(i+vec3(1,0,1)),u.x),mix(mGeoHash(i+vec3(0,1,1)),mGeoHash(i+vec3(1,1,1)),u.x),u.y),u.z);}
`;
/** Standard lighting/shadow/fog are retained. Color and normal detail are
 * sampled in world-space so near-vertical rocks never stretch their UVs. */
export function geologyMaterial(base,{far=false}={}){
 const m=new T.MeshStandardMaterial({color:base?.color||0xbfa48f,vertexColors:!!base?.vertexColors,roughness:.94,metalness:.015,side:T.DoubleSide});
 m.customProgramCacheKey=()=>far?'mars-geological-weathering-far-v2':'mars-geological-weathering-v2';
 m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMarsMineralWorld;').replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 mGeoVertex=vec4(transformed,1.0);
   #ifdef USE_INSTANCING
   mGeoVertex=instanceMatrix*mGeoVertex;
   #endif
   vMarsMineralWorld=(modelMatrix*mGeoVertex).xyz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL).replace('#include <color_fragment>',`#include <color_fragment>
   vec3 mp=vMarsMineralWorld;
   float broad=mGeoNoise(mp*vec3(.118,.087,.118));
   float warp=mGeoNoise(mp*vec3(.30,.13,.30)+vec3(13.2,8.0,7.1));
   float seamWarp=mGeoNoise(mp*vec3(.62,.10,.62)+vec3(19.0,1.7,-8.2));
   float level=mp.y+.088*mp.x-.052*mp.z+1.23*(broad-.5)+.37*(warp-.5)+.50*sin(mp.x*.12+mp.z*.081);
   float mineral=mGeoNoise(vec3(mp.x*.105,level*.84,mp.z*.105)+vec3(9.4,1.0,5.3));
   float bedCoord=level*(1.08+.39*broad)+.43*warp+.26*seamWarp;
   float bw=fwidth(bedCoord);
   float bedding=abs(fract(bedCoord)-.5);
   float band=(1.0-smoothstep(.019,.084+min(.06,bw),bedding))*(1.0-smoothstep(.065,.24,bw));
   float microCoord=level*4.85+.36*seamWarp;
   float mw=fwidth(microCoord);
   float microbed=abs(fract(microCoord)-.5);
   float thin=(1.0-smoothstep(.016,.054+min(.06,mw),microbed))*.35*(1.0-smoothstep(.045,.15,mw));
   float vertical=mGeoNoise(mp*vec3(1.05,.20,1.05)+vec3(warp*.44,18.3,-4.7));
   float erosion=(1.0-smoothstep(.027,.12,abs(vertical-.46)))*(1.0-smoothstep(.08,.26,fwidth(vertical)));
   float rubble=mGeoNoise(mp*vec3(6.7,5.6,6.9));
   float micro=mGeoNoise(mp*22.4);
   float speck=mix(.5,mGeoNoise(mp*71.0),1.0-smoothstep(.16,.85,length(fwidth(mp*71.0))));
   float fracture=mGeoNoise(mp*vec3(3.1,.68,3.0)+vec3(1.7,-8.7,warp));
   vec3 basalt=vec3(.147,.117,.102),rust=vec3(.327,.184,.128),sand=vec3(.465,.326,.238),pale=vec3(.54,.42,.33);
   vec3 rock=mix(basalt,rust,smoothstep(.19,.62,mineral));
   rock=mix(rock,sand,smoothstep(.46,.79,mineral+.17*(warp-.5)));
   rock=mix(rock,pale,smoothstep(.63,.91,mineral)*.33);
   rock*=.87+.20*broad+.17*(rubble-.5)+.12*(micro-.5)+.075*(speck-.5)+.12*(fracture-.5);
   rock*=1.0-(.115*band+.048*thin)*(.28+.72*warp)-erosion*.17*(.35+.65*broad);
   rock=mix(rock,vec3(.37,.239,.174),(.18+.19*(1.0-smoothstep(.18,2.4,mp.y)))*smoothstep(.46,.84,rubble));
   ${far?'rock=mix(rock,vec3(.41,.32,.28),.25);':''}
   diffuseColor.rgb=rock*(.83+.17*diffuseColor.rgb);
   float marsRelief=(rubble-.5)*.048+(micro-.5)*.010+(fracture-.5)*.035-(band*.027+thin*.009+erosion*.028)*(.6+.4*warp);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 mGx=dFdx(-vViewPosition),mGy=dFdy(-vViewPosition);
   vec3 mRx=cross(mGy,normal),mRy=cross(normal,mGx);
   float mDet=dot(mGx,mRx);
   vec3 mGrad=sign(mDet)*(dFdx(marsRelief)*mRx+dFdy(marsRelief)*mRy);
   normal=normalize(max(abs(mDet),1.0e-6)*normal-mGrad*${far?'0.50':'0.82'});`);
 };
 return m;
}
/** Subdivide and sculpt the existing visible rim, with its toe unaltered.
 * Physics keeps the exact previous boxes; no new cliff collision or route
 * is introduced. Relief is small near the player and deeper above reach. */
export function detailedCanyon(source,mat){
 const p=source.geometry.attributes.position,U=p.count/10-1,V=9,nu=Math.round(U*4),nv=V*5,verts=[],colors=[],uv=[],idx=[],pts=source.geometry.attributes.position;
 const baseBox=new T.Box3().setFromBufferAttribute(pts),center=baseBox.getCenter(new T.Vector3()),axis=Math.abs(center.x)>Math.abs(center.z)?'x':'z',sign=Math.sign(center[axis])||1;
 function pos(i,j){const k=i*10+j;return new T.Vector3(p.getX(k),p.getY(k),p.getZ(k));}
 const a=new T.Vector3(),b=new T.Vector3(),point=new T.Vector3(),light=new T.Color(0xe4c6ab),dark=new T.Color(0x9b8272),col=new T.Color();
 for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
  const u=i/nu*U,v=j/nv*V,ii=Math.min(U-1,Math.floor(u)),jj=Math.min(V-1,Math.floor(v)),fx=u-ii,fy=v-jj;
  a.copy(pos(ii,jj)).lerp(pos(ii+1,jj),fx);b.copy(pos(ii,jj+1)).lerp(pos(ii+1,jj+1),fx);point.copy(a).lerp(b,fy);
  const l=axis==='x'?point.z:point.x,y=point.y,macro=f(l*.22+3,y*.24,67+(axis==='x'?18:0)),cuts=f(l*.83+8,y*.20+macro*2,95),crack=f(l*2.7,y*1.12,157),broad=f(l*.12+20,y*.08,211);
  const high=S((y-2.85)/4.3),near=.08*S((y-.24)/2.0);const rib=(.18+.86*high)*(.28+.72*S((cuts-.2)*1.6));
  // The actual toe never moves; higher alternating ledges project and
  // recede on the far side of the original navigable outline.
  point[axis]+=sign*(near*(macro-.52)+high*(rib+.17*Math.sin(y*2.5+macro*5.0)));
  const top=S((y-5.8)/4.0);point.y+=top*(.1+.75*broad+.32*(crack-.25));
  verts.push(...point.toArray());uv.push(l/4,y/3);col.copy(dark).lerp(light,C(.24+macro*.33+broad*.34+(crack-.5)*.15));colors.push(col.r,col.g,col.b);
  if(i<nu&&j<nv){const k=i*(nv+1)+j;idx.push(k,k+1,k+nv+1,k+1,k+nv+2,k+nv+1);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();const mesh=new T.Mesh(g,mat);mesh.name='Detailed layered weathered canyon rim (High only)';mesh.castShadow=mesh.receiveShadow=true;return mesh;
}
