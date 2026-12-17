'use strict';
// A quote can include multiple operations even if the shop offers them as alternatives.
function printingRules(i){
 let warning=''
 const chosen=i.p.options.filter(o=>i.opt.includes(o.id))
 for(const o of chosen){
  for(const cond of o.rules||[]){
   for(const rule of cond.split('||')){
    const count=/^count<(\d+)$/.exec(rule)
    if(count&&i.qty<+count[1])return {error:o.name+' — от '+count[1]+' шт.',warning}
    const [key,flag]=rule.split(':')
    if(!key||!i.p.options.some(t=>t.keyword===key))continue
    const other=chosen.find(t=>t.keyword===key&&t.id!==o.id)
    if(flag==='checked'&&other&&!warning)warning='На сайте «'+o.name+'» и «'+other.name+'» нельзя выбрать вместе. В КП учтены все выбранные способы. Уточните совместимость у производства.'
    if(flag==='unchecked'&&!other)return {error:'Для «'+o.name+'» добавьте «'+i.p.options.find(t=>t.keyword===key).name+'».',warning}
   }
  }
 }
 return {error:'',warning}
}
function conflict(i){return printingRules(i).error}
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
const paths={upload:'M12 16V3m-6 6 6-6 6 6M4 15v5h16v-5',eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',sync:'M3 11a9 9 0 0 1 15-6l3 3m0-6v6h-6m6 5a9 9 0 0 1-15 6l-3-3m0 6v-6h6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M6 6l12 12M6 18 18 6',plus:'M5 12h14M12 5v14',check:'M4 12l5 5L20 6',edit:'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15Z',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5',link:'M9 14l6-6m-5 1 5-5a4 4 0 0 1 6 6l-4 4m-3 1-5 5a4 4 0 0 1-6-6l4-4',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',file:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',image:'M3 3h18v18H3zM3 17l6-6 6 6 3-3 3 3M14 8h1'};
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
// A draft keeps only a reference. Duplicated sheets can share one local JPEG.
const localPhotos=new Map()
const photoIds=()=>new Set(state.items.map(i=>i.localPhoto).filter(Boolean))
let photoBusy=false,photoDb
async function photoRecord(op,id,blob){
 if(!photoDb)photoDb=new Promise((resolve,reject)=>{
  const req=indexedDB.open('mojem-ra-photos',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('photos')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 const db=await photoDb
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('photos',op==='get'?'readonly':'readwrite'),store=tx.objectStore('photos')
  const req=op==='put'?store.put(blob,id):store[op](id)
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
function releasePhotos(){
 if(!localPhotos.size)return
 const used=photoIds()
 for(const [id,url] of localPhotos){
  if(used.has(id))continue
  localPhotos.delete(id)
  URL.revokeObjectURL(url)
  if(!demo)photoRecord('delete',id).catch(()=>{})
 }
}
async function restorePhotos(){
 const ids=photoIds()
 if(!ids.size)return
 photoBusy=true
 await Promise.all([...ids].map(async id=>{
  try{
   const blob=await photoRecord('get',id)
   if(blob&&photoIds().has(id))localPhotos.set(id,URL.createObjectURL(blob))
  }catch{}
 }))
 photoBusy=false
 render()
 if(state.items.some(missingPhoto))notify('Загрузите недоступное фото заново или выберите снимок из слайдера.')
}
function missingPhoto(i){return i.useLocal&&!localPhotos.has(i.localPhoto)}
async function preparePhoto(file){
 const pic=await createImageBitmap(file)
 try{
  const canvas=document.createElement('canvas'),scale=Math.min(1,1650/Math.max(pic.width,pic.height))
  canvas.width=Math.max(1,Math.round(pic.width*scale))
  canvas.height=Math.max(1,Math.round(pic.height*scale))
  const g=canvas.getContext('2d')
  g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height)
  g.imageSmoothingQuality='high';g.drawImage(pic,0,0,canvas.width,canvas.height)
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.94))
  if(!blob)throw Error('image')
  return blob
 }finally{pic.close()}
}
async function importPhoto(i,file){
 if(!file||photoBusy||!i)return
 photoBusy=true
 const id=crypto.randomUUID()
 let stored=false,prepared=false
 try{
  revision++
  const button=$('[data-act=upload]')
  button.disabled=true;button.textContent='Готовим фото…'
  const blob=await preparePhoto(file)
  prepared=true
  if(!demo){await photoRecord('put',id,blob);stored=true}
  if(!state.items.includes(i)){
   if(stored)await photoRecord('delete',id)
   return
  }
  localPhotos.set(id,URL.createObjectURL(blob))
  i.localPhoto=id;i.useLocal=true
  if(active()===i)redraw();else changed()
  notify('Фото добавлено')
 }catch{
  notify(prepared?'Не удалось сохранить фото. Проверьте свободное место в браузере.':'Не удалось открыть фото. Попробуйте JPG, PNG или WebP.')
 }finally{
  photoBusy=false
  const b=$('[data-act=upload]')
  if(b){b.disabled=false;b.innerHTML=icon('upload')+'Загрузить с компьютера'}
 }
}
function photoControls(i){
 const url=localPhotos.get(i.localPhoto)
 return `<button class="add upload" data-act="upload">${icon('upload')}Загрузить с компьютера</button>
 <input type="file" id="localFile" accept="image/*" hidden>
 ${i.localPhoto?`<div class="local-choice"><button data-act="local" aria-pressed="${!!i.useLocal}" ${url?'':'disabled'}>${img(url)}${url?'Моё фото':'Фото недоступно'}${i.useLocal&&url?icon('check'):''}</button><button data-act="forget" title="Убрать своё фото с этого листа">${icon('close')}</button></div>`:''}`
}

const photo=i=>i.useLocal?localPhotos.get(i.localPhoto)||'':i.photo||palette(i)[0]?.img||'';
// Match the original catalog card, independently of any custom title in the proposal.
function keepsKopecks(i){
 const p=i.p
 return /^WT0018$/i.test(p.model)||/tyvek|тайв[еэ]к|тайвик|tayvek/i.test((p.name||'')+' '+(p.url||''))
}
function calc(i){
 const t=variant(i).tiers.filter(([q])=>q<=i.qty).at(-1),price=i.manual??(t?.[1]||0)
 const options=i.p.options.filter(o=>i.opt.includes(o.id))
 const exact=keepsKopecks(i),factor=10000-Math.round(discount(i)*100)
 const money=x=>Math.round(x*100)/100
 const amount=(x,f=10000)=>{
  const v=Math.round(x*100)*f
  return exact?Math.round(v/10000)/100:Math.floor(v/1000000)
 }
 const cut=x=>amount(x,factor)
 const lines=[]
 function append(name,value){
  lines.push({name,price:value,base:amount(value),net:cut(value)})
 }
 const multi=options.length>1
 const extra=i.extra||0
 if(!multi){
  const o=options[0],value=i.printPrice??((o?.price||0)+extra)
  append(i.note?.trim()||o?.name||(value?'Нанесение':'Без нанесения'),value)
 }else{
  for(const o of options)append(i.lineNotes?.[o.id]?.trim()||o.name,i.linePrices?.[o.id]??o.price)
  if(extra>0)append(i.note?.trim()||'Доплата за нанесение',extra)
 }
 const sum=key=>money(lines.reduce((acc,l)=>acc+l[key],0))
 // Older drafts can contain a single negotiated total for several methods.
 // Show its difference explicitly, without assigning invented prices to the methods.
 if(multi&&i.printPrice!=null){
  const base=money(amount(i.printPrice)-sum('base')),net=money(cut(i.printPrice)-sum('net'))
  if(base||net)lines.push({name:'Корректировка нанесения',price:money(i.printPrice-sum('price')),base,net})
 }
 const print=sum('price'),printBase=sum('base'),printNet=sum('net')
 const unit=money(amount(price)+printBase),net=money(cut(price)+printNet)
 const roundedToZero=factor>0&&((price>0&&!cut(price))||lines.some(l=>l.price>0&&l.net===0))
 const custom=i.manual!=null||i.printPrice!=null||options.some(o=>i.linePrices?.[o.id]!=null)
 return {price,print,printBase,printNet,lines,unit,net,cut,amount,options,custom,roundedToZero,subtotal:money(unit*i.qty),total:money(net*i.qty),invalid:!!conflict(i)||!t||!price||!Number.isInteger(i.qty)||(i.p.max>0&&i.qty>=i.p.max)}
}
function choosePrinting(i,id,checked){
 const before=i.p.options.filter(o=>i.opt.includes(o.id))
 if(before.length===1){
  const key=before[0].id
  if(i.printPrice!=null&&!i.extra)(i.linePrices??={})[key]=i.printPrice
  if(i.note?.trim())(i.lineNotes??={})[key]=i.note
 }
 if(!checked){
  if(i.linePrices)delete i.linePrices[id]
  if(i.lineNotes)delete i.lineNotes[id]
 }
 i.opt=checked?[...new Set([...i.opt,id])]:i.opt.filter(x=>x!==id)
 const single=i.opt.length===1?i.opt[0]:null
 i.printPrice=single!=null?i.linePrices?.[single]??null:null
 i.note=single!=null?i.lineNotes?.[single]||'':''
 if(single!=null){
  if(i.linePrices)delete i.linePrices[single]
  if(i.lineNotes)delete i.lineNotes[single]
 }
}
function notify(msg){clearTimeout(timer);$('#toast').textContent=msg;$('#toast').className='show';timer=setTimeout(()=>$('#toast').className='',4000)}
function save(){
 revision++;if(demo){releasePhotos();$('#saved').textContent='Демо без сохранения';return}
 try{localStorage.setItem(key,JSON.stringify(state));releasePhotos();$('#saved').innerHTML=icon('check')+'Сохранено в браузере'}catch{$('#saved').textContent='Черновик не сохранён'}
}
function img(src,alt='',cls=''){return src?`<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer">`:`<span class="blank">${icon('image')}</span>`}
function agencyName(){return state.agency.trim()}
function introText(){return state.intro?.startsWith('Подобрали мерч для ваших клиентов. На следующих страницах')?'':(state.intro||'').trim()}
function cover(){
 return `<article class="sheet cover"><div class="front">${img('brand.png','Mojem. Предложение, которое выбирают')}${agencyName()?'<h2>'+esc(agencyName())+'</h2>':''}${introText()?'<p>'+esc(introText())+'</p>':''}</div></article>`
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
function tableRows(i,c=calc(i)){
 const row=(s,a,b)=>[s,c.invalid?'—':rub(a),c.invalid?'—':rub(b)]
 // Add the existing line amounts so grouping doesn't change a saved quote.
 const name=c.options.length>1?i.groupNote?.trim()||'Нанесение':c.lines[0].name
 const label=name+(c.print||c.options.length?' / шт.':'')
 return [
  [`Тираж ${num(i.qty)} шт.`,c.custom?'Базовая цена':'Цена сайта','Цена для вас'],
  row('Изделие/шт.',c.amount(c.price),c.cut(c.price)),
  row(label,c.printBase,c.printNet),
  row('Итого/шт.',c.unit,c.net),
  row('Итого за тираж',c.subtotal,c.total)
 ]
}
function sheetBox(count){
 const n=count-4
 if(n<=1)return offerBox
 const stretch=Math.min(1,Math.max(0,(n-2)/3))
 const tableY=150-17*stretch,barY=438+27*stretch,barH=577-barY
 const tableH=barY-19-tableY
 const fixed=Math.max(26,43-(n-2)*3.6)
 const heights=[fixed,fixed-2,...Array(n).fill((tableH-4*fixed+2)/n),fixed+2,fixed-2]
 return {...offerBox,tableY,barY,barH,heights}
}
const offerBox={x:44,w:434,photoX:498,photoW:408,photoH:357.4,top:46,tableY:150,
 heights:[50,50,65,50,50],widths:[190,116,128],barY:438,barH:139,paletteY:428,paletteH:149};
const offerPink='#f50078';
function colorGrid(n,ratio=1){
 const {photoW,paletteH}=offerBox;
 const gap=n<=5?9:n<=12?7:4;
 let best;
 for(let r=1;r<=(n<=5?1:Math.ceil(Math.sqrt(n)));r++){
  const cols=Math.max(1,Math.ceil(n/r)),rows=Math.max(1,Math.ceil(n/cols));
  const w=(photoW-gap*(cols-1))/cols,h=(paletteH-gap*(rows-1))/rows;
  const score=Math.min(w/ratio,h);
  if(!best||score>best.score)best={rows,cols,w,h,score,gap}
 }
 return best
}
function colorPositions(ratios){
 const n=ratios.length,ratio=ratios.slice().sort((a,b)=>a-b)[Math.floor(n/2)]||1;
 const {cols,w,h,gap}=colorGrid(n,ratio)
 return ratios.map((_,j)=>{
  const row=Math.floor(j/cols),count=Math.min(n-row*cols,cols);
  return {x:(offerBox.photoW-count*w-(count-1)*gap)/2+(j%cols)*(w+gap),y:row*(h+gap),w,h}
 })
}
function offerData(i){
 const c=calc(i),rows=tableRows(i,c),off=discount(i);
 return {name:slideTitle(i),badge:sticker(i),rows,url:i.p.url,photo:photo(i),colors:palette(i).map(x=>x.img),
  sale:!c.invalid&&off>0&&c.net<c.unit?'−'+num(off)+'%':''}
}
const cq=n=>(n/9.5).toFixed(5)+'cqw';
const boxStyle=(x,y,w,h)=>'left:'+cq(x)+';top:'+cq(y)+';width:'+cq(w)+';height:'+cq(h);
let measureCtx;
function previewWidth(s,bold){
 if(!document.createElement)return s.length*.56
 measureCtx??=document.createElement('canvas').getContext('2d')
 measureCtx.font=(bold?'600':'400')+' 100px Vela,Arial,sans-serif'
 return measureCtx.measureText(s).width/100
}
function offerTypography(d,measure){
 function fit(s,max,w,bold=false){
  return Math.min(max,(w-1)/Math.max(.01,measure(s,bold)))
 }
 const width=offerBox.w-(d.badge?148:0)
 let [main,sub]=d.name.split('\n')
 if(sub&&measure(main,false)*23>width&&measure(sub,false)<measure(main,false)*.75){
  const words=d.name.split(/\s+/)
  let best=Infinity
  for(let n=1;n<words.length;n++){
   const a=words.slice(0,n).join(' '),b=words.slice(n).join(' ')
   const cost=Math.max(measure(a,false)*1.24,measure(b,false))+(/^(мл|см|мм|шт\.)/i.test(b)?8:0)+(/ (с|для|и|на)$/i.test(a)?6:0)
   if(cost<best){best=cost;main=a;sub=b}
  }
 }
 const titleSize=fit(main,34,width),subSize=sub?fit(sub,Math.min(23,titleSize*.87),width):0
 const total=d.rows.length-2,box=sheetBox(d.rows.length)
 const cells=d.rows.map((row,r)=>row.map((s,c)=>{
  const hot=r===total&&c!==1,bold=hot&&c===2
  const w=offerBox.widths[c]-24
  if(!c&&r>=2&&r<total){
   const height=box.heights[r]-5
   const bracket=s.indexOf(' (')
   if(bracket>0){
    const lines=[s.slice(0,bracket),s.slice(bracket+1)]
    const size=Math.min(...lines.map(part=>fit(part,15,w)))
    if(size>=12&&size*2*1.18<=height)return {size,lines,bold}
   }
   let size=15,lines
   do{
    lines=['']
    for(const word of s.replace(/ \/ шт\.$/,' / шт.').split(/ +/)){
     let last=lines.length-1,joined=(lines[last]+' '+word).trim()
     if(measure(joined,false)*size<=w)lines[last]=joined
     else if(measure(word,false)*size<=w)lines.push(word)
     else{
      for(const ch of word){
       if(measure(lines.at(-1)+ch,false)*size>w)lines.push('')
       lines[lines.length-1]+=ch
      }
     }
    }
    if(lines.length===3&&size>13&&lines[2].length<8){size-=.4;continue}
    if(lines.length*size*1.18<=height||size<=7)break
    size-=.4
   }while(true)
   return {size:Math.min(size,height/(1.18*lines.length)),lines,bold}
  }
  return {size:fit(s,hot?20:!r&&!c?18:!r?15.6:16.5,w,bold),lines:[s],bold}
 }))
 return {main,sub,titleSize,subSize,cells,box,total,netSize:fit(d.rows.at(-2)[2],40,d.sale?183:240),oldSize:fit(d.rows.at(-2)[1],21,78),saleSize:fit(d.sale,26,87,true)}
}
function product(i){
 const d=offerData(i),t=offerTypography(d,previewWidth),b=t.box,colors=palette(i);
 const [_,old,net]=d.rows.at(-2),pos=colorPositions(colors.map(()=>1));
 const place=boxStyle(b.photoX,colors.length?b.top:(950*21/32-b.photoH)/2,b.photoW,b.photoH)
 return `<article class="sheet goods">
 <div class="sheethead" style="${boxStyle(b.x,b.top,b.w,Math.min(84,b.tableY-b.top-8))}"><h2><a href="${esc(d.url)}" target="_blank" rel="noopener"><span style="font-size:${cq(t.titleSize)}">${esc(t.main)}</span>${t.sub?`<span style="font-size:${cq(t.subSize)}">${esc(t.sub)}</span>`:''}</a></h2>${d.badge?img('exclusive.png','Только у нас!'):''}</div>
 <div class="priceblock" style="${boxStyle(b.x,b.tableY,b.w,b.heights.reduce((s,v)=>s+v,0))}"><table><colgroup>${b.widths.map(w=>`<col style="width:${100*w/b.w}%">`).join('')}</colgroup><tbody>${t.cells.map((row,r)=>`<tr class="${r===t.total?'accent':''}" style="height:${cq(b.heights[r])}">${row.map(c=>`<td style="font-size:${cq(c.size)}">${c.lines.map(esc).join('<br>')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <div class="deal ${d.sale?'':'plain'}" style="${boxStyle(b.x,b.barY,b.w,b.barH)}"><div><span>Цена для вас</span><strong style="font-size:${cq(t.netSize)}">${esc(net)}</strong></div>${d.sale?`<s style="font-size:${cq(t.oldSize)}">${esc(old)}</s><b style="font-size:${cq(t.saleSize)}">${esc(d.sale)}</b>`:''}</div>
 <div class="portrait" style="${place}">${img(d.photo,title(i))}</div>
 <div class="colors" style="${boxStyle(b.photoX,b.paletteY,b.photoW,b.paletteH)}">${colors.map((x,j)=>`<span title="${esc(x.name)}" style="${boxStyle(pos[j].x,pos[j].y,pos[j].w,pos[j].h)}"><img alt="${esc(x.name)}" data-swatch="${esc(x.img)}" src="${esc(x.img)}" referrerpolicy="no-referrer"></span>`).join('')}</div>
 </article>`
}
function contactText(){return [state.manager,state.contact].filter(Boolean).join('  ·  ')}
function closing(){return `<article class="sheet end"><h2>Весь ассортимент на нашем сайте</h2><a href="https://mojem.com/" target="_blank" rel="noopener">mojem.com</a><p>${esc(contactText())}</p></article>`}

const slide=n=>n===0?cover():n===last()?closing():product(state.items[n-1]);
function stage(){if(mode)printSheets();else $('#print').replaceChildren();
 $('#paper').innerHTML=slide(page);
 if(!mode&&typeof refreshSwatches==='function')refreshSwatches($('#paper'));
 $('#num').textContent=(page+1)+' / '+(last()+1);
 $('#pageName').textContent=page===0?'Обложка':page===last()?'Контакты':active().p.model||'Товар';
 $('[data-act=prev]').disabled=!page;$('[data-act=next]').disabled=page===last();
 $('#sync').innerHTML=icon('sync')+(busy?'Обновляем…':'Обновить цены');$('#sync').disabled=busy||!state.items.length;
 
 $('#strip').innerHTML=Array.from({length:last()+1},(_,n)=>`<button data-page="${n}" class="thumb ${page===n?'chosen':''}" title="${n===0?'Обложка':n===last()?'Контакты':esc(title(state.items[n-1]))+' · '+num(state.items[n-1].qty)+' шт.'}"><div>${slide(n)}</div><span>${n+1}</span></button>`).join('');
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
 <details ${page===last()?'open':''}><summary>${icon('edit')}Обложка и контакты${icon('down')}</summary><div class="form">
 <label>Текст на обложке<textarea data-field="intro" maxlength="200" rows="4">${esc(state.intro)}</textarea></label>
 ${field('Менеджер','manager',state.manager,40,'Имя и фамилия')}${field('Контакт','contact',state.contact,55)}</div></details></div>
 <div class="padded list"><div class="heading">${icon('box')}<h2>Товары</h2><span class="count">${state.items.length}</span></div>
 <button class="add" data-act="add">${icon('plus')}Выбрать из каталога</button>
 ${state.example?'<p class="example">Ниже пример КП. В каталоге можно заменить все позиции своей подборкой.</p>':''}
 <div id="rows">${rows()}</div></div>`
}
function rows(){return state.items.map((i,n)=>`<button class="item" data-page="${n+1}">${img(photo(i))}<div><b>${esc(title(i))}</b><span>${num(i.qty)} шт. <i>·</i> ${calc(i).invalid?'Уточните цену':rub(calc(i).net)+' / шт.'} ${discount(i)?`<em>−${num(discount(i))}%</em>`:''}</span></div>${icon('right')}</button>`).join('')}
function copyForRun(i,qty){
 const copy=structuredClone(i)
 copy.qty=qty
 copy.manual=copy.printPrice=null
 copy.linePrices={}
 return copy
}
function runError(i,qty){
 const min=variant(i).tiers[0][0],max=i.p.max?i.p.max-1:999999
 if(!Number.isInteger(qty)||qty<min||qty>max)return 'Укажите целое число от '+num(min)+' до '+num(max)+' шт.'
 if(qty===i.qty)return 'Укажите другой тираж. На этом листе уже '+num(qty)+' шт.'
 return conflict({...i,qty})
}
function openRun(i){
 const amounts=variant(i).tiers.map(t=>t[0]).filter(q=>!runError(i,q))
 const next=amounts.find(q=>q>i.qty)??amounts.at(-1)??''
 dialog('Ещё один тираж',`<div class="form run-form">
 <p>${esc(title(i))} · сейчас ${num(i.qty)} шт.</p>
 <label>Тираж на новом листе<span class="input"><input id="runQty" type="number" step="1" min="${variant(i).tiers[0][0]}" max="${i.p.max?i.p.max-1:999999}" value="${next}" inputmode="numeric" placeholder="Введите количество"><small>шт.</small></span></label>
 ${amounts.length?`<div class="tiers">${amounts.map(q=>`<button data-run="${q}">${num(q)}</button>`).join('')}</div>`:''}
 <div id="runPrice" role="status"></div>
 <small>Новый лист появится сразу за этим. Фото, палитра, нанесения и скидка сохранятся.${calc(i).custom?' Цены, заданные вручную, на новом листе заменятся ценами из прайса.':''}</small>
 <div class="actions"><button class="btn" data-act="close">Отмена</button><button class="btn blue" data-act="createRun">Добавить лист</button></div></div>`)
 updateRun(i)
 $('#runQty').focus()
 $('#runQty').select()
}
function updateRun(i){
 const qty=Number($('#runQty').value),error=runError(i,qty)
 const price=$('#runPrice')
 price.className=error?'round-info':''
 $('[data-act=createRun]').disabled=!!error
 $$('[data-run]').forEach(b=>b.classList.toggle('on',+b.dataset.run===qty))
 const c=calc(copyForRun(i,qty))
 price.textContent=error||(c.invalid?'Укажите цену вручную на новом листе.':rub(c.net)+' / шт. · '+rub(c.total)+' за тираж')
}
function addRun(i){
 const qty=Number($('#runQty').value)
 if(runError(i,qty))return updateRun(i)
 state.items.splice(page,0,copyForRun(i,qty))
 modal.close()
 changed(page+1,true)
 notify('Добавлен лист на '+num(qty)+' шт.')
}

function editItem(i){
 let p=i.p,v=variant(i),c=calc(i),warning=printingRules(i).warning;
 return `<div class="padded form"><div class="heading"><button class="light" data-page="0">${icon('left')}Все товары</button><div class="tools"><button data-act="up" title="Раньше" ${page===1?'disabled':''}>${icon('up')}</button><button data-act="down" title="Позже" ${page===state.items.length?'disabled':''}>${icon('down')}</button><button data-act="delete" title="Удалить">${icon('trash')}</button></div></div>
 <div><h2>${esc(p.name)}</h2><a class="source" href="${esc(p.url)}" target="_blank" rel="noopener">${icon('link')}${esc(p.model)} · mojem.com</a></div>
 ${p.variants.length>1?`<label>Вариант<select data-field="variant">${p.variants.map(x=>`<option value="${x.id}" ${v.id===x.id?'selected':''}>${esc(x.label)}</option>`).join('')}</select></label>`:''}
 <div class="pair">${moneyfield('Тираж','qty',i.qty,'шт.',v.tiers[0][0],p.max?p.max-1:999999)}${moneyfield('Скидка на товар','individual',i.off,'%',0,100,state.off)}</div>
 <div class="tiers">${v.tiers.map(t=>`<button data-tier="${t[0]}" class="${c.price===t[1]?'on':''}">${t[0]}</button>`).join('')}</div>
 <button class="light run-add" data-act="anotherRun">${icon('plus')}Ещё тираж</button>
 <div class="muted" id="base">${priceInfo(i)}</div>
 <div class="manual"><details ${v.manualOnly?'open':''}><summary>Уточнить цены за штуку ${icon('down')}</summary><div class="form">
 <div class="${c.options.length>1?'line-prices':'pair'}">${moneyfield('Изделие','manual',i.manual,'₽',0,999999,'Прайс')}${c.options.length>1?c.options.map(o=>moneyfield(esc(o.name),'method-'+esc(o.id),i.linePrices?.[o.id],'₽',0,999999,esc(num(o.price)))).join(''):moneyfield('Нанесение','printPrice',i.printPrice,'₽',0,999999,'Авто')}</div>
 ${c.options.length>1&&i.printPrice!=null?'<small>В черновике задана общая цена нанесения '+rub(i.printPrice)+'. Чтобы пересчитать сумму, измените цену одного из способов.</small>':''}
 <small>Цены до скидки. Чтобы вернуть цену из прайса, очистите поле. При смене тиража или варианта цены сбрасываются.</small></div></details></div>
 <div><h3>Нанесение</h3>${p.options.length>1?'<small class="method-hint">Можно выбрать несколько способов. В КП их стоимость суммируется в одной строке.</small>':''}${p.options.map(o=>`<label class="choice"><input type="checkbox" data-option="${esc(o.id)}" ${i.opt.includes(o.id)?'checked':''}><span>${esc(o.name)}</span><b>+${rub(o.price)}</b></label>`).join('')}
 ${warning?'<small role="status" class="method-hint round-info" style="color:#a63b08">'+esc(warning)+'</small>':''}
 <details><summary>Свой вариант и подписи${icon('down')}</summary><div class="form">${moneyfield('Доплата за нанесение','extra',i.extra,'₽/шт.',0,99999)}${c.options.length>1?field('Подпись в таблице','groupNote',i.groupNote||'',85,'Нанесение'):field('Подпись в таблице','note',i.note,85,'Автоматически')}${field('Название на слайде','title',i.title,85,p.name)}</div></details></div>
 <div><h3>Фото товара</h3><div class="gallery">${p.photos.map((s,n)=>`<button data-photo="${n}" class="${!i.useLocal&&s===i.photo?'selected':''}" title="Фото ${n+1}">${img(s,'Фото '+(n+1))}</button>`).join('')||'<span>У товара нет фото в слайдере</span>'}</div>${photoControls(i)}<label class="choice"><input type="checkbox" data-act="badge" ${sticker(i)?'checked':''}>Пометка «Только у нас!»</label></div>
 <div><div class="heading"><h3>Палитра · ${palette(i).length} из ${v.palette.length}</h3><button class="light" data-act="palette">${i.hide.length?'Все цвета':'Скрыть все'}</button></div>
 <div class="gallery colorset">${v.palette.map((x,n)=>`<button data-color="${n}" title="${esc(x.name+' · '+x.stock)}" class="${i.hide.includes(x.id)?'off':'selected'}">${img(x.img,x.name)}</button>`).join('')||'<span>Фото цветов не найдены</span>'}</div></div>
 <button class="btn blue" data-page="0">Готово</button></div>`
}
function priceInfo(i){const c=calc(i);if(conflict(i))return esc(conflict(i));if(variant(i).manualOnly&&!i.manual)return "Укажите цену изделия вручную.";if(!c.invalid&&c.roundedToZero)return '<span class="round-info">После округления '+(c.cut(c.price)===0?'изделие':'нанесение')+' стоит 0 ₽. Проверьте цену и скидку.</span>';if(!i.p.checked)return "Прайс за сентябрь. Сверьте с mojem.com.";return c.invalid?'Тираж вне прайса. Укажите от '+variant(i).tiers[0][0]+(i.p.max?' до '+(i.p.max-1):'')+' шт.':(i.manual!=null?'Своя цена · ':'Изделие по прайсу · ')+rub(c.price)+' / шт.'+(i.off!==null?' · Своя скидка':' · Общая скидка')+(keepsKopecks(i)?' · С копейками':'')}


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
 const next={...i,p,v:v.id,manual:null,printPrice:null,linePrices:{},lineNotes:{},photo:p.photos.includes(i.photo)?i.photo:p.photos[0]||v.palette[0]?.img||''};
 next.opt=i.opt.map(id=>{const before=i.p.options.find(o=>o.id===id);const after=p.options.find(o=>o.name===before.name);if(!after)throw Error('option');if(i.lineNotes?.[id])next.lineNotes[after.id]=i.lineNotes[id];return after.id});
 next.hide=i.hide.filter(id=>v.palette.some(c=>c.id===id));
 if(calc(next).invalid)throw Error('quantity');
 return next
}
async function sync(initial=false){
 if(photoBusy)return notify('Дождитесь загрузки фото');
 if(busy||!state.items.length)return;
 busy=true;warning='';syncText='Проверяем карточки на mojem.com…';stage();
 const requests=new Map();
 const rev=revision,old=[...state.items],pending=[...old],fails=[],diff=[];
 let k=0;
 async function worker(){
  while(k<old.length){
   const n=k++,i=old[n];
   try{
    if(!requests.has(i.p.url))requests.set(i.p.url,request(i.p.url));
    const p=await requests.get(i.p.url);const j=initial?item(p):syncItem(i,p);
    if(initial){
     const wanted=calc(i).options.map(o=>o.name);
     j.opt=p.options.filter(o=>wanted.includes(o.name)).map(o=>o.id);
     if(j.opt.length!==wanted.length)fails.push((p.model||p.name)+' (проверьте нанесение)');
    }
    const a=calc(i),b=calc(j);pending[n]=j;
    if(a.custom||a.price!==b.price||a.print!==b.print||a.lines.some((l,n)=>l.price!==b.lines[n]?.price))diff.push(`<p><b>${esc(title(i))} · ${num(i.qty)} шт.</b><br>Изделие ${rub(a.price)} → ${rub(b.price)}<br>Нанесение ${rub(a.print)} → ${rub(b.print)}<br>За тираж ${rub(a.total)} → ${rub(b.total)}</p>`);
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
function printSheets(){$('#print').innerHTML=Array.from({length:last()+1},(_,n)=>`<div class="paper">${slide(n)}</div>`).join('');if(typeof refreshSwatches==='function')return refreshSwatches($('#print'))}
async function exportPDF(){
 if(busy)return notify('Дождитесь проверки цен');
 if(photoBusy)return notify('Дождитесь загрузки фото');
 const missing=state.items.findIndex(missingPhoto)
 if(missing>=0){if(mode)preview();render(missing+1,true);return notify('Загрузите фото заново или выберите снимок из слайдера.')}
 if(!state.items.length)return notify('Добавьте хотя бы один товар');
 const bad=state.items.findIndex(i=>calc(i).invalid);
 if(bad!==-1){if(mode)preview();render(bad+1,true);return notify(conflict(active())||'Проверьте цену и тираж')}
 if(warning||state.items.some(i=>!i.p.checked||Date.now()-i.p.checked>86400000)){
 confirmAction('Проверить цены перед скачиванием?',esc(warning||'Некоторые цены не сверены с сайтом за последние сутки.')+'<br>Можно обновить цены в редакторе или скачать текущий черновик.','Скачать черновик',downloadProposal)
 }else downloadProposal()
}
async function printReady(){
 const ready=printSheets();
 const b=$('#pdf');b.disabled=true;const original=b.innerHTML;b.textContent='Подготовка…';
 await Promise.all([document.fonts.ready,ready]);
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
 if(d.tier){i.manual=i.printPrice=null;i.linePrices={};i.qty=+d.tier;redraw();return}
 if(d.run){$('#runQty').value=d.run;updateRun(i);return}
 if(d.photo!=null){i.useLocal=false;i.photo=i.p.photos[+d.photo];redraw();return}
 if(d.color!=null){const id=variant(i).palette[+d.color].id;i.hide=i.hide.includes(id)?i.hide.filter(x=>x!==id):[...i.hide,id];redraw();return}
 switch(d.act){
 case 'anotherRun':openRun(i);break;
 case 'createRun':addRun(i);break;
 case 'upload':if(!photoBusy)$('#localFile').click();else notify('Дождитесь загрузки фото');break;
 case 'local':i.useLocal=true;redraw();break;
 case 'forget':delete i.localPhoto;delete i.useLocal;redraw();break;
 case 'new':confirmAction('Новое предложение','Текущий черновик в этом браузере будет заменён.','Создать',()=>{state={...start(),agency:'',items:[],off:0,example:false,intro:''};warning='';changed(0,true)});break;
 case 'prev':render(page-1,true);break;
 case 'next':render(page+1,true);break;
 case 'add':visitCatalog();break;case 'insert':insertSelection();break;
case 'delete':confirmAction('Удалить лист?',esc(title(i))+' · '+num(i.qty)+' шт.','Удалить',()=>{state.items.splice(page-1,1);warning='';changed(0,true)});break;
 case 'up':case 'down':{const to=page+(d.act==='up'?-1:1);state.items.splice(page-1,1);state.items.splice(to-1,0,i);changed(to);break}
 case 'palette':i.hide=i.hide.length?[]:variant(i).palette.map(c=>c.id);redraw();break;
 case 'close':modal.close();break;
 case 'accept':modal.close();accept();break;
 }
});
document.addEventListener('change',e=>{
 if(e.target.id!=='localFile')return
 const file=e.target.files[0]
 e.target.value=''
 if(file)importPhoto(active(),file)
})
document.addEventListener('input',e=>{
 const el=e.target,d=el.dataset,k=d.field,i=active();
 if(el.id==='runQty')return updateRun(i);
 if(el.id==='query'||el.id==='category'){search($('#query').value);$('#results').scrollTop=0;return}
 if(d.option){choosePrinting(i,d.option,el.checked);redraw();return}
 if(d.act==='badge'){i.badge=el.checked;save();stage();return}
 if(!k)return;
 if(k==='variant'){i.manual=i.printPrice=null;i.linePrices={};i.v=el.value;i.hide=[];i.qty=Math.max(i.qty,variant(i).tiers[0][0]);redraw();return}
 let val=el.value;
 if(el.type==='number'){
  val=Math.min(+el.max,Math.max(0,+val||0));val=k==='qty'?Math.floor(val):Math.round(val*100)/100;
  if(+el.value!==val)el.value=val;
 }
 if(k==='extra'){i.printPrice=null;const f=$('[data-field=printPrice]');if(f)f.value=''}
 if(k==='qty') {i.manual=i.printPrice=null;i.linePrices={}; for(const f of $$('[data-field=manual],[data-field=printPrice],[data-field^=method-]')) f.value=''}
 if(k.startsWith('method-')){
  const id=k.slice(7);i.linePrices??={}
  if(el.value==='')delete i.linePrices[id];else i.linePrices[id]=val
  i.printPrice=null
 }
 else if(k==='manual'||k==='printPrice')i[k]=el.value===''?null:val;else if(k==='individual')i.off=el.value===''?null:val;
 else if(['qty','extra','note','groupNote','title'].includes(k))i[k]=val;else state[k]=val;
 save();stage();
 if($('#rows'))$('#rows').innerHTML=rows();
 if(i){$('#base').innerHTML=priceInfo(i);$$('[data-tier]').forEach((b,n)=>b.classList.toggle('on',variant(i).tiers[n][1]===calc(i).price))}
});
document.addEventListener('keydown',e=>{
 if(e.target.id==='runQty'&&e.key==='Enter'){e.preventDefault();return addRun(active())}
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
render();restorePhotos();if(first&&location.protocol!=='file:')sync(true);else if(state.items.some(i=>!i.p.checked||Date.now()-i.p.checked>86400000)){warning='Проверьте цены на mojem.com перед отправкой.';stage()}


if(document.fonts)document.fonts.ready.then(()=>stage());
