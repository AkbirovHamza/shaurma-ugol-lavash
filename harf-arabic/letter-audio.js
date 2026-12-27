/* Shared local playback for letters and words, only on user request. */
(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  let active = null;
  function stop(){
    const current=active;
    if(!current)return;
    active=null;
    current.player.onended=null; current.player.onerror=null;
    current.player.pause();
    current.view.setPlaying(false);
  }
  function create(kind='letter'){
    const word=kind==='word',limit=word?10:28;
    const host=document.createElement('div'),button=document.createElement('button'),
      icon=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use'),
      label=document.createElement('span'),notice=document.createElement('span');
    host.className=word?'word-audio':'letter-audio';button.type='button';button.className='listen-btn'+(word?' word-listen-btn':'');
    icon.setAttribute('class','line-ico');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    icon.append(use);button.append(icon,label);notice.className='listen-notice';notice.setAttribute('role','status');
    host.append(button,notice);
    let id=0;
    function setPlaying(on){
      button.dataset.playing=String(on);
      label.textContent=on?'Остановить':'Прослушать';
      button.setAttribute('aria-label',(word?(on?'Остановить запись слова':'Прослушать слово'):(on?'Остановить запись':'Прослушать название буквы'))+' '+id);
      use.setAttribute('href',on?'#audio-stop':'#audio-speaker');
    }
    function setId(value){
      if(value===id)return;
      if(active?.view===view)stop();
      id=value;notice.textContent='';setPlaying(false);
    }
    const view={host,setPlaying,play,setLetter(letter){setId(letter.id);},setWord(index){setId(index);}};
    function play(){
      if(!Number.isInteger(id)||id<1||id>limit)return;
      stop();notice.textContent='';
      // Construct a player only in a user gesture. Its source is always packaged locally.
      const player=new Audio(),current={player,view};active=current;
      player.preload='none';
      player.src='assets/audio/'+(word?'words/':'')+String(id).padStart(2,'0')+'.mp3';
      const finish=()=>{if(active===current)stop();};
      const fail=()=>{if(active!==current)return;stop();notice.textContent='Не удалось включить запись. Нажмите ещё раз.';};
      player.onended=finish;player.onerror=fail;setPlaying(true);
      try {const attempt=player.play();if(attempt)attempt.catch(fail);} catch(_){fail();}
    }
    button.addEventListener('click',()=>{if(active?.view===view)stop();else play();});
    return view;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.HARF_AUDIO=Object.freeze({create,stop});
})();
