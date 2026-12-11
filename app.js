'use strict';
(() => {
const $=s=>document.querySelector(s);
const prizes=[{id:'rub1500',label:'Скидка 1 500 ₽',amount:1500,weight:35},{id:'rub2000',label:'Скидка 2 000 ₽',amount:2000,weight:25},{id:'rub3000',label:'Скидка 3 000 ₽',amount:3000,weight:15},{id:'rub4000',label:'Скидка 4 000 ₽',amount:4000,weight:8},{id:'rub5000',label:'Скидка 5 000 ₽',amount:5000,weight:5,restricted:true},{id:'drive2',label:'2 часа вождения',hours:2,weight:8},{id:'drive4',label:'4 часа вождения',hours:4,weight:4}];
const segments=['rub1500','rub2000','drive2','rub3000','rub1500','rub4000','drive4','rub5000'];
function wheel(svg) {
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, value) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    if (value) node.textContent = value;
    return node;
  };
  const defs = make('defs', {});
  const rim = make('radialGradient', { id: 'wheel-rim', cx: '.42', cy: '.3', r: '.75' });
  rim.append(make('stop', { offset: 0, 'stop-color': '#34516c' }), make('stop', { offset: 1, 'stop-color': '#14243b' }));
  const pale = make('linearGradient', { id: 'wheel-pale', x1: 0, y1: 0, x2: 1, y2: 1 });
  pale.append(make('stop', { offset: 0, 'stop-color': '#f4f8fc' }), make('stop', { offset: 1, 'stop-color': '#e5edf4' }));
  defs.append(rim, pale);
  svg.append(defs, make('circle', { cx: 250, cy: 250, r: 243, fill: 'url(#wheel-rim)' }));
  // Individual points stay crisp around the stationary outer rim.
  for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32;
    svg.append(make('circle', { cx: 250 + 234 * Math.cos(a), cy: 250 + 234 * Math.sin(a), r: 1.15, fill: '#f5fbff', opacity: .85 }));
  }
  const rotor = make('g', { class: 'rotor' });
  segments.forEach((id, i) => {
    const angle = (-90 + i * 45) * Math.PI / 180;
    const start = angle - Math.PI / 8, end = angle + Math.PI / 8;
    const point = a => [250 + 222 * Math.cos(a), 250 + 222 * Math.sin(a)];
    const from = point(start), to = point(end);
    const prize = prizes.find(p => p.id === id);
    const fill = prize.hours ? '#007faf' : prize.restricted ? '#ffc700' : (i === 1 || i === 4 ? 'url(#wheel-pale)' : '#fff');
    rotor.append(make('path', { d: `M250 250L${from[0]} ${from[1]}A222 222 0 0 1 ${to[0]} ${to[1]}Z`, class: 'wheel-segment', 'data-sector': i, fill, stroke: '#dce6ef', 'stroke-width': .9 }));
    const radius = prize.hours ? 153 : prize.restricted ? 155 : 167;
    const label = make('g', { transform: `translate(${250 + radius * Math.cos(angle)} ${250 + radius * Math.sin(angle)})` });
    const copy = make('g', { class: 'wheel-label-copy', fill: prize.hours ? '#fff' : '#14233b', 'text-anchor': 'middle', 'font-family': 'Ubuntu, sans-serif', 'font-weight': 700 });
    if (prize.hours) {
      copy.append(make('text', { x: 0, y: -3, 'font-size': 28 }, `${prize.hours} часа`), make('text', { x: 0, y: 20, 'font-size': 20, 'font-weight': 500 }, 'вождения'));
    } else if (prize.restricted) {
      copy.append(make('text', { x: 0, y: -12, 'font-size': 28 }, '5 000 ₽'), make('text', { x: 0, y: 9, 'font-size': 15 }, 'пакет'), make('text', { x: 0, y: 28, 'font-size': 14 }, '«МАКСИМУМ»'));
    } else {
      copy.append(make('text', { x: 0, y: 9, 'font-size': 28 }, `${prize.amount.toLocaleString('ru-RU')} ₽`));
    }
    label.append(copy);
    rotor.append(label);
  });
  svg.append(rotor, make('circle', { cx: 250, cy: 250, r: 64, fill: '#dcebf5' }));
}
wheel($('#hero-wheel'));
const panel=$('#inline-game'),screen=$('#screen'),storeKey='orlan-wheel-demo-v1';let phone='',award=null,busy=false,forced='';
const money=n=>n.toLocaleString('ru-RU')+' ₽';
function records(){try{return JSON.parse(localStorage.getItem(storeKey))||{};}catch{return {};}}
function save(key,value){try{const all=records();all[key]=value;localStorage.setItem(storeKey,JSON.stringify(all));return true;}catch{return false;}}
async function phoneKey(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('orlan-demo:'+value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
let key='';
function normalized(value){let d=value.replace(/\D/g,'');if(d.length===10)d='7'+d;if(d.length===11&&d[0]==='8')d='7'+d.slice(1);return /^7\d{10}$/.test(d)?d:null;}
const mask=p=>`+7 (${p.slice(1,4)}) ${p.slice(4,7)}-${p.slice(7,9)}-${p.slice(9)}`;
// Format national digits while keeping +7 stable and preserving edits.
function bindPhoneMask(input, onChange) {
  const parse = raw => {
    let digits = raw.replace(/\D/g, '');
    let removed = 0;
    if (/^\s*\+7/.test(raw)) { digits = digits.slice(1); removed++; }
    if (digits.length > 10 && /^[78]/.test(digits)) { digits = digits.slice(1); removed++; }
    return { digits: digits.slice(0, 10), removed };
  };
  const format = digits => {
    if (!digits) return '+7 ';
    let value = '+7 (' + digits.slice(0, 3);
    if (digits.length >= 3) value += ')';
    if (digits.length > 3) value += ' ' + digits.slice(3, 6);
    if (digits.length > 6) value += '-' + digits.slice(6, 8);
    if (digits.length > 8) value += '-' + digits.slice(8, 10);
    return value;
  };
  const positions = () => [...input.value].flatMap((char, index) => /\d/.test(char) && index > 1 ? [index] : []);
  const render = (digits, before) => {
    input.value = format(digits);
    const indexes = positions();
    const caret = before >= digits.length ? input.value.length : before <= 0 ? (indexes[0] ?? 3) : indexes[before - 1] + 1;
    input.setSelectionRange(caret, caret);
    onChange();
  };
  input.addEventListener('focus', () => {
    if (!parse(input.value).digits) { input.value = '+7 '; input.setSelectionRange(3, 3); }
  });
  input.addEventListener('blur', () => { if (!parse(input.value).digits) input.value = ''; });
  input.addEventListener('input', () => {
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;
    const { digits, removed } = parse(raw);
    const before = Math.max(0, Math.min(digits.length, raw.slice(0, caret).replace(/\D/g, '').length - removed));
    render(digits, before);
  });
  input.addEventListener('beforeinput', event => {
    const kind = event.inputType || '';
    if (event.isComposing) return;
    if (kind.startsWith('insert') && (input.selectionStart ?? 3) < 3) {
      input.setSelectionRange(3, Math.max(3, input.selectionEnd ?? 3));
      return;
    }
    if (!kind.startsWith('delete')) return;
    const digits = parse(input.value).digits;
    const indexes = positions();
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    let remove = indexes.flatMap((position, index) => position >= start && position < end ? [index] : []);
    if (start === end) {
      if (kind !== 'deleteContentBackward' && kind !== 'deleteContentForward') return;
      const index = kind.includes('Backward')
        ? indexes.map(position => position < start).lastIndexOf(true)
        : indexes.findIndex(position => position >= start);
      if (index >= 0) remove = [index];
    }
    event.preventDefault();
    const next = [...digits].filter((_, index) => !remove.includes(index)).join('');
    const before = remove.length ? remove[0] : indexes.filter(position => position < start).length;
    render(next, before);
  });
}
function stage(title,intro,view='phone'){panel.dataset.view=view;$('.promo-copy').dataset.view=view;$('.promo-copy').classList.toggle('is-checkout',view==='checkout');$('#game-title').textContent=title;$('#game-intro').textContent=intro;screen.replaceChildren();$('#game-title').focus({preventScroll:true});}
function showError(message){const node=$('#form-error');if(node)node.textContent=message;}
function openGame(){if(busy)return;($('#phone-input')||$('#game-title')).focus({preventScroll:true});}
function collapseGame(){if(busy)return;if(panel.dataset.view==='checkout'||panel.dataset.view==='paid'){result(true);return;}award=null;phoneForm();}
document.querySelectorAll('[data-open]').forEach(n=>n.addEventListener('click',()=>{openGame();if(!$('#promotion').getBoundingClientRect().height||$('#promotion').getBoundingClientRect().top>innerHeight)$('#promotion').scrollIntoView({block:'start'});}));
$('.inline-close').onclick=collapseGame;
document.querySelectorAll('dialog .close').forEach(n=>n.addEventListener('click',()=>n.closest('dialog').close()));
for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
function lockControls(locked){screen.querySelectorAll('input,button').forEach(n=>n.disabled=locked);$('.wheel-hub').disabled=locked;$('.inline-close').disabled=locked;$('#demo-settings').disabled=locked;$('#hero-wheel').setAttribute('aria-busy',String(locked));}
function phoneForm(focus=true){
if(busy)return;pointWheel('rub1500',false);$('#wheel-status').textContent='Без пустых секторов. Только полезные подарки.';stage('Подарок будет вашим','Введите телефон — после вращения сохраним за ним подарок. Без SMS-кода.');
screen.innerHTML=`<form id="phone-form"><label for="phone-input">Номер телефона</label><div class="inline-phone-row"><input id="phone-input" type="tel" inputmode="tel" placeholder="+7 900 000-00-00" autocomplete="tel" required aria-describedby="phone-help"><button class="primary" id="spin-button" type="submit" disabled>Крутить колесо</button></div><p class="field-help visually-hidden" id="phone-help">Введите номер, чтобы появилась возможность крутить колесо.</p><label class="consent"><input type="checkbox" required><span>Принимаю <a href="#rules" id="rules-link">условия акции</a>. В демо данные сохраняются в браузере.</span></label><p class="error" id="form-error" role="alert"></p></form><p class="phone-promise">${gift}<span>Подарок закрепляется за номером телефона.</span></p>`;
$('#phone-input').value=phone?mask(phone):'';
const update=()=>{const valid=!!normalized($('#phone-input').value);$('#spin-button').disabled=!valid;$('#phone-help').textContent=valid?'Номер введён. Нажмите «Крутить колесо», чтобы получить подарок.':'Введите номер, чтобы появилась возможность крутить колесо.';showError('');};
bindPhoneMask($('#phone-input'),update);update();
$('#rules-link').onclick=()=>$('#rules').open=true;
$('#phone-form').onsubmit=async e=>{e.preventDefault();if(busy)return;const value=normalized($('#phone-input').value);if(!value){showError('Введите номер целиком, например +7 (900) 000-00-00.');return;}busy=true;lockControls(true);phone=value;
try{key=await phoneKey(phone);await spin();}catch{showError('Не удалось сохранить результат. Проверьте доступ к хранилищу браузера и попробуйте снова.');}finally{busy=false;lockControls(false);if($('#spin-button'))$('#spin-button').textContent='Крутить колесо';}};
if(focus)$('#phone-input').focus({preventScroll:true});
}
function choose(){if(forced)return forced;const limit=4294967200;const buf=new Uint32Array(1);do{crypto.getRandomValues(buf);}while(buf[0]>=limit);let roll=buf[0]%100;for(const p of prizes){if(roll<p.weight)return p.id;roll-=p.weight;}return prizes[0].id;}
function pointWheel(prize,highlight=true){window.OrlanWheelMotion.pointAt(segments.indexOf(prize),highlight);}
async function spin(){const button=$('#spin-button');button.textContent='Вращается…';$('#phone-help').textContent='Крутим колесо. Подарок сохранится за введённым номером.';let existing=false;
const work=async()=>{award=records()[key];existing=!!award;if(!award){award={prize:choose(),code:'DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase(),issuedAt:Date.now(),paid:false};if(!save(key,award)){award=null;throw new Error('storage');}forced='';$('#forced-prize').value='';}};
await (navigator.locks?navigator.locks.request(storeKey,work):work());
if(!prizes.some(p=>p.id===award.prize))throw new Error('invalid saved prize');
if(!existing){
  if(innerWidth<=767)$('#hero-wheel').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  await window.OrlanWheelMotion.play(segments.indexOf(award.prize),phase=>{
    const text=phase==='slowing'?'Колесо замедляется…':phase==='finished'?'Ваш подарок выбран':'Колесо вращается…';
    $('#wheel-status').textContent=text;
    button.textContent=phase==='slowing'?'Замедляется…':'Вращается…';
  });
}
result(existing);
if(!existing)await window.OrlanWheelMotion.reveal();
if(innerWidth<=767)$('#game-title').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
const gift=`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 14h22v14H5zM3 9h26v5H3zM16 9v19M16 9C5 10 5 0 11 3c3 1 5 6 5 6Zm0 0c11 1 11-9 5-6-3 1-5 6-5 6Z"/></svg>`;
function result(returning){
const p=prizes.find(x=>x.id===award.prize);pointWheel(award.prize);$('#wheel-status').textContent='Ваш подарок: '+p.label;
stage(award.paid?'Бонус уже применён':'Ваш новогодний подарок',`${returning?'Сохранённый результат для':'Закреплён за номером'} ${mask(phone)}.`, 'result');
screen.innerHTML=`<div class="award-box"><span class="award-symbol">${gift}</span><h3>${p.label}</h3><p>${p.restricted?'Только на пакет «МАКСИМУМ»':p.hours?'Дополнительно к программе обучения':'На обучение в автошколе'}</p><p class="award-code">${award.code}</p></div><p class="result-info">${award.paid?'Бонус учтён в тестовом заказе.': 'Оформите и оплатите обучение онлайн до 31 декабря 2026 года.'}</p><button class="primary full" id="checkout-button">${award.paid?'Посмотреть оформление':'Оформить обучение с бонусом'}</button><button class="text-button full" id="other-phone">Другой тестовый номер</button>`;
$('#checkout-button').onclick=checkout;$('#other-phone').onclick=()=>{award=null;phone='';pointWheel('rub1500',false);phoneForm();};if(busy)lockControls(true);}
function checkout(){const p=prizes.find(x=>x.id===award.prize);stage('Оформление','','checkout');screen.innerHTML=`<label for="package-select">Программа · категория B</label><select id="package-select"><option value="mini">МИНИ</option><option value="standard">СТАНДАРТ</option><option value="maximum">МАКСИМУМ</option></select><div id="order-content" aria-live="polite"></div>`;$('#package-select').value=award.package||(p.restricted?'maximum':'standard');$('#package-select').onchange=renderOrder;renderOrder();}
const packages={mini:{name:'МИНИ',price:39900},standard:{name:'СТАНДАРТ',price:44900},maximum:{name:'МАКСИМУМ',price:54900}};
function renderOrder(){const id=$('#package-select').value,pack=packages[id],p=prizes.find(x=>x.id===award.prize),valid=!p.restricted||id==='maximum';$('#order-content').innerHTML=`${!valid?'<p class="incompatible">Для скидки 5 000 ₽ выберите «МАКСИМУМ».</p>':''}<div class="checkout-summary"><div><span>Стоимость программы</span><strong>${money(pack.price)}</strong></div><div class="discount"><span>${valid?p.hours?'Дополнительная практика':'Новогодний бонус':'Бонус не применён'}</span><strong>${valid?p.hours?'+'+p.hours+' часа':'−'+money(p.amount):'—'}</strong></div><div class="total"><span>К оплате</span><strong>${money(pack.price-(valid?(p.amount||0):0))}</strong></div></div><p class="field-help">Тестовый расчёт. Деньги не списываются.</p><button class="primary full" id="pay-button" ${!valid||award.paid?'disabled':''}>${award.paid?'Тестовый заказ уже оплачен':'Проверить тестовую оплату'}</button>`;$('#pay-button').onclick=async()=>{const b=$('#pay-button');b.disabled=true;b.textContent='Подтверждаем тестовую оплату…';await new Promise(r=>setTimeout(r,700));award.paid=true;award.package=id;if(!save(key,award)){award.paid=false;b.disabled=false;b.textContent='Повторить сохранение';return;}stage('До встречи за рулём!','','paid');screen.innerHTML=`<div class="payment-success"><span aria-hidden="true">✓</span><h3>Тестовая оплата прошла</h3><p>Пакет «${pack.name}» · ${money(pack.price-(p.amount||0))}</p><p>${p.label} ${p.hours?'будут добавлены к обучению':'учтена в стоимости'}.</p></div><button class="outline full" id="finish-button">Вернуться к подарку</button>`;$('#finish-button').onclick=()=>result(true);};}
$('#mobile-menu-button').onclick=()=>{const open=$('#mobile-menu-button').getAttribute('aria-expanded')!=='true';$('#mobile-menu-button').setAttribute('aria-expanded',String(open));$('#main-nav').classList.toggle('menu-open',open);};
$('#demo-settings').onclick=()=>$('#settings-dialog').showModal();prizes.forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.label+(p.restricted?' · МАКСИМУМ':'');$('#forced-prize').append(o);});$('#forced-prize').onchange=e=>forced=e.target.value;$('#reset-demo').onclick=()=>{try{localStorage.removeItem(storeKey);award=null;phone='';pointWheel('rub1500',false);$('#wheel-status').textContent='Без пустых секторов. Только полезные подарки.';if(!panel.hidden)phoneForm();$('#settings-status').textContent='Результаты удалены. Можно пройти сценарий заново.';}catch{$('#settings-status').textContent='Хранилище браузера недоступно.';}};
phoneForm(false);
})();
