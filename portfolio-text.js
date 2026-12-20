// Both portfolio URLs share these plain-text overrides. The HTML is the fallback.
(async () => {
  const script = document.currentScript;
  const page = script.dataset.page;
  const editing = new URLSearchParams(location.search).get('edit') === '1';
  const url = new URL('portfolio-text.json', script.src);
  async function readPublished() {
    const response = await fetch(url, {cache:'no-store', signal: AbortSignal.timeout?.(5000)});
    if (!response.ok) throw Error('Text unavailable');
    const data = await response.json();
    if (!data || Array.isArray(data) || typeof data !== 'object' ||
        Object.values(data).some(value => typeof value !== 'string')) throw Error('Invalid text');
    return data;
  }
  const published = await readPublished().catch(() => null);
  const prefix = page + '.';
  if (!editing && !Object.keys(published || {}).some(key => key.startsWith(prefix))) return;

  const fields = new Map();
  const each = (selector, fn) => document.querySelectorAll(selector).forEach(fn);
  function add(node, name) {
    if (!node) return;
    const children = [...node.children].filter(el => el.tagName !== 'BR');
    if (children.length) {
      // Keep the two language versions and the surrounding markup independent.
      children.forEach((child,i) => {
        if (!child.matches('a,span') || child.matches('.icon,.sr-only')) return;
        const part = ['ko','en','when','textlink','ost','orig'].find(c => child.classList.contains(c));
        add(child, name + '.' + (part || (child.tagName==='A'?'link':i+1)));
      });
      return;
    }
    const key = prefix + name;
    if (fields.has(key) || (!node.textContent.trim() && !node.hasAttribute('data-edit-empty'))) return;
    const original = [...node.childNodes].map(n => n.nodeName==='BR'?'\n':n.textContent).join('');
    const value = published?.[key] ?? original;
    function render(text) {
      const pieces = text.split('\n');
      node.replaceChildren(...pieces.flatMap((line,i) => i ? [document.createElement('br'),line] : [line]));
    }
    if (value!==original) render(value);
    fields.set(key, {node, original, value, render});
  }
  function group(container, key, selectors) {
    for (const [field, selector] of Object.entries(selectors)) add(container.querySelector(selector), key+'.'+field);
  }
  if (page === 'index') {
    group(document,'profile',{role:'.intro .kicker',name:'.intro .name',roman:'.intro .roman'});
    each('main section[id]', section => add(section.querySelector('h2'), section.id+'.heading'));
    each('#about .copy', block => {
      const lang = block.classList.contains('ko')?'ko':'en';
      block.querySelectorAll('h3,p').forEach((node,i) => add(node, 'about.'+(['title','studies','current','goal'][i]||i)+'.'+lang));
    });
    each('.software li,.disciplines > div', (row,i) => {
      const skill = ['live','sibelius','production','curation','english'][i] || i;
      group(row,'skills.'+skill,{label:'h3,dt',description:'p,dd'});
    });
    for (const [section,ids] of Object.entries({
      education:['yonsei','berkeley','busan'],experiences:['dj','goldrush','aka','fall','film','apru']
    })) each('#'+section+' article',(row,i) => group(row,section+'.'+(ids[i]||i),{title:'h3',date:'.date',role:'.role',note:'.note'}));
    each('#works .feature', card => {
      const id = new URL(card.href).pathname.split('/').pop().split('.')[0];
      group(card,'works.'+id,{title:'.entry h3',summary:'.entry p',date:'.entry .date'});
    });
  } else {
    group(document, 'intro', {eyebrow:'.project-heading .eyebrow',title:'main h1',lead:'.project-heading .lead',event:'.set-info',video:'.video-credit > span:first-child'});
    each('.liner .note-row', (row,i) => group(row,'note'+(i+1),{title:'h3',body:'p'}));
    each('.track[data-track]', row => {
      const key = 'track.'+row.dataset.track;
      for (const [name,selector] of [['original','.artist'],['title','h2']]) {
        const container = row.querySelector(selector);
        const text = [...container.childNodes].find(n => n.nodeType===3 && n.data.trim());
        if (!text) continue;
        const span = document.createElement('span');
        span.style.whiteSpace = 'normal';
        span.textContent = text.data.trim();
        text.replaceWith(text.data.match(/^\s*/)[0],span,text.data.match(/\s*$/)[0]);
        add(span,key+'.'+name);
      }
      group(row,key,{genre:'h2 span:last-child',ost:'.ost'});
    });
  }
  if (!editing) return;
  const {start} = await import(new URL('portfolio-editor.js?v=44', script.src));
  start({fields, prefix, published, readPublished});
})();
