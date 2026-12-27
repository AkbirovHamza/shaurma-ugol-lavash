(() => {
 'use strict';
 const key='harf.progress.v1';
 const scoreKey='harf.course.v1';
 const ids=new Set(window.ARABIC_DATA.letters.map(l=>l.id));
 const dateString=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const yesterday=(d=new Date())=>dateString(new Date(d.getFullYear(),d.getMonth(),d.getDate()-1,12));
 const int=(v,limit)=>Number.isInteger(v)&&v>=0&&v<=limit?v:0;
 const read=(k)=>{try{return JSON.parse(localStorage.getItem(k));}catch(_){return null;}};
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}};
 const base=()=>({letters:{},days:{last:null,count:0}});
 function validDay(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s>dateString())return false;let d=new Date(s+'T12:00:00');return !isNaN(d)&&dateString(d)===s;}
 function restore(){const s=read(key),out=base();if(!s||typeof s!=='object')return out;
  for(const id of ids){const row=s.letters?.[id];if(row&&typeof row==='object')out.letters[id]={mistakes:int(row.mistakes,1000000000),consecutive:int(row.consecutive,3)};}
  if(s.days&&validDay(s.days.last))out.days={last:s.days.last,count:int(s.days.count,1000000)};
  return out;
 }
 let state=restore();
 function day(){let t=dateString();if(state.days.last!==t){state.days={last:t,count:state.days.last===yesterday()?Math.min(1000000,state.days.count+1):1};}}
 function hardIds(){return [...ids].filter(id=>{const r=state.letters[id];return r?.mistakes>0&&r.consecutive<3;});}
 function register(id,correct){if(!ids.has(id)||typeof correct!=='boolean')return;
  const r=state.letters[id]||{mistakes:0,consecutive:0};
  if(correct)r.consecutive=Math.min(3,r.consecutive+1);else{r.mistakes=Math.min(1000000000,r.mistakes+1);r.consecutive=0;}
  state.letters[id]=r;day();write(key,state);
 }
 function reset(){state=base();for(const k of [key,scoreKey,'harf.card.v1','harf.session.v1'])try{localStorage.removeItem(k);}catch(_){}}
 window.addEventListener('harf:answer',e=>{register(e.detail?.letter,e.detail?.correct);});
 window.HARF_PROGRESS={
  hardIds,
  row(id){return {...(state.letters[id]||{mistakes:0,consecutive:0})};},
  streak(){return state.days.last===dateString()||state.days.last===yesterday()?state.days.count:0;},
  reset
 };
})();
