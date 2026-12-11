'use strict';
(() => {
const $=s=>document.querySelector(s);
const prizes=[{id:'rub1500',label:'Скидка 1 500 ₽',amount:1500,weight:35},{id:'rub2000',label:'Скидка 2 000 ₽',amount:2000,weight:25},{id:'rub3000',label:'Скидка 3 000 ₽',amount:3000,weight:15},{id:'rub4000',label:'Скидка 4 000 ₽',amount:4000,weight:8},{id:'rub5000',label:'Скидка 5 000 ₽',amount:5000,weight:5,restricted:true},{id:'drive2',label:'2 часа вождения',hours:2,weight:8},{id:'drive4',label:'4 часа вождения',hours:4,weight:4}];
const segments=['rub1500','rub2000','drive2','rub3000','rub1500','rub4000','drive4','rub5000'];
const fills=['#fff','#ecf0f4','#00a0e3','#fff','#ecf0f4','#fff','#00a0e3','#ffc700'];
function wheel(svg){
const ns='http://www.w3.org/2000/svg';const make=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=text;return n;};
svg.append(make('circle',{cx:250,cy:250,r:243,fill:'#202439'}),make('circle',{cx:250,cy:250,r:234,fill:'none',stroke:'#7ba7c2','stroke-width':2,'stroke-dasharray':'2 14'}));
const rotor=make('g',{class:'rotor'});
segments.forEach((id,i)=>{const a=(-112.5+i*45)*Math.PI/180,b=a+Math.PI/4;const point=t=>[250+220*Math.cos(t),250+220*Math.sin(t)];const p=point(a),q=point(b);rotor.append(make('path',{d:`M250 250L${p[0]} ${p[1]}A220 220 0 0 1 ${q[0]} ${q[1]}Z`,class:'wheel-segment','data-sector':i,fill:fills[i],stroke:'#c1d9e7','stroke-width':1}));const g=make('g',{transform:`rotate(${i*45} 250 250)`,fill:'#202439','text-anchor':'middle','font-family':'Ubuntu, sans-serif','font-weight':700});const prize=prizes.find(x=>x.id===id);g.append(make('text',{x:250,y:81,'font-size':26},prize.amount?prize.amount.toLocaleString('ru-RU'):String(prize.hours)+' часа'));g.append(make('text',{x:250,y:103,'font-size':13},prize.amount?'₽':'вождения'));if(prize.restricted)g.append(make('text',{x:250,y:124,'font-size':10},'МАКСИМУМ'));rotor.append(g);});
svg.append(rotor,make('circle',{cx:250,cy:250,r:61,fill:'#bddcea'}));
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
function stage(title,intro){$('#game-title').textContent=title;$('#game-intro').textContent=intro;screen.replaceChildren();$('#game-title').focus({preventScroll:true});}
function showError(message){const node=$('#form-error');if(node)node.textContent=message;}
function openGame(){if(busy)return;if(!panel.hidden){($('#phone-input')||$('#game-title')).focus({preventScroll:true});return;}panel.hidden=false;$('.promo-actions').hidden=true;if(award)result(true);else phoneForm();}
function collapseGame(){if(busy)return;panel.hidden=true;$('.promo-actions').hidden=false;$('.promo-actions [data-open]').focus({preventScroll:true});}
document.querySelectorAll('[data-open]').forEach(n=>n.addEventListener('click',()=>{openGame();if(!$('#promotion').getBoundingClientRect().height||$('#promotion').getBoundingClientRect().top>innerHeight)$('#promotion').scrollIntoView({block:'start'});}));
$('.inline-close').onclick=collapseGame;
document.querySelectorAll('dialog .close').forEach(n=>n.addEventListener('click',()=>n.closest('dialog').close()));
for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
function lockControls(locked){screen.querySelectorAll('input,button').forEach(n=>n.disabled=locked);$('.wheel-hub').disabled=locked;$('.inline-close').disabled=locked;$('#demo-settings').disabled=locked;$('#hero-wheel').setAttribute('aria-busy',String(locked));}
function phoneForm(){
if(busy)return;pointWheel('rub1500',false);$('#wheel-status').textContent='Без пустых секторов. Только полезные подарки.';stage('Введите номер телефона','После вращения полученный подарок будет закреплён за этим номером. Код подтверждения не нужен.');
screen.innerHTML=`<form id="phone-form"><label for="phone-input">Номер телефона</label><div class="inline-phone-row"><input id="phone-input" type="tel" inputmode="tel" placeholder="+7 (900) 000-00-00" autocomplete="off" required aria-describedby="phone-help"><button class="primary" id="spin-button" type="submit" disabled>Крутить колесо</button></div><p class="field-help" id="phone-help">Введите номер, чтобы появилась возможность крутить колесо.</p><label class="consent"><input type="checkbox" required><span>Принимаю <a href="#rules" id="rules-link">условия демонстрации</a>. Данные остаются в этом браузере.</span></label><p class="error" id="form-error" role="alert"></p></form>`;
$('#phone-input').value=phone?mask(phone):'';
const update=()=>{const valid=!!normalized($('#phone-input').value);$('#spin-button').disabled=!valid;$('#phone-help').textContent=valid?'Номер введён. Нажмите «Крутить колесо», чтобы получить подарок.':'Введите номер, чтобы появилась возможность крутить колесо.';showError('');};
$('#phone-input').oninput=update;update();
$('#rules-link').onclick=()=>$('#rules').open=true;
$('#phone-form').onsubmit=async e=>{e.preventDefault();if(busy)return;const value=normalized($('#phone-input').value);if(!value){showError('Введите номер целиком, например +7 (900) 000-00-00.');return;}busy=true;lockControls(true);phone=value;
try{key=await phoneKey(phone);await spin();}catch{showError('Не удалось сохранить результат. Проверьте доступ к хранилищу браузера и попробуйте снова.');}finally{busy=false;lockControls(false);if($('#spin-button'))$('#spin-button').textContent='Крутить колесо';}};
$('#phone-input').focus({preventScroll:true});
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
function result(returning){const p=prizes.find(x=>x.id===award.prize);pointWheel(award.prize);$('#wheel-status').textContent='Ваш подарок: '+p.label;stage(award.paid?'Подарок уже применён!':'Этот подарок — ваш!',returning?'Мы сохранили прежний результат. Повторно крутить колесо не нужно.':'Подарок закреплён за вашим номером. Воспользуйтесь им при онлайн-оформлении и оплате.',3);screen.innerHTML=`${returning?'<p class="saved-message">Этот номер уже участвовал. Показываем сохранённый подарок.</p>':''}<div class="award-box"><span class="award-symbol">${gift}</span><h3>${p.label}</h3><p>${p.restricted?'На обучение по пакету «МАКСИМУМ»':p.hours?'Дополнительно к выбранной программе обучения':'На обучение по участвующим программам'}</p><p class="award-code">${award.code}</p></div><p class="result-info">${award.paid?'Тестовая оплата выполнена. Бонус учтён в демонстрационном заказе.':'Подарок закреплён за номером '+mask(phone)+'. Примените его при онлайн-оформлении и оплате до 31 декабря 2026 года.'}</p><button class="primary full" id="checkout-button">${award.paid?'Посмотреть оформление':'Оформить обучение с бонусом'}</button><button class="text-button full" id="other-phone">Войти с другим тестовым номером</button>`;$('#checkout-button').onclick=checkout;$('#other-phone').onclick=()=>{award=null;phone='';pointWheel('rub1500',false);phoneForm();};}
function checkout(){const p=prizes.find(x=>x.id===award.prize);stage('Обучение с вашим бонусом','Пример расчёта. В рабочей версии стоимость и договор поступят из системы автошколы.',3);screen.innerHTML=`<label for="package-select">Программа обучения · категория B</label><select id="package-select"><option value="mini">МИНИ</option><option value="standard">СТАНДАРТ</option><option value="maximum">МАКСИМУМ</option></select><div id="order-content" aria-live="polite"></div>`;$('#package-select').value=award.package||(p.restricted?'maximum':'standard');$('#package-select').onchange=renderOrder;renderOrder();}
const packages={mini:{name:'МИНИ',price:39900},standard:{name:'СТАНДАРТ',price:44900},maximum:{name:'МАКСИМУМ',price:54900}};
function renderOrder(){const id=$('#package-select').value,pack=packages[id],p=prizes.find(x=>x.id===award.prize),valid=!p.restricted||id==='maximum';$('#order-content').innerHTML=`${!valid?'<p class="incompatible">Ваш подарок действует на пакет «МАКСИМУМ». Выберите его, чтобы применить скидку 5 000 ₽. Результат колеса сохранится.</p>':''}<div class="checkout-summary"><div><span>Стоимость программы</span><strong>${money(pack.price)}</strong></div><div class="discount"><span>${valid?p.hours?'Дополнительная практика':'Новогодний бонус':'Бонус не применён'}</span><strong>${valid?p.hours?'+'+p.hours+' часа':'−'+money(p.amount):'—'}</strong></div><div class="total"><span>К оплате</span><strong>${money(pack.price-(valid?(p.amount||0):0))}</strong></div></div><p class="field-help">Учебный расчёт: полная оплата, без суммирования с другими скидками. Деньги не списываются.</p><button class="primary full" id="pay-button" ${!valid||award.paid?'disabled':''}>${award.paid?'Тестовый заказ уже оплачен':'Проверить тестовую оплату'}</button>`;$('#pay-button').onclick=async()=>{const b=$('#pay-button');b.disabled=true;b.textContent='Подтверждаем тестовую оплату…';await new Promise(r=>setTimeout(r,700));award.paid=true;award.package=id;if(!save(key,award)){award.paid=false;b.disabled=false;b.textContent='Повторить сохранение';return;}stage('Всё готово. До встречи за рулём!','Так выглядит завершение сценария после подтверждённой оплаты.',3);screen.innerHTML=`<div class="payment-success"><span aria-hidden="true">✓</span><h3>Тестовая оплата прошла</h3><p>Пакет «${pack.name}» · ${money(pack.price-(p.amount||0))}</p><p>${p.label} ${p.hours?'будут добавлены к обучению':'учтена в стоимости'}.</p></div><button class="outline full" id="finish-button">Вернуться к подарку</button>`;$('#finish-button').onclick=()=>result(true);};}
$('#mobile-menu-button').onclick=()=>{const open=$('#mobile-menu-button').getAttribute('aria-expanded')!=='true';$('#mobile-menu-button').setAttribute('aria-expanded',String(open));$('#main-nav').classList.toggle('menu-open',open);};
$('#demo-settings').onclick=()=>$('#settings-dialog').showModal();prizes.forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.label+(p.restricted?' · МАКСИМУМ':'');$('#forced-prize').append(o);});$('#forced-prize').onchange=e=>forced=e.target.value;$('#reset-demo').onclick=()=>{try{localStorage.removeItem(storeKey);award=null;phone='';pointWheel('rub1500',false);$('#wheel-status').textContent='Без пустых секторов. Только полезные подарки.';if(!panel.hidden)phoneForm();$('#settings-status').textContent='Результаты удалены. Можно пройти сценарий заново.';}catch{$('#settings-status').textContent='Хранилище браузера недоступно.';}};
})();
