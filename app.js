'use strict';
function conflict(i){
 const chosen=i.p.options.filter(o=>i.opt.includes(o.id))
 for(const o of chosen){
  for(const cond of o.rules||[]){
   for(const rule of cond.split('||')){
    const count=/^count<(\d+)$/.exec(rule)
    if(count&&i.qty<+count[1])return o.name+' — от '+count[1]+' шт.'
    const [key,flag]=rule.split(':')
    if(!key||!i.p.options.some(t=>t.keyword===key))continue
    const other=chosen.find(t=>t.keyword===key&&t.id!==o.id)
    if(flag==='checked'&&other)return 'Выберите один вариант нанесения из двух — «'+o.name+'» или «'+other.name+'».'
    if(flag==='unchecked'&&!other)return 'Для «'+o.name+'» добавьте «'+i.p.options.find(t=>t.keyword===key).name+'».'
   }
  }
 }
 return ''
}
function offlineItem(url){
 const path=new URL(url).pathname.replace(/\/?$/,'/')
 const p=CACHE['https://mojem.com'+path]
 if(!p)throw Error('Карточка отсутствует')
 return structuredClone(p)
}
async function loadItem(url){
 if(location.protocol!=='file:'){
  try{return await request(url)}catch{}
 }
 const p=offlineItem(url)
 notify('Карточка из сохранённого каталога. Сверьте цены перед отправкой.')
 return p
}
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const paths={eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',sync:'M3 11a9 9 0 0 1 15-6l3 3m0-6v6h-6m6 5a9 9 0 0 1-15 6l-3-3m0 6v-6h6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M6 6l12 12M6 18 18 6',plus:'M5 12h14M12 5v14',check:'M4 12l5 5L20 6',edit:'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15Z',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5',link:'M9 14l6-6m-5 1 5-5a4 4 0 0 1 6 6l-4 4m-3 1-5 5a4 4 0 0 1-6-6l4-4',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',file:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',image:'M3 3h18v18H3zM3 17l6-6 6 6 3-3 3 3M14 8h1'};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const num=n=>(Math.round(n*100)/100).toLocaleString('ru-RU',{maximumFractionDigits:2,minimumFractionDigits:Math.round(n*100)%100?2:0}).replace(/(\d)(?=\d{3}(?:,|$))/,'$1 '),rub=n=>num(n)+' ₽';
const seeds=['CT5001','BR7009','CT7289','SB0191','LN0150','SP0780'], key='mojem-ra-v1',demo=new URLSearchParams(location.search).has('demo');
function item(p,demo=false){
 const v=p.variants[0],choices=demo?({CT5001:[4],BR7009:[0],CT7289:[2,3],SB0191:[0],LN0150:[0,1],SP0780:[2]})[p.model]:[];
 return {p,v:v.id,qty:Math.max(v.tiers[0][0],100),off:null,opt:choices.map(n=>p.options[n]?.id).filter(Boolean),hide:[],photo:p.photos[0]||v.palette[0]?.img||'',extra:0,note:'',title:''}
}
function start(){return {agency:'',example:true,manager:'',contact:'',off:15,intro:'Подобрали мерч для ваших клиентов. На следующих страницах — варианты нанесения, цвета и персональные цены для вашего агентства.',items:seeds.map(id=>item(SAMPLES.find(p=>p.model===id),true))}}
let state,first=true;try{state=demo?null:JSON.parse(localStorage.getItem(key));if(state?.items)first=false}catch{}
if(first)state=start();
if(state.example===undefined)state.example=state.agency==='РА «Вектор»'&&state.items.map(i=>i.p.model).join()===seeds.join();
if(state.intro?.startsWith('Подобрали мерч для ваших клиентов. На следующих страницах'))state.intro='';
if(state.example&&state.agency==='РА «Вектор»')state.agency='';

let page=0,mode=false,busy=false,warning='',syncText='',timer,revision=0;
const active=()=>state.items[page-1],last=()=>state.items.length+1,variant=i=>i.p.variants.find(v=>v.id===i.v)||i.p.variants[0],palette=i=>variant(i).palette.filter(c=>!i.hide.includes(c.id)),discount=i=>i.off??state.off, title=i=>i.title||i.p.name;
const photo=i=>i.photo||palette(i)[0]?.img||'';
function calc(i){
 let t=variant(i).tiers.filter(([q])=>q<=i.qty).at(-1),price=i.manual??(t?.[1]||0),options=i.p.options.filter(o=>i.opt.includes(o.id)),print=i.printPrice??(options.reduce((a,b)=>a+b.price,0)+i.extra);
 const cut=x=>Math.round(x*(10000-Math.round(discount(i)*100))/100+1e-7)/100;
 let unit=price+print,net=cut(price)+cut(print);
 return {price,print,unit,net,cut,options,subtotal:unit*i.qty,total:net*i.qty,invalid:!!conflict(i)||!t||!price||!Number.isInteger(i.qty)||(i.p.max>0&&i.qty>=i.p.max)};
}
function notify(msg){clearTimeout(timer);$('#toast').textContent=msg;$('#toast').className='show';timer=setTimeout(()=>$('#toast').className='',4000)}
function save(){
 revision++;if(demo){$('#saved').textContent='Демо без сохранения';return}
 try{localStorage.setItem(key,JSON.stringify(state));$('#saved').innerHTML=icon('check')+'Сохранено в браузере'}catch{$('#saved').textContent='Черновик не сохранён'}
}
function img(src,alt='',cls=''){return src?`<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer">`:`<span class="blank">${icon('image')}</span>`}
const defaultBenefits=['Бесплатно подготовим макет и образцы','Согласуем цены, оплату и резерв под проект','Возьмём на себя производство и доставку'];
function benefits(){return defaultBenefits.map((v,n)=>(state['benefit'+n]??v).trim()).filter(Boolean)}
function agencyName(){return state.agency.trim()}
function introText(){return state.intro?.startsWith('Подобрали мерч для ваших клиентов. На следующих страницах')?'':(state.intro||'').trim()}
function cover(){
 return `<article class="sheet cover"><div class="front">${img('brand.png','Mojem. Предложение, которое выбирают')}${agencyName()?'<h2>'+esc(agencyName())+'</h2>':''}${introText()?'<p>'+esc(introText())+'</p>':''}</div>
 <div class="perks">${benefits().map(v=>`<div><i></i>${esc(v)}</div>`).join('')}</div></article>`
}
function slideTitle(i){
 let name=title(i).trim();
 if(i.p.variants.length>1)name+=' · '+variant(i).label;
 if(name.length<=24)return name;
 let words=name.split(/\s+/), at=1,dist=Infinity;
 for(let k=1;k<words.length;k++){
  const diff=Math.abs(words.slice(0,k).join(' ').length-name.length*.48)+(/^мл|^шт\./.test(words[k])?12:0)+(/^(с|и|на|для|из|в)$/i.test(words[k-1])?9:0);
  if(diff<dist){at=k;dist=diff}
 }
 return words.length>1?words.slice(0,at).join(' ')+'\n'+words.slice(at).join(' '):name
}
const sticker=i=>i.badge??(i.p.model==='LN0150');
function tableRows(i){
 const c=calc(i), off=discount(i);
 let label=i.note||c.options.map(o=>o.name).join(' + ')||(c.print?'Нанесение':'Без нанесения');
 if(label.length>82)label='Нанесение по согласованному макету';
 const row=(s,a,b)=>[s,c.invalid?'—':rub(a),c.invalid?'—':rub(b)];
 return [[`Тираж ${num(i.qty)} шт.`,i.manual!=null||i.printPrice!=null?'Базовая цена':'Цена сайта','Цена для вас'+(off?'\n−'+num(off)+'%':'')],row('Изделие/шт.',c.price,c.cut(c.price)),row(label+(c.print?' / шт.':''),c.print,c.cut(c.print)),row('Итого/шт.',c.unit,c.net),row('Итого за тираж',c.subtotal,c.total)]
}
function colorGrid(n){let rows=n<=5?1:n<=12?2:n<=24?3:Math.ceil(n/9);return {rows,cols:Math.max(1,Math.ceil(n/rows))}}
function product(i){
 const colors=palette(i),grid=colorGrid(colors.length),name=slideTitle(i);
 return `<article class="sheet goods"><div class="sheethead"><h2 style="font-size:${name.length>75?'1.64':name.length>50?'1.9':'2.12'}cqw"><a href="${esc(i.p.url)}" target="_blank" rel="noopener">${esc(name)}</a></h2>${sticker(i)?img('exclusive.png','Только у нас!'):''}</div>
 <div class="layout"><div class="priceblock"><table><tbody>${tableRows(i).map((cells,r)=>`<tr class="${r===3?'accent':''}">${cells.map((t,c)=>`<td style="font-size:${t.length>65?'1.02':t.length>42?'1.14':t.length>30?'1.24':r===3&&c!==1?'1.6':'1.38'}cqw">${esc(t).replace('\n','<br><strong>')}${t.includes('\n')?'</strong>':''}</td>`).join('')}</tr>`).join('')}</tbody></table>
 <div class="colors" style="--cols:${grid.cols};--rows:${grid.rows}">${colors.map(x=>`<span title="${esc(x.name)}">${img(x.img,x.name)}</span>`).join('')}</div></div>
 <div class="portrait">${img(photo(i),title(i))}</div></div></article>`
}
function contactText(){return [state.manager,state.contact].filter(Boolean).join('  ·  ')}
function closing(){return `<article class="sheet end"><h2>Весь ассортимент на нашем сайте</h2><a href="https://mojem.com/" target="_blank" rel="noopener">mojem.com</a><p>${esc(contactText())}</p></article>`}

const slide=n=>n===0?cover():n===last()?closing():product(state.items[n-1]);
function stage(){if(mode)printSheets();else $('#print').replaceChildren();
 $('#paper').innerHTML=slide(page);
 $('#num').textContent=(page+1)+' / '+(last()+1);
 $('#pageName').textContent=page===0?'Обложка':page===last()?'Контакты':active().p.model||'Товар';
 $('[data-act=prev]').disabled=!page;$('[data-act=next]').disabled=page===last();
 $('#sync').innerHTML=icon('sync')+(busy?'Обновляем…':'Обновить цены');$('#sync').disabled=busy||!state.items.length;
 
 $('#strip').innerHTML=Array.from({length:last()+1},(_,n)=>`<button data-page="${n}" class="thumb ${page===n?'chosen':''}" title="${n===0?'Обложка':n===last()?'Контакты':esc(title(state.items[n-1]))}"><div>${slide(n)}</div><span>${n+1}</span></button>`).join('');
 const selected=$('#strip .chosen'),strip=$('#strip');if(selected?.offsetWidth)strip.scrollLeft=selected.getBoundingClientRect().left-strip.getBoundingClientRect().left+strip.scrollLeft-(strip.clientWidth-selected.offsetWidth)/2;
 let unsynced=state.items.filter(i=>!i.p.checked).length;
 $('#status').textContent=warning||syncText||(unsynced?'Есть непроверенные цены. Нажмите «Обновить цены» перед отправкой.':state.items.length?'Цены с mojem.com · '+new Date(Math.min(...state.items.map(i=>i.p.checked))).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):'');
 $('#status').className=warning?'warn':'';
}
const field=(label,k,val,max=60,placeholder='')=>`<label>${label}<input data-field="${k}" value="${esc(val)}" maxlength="${max}" placeholder="${esc(placeholder)}"></label>`;
const moneyfield=(label,k,val,suffix,min,max,placeholder='')=>`<label>${label}<span class="input"><input type="number" step="${k==='qty'?1:0.01}" min="${min}" max="${max}" data-field="${k}" value="${val??''}" placeholder="${placeholder}"><small>${suffix}</small></span></label>`;
function panel(){
 let i=active();
 $('#panel').innerHTML=i?editItem(i):`<div class="padded"><div class="heading">${icon('file')}<h2>Предложение</h2><button class="light" data-act="new">${icon('plus')}Новое</button></div>
 <div class="pair first">${field('Агентство','agency',state.agency,55,'Название РА')}${moneyfield('Скидка','off',state.off,'%',0,100)}</div>
 <details ${page===last()?'open':''}><summary>${icon('edit')}Преимущества и контакты${icon('down')}</summary><div class="form">
 ${defaultBenefits.map((v,n)=>field('Преимущество '+(n+1),'benefit'+n,state['benefit'+n]??v,75)).join('')}<label>Текст на обложке<textarea data-field="intro" maxlength="200" rows="4">${esc(state.intro)}</textarea></label>
 ${field('Менеджер','manager',state.manager,40,'Имя и фамилия')}${field('Контакт','contact',state.contact,55)}</div></details></div>
 <div class="padded list"><div class="heading">${icon('box')}<h2>Товары</h2><span class="count">${state.items.length}</span></div>
 <button class="add" data-act="add">${icon('plus')}Выбрать из каталога</button>
 ${state.example?'<p class="example">Ниже пример КП. В каталоге можно заменить все позиции своей подборкой.</p>':''}
 <div id="rows">${rows()}</div></div>`
}
function rows(){return state.items.map((i,n)=>`<button class="item" data-page="${n+1}">${img(photo(i))}<div><b>${esc(title(i))}</b><span>${num(i.qty)} шт. <i>·</i> ${calc(i).invalid?'Уточните цену':rub(calc(i).net)+' / шт.'} ${discount(i)?`<em>−${num(discount(i))}%</em>`:''}</span></div>${icon('right')}</button>`).join('')}
function editItem(i){
 let p=i.p,v=variant(i),c=calc(i);
 return `<div class="padded form"><div class="heading"><button class="light" data-page="0">${icon('left')}Все товары</button><div class="tools"><button data-act="up" title="Раньше" ${page===1?'disabled':''}>${icon('up')}</button><button data-act="down" title="Позже" ${page===state.items.length?'disabled':''}>${icon('down')}</button><button data-act="delete" title="Удалить">${icon('trash')}</button></div></div>
 <div><h2>${esc(p.name)}</h2><a class="source" href="${esc(p.url)}" target="_blank" rel="noopener">${icon('link')}${esc(p.model)} · mojem.com</a></div>
 ${p.variants.length>1?`<label>Вариант<select data-field="variant">${p.variants.map(x=>`<option value="${x.id}" ${v.id===x.id?'selected':''}>${esc(x.label)}</option>`).join('')}</select></label>`:''}
 <div class="pair">${moneyfield('Тираж','qty',i.qty,'шт.',v.tiers[0][0],p.max?p.max-1:999999)}${moneyfield('Скидка на товар','individual',i.off,'%',0,100,state.off)}</div>
 <div class="tiers">${v.tiers.map(t=>`<button data-tier="${t[0]}" class="${c.price===t[1]?'on':''}">${t[0]}</button>`).join('')}</div>
 <div class="muted" id="base">${priceInfo(i)}</div>
 <div class="manual"><details ${v.manualOnly?'open':''}><summary>Уточнить цены за штуку ${icon('down')}</summary><div class="form"><div class="pair">${moneyfield('Изделие','manual',i.manual,'₽',0,999999,'Прайс')}${moneyfield('Нанесение','printPrice',i.printPrice,'₽',0,999999,'Авто')}</div><small>Укажите цены до скидки. При смене тиража или варианта снова применяется прайс. Изменение способа нанесения сбрасывает ручную цену печати.</small></div></details></div>
 <div><h3>Нанесение</h3>${p.options.map(o=>`<label class="choice"><input type="checkbox" data-option="${esc(o.id)}" ${i.opt.includes(o.id)?'checked':''}><span>${esc(o.name)}</span><b>+${rub(o.price)}</b></label>`).join('')}
 <details><summary>Свой вариант и подписи${icon('down')}</summary><div class="form">${moneyfield('Доплата за нанесение','extra',i.extra,'₽/шт.',0,99999)}${field('Подпись в таблице','note',i.note,85,'Автоматически')}${field('Название на слайде','title',i.title,85,p.name)}</div></details></div>
 <div><h3>Фото из слайдера</h3><div class="gallery">${p.photos.map((s,n)=>`<button data-photo="${n}" class="${s===i.photo?'selected':''}" title="Фото ${n+1}">${img(s,'Фото '+(n+1))}</button>`).join('')||'У товара нет фото в слайдере'}</div><label class="choice"><input type="checkbox" data-act="badge" ${sticker(i)?'checked':''}>Пометка «Только у нас!»</label></div>
 <div><div class="heading"><h3>Палитра · ${palette(i).length} из ${v.palette.length}</h3><button class="light" data-act="palette">${i.hide.length?'Все цвета':'Скрыть все'}</button></div>
 <div class="gallery colorset">${v.palette.map((x,n)=>`<button data-color="${n}" title="${esc(x.name+' · '+x.stock)}" class="${i.hide.includes(x.id)?'off':'selected'}">${img(x.img,x.name)}</button>`).join('')||'<span>Фото цветов не найдены</span>'}</div></div>
 <button class="btn blue" data-page="0">Готово</button></div>`
}
function priceInfo(i){const c=calc(i);if(conflict(i))return esc(conflict(i));if(variant(i).manualOnly&&!i.manual)return "Укажите цену изделия вручную.";if(!i.p.checked)return "Прайс за сентябрь. Сверьте с mojem.com.";return c.invalid?'Тираж вне прайса. Укажите от '+variant(i).tiers[0][0]+(i.p.max?' до '+(i.p.max-1):'')+' шт.':(i.manual!=null?'Своя цена · ':'Изделие по прайсу · ')+rub(c.price)+' / шт.'+(i.off!==null?' · Своя скидка':' · Общая скидка')}


const modal=$('#modal');modal.addEventListener('close',()=>{if(!modal.open){modal.className='';modal.replaceChildren();adding=false}});
function dialog(name,html){if(name!=='Выбрать товары')modal.className='';
 modal.innerHTML=`<div class="heading"><h2>${name}</h2><button data-act="close" title="Закрыть">${icon('close')}</button></div>${html}`;
 if(!modal.open)modal.showModal()
}
let accept;
function confirmAction(name,description,button,fn){
 accept=fn;dialog(name,`<div class="message">${description}</div><div class="actions"><button class="btn" data-act="close">Отмена</button><button class="btn blue" data-act="accept">${button}</button></div>`)
}
function render(n=page,scroll=false){
 page=Math.max(0,Math.min(n,last()));panel();stage();
 if(scroll){$('#panel').scrollTop=0;window.scrollTo(0,0)}
}
function changed(n=page,scroll=false){save();render(n,scroll)}
const indexByPath=new Map(CATALOG.map(([model,name,path])=>[path,{model,name,path,image:CACHE['https://mojem.com'+path]?.photos[0]}]));
const catalogLabels={bags:'Сумки',beydzhi:'Бейджи',beysbolki:'Бейсболки',cardholders:'Кардхолдеры',cups:'Стаканы',dzhibitsy:'Джибитсы','ezhednevniki-i-bloknoty':'Ежедневники и блокноты',futbolki:'Футболки',hudi:'Худи','keramicheskie-kruzhki':'Керамические кружки','kovriki-dlya-myshi':'Коврики для мыши','lanch-boksy':'Ланч-боксы',nakleyki:'Наклейки','podarochnye-korobki':'Подарочные коробки',popsokety:'Попсокеты','poyasnye-sumki':'Поясные сумки','prischepki-kancelyarskie':'Канцелярские прищепки',reflectors:'Светоотражатели',ruksaki:'Рюкзаки',ryukzaki:'Мешки для обуви','shapochki-dlya-plavaniya':'Шапочки для плавания','slep-bracelets':'Слэп-браслеты',svitshoty:'Свитшоты',svetilniki:'Светильники',tarelki:'Тарелки','thermoware':'Термокружки и термосы','sports-bottles':'Спортивные бутылки','usb-flash':'Флешки','power-bank':'Внешние аккумуляторы','ribbons-and-retractors-for-badges':'Ленты и бейджи','silicone-bracelets':'Силиконовые браслеты','control-products':'Контрольные браслеты','wristlet-watch':'Часы','remuvki':'Ремувки и брелоки','sumki-shoppery':'Сумки и шопперы','korporativnye-nabory':'Подарочные наборы'};
function translit(path){
 const dict={shch:'щ',sch:'щ',sh:'ш',ch:'ч',kh:'х',zh:'ж',ya:'я',yu:'ю',yo:'ё',yy:'ый',iy:'ий',ts:'ц',a:'а',b:'б',v:'в',g:'г',d:'д',e:'е',z:'з',i:'и',j:'й',k:'к',l:'л',m:'м',n:'н',o:'о',p:'п',r:'р',s:'с',t:'т',u:'у',f:'ф',h:'х',c:'ц',y:'ы','-':' '};
 let name=path.replace(/shch|sch|sh|ch|kh|zh|ya|yu|yo|yy|iy|ts|[a-z-]/g,v=>dict[v]||v);
 return name[0].toUpperCase()+name.slice(1)
}
const groupName=path=>catalogLabels[path.split('/')[2]]||translit(path.split('/')[2]);
let selectedUrls=new Set(),adding=false,liveCount=0,refreshing=false;
function catalogInfo(){
 if(!$('#catalogInfo')||adding)return;
 $('#catalogInfo').textContent=refreshing?'Обновляем каталог с mojem.com…':liveCount?'Загружена карта сайта. Если товара нет в поиске, вставьте ссылку на его карточку.':'Поиск по сохранённому списку. Можно вставить ссылку на любую карточку mojem.com.';
 const val=$('#category').value;
 const groups=Array.from(new Set([...indexByPath.keys()].map(groupName))).sort((a,b)=>a.localeCompare(b,'ru'));
 $('#category').innerHTML='<option value="">Все категории</option>'+groups.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
 $('#category').value=val;
 search($('#query').value)
}
async function liveCatalog(){
 if(refreshing||liveCount)return;
 refreshing=true;
 let fresh=[];
 try{
  const r=await fetch('https://mojem-ra-studio.vercel.app/api/product?catalog=1',{signal:AbortSignal.timeout(14500)});
  const paths=await r.json();if(!Array.isArray(paths))throw Error();
  liveCount=paths.length;
  for(const path of paths){
   if(!/^\/catalog\/[\w-]+\/[\w/-]+\/$/.test(path)||indexByPath.has(path))continue;
   const x={name:translit(path.split('/').filter(Boolean).at(-1)),model:'',path};indexByPath.set(path,x);fresh.push(x)
  }
 }catch{}finally{refreshing=false;catalogInfo()}
 let at=0;
 async function fill(){
  while(at<fresh.length){
   const x=fresh[at++];
   try{
    const p=await request('https://mojem.com'+x.path);
    x.name=p.name;x.model=p.model;x.image=p.photos[0];
    if($('#query')&&!adding)search($('#query').value);
   }catch{}
  }
 }
 await Promise.all([fill(),fill()])
}
function visitCatalog(){
 selectedUrls.clear();adding=false;
 modal.className='catalog';
 dialog('Выбрать товары',`<div class="search">${icon('search')}<input id="query" placeholder="Название, артикул или ссылка на товар mojem.com" aria-label="Найти товар"></div>
 <div class="filterline"><select id="category" aria-label="Категория"><option value="">Все категории</option></select><span id="found"></span></div>
 <div id="results"></div><div id="catalogInfo"></div>
 <div class="actions">${state.items.length?'<label class="choice"><input type="checkbox" id="replace">Заменить текущие товары</label>':'<span></span>'}<button class="btn blue" data-act="insert" disabled>Добавить</button></div>`);
 catalogInfo();liveCatalog();$('#query').focus()
}
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/gi,' ').trim();
function search(q){
 if(adding||!$('#results'))return;
 q=q.trim();let url='',category=$('#category').value;
 try{const u=new URL(/^https?:/i.test(q)?q:q.startsWith('/')?'https://mojem.com'+q:'https://'+q);if(/^(www\.)?mojem\.com$/.test(u.hostname)&&/^\/catalog\/[\w-]+\/[\w/-]+/.test(u.pathname))url=u.pathname.replace(/\/?$/,'/')}catch{}
 const terms=norm(q).split(' ');
 const found=url?[indexByPath.get(url)||{name:'Добавить по ссылке с mojem.com',model:url,path:url}]:Array.from(indexByPath.values()).filter(o=>(!category||groupName(o.path)===category)&&terms.every(w=>norm(o.name+' '+o.model+' '+o.path+' '+groupName(o.path)).includes(w))).sort((a,b)=>Number(norm(b.model)===norm(q))-Number(norm(a.model)===norm(q))||a.name.localeCompare(b.name,'ru'));
 $('#found').textContent='Найдено '+found.length+' из '+indexByPath.size;
 $('#results').innerHTML=found.map(o=>{
 const u='https://mojem.com'+o.path,on=selectedUrls.has(u);
 return `<button class="result ${on?'chosen':''}" aria-pressed="${on}" data-url="${esc(u)}">${o.image?`<img loading="lazy" src="${esc(o.image)}" alt="" referrerpolicy="no-referrer">`:'<div class="blank">'+icon('box')+'</div>'}<div><b>${esc(o.name)}</b><span>${on?'✓ ':''}${esc(o.model||groupName(o.path))}</span></div></button>`}).join('')||'<p class="action-note">Попробуйте другой запрос или вставьте ссылку на карточку товара.</p>';
 const btn=$('[data-act=insert]');btn.disabled=!selectedUrls.size;btn.textContent=selectedUrls.size?'Добавить · '+selectedUrls.size:'Добавить'
}
async function insertSelection(){
 if(!selectedUrls.size||adding)return;
 const urls=[...selectedUrls], replace=$('#replace')?.checked, result=$('#results');
 adding=true;$('#query').disabled=$('#category').disabled=$('[data-act=insert]').disabled=true;
 if($('#replace'))$('#replace').disabled=true;
 let cursor=0,loaded=0;const items=[],failed=[];
 function progress(){result.textContent='Загружаем карточки, цены и фото · '+loaded+' из '+urls.length}
 progress();
 async function worker(){
  while(cursor<urls.length&&modal.open&&result===$('#results')){
   const n=cursor++;
   try{items[n]=item(await loadItem(urls[n]))}catch{failed.push(urls[n])}
   loaded++;progress()
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 if(!modal.open||result!==$('#results'))return;
 adding=false;
 if(!items.filter(Boolean).length||replace&&failed.length){
  $('#query').disabled=$('#category').disabled=false;if($('#replace'))$('#replace').disabled=false;
  search($('#query').value);$('#catalogInfo').textContent='Не удалось загрузить '+failed.length+' поз. Текущие товары сохранены. Проверьте ссылку и повторите попытку.';return
 }
 const next=replace?1:state.items.length+1;
 if(replace)state.items=[];
 state.items.push(...items.filter(Boolean));state.example=false;modal.close();warning=syncText='';changed(next,true);
 if(failed.length)dialog('Часть товаров не загрузилась','<div class="message">'+failed.map(u=>esc(u)).join('<br>')+'</div>')
}

async function request(url){
 const r=await fetch('https://mojem-ra-studio.vercel.app/api/product?url='+encodeURIComponent(url),{cache:'no-store',signal:AbortSignal.timeout(18000)});
 const p=await r.json();if(!r.ok||!p.variants?.length)throw Error(p.error||'Нет данных');return p
}

function syncItem(i,p){
 if(i.p.model&&i.p.model!==p.model&&i.p.url!==p.url)throw Error('model');
 const v=p.variants.find(v=>v.id===i.v)||(i.v==='0'&&!variant(i).palette.length?p.variants[0]:null);if(!v)throw Error('variant');
 const next={...i,p,v:v.id,manual:null,printPrice:null,photo:p.photos.includes(i.photo)?i.photo:p.photos[0]||v.palette[0]?.img||''};
 next.opt=i.opt.map(id=>{const before=i.p.options.find(o=>o.id===id);const after=p.options.find(o=>o.name===before.name);if(!after)throw Error('option');return after.id});
 next.hide=i.hide.filter(id=>v.palette.some(c=>c.id===id));
 if(calc(next).invalid)throw Error('quantity');
 return next
}
async function sync(initial=false){
 if(busy||!state.items.length)return;
 busy=true;warning='';syncText='Проверяем карточки на mojem.com…';stage();
 const rev=revision,old=[...state.items],pending=[...old],fails=[],diff=[];
 let k=0;
 async function worker(){
  while(k<old.length){
   const n=k++,i=old[n];
   try{
    const p=await request(i.p.url);const j=initial?item(p):syncItem(i,p);
    if(initial){
     const wanted=calc(i).options.map(o=>o.name);
     j.opt=p.options.filter(o=>wanted.includes(o.name)).map(o=>o.id);
     if(j.opt.length!==wanted.length)fails.push((p.model||p.name)+' (проверьте нанесение)');
    }
    const a=calc(i),b=calc(j);pending[n]=j;
    if(i.manual!=null||i.printPrice!=null||a.price!==b.price||a.print!==b.print)diff.push(`<p><b>${esc(title(i))}</b><br>Изделие ${rub(a.price)} → ${rub(b.price)}<br>Нанесение ${rub(a.print)} → ${rub(b.print)}<br>За тираж ${rub(a.total)} → ${rub(b.total)}</p>`);
   }catch{fails.push(i.p.model||title(i))}
  }
 }
 await Promise.all([worker(),worker(),worker()]);busy=false;syncText='';
 if(rev!==revision){warning='Черновик изменился. Обновите цены ещё раз.';stage();return}
 const note=fails.length?'Проверьте вручную · '+fails.join(', '):'';
 const apply=()=>{
 state.items=pending;warning=note;save();
 const y=$('#panel').scrollTop;render();$('#panel').scrollTop=y;
 if(!initial)notify(note?'Часть позиций требует проверки':'Цены и палитры обновлены')
 };
 if(!initial&&diff.length){
 warning='Есть изменения цен. В черновике остались прежние суммы.';stage();
 if(!modal.open)confirmAction('Применить цены сайта?','Ручные цены будут заменены ценами сайта.'+diff.join('')+esc(note),'Применить изменения',apply)
 }else apply()
}
function preview(){
 mode=!mode;document.body.classList.toggle('view',mode);
 $('#preview').innerHTML=mode?icon('edit')+'В редактор':icon('eye')+'Предпросмотр';
 if(mode)printSheets();else $('#print').replaceChildren();
 window.scrollTo(0,0)
}
function printSheets(){$('#print').innerHTML=Array.from({length:last()+1},(_,n)=>`<div class="paper">${slide(n)}</div>`).join('')}
async function exportPDF(){
 if(busy)return notify('Дождитесь проверки цен');
 if(!state.items.length)return notify('Добавьте хотя бы один товар');
 const bad=state.items.findIndex(i=>calc(i).invalid);
 if(bad!==-1){if(mode)preview();render(bad+1,true);return notify(conflict(active())||'Проверьте цену и тираж')}
 if(warning||state.items.some(i=>!i.p.checked||Date.now()-i.p.checked>86400000)){
 confirmAction('Проверить цены перед скачиванием?',esc(warning||'Некоторые цены не сверены с сайтом за последние сутки.')+'<br>Можно обновить цены в редакторе или скачать текущий черновик.','Скачать черновик',downloadProposal)
 }else downloadProposal()
}
async function printReady(){
 printSheets();
 const b=$('#pdf');b.disabled=true;const original=b.innerHTML;b.textContent='Подготовка…';
 await document.fonts.ready;
 const pics=$$('#print img');await Promise.race([Promise.allSettled(pics.map(p=>p.decode())),new Promise(r=>setTimeout(r,14000))]);
 b.innerHTML=original;b.disabled=false;
 const run=()=>{document.title='MOJEM — '+(state.agency||'Предложение');window.print();document.title='Предложения для РА · MOJEM'};
 if(pics.some(p=>!p.naturalWidth))confirmAction('Часть фото недоступна','Проверьте фото и палитру перед отправкой. Продолжить печать без отсутствующих изображений?','Продолжить',run);else run()
}
function redraw(){const y=$('#panel').scrollTop, positions=$$('.gallery').map(g=>g.scrollTop), expanded=$$('#panel details').map(d=>d.open);changed();$$('#panel details').forEach((d,n)=>d.open=!!expanded[n]);$$('.gallery').forEach((g,n)=>g.scrollTop=positions[n]||0);$('#panel').scrollTop=y}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset,i=active();
 if(d.page!=null)return render(+d.page,true);
 if(d.url){if(selectedUrls.has(d.url))selectedUrls.delete(d.url);else selectedUrls.add(d.url);search($('#query').value);return}
 if(d.tier){i.manual=i.printPrice=null;i.qty=+d.tier;redraw();return}
 if(d.photo!=null){i.photo=i.p.photos[+d.photo];redraw();return}
 if(d.color!=null){const id=variant(i).palette[+d.color].id;i.hide=i.hide.includes(id)?i.hide.filter(x=>x!==id):[...i.hide,id];redraw();return}
 switch(d.act){
 case 'new':confirmAction('Новое предложение','Текущий черновик в этом браузере будет заменён.','Создать',()=>{state={...start(),agency:'',items:[],off:0,example:false,intro:''};warning='';changed(0,true)});break;
 case 'prev':render(page-1,true);break;
 case 'next':render(page+1,true);break;
 case 'add':visitCatalog();break;case 'insert':insertSelection();break;
case 'delete':confirmAction('Удалить товар?',esc(title(i)),'Удалить',()=>{state.items.splice(page-1,1);warning='';changed(0,true)});break;
 case 'up':case 'down':{const to=page+(d.act==='up'?-1:1);state.items.splice(page-1,1);state.items.splice(to-1,0,i);changed(to);break}
 case 'palette':i.hide=i.hide.length?[]:variant(i).palette.map(c=>c.id);redraw();break;
 case 'close':modal.close();break;
 case 'accept':modal.close();accept();break;
 }
});
document.addEventListener('input',e=>{
 const el=e.target,d=el.dataset,k=d.field,i=active();
 if(el.id==='query'||el.id==='category'){search($('#query').value);$('#results').scrollTop=0;return}
 if(d.option){i.opt=el.checked?[...i.opt,d.option]:i.opt.filter(x=>x!==d.option);i.printPrice=null;redraw();return}
 if(d.act==='badge'){i.badge=el.checked;save();stage();return}
 if(!k)return;
 if(k==='variant'){i.manual=i.printPrice=null;i.v=el.value;i.hide=[];i.qty=Math.max(i.qty,variant(i).tiers[0][0]);redraw();return}
 let val=el.value;
 if(el.type==='number'){
  val=Math.min(+el.max,Math.max(0,+val||0));val=k==='qty'?Math.floor(val):Math.round(val*100)/100;
  if(+el.value!==val)el.value=val;
 }
 if(k==='extra'){i.printPrice=null;$('[data-field=printPrice]').value=''}
 if(k==='qty') {i.manual=i.printPrice=null; for(const f of $$('[data-field=manual],[data-field=printPrice]')) f.value=''}
 if(k==='manual'||k==='printPrice')i[k]=el.value===''?null:val;else if(k==='individual')i.off=el.value===''?null:val;
 else if(['qty','extra','note','title'].includes(k))i[k]=val;else state[k]=val;
 save();stage();
 if($('#rows'))$('#rows').innerHTML=rows();
 if(i){$('#base').innerHTML=priceInfo(i);$$('[data-tier]').forEach((b,n)=>b.classList.toggle('on',variant(i).tiers[n][1]===calc(i).price))}
});
document.addEventListener('keydown',e=>{
 if(e.target.id==='query'&&e.key==='Enter')return selectedUrls.size?insertSelection():$('#results button')?.click();
 if(modal.open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 if(mode&&e.key==='Escape')preview();
 if(!mode&&e.key==='ArrowRight')render(page+1,true);
 if(!mode&&e.key==='ArrowLeft')render(page-1,true)
});
$('#preview').innerHTML=icon('eye')+'Предпросмотр';$('#preview').onclick=preview;
$('#pdf').innerHTML=icon('download')+'Скачать PDF';$('#pdf').onclick=exportPDF;
$('#sync').onclick=()=>sync(false);
$('[data-act=prev]').innerHTML=icon('left');$('[data-act=next]').innerHTML=icon('right');
window.addEventListener('beforeprint',()=>{if(!$('#print').children.length)printSheets()});
render();if(first&&location.protocol!=='file:')sync(true);else if(state.items.some(i=>!i.p.checked||Date.now()-i.p.checked>86400000)){warning='Проверьте цены на mojem.com перед отправкой.';stage()}

