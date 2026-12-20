const $ = (s) => document.querySelector(s);
const modal = $('#email');
const feedback = $('.feedback');
const address = $('.address a');
const copy = $('.copy-mail');
let copiedTimer;

function setLanguage(lang) {
  const en = lang === 'en';
  document.documentElement.lang = en ? 'en' : 'ko';
  document.querySelectorAll("a[data-local]").forEach(a => {const url = new URL(a.href); if (en) url.searchParams.set("lang","en"); else url.searchParams.delete("lang"); a.href=url;});
  $('#quick-cv').href = en ? 'Bogyeong-Son-EN.pdf?v=36' : 'Bogyeong-Son-KR.pdf?v=36';
  $('#quick-cv').setAttribute('aria-label',en ? 'Download English résumé' : '국문 이력서 다운로드');
  $('.close').setAttribute('aria-label',en ? 'Close' : '닫기');
  copy.setAttribute('aria-label',en ? 'Copy email address' : '이메일 주소 복사');
  document.title = en ? 'Bogyeong Son | A&R Portfolio' : '손보경 | A&R 포트폴리오';
}
const current = new URL(location.href);
setLanguage(current.searchParams.get('lang') === 'en' ? 'en' : 'ko');
$('.translate').addEventListener('click', () => {
  const lang = document.documentElement.lang === 'ko' ? 'en' : 'ko';
  setLanguage(lang);
  const url = new URL(location.href);
  if (lang === 'en') url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  history.replaceState(null, '', url);
});

$('#contact').addEventListener('click',()=>{feedback.textContent = '';modal.showModal()});
$('.close').addEventListener('click',()=>modal.close());
modal.addEventListener('click',event=>{
  if(event.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) modal.close();
});
copy.addEventListener('click',async()=>{
  const en = document.documentElement.lang === 'en';
  let done = false;
  try{
    await navigator.clipboard.writeText(address.textContent);
    done = true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try{ done=document.execCommand('copy'); }catch{}
    if(done) selection.removeAllRanges();
  }
  feedback.textContent = done ? (en ? 'Email address copied.' : '이메일 주소를 복사했어요.') : (en ? 'Select and copy the email address.' : '이메일 주소를 선택해 복사해 주세요.');
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(()=>feedback.textContent='',3000);
});

// Draw the short rule once per heading.
if ('IntersectionObserver' in window) {
  const headings = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('draw-line');
      observer.unobserve(entry.target);
    }
  }, {rootMargin:'0px 0px 8px 0px'});
  document.querySelectorAll('.body section h2').forEach(el => headings.observe(el));
}

// Keep the profile and résumé on a single, fixed black background.
if (document.documentElement.dataset.palette === 'rose') {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const cover = $('.hero');
  const panels = [...document.querySelectorAll('.body > section:not(#about,#resume)')];
  const smooth = value => {
    const p = Math.min(1, Math.max(0, value));
    return p * p * (3 - 2 * p);
  };
  let frame = 0;
  function paintBackgrounds() {
    frame = 0;
    if (still.matches) return;
    const vh = Math.max(1, innerHeight);
    const hero = cover.getBoundingClientRect();
    const levels = panels.map(panel => {
      const {top, bottom} = panel.getBoundingClientRect();
      return smooth(Math.min((vh * .74 - top) / (vh * .56), (bottom - vh * .06) / (vh * .39)));
    });
    const veil = (.48 * smooth(-hero.top / (hero.height * .65))).toFixed(3);
    if (cover.style.getPropertyValue('--veil') !== veil) cover.style.setProperty('--veil', veil);
    panels.forEach((panel, i) => {
      const level = (levels[i] * 100).toFixed(1) + '%';
      if (panel.style.getPropertyValue('--light-level') !== level) panel.style.setProperty('--light-level', level);
    });
  }
  function scheduleLight() {
    if (!frame && !still.matches) frame = requestAnimationFrame(paintBackgrounds);
  }
  window.addEventListener('scroll', scheduleLight, {passive:true});
  window.addEventListener('resize', scheduleLight);
  window.addEventListener('pageshow', scheduleLight);
  still.addEventListener('change', scheduleLight);
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(scheduleLight);
    [cover, $('.body'), ...panels].forEach(el => sizes.observe(el));
  }
  scheduleLight();
}

// Keep the three main destinations in reach on small screens.
const sectionNav = $('.section-nav');
if (sectionNav) {
  const more = sectionNav.querySelector('button');
  const extra = $('#section-more');
  const projects = sectionNav.querySelector('a[href="#works"]');
  const narrow = matchMedia('(max-width:660px)');
  const links = [...sectionNav.querySelectorAll('a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const expanded = () => more.getAttribute('aria-expanded') === 'true';
  function closeMore() {
    more.setAttribute('aria-expanded', 'false');
  }
  function layoutNav() {
    closeMore();
    more.hidden = !narrow.matches;
    if (narrow.matches) more.after(extra);
    else projects.before(extra);
  }
  layoutNav();
  narrow.addEventListener('change', layoutNav);
  more.addEventListener('click', () => more.setAttribute('aria-expanded', String(!expanded())));
  document.addEventListener('click', event => {
    if (expanded() && !more.contains(event.target)) closeMore();
  });
  sectionNav.addEventListener('focusout', event => {
    if (event.relatedTarget && !sectionNav.contains(event.relatedTarget)) closeMore();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded()) {
      closeMore();
      more.focus();
    }
  });
  let active = null, pending = false;
  function highlightSection() {
    pending = false;
    const threshold = sectionNav.offsetHeight + 2;
    let next = null;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= threshold) next = links[i];
    });
    if (Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight) next = projects;
    if (active === next) return;
    active?.removeAttribute('aria-current');
    next?.setAttribute('aria-current', 'location');
    active = next;
  }
  function updateNav() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(highlightSection);
    }
  }
  for (const name of ['scroll','resize','pageshow']) window.addEventListener(name,updateNav,{passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(updateNav).observe($('main'));
  highlightSection();
}
