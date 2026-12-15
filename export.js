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
 const headline=data.agency,description=data.intro,perks=data.benefits
 let y=perks.length?212:244
 if(headline)y-=17;if(description)y-=27;
 imageAt('brand.png',184,y,591,101);y+=121;
 if(headline)y=label(headline,65,y,820,23,'Bold','center',B,2)+9
 if(description)label(description,133,y,684,14.4,'Regular','center',K,3)
 for(let n=0;n<perks.length;n++){
  const cx=475+(n-(perks.length-1)/2)*287
  doc.save().moveTo(cx-14,450).lineTo(cx+15,450).lineTo(cx+14,453.3).lineTo(cx-15,453.3).fill(B).restore()
  label(perks[n],cx-128,465,256,14.8,'Bold','center',K,4)
 }
 for(const i of data.items){
  page();
  const x=58.6,top=155,tableW=401.8,rh=48.8,gap=20,photoX=x+tableW+gap,photoW=410.8,photoH=360;
  const head=wrapPDF(doc,i.name,i.badge?550:805,20.2,'Bold',2)
  const hw=Math.max(...head.lines.map(line=>doc.widthOfString(line)));
  label(i.name,64.5,top-20-head.lines.length*head.sz*1.24,i.badge?550:805,head.sz,'Bold','left',K,2);
  if(i.badge)imageAt('exclusive.png',Math.min(674,94+hw),top-91,206,74);
  const edges=[0,.4,.7,1].map(f=>x+tableW*f);
  doc.lineWidth(.85).strokeColor('#eaeaea');
  for(const col of edges)doc.moveTo(col,top).lineTo(col,top+5*rh).stroke()
  for(let n=0;n<=5;n++)doc.moveTo(x,top+n*rh).lineTo(x+tableW,top+n*rh).stroke()
  i.rows.forEach((row,r)=>row.forEach((s,c)=>{
    const hot=r===3&&c!==1, face=hot||!r?'Bold':'Regular';
    const px=edges[c]+5.2, w=edges[c+1]-edges[c]-10.4;
    const [main,sale]=s.split('\n');
    const text=wrapPDF(doc,main,w,hot?15.2:13.1,face,c===0&&r===2?3:1)
    const py=top+r*rh+(rh-text.lines.length*text.sz*1.24-(sale?17:0))/2;
    label(main,px,py,w,text.sz,face,c?'right':'left',hot?P:K,c===0&&r===2?3:1)
    if(sale)label(sale,px,py+16.5,w,15.2,'Bold','right',P)
  }));
  imageAt(i.photo,photoX,top,photoW,photoH)
  const {cols,rows}=i.grid,cellW=tableW/cols,cellH=(photoH-5*rh-13)/rows
  i.colors.forEach((url,n)=>{
   const w=Math.min(cellW-3,152),h=cellH-3;
   imageAt(url,x+(n%cols)*cellW+(cellW-w)/2,top+rh*5+13+Math.floor(n/cols)*cellH+1.5,w,h)
  })
  if(i.url){doc.link(64,top-87,Math.min(826,hw+4),68,i.url);doc.link(photoX,top,photoW,photoH,i.url)}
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
 return {agency:agencyName(),intro:introText(),benefits:benefits(),contact:contactText(),items:state.items.map(i=>({
 name:slideTitle(i),badge:sticker(i),rows:tableRows(i),url:i.p.url,photo:photo(i),colors:palette(i).map(x=>x.img),grid:colorGrid(palette(i).length)
 }))}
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
async function raster(url,big){
 const picture=async src=>{
  const data=await pdfBytes(src);
  const img=await createImageBitmap(new Blob([data]));
  const canvas=document.createElement('canvas'),scale=Math.min(1,(big?1650:370)/Math.max(img.width,img.height))
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  const g=canvas.getContext('2d');g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height);g.imageSmoothingQuality='high';g.drawImage(img,0,0,canvas.width,canvas.height);img.close()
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
  const large=new Set(data.items.map(i=>i.photo)),sources=[...new Set(data.items.flatMap(i=>[i.photo,...i.colors]).filter(Boolean))]
  let cursor=0,count=0,errors=[]
  async function worker(){
   while(cursor<sources.length){
    const src=sources[cursor++]
    try{images.set(src,await raster(src,large.has(src)))}catch{errors.push(src)}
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
