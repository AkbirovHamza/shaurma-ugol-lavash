import * as THREE from 'three';
import {ChapterTwoWorld,CRATER,SELENE_DOOR,BOARD_POINT} from './chapter-two-world.js';
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const blend=(a,b,t)=>a+(b-a)*ease(t);
const WAKE_TIME=3.65;

// Campaign continuation after the existing meteor blackout. This controller
// never calls the Chapter I weapons, waves, score, or enemy loops. The parent
// main entry point owns the actual state transition and next flight scene.
export class ChapterTwo{
 constructor({scene,camera,arena,player,reducedMotion=()=>false,onFade=()=>{},onPhase=()=>{},onHint=()=>{},onAwake=()=>{},onBoard=()=>{},onHatch=()=>{},onLaunchPress=()=>{}}){this.scene=scene;this.camera=camera;this.arena=arena;this.player=player;this.reducedMotion=reducedMotion;this.onFade=onFade;this.onPhase=onPhase;this.onHint=onHint;this.onAwake=onAwake;this.onBoard=onBoard;this.onHatch=onHatch;this.onLaunchPress=onLaunchPress;this.world=new ChapterTwoWorld(scene,arena);this.phase='idle';this.elapsed=0;this.lastHint='';this.boarded=false;}
 get active(){return this.phase!=='idle';}
 get canMove(){return this.phase==='explore';}
 get motor(){return this.world.boarding?.motor||false;}
 get motorProgress(){return this.world.boarding?.progress||0;}
 begin({mode='campaign'}={}){if(mode!=='campaign'||this.active)return false;this.world.activate();const p=this.player;this.phase='wake';this.elapsed=0;this.boarded=false;p.clearInput();p.impulse.set(0,0);p.velocity.set(0,0,0);p.grabbed=false;p.shieldRemaining=0;p.position.set(CRATER.x,this.world.heightAt(CRATER.x,CRATER.z),CRATER.z);p.grounded=true;p.yaw=-.10;p.pitch=.08;p.bob=0;this.onPhase('wake');this.onFade(1);this.poseWake(0);this.hint('');return true;}
 poseWake(t){const p=this.player,c=this.camera,reduced=this.reducedMotion(),look=ease((t-.52)/1.12),rise=ease((t-1.44)/1.88);
  c.position.set(p.position.x,p.position.y+(reduced?1.62:blend(.25,.42,t/1.20)+(1.62-.42)*rise),p.position.z);
  c.rotation.order='YXZ';c.rotation.set(reduced?.08:blend(.52,.08,(t-.45)/2.70),p.yaw+(reduced?0:.14*(1-look)),reduced?0:blend(.63,0,(t-.36)/2.72));
  this.onFade(reduced?1-ease(t/1):1-ease((t-.33)/1.02));
 }
 hint(s){if(s!==this.lastHint){this.lastHint=s;this.onHint(s);}}
 update(dt){if(!this.active||this.phase==='boarding')return;dt=Math.max(0,Math.min(.10,Number(dt)||0));this.world.update(dt,this.reducedMotion());
  if(this.phase==='wake'){this.elapsed+=dt;this.poseWake(this.elapsed);if(this.elapsed>=(this.reducedMotion()?1.10:WAKE_TIME)){this.phase='explore';this.player.clearInput();this.player.pitch=.08;this.player.syncCamera(0);this.onFade(0);this.onPhase('explore');this.onAwake();this.hint('ГЛАВА II · ВЫЖИТЬ\nВыберитесь из кратера. Вход на базу SELENE 07 открыт.');}return;}
  const b=this.world.boarding;
  if(this.phase==='launch'){const result=b.tickLaunch(dt,this.camera,this.reducedMotion());this.onFade(result.fade);if(result.pressed)this.onLaunchPress();if(result.done){this.phase='boarding';this.boarded=true;this.onHatch('sealed');this.onPhase('boarding');this.onBoard({scene:this.scene,camera:this.camera,player:this.player,position:this.player.position.clone(),vehicle:this.world.vehicle,fromSelene:true});}return;}
  if(b.opening){const was=b.opening;b.tickDoor(dt,this.reducedMotion());b.supportMovingRamp(this.player);if(was&&!b.opening)this.onHatch('open');}
  this.player.update(dt);const p=this.player.position;
  if(b.opening)this.hint('ШЛЮЗ ОТКРЫВАЕТСЯ · Подождите.');
  else if(b.nearLaunch(p))this.hint('E · НАЧАТЬ ПЕРЕЛЁТ НА МАРС');
  else if(b.inside(p))this.hint('SELENE 07 · Пройдите к пульту запуска.');
  else if(b.open&&Math.hypot(p.x-BOARD_POINT.x,p.z-BOARD_POINT.z)<5.5)this.hint('ШЛЮЗ ОТКРЫТ · Войдите в транспорт.');
  else if(b.nearDoor(p))this.hint('E · ОТКРЫТЬ ШЛЮЗ ТРАНСПОРТА');
  else if(p.z<SELENE_DOOR.z-.2&&Math.abs(p.x-SELENE_DOOR.x)<9.2)this.hint('БАЗА SELENE 07 · Пройдите прямо к транспортному модулю.');
  else this.hint('ГЛАВА II · ВЫЖИТЬ\nВыберитесь из кратера. Вход на базу SELENE 07 открыт.');
 }
 nearBoard(){const b=this.world.boarding,p=this.player.position;return this.phase==='explore'&&!!b&&(b.nearDoor(p)||b.nearLaunch(p));}
 tryBoard(){
  const b=this.world.boarding,p=this.player.position;if(this.phase!=='explore'||!b||this.boarded)return false;
  if(b.nearDoor(p)){if(!b.openDoor())return false;this.onHatch('opening');this.hint('ШЛЮЗ ОТКРЫВАЕТСЯ · Подождите.');return true;}
  if(!b.nearLaunch(p)||!b.beginLaunch(this.camera))return false;
  this.phase='launch';this.player.clearInput();this.player.impulse.set(0,0);this.player.velocity.set(0,0,0);this.hint('');this.onPhase('launch');return true;
 }

 reset(){if(!this.active)return false;this.world.boarding?.reset();this.world.deactivate();this.arena.resetPlanet?.();this.phase='idle';this.elapsed=0;this.boarded=false;this.hint('');this.onFade(0);return true;}
}
