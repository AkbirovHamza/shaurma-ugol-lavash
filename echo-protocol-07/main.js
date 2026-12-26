import * as THREE from 'three';
import {createArena,SPAWN} from './arena.js';
import {Player} from './player.js';
import {Weapon} from './weapon.js';
import {Blade} from './blade.js';
import {Ultimate} from './ultimate.js';
import {Finale} from './finale.js';
import {CrosshairPanel} from './crosshair.js';
import {ShieldVisual} from './shield-visual.js';
import {Robots,SLAM_RADIUS,SLAM_CLEARANCE} from './robots.js';
import {Waves} from './waves.js';
import {Screen} from './screen.js';
import {FX} from './audio.js';
import {Footsteps} from './footsteps.js';
import {ViewObstruction} from './view-obstruction.js';
import {clampCameraEye} from './camera-clearance.js';
import {ChapterTwo} from './chapter-two.js';
import {MarsTransfer} from './mars-transfer.js';
import {PlasmaBlaster,PLASMA_PICKUP} from './plasma-blaster.js';
import {SeleneMedical} from './selene-medical.js';
import {MarsMonsters,prepareMarsMonsterArtStep} from './mars-monsters.js';
import {MarsBoss,MARS_BOSS_CONFIG,prepareMarsBossArtStep} from './mars-boss.js';
import {MarsFinale} from './mars-finale.js';
import {CampaignCheckpointMenu,readMarsCheckpoint,saveMarsCheckpoint} from './campaign-checkpoint.js';
import {QUALITY_PROFILES,qualityScale,bestRecordKey} from './settings.js';
const screen=new Screen(),world=document.getElementById('world'),audio=new FX();
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
let renderScale=qualityScale(screen.quality,window.devicePixelRatio||1);
renderer.setPixelRatio(renderScale);renderer.setSize(world.clientWidth,world.clientHeight);
renderer.shadowMap.enabled=QUALITY_PROFILES[screen.quality].shadows;renderer.shadowMap.type=QUALITY_PROFILES[screen.quality].soft?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;renderer.outputColorSpace=THREE.SRGBColorSpace;
world.append(renderer.domElement);
const canvas=renderer.domElement;canvas.tabIndex=0;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(72,world.clientWidth/world.clientHeight,.045,330),arena=createArena(scene,{onVisualReady:()=>{dirty=true;renderer.shadowMap.needsUpdate=true;}});
scene.add(camera);
const player=new Player(camera,arena),footsteps=new Footsteps(arena,audio);
let state='start',elapsed=0,last=performance.now(),gameTime=0,score=0,fps=0,dirty=true,hudTimer=0,qualityTime=0,frames=0,frameSeconds=0,lockRequested=false,cameraShake=0,equipped='pistols',equipmentSwitch=null,shieldPresentation=0,planetTime=0,planetFrame=0,airlockHint='',storyStage=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const weapon=new Weapon(camera,scene,arena,{
 onFloorImpact:(kind,distance)=>audio.surfaceImpact(kind,distance),onShot:()=>audio.play('shot'),onHit:()=>{screen.hit();audio.play('hit');},onEmpty:()=>{audio.play('empty');screen.hint('Нажмите R, чтобы зарядить обе энергокамеры.');},reducedMotion:()=>reduce.matches
});
function applyPlayerDamage(n){if(state!=='playing'||player.health<=0)return;const outcome=player.hurt(n);if(outcome==='shield'){screen.absorbed();shieldVisual.impact();audio.play('shield-hit');}else{screen.damage();audio.play('damage');if(player.health===0)end(false);}}
const robots=new Robots(scene,arena,{
 onKill:u=>{score+=u.type==='boss'?1000:100;screen.hit();audio.play('robot-down');saveBest();if(u.type==='boss')cancelEquipment();},
 onDamage:applyPlayerDamage,
 onTelegraph:text=>{screen.hint(text);if(!/^(ЩИТ ПОГЛОТИЛ УДАР|УДАР БОССА|УКЛОНЕНИЕ ·)/.test(text))audio.play('grab');},
 onShot:()=>audio.play('enemy'),
 onGrab:grab=>{if(grab){screen.hint('ЗАХВАТ — щупальце удерживает модуль');audio.play('grab');}else screen.hint('');},
 onSlam:dist=>{audio.play('slam');const quakeRange=SLAM_RADIUS*2.15;if(!reduce.matches&&dist<quakeRange)cameraShake=Math.max(cameraShake,.73*(1-dist/quakeRange));},reducedMotion:()=>reduce.matches
});
const shieldVisual=new ShieldVisual(camera,scene,{reducedMotion:()=>reduce.matches});
const blade=new Blade(camera,scene,arena,{onHit:()=>{screen.hit();audio.play('hit');},onSwing:n=>audio.play(n===3?'blade-combo':'blade'),onContact:(kind,distance)=>audio.surfaceImpact?.(kind,distance),reducedMotion:()=>reduce.matches});
// Identity presentation parent only: individual roots still carry the game
// equipment's draw/holster state. The Q sequence masks this whole visual
// layer rather than creating duplicate hands or mutating logical visibility.
const equipmentView=new THREE.Group();equipmentView.name='ECHO ordinary equipment presentation';camera.add(equipmentView);equipmentView.add(weapon.root,blade.root);
const ultimate=new Ultimate(scene,camera,arena,{getPlayer:()=>player,onSelfDamage:applyPlayerDamage,getTargets:()=>robots.units,raycastTarget:(o,dir,max)=>robots.raycast(o,dir,max),onHit:(target,amount)=>robots.hit(target,amount),onActivate:()=>{audio.play('ultimate-start');screen.hint('СОЛНЕЧНЫЙ ИМПУЛЬС');},onBurst:({hits}={})=>{audio.play('ultimate-burst');if(hits?.length>0)screen.hit();},reducedMotion:()=>reduce.matches});
const finale=new Finale(camera,scene,arena,{onHint:text=>screen.hint(text),onVictory:()=>{if(!beginChapterTwo())end(true);},onPulse:()=>audio.play('sky-pulse'),onSkyFrame:()=>{if(typeof arena.triggerPlanetSplit!=='function')return null;audio.play('sky-impact');arena.triggerPlanetSplit({reducedMotion:reduce.matches,camera});return arena.planetCenter?.()||arena.planetVisualTarget?.()||null;},reducedMotion:()=>reduce.matches});
const foreground=new ViewObstruction(camera,scene,arena,{
 roots:[equipmentView,shieldVisual.root,finale.heldRoot],
 hasView:()=>!arena.airlock.busy&&(equipmentView.visible&&(weapon.root.visible||blade.root.visible)||shieldVisual.root.visible||finale.heldRoot.visible),
 reducedMotion:()=>reduce.matches
});
const crosshairPanel=new CrosshairPanel(scene,arena,{onSelect:style=>screen.setCrosshair(style)});
screen.setCrosshair(crosshairPanel.style);
document.getElementById('crosshairChoice').addEventListener('change',e=>crosshairPanel.setStyle(e.target.value));
// Cosmetic board competes with the existing ordinary game ray for the nearest
// visible intersection. No board target can alter robot health or score.
const pistolTargets={raycast(origin,dir,max){const bot=robots.raycast(origin,dir,max),panel=crosshairPanel.raycast(origin,dir,max);return panel&&(!bot||panel.distance<bot.distance)?panel:bot;},hit(u){if(!crosshairPanel.hit(u))robots.hit(u);}};
const flow=new Waves(robots,screen,{onWin:beginFinale,onWave:()=>audio.play('wave')});
// Story is separate from the strict Challenge wave loop. Later scenes share
// only the actual Player, camera, selected visual quality and campaign score.
const transition=document.getElementById('storyTransition'),storyCaption=document.getElementById('storyCaption'),chapterTwoTitle=document.getElementById('chapterTwoTitle');
const setStoryFade=a=>{transition.style.opacity=String(Math.max(0,Math.min(1,a)));dirty=true;};
let chapterInstruction='',storyWeaponNoticeTime=0,marsMonsters=null,marsWaveStarted=false,marsMessage='',marsMessageTime=0,marsRunCheckpoint=null,marsBoss=null,marsBossStarted=false,marsBossDefeated=false,marsBossRetry=0,marsFinale=null;
const chapterTwo=new ChapterTwo({scene,camera,arena,player,reducedMotion:()=>reduce.matches,onFade:setStoryFade,onPhase:()=>{syncStoryPresentation();dirty=true;},onHint:text=>{chapterInstruction=text;screen.hint(text);},onAwake:()=>footsteps.reset(),onBoard:beginMarsTransfer,onHatch:phase=>{if(phase==='opening')audio.play('airlock-unlock');else audio.play('airlock-latch');renderer.shadowMap.needsUpdate=true;dirty=true;},onLaunchPress:()=>{audio.play('airlock-key');audio.play('airlock-unlock');}});
const marsTransfer=new MarsTransfer({camera,reducedMotion:()=>reduce.matches,onFade:setStoryFade,onPhase:()=>{syncStoryPresentation();renderer.shadowMap.needsUpdate=true;dirty=true;},onArrive:arriveMars});
let marsWarmJob=null;
function queueMarsWarmup(){
 if(marsWarmJob!==null||marsTransfer.active)return;
 const allowed=()=>storyStage==='moon'||(state==='start'&&screen.mode==='campaign'&&Boolean(readMarsCheckpoint()));
 const next=()=>{marsWarmJob=null;if(!allowed()||marsTransfer.active||document.hidden)return;try{if(!marsTransfer.prepareStep())schedule();}catch(e){console.warn('Echo background preparation postponed',e?.message||'unknown');}};
 const schedule=()=>{marsWarmJob=typeof requestIdleCallback==='function'?requestIdleCallback(next,{timeout:350}):setTimeout(next,55);};
 if(allowed())schedule();
}

// Prepare the same creature material/geometry caches in small idle slices.
// A forced timeout is allowed only during an existing menu/cinematic lock;
// walking and combat use true browser idle time, never an added timer stall.
let marsArtWarmJob=null,marsNavWarmController=null,marsNavWarmReady=false;
const marsReadyArtTiers=new Set();
function queueMarsArtWarmup(){
 if(marsArtWarmJob!==null||screen.mode!=='campaign')return;
 const allowed=()=>screen.mode==='campaign'&&(storyStage==='moon'||storyStage==='mars'||(state==='start'&&Boolean(readMarsCheckpoint())));
 const controlled=()=>state==='start'||state==='pause'||storyStage==='moon'&&!chapterTwo.canMove||storyStage==='mars'&&(marsTransfer.cinematic||marsTransfer.airlockBusy);
 const next=deadline=>{
  marsArtWarmJob=null;if(!allowed()||document.hidden||state==='end')return;
  const quiet=controlled(),remaining=typeof deadline?.timeRemaining==='function'?deadline.timeRemaining():quiet?8:0;
  if(!quiet&&remaining<3){schedule();return;}
  const tier=screen.quality==='high'?'high':screen.quality==='low'?'low':'medium';
  if(marsNavWarmController!==marsMonsters){marsNavWarmController=marsMonsters;marsNavWarmReady=false;}
  try{
   if(!prepareMarsMonsterArtStep(tier)){schedule();return;}
   if(marsMonsters&&!marsWaveStarted&&!marsNavWarmReady){marsNavWarmReady=marsMonsters.prepareNavigationStep?.()??true;if(!marsNavWarmReady){schedule();return;}}
   if(!marsReadyArtTiers.has(tier)){if(!prepareMarsBossArtStep(tier,quiet?8:Math.min(6,remaining-1))){schedule();return;}marsReadyArtTiers.add(tier);}
  }catch(error){console.warn('Echo creature art preparation postponed',error?.message||'unknown');}
 };
 const schedule=()=>{if(!allowed()||document.hidden||state==='end')return;if(typeof requestIdleCallback==='function')marsArtWarmJob=controlled()?requestIdleCallback(next,{timeout:150}):requestIdleCallback(next);else if(controlled())marsArtWarmJob=setTimeout(()=>next(null),30);};
 schedule();
}
const plasma=new PlasmaBlaster({scene,camera,world:chapterTwo.world,reducedMotion:()=>reduce.matches,onCast:()=>audio.play('mpulse-'+(plasma.shotMode==='dual'?'dual':plasma.shotMode==='ultimate'?'ultimate':'single')),onInspect:()=>audio.play('inspect'),onReload:()=>audio.play('mpulse-reload'),onEmpty:()=>audio.play('mpulse-empty'),onImpact:()=>audio.play('mpulse-impact'),raycastTarget:(o,d,max)=>{const a=marsMonsters?.raycast(o,d,max),b=marsBoss?.raycast(o,d,max);return b&&(!a||b.distance<a.distance)?b:a||null;},getTargets:()=>[...(marsMonsters?.units||[]),...(marsBoss?.units||[])],onHit:(target,amount)=>marsBoss?.units.includes(target)?marsBoss.hit(target,amount):marsMonsters?.hit(target,amount),onDeactivate:target=>marsBoss?.units.includes(target)?marsBoss.hit(target,MARS_BOSS_CONFIG.ultimateDamage):marsMonsters?.hit(target,Math.max(1,target.hp||1))});
const medical=new SeleneMedical(chapterTwo.world,{reducedMotion:()=>reduce.matches,onUse:()=>{audio.play('medical-use');renderer.shadowMap.needsUpdate=true;dirty=true;storyHud();}});
function lunarPickup(){const p=player.position,med=medical.near(p,chapterTwo.canMove),res=plasma.near(p);if(med&&(!res||medical.distance(p)<Math.hypot(p.x-PLASMA_PICKUP.x,p.z-PLASMA_PICKUP.z)))return 'medical';return res?'plasma':null;}
const plasmaHud=document.getElementById('plasmaHud'),plasmaMode=document.getElementById('plasmaMode'),plasmaStatus=document.getElementById('plasmaStatus'),plasmaAmmo=document.getElementById('plasmaAmmo'),plasmaUltimate=document.getElementById('plasmaUltimate'),plasmaUltState=document.getElementById('plasmaUltState'),plasmaUltFill=document.getElementById('plasmaUltFill');
const checkpointMenu=new CampaignCheckpointMenu({mode:()=>screen.mode,isReady:()=>state==='start'&&!document.getElementById('startBtn').disabled&&!screen.useMobile,onResume:resumeMarsCheckpoint});
function isStoryCinematic(){return storyStage==='moon'?!chapterTwo.canMove:storyStage==='mars'&&marsTransfer.cinematic;}
// Existing chosen crosshair remains authoritative. Its outer progress arc
// reflects only the actual held ultimate state, never a separate timer.
const chargeReticle=document.getElementById('crosshair'),chargeReticleArc=document.getElementById('plasmaChargeArc');
function syncPlasmaChargeReticle(){const active=state==='playing'&&storyStage==='mars'&&player.health>0&&plasma.visible&&plasma.mode==='capsule'&&plasma.charging&&!plasma.inspecting&&!plasma.shieldBlocked&&!marsTransfer.airlockBusy&&!marsFinale?.transforming;const progress=active?Math.max(0,Math.min(1,plasma.chargeTime/3)):0,offset=(100*(1-progress)).toFixed(2);chargeReticle.classList.toggle('plasma-charge-active',active);if(chargeReticleArc.getAttribute('stroke-dashoffset')!==offset)chargeReticleArc.setAttribute('stroke-dashoffset',offset);}
function syncPlasmaPresentation(){const stage=storyStage,target=stage==='mars'?(marsTransfer.scene||scene):scene,allowed=state==='playing'&&(stage==='moon'?chapterTwo.canMove:stage==='mars'&&marsTransfer.canMove&&!marsFinale?.transforming);plasma.setShieldBlocked(stage==='mars'&&shieldVisual.active);plasma.setContext(stage,target,player.arena,allowed);screen.hud.classList.toggle('story-plasma',plasma.visible);plasmaHud.hidden=!plasma.visible;syncPlasmaChargeReticle();}
// The centered chapter card runs on the existing wake clock. No timer,
 // player movement, camera pose, checkpoint or story sequence is changed.
function syncChapterTwoTitle(){
 const wake=storyStage==='moon'&&chapterTwo.phase==='wake',t=chapterTwo.elapsed,active=wake&&(reduce.matches||t<2.75),clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);};
 chapterTwoTitle.hidden=!active;chapterTwoTitle.style.opacity=String(active?(reduce.matches?1:ease(t/.27)*(1-ease((t-2.05)/.70))):0);
}
function syncStoryPresentation(){syncPlasmaPresentation();syncChapterTwoTitle();const active=Boolean(storyStage),cinematic=active&&isStoryCinematic();screen.hud.classList.toggle('story-unarmed',active);screen.hud.classList.toggle('story-mars',storyStage==='mars');screen.hud.classList.toggle('story-mars-boss',storyStage==='mars'&&marsBossStarted);screen.hud.classList.toggle('story-cinematic',cinematic);if(active)screen.hud.classList.toggle('airlock-cinematic',storyStage==='mars'&&marsTransfer.airlockBusy);storyCaption.hidden=!cinematic||storyStage==='moon'&&chapterTwo.phase==='wake';storyCaption.textContent=storyStage==='moon'?'ГЛАВА II · СЕЛЕНА':storyStage==='mars'?'ГЛАВА II · ПЕРЕЛЁТ НА МАРС':'';document.querySelector('.wave-info small').textContent=active?'ГЛАВА':'ЦИКЛ БАЗЫ';}
function hideChapterWeapons(){cancelEquipment();equipmentView.visible=false;shieldVisual.reset();ultimate.reset();finale.reset();weapon.clearInput();blade.clearInput();player.clearInput();player.grabbed=false;player.shieldRemaining=0;cameraShake=0;}
function resetStory(){audio.stopMarsSounds?.();marsFinale?.dispose();marsFinale=null;marsBoss?.dispose();marsBoss=null;marsBossStarted=marsBossDefeated=false;marsBossRetry=0;marsMonsters?.dispose();marsMonsters=null;marsWaveStarted=false;marsMessage='';marsMessageTime=0;marsRunCheckpoint=null;plasma.reset();medical.reset();screen.hud.classList.remove('medical-heal');chapterInstruction='';storyWeaponNoticeTime=0;if(marsTransfer.active)marsTransfer.reset();if(chapterTwo.active)chapterTwo.reset();storyStage=null;scene.add(camera);player.arena=arena;footsteps.arena=arena;setStoryFade(0);syncStoryPresentation();}
function beginChapterTwo(){if(state!=='playing'||screen.mode!=='campaign'||storyStage)return false;saveBest();hideChapterWeapons();robots.reset(player);footsteps.reset();screen.reset();camera.fov=72;camera.updateProjectionMatrix();storyStage='moon';chapterTwo.world.setQuality(screen.quality);marsTransfer.setQuality(screen.quality);if(!chapterTwo.begin({mode:'campaign'})){storyStage=null;syncStoryPresentation();return false;}audio.queueFinalePrewarm?.('encounter');const warmMedical=()=>{if(storyStage==='moon'&&!medical.used)audio.prewarm?.('medical-use');};if(typeof requestIdleCallback==='function')requestIdleCallback(warmMedical,{timeout:850});else setTimeout(warmMedical,0);syncStoryPresentation();queueMarsWarmup();queueMarsArtWarmup();dirty=true;return true;}
function beginMarsTransfer(info){if(storyStage!=='moon'||screen.mode!=='campaign')return false;storyWeaponNoticeTime=0;audio.stopMarsSounds?.();hideChapterWeapons();footsteps.reset();screen.reset();storyStage='mars';try{marsTransfer.setQuality(screen.quality);if(!marsTransfer.begin(info))throw Error('Transfer already active');queueMarsArtWarmup();syncStoryPresentation();dirty=true;return true;}catch(error){marsTransfer.reset();storyStage='moon';chapterTwo.phase='explore';chapterTwo.boarded=false;player.syncCamera(0);setStoryFade(0);syncStoryPresentation();screen.hint('Транспорт не готов. Нажмите E ещё раз.');console.error('Echo transfer:',error?.message||'unknown');return false;}}
function marsFoley(kind,u,stepSide=0){const dx=u.position.x-player.position.x,dz=u.position.z-player.position.z,dist=Math.hypot(dx,dz),pan=dist>0?Math.max(-1,Math.min(1,(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/dist)):0;audio.marsEvent?.(kind,{size:u.kind,distance:dist,side:Math.max(-1,Math.min(1,pan+stepSide*.09))});}
function marsNotice(text,time=2.2){marsMessage=text;marsMessageTime=Math.max(0,time);}
// Mars has a separate, deliberately finite trial encounter. All spawn points
// are validated against the *current* arena, including enlarged terrain.
function prepareMarsMonsters(info){
 marsMonsters?.dispose();marsWaveStarted=false;
 marsMonsters=new MarsMonsters(info.scene,info.arena,{quality:screen.quality,limit:12,reducedMotion:()=>reduce.matches,onDamage:(amount,u,kind)=>{if(storyStage==='mars'&&marsWaveStarted)applyPlayerDamage(amount);},onHit:u=>{screen.hit();marsFoley('hit',u);},onAction:(u,kind)=>marsFoley(kind,u),onStep:(u,side)=>marsFoley('move',u,side),onKill:u=>{score+=({small:100,medium:150,large:250})[u.kind]||100;screen.hit();marsFoley('shutdown',u);saveBest();if(marsMonsters?.aliveCount===0)marsNotice('МАРС · ВОЛНА ОТРАЖЕНА',2.2);},onTelegraph:(u,kind)=>{if(kind==='laser'){marsFoley('laser-charge',u);marsNotice('ОПАСНОСТЬ · СУЩЕСТВО ЗАРЯЖАЕТ ЛУЧ',.78);}else if(kind==='orb'){marsFoley('orb-charge',u);marsNotice('ВНИМАНИЕ · СУЩЕСТВО ЗАРЯЖАЕТ СФЕРУ',.75);}}});
}
function prepareMarsBoss(info){
 marsFinale?.dispose();marsFinale=null;marsBoss?.dispose();marsBossStarted=marsBossDefeated=false;marsBossRetry=0;
 marsBoss=new MarsBoss(info.scene,info.arena,{difficulty:screen.difficulty,quality:screen.quality,reducedMotion:()=>reduce.matches,onDamage:(amount,u,kind)=>{if(storyStage==='mars'&&marsBossStarted)applyPlayerDamage(amount);},onHit:u=>{screen.hit();marsFoley('hit',u);},onAction:(u,kind)=>marsFoley(kind,u),onStep:(u,side)=>marsFoley('move',u,side),onKill:u=>{if(marsBossDefeated)return;marsBossDefeated=true;score+=1000;screen.hit();marsFoley('shutdown',u);saveBest();marsNotice('МАРСИАНСКИЙ СТРАЖ ПОВЕРЖЕН',4);marsFinale?.begin(u,marsBoss);},onTelegraph:(u,kind)=>{if(kind==='laser'||kind==='orb')marsFoley(kind+'-charge',u);marsNotice(kind==='laser'?'СТРАЖ · ЗАРЯЖАЕТ ЛУЧ':kind==='orb'?'СТРАЖ · ЗАРЯЖАЕТ СФЕРУ':'СТРАЖ · ГОТОВИТ ВЗМАХ',1.0);}});
 marsFinale=new MarsFinale({camera,scene:info.scene,arena:info.arena,quality:screen.quality,dropModel:()=>plasma.held.root,reducedMotion:()=>reduce.matches,onCue:(key,u)=>{if(key==='ignite')audio.play('ultimate-start');else if(key==='pillar')audio.play('sky-pulse');else if(key==='burst')audio.play('sky-impact');else if(key==='transform'){audio.stopMarsSounds?.();player.clearInput();footsteps.reset();player.shieldRemaining=0;shieldVisual.reset();plasma.cancelCharge();syncPlasmaPresentation();marsNotice('БИОЛОГИЧЕСКАЯ АНОМАЛИЯ',2);screen.hud.classList.add('story-cinematic');storyCaption.hidden=true;}else if(key==='scream'){audio.stopMarsSounds?.();audio.play('mars-finale-scream');}else if(key==='title'){screen.hint('');}renderer.shadowMap.needsUpdate=true;dirty=true;},onComplete:()=>end(true)});
 marsFinale.queueWarmup(renderer);audio.queueFinalePrewarm?.('encounter');
}
function startMarsBoss(dt){
 if(!marsWaveStarted||marsBossStarted||!marsBoss||marsMonsters.units.length)return false;marsBossRetry=Math.max(0,marsBossRetry-dt);if(marsBossRetry>0)return false;marsBossRetry=.55;
 const p=player.position,b=marsBoss.bounds,candidates=[[0,-5],[0,-3],[-1,-6],[2,-7],[-2,1],[4,-2],[-4,-3],[0,2]],more=[];
 for(let z=b.minZ+3;z<=Math.min(b.maxZ-3,4);z+=2.6)for(let x=b.minX+3;x<=b.maxX-3;x+=2.6)if(Math.hypot(x-p.x,z-p.z)>9)more.push([x,z]);more.sort((a,b)=>Math.abs(Math.hypot(a[0]-p.x,a[1]-p.z)-13)-Math.abs(Math.hypot(b[0]-p.x,b[1]-p.z)-13));
 for(const [x,z] of [...candidates,...more]){if(Math.hypot(x-p.x,z-p.z)<9||marsBoss.canPlace(x,z)===null)continue;if(!marsBoss.spawn(x,z))continue;marsBossStarted=true;marsBoss.setActive(true);marsFinale?.queueWarmup(renderer,marsBoss.units[0]);audio.queueFinalePrewarm?.();marsFoley('call',marsBoss.units[0]);marsNotice('МАРС · ОБНАРУЖЕН СТРАЖ',3.3);audio.play('wave');renderer.shadowMap.needsUpdate=true;syncStoryPresentation();return true;}return false;
}
function startMarsEncounter(){
 if(marsWaveStarted||!marsMonsters||!plasma.picked||!marsTransfer.airlock?.open||marsTransfer.airlockBusy||player.position.z>marsTransfer.exit.z)return false;
 const b=marsMonsters.bounds,p=player.position,kinds=['small','small','medium','large'],preferred=[[-7,1],[7,1],[-5.5,-7],[5.5,-8],[0,-6],[-9,-2],[9,-4],[-12,0],[12,0],[-15,-4],[15,-4],[-10,-11],[10,-11]],fallback=[];
 for(let z=Math.min(3,b.maxZ-2);z>=b.minZ+2;z-=2.7)for(let x=b.minX+2;x<=b.maxX-2;x+=2.7)if(Math.hypot(x-p.x,z-p.z)>=8.0)fallback.push([x,z]);
 fallback.sort((a,b)=>Math.abs(Math.hypot(a[0]-p.x,a[1]-p.z)-13)-Math.abs(Math.hypot(b[0]-p.x,b[1]-p.z)-13));
 for(let i=0;i<kinds.length;i++){const kind=kinds[i],order=preferred.slice(i).concat(preferred.slice(0,i),fallback);for(const [x,z] of order){if(Math.hypot(x-p.x,z-p.z)<8||z>5||Math.abs(x)<4&&z>2)continue;if(marsMonsters.spawn(kind,x,z))break;}}
 if(!marsMonsters.aliveCount)return false;marsWaveStarted=true;marsMonsters.setActive(true);const heard=new Set();for(const u of marsMonsters.units){if(!heard.has(u.kind)){heard.add(u.kind);marsFoley('call',u);}}marsNotice('МАРС · ОБНАРУЖЕНЫ ВРАЖДЕБНЫЕ СУЩЕСТВА',3.3);audio.play('wave');renderer.shadowMap.needsUpdate=true;return true;
}
function arriveMars(info){if(storyStage!=='mars'||screen.mode!=='campaign')return;hideChapterWeapons();player.arena=info.arena;footsteps.arena=info.arena;footsteps.reset();player.position.copy(info.spawn);player.velocity.set(0,0,0);player.impulse.set(0,0);player.yaw=info.yaw??0;player.pitch=info.pitch??0;player.bob=0;player.grounded=true;player.syncCamera(0);screen.reset();
 const reserve=!plasma.picked;if(reserve){plasma.restore(true);marsNotice('БОРТОВОЙ РЕЗЕРВ · ПЛАЗМЕННЫЙ РЕЗОНАТОР ПОЛУЧЕН',6.0);}prepareMarsMonsters(info);prepareMarsBoss(info);queueMarsArtWarmup();syncStoryPresentation();syncMarsAirlockHint(true);
 marsRunCheckpoint={mode:'campaign',checkpoint:'mars-arrival',difficulty:screen.difficulty,score,health:player.health,plasmaPicked:plasma.picked};if(!info.restored||reserve){saveMarsCheckpoint(marsRunCheckpoint);checkpointMenu.refresh();}saveBest();renderer.shadowMap.needsUpdate=true;dirty=true;}
function resumeMarsCheckpoint(record){if(!record||record.mode!=='campaign'||record.checkpoint!=='mars-arrival'||screen.useMobile)return false;try{screen.select('campaign');screen.difficultyChoice(record.difficulty);resetRun();score=record.score;player.health=record.health;plasma.restore(record.plasmaPicked===true);storyStage='mars';state='pause';screen.view('pause');screen.pauseError('Сохранение главы II · Марс восстановлено.');hideChapterWeapons();requestPlay();marsTransfer.setQuality(screen.quality);if(!marsTransfer.restore())throw Error('Mars restore failed');syncStoryPresentation();dirty=true;return true;}catch(error){resetStory();resetRun();home();console.error('Echo restore:',error?.message||'unknown');return false;}}
function restartFromPause(){if(storyStage==='mars'&&marsTransfer.phase==='ready'){const data=readMarsCheckpoint()||marsRunCheckpoint||{mode:'campaign',checkpoint:'mars-arrival',difficulty:screen.difficulty,score,health:Math.max(1,player.health),plasmaPicked:plasma.picked};return resumeMarsCheckpoint(data);}return checkpointMenu.requestNew(again,screen.mode);}
function storyHud(){if(storyStage==='mars'){document.getElementById('shieldState').textContent=player.shieldRemaining>0?'АКТИВЕН':player.shieldCd>0?player.shieldCd.toFixed(1)+'с':'ГОТОВ';document.getElementById('shieldFill').style.width=(player.shieldRemaining>0?100:(1-Math.min(1,player.shieldCd/14))*100)+'%';}if(plasma.visible){plasmaMode.textContent=plasma.mode==='dual'?'ДВА СВЕТОИМПУЛЬСА':'МАГНИТНАЯ КАПСУЛА';plasmaAmmo.textContent='ЗАРЯДЫ: '+(plasma.charges??30)+' / '+(plasma.capacity??30);plasmaStatus.textContent=plasma.inspecting?'ОСМОТР':plasma.reloading?'ЗАРЯДКА · '+plasma.reloadRemaining.toFixed(1)+' c':plasma.charges===0?'ПУСТО · R':plasma.ready?'ГОТОВ':'ВОССТАНОВЛЕНИЕ';const ucd=plasma.ultimateCooldown,charging=plasma.charging,ready=plasma.ultimateReady;plasmaUltimate.classList.toggle('ready',ready);plasmaUltimate.classList.toggle('charging',charging);plasmaUltState.textContent=charging?'УЛЬТА · '+plasma.chargeTime.toFixed(1)+' / 3 с':plasma.mode==='dual'?'B · КАПСУЛА ДЛЯ УЛЬТЫ'+(ucd>0?' · '+Math.ceil(ucd)+' с':''):ucd>0?'УЛЬТА · '+Math.ceil(ucd)+' с':ready?'УЛЬТА ГОТОВА':'УЛЬТА · ОЖИДАНИЕ';plasmaUltFill.style.width=(charging?100*plasma.chargeTime/3:100*(1-Math.min(1,ucd/10)))+'%';}document.getElementById('wave').textContent='II';document.getElementById('enemyCount').textContent=storyStage==='moon'?'СЕЛЕНА':marsBossStarted?'СТРАЖ МАРСА':marsWaveStarted?'СУЩЕСТВА: '+(marsMonsters?.aliveCount||0):'МАРС';const boss=storyStage==='mars'&&marsBossStarted?marsBoss?.units[0]:null;document.getElementById('bossHud').hidden=!boss;if(boss){document.getElementById('bossPhase').textContent='МАРСИАНСКИЙ СТРАЖ';document.getElementById('bossHp').textContent=Number(boss.hp.toFixed(2))+' / '+boss.maxHp;document.getElementById('bossFill').style.width=100*boss.hp/boss.maxHp+'%';}document.getElementById('score').textContent=String(score).padStart(4,'0');document.getElementById('health').textContent=Math.round(player.health);document.getElementById('healthFill').style.width=player.health+'%';document.getElementById('fps').textContent=fps>0?Math.round(fps)+' FPS':'— FPS';}
// The exact existing lunar ShieldVisual lives in layer 7 under the camera.
 // Reuse it in the Mars scene, with that scene's lighting and isolated depth.
 const marsShieldLitScenes=new WeakSet();
 function renderMarsShield(target){if(!shieldVisual.root.visible||marsTransfer.cinematic||marsTransfer.airlockBusy)return;if(!marsShieldLitScenes.has(target)){target.traverse(o=>{if(o.isLight)o.layers.enable(7);});marsShieldLitScenes.add(target);}const mask=camera.layers.mask,bg=target.background,auto=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate;try{camera.layers.set(7);target.background=null;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;renderer.clearDepth();renderer.render(target,camera);}finally{camera.layers.mask=mask;target.background=bg;renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadow;}}
 function renderStory(){if(storyStage==='mars'&&marsTransfer.active&&marsTransfer.scene){const target=marsTransfer.scene;if(camera.parent!==target)target.add(camera);marsTransfer.render(renderer);if(marsFinale?.transforming||marsFinale?.completed)marsFinale.renderHeld(renderer);else if(shieldVisual.active)renderMarsShield(target);else plasma.renderHeld(renderer,target);}else{if(camera.parent!==scene)scene.add(camera);renderer.render(scene,camera);plasma.renderHeld(renderer,scene);}}

function combatEnabled(){return state==='playing'&&!storyStage&&!arena.airlock.busy&&!finale.active&&flow.state!=='finale'&&flow.state!=='won';}
function equipmentReady(){return combatEnabled()&&!equipmentSwitch;}
function canUseUltimate(){return equipmentReady()&&!weapon.inspecting&&screen.mode==='campaign'&&flow.state==='fight'&&player.health>0&&!player.grabbed&&equipped==='pistols'&&!weapon.reloading();}
function cancelLunarInspection(){const a=weapon.cancelInspection?.(),b=blade.cancelInspection?.();if(a||b)audio.stopMarsSounds?.();return Boolean(a||b);}
function cancelEquipment(){cancelLunarInspection();equipmentSwitch=null;shieldPresentation=0;equipmentView.visible=true;weapon.shieldPresentation=0;blade.shieldPresentation=0;weapon.clearInput();weapon.visible(false);blade.reset();equipped='pistols';}
function beginFinale(){if(state!=='playing'||screen.mode!=='campaign')return;cameraShake=0;cancelEquipment();shieldVisual.reset();ultimate.reset();player.grabbed=false;robots.clearProjectiles();if(!finale.begin(player))end(true);}
const PISTOLS_HOLSTER=.34,PISTOLS_DRAW=.38;
function switchWeapon(which){
 if(!equipmentReady()||equipped===which||player.grabbed)return;
 if(weapon.reloading()){screen.hint('Дождитесь окончания перезарядки.');return;}
 if(blade.attacking){screen.hint('Дождитесь завершения импульса клинка.');return;}
 if(weapon.ultimateFx>0){screen.hint('Дождитесь завершения солнечного импульса.');return;}
 cancelLunarInspection();equipmentSwitch={from:equipped,to:which,phase:'holster',elapsed:0};weapon.clearInput();blade.clearInput();
 if(equipped==='blade')blade.visible(false);else weapon.setEquipProgress(1);
 screen.hint(which==='blade'?'Убираем резонаторы · достаём клинок':'Убираем клинок · достаём резонаторы');
}
function equipmentTick(dt){
 const s=equipmentSwitch;if(!s||!combatEnabled())return;s.elapsed+=dt;
 if(s.phase==='holster'){
  if(s.from==='pistols')weapon.setEquipProgress(Math.max(0,1-s.elapsed/PISTOLS_HOLSTER));
  const hidden=s.from==='pistols'?weapon.equipProgress<=1e-6:!blade.root.visible;
  if(hidden){s.phase='draw';s.elapsed=0;if(s.to==='blade'){weapon.visible(false);blade.visible(true);}else{blade.visible(false,true);weapon.setEquipProgress(0);}}
 }else{
  if(s.to==='pistols')weapon.setEquipProgress(Math.min(1,s.elapsed/PISTOLS_DRAW));
  const ready=s.to==='pistols'?weapon.equipProgress>=.999:blade.draw>=.999;
  if(ready){equipped=s.to;equipmentSwitch=null;weapon.clearInput();blade.clearInput();screen.hint(equipped==='blade'?'Энергоклинок · 1 — резонаторы':'Резонаторы · 2 — энергоклинок');}
 }
}
function nativeUltimateOrigin(){
 // The view-only wrist sequence may lower the paired props. The ability's
 // decorative departure still snapshots their native held positions; the
 // presentation value is restored before the next render.
 const old=weapon.shieldPresentation||0;if(old>1e-6){weapon.shieldPresentation=0;weapon.pose(weapon.lastSprint,weapon.lastMove);}
 const origin=weapon.ultimateOrigin?.();if(old>1e-6){weapon.shieldPresentation=old;weapon.pose(weapon.lastSprint,weapon.lastMove);}return origin;
}
function shieldEquipmentPresentation(dt=0){
 // One equipment illustration at a time for the entire field lifetime,
 // including the returning/held/fading phases. Selection and game actions
 // still advance independently, so the correct selected prop returns.
 const p=shieldVisual.presentation;
 equipmentView.visible=!p.maskWeapons;
 if(shieldVisual.active)shieldPresentation=p.holster;
 else if(reduce.matches)shieldPresentation=0;
 else shieldPresentation=Math.max(0,shieldPresentation-dt/.20);
 weapon.shieldPresentation=shieldPresentation;blade.shieldPresentation=shieldPresentation;
}
function switchStatus(){const s=equipmentSwitch;if(!s)return null;const holster=s.phase==='holster',p=holster?(s.from==='pistols'?1-weapon.equipProgress:1-blade.draw):(s.to==='pistols'?weapon.equipProgress:blade.draw);return {phase:s.phase,to:s.to,progress:(holster?0:.5)+p*.5};}

function bestKey(){return bestRecordKey(screen.mode,screen.difficulty)}
function best(){try{const n=Number(localStorage.getItem(bestKey()));return Number.isSafeInteger(n)&&n>=0?n:0;}catch{return 0}}
function saveBest(){try{const n=Math.max(best(),score);localStorage.setItem(bestKey(),String(n));return n;}catch{return score}}
function resize(){const w=Math.max(1,world.clientWidth),h=Math.max(1,world.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;}addEventListener('resize',resize);
function applyQuality(tier){
 screen.qualityChoice(tier);const q=QUALITY_PROFILES[screen.quality];renderScale=qualityScale(screen.quality,window.devicePixelRatio||1);renderer.setPixelRatio(renderScale);resize();renderer.shadowMap.enabled=q.shadows;renderer.shadowMap.type=q.soft?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
 // Arena module can additionally tune decorative render-only effects. Keep
 // required telegraphs/targets available at every quality level.
 if(typeof arena.setQuality==='function')arena.setQuality(screen.quality);
 else scene.traverse(obj=>{if(obj.isLight&&obj.shadow){const old=obj.shadow.mapSize.x;if(old!==q.shadowSize){obj.shadow.mapSize.set(q.shadowSize,q.shadowSize);obj.shadow.map?.dispose();obj.shadow.map=null;obj.shadow.needsUpdate=true;}}});
 weapon.setQuality?.(screen.quality);blade.setQuality?.(screen.quality);robots.setQuality?.(screen.quality);chapterTwo.world.setQuality(screen.quality);marsTransfer.setQuality(screen.quality);marsMonsters?.setQuality(screen.quality);marsBoss?.setQuality(screen.quality);marsFinale?.setQuality(screen.quality);plasma.setQuality(screen.quality);if(marsFinale&&!marsFinale.active&&!marsFinale.completed&&marsBoss?.units[0]?.alive)marsFinale.queueWarmup(renderer,marsBoss.units[0]);renderer.shadowMap.needsUpdate=true;qualityTime=0;dirty=true;queueMarsArtWarmup();
}
for(const id of ['startQuality','pauseQuality'])document.getElementById(id).addEventListener('change',e=>applyQuality(e.target.value));
document.getElementById('difficultySelect').addEventListener('change',e=>{if(state==='start')screen.difficultyChoice(e.target.value);else screen.syncSettings();});
function home(){audio.stopAirlockMotor();resetStory();state='start';dirty=true;arena.airlock.reset(screen.mode);screen.hud.classList.remove('airlock-cinematic');airlockHint='';foreground.reset();footsteps.reset();arena.resetLanding();arena.resetPlanet?.(planetTime);cancelEquipment();shieldVisual.reset();ultimate.reset();finale.reset();crosshairPanel.reset();camera.position.set(13.5,6.6,28);camera.lookAt(-1,2.1,2);screen.view(screen.useMobile?'deviceWarning':'start');checkpointMenu.refresh();queueMarsWarmup();queueMarsArtWarmup();}
function resetRun(){audio.stopAirlockMotor();resetStory();arena.airlock.reset(screen.mode);screen.hud.classList.remove('airlock-cinematic');airlockHint='';foreground.reset();player.reset();footsteps.reset();weapon.reset();cancelEquipment();shieldVisual.reset();ultimate.reset();finale.reset();crosshairPanel.reset();equipped='pistols';robots.reset(player);robots.difficulty=screen.difficulty;flow.reset(screen.mode);screen.reset();score=0;fps=0;cameraShake=0;gameTime=0;hudTimer=0;qualityTime=0;frames=0;frameSeconds=0;arena.resetLanding();arena.resetPlanet?.(planetTime);}
function dock(reset=false){if(reset)resetRun();state='dock';dirty=true;arena.resetLanding();player.syncCamera(0);weapon.visible(false);screen.view(screen.useMobile?'deviceWarning':'dock');screen.dockError('Клик захватывает мышь. ESC — пауза.');}
function cine(){audio.unlock();resetRun();state='cinematic';elapsed=0;screen.view('cinematic');weapon.visible(false);if(reduce.matches)dock();}
function unlock(){if(document.pointerLockElement===canvas&&document.exitPointerLock){try{document.exitPointerLock()}catch{}}}
function pause(text='Симуляция остановлена.'){if(state!=='playing')return;cancelLunarInspection();audio.stopMarsSounds?.();marsBoss?.releaseGrab(false);plasma.cancelCharge();state='pause';syncPlasmaChargeReticle();dirty=true;lockRequested=false;audio.stopAirlockMotor();footsteps.reset();player.clearInput();weapon.clearInput();blade.clearInput();screen.view('pause');screen.pauseError(text);unlock();}
function syncAirlockHint(force=false){
 screen.hud.classList.toggle('airlock-cinematic',arena.airlock.busy);
 if(flow.state!=='ship'||!arena.airlock.enabled){airlockHint='';return;}
 const next=arena.airlock.hint(player.position);
 if(force||next!==airlockHint||!document.getElementById('actionHint').textContent){airlockHint=next;screen.hint(next);}
}
function syncMarsAirlockHint(force=false){
 if(storyStage!=='mars'||marsTransfer.cinematic)return;
 screen.hud.classList.toggle('airlock-cinematic',marsTransfer.airlockBusy);
 const door=marsTransfer.airlockHint(player.position),notice=marsMessageTime>0&&!marsTransfer.airlockBusy?marsMessage:'',weaponNotice=storyWeaponNoticeTime>0&&plasma.visible&&!marsTransfer.airlockBusy?'Другого оружия нет.':'',next=[door,notice,weaponNotice].filter(Boolean).join('\n');if(force||next!==document.getElementById('actionHint').textContent)screen.hint(next);
}
function play(){if(state!=='dock'&&state!=='pause')return;state='playing';dirty=true;lockRequested=false;player.clearInput();weapon.clearInput();blade.clearInput();if(storyStage){screen.view(null);syncStoryPresentation();syncMarsAirlockHint(true);last=performance.now();return;}if(!equipmentSwitch&&!arena.airlock.busy){weapon.visible(combatEnabled()&&equipped==='pistols');if(combatEnabled()&&equipped==='blade'&&!blade.active)blade.visible(true);}screen.view(null);if(flow.state==='ship'){if(arena.airlock.enabled)syncAirlockHint(true);else screen.hint('Пройдите вперёд через шлюз. Первый цикл начнётся на поверхности. Панель прицела — в правом модуле.');}last=performance.now();}
function requestPlay(){
 if(screen.useMobile){screen.view('deviceWarning');return;}audio.unlock();
 if(document.pointerLockElement===canvas){play();return;}
 if(typeof canvas.requestPointerLock!=='function'){(state==='dock'?screen.dockError.bind(screen):screen.pauseError.bind(screen))('Pointer Lock не поддерживается. Откройте игру в Chrome или Edge на компьютере.');return;}
 lockRequested=true;canvas.focus({preventScroll:true});
 try{const p=canvas.requestPointerLock();if(p?.catch)p.catch(()=>lockError());}catch{lockError();}
}
function lockError(){lockRequested=false;const msg='Браузер не разрешил захват мыши. Нажмите кнопку ещё раз или откройте ссылку в отдельной вкладке.';if(state==='dock')screen.dockError(msg);else screen.pauseError(msg);}
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas){if(lockRequested&&(state==='dock'||state==='pause'))play();else if(state!=='playing')unlock();}else if(state==='playing')pause('Мышь освобождена. Нажмите «Продолжить».');});
document.addEventListener('pointerlockerror',lockError);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){queueMarsArtWarmup();return;}if(document.hidden){player.clearInput();weapon.clearInput();blade.clearInput();if(state==='playing')pause('Вкладка не активна. Протокол поставлен на паузу.');}});
window.addEventListener('blur',()=>{player.clearInput();weapon.clearInput();blade.clearInput();if(state==='playing')pause('Фокус окна потерян. Протокол поставлен на паузу.');});
document.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&state==='playing'){e.preventDefault();pause();}
 if(e.code==='KeyM'&&!e.repeat)screen.sound(audio.toggle());
 if(e.repeat||state!=='playing'||document.pointerLockElement!==canvas)return;
 if(storyStage){
  if(storyStage==='mars'&&marsFinale?.transforming)return;
  if(e.code==='KeyE'&&storyStage==='moon'){e.preventDefault();const pickup=lunarPickup();if(pickup==='medical'){storyWeaponNoticeTime=0;medical.tryUse(player,chapterTwo.canMove);screen.hint(medical.notice);}else if(pickup==='plasma'&&plasma.tryPick(player.position)){storyWeaponNoticeTime=0;syncStoryPresentation();screen.hint('ПЛАЗМЕННЫЙ РЕЗОНАТОР ПОЛУЧЕН');}else chapterTwo.tryBoard();}
  else if(e.code==='KeyE'&&storyStage==='mars'){
   e.preventDefault();if(marsTransfer.tryOpenAirlock(player.position)){audio.stopMarsSounds?.();player.shieldRemaining=0;shieldVisual.reset();plasma.setShieldBlocked(false);player.clearInput();footsteps.reset();audio.play(marsTransfer.airlock.open?'airlock-latch':'airlock-key');syncStoryPresentation();renderer.shadowMap.needsUpdate=true;}
   syncMarsAirlockHint(true);
  }else if(e.code==='KeyQ'&&storyStage==='mars'&&marsTransfer.canMove){
   e.preventDefault();if(player.activateShield()){audio.stopMarsSounds?.();shieldVisual.setHandsMode?.('both');shieldVisual.trigger({presentationDelay:.16});plasma.setShieldBlocked(true);audio.play('shield');screen.absorbed();marsNotice('Щит активен.',2.65);syncStoryPresentation();}
  }else if(e.code==='KeyB'&&plasma.enabled&&plasma.picked){e.preventDefault();plasma.toggleMode();}
  else if(e.code==='KeyG'&&plasma.enabled&&plasma.picked&&plasma.visible){if(plasma.tryInspect?.())e.preventDefault();}
  else if(e.code==='KeyR'&&plasma.enabled&&plasma.picked&&plasma.visible){if(plasma.startReload?.())e.preventDefault();}
  else if((e.code==='Digit2'||e.code==='Numpad2')&&plasma.enabled&&plasma.picked&&plasma.visible&&!plasma.shieldBlocked&&!plasma.inspecting&&!plasma.reloading){e.preventDefault();storyWeaponNoticeTime=2.2;if(storyStage==='mars')syncMarsAirlockHint(true);else screen.hint('Другого оружия нет.');}
  syncPlasmaChargeReticle();return;
 }
 if(e.code==='KeyE'&&finale.active){e.preventDefault();finale.tryPick(player);return;}
 if(e.code==='KeyE'&&flow.state==='ship'&&arena.airlock.enabled){e.preventDefault();if(arena.airlock.tryOpen(player.position,camera,reduce.matches)){cancelLunarInspection();player.clearInput();footsteps.reset();weapon.clearInput();blade.clearInput();audio.play(arena.airlock.open?'airlock-latch':'airlock-key');syncAirlockHint(true);}else syncAirlockHint(true);return;}
 if(arena.airlock.busy)return;
 if(e.code==='KeyG'&&screen.mode==='campaign'&&equipmentReady()&&!player.grabbed&&player.health>0&&player.shieldRemaining<=0&&!shieldVisual.active&&shieldPresentation<=1e-5&&!ultimate.active){e.preventDefault();const prop=equipped==='blade'?blade:weapon;if(prop.tryInspect?.(player)){audio.play('inspect');}return;}
 if(e.code==='Digit1'||e.code==='Numpad1'){e.preventDefault();switchWeapon('pistols');}
 if(e.code==='Digit2'||e.code==='Numpad2'){e.preventDefault();switchWeapon('blade');}
 if(e.code==='KeyF'&&screen.mode==='campaign'){
  e.preventDefault();const allowed=canUseUltimate();
  if(allowed&&ultimate.activate({allowed,visualOrigin:nativeUltimateOrigin()}))weapon.triggerUltimate?.();
 }
});
canvas.addEventListener('mousedown',e=>{
 if(e.button!==0||state!=='playing'||document.pointerLockElement!==canvas)return;
 if(storyStage){if(storyStage==='mars'&&marsFinale?.transforming)return;if(plasma.beginPress())e.preventDefault();syncPlasmaChargeReticle();return;}
 if(finale.active){e.preventDefault();if(finale.tryPulse()){player.clearInput();footsteps.reset();cameraShake=0;}return;}
 if(equipmentReady()&&equipped==='blade'){e.preventDefault();blade.trySlash(robots,player);}
});
document.addEventListener('mouseup',e=>{if(e.button!==0||!storyStage)return;if(state==='playing'&&document.pointerLockElement===canvas){if(plasma.releasePress())e.preventDefault();}else plasma.cancelCharge();syncPlasmaChargeReticle();});
player.bind(canvas,()=>state==='playing'&&(storyStage==='moon'?chapterTwo.canMove:storyStage==='mars'?marsTransfer.canMove&&!marsFinale?.transforming:!arena.airlock.busy&&finale.phase!=='pulse'),code=>{if(!combatEnabled())return;if(code==='KeyR'&&equipmentReady()&&equipped==='pistols'){if(weapon.startReload()){audio.play('reload');screen.hint('');}}else if(code==='KeyQ'){if(player.activateShield()){cancelLunarInspection();shieldVisual.setHandsMode?.('both');shieldVisual.trigger({presentationDelay:.16});shieldEquipmentPresentation();audio.play('shield');screen.absorbed();screen.hint('Щит активен.');}}});
weapon.bind(canvas,()=>equipmentReady()&&equipped==='pistols');
function end(win){if(state!=='playing')return;state='end';dirty=true;cameraShake=0;footsteps.reset();player.clearInput();weapon.clearInput();player.grabbed=false;cancelEquipment();shieldVisual.reset();ultimate.reset();finale.reset();const record=saveBest();if(storyStage){audio.stopMarsSounds?.();}if(storyStage==='mars'){marsBoss?.releaseGrab(false);marsBoss?.setActive(false);marsMonsters?.setActive(false);plasma.cancelCharge();syncPlasmaChargeReticle();screen.finish(score,record,'II',win);document.getElementById('endText').textContent=win?'ГЛАВА III · Продолжение следует...':'Сигнал потерян на Марсе. Вернитесь к сохранению главы II.';}else screen.finish(score,record,flow.wave,win);unlock();}
function again(){resetRun();dock();requestPlay();}
screen.bind('startBtn',()=>checkpointMenu.requestNew(cine,screen.mode));screen.bind('skipStart',()=>checkpointMenu.requestNew(()=>dock(true),screen.mode));screen.bind('skipCine',()=>dock());screen.bind('deviceDemo',cine);
screen.bind('campaignMode',()=>{screen.select('campaign');arena.airlock.reset('campaign');checkpointMenu.refresh();queueMarsWarmup();queueMarsArtWarmup();dirty=true;});screen.bind('challengeMode',()=>{screen.select('challenge');arena.airlock.reset('challenge');checkpointMenu.refresh();dirty=true;});
screen.bind('dockBtn',requestPlay);screen.bind('resumeBtn',requestPlay);screen.bind('pauseRestart',restartFromPause);screen.bind('againBtn',()=>storyStage==='mars'&&marsTransfer.phase==='ready'?restartFromPause():checkpointMenu.requestNew(again,screen.mode));screen.bind('pauseMenu',()=>{resetRun();home();});screen.bind('endMenu',()=>{resetRun();home();});
for(const button of document.querySelectorAll('.sound-toggle'))button.addEventListener('click',()=>screen.sound(audio.toggle()));
function hud(){screen.update({wave:flow.wave,enemyText:finale.active?'ЭВАКУАЦИЯ / СИГНАЛ':flow.text(),score,health:player.health,ammo:weapon.ammo,left:weapon.left,right:weapon.right,reload:weapon.reload,shieldActive:player.shieldRemaining>0,shieldCd:player.shieldCd,fps,boss:robots.bossInfo,equipped,switching:switchStatus(),bladeCd:blade.cooldown,bladeCombo:blade.combo,bladeWide:blade.wide,campaign:screen.mode==='campaign',ultimateReady:ultimate.ready,ultimateCd:ultimate.cooldown,canUltimate:canUseUltimate(),finale:finale.active?{phase:finale.phase,held:finale.deviceHeld}:null});if(screen.mode==='campaign'&&!finale.active&&!equipmentSwitch){const current=equipped==='blade'?blade:weapon;if(current.inspecting)document.getElementById('reloadLabel').textContent='ОСМОТР';const a=document.getElementById('equipmentAction');a.textContent+=' · G ОСМОТР';}}
function loop(at){
 const raw=Math.max(.001,(at-last)/1000);last=at;const dt=Math.min(.1,raw);
 // The distant planet has its own cosmetic simulation clock. It advances
 // in the menu, landing and active game, and stops on the accepted sky impact.
 // Pause/hidden tabs freeze both the intact rotation and the sky effect.
 if(!storyStage&&!document.hidden&&typeof arena.updatePlanet==='function'&&(state==='start'||state==='cinematic'||state==='playing')){
  if(!reduce.matches&&!(finale.phase==='pulse'&&finale.skyPresented))planetTime+=dt;
  if(state==='start'){
   if(!reduce.matches){planetFrame+=dt;const menuRate=screen.quality==='low'?15:22;if(planetFrame>=1/menuRate){planetFrame=0;arena.updatePlanet(planetTime,dt);dirty=true;}}
  }else{planetFrame=0;arena.updatePlanet(planetTime,dt);}
 }

 if(state==='cinematic'&&!document.hidden){elapsed+=dt;const p=Math.min(1,elapsed/6.4),ease=p*p*(3-2*p);arena.setLanding(ease);camera.position.set(32-18*ease,21-14.4*ease,40-12*ease);camera.lookAt(0,2+4*(1-ease),8-6*ease);screen.cinematic(p);arena.update(elapsed*.6);if(p>=1)dock();}
 else if(state==='playing'&&storyStage){
  storyWeaponNoticeTime=Math.max(0,storyWeaponNoticeTime-dt);gameTime+=dt;frames++;frameSeconds+=raw;qualityTime+=raw;if(frameSeconds>=.45){fps=frames/frameSeconds;frames=0;frameSeconds=0;}
  if(qualityTime>=3){qualityTime=0;if(screen.quality==='auto'&&fps<34&&renderScale>.70){renderScale=Math.max(.70,renderScale-.12);renderer.setPixelRatio(renderScale);resize();}}
  if(storyStage==='moon'){const doorBefore=chapterTwo.motor;chapterTwo.update(dt);syncChapterTwoTitle();if(doorBefore||chapterTwo.motor)renderer.shadowMap.needsUpdate=true;arena.update(gameTime);if(chapterTwo.canMove){footsteps.update(dt,player);clampCameraEye(camera,player,player.arena);}}
  else if(storyStage==='mars'){
   if(marsTransfer.cinematic)marsTransfer.update(dt);
   else{
    const marsDoor=marsTransfer.airlock,prior=marsDoor.phase,wasBusy=marsTransfer.airlockBusy;
    if(marsTransfer.updateAirlock(dt))renderer.shadowMap.needsUpdate=true;
    if(prior==='closed'&&marsDoor.phase==='opening')audio.play('airlock-unlock');
    if(prior==='opening'&&marsDoor.open)audio.play('airlock-latch');
    if(wasBusy){player.clearInput();if(!marsTransfer.airlockBusy){player.syncCamera(0);footsteps.reset();syncStoryPresentation();}}
    else{if(!marsFinale?.transforming){player.update(dt);shieldVisual.update(dt,{shieldActive:player.shieldRemaining>0});footsteps.update(dt,player);clampCameraEye(camera,player,player.arena);}if(state==='playing'){if(!marsBossDefeated){startMarsEncounter();marsMonsters?.update(dt,player);if(state==='playing')startMarsBoss(dt);}if(state==='playing'){marsBoss?.update(dt,player);if(marsFinale?.active){marsFinale.update(dt);renderer.shadowMap.needsUpdate=true;}else if(marsBossDefeated&&marsBoss.units.length===0&&!marsFinale?.completed)end(true);}}}
    marsMessageTime=Math.max(0,marsMessageTime-dt);
    syncMarsAirlockHint();
   }
  }
  syncPlasmaPresentation();plasma.update(dt);syncPlasmaChargeReticle();if(storyStage==='moon'&&chapterTwo.canMove){medical.update(dt);const pickup=lunarPickup(),hint=storyWeaponNoticeTime>0&&plasma.visible?'Другого оружия нет.':medical.noticeTime>0?medical.notice:pickup==='medical'?medical.hint(player.health):pickup==='plasma'?'E · ВЗЯТЬ ПЛАЗМЕННЫЙ РЕЗОНАТОР':chapterInstruction;screen.hud.classList.toggle('medical-heal',medical.used&&medical.noticeTime>0);if(hint!==document.getElementById('actionHint').textContent)screen.hint(hint);}else screen.hud.classList.remove('medical-heal');
  if(state==='playing')screen.tick(dt,storyStage==='mars'&&player.shieldRemaining>0);hudTimer+=dt;if(hudTimer>.08){hudTimer=0;storyHud();}
 }
 else if(state==='playing'){
  gameTime+=dt;frames++;frameSeconds+=raw;qualityTime+=raw;
  if(frameSeconds>=.45){fps=frames/frameSeconds;frames=0;frameSeconds=0;}
  // Adaptive resolution only; never remove targets, lower collision fidelity,
  // shorten waves or change the simulated time to improve FPS.
  if(qualityTime>=3){qualityTime=0;if(screen.quality==='auto'&&fps<34&&renderScale>.70){renderScale=Math.max(.70,renderScale-.12);renderer.setPixelRatio(renderScale);resize();}}
  const airlockWasBusy=arena.airlock.busy,airlockPriorPhase=arena.airlock.phase;
  if(arena.airlock.tick(dt,camera))renderer.shadowMap.needsUpdate=true;
  if(airlockPriorPhase==='closed'&&arena.airlock.phase==='opening')audio.play('airlock-unlock');
  if(airlockPriorPhase==='opening'&&arena.airlock.open)audio.play('airlock-latch');
  if(airlockWasBusy){
   player.clearInput();weapon.clearInput();blade.clearInput();
   if(!arena.airlock.busy){player.syncCamera(0);foreground.reset();}
  }else if(finale.phase!=='pulse'){player.update(dt);footsteps.update(dt,player);}
  arena.update(gameTime);syncAirlockHint();
  if(airlockWasBusy){/* The scripted keypad has exclusive input and camera. */}
  else if(finale.active){finale.update(dt,player);}
  else{
   if(!equipmentReady()||equipped!=='pistols')weapon.clearInput();if(player.grabbed||player.health<=0||shieldVisual.active)cancelLunarInspection();
   crosshairPanel.update(dt);shieldVisual.update(dt,{shieldActive:player.shieldRemaining>0});shieldEquipmentPresentation(dt);weapon.update(dt,pistolTargets,player);
   blade.update(dt,robots,player);equipmentTick(dt);
   if(state==='playing'&&screen.mode==='campaign'&&flow.state!=='finale'&&flow.state!=='won')ultimate.update(dt);
   if(state==='playing')robots.update(dt,player);
   if(state==='playing')flow.update(dt,player);
  }
  if(state==='playing'&&!storyStage){if(reduce.matches||finale.active)cameraShake=0;if(!reduce.matches&&!finale.active&&cameraShake>0){cameraShake=Math.max(0,cameraShake-dt);const a=cameraShake*.20;camera.position.y+=Math.sin(gameTime*48)*a;camera.position.x+=Math.cos(gameTime*39)*a*.6;camera.rotation.z+=Math.sin(gameTime*35)*a*.27;}if(player.shieldRemaining<=0&&document.getElementById('actionHint').textContent==='Щит активен.')screen.hint('');screen.tick(dt,player.shieldRemaining>0);hudTimer+=dt;if(hudTimer>.08){hudTimer=0;hud();}}
 }
 // Motion Foley is tied to the exact visible door phase, stops on pause/blur/mute, and resumes only while opening.
 const marsMotor=storyStage==='mars'&&marsTransfer.airlock?.phase==='opening',seleneMotor=storyStage==='moon'&&chapterTwo.motor;
 audio.airlockMotion(state==='playing'&&!document.hidden&&(seleneMotor||marsMotor||(!storyStage&&arena.airlock.phase==='opening')),seleneMotor?chapterTwo.motorProgress:marsMotor?marsTransfer.airlock.progress:arena.airlock.progress);
 // Keep the near plane below real overhead geometry even during impact shake.
 if(state==='playing'&&!storyStage&&!finale.active&&!arena.airlock.busy)clampCameraEye(camera,player,arena);
 if(state==='playing'&&!storyStage&&!arena.airlock.busy)foreground.tick(dt);
 if(dirty||state==='playing'||state==='cinematic'){dirty=false;if(storyStage)renderStory();else foreground.render(renderer);}requestAnimationFrame(loop);
}
applyQuality(screen.quality);home();screen.ready();checkpointMenu.refresh();screen.sound(false);requestAnimationFrame(loop);
