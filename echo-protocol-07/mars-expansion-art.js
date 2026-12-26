import * as T from 'three';

// Original authored scenery for the enlarged fictional Mars survey grounds.
// Every traversable large piece has a matching solid volume. Cosmetic grit,
// seams, cabling and labels do not change navigation between quality presets.
const B=new T.BoxGeometry(1,1,1),C=new T.CylinderGeometry(1,1,1,24),R=new T.TorusGeometry(1,.052,8,36),TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function mesh(root,g,m,x,y,z,w=1,h=1,d=1){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;root.add(o);return o;}
const box=(p,m,x,y,z,w,h,d)=>mesh(p,B,m,x,y,z,w,h,d);
const cyl=(p,m,x,y,z,r,h,d=r)=>mesh(p,C,m,x,y,z,r,h,d);
function geo(seed){
 // Chamfered, irregular sediment caps with a horizontal landing plateau,
 // rough edges and rounded corners. Not a stack of box primitives.
 const contour=[[-.38,-.50],[-.12,-.49],[.14,-.50],[.35,-.48],[.48,-.35],[.50,-.13],[.49,.14],[.46,.36],[.35,.49],[.10,.50],[-.15,.49],[-.37,.47],[-.50,.33],[-.48,.10],[-.50,-.14],[-.47,-.36]];
 const levels=[-.5,-.38,-.22,-.06,.12,.28,.40,.5],N=contour.length,v=[],uv=[],idx=[],colors=[],col=new T.Color(),light=new T.Color(0xe9dbcb),dark=new T.Color(0xb7a18d);
 for(let j=0;j<levels.length;j++)for(let i=0;i<N;i++){
  const [x,z]=contour[i],y=levels[j],w=.025*Math.sin(i*2.7+j*1.9+seed)+.015*Math.sin(i*4.4-j*.85-seed),t=1-.025*Math.cos(j*2.3+seed*.5)+w;
  v.push(clamp(x*t,-.5,.5),y,clamp(z*(t+.018*Math.sin(i+j*3.1)),-.5,.5));uv.push(i/N*4,y+.5);col.copy(dark).lerp(light,.55+.23*Math.sin(j*1.79+i*.21+seed)+.12*Math.cos(i*.9+j*.56));colors.push(col.r,col.g,col.b);
  if(j<levels.length-1){const next=(i+1)%N,k=j*N+i,l=j*N+next;idx.push(k,l,k+N,l,l+N,k+N);}
 }
 // Centre fan vertices for the two planar surfaces; use real world-like
 // cap coordinates rather than wrapping the edge pattern across the top.
 for(const top of [false,true]){const j=top?levels.length-1:0,cap=v.length/3;for(let i=0;i<N;i++){const a=3*(j*N+i),x=v[a],y=v[a+1],z=v[a+2];v.push(x,y,z);uv.push(x*1.7+.5,z*1.7+.5);colors.push(.91,.88,.84);}const c=v.length/3;v.push(0,top?.5:-.5,0);uv.push(.5,.5);colors.push(.93,.90,.86);for(let i=0;i<N;i++){const a=cap+i,b=cap+(i+1)%N;idx.push(c,top?b:a,top?a:b);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function label(root,text,sub,x,y,z,w=2,h=.46,turn=0){
 if(typeof document==='undefined')return;
 const c=document.createElement('canvas');c.width=768;c.height=192;const a=c.getContext('2d');a.fillStyle='#19282d';a.fillRect(0,0,768,192);a.fillStyle='#b17b42';a.fillRect(0,0,12,192);a.strokeStyle='#6c8c8a';a.lineWidth=3;a.strokeRect(21,8,738,176);a.fillStyle='#d5ebe7';a.font='bold 54px monospace';a.textAlign='center';a.textBaseline='middle';a.fillText(text,390,69);a.font='24px monospace';a.fillStyle='#88a6aa';a.fillText(sub,390,140);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const p=mesh(root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}),x,y,z);p.rotation.y=turn;p.castShadow=false;
}
export function createMarsExpansion({root,details,materials:M,addObstacle,metalAreas}){
 const art=new T.Group();art.name='Mars survey terrain & expedition structures';root.add(art);
 const fine=new T.Group();fine.name='High survey seam and instrumentation finish';details.add(fine);fine.visible=false;
 const rock=new T.MeshStandardMaterial({color:0xd9c2ad,roughness:.97,vertexColors:true,side:T.DoubleSide}),shade=new T.MeshStandardMaterial({color:0xbfa28e,roughness:.98,vertexColors:true,side:T.DoubleSide}),cream=new T.MeshStandardMaterial({color:0xe1ccb6,roughness:.94,vertexColors:true,side:T.DoubleSide});
 const cliff=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.98,side:T.DoubleSide});
 const rocks=[rock,shade,cream],forms=[geo(11),geo(27),geo(39),geo(65)];let n=0;
 function solid(m,x,y,z,w,h,d,id,walkable=false,metal=true){const a=box(art,m,x,y,z,w,h,d);addObstacle(x,y,z,w,h,d,id,walkable,metal);return a;}
 function layer(x,z,bottom,w,d,h,id='sandstone-ledge',m=rocks[n%3],yaw=0){
  const a=mesh(art,forms[n++%forms.length],m,x,bottom+h/2,z,w,h,d);a.rotation.y=yaw;
  const quarter=Math.abs(Math.sin(yaw))>.5;addObstacle(x,bottom+h/2,z,quarter?d:w,h,quarter?w:d,id,true,false);
  return a;
 }
 function strata(x,z,bottom,w,d,h,id,yaw=0){
  return layer(x,z,bottom,w,d,h,id,rock,yaw);
 }
 // The safety bounds are behind the actual visible canyon: a continuous
 // irregular layered mesh around the field, not a glass wall or fence.
 // Taller sections face climbable arches; lower saddles elsewhere reveal
 // the far-off mountain ring. Every segment is individually solid.
 function canyon(axis,sign){
  const side=axis==='x',base=side?29.72:25.73,extent=side?28.1:32.05,N=side?53:61;
  const levels=[0,.10,.26,.45,.66,.85,1,.95,.20,0],depth=[-.43,-.21,.13,.38,.72,.95,1.48,3.8,6.6,8.5];
  const verts=[],colors=[],uv=[],indices=[],samples=[],sand=new T.Color(0xe0c1a0),red=new T.Color(0xbd8f73),deep=new T.Color(0xa47761),col=new T.Color();
  for(let i=0;i<=N;i++){
   const u=i/N,ll=-extent+2*extent*u,ripple=.32*Math.sin(ll*.51+sign)+.21*Math.sin(ll*1.12-sign*.8),offset=base+ripple;
   const closeArch=sign>0&&side&&ll>-19&&ll<-5||sign<0&&!side&&ll>-15&&ll<-1;
   let crest=9.15+1.12*Math.sin(ll*.22+sign*.8)+.68*Math.cos(ll*.43-sign)+.37*Math.sin(ll*.91+1.3);
   if(closeArch)crest=Math.max(10.2,crest+1.52);
   else if((side&&sign<0&&ll<-15)||(!side&&sign>0&&ll>9&&ll<19))crest-=.65*Math.exp(-(((ll-(side?-18:14))/4.1)**2));
   crest=Math.max(closeArch?10.2:7.8,crest);samples.push({l:ll,o:offset,h:crest});
   for(let j=0;j<levels.length;j++){
    const t=levels[j],d=depth[j]+.22*Math.sin(ll*.9+j*2.7)+(j>0&&j<7?.26*Math.sin(ll*1.8+j*.9):0),y=crest*t+(j>0&&j<7?.12*Math.sin(ll*.75+j*1.7):0),p=sign*(offset+d),x=side?p:ll,z=side?ll:p;
    verts.push(x,y-.035,z);uv.push(ll/4,y/3.5+d*.19);
    col.copy(deep).lerp(red,.48+.23*Math.sin(ll*.37+j*.74)).lerp(sand,.20+.34*t+.12*Math.sin(j*2.28+ll*.08));colors.push(col.r,col.g,col.b);
    if(i<N&&j<levels.length-1){const k=i*levels.length+j;indices.push(k,k+1,k+levels.length,k+1,k+levels.length+1,k+levels.length);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  mesh(art,g,cliff,0,0,0).name='Natural continuous eroded canyon rim';
  for(let i=0;i<N;i+=3){
   const j=Math.min(N,i+3),part=samples.slice(i,j+1),a=samples[i],b=samples[j],start=Math.min(...part.map(q=>q.o))-.56,end=Math.max(...part.map(q=>q.o))+7.3,center=sign*(start+end)/2,l=(a.l+b.l)/2,h=Math.min(...part.map(q=>q.h))-.30;
   addObstacle(side?center:l,h/2,side?l:center,side?end-start:b.l-a.l+.045,h,side?b.l-a.l+.045:end-start,'mars-canyon-rim',false,false);
  }
 }
 for(const a of ['x','z'])for(const sign of [-1,1])canyon(a,sign);
 // Two naturally eroded stone bridges, with tall actual walk-through gaps.
 // Beam and separate pillars are independently solid, including ceilings.
 function arch(x,z,turn,variant){
  const world=(u,v)=>[x+(turn?v:u),z+(turn?u:v)],path=[];
  for(let i=0;i<5;i++)path.push([-3.06+.045*Math.sin(i*.4),.12+i*.36]);
  for(let i=0;i<=30;i++){const a=Math.PI-i/30*Math.PI;path.push([3.06*Math.cos(a)+.11*Math.sin(a*3+variant),2.03+3.09*Math.sin(a)+.12*Math.sin(a*6)]);}
  for(let i=1;i<=5;i++)path.push([3.06-.045*Math.sin(i*.4),2.03-i*.38]);
  const N=20,verts=[],uv=[],colors=[],indices=[],rings=[],col=new T.Color(),r1=new T.Color(0xb18a70),r2=new T.Color(0xead0b5);
  for(let j=0;j<path.length;j++){
   const [u,y]=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)],du=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(du,dy)||1,nx=dy/L,ny=-du/L,ring=[];
   for(let i=0;i<N;i++){
    const ang=i/N*TAU,w=.13*Math.sin(ang*3+j*.76+variant)+.075*Math.cos(ang*7-j*.55),radius=.99+.17*Math.sin(j*.4+variant)+w,depth=1.27+.14*Math.sin(j*.72)+w;
    const uu=u+nx*Math.cos(ang)*radius,yy=Math.max(-.035,y+ny*Math.cos(ang)*radius),vv=Math.sin(ang)*depth+.10*Math.sin(j*.37),[xx,zz]=world(uu,vv);verts.push(xx,yy,zz);ring.push(new T.Vector3(xx,yy,zz));uv.push(j*.15,i/N*1.45);
    col.copy(r1).lerp(r2,.28+.26*Math.sin(yy*4.1+Math.sin(j*.55)*.65)+.14*Math.sin(ang*4+j*.61));colors.push(col.r,col.g,col.b);
    if(j<path.length-1){const k=j*N+i,l=j*N+(i+1)%N;indices.push(k,l,k+N,l,l+N,k+N);}
   }rings.push(ring);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();mesh(art,g,rock,0,0,0).name='Eroded sandstone arch';
  // Match each small visible arc section, rather than blocking its open gap.
  for(let j=0;j<rings.length-1;j+=2){const all=rings.slice(j,Math.min(j+3,rings.length)).flat(),b=new T.Box3().setFromPoints(all),q=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3());addObstacle(q.x,q.y,q.z,d.x,d.y,d.z,'erosion-arch',false,false);}
  for(const s of [-1,1]){const [rx,rz]=world(s*3.56,.36);strata(rx,rz,0,2.4,2.45,.70,'arch-scree',turn?Math.PI/2:0);}
 }
 arch(-8.1,-21.0,false,1);arch(23.4,-12.1,true,-1);
 // Step-up escarpments: exposed stratified ledges spaced for the suit's
 // slow assisted outdoor jump; surface collision tops match true mesh tops.
 strata(-23.3,7.0,0,7.9,7.0,.62,'survey-rock-step');
 strata(-24.4,6.35,.62,5.7,5.75,1.13,'survey-rock-step');
 strata(-25.8,5.5,1.75,3.1,4.1,1.15,'survey-rock-step');
 strata(-26.1,4.8,2.9,2.3,2.65,1.0,'survey-rock-step');
 strata(-24.6,-7.5,0,5.4,3.65,.85,'rock-shelter');strata(-25.4,-7.7,.85,3.5,3.2,1.12,'rock-shelter');
 strata(-11.0,6.2,0,3.2,2.5,.64,'stone-cover');strata(-11.65,6.15,.64,1.9,2.09,.75,'stone-cover');
 strata(-6,-9.6,0,3.8,2.6,.73,'stone-cover');strata(-6.6,-9.85,.73,2.1,1.78,.63,'stone-cover');
 strata(7.7,-17.9,0,4.1,3.5,.95,'stone-cover');strata(8.35,-18.4,.95,2.9,2.4,.64,'stone-cover');
 strata(18.9,20.2,0,3.5,2.7,.81,'stone-cover');strata(18.5,20.2,.81,2.25,2.12,.8,'stone-cover');
 // Different exposed modules replace anonymous cargo boxes: a round core
 // sample store, environmental monitoring station and abandoned rover.
 function equipmentRound(x,z,r,h,code){
  const foot=.19;solid(M.rib,x,foot/2,z,r*2.30,foot,r*2.30,'sampling-platform',true);
  cyl(art,M.paper,x,foot+h*.47,z,r,h*.94);addObstacle(x,foot+h*.47,z,r*1.94,h*.94,r*1.94,'sample-capsule',true,true);
  cyl(art,M.dark,x,foot+h*.94+.075,z,r*1.01,.15);addObstacle(x,foot+h*.94+.075,z,r*2.02,.15,r*2.02,'sample-lid',true,true);
  for(let i=0;i<8;i++){const a=i/8*TAU,xx=x+Math.sin(a)*r*.985,zz=z+Math.cos(a)*r*.985;const rib=box(art,i%2?M.rib:M.rust,xx,foot+h*.47,zz,.085,h*.80,.13);rib.rotation.y=a;}
  box(art,M.dark,x,foot+h*.48,z+r+.055,r*1.41,.57,.10);box(art,M.cyan,x,foot+h*.72,z+r+.12,r*1.20,.055,.05);label(art,code,'SAMPLE VAULT',x,foot+h*.48,z+r+.112,r*1.38,.35);
  for(let j=0;j<4;j++){const a=j*Math.PI/2+.5;const xx=x+Math.sin(a)*r*.70,zz=z+Math.cos(a)*r*.7;cyl(fine,M.rust,xx,foot+h*.94+.172,zz,.06,.044);}
 }
 equipmentRound(10.3,6.2,.98,1.17,'CORE 04');equipmentRound(-18.9,-11.8,1.13,1.30,'ARES 02');
 // Low profile wheeled survey carrier: rugged frame, rounded wheel fenders,
 // deck and scientific camera mast. Distinct from a rectangular loot crate.
 function rover(x,z){
  solid(M.rib,x,.62,z,3.36,.74,2.55,'survey-rover',true);
  solid(M.paper,x,1.12,z,2.78,.40,2.08,'survey-rover-deck',true);
  box(art,M.dark,x,1.345,z,2.36,.05,1.82);
  for(const s of [-1,1])for(const offset of [-.83,.83]){
   const xx=x+s*1.65,zz=z+offset;
   const wheel=cyl(art,M.black,xx,.48,zz,.46,.48);wheel.rotation.z=Math.PI/2;
   addObstacle(xx,.48,zz,.52,.92,.92,'survey-rover-wheel',true,true);
   const hub=cyl(art,M.rib,xx+s*.251,.48,zz,.25,.07);hub.rotation.z=Math.PI/2;
   for(let j=0;j<10;j++){const a=j/10*TAU;const t=box(fine,M.rib,xx,.48+Math.sin(a)*.456,zz+Math.cos(a)*.456,.42,.055,.095);t.rotation.x=-a;}
  }
  solid(M.dark,x-.60,1.64,z-.48,.26,.68,.26,'survey-rover-mast');
  solid(M.shell,x-.60,2.01,z-.48,.75,.32,.61,'survey-rover-sensor');box(art,M.blue,x-.60,2.04,z-.145,.47,.12,.041);
  box(art,M.amber,x,1.23,z+1.064,1.75,.065,.044);label(art,'PATHFINDER 3','SURVEY VEHICLE',x,.79,z+1.283,2.30,.36);
  for(let i=0;i<5;i++)box(fine,M.rib,x-.90+i*.45,1.39,z,.18,.04,1.30);
  cyl(fine,M.dark,x+.72,1.51,z-.22,.19,.25);
 }
 rover(18.2,11.4);rover(6.6,-9.8);
 // Raised walkable observation platform and stepped utility terraces on the
 // east, with exposed legs/rails and safety lights. Leave the west approach
 // and each next tier open so the route never requires a double jump.
 function platform(x,z,bottom,w,d,h,id,rail=false){
  const t=bottom+h;
  solid(M.rib,x,bottom+h/2,z,w,h,d,id,true);box(art,M.deck,x,t-.005,z,w*.985,.035,d*.98);
  for(const s of [-1,1]){
   box(art,M.rust,x+s*w*.493,bottom+h*.46,z,.055,Math.min(h*.6,.22),d*.9);
   box(art,M.dark,x,bottom+h*.58,z+s*d*.498,w*.9,Math.min(h*.64,.30),.058);
   for(let j=0;j<Math.ceil(w/.6);j++){const xx=x-w*.46+j*.6;if(xx<x+w*.46)box(art,M.paper,xx,t-.003,z+s*d*.454,.24,.023,.14);}
  }
  for(let i=0;i<Math.floor(d/.53);i++)box(fine,M.rib,x,t+.018,z-d*.42+i*.53,w*.77,.012,.02);
  if(rail){const rx=x+w*.45;for(const zz of [z-d*.43,z,z+d*.43])solid(M.dark,rx,t+.46,zz,.10,.92,.10,'observation-rail');solid(M.rib,rx,t+.88,z,.11,.11,d*.86,'observation-rail');box(art,M.amber,rx-.067,t+.785,z,.034,.05,d*.75);}
  metalAreas.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});return t;
 }
 platform(24.4,5.6,0,8.0,6.3,.57,'survey-platform-low');
 platform(26.0,4.85,.57,4.8,4.8,1.13,'survey-platform-mid');
 const top=platform(27.1,4.05,1.70,2.6,3.2,1.13,'survey-platform-high',true);
 label(art,'OBSERVATION 05','GEOLOGY / EAST RIDGE',27.05,top-.25,5.685,2.18,.40);
 // A distinctive science station behind the north arch; an open side path
 // stays clear and the equipment has separate solid chassis and supports.
 solid(M.rib,3.8,.22,-23.3,5.8,.44,3.4,'survey-station-deck',true);
 for(const s of [-1,1])solid(M.dark,3.8+s*1.92,1.57,-23.3,.23,2.70,.24,'weather-gantry');
 solid(M.paper,3.8,2.96,-23.3,4.18,.16,.31,'weather-gantry-header');
 for(const s of [-1,1]){box(art,M.cyan,3.8+s*1.12,2.91,-23.12,1.27,.045,.045);}
 solid(M.paper,3.8,1.05,-24.39,3.56,1.22,.68,'weather-console',true);
 box(art,M.dark,3.8,1.34,-24.03,3.1,.33,.06);for(let i=0;i<4;i++){box(art,M.blue,2.6+i*.77,1.36,-23.984,.64,.20,.034);}
 label(art,'METEO ARRAY','REMOTE MONITORING',3.8,1.0,-23.995,2.55,.29);
 cyl(art,M.rib,3.8,3.49,-23.3,.085,1.06);addObstacle(3.8,3.49,-23.3,.19,1.06,.19,'weather-mast',false,true);
 const ring=mesh(art,R,M.rib,3.8,4.06,-23.3,.61,.61,.61);ring.rotation.x=Math.PI/2;
 // A little ground route information, not an intrusive arrow overlay.
 for(const [x,z,title,sub] of [[-19.4,4.0,'WEST RIDGE','GEOLOGY'],[20.1,7.8,'EAST TERRACE','OBSERVATION'],[-3.4,-16.8,'NORTH SITE','REMOTE SENSORS']]){
  solid(M.dark,x,.665,z,.18,1.33,.19,'route-marker');solid(M.rib,x,1.55,z,1.30,.47,.12,'route-marker-sign');label(art,title,sub,x,1.55,z+.064,1.24,.42);
 }
 // Static pieces with the same geometry/material are batched by preset.
 // Keep actual collision volumes independent and avoid hundreds of draw calls.
 function batchStatic(parent){const lists=new Map();for(const o of parent.children){if(!o.isMesh||!o.castShadow||o.material?.transparent)continue;const key=o.geometry.uuid+':'+o.material.uuid;const a=lists.get(key)||[];a.push(o);lists.set(key,a);}for(const a of lists.values()){if(a.length<3)continue;const first=a[0],inst=new T.InstancedMesh(first.geometry,first.material,a.length);inst.name='Batched static Mars survey pieces';for(let i=0;i<a.length;i++){a[i].updateMatrix();inst.setMatrixAt(i,a[i].matrix);parent.remove(a[i]);}inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();inst.castShadow=inst.receiveShadow=true;parent.add(inst);}}
 batchStatic(art);batchStatic(fine);
 return {root:art,fine,rockMaterials:[...rocks,cliff],setHigh(high){fine.visible=!!high;}};
}
