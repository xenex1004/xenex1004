const one=selector=>document.querySelector(selector);
const all=selector=>Array.from(document.querySelectorAll(selector));
const viewer=one('.viewer');
const images=all('.slides img');
const original=images.map(img=>img.alt);
let active=Number(viewer?.dataset.start||1)-1;

function language(en){
  document.documentElement.lang=en?'en':'ko';
  all('[data-local]').forEach(a=>{
    const url=new URL(a.href);
    if(en) url.searchParams.set('lang','en');
    else url.searchParams.delete('lang');
    a.href=url;
  });
  images.forEach((img,i)=>{img.alt=en?img.dataset.en:original[i]});
  if(viewer) refresh(active);
}
function refresh(n) {
  active=n;
  const image=images[n];
  const count=String(n+1).padStart(2,'0')+' / '+images.length;
  all('.counter').forEach(counter=>counter.textContent=count);
  one('.slide-label').textContent=image.alt.slice(5);
  all('.prev-page').forEach(b=>b.disabled=n===0);
  all('.next-page').forEach(b=>b.disabled=n===images.length-1);
  if(one('.lightbox').open){
    const large=one('.zoom-stage img');
    large.src=image.src;
    large.alt=image.alt;
  }
}

language(new URL(location.href).searchParams.get('lang')==='en');
one('.translate').addEventListener('click',()=>{
  const en=document.documentElement.lang!=='en';
  language(en);
  const url=new URL(location.href);
  if(en) url.searchParams.set('lang','en');
  else url.searchParams.delete('lang');
  history.replaceState(null,'',url);
});

for (const opener of all('.press-open, .flyer-open')) {
  const dialog=opener.nextElementSibling;
  const image=dialog.querySelector('img');
  opener.setAttribute('aria-haspopup','dialog');
  opener.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    if(image?.dataset.src){
      image.alt=opener.innerText.trim();
      image.src=image.dataset.src;
    }
    dialog.showModal();
  });
  dialog.querySelector('.dismiss').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
}

if(viewer){
  const slides=one('.slides');
  const dialog=one('.lightbox');
  const stage=one('.zoom-stage');
  const zoom=one('.page-zoom');
  const setZoom=(on)=>{
    zoom?.setAttribute('aria-pressed',String(on));
    stage.classList.toggle('magnified',on);
    stage.scrollTo(0,0);
  };
  zoom?.addEventListener('click',()=>setZoom(!stage.classList.contains('magnified')));
  const move=(delta)=>{
    const n=Math.max(0,Math.min(images.length-1,active+delta));
    slides.scrollLeft=n*slides.clientWidth;
    if(n!==active)stage.scrollTo(0,0);
    refresh(n);
  };
  if(active)move(0);
  all('.prev-page').forEach(btn=>btn.addEventListener('click',()=>move(-1)));
  all('.next-page').forEach(btn=>btn.addEventListener('click',()=>move(1)));
  slides.addEventListener('scroll',()=>{
    if(dialog.open||slides.clientWidth===0)return;
    const n=Math.max(0,Math.min(images.length-1,Math.round(slides.scrollLeft/slides.clientWidth)));
    if(n!==active) refresh(n);
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    if(['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault();
      move(e.key==='ArrowRight'?1:-1);
    }
  });
  one('.enlarge').addEventListener('click',()=>{
    dialog.showModal();
    refresh(active);
  });
  one('.dismiss').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{setZoom(false);move(0)});
  let start;
  stage.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
  stage.addEventListener('touchend',e=>{
    if(!start||window.visualViewport?.scale>1||stage.classList.contains('magnified'))return;
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1);
  },{passive:true});
  new ResizeObserver(()=>move(0)).observe(slides);
}
