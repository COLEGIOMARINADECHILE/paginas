'use strict';
const $ = id => document.getElementById(id);
const esc = a => String(a).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${ICONOS[name] || ICONOS.BookOpen}</svg>`;
const themes = {'Currículum':'blue',Convivencia:'green','Evaluación':'purple','Administración':'orange',Recursos:'pink','Inclusión':'teal'};
const subjects = {'Todas':'LayoutGrid','Currículum':'BookOpen',Convivencia:'UsersRound','Evaluación':'ClipboardCheck','Administración':'Folders',Recursos:'LibraryBig','Inclusión':'HeartHandshake'};
const favoriteKey=PortalDB.key+':estrellas',layoutKey=PortalDB.key+':vista';
function pref(key,fallback) {try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function remember(key,v) {try{localStorage.setItem(key,JSON.stringify(v));return true}catch{return false}}
function fold(x) {return x.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu,'')}
function toast(message) {
  clearTimeout(toast.timer);
  $('toast').textContent=message;$('toast').hidden=false;
  toast.timer=setTimeout(()=>$('toast').hidden=true,3100);
}
function notice(text){
  $('notice').hidden=!text;
  $('notice').innerHTML=text?`${icon('CircleAlert')}<span>${esc(text)}</span><button id="retry">Reintentar</button>`:'';
  if(text) $('retry').onclick=()=>getData();
}
const saved=pref(favoriteKey,[]);
let favorites=new Set(Array.isArray(saved)?saved:[]);
let data=PortalDB.validate(structuredClone(CATALOGO)),revision=0;
let cat='Todas',stars=false,rows=false,loading=false;
const setPressed=(el,v)=>el.setAttribute('aria-pressed',v);
const getItem=id=>data.items.find(p=>p.id===id);
const theme=p=>themes[p.category];
// Mantiene compatibles las referencias guardadas en Google y en las copias anteriores.
const mediaPath=src=>src.replace(/^assets\/(original-\d+\.jpg)$/,'$1');
const toolsFor=p=>`<span class="subject" data-theme="${p.icon==='Lightbulb'?'yellow':theme(p)}">${p.showImage&&p.image?`<img src="${esc(mediaPath(p.image))}" alt="" decoding="async">`:icon(p.icon)}</span>`;
const tag=p=>`<span class="tag" data-theme="${theme(p)}">${esc(p.category)}</span>`;
const visit=(p,big=false)=>`<a class="${big?'btn':'open'}" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir ${esc(p.title)} en otra pestaña">${big?'Abrir plataforma':'Abrir'} ${icon('ExternalLink')}</a>`;
function starButton(p){
  const picked=favorites.has(p.id);
  return `<button class="icon-btn star" data-star="${p.id}" aria-label="${picked?'Quitar de favoritos':'Agregar a favoritos'} · ${esc(p.title)}" title="${picked?'Quitar de favoritos':'Agregar a favoritos'}" aria-pressed="${picked}">${icon('Star')}</button>`;
}
function card(p){
  return `<article class="card${p.image&&p.showImage?' illustrated':''}"><div class="card-top">${toolsFor(p)}${starButton(p)}</div>
    <h3>${esc(p.title)}</h3><button class="detail-hit" data-info="${p.id}" aria-label="Ver detalles de ${esc(p.title)}"></button>
    <p>${esc(p.summary)}</p><div class="card-bottom">${tag(p)}${visit(p)}</div></article>`;
}
function filters() {
  const cats=['Todas',...PortalDB.categories.filter(c=>data.items.some(p=>p.category===c))];
  if(!cats.includes(cat))cat='Todas';
  $('area').replaceChildren(...cats.map(c=>new Option(c==='Todas'?'Todas las categorías':c,c)));
  $('filters').innerHTML=cats.map(c=>`<button data-filter="${c}" aria-pressed="${cat===c}">${icon(subjects[c])}${c}</button>`).join('');
}
function readState(){
  const q=new URLSearchParams(location.search);
  $('query').value=(q.get('q')||'').slice(0,120);
  cat=q.get('area')||'Todas';stars=q.get('tab')==='favoritos';
  rows=q.has('vista')?q.get('vista')==='lista':pref(layoutKey,false)===true;
}
function writeState(){
  const url=new URL(location.href);
  for(const [name,value] of Object.entries({q:$('query').value,area:cat==='Todas'?'':cat,tab:stars?'favoritos':'',vista:rows?'lista':''})){
    if(value)url.searchParams.set(name,value);else url.searchParams.delete(name);
  }
  try{history.replaceState(null,'',url)}catch{}
}
function render(){
  const words=fold($('query').value).trim().split(/\s+/);
  const list=data.items.filter(p=>{
    const all=fold([p.title,p.category,p.description,p.summary].join(' '));
    return (!stars||favorites.has(p.id)) && (cat==='Todas'||p.category===cat) && words.every(w=>all.includes(w));
  });
  $('clear').hidden=!$('query').value;
  setPressed($('home'),!stars);setPressed($('favorites'),stars);
  setPressed($('grid'),!rows);setPressed($('list'),rows);
  $('area').value=cat;
  for(const b of $('filters').children)setPressed(b,b.dataset.filter===cat);
  $('heading').textContent=stars?'Mis favoritos':'Plataformas';
  $('count').textContent=list.length;
  $('count').setAttribute('aria-label',list.length===1?'1 plataforma':list.length+' plataformas');
  $('catalog').classList.toggle('rows',rows);
  $('catalog').innerHTML=list.map(card).join('');
  $('empty').hidden=list.length!==0;
  if(!list.length){
    const noFav=stars&&!data.items.some(p=>favorites.has(p.id));
    $('emptyTitle').textContent=noFav?'Aún no tienes favoritos':data.items.length?'No hay coincidencias':'El catálogo está vacío';
    $('emptyText').textContent=noFav?'Marca la estrella de una plataforma para encontrarla aquí en este dispositivo.':data.items.length?'Prueba otra palabra o quita los filtros.':'Agrega la primera plataforma desde Administrar.';
    $('emptyIcon').innerHTML=icon(noFav?'Star':'Search');
    $('reset').hidden=!data.items.length;
  }
  writeState();
}
function useRecord(record){
  ({data,revision}=record);
  const hero=$('heroImage');
  hero.closest('.hero').classList.toggle('custom',!!data.cover);
  hero.src=mediaPath(data.cover)||'frontis-chile.webp';
  hero.alt=data.cover?'':'Dos estudiantes leen frente al Colegio Marina de Chile y su bandera chilena.';
  filters();render();notice('');
}
function reset(onlyFav=false){
  cat='Todas';stars=onlyFav;$('query').value='';
  $('filters').scrollLeft=0;render();
}
function toggleFavorite(id) {
  const was=favorites.has(id);
  if(was)favorites.delete(id);else favorites.add(id);
  const ok=remember(favoriteKey,[...favorites]);
  render();
  const next=$('catalog').querySelector('[data-star="'+id+'"]')||$('favorites');
  next.focus({preventScroll:true});
  toast(!ok?'Solo se conservará durante esta visita.':was?'Se quitó de favoritos':'Se guardó en favoritos en este dispositivo');
}
function details(p) {
  const dlg=$('details');
  dlg.innerHTML=`<div class="dialog-top">${tag(p)}<button class="icon-btn" data-close aria-label="Cerrar">${icon('X')}</button></div>
  ${p.image?`<img class="detail-image" referrerpolicy="no-referrer" alt="" src="${esc(mediaPath(p.image))}">`:''}
  <h2 id="detailTitle">${esc(p.title)}</h2><p class="description">${esc(p.description)}</p>
  <div class="actions">${visit(p,true)}</div>`;
  dlg.querySelector('[data-close]').onclick=()=>dlg.close();
  dlg.showModal();
}
async function getData(){
  if(loading||$('panel').open)return;
  loading=true;$('admin').disabled=true;
  $('catalog').setAttribute('aria-busy','true');
  try{useRecord(await PortalDB.load())}
  catch(e){notice((PortalDB.shared?'El catálogo visible puede estar desactualizado. ':'No se pudo leer la copia local. ')+e.message)}
  finally{loading=false;$('admin').disabled=false;$('catalog').setAttribute('aria-busy','false')}
}
document.querySelectorAll('i[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
document.addEventListener('error',e=>{
  const t=e.target;
  if(t.matches?.('.detail-image'))t.hidden=true;
  if(t.matches?.('.subject img'))t.parentElement.innerHTML=icon('BookOpen');
},true);
$('catalog').onclick=e=>{
  const btn=e.target.closest('button');
  if(btn?.dataset.star)toggleFavorite(btn.dataset.star);
  if(btn?.dataset.info)details(getItem(btn.dataset.info));
};
$('filters').onclick=e=>{
  const b=e.target.closest('[data-filter]');
  if(!b)return;
  cat=b.dataset.filter;render();
  if($('filters').scrollWidth>$('filters').clientWidth)b.scrollIntoView({block:'nearest',inline:'center'});
};
$('area').onchange=()=>{cat=$('area').value;render()};
$('query').oninput=render;
$('clear').onclick=()=>{$('query').value='';render();$('query').focus()};
$('searchForm').onsubmit=e=>{e.preventDefault();$('query').blur();$('plataformas').scrollIntoView()};
$('grid').onclick=$('list').onclick=e=>{rows=e.currentTarget.id==='list';remember(layoutKey,rows);render()};
$('reset').onclick=()=>reset();
$('home').onclick=()=>{reset();window.scrollTo(0,0)};
$('favorites').onclick=()=>{reset(true);$('plataformas').scrollIntoView()};
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!document.querySelector('dialog[open]')&&e.target!==$('query')){
    e.preventDefault();$('query').focus();
  }
});
window.addEventListener('storage',e=>{
  if(e.key===favoriteKey){favorites=new Set(pref(favoriteKey,[]));render()}
  if(e.key===PortalDB.key&&!PortalDB.shared)getData();
});
window.addEventListener('popstate',()=>{readState();filters();render()});
if(PortalDB.shared){
  let last=Date.now();
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&Date.now()-last>45000){last=Date.now();getData()}
  });
}
readState();filters();render();getData();

// Calculamos la ruta una vez. El navegador sincroniza el avión y su estela.
function flights(){
  const route=$('ruta'),mask=$('recorrido'),paper=$('avion');
  if(!paper.animate)return [];
  const len=route.getTotalLength(),poses=[],trail=[];
  mask.setAttribute('stroke-dasharray',len+' '+len);
  let previous=0;
  for(let step=0;step<=120;step++){
    const t=step/120,offset=t*.59,d=len*(1-(1-t)**1.4);
    const point=route.getPointAtLength(d);
    const a=route.getPointAtLength(Math.max(0,d-1));
    const b=route.getPointAtLength(Math.min(len,d+1));
    let angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
    while(angle-previous>180)angle-=360;
    while(angle-previous< -180)angle+=360;
    previous=angle;
    poses.push({offset,transform:'translate('+point.x+'px,'+point.y+'px) rotate('+angle+'deg)'});
    trail.push({offset,strokeDashoffset:String(len-d)});
  }
  for(const [offset,x,y,turn] of [[.70,156,18,-2],[.81,157,21,3],[.89,159,19,0],[1,190,4,-8]]){
    poses.push({offset,transform:'translate('+x+'px,'+y+'px) rotate('+(previous+turn)+'deg)'});
  }
  trail.push({offset:1,strokeDashoffset:'0'});
  const options={duration:8000,iterations:Infinity};
  return [paper.animate(poses,options),mask.animate(trail,options),
    document.querySelector('.vuelo').animate([
      {offset:0,opacity:0},{offset:.04,opacity:1},{offset:.9,opacity:1},{offset:.985,opacity:0},{offset:1,opacity:0}
    ],options)];
}
const air=flights();
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
function setMotion(paused){
  document.querySelector('.hero').classList.toggle('still',paused);
  for(const animation of air){
    if(paused){
      animation.pause();
      if(reduceMotion.matches||animation.currentTime<300||animation.currentTime%8000>7450)animation.currentTime=5000;
    }else animation.play();
  }
  const label=paused?'Reanudar avión y nubes':'Pausar avión y nubes';
  $('cloudControl').title=label;
  $('cloudControl').setAttribute('aria-label',label);
  $('cloudIcon').setAttribute('d',paused?'M6 3v18l15-9z':'M6 4h4v16H6zm8 0h4v16h-4z');
}
const cloudKey=PortalDB.key+':nubes';
setMotion(reduceMotion.matches||pref(cloudKey,false));
reduceMotion.addEventListener('change',()=>setMotion(reduceMotion.matches||pref(cloudKey,false)));
$('cloudControl').onclick=()=>{
  const paused=!document.querySelector('.hero').classList.contains('still');
  setMotion(paused);remember(cloudKey,paused);
};
