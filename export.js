'use strict';
function wrapPDF(doc,str,width,sz,font,limit=3){
 function split(size){
  doc.font(font).fontSize(size)
  let out=[]
  for(const para of String(str).split('\n')){
   let line='';
   for(let word of para.split(/\s+/)){
    if(line&&doc.widthOfString(line+' '+word)>width){out.push(line);line=''}
    while(doc.widthOfString(word)>width){
     let pos=1;while(pos<word.length&&doc.widthOfString(word.slice(0,pos+1))<width)pos++;
     out.push(word.slice(0,pos));word=word.slice(pos)
    }
    line+= (line?' ':'')+word
   }
   out.push(line)
  }
  return out
 }
 let lines=split(sz);
 while(lines.length>limit&&sz>6){sz-=.35;lines=split(sz)}
 return {lines,sz}
}
function drawProposal(doc,fonts,images,data){
 const B='#177fff',P='#ff008e',K='#050505',W=320*72/25.4,H=210*72/25.4;
 for(const [name,bytes] of Object.entries(fonts))doc.registerFont(name,bytes)
 function page(){doc.addPage({size:[W,H],margin:0});doc.scale(W/950)}
 function label(str,x,y,w,size,font='Regular',align='left',color=K,max=3){
  const {lines,sz}=wrapPDF(doc,str,w,size,font,max);
  doc.fillColor(color).font(font).fontSize(sz)
  for(const line of lines){
   const width=doc.widthOfString(line)
   doc.text(line,x+(align==='center'?(w-width)/2:align==='right'?w-width:0),y,{lineBreak:false});y+=sz*1.24
  }
  return y
 }
 function imageAt(key,x,y,w,h){
  if(!key)return;
  const src=images.get(key);if(!src)throw Error('Фото не загрузилось');
  doc.save();
  doc.image(src,x,y,{fit:[w,h],align:'center',valign:'center'});doc.restore()
 }
 page()
 const logoW=591,logoH=101,logoY=(950*H/W-logoH)/2
 imageAt('brand.png',(950-logoW)/2,logoY,logoW,logoH)
 let y=logoY+logoH
 if(data.agency)y=label(data.agency,76,y+20.9,798,22.8,'Bold','center',B,2)
 if(data.intro)label(data.intro,138,y+11.4,674,14.7,'Regular','center',K,4)
 const measure=(s,bold)=>doc.font(bold?'Bold':'Regular').fontSize(100).widthOfString(s)/100
 for(const i of data.items){
  page()
  const t=offerTypography(i,measure),b=t.box,x=b.x,w=b.w
  const block=(x,y,w,h,r,color)=>doc.roundedRect(x,y,w,h,r).fill(color)
  const rule=(x,y,x2,y2,color,lineWidth=.85)=>doc.moveTo(x,y).lineTo(x2,y2).lineWidth(lineWidth).strokeColor(color).stroke()
  function line(s,x,cy,sz,color='#16161a',bold=false,align='left'){
   doc.font(bold?'Bold':'Regular').fontSize(sz).fillColor(color)
   const len=doc.widthOfString(s)
   doc.text(s,x-(align==='right'?len:align==='center'?len/2:0),cy-doc.currentLineHeight()/2,{lineBreak:false})
   return len
  }
  const ty=b.top+Math.min(84,b.tableY-b.top-8)/2
  line(t.main,x,ty-(t.sub?t.subSize*.59+3:0),t.titleSize,'#242426')
  if(t.sub)line(t.sub,x,ty+t.titleSize*.59+3,t.subSize,'#85858b')
  if(i.badge)imageAt('exclusive.png',x+w-134,ty-24,134,48)
  const h=b.heights.reduce((s,n)=>s+n,0),top=b.tableY
  doc.save().roundedRect(x,top,w,h,16.5).clip()
  doc.rect(x,top,w,b.heights[0]).fill('#f0f0f2')
  doc.rect(x,top+h-b.heights.at(-1)-b.heights.at(-2),w,b.heights.at(-2)).fill('#ffebf3')
  let cy=top
  t.cells.forEach((row,r)=>{
   let cx=x
   if(r)rule(x,cy,x+w,cy,'#ececee',.75)
   row.forEach(({lines,size,bold},c)=>{
    const hot=r===t.total&&c!==1
    lines.forEach((s,j)=>line(s,c?cx+b.widths[c]-12:cx+12,cy+b.heights[r]/2+(j-(lines.length-1)/2)*size*1.18,size,hot?offerPink:'#16161a',bold,c?'right':'left'))
    cx+=b.widths[c]
   })
   cy+=b.heights[r]
  })
  for(const col of [x+b.widths[0],x+w-b.widths[2]])rule(col,top,col,top+h,'#e1e1e3')
  doc.restore()
  doc.roundedRect(x,top,w,h,16.5).lineWidth(.9).strokeColor('#dedee1').stroke()
  const center=b.barY+b.barH/2
  block(x,b.barY,w,b.barH,19,'#f2f2f3')
  line('Цена для вас',x+20,center-(i.sale?t.netSize*.55+3:0),19,'#414146')
  line(i.rows.at(-2)[2],i.sale?x+20:x+w-20,center+(i.sale?14.2:0),t.netSize,offerPink,false,i.sale?'left':'right')
  if(i.sale){
   rule(x+218,center-45.5,x+218,center+45.5,'#d5d5d8',1.14)
   const mid=x+265.5,half=line(i.rows.at(-2)[1],mid,center,t.oldSize,'#414146',false,'center')*.53
   rule(mid-half,center+half*.12,mid+half,center-half*.12,'#414146',1.24)
   block(x+313,center-24.25,104,48.5,24.25,offerPink)
   line(i.sale,x+365,center,t.saleSize,'#ffffff',true,'center')
  }
  const photoY=i.colors.length?b.top:(950*H/W-b.photoH)/2
  doc.save().roundedRect(b.photoX,photoY,b.photoW,b.photoH,16).clip()
  imageAt(i.photo,b.photoX,photoY,b.photoW,b.photoH)
  doc.restore()
  const boxes=colorPositions(i.colors.map(src=>images.get('ratio:'+src)||1))
  i.colors.forEach((src,n)=>{
   const cell=boxes[n]
   imageAt(images.has('color:'+src)?'color:'+src:src,b.photoX+cell.x,b.paletteY+cell.y,cell.w,cell.h)
  })
  if(i.url){doc.link(x,b.top,w,84,i.url);doc.link(b.photoX,photoY,b.photoW,b.photoH,i.url)}
 }
 page();
 label('Весь ассортимент на нашем сайте',40,268,870,31,'Italic','center')
 label('mojem.com',200,306,550,31,'Italic','center',B)
 let ww=doc.widthOfString('mojem.com');
 doc.moveTo((950-ww)/2,341).lineTo((950+ww)/2,341).strokeColor(B).lineWidth(1.6).stroke()
 doc.link(380,302,190,43,'https://mojem.com/')
 if(data.contact)label(data.contact,100,493,750,16,'Bold','center')
 doc.end()
}
function proposalData(){
 return {agency:agencyName(),intro:introText(),contact:contactText(),items:state.items.map(offerData)}
}
let pdfLoading;
async function loadKit(){
 if(window.PDFDocument)return
 if(!pdfLoading)pdfLoading=new Promise((ok,fail)=>{
 const s=document.createElement('script');s.src='pdfkit.js';s.onload=ok;s.onerror=()=>{pdfLoading=null;fail(Error('Не удалось загрузить модуль PDF'))};document.head.append(s)
 })
 await pdfLoading
}
async function pdfBytes(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(22000)})
 if(!r.ok)throw Error('Ошибка загрузки файла')
 return r.arrayBuffer()
}
// Only color samples use this crop. Slider photos always keep their full frame.
function swatchBounds(rgba,w,h){
 let x0=w,y0=h,x1=-1,y1=-1
 for(let y=0;y<h;y++){
  for(let x=0,j=y*w*4;x<w;x++,j+=4){
   if(rgba[j]>=245&&rgba[j+1]>=245&&rgba[j+2]>=245)continue
   x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
  }
 }
 if(x1-x0<w*.055||y1-y0<h*.055)return [0,0,w,h]
 const pad=Math.max(2,Math.ceil(Math.max(w,h)*.014))
 x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad)
 return [x0,y0,Math.min(w,x1+pad+1)-x0,Math.min(h,y1+pad+1)-y0]
}
const swatches=new Map(),swatchQueue=[]
let swatchJobs=0
function pumpSwatches(){
 while(swatchJobs<5&&swatchQueue.length){
  const job=swatchQueue.shift();swatchJobs++
  raster(job.url,false).then(job.ok,e=>{swatches.delete(job.url);job.fail(e)}).finally(()=>{swatchJobs--;pumpSwatches()})
 }
}
function getSwatch(url){
 if(!swatches.has(url)){
  if(swatches.size>=180)swatches.delete(swatches.keys().next().value)
  swatches.set(url,new Promise((ok,fail)=>{swatchQueue.push({url,ok,fail});pumpSwatches()}))
 }
 return swatches.get(url)
}
async function refreshSwatches(root){
 if(!root.querySelectorAll)return
 await Promise.all([...root.querySelectorAll('.colors')].map(async group=>{
  const imgs=[...group.querySelectorAll('img[data-swatch]')]
  const samples=await Promise.all(imgs.map(el=>getSwatch(el.dataset.swatch).catch(()=>null)))
  if(!group.isConnected)return
  const boxes=colorPositions(samples.map(a=>a?.ratio||1))
  function update(target){
   const list=target.querySelectorAll('img[data-swatch]')
   if(list.length!==imgs.length||imgs.some((img,n)=>img.dataset.swatch!==list[n].dataset.swatch))return
   list.forEach((el,n)=>{
    const {x,y,w,h}=boxes[n]
    el.parentElement.style.cssText=boxStyle(x,y,w,h)
    if(samples[n])el.src=samples[n].src
   })
  }
  update(group)
  document.querySelectorAll('#strip .colors').forEach(update)
 }))
}
async function raster(url,big){
 // Local uploads are already flattened and scaled. Never send them to the image proxy.
 if(url.startsWith('blob:'))return pdfBytes(url)
 const picture=async src=>{
  const data=await pdfBytes(src);
  const img=await createImageBitmap(new Blob([data]));
  const canvas=document.createElement('canvas'),scale=Math.min(1,(big?1650:720)/Math.max(img.width,img.height))
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  const g=canvas.getContext('2d');g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height);g.imageSmoothingQuality='high';g.drawImage(img,0,0,canvas.width,canvas.height);img.close()
  if(!big){
   const bounds=swatchBounds(g.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
   const trimmed=document.createElement('canvas')
   trimmed.width=bounds[2];trimmed.height=bounds[3]
   trimmed.getContext('2d').drawImage(canvas,...bounds,0,0,trimmed.width,trimmed.height)
   const src=trimmed.toDataURL('image/jpeg',.95)
   return {src,ratio:trimmed.width/trimmed.height}
  }
  const file=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',big?.92:.91))
  return file.arrayBuffer()
 }
 try{return await picture(url)}catch{return picture('https://mojem-ra-studio.vercel.app/api/product?image='+encodeURIComponent(url))}
}
async function downloadProposal(){
 const b=$('#pdf'),original=b.innerHTML;
 if(b.disabled)return;
 const data=proposalData();b.disabled=true;b.textContent='Готовим PDF…'
 try{
  const [reg,bold,it,brand,badge]=await Promise.all(['VelaSans-Regular.woff','VelaSans-SemiBold.woff','Stapel-NarrowBoldItalic.woff','brand.png','exclusive.png'].map(pdfBytes).concat([loadKit()]))
  const fonts={Regular:reg,Bold:bold,Italic:it},images=new Map([['brand.png',brand],['exclusive.png',badge]]);
  const photos=new Set(data.items.map(i=>i.photo).filter(Boolean))
  const colors=new Set(data.items.flatMap(i=>i.colors).filter(Boolean))
  const sources=[...new Set([...photos,...colors])]
  let cursor=0,count=0,errors=[]
  async function worker(){
   while(cursor<sources.length){
    const src=sources[cursor++]
    try{
     if(photos.has(src))images.set(src,await raster(src,true))
     if(colors.has(src)){
      const sample=await getSwatch(src)
      images.set('color:'+src,sample.src)
      images.set('ratio:'+src,sample.ratio)
     }
    }catch{errors.push(src)}
    b.textContent='Фото '+(++count)+' / '+sources.length
   }
  }
  await Promise.all(Array.from({length:5},worker))
  if(errors.length)throw Error('Не удалось подготовить фото ('+errors.length+').')
  b.textContent='Собираем PDF…'
  const pdf=new window.PDFDocument({autoFirstPage:false,margin:0,font:reg,info:{Title:'Mojem. Предложение, которое выбирают',Author:'Mojem'}});
  const file=await new Promise((ok,fail)=>{
   const chunks=[];pdf.on('data',x=>chunks.push(x));pdf.on('end',()=>ok(new Blob(chunks,{type:'application/pdf'})));pdf.on('error',fail)
   drawProposal(pdf,fonts,images,data)
  })
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=('Mojem — '+(data.agency||'Предложение, которое выбирают')).replace(/[\\/:*?"<>|]/g,'-')+'.pdf'
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);notify('PDF готов · '+(data.items.length+2)+' стр.')
 }catch(err){
  console.warn(err)
  confirmAction('Сохранить через печать?',esc(err.message)+' Можно выбрать «Сохранить как PDF» в окне печати.','К печати',printReady)
 }finally{b.disabled=false;b.innerHTML=original}
}
