import {DIFFICULTIES} from './settings.js';

// Only a stable, actually reached story checkpoint is persisted. Keep the
// existing independent best-score keys and Challenge completely untouched.
export const CAMPAIGN_CHECKPOINT_KEY='echo-protocol-07.campaign.checkpoint.v1';
export const CAMPAIGN_CHECKPOINT_VERSION=1;
const CHECKPOINT='mars-arrival';
const store=supplied=>supplied??globalThis.localStorage;
function validRecord(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||v.version!==CAMPAIGN_CHECKPOINT_VERSION||v.mode!=='campaign'||v.checkpoint!==CHECKPOINT)return null;
 if(typeof v.difficulty!=='string'||!Object.hasOwn(DIFFICULTIES,v.difficulty))return null;
 if(!Number.isSafeInteger(v.score)||v.score<0||!Number.isFinite(v.health)||v.health<=0||v.health>100)return null;
 if(!Number.isSafeInteger(v.savedAt)||v.savedAt<1)return null;
 // Optional inventory addition is backwards compatible with existing v1 records.
 if(v.plasmaPicked!==undefined&&typeof v.plasmaPicked!=='boolean')return null;
 return Object.freeze({version:CAMPAIGN_CHECKPOINT_VERSION,mode:'campaign',checkpoint:CHECKPOINT,difficulty:v.difficulty,score:v.score,health:v.health,savedAt:v.savedAt,...(v.plasmaPicked===true?{plasmaPicked:true}:{})});
}
export function readMarsCheckpoint(storage){
 try{
  const raw=store(storage).getItem(CAMPAIGN_CHECKPOINT_KEY);
  if(typeof raw!=='string'||raw.length>2048)return null;
  return validRecord(JSON.parse(raw));
 }catch{return null;}
}
// Call exclusively from the MarsTransfer successful playable-arrival
// callback. The explicit campaign + arrival marker rejects unrelated modes.
export function saveMarsCheckpoint({mode,checkpoint,difficulty,score,health=100,plasmaPicked=false}={},storage){
 try{
  const record=validRecord({version:CAMPAIGN_CHECKPOINT_VERSION,mode,checkpoint,difficulty,score,health,plasmaPicked,savedAt:Date.now()});
  if(!record)return false;
  const target=store(storage);target.setItem(CAMPAIGN_CHECKPOINT_KEY,JSON.stringify(record));
  const saved=readMarsCheckpoint(target);
  return Boolean(saved&&saved.savedAt===record.savedAt&&saved.difficulty===record.difficulty&&saved.score===record.score&&saved.health===record.health&&saved.plasmaPicked===record.plasmaPicked);
 }catch{return false;}
}
export function clearMarsCheckpoint(storage){
 try{const target=store(storage);target.removeItem(CAMPAIGN_CHECKPOINT_KEY);return target.getItem(CAMPAIGN_CHECKPOINT_KEY)===null;}
 catch{return false;}
}

/** Menu presentation only. The controller supplies the actual verified restore
 * and campaign start callbacks. It never writes a story unlock on its own. */
export class CampaignCheckpointMenu{
 constructor({mode=()=> 'campaign',isReady=()=>true,onResume=()=>false,storage,document:doc=globalThis.document}={}){
  this.mode=mode;this.isReady=isReady;this.onResume=onResume;this.storage=storage;this.doc=doc;this.pending=null;this.previousFocus=null;
  this.button=doc.getElementById('continueCampaign');this.note=doc.getElementById('checkpointNote');this.start=doc.getElementById('startBtn');this.actions=doc.querySelector('.primary-actions');
  this.dialog=doc.getElementById('checkpointResetConfirm');this.confirm=doc.getElementById('confirmCheckpointReset');this.cancel=doc.getElementById('cancelCheckpointReset');this.error=doc.getElementById('checkpointResetError');
  this.originalLabel=this.start.firstChild?.nodeType===3?this.start.firstChild.nodeValue:'НАЧАТЬ ПРОТОКОЛ ';
  this.button.addEventListener('click',()=>this.resume());
  this.confirm.addEventListener('click',()=>this.confirmNew());
  this.cancel.addEventListener('click',()=>this.close());
  doc.addEventListener('keydown',e=>{if(!this.dialog.hidden&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.close();}},true);
  globalThis.addEventListener?.('storage',e=>{if(e.key===CAMPAIGN_CHECKPOINT_KEY||e.key===null)this.refresh();});
  this.refresh();
 }
 refresh(){
  const data=readMarsCheckpoint(this.storage),visible=Boolean(data)&&this.mode()==='campaign';
  this.button.hidden=!visible;this.button.disabled=!visible||!this.isReady();this.note.hidden=!visible;
  this.actions?.classList.toggle('has-mars-checkpoint',visible);
  if(visible)this.note.textContent='Сохранено на этом устройстве: Глава II · Марс · '+DIFFICULTIES[data.difficulty].label+' · '+data.score.toLocaleString('ru-RU')+' очк.';
  if(this.start.firstChild?.nodeType===3)this.start.firstChild.nodeValue=visible?'НОВАЯ КАМПАНИЯ ':this.originalLabel;
  return data;
 }
 resume(){
  const data=readMarsCheckpoint(this.storage);
  if(!data||this.mode()!=='campaign'||!this.isReady()){this.refresh();return false;}
  try{
   const result=this.onResume(data);
   if(result===false){this.note.hidden=false;this.note.textContent='Не удалось продолжить. Сохранение Марса не удалено.';return false;}
   return true;
  }catch{this.note.hidden=false;this.note.textContent='Не удалось продолжить. Сохранение Марса не удалено.';return false;}
 }
 requestNew(action,mode=this.mode()){
  if(typeof action!=='function')return false;
  if(mode!=='campaign'||!readMarsCheckpoint(this.storage)){action();return true;}
  this.pending=action;this.previousFocus=this.doc.activeElement;this.error.hidden=true;this.dialog.hidden=false;this.cancel.focus();return false;
 }
 close({restoreFocus=true}={}){
  this.dialog.hidden=true;this.pending=null;this.error.hidden=true;
  const focus=this.previousFocus;this.previousFocus=null;if(restoreFocus)focus?.focus?.();
 }
 confirmNew(){
  if(!this.pending)return false;
  if(!clearMarsCheckpoint(this.storage)){
   this.error.hidden=false;this.error.textContent='Не удалось удалить сохранение. Кампания не перезапущена.';return false;
  }
  const action=this.pending;this.close({restoreFocus:false});this.refresh();action();return true;
 }
}
