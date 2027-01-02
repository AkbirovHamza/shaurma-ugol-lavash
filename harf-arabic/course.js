(() => {
 'use strict';
 const {letters,similarGroups,words}=window.ARABIC_DATA;
 const progress=window.HARF_PROGRESS;
 const key='harf.course.v1',root=document.getElementById('course'),alphabet=document.getElementById('alphabet');
 const pool=n=>letters.slice(n*4,n*4+4);
 const node=(type,cls,txt)=>{const a=document.createElement(type);if(cls)a.className=cls;if(txt!=null)a.textContent=txt;return a;};
 const ar=(str,cls='')=>{let a=node('span','ar '+cls,str);a.lang='ar';a.dir='rtl';return a;};
 const action=(txt,fn,kind='flat-btn next')=>{let b=node('button',kind,txt);b.type='button';b.onclick=fn;return b;};
 const link=(txt,hash,cls)=>{let a=node('a',cls,txt);a.href=hash;return a;};
 const rand=a=>{let c=a.slice();for(let i=c.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[c[j],c[i]]=[c[i],c[j]];}return c;};
 const pf=n=>String(n).padStart(2,'0');
 let scores=Array(7).fill(null), active=-1,card=0,revealed=false,stage='cards',round=null;
 try { const s=JSON.parse(localStorage.getItem(key));if(Array.isArray(s))scores=scores.map((_,i)=>Number.isInteger(s[i])&&s[i]>=0&&s[i]<=12?s[i]:null); }catch(_){}
 for(let i=1;i<7;i++)if(scores[i-1]===null||scores[i-1]<10)scores[i]=null;
 const unlocked=i=>i>=0 && i<7 && (i===0||scores.slice(0,i).every(x=>x!=null && x>=10));
 const full=()=>scores.every(s=>s!=null&&s>=10);
 function saveScore(id,score){scores[id]=Math.max(scores[id]??0,score);try {localStorage.setItem(key,JSON.stringify(scores));}catch(_){}}
 function question(t,type,targets,prev=-1){
  const fam=similarGroups.find(g=>g.includes(t.letter))||[];
  let choices=rand(letters.filter(x=>x.id!==t.id&&fam.includes(x.letter)));
  const seen=new Set([t.id,...choices.map(x=>x.id)]);
  choices.push(...rand(targets.filter(x=>!seen.has(x.id))));choices.forEach(x=>seen.add(x.id));
  choices.push(...rand(letters.filter(x=>!seen.has(x.id))));choices=choices.slice(0,3);
  const pos=rand([0,1,2,3].filter(x=>x!==prev))[0];choices.splice(pos,0,t);
  return {t,type,choices,pos};
 }
 const sessionKey='harf.session.v1';
 function sessionScope(){return round?.review?'review':String(active+1);}
 function readSessions(){try{const x=JSON.parse(localStorage.getItem(sessionKey));return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch(_){return {};}}
 function saveRound(){
  if(!round?.current)return;
  try{const x=readSessions();x[sessionScope()]=round;localStorage.setItem(sessionKey,JSON.stringify(x));}catch(_){}
 }
 function dropRound(scope=sessionScope()){
  try{const x=readSessions();delete x[scope];localStorage.setItem(sessionKey,JSON.stringify(x));}catch(_){}
 }
 function restoreRound(scope){
  const r=readSessions()[scope],review=scope==='review',lessonId=Number(scope)-1;
  if(!r||r.review!==review||!Array.isArray(r.targets)||!Array.isArray(r.deck)||!Array.isArray(r.pending))return null;
  const byId=id=>letters.find(l=>l.id===id);
  const targetIds=r.targets.map(l=>l?.id),targets=targetIds.map(byId);
  if(!targets.length||targets.some(l=>!l)||new Set(targetIds).size!==targets.length)return null;
  if(!review&&(targets.length!==4||!pool(lessonId).every(l=>targetIds.includes(l.id))))return null;
  const num=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(!num(r.at,0,review?0:12)||!num(r.turn,0,64)||r.answered!==r.turn||r.at>r.turn||!num(r.correct,0,12)||!num(r.extraRetries,0,review?8:12)||!num(r.prev,0,3)||r.pending.length>3)return null;
  const descriptor=q=>{const t=byId(q?.t?.id);return t&&['glyph','name'].includes(q?.type)?{t,type:q.type}:null;};
  const deck=r.deck.map(descriptor);
  if(deck.some(q=>!q)||deck.length!==(review?0:12)||(!review&&(deck.some(q=>!targetIds.includes(q.t.id))||deck.filter(q=>q.type==='glyph').length!==6||targets.some(l=>deck.filter(q=>q.t.id===l.id).length!==3))))return null;
  const pending=r.pending.map(q=>{const d=descriptor(q);return d&&num(q.due,r.turn+1,r.turn+3)?{...d,due:q.due}:null;});
  if(pending.some(q=>!q)||new Set(pending.map(q=>q.due)).size!==pending.length)return null;
  const q=r.current,d=descriptor(q),choices=Array.isArray(q?.choices)?q.choices.map(x=>byId(x?.id)):[];
  if(!d||typeof q.scored!=='boolean'||typeof q.repeat!=='boolean'||choices.length!==4||choices.some(l=>!l)||new Set(choices.map(l=>l.id)).size!==4||!num(q.pos,0,3)||q.pos!==r.prev||choices[q.pos].id!==d.t.id)return null;
  if(q.scored&&(review||r.at>=12||deck[r.at].t.id!==d.t.id||deck[r.at].type!==d.type))return null;
  if(r.pick!==null&&!choices.some(l=>l.id===r.pick))return null;
  if(r.correct>r.at+(q.scored&&r.pick===d.t.id?1:0))return null;
  return {targets,review,deck,at:r.at,turn:r.turn,correct:r.correct,pick:r.pick,pending,extraRetries:r.extraRetries,prev:r.prev,current:{...d,choices,pos:q.pos,scored:q.scored,repeat:q.repeat},answered:r.answered};
 }
  function newQuiz(targets){
  let order=[];for(let i=0;i<3;i++){let chunk=rand(targets);if(order.length&&order.at(-1).id===chunk[0].id)chunk.push(chunk.shift());order.push(...chunk);}
  return order.map((t,idx)=>({t,type:idx%2===0?'glyph':'name'}));
 }
 // A failed answer is queued at the third subsequent question (two intervening).
 // Every scored question is presented and assessed once; repetitions are practice.
 // 12 extra repeat chains are allowed in a lesson, after which unresolved letters
 // stay in the difficult collection. This prevents a learner becoming trapped.
 function makeRound(targets,review=false){
  return {targets,review,deck:review?[]:newQuiz(targets),at:0,turn:0,correct:0,pick:null,pending:[],extraRetries:0,prev:-1,current:null,answered:0};
 }
 function nextQuestion(){
  const due=round.pending.findIndex(q=>q.due<=round.turn);
  let descriptor,scored=false,repeat=false;
  if(due>=0){descriptor=round.pending.splice(due,1)[0];repeat=true;}
  else if(round.at<round.deck.length){
   // Do not immediately show a letter waiting for its scheduled repetition.
   let k=round.deck.findIndex((x,i)=>i>=round.at&&!round.pending.some(y=>y.t.id===x.t.id));
   if(k>=round.at){[round.deck[k],round.deck[round.at]]=[round.deck[round.at],round.deck[k]];descriptor=round.deck[round.at];scored=true;}
   else{let safe=round.targets.filter(t=>!round.pending.some(x=>x.t.id===t.id));descriptor=safe.length?{t:rand(safe)[0],type:round.turn%2===0?'glyph':'name'}:round.deck[round.at];if(!safe.length)scored=true;}
  }
  else if(round.pending.length||round.review){
   let targets=round.review?letters.filter(l=>progress.hardIds().includes(l.id)):round.targets;
   if(round.review&&!targets.length&&!round.pending.length)return false;
   if(round.review&&!round.pending.length&&round.answered>=30)return false;
   if(!targets.length)targets=round.targets;
   let safe=targets.filter(t=>!round.pending.some(x=>x.t.id===t.id));
   if(!safe.length){const available=letters.filter((l,i)=>unlocked(Math.floor(i/4))&&!round.pending.some(x=>x.t.id===l.id));safe=available.length?available:targets;}
   descriptor={t:rand(safe)[0],type:round.turn%2===0?'glyph':'name'};
   if(!descriptor.t)return false;
  }else return false;
  const q=question(descriptor.t,descriptor.type,round.targets,round.prev);
  round.prev=q.pos;round.current={...q,scored,repeat};round.pick=null;return true;
 }
 function queueWrong(q){
  if(q.scored||round.extraRetries<(round.review?8:12)){
   if(!q.scored)round.extraRetries++;
   round.pending.push({t:q.t,type:q.type==='glyph'?'name':'glyph',due:round.turn+3});
  }
 }
 function advance(){
  if(round.current.scored)round.at++;
  round.turn++;round.answered++;
  if(nextQuestion()){saveRound();quiz();}
  else if(round.review){dropRound();reviewHome(true);titleFocus();}
  else{saveScore(active,round.correct);dropRound();stage='result';end();titleFocus();}
 }
 function top(tag,title,desc){let box=node('div','intro');const eye=node('p','eyebrow');eye.append(node('span','rule'),document.createTextNode(tag));let h=node('h1','',title);h.append(node('span','period','.'));box.append(eye,h,node('p','lede',desc));return box;}
 function titleFocus(){const h=root.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});} window.scrollTo({top:0,behavior:'instant'});}
 function resetDeck(i){active=i;card=0;revealed=false;stage='cards';round=null;}
 function division(){return link('← Все уроки','#lessons','back-link')}
 function deckLabel(i){return 'Урок '+(i+1)}
 function list(){
  root.replaceChildren(top('ПРАКТИКУМ / КУРС','Семь уроков','В каждом уроке четыре буквы и короткий тест. Наберите 10 из 12, чтобы открыть следующий.'));
  const boxes=node('div','lesson-grid');for(let i=0;i<7;i++){
   let open=unlocked(i),done=scores[i]!=null&&scores[i]>=10;
   let a=open?link('','#lesson-'+(i+1),'lesson-tile '+(done?'done':'available')):node('div','lesson-tile locked');
   a.dataset.lesson=String(i+1);a.setAttribute('aria-label',deckLabel(i)+'. '+(done?'Пройден, можно повторить':open?'Доступен':'Закрыт'));
   let meta=node('div','lesson-meta');meta.append(node('span','eyebrow','УРОК '+pf(i+1)),node('span','state-badge',done?'Пройден':open?'Доступен':'Закрыт'));
   let row=node('span','lesson-letters');row.dir='rtl';pool(i).forEach(l=>row.append(ar(l.letter)));
   let foot=node('div','lesson-foot');foot.append(node('span','',done?'Лучший результат: '+scores[i]+' / 12':open?(scores[i]!=null?'Лучший результат: '+scores[i]+' / 12':'4 буквы · 12 вопросов'):'После урока '+i));if(open)foot.append(node('span','go-arrow','↗'));
   a.append(meta,row,foot);boxes.append(a);
  }root.append(boxes);
 }
 function lesson(){
  window.HARF_AUDIO.stop();
  root.replaceChildren(division(),top('УРОК '+pf(active+1)+' / КАРТОЧКИ','Четыре буквы','Под буквой — приблизительное звучание по-русски. Кнопка со звуком читает название буквы. После четырёх карточек — тест.'));
  let shell=node('div','lesson-study'),l=pool(active)[card];
  let step=node('div','step-line');step.append(node('strong','','Знакомство с буквами'),node('span','index-text',(card+1)+' / 4'));
  const btn=action('',()=>{revealed=!revealed;lesson();root.querySelector('.study-flip').focus({preventScroll:true});},'card study-flip'+(revealed?' back':''));
  btn.setAttribute('aria-expanded',String(revealed));
  btn.append(node('span','face-label',revealed?'НАЗВАНИЕ И ФОРМЫ':'ЛИЦЕВАЯ СТОРОНА'));
  let face=node('span','card-mid');if(!revealed) face.append(ar(l.letter,'glyph'));
  else{face.append(node('span','letter-name',l.name));let group=node('span','form-line');[['initial','В начале'],['medial','В середине'],['final','В конце']].forEach(([f,t])=>{let bx=node('span','form-box');bx.append(ar(l[f]),node('small','',t));group.append(bx);});face.append(group);if(!l.joinsNext)face.append(node('span','join-note','Не соединяется с буквой слева.'));}
  btn.append(face,node('span','card-action',revealed?'↺ Вернуть букву':'↺ Посмотреть ответ'));
  const bar=node('div','move-row');const back=action('← Назад',()=>{card--;revealed=false;lesson();},'flat-btn');back.disabled=card===0;
  let progress=node('div','four-pips');for(let i=0;i<4;i++){let p=node('i',i<=card?'on':'');progress.append(p);}
  bar.append(back,progress,action(card===3?'К тесту →':'Дальше →',()=>{if(card===3){start();}else{card++;revealed=false;lesson();}}));
  const specimen=node('div','letter-specimen'),listen=window.HARF_AUDIO.create(); listen.setLetter(l);
  specimen.append(btn,listen.host);shell.append(step,specimen,window.HARF_PRONUNCIATION(l),bar);root.append(shell);
 }
 function start(){window.HARF_AUDIO.stop();round=makeRound(pool(active));stage='quiz';nextQuestion();saveRound();quiz();titleFocus();}
 function quiz(){
  const q=round.current, review=round.review;
  const extra=!q.scored&&!review;
  root.replaceChildren(review?action('← К трудным буквам',()=>{dropRound();reviewHome();titleFocus();},'flat-btn back-link review-back'):division(),top(review?'ПОВТОРЕНИЕ / ТЕСТ':'УРОК '+pf(active+1)+(extra?' / ЗАКРЕПЛЕНИЕ':' / ТЕСТ'),review?'Повторяем буквы':extra?'Закрепим букву':'Проверьте себя',extra?'Дополнительное повторение не влияет на результат из 12.':review?'Три верных ответа подряд — и буква больше не трудная.':'Выберите один из четырёх вариантов.'));
  const shell=node('div','quiz-shell'),meta=node('div','step-line');meta.append(node('strong','',review?'Ответов: '+round.answered:extra?'Повторение без баллов':'Вопрос '+(round.at+1)+' из 12'),node('span','index-text',review?'ТРУДНЫХ: '+progress.hardIds().length:'ВЕРНО: '+round.correct));
  shell.dataset.mode=review?'review':extra?'practice':'scored';
  shell.dataset.turn=String(round.turn+1);if(q.repeat)shell.dataset.repeat='true';
  let meter=node('div','question-rail');let fill=node('i');fill.style.width=(review?Math.min(100,round.answered/30*100):Math.min(100,(round.at+(q.scored?1:0))/12*100))+'%';meter.append(fill);
  let ask=node('div','ask-box');ask.append(node('h2','ask-prompt',q.type==='glyph'?'Как называется эта буква?':'Какая это буква?'),q.type==='glyph'?ar(q.t.letter,'quiz-glyph'):node('p','quiz-name',q.t.name));
  let options=node('div','options');q.choices.forEach((v,i)=>{
   let choice=action('',()=>{
    if(round.pick!==null)return; round.pick=v.id; const ok=v.id===q.t.id;if(ok&&q.scored)round.correct++;if(!ok)queueWrong(q);
    window.dispatchEvent(new CustomEvent('harf:answer',{detail:{letter:q.t.id,correct:ok,source:review?'review':'lesson',lesson:review?null:active+1,scored:q.scored}}));
    saveRound();quiz();root.querySelector('.feedback').focus({preventScroll:true});
   },'choice');choice.dataset.choice=v.id;choice.append(node('span','choice-num',String(i+1)),q.type==='glyph'?node('span','',v.name):ar(v.letter,'answer-glyph'));
   if(round.pick!==null){choice.disabled=true;if(v.id===q.t.id){choice.classList.add('correct');choice.append(node('span','choice-mark','✓'));}else if(v.id===round.pick){choice.classList.add('wrong');choice.append(node('span','choice-mark','×'));}}options.append(choice);
  });
  shell.append(meta,meter,ask,options);
  if(round.pick!==null){
   const ok=round.pick===q.t.id;let result=node('div','feedback '+(ok?'good':'retry'));result.tabIndex=-1;
   let text=node('div','');text.append(node('strong','',ok?'Верно!':'Пока не так.'));if(!ok){let sub=node('span','');sub.append(document.createTextNode('Правильный ответ: '),q.type==='glyph'?document.createTextNode(q.t.name):ar(q.t.letter));text.append(sub);}
   const finished=!review&&round.at+(q.scored?1:0)===12&&!round.pending.length;
   result.append(text,action(finished?'Итог →':'Дальше →',()=>{advance();const focus=root.querySelector('.ask-prompt');if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}}));shell.append(result);
  } 
  if(review) shell.append(action('Завершить повторение',()=>{dropRound();reviewHome();titleFocus();},'flat-btn stop-review'));
  root.append(shell);
 }
 function end(){
  let passed=round.correct>=10;root.replaceChildren(division(),top('УРОК '+pf(active+1)+' / ИТОГ',passed?'Урок пройден':'Ещё одна попытка',passed?(active===6?'Вы завершили все семь уроков. Любой урок можно пройти ещё раз.':'Следующий урок открыт. Можно продолжить или закрепить эти четыре буквы.'):'Для зачёта нужно не меньше 10 верных ответов. Можно ещё раз посмотреть буквы и повторить тест.'));
  let shell=node('div','result-shell');shell.append(node('span','eyebrow','ВАШ РЕЗУЛЬТАТ'),node('div','score-big',round.correct+' / 12'));
  let actions=node('div','result-actions');if(passed&&active<6)actions.append(link('Следующий урок →','#lesson-'+(active+2),'flat-btn next'));else if(passed)actions.append(link('К урокам','#lessons','flat-btn next'));
  actions.append(action('Повторить урок',()=>{resetDeck(active);lesson();titleFocus();},passed?'flat-btn':'flat-btn next'));if(progress.hardIds().length)actions.append(link('Повторить трудные','#review','flat-btn text-link'));shell.append(actions);root.append(shell);
 }
 function reviewHome(done=false){
  round=null;stage='cards';
  const hard=letters.filter(l=>progress.hardIds().includes(l.id));
  root.replaceChildren(top('ПРАКТИКУМ / ПОВТОРЕНИЕ','Трудные буквы',hard.length?'Вернитесь к буквам, в которых были ошибки. Три верных ответа подряд уберут букву из списка.':done?'Отлично! Сейчас трудных букв нет.':'Здесь появятся буквы, в которых вы ошибётесь во время занятий.'));
  const box=node('div','lesson-study');
  if(hard.length){
   box.append(node('p','eyebrow','БУКВ ДЛЯ ПОВТОРЕНИЯ: '+hard.length));
   const grid=node('div','hard-grid');
   hard.forEach(l=>{const stat=progress.row(l.id),item=node('div','hard-tile');item.append(ar(l.letter,'hard-letter'),node('strong','',l.name),node('small','',stat.consecutive+' / 3 подряд'));grid.append(item);});box.append(grid,action('Повторить трудные →',()=>{round=makeRound(hard,true);nextQuestion();saveRound();quiz();titleFocus();}));
  }else{box.append(node('p','empty-message','Можно спокойно продолжать знакомство с алфавитом.'),link('Перейти к урокам','#lessons','flat-btn next text-link'));}
  root.append(box);
 }
 function wordsScreen(){
  root.replaceChildren(top('ПРАКТИКУМ / ЧТЕНИЕ','Первые слова',full()?'Прочитайте слово справа налево. Нажмите на карточку, чтобы услышать слово и увидеть перевод.':'Этот раздел откроется после завершения всех семи уроков.'));
  if(!full()){const box=node('div','lesson-study');box.append(node('p','empty-message','Сначала познакомьтесь со всеми 28 буквами.'),link('К урокам','#lessons','flat-btn next text-link'));root.append(box);return;}
  const grid=node('div','words-grid');
  words.forEach((w,i)=>{
   const tile=node('article','word-tile'),listen=window.HARF_AUDIO.create('word');listen.setWord(i+1);
   const btn=action('',()=>{const on=btn.getAttribute('aria-expanded')==='true';btn.setAttribute('aria-expanded',String(!on));translation.hidden=on;hint.hidden=!on;listen.play();},'word-card');
   btn.setAttribute('aria-expanded','false');const header=node('span','word-index','СЛОВО '+pf(i+1));
   const whole=ar(w.word,'word-whole');const parts=node('span','word-parts');parts.dir='rtl';w.letters.forEach(l=>parts.append(ar(l)));
   const hint=node('span','translation','Показать перевод'),translation=node('span','translation visible',w.translation);translation.hidden=true;
   btn.append(header,whole,parts,hint,translation);tile.append(btn,listen.host);grid.append(tile);
  });root.append(grid);
  const extra=node('div','exercise-teaser');extra.append(node('strong','','Проверьте, как узнаёте буквы в словах'),link('Найти букву в слове →','#exercise','flat-btn next text-link'));root.append(extra);
 }
 function progressScreen(){
  const passed=scores.filter(s=>s!=null&&s>=10).length,hard=letters.filter(l=>progress.hardIds().includes(l.id));
  root.replaceChildren(top('ПРАКТИКУМ / МОИ ЗАНЯТИЯ','Ваш прогресс','Результаты сохраняются на этом устройстве. Аккаунт не нужен.'));
  const grid=node('div','stat-grid');
  for(const [label,value,sub] of [['Изучено букв',passed*4+' / 28','Пройденные уроки: '+passed+' / 7'],['Трудные буквы',String(hard.length),'Три верных ответа подряд для закрепления'],['Дней подряд',String(progress.streak()),'Дни с ответами в заданиях']]){
   const item=node('div','stat-card');item.append(node('span','eyebrow',label),node('strong','',value),node('small','',sub));grid.append(item);
  }root.append(grid);
  let box=node('div','lesson-study');
  box.append(node('h2','mini-heading','Трудные буквы'));
  if(hard.length){const mini=node('div','hard-grid');hard.forEach(l=>{const item=node('div','hard-tile');item.append(ar(l.letter,'hard-letter'),node('strong','',l.name),node('small','',progress.row(l.id).consecutive+' / 3 подряд'));mini.append(item);});box.append(mini,link('Повторить трудные →','#review','flat-btn next text-link'));}
  else box.append(node('p','empty-message','Пока нет букв, требующих повторения.'));
  root.append(box);
  const reset=action('Сбросить прогресс',()=>{if(confirm('Удалить все результаты уроков, трудные буквы и дни занятий? Это действие нельзя отменить.')){progress.reset();scores=Array(7).fill(null);location.hash='#alphabet';location.reload();}},'flat-btn reset-progress');
  root.append(reset);
 }
 function route(){
  window.HARF_AUDIO.stop();
  const hash=location.hash.slice(1),m=/^lesson-([1-7])$/.exec(hash),show=hash==='lessons'||!!m||['review','words','progress','exercise'].includes(hash);alphabet.hidden=show;root.hidden=!show;
  let section=m?'lessons':hash==='exercise'?'words':show?hash:'alphabet';
  document.querySelectorAll('.tabs a').forEach(a=>{let on=a.hash==='#'+section;if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  if(!show){active=-1;return;}
  if(m&&unlocked(Number(m[1])-1)){let n=Number(m[1])-1;if(active!==n){resetDeck(n);const resume=restoreRound(String(n+1));if(resume){round=resume;stage='quiz';}}if(stage==='quiz')quiz();else if(stage==='result')end();else lesson();}
  else{active=-1;round=null;stage='cards';
   if(hash==='review'){const resume=restoreRound('review');if(resume){round=resume;quiz();}else reviewHome();}
   else if(hash==='words')wordsScreen();
   else if(hash==='progress')progressScreen();
   else if(hash==='exercise'&&full()&&window.HARF_EXERCISE){
    root.replaceChildren(link('← Все слова','#words','back-link'));let content=node('section','exercise-content');root.append(content);window.HARF_EXERCISE.mount(content);
   }else if(hash==='exercise')wordsScreen();
   else list();
  }
  titleFocus();
 }
 window.addEventListener('hashchange',route);route();
})();
