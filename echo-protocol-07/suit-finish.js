import * as THREE from 'three';

// Shared original astronaut clothing finish. Small tileable grayscale artwork,
// matte technical textile and leather/rubber pads, never a metallic glove.
// Each consumer gets its own material palette (safe to dispose independently),
// sharing only two immutable texture maps. No per-frame work.
let sharedMaps;
function grainTexture(weave){
 const N=64,data=new Uint8Array(N*N*4);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=(y*N+x)*4,h=((Math.imul(x+13,73856093)^Math.imul(y+71,19349663))>>>8)&255;
  const yarn=weave?((x+y)%4<2?9:-6)+((x-y+N)%4<2?7:-5):0;
  const fine=weave?.6:1.0,noise=(h/255-.5)*(weave?13:24);
  const c=Math.max(175,Math.min(245,219+yarn+noise+fine*4*Math.sin(x*2.7+y*1.35)));
  data.set([c,c,c,255],i);
 }
 const t=new THREE.DataTexture(data,N,N,THREE.RGBAFormat);t.name=weave?'ECHO original woven suit textile':'ECHO original leather grain';t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function getSuitMaterials(){
 if(!sharedMaps)sharedMaps={weave:grainTexture(true),grain:grainTexture(false)};
 const {weave,grain}=sharedMaps;
 // First-person cloth passes unusually close to emissive arena lamps. Keep
 // the complete standard PBR diffuse/specular/shadows, then roll off only
 // overexposed garment highlights. This material-local color grade keeps the
 // dark uniform distinguishable from skin without changing any world lights.
 const mat=(name,color,roughness,map=null,neutralizeWarm=true)=>{
  const m=new THREE.MeshStandardMaterial({color,roughness,metalness:0,map});m.name='ECHO suit '+name;
  m.customProgramCacheKey=()=>neutralizeWarm?'echo-astronaut-textile-rolloff-v2':'echo-astronaut-trim-rolloff-v2';
  m.onBeforeCompile=shader=>{
   const anchor='#include <opaque_fragment>';
   shader.fragmentShader=shader.fragmentShader.replace(anchor,`
    float echoSuitPeak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
    ${neutralizeWarm?`float echoSuitWarm=smoothstep(.035,.22,outgoingLight.r-outgoingLight.b)*smoothstep(.07,.38,echoSuitPeak);
     float echoSuitLum=dot(outgoingLight,vec3(.2126,.7152,.0722));
     outgoingLight=mix(outgoingLight,echoSuitLum*vec3(.70,.93,1.12),echoSuitWarm*.84);`:''}
    echoSuitPeak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
    float echoSuitOver=max(0.,echoSuitPeak-.045);
    float echoSuitSoft=.045+echoSuitOver/(1.+echoSuitOver/.073);
    outgoingLight*=min(1.,echoSuitSoft/max(.00001,echoSuitPeak));
    #include <opaque_fragment>
   `);
  };
  return m;
 };
 const fabric=mat('woven charcoal slate',0x394550,.93,weave),fabricDark=mat('dark woven seams',0x242d36,.97,weave),leather=mat('matte padded glove',0x29343e,.87,grain),leatherDark=mat('dark flexible leather',0x1d2730,.92,grain),padded=mat('soft reinforced padding',0x3d4b56,.87,grain),seam=mat('subdued stitched seam',0x414d56,.98),rubber=mat('flexible wrist gasket',0x1b242c,.96,grain),cuffTrim=mat('muted utility cuff trim',0x535f65,.83),accent=mat('tiny muted utility accent',0x73424b,.91,null,false);
 return Object.freeze({fabric,fabricDark,leather,leatherDark,padded,seam,rubber,cuffTrim,accent,glove:leather,palm:leatherDark,knuckle:padded,cuff:rubber});
}
