import * as THREE from 'three';

// Original fictional luminous visual: translucent radial falloff around a
// small warm core, depth-tested against the actual game scene. No copied
// artwork, external assets or real-world weapon modeling.
const UP=new THREE.Vector3(0,1,0),tube=new THREE.CylinderGeometry(1,1,1,20,1,true);
let radialMap=null;
function radial(){if(radialMap)return radialMap;const n=64,data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,r=Math.hypot((x+.5)/n-.5,(y+.5)/n-.5)*2,a=Math.max(0,1-r);data[i]=255;data[i+1]=Math.round(75+170*a);data[i+2]=Math.round(15+145*a*a);data[i+3]=Math.round(255*a*a*a);}const m=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);m.colorSpace=THREE.SRGBColorSpace;m.needsUpdate=true;return radialMap=m;}
export function createMarsEyeGlow({opacity=.72,size=.23}={}){const m=new THREE.SpriteMaterial({map:radial(),color:0xffffff,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});const s=new THREE.Sprite(m);s.raycast=()=>{};s.scale.setScalar(size);return s;}
function softMaterial(color,opacity,power){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending,side:THREE.FrontSide,toneMapped:false,uniforms:{tint:{value:new THREE.Color(color)},opacity:{value:opacity},power:{value:power},clock:{value:0}},vertexShader:`varying vec3 N;varying vec3 P;varying vec2 V;void main(){V=uv;vec4 p=modelViewMatrix*vec4(position,1.);P=p.xyz;N=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}`,fragmentShader:`varying vec3 N;varying vec3 P;varying vec2 V;uniform vec3 tint;uniform float opacity,power,clock;void main(){float r=pow(clamp(dot(normalize(N),normalize(-P)),0.,1.),power);float f=.86+.09*sin(clock*34.+V.y*26.)+.05*sin(clock*58.-V.y*17.);float endcap=smoothstep(0.,.045,V.y)*smoothstep(0.,.045,1.-V.y);gl_FragColor=vec4(tint*(.95+.13*f),opacity*r*f*endcap);\n#include <colorspace_fragment>\n}`});}
export function createMarsEyeBeam(parent,{coreRadius=.011,glowRadius=.067,quality='high'}={}){
 const root=new THREE.Group();root.name='Fictional soft emissive twin eye rays';root.visible=false;parent.add(root);const coreMat=new THREE.MeshBasicMaterial({color:0xffe6a1,toneMapped:false}),inner=softMaterial(0xff4a14,.62,1.7),outer=softMaterial(0xff180a,.28,2.4),lines=[],shells=[],veils=[];
 for(let i=0;i<2;i++){for(const [list,m] of [[lines,coreMat],[shells,inner],[veils,outer]]){const q=new THREE.Mesh(tube,m);q.castShadow=false;q.receiveShadow=false;q.frustumCulled=false;root.add(q);list.push(q);}}
 const v=new THREE.Vector3();let low=quality==='low';function setLine(i,start,end){const core=lines[i],len=v.subVectors(end,start).length();if(!core)return;const ok=len>.006;for(const q of [core,shells[i],veils[i]])q.visible=ok;if(!ok)return;v.normalize();for(const [q,r] of [[core,coreRadius],[shells[i],glowRadius*.42],[veils[i],glowRadius]]){q.position.copy(start).lerp(end,.5);q.quaternion.setFromUnitVectors(UP,v);q.scale.set(r,len,r);}veils[i].visible=!low;}
 function setTime(time,reduced=false){inner.uniforms.clock.value=outer.uniforms.clock.value=reduced?0:time;}
 function dispose(){root.removeFromParent();coreMat.dispose();inner.dispose();outer.dispose();}
 function setQuality(q){low=q==='low';for(let i=0;i<veils.length;i++)veils[i].visible=!low&&lines[i].visible;}return {root,lines,setLine,setTime,setQuality,setVisible:v=>{root.visible=!!v;},dispose};
}
