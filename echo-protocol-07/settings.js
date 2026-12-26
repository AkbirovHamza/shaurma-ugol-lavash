// Display quality and game difficulty are separate, bounded local settings.
// None of the rendering options change gameplay state or simulation time.
export const QUALITY_LEVELS=Object.freeze(['auto','low','medium','high']);
export const DIFFICULTIES=Object.freeze({
 easy:Object.freeze({label:'Лёгкая',speed:.79,cadence:1.28,bossHp:72,bossMove:.85,grabFirst:2.9,grabCycle:7.6,slamFirst:5.0,slamCycle:9.1}),
 normal:Object.freeze({label:'Нормальная',speed:1,cadence:1,bossHp:120,bossMove:1,grabFirst:2.2,grabCycle:6,slamFirst:3.8,slamCycle:7.6}),
 hard:Object.freeze({label:'Сложная',speed:1.19,cadence:.83,bossHp:150,bossMove:1.11,grabFirst:1.85,grabCycle:5.3,slamFirst:3.2,slamCycle:6.7}),
 ultra:Object.freeze({label:'Ультра',speed:1.38,cadence:.71,bossHp:250,bossMove:1.23,knockSpeed:18,grabFirst:1.55,grabCycle:4.7,slamFirst:2.8,slamCycle:5.9})
});
export const QUALITY_PROFILES=Object.freeze({
 auto:Object.freeze({shadows:true,shadowSize:1024,soft:true}),
 low:Object.freeze({shadows:false,shadowSize:512,soft:false}),
 medium:Object.freeze({shadows:true,shadowSize:1024,soft:false}),
 high:Object.freeze({shadows:true,shadowSize:2048,soft:true})
});
export function qualityScale(tier,dpr=1){const ratio=Number.isFinite(dpr)&&dpr>0?dpr:1;return tier==='low'?.68:tier==='medium'?Math.min(ratio,1.05):tier==='high'?Math.min(1.75,Math.max(1.35,ratio)):Math.min(ratio,1.35);}
export function readChoice(key,allowed,fallback,storage){try{const v=(storage||globalThis.localStorage).getItem(key);return allowed.includes(v)?v:fallback;}catch{return fallback;}}
export function saveChoice(key,value,storage){try{(storage||globalThis.localStorage).setItem(key,value);return true;}catch{return false;}}
export function bestRecordKey(mode,difficulty){return 'echo-protocol-07.best.'+mode+(difficulty==='normal'?'':'.'+difficulty);}
