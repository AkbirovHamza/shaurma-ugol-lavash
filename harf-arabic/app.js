(() => {
  'use strict';
  const data = window.ARABIC_DATA;
  const $ = id => document.getElementById(id);
  const flip = $('flip-card'), face = $('face-main'), grid = $('letter-grid');
  function el(tag, cls, txt) {const n = document.createElement(tag); if (cls) n.className=cls; if (txt!=null) n.textContent=txt; return n;}
  function glyph(value, cls) { const n=el('span','ar '+(cls||''),value);n.lang='ar';n.dir='rtl';return n;}
  if (!data || !Array.isArray(data.letters) || !data.letters.length) {
    face.textContent='Не удалось открыть алфавит. Проверьте, что файл data.js лежит рядом с index.html.';
    flip.disabled=true; $('prev').disabled=true; $('next').disabled=true; return;
  }
  const letters = data.letters, key = 'harf.card.v1';
  // Shared between the free atlas and lesson study cards; never rendered during a test.
  function pronunciation(letter) {
    const box=el('section','pronunciation letter-transcription');
    box.setAttribute('aria-label','Произношение буквы');
    const sound=data.sounds?.[letter.letter];
    if(!sound){box.hidden=true;return box;}
    const row=el('p','pron-row'),ipa=el('bdi','pron-ipa',sound.ipa);
    ipa.dir='ltr';ipa.title='Международный фонетический алфавит';
    row.append(el('span','pron-label','Звук в слове: '),el('strong','pron-sound',sound.ru),document.createTextNode(' '),ipa);
    box.append(row,el('p','pron-hint',sound.hint));
    return box;
  }
  window.HARF_PRONUNCIATION=pronunciation;
  let index=0, back=false, soundBox=null;
  const listen = window.HARF_AUDIO.create(); $('alphabet-specimen').append(listen.host);
  try {const saved=Number(localStorage.getItem(key)); if(Number.isInteger(saved) && saved>=0 && saved<letters.length) index=saved;} catch(_) {}
  function draw(animate=true) {
    const l=letters[index]; listen.setLetter(l);
    if(!soundBox || soundBox.dataset.letter!==String(l.id)){
      const nextBox=pronunciation(l);nextBox.dataset.letter=String(l.id);
      if(soundBox)soundBox.replaceWith(nextBox);else $('alphabet-specimen').after(nextBox);
      soundBox=nextBox;
    }
    $('card-count').textContent=String(index+1).padStart(2,'0')+' / '+letters.length;
    $('rail-fill').style.width=((index+1)*100/letters.length)+'%';
    $('face-label').textContent=back?'ОБОРОТНАЯ СТОРОНА':'ЛИЦЕВАЯ СТОРОНА';
    $('flip-text').textContent=back?'Вернуть букву':'Посмотреть ответ';
    flip.classList.toggle('back',back);
    flip.setAttribute('aria-expanded',String(back));
    flip.setAttribute('aria-label',back?('Буква '+l.name+'. Формы: в начале '+l.initial+', в середине '+l.medial+', в конце '+l.final+'. Вернуть букву.'):('Буква '+(index+1)+' из '+letters.length+': '+l.letter+'. Показать название и формы.'));
    $('prev').disabled=index===0; $('next').disabled=index===letters.length-1;
    face.replaceChildren();
    if(!back) face.append(glyph(l.letter,'glyph'));
    else{
      face.append(el('span','letter-name',l.name));
      const forms=el('span','form-line');
      for(const [field,title] of [['initial','В начале'],['medial','В середине'],['final','В конце']]){
        const box=el('span','form-box');box.append(glyph(l[field]),el('small','',title));forms.append(box);
      }
      face.append(forms);
      if(!l.joinsNext) face.append(el('span','join-note','Не соединяется с буквой слева.'));
    }
    [...grid.children].forEach((b,i)=>{if(i===index)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
    if(animate){flip.classList.remove('card-turn');void flip.offsetWidth;flip.classList.add('card-turn');}
  }
  function go(i, scroll=false){
    if(i<0 || i>=letters.length)return;
    index=i;back=false;
    try{localStorage.setItem(key,String(i));}catch(_){}
    draw();
    if(scroll && matchMedia('(max-width:740px)').matches) {
      flip.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    }
  }
  letters.forEach((l,i)=>{const b=el('button','ar',l.letter);b.type='button';b.lang='ar';b.dir='rtl';b.setAttribute('aria-label','Буква '+(i+1)+': '+l.name);b.addEventListener('click',()=>{go(i,true);listen.play();});grid.append(b);});
  flip.addEventListener('click',()=>{back=!back;draw()});
  $('next').addEventListener('click',()=>go(index+1));
  $('prev').addEventListener('click',()=>go(index-1));
  $('alphabet').addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowRight' || e.key==='ArrowLeft'){e.preventDefault();go(index+(e.key==='ArrowRight'?1:-1));}});
  draw(false);
})();
