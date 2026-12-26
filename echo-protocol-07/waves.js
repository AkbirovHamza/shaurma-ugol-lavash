import {MAX_ACTIVE} from './robots.js';
export const INTERMISSION=5;
export function wavePlan(mode,wave){if(mode==='campaign')return wave===4?{total:1,boss:true}:{total:10,boss:false};return {total:3+(wave-1)*2,boss:false};}
const campaign=[
 ['ЛОГ 01 / СИГНАЛ','ЧУЖАЯ ЧАСТОТА','Машины считают ЭХО ошибкой. Первая запись памяти находится в реакторном блоке.'],
 ['ЛОГ 02 / РАЗРЫВ','ПРОТОКОЛ ЗАЩИТЫ','Они были построены для охраны базы. Сигнал искажен, и теперь охрана атакует источник энергии.'],
 ['ЛОГ 03 / ПАМЯТЬ','НЕИСПРАВНОСТЬ','В журнале станции идентификатор ЭХО отмечен как ядро резервного жизнеобеспечения.'],
 ['ЛОГ 04 / АРХИТЕКТОР','ПОСЛЕДНИЙ СТРАЖ','Архитектор не различает союзников. Уклоняйтесь от щупалец и используйте щит.']
];
const challenge=[
 ['ЛОГ 01 / СИГНАЛ','ПРОБУЖДЕНИЕ','Первый сигнал памяти: машины считают ЭХО аномалией.'],
 ['ЛОГ 02 / РАЗРЫВ','СБОЙ ЗАЩИТЫ','Станция переклассифицировала источник питания как посторонний объект.'],
 ['ЛОГ 03 / ЯДРО','БЕЗ ЭХО','Реактор нестабилен. Ваш модуль связан с его аварийной системой.'],
 ['ЛОГ 04 / РЕЗЕРВ','ПРОТОКОЛ 07','Запись подтверждает: ЭХО не нарушитель, а единственный резерв станции.'],
 ['ЛОГ 05 / ИСТИНА','ВЫ — СТАНЦИЯ','Вы поддерживаете базу в рабочем состоянии. Испытание продолжается до потери сигнала.']
];
export class Waves{
 constructor(robots,screen,{onWin=()=>{},onWave=()=>{}}={}){this.robots=robots;this.screen=screen;this.onWin=onWin;this.onWave=onWave;this.reset('campaign');}
 reset(mode){this.mode=mode;this.robots.mode=mode;this.wave=0;this.state='ship';this.toSpawn=0;this.delay=0;this.index=0;this.bossWave=false;this.spawnDelay=0;}
 begin(){if(this.state!=='ship')return;this.next();}
 next(){this.wave++;const plan=wavePlan(this.mode,this.wave);this.toSpawn=plan.total;this.bossWave=plan.boss;this.index=0;this.spawnDelay=0;this.state='fight';this.onWave(this.wave,plan);const story=(this.mode==='campaign'?campaign:challenge)[this.wave-1];if(story)this.screen.message(...story,5);else this.screen.message('ИСПЫТАНИЕ / '+this.wave,'СИГНАЛ ПОДДЕРЖИВАЕТСЯ','Следующая волна. Продолжайте удерживать станцию.',4);}
 update(dt,player){
  if(this.state==='ship'){if(player.position.z<12.1){this.screen.hint('');this.begin();}return;}
  if(this.state==='break'){this.delay=Math.max(0,this.delay-dt);if(this.delay<=1e-6){this.delay=0;this.next();}return;}
  if(this.state==='finale'){if(!this.robots.bossDeathRemaining){this.state='won';this.onWin();}return;}
  if(this.state!=='fight')return;
  this.spawnDelay=Math.max(0,this.spawnDelay-dt);
  if(this.spawnDelay===0&&this.toSpawn>0){for(let attempts=0;attempts<MAX_ACTIVE&&this.toSpawn>0&&this.robots.active<MAX_ACTIVE;attempts++){const type=this.bossWave?'boss':this.index%5===3?'heavy':this.index%3===2?'small':'normal';if(!this.robots.spawn(player,type)){this.spawnDelay=.3;break;}this.toSpawn--;this.index++;}}
  if(this.toSpawn===0&&this.robots.active===0){this.robots.clearProjectiles();player.grabbed=false;if(this.bossWave&&this.mode==='campaign'){this.state='finale';this.screen.message('ЛОГ 05 / ЯДРО','АРХИТЕКТОР ОТКЛЮЧЁН','Сигнал ядра рассеивается. Протокол эвакуации открыт.',1.25);return;}
   this.state='break';this.delay=INTERMISSION;this.screen.message('ПЕРЕДЫШКА','ЦИКЛ ЗАВЕРШЁН','Восстановите заряд энергокамер. Следующая волна через пять секунд.',INTERMISSION);}
 }
 text(){if(this.state==='ship')return 'В КОРАБЛЕ';if(this.state==='break')return 'ДО ВОЛНЫ '+Math.ceil(this.delay)+'с';if(this.state==='finale')return 'ЯДРО РАССЕИВАЕТСЯ';if(this.state==='won')return 'ПРОТОКОЛ ЗАВЕРШЁН';if(this.bossWave)return 'АРХИТЕКТОР';return 'ЦЕЛИ '+(this.robots.active+this.toSpawn);}
}
