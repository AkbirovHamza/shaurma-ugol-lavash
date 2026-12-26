import * as THREE from 'three';

// Original, decorative fictional sky staging. All coordinates and motions are
// hand-directed animation only; no targets, collisions, forces, damage, or
// simulation of a destructive event belong to this module.
export const PLANET_YAW_RATE=.075,PLANET_BREAK_VISUAL_TIME=6.6;
const TAU=Math.PI*2,CRACK_TIME=1.48,BURST_TIME=1.69,DISAPPEAR_TIME=2.04,METEOR_START=3.25,METEOR_END=6.34;
const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;
const seed=(s)=>()=>{s=(Math.imul(s,1664525)+1013904223)|0;return(s>>>0)/4294967296};
const randHash=(x,y,n=0)=>{let v=Math.imul(x+31,198491317)^Math.imul(y+71,6542989)^Math.imul(n+13,357239);v=Math.imul(v^(v>>>15),2246822519);return((v^(v>>>13))>>>0)/4294967295};
// Local NASA/GSFC SVS Blue Marble global composite, originally authored for
// spherical projection. Credit and download source: README. The old original
// procedural texture remains a self-contained offline/error fallback.
export const EARTH_TEXTURES=Object.freeze({full:'./earth-blue-marble.jpg',low:'./earth-blue-marble-low.jpg'});
function planetMaterial(texture,lightDir,shift=0){
 return new THREE.ShaderMaterial({
  uniforms:{worldMap:{value:texture},lightDir:{value:lightDir.clone()},uvShift:{value:shift},mapLongitude:{value:0},sourceReal:{value:0},surfaceDetail:{value:1}},
  vertexShader:`varying vec2 vUV;varying vec3 vWorld;varying vec3 vEye;varying vec3 vPosition;varying vec3 vWorldPosition;
  void main(){vUV=uv;vWorld=normalize(mat3(modelMatrix)*normal);vEye=normalize(normalMatrix*normal);
  vWorldPosition=(modelMatrix*vec4(position,1.)).xyz;vec4 p=modelViewMatrix*vec4(position,1.);vPosition=p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform sampler2D worldMap;uniform vec3 lightDir;uniform float uvShift;uniform float mapLongitude;uniform float sourceReal;uniform float surfaceDetail;
  varying vec2 vUV;varying vec3 vWorld;varying vec3 vEye;varying vec3 vPosition;varying vec3 vWorldPosition;
  void main(){vec3 n=normalize(vWorld);float d=dot(n,lightDir);float day=smoothstep(-.07,.15,d);
  // RepeatWrapping makes longitude continuous for the whole and both torn shells.
  vec3 land=texture2D(worldMap,vec2(vUV.x+uvShift+mapLongitude,vUV.y)).rgb;
  float edge=1.-clamp(dot(normalize(vEye),normalize(-vPosition)),0.,1.);float limb=pow(edge,2.3);
  vec3 radiance=land*(.019+day*(.25+1.6*max(d,0.)))+vec3(.11,.33,.63)*limb*(.12+day*.92);
  if(sourceReal>.5){
   // The map includes land, ice and real cloud patterns. Keep geography and
   // colors recognizable; softly darken the ocean and add atmospheric depth.
   float ocean=smoothstep(.018,.12,land.b-land.r)*(1.-smoothstep(.34,.72,dot(land,vec3(.2126,.7152,.0722))));
   vec3 surf=mix(land,land*vec3(.80,.92,1.02),ocean*.55);
   radiance=surf*(.013+day*(.28+1.14*max(d,0.)));
   radiance+=vec3(.022,.073,.18)*pow(edge,1.40)*day;
   radiance+=vec3(.092,.275,.55)*pow(edge,3.8)*(.08+.92*day);
   if(surfaceDetail>.5){vec3 viewDir=normalize(cameraPosition-vWorldPosition);vec3 h=normalize(lightDir+viewDir);
    float sheen=pow(max(dot(n,h),0.),58.)*ocean*day*.12;
    radiance+=vec3(.57,.76,.93)*sheen;}
  }
  gl_FragColor=vec4(radiance,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
 });
}
function spherePoint(radius,theta,phi){return new THREE.Vector3(-radius*Math.cos(phi)*Math.sin(theta),radius*Math.cos(theta),radius*Math.sin(phi)*Math.sin(theta))}
function boundary(t,back=false){
 const e=Math.sin(Math.PI*t),k=t*48,idx=Math.min(48,Math.floor(k)),u=k-idx;
 // Unequal, matching hand-directed silhouette boundaries, jagged every latitude.
 const s=back?37:11,a=randHash(idx,s)-.5,b=randHash(Math.min(48,idx+1),s)-.5;
 const rough=mix(a,b,u);
 return (back?Math.PI*1.5:Math.PI*.5)+e*((back?-.21:.16)+.105*Math.sin(t*17.9+(back?1.8:0))+.09*Math.sin(t*43.2+(back?.5:1.6))+.29*rough);
}
function surface(radius,right){
 const rows=48,cols=40,p=[],n=[],uv=[],indices=[];
 for(let j=0;j<=rows;j++){const v=j/rows,theta=Math.PI*v,front=boundary(v),back=boundary(v,true);
  const a=right?front:back,b=right?back:front+TAU;
  for(let i=0;i<=cols;i++){const phi=mix(a,b,i/cols),v3=spherePoint(radius,theta,phi);p.push(v3.x,v3.y,v3.z);v3.normalize();n.push(v3.x,v3.y,v3.z);uv.push(phi/TAU,1-v);}
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i+1,b=a-1,c=b+cols+1,d=c+1;if(j>0)indices.push(a,b,d);if(j<rows-1)indices.push(b,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();return g;
}
function fractureFace(radius){
 const rows=48,cols=12,p=[],uv=[],indices=[];
 for(let j=0;j<=rows;j++){const v=j/rows,theta=Math.PI*v,f=spherePoint(radius,theta,boundary(v)),b=spherePoint(radius,theta,boundary(v,true)),env=Math.sin(Math.PI*v);
  for(let i=0;i<=cols;i++){const u=i/cols,q=f.clone().lerp(b,u),jitter=(randHash(i,j,91)-.5)*radius*.11;
   // Faceted non-planar torn membrane: zero offset at every shared outer edge.
   q.x+=env*Math.sin(Math.PI*u)*(radius*.095*Math.sin(v*18+u*7)+radius*.055*Math.sin(v*42-u*17)+jitter);
   p.push(q.x,q.y,q.z);uv.push(u,1-v);
  }
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();flat.computeBoundingSphere();return flat;
}
// Original periodic field maps, authored from deterministic noise only. The
// packed fracture map separates relief, mineral tone, sparse warmth and fissures,
// instead of coloring every panel edge orange.
function mineralNoise(n,key){
 const g=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)g[y*n+x]=randHash(x,y,key);
 return(u,v)=>{u*=n;v*=n;const x=Math.floor(u),y=Math.floor(v),a=ease(u-x),b=ease(v-y),z=(x+1)%n,w=(y+1)%n;return mix(mix(g[y*n+x],g[y*n+z],a),mix(g[w*n+x],g[w*n+z],a),b);};
}
function fieldTexture(bytes,size,srgb=false){
 const t=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);if(srgb)t.colorSpace=THREE.SRGBColorSpace;
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function interiorTexture(){
 const size=320,bytes=new Uint8Array(size*size*4),cells=10;
 const coarse=mineralNoise(7,171),fold=mineralNoise(21,51),grain=mineralNoise(73,5),grit=mineralNoise(157,83);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,m=coarse(u,v),f=fold(u,v),g=grain(u,v),k=grit(u,v);
  const U=(u+.035*(f-.5))*cells,V=(v+.055*(m-.5))*cells,i0=Math.floor(U),j0=Math.floor(V);let nearest=1e9,next=1e9,id=.5;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=i0+i,Y=j0+j,dx=U-X-.12-.76*randHash(X,Y,7),dy=V-Y-.12-.76*randHash(X,Y,23),d=dx*dx+dy*dy;if(d<nearest){next=nearest;nearest=d;id=randHash(X,Y,42)}else if(d<next)next=d;}
  const gap=Math.sqrt(next)-Math.sqrt(nearest);
  const crevice=1-ease(gap/.105),fine=1-ease(gap/.031);
  const strata=.5+.5*Math.sin(TAU*(v*7.0+.41*Math.sin(u*9.1)+.46*m+.16*f));
  const lamina=Math.pow(.5+.5*Math.sin(TAU*(v*29.0+.73*u+.65*m+.21*f)),5);
  const warmth=(1-ease(gap/.068))*ease((.58*m+.42*f-.39)/.27)*(.38+.55*g);
  const relief=clamp(.24+.27*m+.18*f+.12*g+.075*k+.11*strata+.065*lamina-.20*crevice);
  const tone=clamp(.14+.33*id+.18*m+.14*f+.095*g+.075*k+.10*strata+.06*lamina-.22*crevice);
  const o=(y*size+x)*4;bytes[o]=Math.round(255*relief);bytes[o+1]=Math.round(255*tone);bytes[o+2]=Math.round(255*warmth);bytes[o+3]=Math.round(255*crevice);
 }
 return fieldTexture(bytes,size);
}
function fractureMaterial(texture,light){
 return new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{rock:{value:texture},lightDir:{value:light.clone()},reliefAmount:{value:1.55}},
  vertexShader:'varying vec2 uv0;varying vec3 nW;varying vec3 pW;void main(){uv0=uv;nW=normalize(mat3(modelMatrix)*normal);pW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D rock;uniform vec3 lightDir;uniform float reliefAmount;varying vec2 uv0;varying vec3 nW;varying vec3 pW;
   void main(){vec4 f=texture2D(rock,uv0);vec3 N=normalize(nW);
   vec3 sx=dFdx(pW),sy=dFdy(pW),r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1);
   vec3 grad=sign(d)*(dFdx(f.r)*r1+dFdy(f.r)*r2);vec3 n=normalize(N*max(abs(d),.000001)-reliefAmount*grad);
   float lum=.37+.82*abs(dot(n,lightDir));float ambient=.65+.35*abs(n.y);
   vec3 rockColor=mix(vec3(.033,.037,.044),vec3(.29,.255,.225),f.g);
   rockColor*=1.-.38*f.a;vec3 glow=vec3(.93,.27,.055)*pow(f.b,1.14)*1.42;
   gl_FragColor=vec4(rockColor*lum*ambient+glow,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
}
function crackGeometry(radius){
 const pos=[],rev=[],side=[];
 function strip(points,starts,w){
  for(let i=0;i+1<points.length;i++){
   const a=points[i],b=points[i+1],dir=b.clone().sub(a).normalize(),sa=new THREE.Vector3().crossVectors(a.clone().normalize(),dir).normalize().multiplyScalar(w),sb=new THREE.Vector3().crossVectors(b.clone().normalize(),dir).normalize().multiplyScalar(w);
   const v=[a.clone().sub(sa),a.clone().add(sa),b.clone().add(sb),a.clone().sub(sa),b.clone().add(sb),b.clone().sub(sb)];for(let j=0;j<6;j++){pos.push(v[j].x,v[j].y,v[j].z);rev.push(j===0||j===1||j===3?starts[i]:starts[i+1]);side.push(j===0||j===3||j===5?-1:1);}
  }
 }
 const R=radius+.21,N=48;
 // Main jagged seam grows outward from the bright arrival point.
 const main=[],progress=[];for(let i=0;i<=N;i++){const v=i/N;main.push(spherePoint(R,v*Math.PI,boundary(v)));progress.push(.035+.69*Math.abs(v-.5)*2);}
 strip(main,progress,radius*.017);
 // Uneven branching strokes, staggered outwards from the principal seam.
 for(const sign of [-1,1])for(let n=0;n<5;n++){
  const v0=.19+n*.145+sign*.017,phi0=boundary(v0),ps=[],rs=[],reach=.24+randHash(n,sign,77)*.42,drift=(randHash(n,sign,51)-.5)*.24;
  for(let j=0;j<=9;j++){const u=j/9,v=clamp(v0+drift*u+.021*Math.sin(j*2.7+n)*Math.sin(Math.PI*u)),phi=phi0+sign*reach*u+.04*Math.sin(j*2.2+sign)*Math.sin(Math.PI*u);ps.push(spherePoint(R,v*Math.PI,phi));rs.push(.31+.37*Math.abs(v0-.5)*2+.38*u);}
  strip(ps,rs,radius*(.0095+(n%2)*.003));
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('aReveal',new THREE.Float32BufferAttribute(rev,1));g.setAttribute('aSide',new THREE.Float32BufferAttribute(side,1));g.computeBoundingSphere();return g;
}
function crackMaterial(){
 return new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uProgress:{value:0},uOpacity:{value:0}},
 vertexShader:'attribute float aReveal;attribute float aSide;varying float vReveal;varying float vSide;void main(){vReveal=aReveal;vSide=aSide;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float uProgress;uniform float uOpacity;varying float vReveal;varying float vSide;
 void main(){float seen=1.-smoothstep(uProgress-.035,uProgress+.005,vReveal);float line=1.-smoothstep(.08,.98,abs(vSide));if(seen<.01)discard;vec3 c=mix(vec3(1.,.26,.075),vec3(1.,.84,.46),line);gl_FragColor=vec4(c,seen*uOpacity*line);}`});
}
function radialFlash(){
 const size=64,bytes=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,dx=(x+.5)/size*2-1,dy=(y+.5)/size*2-1,r=Math.hypot(dx,dy),a=Math.max(0,Math.exp(-r*r*5.2)-.005),core=Math.exp(-r*r*22);
  bytes[i]=255;bytes[i+1]=Math.round(155+100*core);bytes[i+2]=Math.round(80+175*core);bytes[i+3]=Math.round(255*a);
 }
 const t=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
// Small crater rims, weathered mineral strata and micro-pits are painted
// procedurally on seamless textures. Roughness, relief and sparse warm veins
// are independent visual channels; these do not represent any physical event.
function stoneMaps(){
 const S=384,albedo=new Uint8Array(S*S*4),surface=new Uint8Array(S*S*4),emission=new Uint8Array(S*S*4),normal=new Uint8Array(S*S*4);
 const n0=mineralNoise(5,63),n1=mineralNoise(17,45),n2=mineralNoise(49,71),n3=mineralNoise(111,13),n4=mineralNoise(199,55);
 const random=seed(8141),craters=[];for(let i=0;i<17;i++){const u=random(),v=random(),r=.021+.068*Math.pow(random(),2),a=.74+random()*.65,k=.65+.35*random(),xx=new Float32Array(S),yy=new Float32Array(S);for(let n=0;n<S;n++){const dx=Math.min(Math.abs(n/S-u),1-Math.abs(n/S-u)),dy=Math.min(Math.abs(n/S-v),1-Math.abs(n/S-v));xx[n]=dx*dx/(r*r);yy[n]=dy*dy*a/(r*r);}craters.push({xx,yy,k});}
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const u=x/S,v=y/S,a=n0(u,v),b=n1(u,v),c=n2(u,v),d=n3(u,v),h=n4(u,v);let pits=0,rim=0;
  for(const z of craters){const q=z.xx[x]+z.yy[y];if(q<1.6){pits=Math.max(pits,(1-ease(q/.79))*z.k);rim=Math.max(rim,(1-ease(Math.abs(q-1.0)/.26))*z.k);}}
  const layers=.5+.5*Math.sin(TAU*(v*7+u*2+.36*a+.21*b));
  const fine=.5+.5*Math.sin(TAU*(v*27+u*7+.78*a+.34*b+.29*c));
  const etched=Math.pow(1-Math.abs(2*fine-1),12)*ease((b-.53)/.30),heated=etched*.58*ease((a-.34)/.32);
  const broken=clamp(.16*a+.17*b+.20*c+.20*d+.16*h+.095*layers+.09*fine+.16*rim-.34*pits-.13*etched);
  const val=clamp(.13+.31*a+.20*b+.18*c+.14*d+.09*h+.13*layers+.21*rim-.39*pits-.18*etched);
  const ash=ease((a-.28)/.54),tint=.12+.22*b;const i=(y*S+x)*4;
  albedo[i]=Math.round(20+val*155+tint*18);albedo[i+1]=Math.round(22+val*144-ash*7);albedo[i+2]=Math.round(28+val*151-ash*18);albedo[i+3]=255;
  surface[i]=Math.round(255*broken);surface[i+1]=Math.round(255*clamp(.78+.18*c+.04*d-.08*rim));surface[i+2]=255;surface[i+3]=255;
  // Weak cold readability fill and localized ember color, never solid glow.
  emission[i]=Math.round(20+val*47+heated*137);emission[i+1]=Math.round(23+val*48+heated*53);emission[i+2]=Math.round(30+val*49+heated*17);emission[i+3]=255;
 }
 // Derive a separate tangent-space normal texture from the same relief
 // image. At a large projected size the speckled pits remain visibly rough,
 // rather than vanishing into a smooth shaded rock.
 const get=(x,y)=>surface[(((y+S)%S)*S+(x+S)%S)*4]/255;
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const dx=(get(x+1,y)-get(x-1,y))*3.6,dy=(get(x,y+1)-get(x,y-1))*3.6,n=Math.hypot(dx,dy,1),i=(y*S+x)*4;normal[i]=Math.round(127.5*(1-dx/n));normal[i+1]=Math.round(127.5*(1-dy/n));normal[i+2]=Math.round(127.5*(1+1/n));normal[i+3]=255;}
 return {albedo:fieldTexture(albedo,S,true),surface:fieldTexture(surface,S),emission:fieldTexture(emission,S,true),normal:fieldTexture(normal,S)};
}
const craterDirections=[
 [1,.24,.14,.27,.11],[-.61,.64,.26,.23,.09],[.24,-.81,.53,.30,.15],
 [-.23,.12,-.97,.28,.14],[.42,.84,.21,.18,.07],[-.90,-.35,.22,.21,.09],
 [.21,-.13,.97,.19,.075]
].map(([x,y,z,angle,depth])=>({dir:new THREE.Vector3(x,y,z).normalize(),threshold:1-Math.cos(angle),depth}));
function stoneGeometry(detail){
 const g=new THREE.IcosahedronGeometry(1,detail),p=g.attributes.position,colors=[],keys=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let w=.87+.23*Math.sin(x*5.4+y*4.1-z*2.0)+.10*Math.cos(x*13.1-y*8.6+z*4.7);
  const ridge=.054*Math.sin(x*21.4+y*10.8-z*17.3)*Math.cos(y*13.0-z*6.8);w+=ridge;
  for(const c of craterDirections){const q=(1-(x*c.dir.x+y*c.dir.y+z*c.dir.z))/c.threshold;if(q<1.32){w-=c.depth*(1-ease(q/.84));w+=c.depth*.34*(1-ease(Math.abs(q-1)/.27));}}
  p.setXYZ(i,x*w,y*w,z*w);keys.push([x,y,z].map(v=>Math.round(v*100000)).join(':'));
  const shade=.77+.19*(.5+.5*Math.sin(x*6.1-z*5.6+y*4.0)),warm=.5+.5*Math.cos(x*12.3+y*7-z*6.0);
  colors.push(shade,shade*(.98-.035*warm),shade*(1.-.08*warm));
 }
 p.needsUpdate=true;g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 // Partial normal averaging removes a low-poly toy appearance without flattening
 // the broad angular silhouette and craters. Near-camera relief is texture driven.
 if(detail>1){const n=g.attributes.normal,sums=new Map(),tmp=new THREE.Vector3(),out=new THREE.Vector3();for(let i=0;i<n.count;i++){tmp.fromBufferAttribute(n,i);if(!sums.has(keys[i]))sums.set(keys[i],new THREE.Vector3());sums.get(keys[i]).add(tmp);}
  for(let i=0;i<n.count;i++){tmp.fromBufferAttribute(n,i);out.copy(sums.get(keys[i])).normalize().lerp(tmp,.38).normalize();n.setXYZ(i,out.x,out.y,out.z);}n.needsUpdate=true;}
 g.computeBoundingSphere();return g;
}
const glowBasic=(c)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
export function createPlanetVisual(scene,planet,halo,{onVisualReady=()=>{}}={}){
 if(!planet?.isMesh||!planet.material?.uniforms?.worldMap?.value)throw new Error('Sky planet asset unavailable');
 const source=planet.material,texture=source.uniforms.worldMap.value,radius=planet.geometry.parameters?.radius||28,baseYaw=planet.rotation.y;
 const worldLight=(source.uniforms.lightDir?.value||new THREE.Vector3(-.72,.47,.42)).clone().applyAxisAngle(new THREE.Vector3(0,1,0),baseYaw).normalize();
 planet.material=planetMaterial(texture,worldLight);source.dispose();planet.name='ECHO decorative sky planet / intact';
 const skyRoot=new THREE.Group();skyRoot.name='ECHO cinematic sky split';scene.add(skyRoot);skyRoot.position.copy(planet.position);skyRoot.visible=false;
 const halves=[],inside=fractureMaterial(interiorTexture(),worldLight),cap=fractureFace(radius);
 for(const sign of [-1,1]){
  const root=new THREE.Group();root.name=sign>0?'irregular smaller sky section':'irregular larger sky section';skyRoot.add(root);
  const partMat=planetMaterial(texture,worldLight),part=new THREE.Mesh(surface(radius,sign>0),partMat);root.add(part);const cut=new THREE.Mesh(cap,inside);root.add(cut);root.visible=false;halves.push({sign,root,part});
 }
 const crack=new THREE.Mesh(crackGeometry(radius),crackMaterial());crack.name='staged growing luminous fracture';crack.visible=false;skyRoot.add(crack);
 const viewDir=new THREE.Vector3(.30,-.14,.943).normalize(),surfaceOffset=viewDir.clone().multiplyScalar(radius*1.035);
 const glint=new THREE.Sprite(new THREE.SpriteMaterial({map:radialFlash(),color:0xffffff,transparent:true,opacity:0,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending}));glint.position.copy(viewDir).multiplyScalar(radius*1.16);glint.visible=false;skyRoot.add(glint);
 const waveMat=glowBasic(0xffc58b),wave=new THREE.Mesh(new THREE.RingGeometry(.955,1,48),waveMat);wave.position.copy(glint.position).multiplyScalar(1.015);skyRoot.add(wave);wave.lookAt(new THREE.Vector3(0,0,0));wave.visible=false;
 // Fixed-size pools for stylized outward-drifting sky ornaments.
 const maps=stoneMaps(),MAX_FRAG=42,MAX_DUST=132,fragGeo=stoneGeometry(1),fragLowGeo=stoneGeometry(0),fragMat=new THREE.MeshStandardMaterial({vertexColors:true,map:maps.albedo,roughnessMap:maps.surface,metalness:.055,roughness:.98,emissive:0xffffff,emissiveMap:maps.emission,emissiveIntensity:.51,flatShading:true});
 const fragments=new THREE.InstancedMesh(fragGeo,fragMat,MAX_FRAG);fragments.name='decorative sky fragments';fragments.frustumCulled=false;fragments.visible=false;skyRoot.add(fragments);
 const dustG=new THREE.BufferGeometry(),dustPositions=new Float32Array(MAX_DUST*3),dustColors=new Float32Array(MAX_DUST*3),rng=seed(7023);
 const chunkSeeds=[],dustSeeds=[],tmp=new THREE.Object3D();
 for(let i=0;i<MAX_FRAG+MAX_DUST;i++){
  const a=rng()*TAU,y=rng()*2-1,xz=Math.sqrt(1-y*y),dir=new THREE.Vector3(Math.cos(a)*xz,y,Math.sin(a)*xz);
  const entry={dir,from:dir.clone().multiplyScalar(radius*(.17+.54*rng())),far:radius*(1.1+2.55*rng()),size:.43+1.75*rng(),turn:rng()*TAU,delay:rng()*.32};
  if(i<MAX_FRAG)chunkSeeds.push(entry);else{dustSeeds.push(entry);const k=i-MAX_FRAG;dustColors.set([.72+.28*rng(),.24+.52*rng(),.12+.30*rng()],k*3);}
 }
 dustG.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));dustG.setAttribute('color',new THREE.BufferAttribute(dustColors,3));
 const dust=new THREE.Points(dustG,new THREE.PointsMaterial({vertexColors:true,size:1.06,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));dust.name='decorative outward starlike motes';dust.frustumCulled=false;dust.visible=false;skyRoot.add(dust);
 // Foreground fragment is a strictly authored camera-relative visual path.
 const meteorGeo=stoneGeometry(6),meteorLowGeo=stoneGeometry(3),meteorMat=new THREE.MeshStandardMaterial({vertexColors:true,map:maps.albedo,normalMap:maps.normal,normalScale:new THREE.Vector2(1.05,1.05),roughnessMap:maps.surface,roughness:.98,metalness:.055,color:0xffffff,emissive:0xffffff,emissiveMap:maps.emission,emissiveIntensity:.54}),meteor=new THREE.Mesh(meteorGeo,meteorMat);meteor.name='non-interactive foreground stone silhouette';scene.add(meteor);meteor.visible=false;meteor.frustumCulled=false;
 const streak=new THREE.Sprite(new THREE.SpriteMaterial({map:glint.material.map,color:0xe69664,transparent:true,opacity:0,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending}));streak.name='subtle ornamental foreground edge streak';streak.visible=false;scene.add(streak);
 const eye=new THREE.Vector3(),forward=new THREE.Vector3(),meteorFrom=new THREE.Vector3(),meteorTo=new THREE.Vector3(),right=new THREE.Vector3();
 // One small end fade; no full-screen flash during aiming, arrival or cracks.
 const veilMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{tone:{value:new THREE.Color(0x070b12)},alpha:{value:0}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform vec3 tone;uniform float alpha;void main(){gl_FragColor=vec4(tone,alpha);}'});
 const veil=new THREE.Mesh(new THREE.PlaneGeometry(2,2),veilMaterial);veil.name='terminal sky scene fade';veil.renderOrder=999;veil.frustumCulled=false;veil.visible=false;scene.add(veil);
 let aftermath=false,broken=false,reducedBreak=false,breakElapsed=0,lastSkyTime=0,stoppedYaw=baseYaw,allowHalo=halo?.visible!==false;
 // The same loaded map and UV origin are applied atomically to the intact
 // globe and both fracture shells. Loading/failure is cosmetic and never
 // blocks the game. Low fetches the smaller local image, not the full map.
 const earthMaterials=[planet.material,...halves.map(h=>h.part.material)];
 const earthMaps={full:null,low:null},earthPending=new Set(),earthFailed=new Set();
 let earthCurrent=null;
 function preferredEarth(){return allowHalo?'full':'low';}
 function applyEarthImage(){
  const key=preferredEarth(),candidate=earthMaps[key]||earthMaps[key==='full'?'low':'full'];
  if(!candidate||candidate===earthCurrent)return;
  earthCurrent=candidate;for(const m of earthMaterials){m.uniforms.worldMap.value=candidate;m.uniforms.sourceReal.value=1;m.uniforms.mapLongitude.value=.25;}
  onVisualReady();
 }
 function requestEarthImage(){
  // Real browser only; the fallback remains valid in headless/Node fixtures.
  if(typeof Image==='undefined'||typeof document==='undefined'||typeof document.createElementNS!=='function')return;
  const key=preferredEarth();if(earthMaps[key]){applyEarthImage();return;}
  if(earthFailed.has(key)||earthPending.has(key))return;
  earthPending.add(key);
  try{
   new THREE.TextureLoader().load(new URL(EARTH_TEXTURES[key],import.meta.url).href,img=>{
    earthPending.delete(key);if(!img.image?.width||!img.image?.height){img.dispose();earthFailed.add(key);return;}
    img.name='NASA/GSFC Blue Marble Earth '+key;img.colorSpace=THREE.SRGBColorSpace;img.wrapS=THREE.RepeatWrapping;img.wrapT=THREE.ClampToEdgeWrapping;img.minFilter=THREE.LinearMipmapLinearFilter;img.magFilter=THREE.LinearFilter;img.generateMipmaps=true;img.anisotropy=key==='full'?2:1;img.needsUpdate=true;
    earthMaps[key]=img;applyEarthImage();
   },undefined,()=>{earthPending.delete(key);earthFailed.add(key);});
  }catch{earthPending.delete(key);earthFailed.add(key);}
 }
 function setHaloAllowed(on){allowHalo=!!on;if(halo)halo.visible=allowHalo&&(!broken||breakElapsed<CRACK_TIME);
  fragments.geometry=allowHalo?fragGeo:fragLowGeo;meteor.geometry=allowHalo?meteorGeo:meteorLowGeo;
  if(!!meteorMat.normalMap!==allowHalo){meteorMat.normalMap=allowHalo?maps.normal:null;meteorMat.needsUpdate=true;}inside.uniforms.reliefAmount.value=allowHalo?1.55:0;
  if(!allowHalo)streak.visible=false;
  for(const m of earthMaterials)m.uniforms.surfaceDetail.value=allowHalo?1:0;
  requestEarthImage();
 }
 function planetCenter(out=new THREE.Vector3()){return planet.getWorldPosition(out);}
 function planetVisualTarget(out=new THREE.Vector3()){return planetCenter(out).add(surfaceOffset);}
 function poseDebris(t){
  const q=clamp((t-DISAPPEAR_TIME)/(METEOR_END-DISAPPEAR_TIME)),fade=1-ease((q-.72)/.28);
  const n=allowHalo?MAX_FRAG:16,nd=allowHalo?MAX_DUST:44;
  // Purely authored brisk outward drift at first; the extra scene time belongs
  // to the decorative fragments and close foreground stone, not open halves.
  const drift=(delay,factor)=>{const a=clamp((q-delay*factor)/(1-delay*factor));return 1-Math.pow(1-a,2.1);};
  fragments.count=n;fragments.visible=!reducedBreak&&t>=DISAPPEAR_TIME&&t<METEOR_END&&fade>.015;
  if(fragments.visible){for(let i=0;i<n;i++){const z=chunkSeeds[i],u=drift(z.delay,.16);tmp.position.copy(z.from).addScaledVector(z.dir,z.far*u);tmp.rotation.set(z.turn+u*1.4,z.turn*.5-u*.8,z.turn*.8+u);tmp.scale.setScalar(z.size*(.70+.30*u)*Math.max(.025,fade));tmp.updateMatrix();fragments.setMatrixAt(i,tmp.matrix);}fragments.instanceMatrix.needsUpdate=true;}
  dustG.setDrawRange(0,nd);dust.visible=!reducedBreak&&t>=DISAPPEAR_TIME&&t<METEOR_END&&fade>.015;dust.material.opacity=.83*fade;
  if(dust.visible){for(let i=0;i<nd;i++){const z=dustSeeds[i],u=drift(z.delay,.19);const d=z.far*1.43*u;dustPositions[i*3]=z.from.x+z.dir.x*d;dustPositions[i*3+1]=z.from.y+z.dir.y*d;dustPositions[i*3+2]=z.from.z+z.dir.z*d;}dustG.attributes.position.needsUpdate=true;}
 }
 function poseBreak(){
  const t=breakElapsed,whole=t<CRACK_TIME,halvesVisible=t>=CRACK_TIME&&t<(reducedBreak?6.35:DISAPPEAR_TIME);
  planet.visible=whole;skyRoot.visible=true;if(halo)halo.visible=allowHalo&&whole;
  // The crack parts only a few percent of the disc: a narrow irregular
  // gap, no cover-like hinge or long view of wide open cut faces. The flash
  // starts 0.21s later and masks the brief disappearance of both pieces.
  const travel=reducedBreak?1:ease((t-CRACK_TIME)/(BURST_TIME-CRACK_TIME));
  const vanishStart=BURST_TIME+.09,dissolve=reducedBreak?0:ease((t-vanishStart)/(DISAPPEAR_TIME-vanishStart));
  for(const h of halves){
   h.root.visible=halvesVisible;h.root.position.set(h.sign*radius*(h.sign>0?.035:.025)*travel,h.sign*radius*.007*travel,0);
   h.root.rotation.y=0;h.root.rotation.z=h.sign*.008*travel;
   h.root.scale.setScalar(Math.max(.001,1-dissolve));
  }
  crack.visible=whole;crack.material.uniforms.uProgress.value=reducedBreak?1:ease(t/CRACK_TIME);
  crack.material.uniforms.uOpacity.value=reducedBreak?.75:(.24+.76*ease(t/CRACK_TIME));
  // Localized arrival glint, decorative shock-ring; stronger localized
  // second light cue only when the two large stage props disappear.
  const a=ease(t/.08)*(1-ease((t-.10)/.52)),b=t>=BURST_TIME?ease((t-BURST_TIME)/.09)*(1-ease((t-BURST_TIME-.12)/.73)):0;
  glint.visible=!reducedBreak&&(a>.01||b>.01);glint.material.opacity=Math.max(.78*a,.93*b);
  glint.scale.setScalar(radius*(a>b?(.50+.95*ease(t/.58)):(1.34+1.28*ease((t-BURST_TIME)/.65))));
  const q1=clamp(t/.78),q2=clamp((t-BURST_TIME)/.78),w2=t>=BURST_TIME;
  wave.visible=!reducedBreak&&((q1<1&&t>.025)||(w2&&q2<1));wave.scale.setScalar(radius*(.25+1.66*ease(w2?q2:q1)));wave.material.opacity=.52*(1-ease(w2?q2:q1));
  poseDebris(t);
  const m=clamp((t-METEOR_START)/(METEOR_END-METEOR_START)),mPath=m*m*(1.14-.14*m);
  meteor.visible=!reducedBreak&&t>=METEOR_START&&t<METEOR_END;
  if(meteor.visible){meteor.position.lerpVectors(meteorFrom,meteorTo,mPath);meteor.rotation.set(.16+m*.91,.42-m*.73,.18+m*.54);meteor.scale.setScalar(mix(radius*.053,1.47,ease(m)));}
  streak.visible=meteor.visible&&allowHalo&&m<.95;
  if(streak.visible){streak.position.copy(meteor.position).lerp(meteorFrom,.047);const r=meteor.scale.x;streak.scale.set(r*3.1,r*1.6,1);streak.material.rotation=-.32;streak.material.opacity=.18*ease(m/.14)*(1-ease((m-.69)/.26));}
  // Very brief soft end cue followed by darkening; no earlier wash.
  const finalCue=clamp((t-6.24)/.11)*(1-ease((t-6.33)/.10)),dark=ease((t-6.35)/.25);
  veil.visible=t>=6.24;veilMaterial.uniforms.tone.value.setHex(!reducedBreak&&finalCue>.015?0xffead1:0x070b12);veilMaterial.uniforms.alpha.value=!reducedBreak&&finalCue>.015?.48*finalCue:.92*dark;
 }
 function updatePlanet(time,dt){
  if(aftermath)return;
  const n=Number(time),t=Number.isFinite(n)?Math.max(0,n):lastSkyTime,step=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:Math.max(0,t-lastSkyTime)));lastSkyTime=t;
  if(!broken){planet.rotation.y=baseYaw+(t%(TAU/PLANET_YAW_RATE))*PLANET_YAW_RATE;return;}
  breakElapsed=Math.min(PLANET_BREAK_VISUAL_TIME,breakElapsed+step);poseBreak();
 }
 function triggerPlanetSplit(options={}){
  if(broken)return false;
  broken=true;reducedBreak=!!options?.reducedMotion;breakElapsed=0;stoppedYaw=planet.rotation.y;
  for(const h of halves)h.part.material.uniforms.uvShift.value=-stoppedYaw/TAU;
  const camera=options?.camera;
  if(camera?.isCamera){camera.getWorldPosition(eye);camera.getWorldDirection(forward).normalize();right.set(1,0,0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));}
  else {eye.set(0,1.6,18);forward.copy(planetCenter()).sub(eye).normalize();right.crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();}
  meteorFrom.copy(planetCenter()).add(new THREE.Vector3(radius*.52,-radius*.24,radius*.68));meteorTo.copy(eye).addScaledVector(forward,1.64).addScaledVector(right,.07);
  skyRoot.visible=true;poseBreak();return true;
 }
 function enterAftermath(){aftermath=true;broken=true;breakElapsed=PLANET_BREAK_VISUAL_TIME;planet.visible=false;if(halo)halo.visible=false;skyRoot.visible=false;meteor.visible=streak.visible=veil.visible=false;veilMaterial.uniforms.alpha.value=0;for(const h of halves)h.root.visible=false;glint.visible=wave.visible=crack.visible=fragments.visible=dust.visible=false;}
 function resetPlanet(time=lastSkyTime){
  aftermath=false;broken=false;reducedBreak=false;breakElapsed=0;planet.visible=true;skyRoot.visible=false;meteor.visible=false;streak.visible=false;veil.visible=false;veilMaterial.uniforms.alpha.value=0;
  for(const h of halves){h.root.visible=false;h.root.position.set(0,0,0);h.root.rotation.set(0,0,0);h.root.scale.setScalar(1);}
  glint.visible=wave.visible=crack.visible=fragments.visible=dust.visible=false;if(halo)halo.visible=allowHalo;
  updatePlanet(Number.isFinite(time)?time:0,0);
 }
 resetPlanet(0);
 // Let initial quality selection settle before starting a local asset request.
 if(typeof queueMicrotask==='function')queueMicrotask(requestEarthImage);
 return {updatePlanet,triggerPlanetSplit,triggerPlanetBreak:triggerPlanetSplit,enterAftermath,resetPlanet,planetCenter,planetVisualTarget,setHaloAllowed,get broken(){return broken;},get breakElapsed(){return breakElapsed;},get yaw(){return planet.rotation.y;}};
}

