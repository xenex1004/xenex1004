// This module runs only at ?edit=1. Editing stores local drafts; only the
// repository's normal, authenticated GitHub editor can publish changes.
export function start({fields, prefix, published, readPublished}) {
  const ns = 'bogyeong:portfolio:draft:1:';
  const drafts = new Map();
  let available = true, preview = false, last = null, undoHistory = [];
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(ns)) continue;
      const entry = JSON.parse(localStorage.getItem(k));
      if (typeof entry?.text === 'string') drafts.set(k.slice(ns.length), entry);
    }
  } catch { available = false; }
  function store(key, entry) {
    if (entry) drafts.set(key,entry);
    else drafts.delete(key);
    try {
      if (entry) localStorage.setItem(ns+key,JSON.stringify(entry));
      else localStorage.removeItem(ns+key);
    } catch { available = false; }
  }
  for (const [key,d] of drafts) {
    if (published && (published[key]===d.text || fields.get(key)?.value===d.text)) store(key,null);
  }
  document.querySelectorAll('a[data-local]').forEach(a => {
    const target = new URL(a.href);
    if (target.origin !== location.origin) return;
    target.searchParams.set('edit','1');
    a.href = target.href;
    a.draggable = false;
  });

  const style = document.createElement('style');
  style.textContent = `
    [data-draft][contenteditable]{cursor:text!important;-webkit-user-select:text;user-select:text;
      scroll-margin-block:100px 135px;overflow-wrap:anywhere;border-radius:3px;outline-offset:4px}
    [data-draft][contenteditable]:hover{outline:1px dashed currentColor}
    [data-draft][contenteditable]:focus{outline:2px solid #90bcb4;background-color:#97c9bc22;white-space:pre-wrap!important}
    [data-draft][contenteditable]:empty:before{content:'문구 입력';opacity:.46;font-size:14px}
    [data-draft][contenteditable][data-changed]:not(:focus){box-shadow:0 2px #c99193}
    #textbar,#textdialog{box-sizing:border-box;font:500 14px/1.5 -apple-system,BlinkMacSystemFont,"Pretendard","Apple SD Gothic Neo",sans-serif;
      letter-spacing:-.02em;text-transform:none;color:#fff;background:#181a19;border:1px solid #ffffff26;border-radius:14px;
      box-shadow:0 6px 28px #0003;word-break:keep-all}
    #textbar{position:fixed;z-index:10000;bottom:max(env(safe-area-inset-bottom),15px);left:50%;transform:translateX(-50%);
      display:flex;align-items:center;gap:5px;width:max-content;max-width:calc(100% - 20px);padding:8px}
    #textbar output{font-size:13px;color:#cee5e0;padding:0 10px;white-space:nowrap}
    #textbar button,#textdialog :is(button,a){display:inline-flex;justify-content:center;align-items:center;
      min-height:36px;white-space:nowrap;font:inherit;color:#fafafa;padding:6px 12px;letter-spacing:inherit;background:#ffffff12;
      border-radius:7px;cursor:pointer;border:none;text-decoration:none}
    #textbar button:disabled{opacity:.4;cursor:default}
    #textbar button:last-child,#textdialog .go{background:#b7d8cf;color:#152520;font-weight:700}
    #textbar button:enabled:hover,#textdialog :is(button,a):hover{filter:brightness(1.14)}
    #textdialog{margin:auto;width:min(94vw,435px);padding:22px;max-height:88dvh;overflow-y:auto}
    #textdialog::backdrop{background:#14141475}
    #textdialog h2{line-height:1.45;font-family:inherit;font-size:19px;font-weight:700;letter-spacing:-.03em;text-transform:none;color:white;margin:0 0 10px}
    #textdialog p{font:inherit;font-size:14px;line-height:1.75;color:#e4ebe8;margin:12px 0 18px;white-space:pre-line}
    #textdialog .options{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}
    #textdialog textarea{display:block;background:#fff;color:#121614;width:100%;height:140px;font-size:14px;white-space:pre-wrap;margin:12px 0}
    #textdialog [hidden]{display:none!important}
    #textbar[data-preview] button:not([data-view]),#textbar[data-preview] output{display:none}
    body{padding-bottom:100px!important}
    @media(max-width:670px){
      #textbar{flex-wrap:wrap;justify-content:center;width:auto;min-width:min(365px,calc(100% - 18px));gap:4px;padding:7px;font-size:13px}
      #textbar output{width:100%;padding:0 0 3px;text-align:center;font-size:12px}
      #textbar button{flex:1;padding:7px 5px}
      #textbar[data-preview]{min-width:0;width:max-content}
      body{padding-bottom:130px!important}
    }
    @media print{#textbar,#textdialog{display:none!important}}
  `;
  document.head.append(style);
  const bar = document.createElement('aside');
  bar.id = 'textbar';
  bar.lang = 'ko';
  bar.setAttribute('aria-label','포트폴리오 편집');
  bar.innerHTML = `<output role="status" aria-live="polite"></output>
    <button data-undo disabled>되돌리기</button><button data-view>미리보기</button>
    <button data-copy>수정본 복사</button><button data-post>게시</button>`;
  const dialog = document.createElement('dialog');
  dialog.id = 'textdialog';
  dialog.lang = 'ko';
  dialog.setAttribute('aria-labelledby','texttitle');
  dialog.innerHTML = `<h2 id="texttitle"></h2><p></p><textarea aria-label="수정 내용" readonly hidden></textarea>
    <div class="options"><button data-close>닫기</button>
    <a class="go" target="_blank" rel="noopener noreferrer" href="https://github.com/xenex1004/xenex1004/edit/main/portfolio-text.json" hidden>GitHub 열기 ↗</a></div>`;
  document.body.append(bar,dialog);
  const btn = name => bar.querySelector('[data-'+name+']');
  const status = bar.querySelector('output');
  const box = dialog.querySelector('textarea');
  const link = dialog.querySelector('a');
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  function message(title,body,value='',github=false) {
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = body;
    link.hidden = !github;
    box.hidden = !value;
    box.value = value;
    if (!dialog.open) dialog.showModal();
    if (value) {box.focus();box.select();}
  }
  function update() {
    const count = drafts.size;
    const conflicts = [...drafts].some(([k,d]) => fields.has(k) && d.base!==fields.get(k).value);
    status.textContent = !available?'저장 불가 · 복사해 주세요':!published?'공개본 확인 불가':conflicts?'공개본 변경됨 · 초안 확인':
      count ? '이 브라우저에 저장됨 · '+count+'곳' : '글자를 눌러 수정';
    btn('undo').disabled = !undoHistory.length && ![...drafts.keys()].some(k=>fields.has(k));
    btn('copy').disabled = btn('post').disabled = !count;
    btn('view').textContent = preview ? '편집으로 돌아가기' : '미리보기';
    bar.toggleAttribute('data-preview',preview);
  }
  function write(key,text) {
    const f = fields.get(key);
    const changed = text!==f.value;
    store(key,changed ? {text,base:f.value,original:f.original} : null);
    f.node.toggleAttribute('data-changed',changed);
    update();
  }
  function draw(key) {
    const f=fields.get(key);
    const d=drafts.get(key);
    f.render(d?.text ?? f.value);
    f.node.toggleAttribute('data-changed',!!d);
  }
  function enable(node) {
    if (preview) node.removeAttribute('contenteditable');
    else {
      node.setAttribute('contenteditable','plaintext-only');
      if (node.contentEditable!=='plaintext-only') node.setAttribute('contenteditable','true');
    }
  }
  for (const [key, f] of fields) {
    const el=f.node;
    el.dataset.draft=key;
    if (drafts.has(key)) draw(key);
    enable(el);
    el.addEventListener('focus',()=>{
      if (preview) return;
      last = {key, text:drafts.get(key)?.text ?? f.value};
    });
    el.addEventListener('click',event=>{
      if (!preview && el.closest('a')) { event.preventDefault();event.stopPropagation();el.focus(); }
    });
    el.addEventListener('keydown',event=>{
      if (preview) return;
      event.stopPropagation();
      if (!event.isComposing && (event.key==='Escape' || (event.key==='Enter' && (event.metaKey||event.ctrlKey)))) {
        event.preventDefault();
        el.blur();
      }
    });
    el.addEventListener('paste',e=>{
      if (preview || !e.clipboardData) return;
      e.preventDefault();
      const plain=e.clipboardData.getData('text/plain');
      if (plain) document.execCommand('insertText',false,plain);
    });
    el.addEventListener('drop',e=>{if(!preview)e.preventDefault()});
    el.addEventListener('input',()=>{
      if (!preview) write(key, el.innerText.replace(/\r/g,'').replace(/\n+$/,''));
    });
    el.addEventListener('blur',()=>{
      if (!last || last.key!==key) return;
      const text=drafts.get(key)?.text ?? f.value;
      if (last.text!==text) {
        undoHistory.push(last);
        if (undoHistory.length>100) undoHistory.shift();
        draw(key);
      }
      last=null;
      update();
    });
  }
  btn('undo').onclick = () => {
    const step = undoHistory.pop();
    const key = step?.key || [...drafts.keys()].reverse().find(k=>fields.has(k));
    if (!key) return;
    write(key,step?.text ?? fields.get(key).value);
    draw(key);
    const el=fields.get(key).node;
    if (el.getClientRects().length) el.scrollIntoView({block:'center'});
  };
  btn('view').onclick=()=>{
    preview=!preview;
    for(const {node} of fields.values()) enable(node);
    update();
  };
  window.addEventListener('storage',e=>{
    if (!e.key?.startsWith(ns)) return;
    const key=e.key.slice(ns.length);
    if (fields.get(key)?.node===document.activeElement) return;
    if (!e.newValue) drafts.delete(key);
    else {
      const entry=JSON.parse(e.newValue);
      if(typeof entry?.text!=='string') return;
      drafts.set(key,entry);
    }
    if (fields.has(key)) draw(key);
    undoHistory=undoHistory.filter(step=>step.key!==key);
    update();
  });
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload()});
  const asJSON = data => JSON.stringify(data,null,2)+'\n';
  async function copy(value) {
    try {await navigator.clipboard.writeText(value);return true;} catch {return false;}
  }
  btn('copy').onclick=async()=>{
    const text=asJSON(Object.fromEntries([...drafts].map(([k,d])=>[k,d.text])));
    if(await copy(text)) message('수정본을 복사했어요','채팅에 붙여넣고 공개 페이지에 반영해 달라고 요청하세요.\n직접 올리려면 편집 바에서 ‘게시’를 눌러 주세요.');
    else message('수정본 복사','아래 내용을 복사해서 대화에 붙여넣어 주세요.',text);
  };
  btn('post').onclick=async()=>{
    btn('post').textContent='확인 중';
    try {
      const now = await readPublished();
      for (const [key,d] of drafts) {
        if ((now[key] ?? d.original)!==d.base && now[key]!==d.text) {
          message('공개된 문구가 바뀌었어요','수정본을 먼저 복사한 뒤 페이지를 새로고침해 주세요. 변경된 부분은 다시 확인하고 수정해 주세요.');
          return;
        }
        if (d.text===d.original) delete now[key];
        else now[key]=d.text;
      }
      const value=asJSON(now);
      const ok=await copy(value);
      message('GitHub에 게시하기', (ok?'전체 수정본을 복사했어요.':'아래 내용을 먼저 복사하세요.')+
        '\n1. GitHub에서 로그인 후 파일 내용 전체를 선택하세요.\n2. 붙여넣고 ‘Commit changes…’를 눌러 저장하세요.\n3. 배포가 끝나면 공개 링크에서 확인하세요.\n\n저장 전까지는 이 브라우저에만 보여요.',ok?'':value,true);
    } catch {
      message('공개본을 확인할 수 없어요','수정본은 그대로 있어요. 잠시 후 다시 시도하거나 ‘수정본 복사’를 이용해 주세요.');
    } finally {btn('post').textContent='게시';}
  };
  update();
}
