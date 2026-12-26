(() => {
 'use strict';
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
 const S=window.SHOP, $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const byId=new Map(S.items.map(p=>[p.id,p])), extra=new Map(S.extras.map(e=>[e.id,e]));
 const money=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽', K='ugol.cart.v1', LAST='ugol.mix.v1';
 function safeGet(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
 function safeSet(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true;}catch{return false;}}
 const rowKey=(i,ee)=>i+'|'+ee.join('.');
 function clean(data){
  if(!Array.isArray(data))return [];
  const rows=new Map();
  for(const entry of data.slice(0,320)){
   if(!entry||!byId.has(entry.id)||!Number.isInteger(entry.qty)||entry.qty<=0)continue;
   const ex=byId.get(entry.id).type==='wrap'&&Array.isArray(entry.ex)?S.extras.filter(o=>entry.ex.includes(o.id)).map(o=>o.id):[];
   const key=rowKey(entry.id,ex),old=rows.get(key);rows.set(key,{id:entry.id,ex,qty:Math.min(99,entry.qty+(old?.qty??0))});
  }return [...rows.values()];
 }
 let cart=clean(safeGet(K)),last=clean(safeGet(LAST)),cat='all',current=null,qty=1,selected=[],timer,ready=false;
 const unit=r=>byId.get(r.id).price+r.ex.reduce((sum,key)=>sum+extra.get(key).price,0);
 const total=()=>cart.reduce((sum,r)=>sum+unit(r)*r.qty,0);
 const sumQty=()=>cart.reduce((s,r)=>s+r.qty,0);
 function toast(s){const t=$('#toast');clearTimeout(timer);t.textContent=s;timer=setTimeout(()=>{t.textContent=''},2600);}
 function node(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
 function button(label,cls,fn){let e=node('button',cls,label);e.type='button';e.addEventListener('click',fn);return e;}
 function refresh(){let count=sumQty();$('#bagCount').textContent=count;$('#bagBtn').setAttribute('aria-label','Корзина: '+count+' позиций, '+money(total()));$('#mobileCount').textContent='· '+count;$('#mobileTotal').textContent=money(total());$('#mobileCart').hidden=count===0;document.body.classList.toggle('has-cart',count>0);$('#repeat').hidden=!last.length;}
 function commit(){const ok=safeSet(K,cart);refresh();pulseCart();if(!ok)toast('Хранилище недоступно: корзина останется до закрытия страницы.');}
 // Only brief tactile feedback; no timers or layout shifts, and motion preferences are respected.
 function pulseCart(){if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(const el of [$('#bagCount'),$('#mobileTotal')]){if(!el?.animate)continue;el.getAnimations?.().forEach(a=>a.cancel());el.animate([{transform:'scale(1)'},{transform:'scale(1.1)'},{transform:'scale(1)'}],{duration:225,easing:'ease-out'});}
 }
 for(const [key,name] of Object.entries(S.categories)){
  const b=button(name,'filter',()=>{if(cat!==key){cat=key;drawMenu();}});b.dataset.type=key;const n=node('span','filter-count',String(S.items.filter(p=>key==='all'||p.type===key).length).padStart(2,'0'));n.setAttribute('aria-hidden','true');b.append(n);$('#filters').append(b);
 }
 function drawMenu(){
  $$('#filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===cat)));let grid=$('#grid');if(reveal)for(const a of grid.children)reveal.unobserve(a);grid.replaceChildren();
  S.items.forEach((p,index)=>{if(cat!=='all'&&p.type!==cat)return;let a=node('article','item');a.dataset.id=p.id;if(index===0&&cat==='all')a.classList.add('lead');
   const pic=node('div','thumb'),img=node('img');img.src='assets/'+p.id+'.webp';img.width=680;img.height=680;img.alt=p.name+' — иллюстрация подачи';img.loading='lazy';img.decoding='async';
   pic.append(img);const code=node('span','item-code',String(index+1).padStart(2,'0')+' / '+String(S.items.length).padStart(2,'0'));code.setAttribute('aria-hidden','true');pic.append(code);if(p.accent)pic.append(node('small','',p.accent));
   let foot=node('div','buyrow');const b=button(p.type==='wrap'?'Собрать':'Добавить','buy',()=>openProduct(p));b.setAttribute('aria-label',(p.type==='wrap'?'Собрать: ':'Добавить: ')+p.name);let plus=node('span','','+');plus.setAttribute('aria-hidden','true');b.append(plus);foot.append(node('b','money',money(p.price)),b);
   let info=node('div','item-info');info.append(node('span','item-meta',S.categories[p.type]+' · '+p.size),node('h3','',p.name),node('p','',p.ingredients),foot);a.append(pic,info);grid.append(a);if(reveal)reveal.observe(a);
  });
 }
 function openProduct(p){$('#productThumb').src='assets/'+p.id+'.webp';current=p;qty=1;selected=[];$('#prodName').textContent=p.name;$('#prodDesc').textContent=p.size+' · '+p.ingredients;
  $('#extras').hidden=p.type!=='wrap';const panel=$('#options');panel.replaceChildren();
  if(p.type==='wrap')S.extras.forEach(o=>{const l=node('label','option'),input=node('input');input.type='checkbox';input.value=o.id;input.addEventListener('change',()=>{selected=$$('#options input:checked').map(i=>i.value);productPrice();});l.append(input,node('span','',o.name),node('span','',o.price?'+'+money(o.price):'Бесплатно'));panel.append(l);});
  productPrice();$('#product').showModal();
 }
 function productPrice(){let added=selected.reduce((s,k)=>s+extra.get(k).price,0);$('#pQty').textContent=qty;$('#pMinus').disabled=qty<=1;$('#pPlus').disabled=qty>=99;$('#pPrice').textContent=money((current.price+added)*qty);}
 $('#pMinus').onclick=()=>{qty=Math.max(1,qty-1);productPrice()};$('#pPlus').onclick=()=>{qty=Math.min(99,qty+1);productPrice()};
 $('#productForm').addEventListener('submit',e=>{e.preventDefault();let key=rowKey(current.id,selected),r=cart.find(x=>rowKey(x.id,x.ex)===key);const capped=(r?.qty||0)+qty>99;if(r)r.qty=Math.min(99,r.qty+qty);else cart.push({id:current.id,ex:[...selected],qty});$('#product').close();toast(capped?'Для одного варианта максимум 99 шт.':'В корзине: '+current.name);commit();stampAdded(current.id);});
 $$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
 function openCart(){ready=false;renderCart();$('#cartDialog').showModal();}
 $('#bagBtn').onclick=$('#mobileCartBtn').onclick=openCart;
 function renderCart(focus=null){
  let box=$('#lines');box.replaceChildren();let empty=!cart.length;
  $('#checkoutWrap').hidden=empty||ready;$('#ready').hidden=!ready;box.hidden=ready;$('#cartHead').textContent=ready?'Проверьте заказ':'Ваша корзина';
  if(empty){box.append(node('p','empty','Пока пусто. Выберите шаурму, закуску или напиток из меню.'),button('К меню →','primary',()=>{$('#cartDialog').close();location.hash='menu';}));return;}
  cart.forEach((r,idx)=>{const a=node('article','line'),h=node('div','lineHead'),f=node('div','lineFoot'),s=node('div','step');a.dataset.key=rowKey(r.id,r.ex);const n=byId.get(r.id).name;
   let del=button('Убрать','remove',()=>{cart.splice(idx,1);commit();renderCart({idx,act:'delete'});});del.dataset.act='delete';del.setAttribute('aria-label','Убрать: '+n);h.append(node('span','lineName',n),del);
   for(const [txt,act,delta] of [['−','minus',-1],['+','plus',1]]){
    if(delta===1)s.append(node('b','',String(r.qty)));
    const b=button(txt,'',()=>{r.qty=Math.max(1,Math.min(99,r.qty+delta));commit();renderCart({idx,act});});b.dataset.act=act;b.disabled=delta<0?r.qty<=1:r.qty>=99;b.setAttribute('aria-label',(delta<0?'Уменьшить: ':'Увеличить: ')+n);s.append(b);
   }f.append(s,node('strong','',money(unit(r)*r.qty)));
   a.append(h,node('p','lineDesc',(r.ex.length?r.ex.map(k=>extra.get(k).name).join(', ')+' · ':'')+money(unit(r))+' / шт.'),f);box.append(a);
  });$('#total').textContent=money(total());
  if(focus){const l=box.children[Math.min(focus.idx,box.children.length-1)];(l?.querySelector('[data-act="'+focus.act+'"]:not(:disabled)')||l?.querySelector('button'))?.focus({preventScroll:true});}
 }
 $('#repeat').onclick=()=>{
  // Merge into the current basket instead of replacing its contents.
  cart=clean([...cart,...last.map(r=>({...r,ex:[...r.ex]}))]);commit();openCart();};
 function setMethod(){const delivery=$('input[name=method]:checked').value==='delivery';$('#addrLabel').hidden=!delivery;$('#address').disabled=!delivery;$('#address').required=delivery;$('#address').setCustomValidity('');}
 $$('input[name=method]').forEach(r=>r.onchange=setMethod);setMethod();
 for(const id of ['#customer','#address'])$(id).addEventListener('input',()=>$(id).setCustomValidity(''));
 function draft(name,method,address,comment){
  const lines=cart.map(r=>{const x=r.ex.length?' ('+r.ex.map(k=>extra.get(k).name).join(', ')+')':'';return '• '+byId.get(r.id).name+x+' — '+r.qty+' × '+money(unit(r))+' = '+money(unit(r)*r.qty);});
  return ['Заказ · '+S.brand,'',...lines,'','Итого: '+money(total()),'Имя: '+name,'Получение: '+(method==='delivery'?'доставка':'самовывоз'),...(method==='delivery'?['Адрес: '+address]:[]),...(comment?['Комментарий: '+comment]:[])].join('\n');
 }
 $('#checkout').addEventListener('submit',e=>{
  e.preventDefault();if(ready||!cart.length)return;const name=$('#customer').value.trim(),method=$('input[name=method]:checked').value,address=$('#address').value.trim(),comment=$('#comment').value.trim();
  if(!name){$('#customer').setCustomValidity('Введите имя, а не только пробелы.');$('#customer').reportValidity();return;}
  if(method==='delivery'&&!address){$('#address').setCustomValidity('Введите адрес доставки.');$('#address').reportValidity();return;}
  const text=draft(name,method,address,comment),u=S.telegram.replace(/^@/,'');const hasUser=/^[A-Za-z][A-Za-z0-9_]{3,30}[A-Za-z0-9]$/.test(u);
  const target=hasUser?'https://t.me/'+u+'?text='+encodeURIComponent(text):'https://t.me/share/url?url=&text='+encodeURIComponent(text);
  $('#out').value=text;$('#tgLink').href=target;
  $('#readyNote').textContent=hasUser?'Черновик для @'+u+'. Нажмите «Отправить» в Telegram. Если он не открылся, используйте кнопку ниже или скопируйте заказ.':'Демо: выбранный получатель не задан. Выберите чат вручную или скопируйте текст.';
  last=cart.map(r=>({...r,ex:[...r.ex]}));safeSet(LAST,last);refresh();ready=true;renderCart();$('#tgLink').focus();$('#tgLink').click();
 });
 $('#copy').onclick=async()=>{
  const t=$('#out'),b=$('#copy');if(b.disabled)return;b.disabled=true;
  // Try the selected-text copy while the click's permission is still active; modern Clipboard API is a fallback.
  let ok=false;t.focus();t.select();try{ok=document.execCommand('copy');}catch{}
  if(!ok&&navigator.clipboard&&window.isSecureContext){b.textContent='Копирую…';try{ok=await Promise.race([navigator.clipboard.writeText(t.value).then(()=>true),new Promise(resolve=>setTimeout(()=>resolve(false),700))]);}catch{}}
  if(!ok){t.focus();t.select();}else b.focus({preventScroll:true});
  b.disabled=false;b.textContent=ok?'Скопировано ✓':'Выделено: скопируйте';
  setTimeout(()=>{if(!b.disabled)b.textContent='Скопировать заказ'},2300);
 };
 $('#editOrder').onclick=()=>{ready=false;renderCart();$('#customer').focus();};
 $('#heroHours').textContent=$('#contactHours').textContent=S.hours;$('#heroAddress').textContent=$('#contactAddress').textContent=S.address;$('#map').href=S.map;
 // The default page never hides content while it waits on scripts, observers or a long animation.
 const moving=new Set();
 function motion(el,keyframes,options){if(!el?.animate||reduce.matches)return;const a=el.animate(keyframes,options);moving.add(a);a.onfinish=a.oncancel=()=>moving.delete(a);return a;}
 reduce.addEventListener?.('change',()=>{if(reduce.matches)for(const a of moving)a.cancel()});
 const reveal='IntersectionObserver' in window?new IntersectionObserver(es=>{
  let i=0;for(const e of es){if(!e.isIntersecting)continue;reveal.unobserve(e.target);
   motion(e.target,[{opacity:.68,transform:'translateY(17px)'},{opacity:1,transform:'none'}],{duration:420,delay:Math.min(i++,2)*45,easing:'cubic-bezier(.18,.73,.19,1)'});}
 },{rootMargin:'0px 0px 3% 0px',threshold:.035}):null;
 if(reveal)for(const el of $$('.menu-heading,.contact-grid'))reveal.observe(el);
 const stamps=new WeakMap();
 function stampAdded(id){const b=$('.item[data-id="'+id+'"] .buy');if(!b)return;
  if(!stamps.has(b))stamps.set(b,{text:b.firstChild.nodeValue,plus:b.lastChild.textContent,timer:0});
  const state=stamps.get(b);clearTimeout(state.timer);b.firstChild.nodeValue='Добавлено';b.lastChild.textContent='✓';b.classList.add('added');
  motion(b,[{transform:'scale(.96)'},{transform:'scale(1.025)'},{transform:'scale(1)'}],{duration:290,easing:'ease-out'});
  state.timer=setTimeout(()=>{b.firstChild.nodeValue=state.text;b.lastChild.textContent=state.plus;b.classList.remove('added');stamps.delete(b)},1400);
 }
 // Hand-turned photo series: no autoplay, no network dependencies and no hidden recurrent animation.
 const frames=[
  ['cover','Дымная классика','Разрезанная шаурма с подрумяненной курицей и свежими овощами на тёмной доске.'],
  ['hot','Красный чили','Шаурма с красным чили и соусом харисса.'],
  ['green','Зелёный свёрток','Лаваш с фалафелем, свежей зеленью и лимонным тахини.']
 ];
 let active=0,request=0;
 const stage=$('.food-frame'),slides=$('.frame-images');
 stage.classList.add('fx');
 async function showFrame(i){const sequence=++request;if(i===active)return;const [asset,title,desc]=frames[i];
  let next=slides.querySelector('[data-shot="'+i+'"]');
  if(!next){next=new Image();next.className='shot';next.dataset.shot=String(i);next.alt=desc;next.src='assets/'+asset+'.webp';next.setAttribute('aria-hidden','true');slides.append(next);}
  try{if(next.decode)await next.decode();}catch{return;}if(sequence!==request)return;
  const prev=slides.querySelector('.is-active');const forward=i>active;active=i;
  prev.classList.remove('is-active');prev.setAttribute('aria-hidden','true');
  next.classList.add('is-active');next.removeAttribute('aria-hidden');
  // Keep the old image under the reveal until the new shot fills its frame.
  const stacked=motion(prev,[{opacity:1},{opacity:1}],{duration:440});
  if(stacked){next.style.zIndex='1';motion(next,[{clipPath:forward?'inset(0 100% 0 0)':'inset(0 0 0 100%)'},{clipPath:'inset(0)'}],{duration:430,easing:'cubic-bezier(.2,.72,.24,1)'});setTimeout(()=>{if(sequence===request)next.style.zIndex='';},440);}
  for(const other of slides.querySelectorAll('.shot'))if(other!==next)other.style.zIndex='';
  $('#frameNumber').textContent=String(i+1).padStart(2,'0');$('#frameTitle').textContent=title;
  $$('.shot-tab').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  motion($('.caption'),[{transform:'translateY(5px)',opacity:.65},{transform:'none',opacity:1}],{duration:300,easing:'ease-out'});
  stage.classList.remove('fx');requestAnimationFrame(()=>requestAnimationFrame(()=>{if(sequence===request)stage.classList.add('fx')}));
 }
 const tabs=$$('.shot-tab');
 for(const b of tabs){
  b.addEventListener('click',()=>showFrame(Number(b.dataset.frame)));
  b.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();const i=(Number(b.dataset.frame)+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[i].focus();showFrame(i);});
 }
 let swipe=null;
 stage.addEventListener('touchstart',e=>{swipe=e.touches.length===1&&!e.target.closest('button')?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
 stage.addEventListener('touchcancel',()=>{swipe=null;},{passive:true});
 stage.addEventListener('touchend',e=>{if(!swipe||!e.changedTouches.length)return;const t=e.changedTouches[0],dx=t.clientX-swipe[0],dy=t.clientY-swipe[1];swipe=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.6)showFrame((active+(dx<0?1:-1)+frames.length)%frames.length);},{passive:true});
 drawMenu();refresh();
})();
