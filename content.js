'use strict';
// Curated Workspace content script.

// Canvas fingerprint noise
(function(){
  try {
    const original = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
      try {
        const ctx = this.getContext && this.getContext('2d');
        if (ctx) {
          const px = ctx.getImageData(0, 0, 1, 1);
          const before = new Uint8ClampedArray(px.data);
          px.data[0] = (px.data[0] + (Math.random() * 3 | 0)) & 255;
          ctx.putImageData(px, 0, 0);
          const result = original.apply(this, arguments);
          const restore = ctx.createImageData(1, 1);
          restore.data.set(before);
          ctx.putImageData(restore, 0, 0);
          return result;
        }
      } catch {}
      return original.apply(this, arguments);
    };
  } catch {}
})();

function runtimeMsg(payload) {
  return new Promise(resolve => {
    try {
      chrome.runtime.sendMessage(payload, res => {
        if (chrome.runtime.lastError) resolve({ ok:false, error:chrome.runtime.lastError.message });
        else resolve(res || {});
      });
    } catch (e) {
      resolve({ ok:false, error:e.message });
    }
  });
}

// Reading time
function addReadingTime(){
  const el=document.querySelector('article,[role="main"],.post-content,.article-body,main');
  if(!el) return;
  const words=(el.innerText||'').trim().split(/\s+/).filter(Boolean).length;
  if(words<300) return;
  const mins=Math.max(1,Math.round(words/220));
  const b=document.createElement('div');
  b.style.cssText='display:inline-flex;align-items:center;gap:6px;background:rgba(124,58,237,.1);border:1px solid rgba(124,58,237,.3);border-radius:6px;padding:4px 10px;font-size:12px;color:#a78bfa;font-family:system-ui;margin-bottom:12px';
  b.textContent=`${mins} min read - ${words.toLocaleString()} words`;
  el.prepend(b);
}

// Custom CSS
function applyCSS(){
  chrome.storage.local.get('customCSS', d => {
    if (chrome.runtime.lastError) return;
    const rules = d.customCSS || {};
    const host = location.hostname.replace(/^www\./, '');
    const css = rules[host] || rules['*'] || '';
    if (!css) return;
    const s = document.createElement('style');
    s.textContent = css;
    document.head.appendChild(s);
  });
}

// TL;DR
function injectTLDR(){
  chrome.storage.local.get('tldrEnabled', d => {
    if (chrome.runtime.lastError || !d.tldrEnabled) return;
    const el = document.querySelector('article,[role="main"],.post-content,main');
    if (!el || (el.innerText || '').length < 600) return;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'background:rgba(124,58,237,.07);border:1px solid rgba(124,58,237,.2);border-radius:10px;padding:14px 18px;margin-bottom:18px;font-family:system-ui';
    const hd = document.createElement('div');
    hd.style.cssText = 'font-size:12px;font-weight:700;color:#a78bfa;margin-bottom:6px';
    hd.textContent = 'AI TL;DR';
    const bd = document.createElement('p');
    bd.style.cssText = 'font-size:13px;color:#d4d4d8;line-height:1.6;margin:0';
    bd.textContent = 'Generating...';
    wrap.appendChild(hd);
    wrap.appendChild(bd);
    el.prepend(wrap);
    runtimeMsg({
      type:'AI_CALL',
      system:'Summarize the article in 2-3 crisp sentences. Return only the summary.',
      user:el.innerText.slice(0,3000),
      maxTokens:400
    }).then(res => { bd.textContent = res?.text || (res?.error || 'Could not summarize.'); });
  });
}

let sidebar=null, sidebarOpen=false, sidebarMode='ask', sidebarProvider='';

function setProviderPill(text) {
  const pill = document.getElementById('cw_ai_provider');
  if (pill) pill.textContent = text || 'AI';
}

async function refreshSidebarProvider() {
  const res = await runtimeMsg({ type:'GET_AI_STATUS', provider:sidebarProvider || undefined });
  if (res?.ok) {
    sidebarProvider = res.provider;
    setProviderPill(res.configured ? res.providerLabel : `${res.providerLabel}: key missing`);
  }
}

function buildSidebar(){
  if(sidebar) return;
  sidebar=document.createElement('div');
  sidebar.style.cssText='position:fixed;top:0;right:-420px;width:400px;height:100vh;background:#18171c;border-left:1px solid rgba(255,255,255,.08);z-index:2147483647;display:flex;flex-direction:column;transition:right .25s ease;font-family:system-ui;box-shadow:-8px 0 40px rgba(0,0,0,.6)';
  const hdr=document.createElement('div');
  hdr.style.cssText='padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.07);display:flex;align-items:center;justify-content:space-between;background:#0f0e12;flex-shrink:0;gap:10px';
  const left=document.createElement('div');
  left.style.cssText='display:flex;align-items:center;gap:8px;min-width:0';
  const ht=document.createElement('span');
  ht.style.cssText='font-size:13px;font-weight:700;color:#c4b5fd;white-space:nowrap';
  ht.textContent='AI Web Sidebar';
  const provider=document.createElement('span');
  provider.id='cw_ai_provider';
  provider.style.cssText='font-size:10px;color:#86efac;background:rgba(16,185,129,.12);border:1px solid rgba(16,185,129,.25);border-radius:999px;padding:2px 7px;white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis';
  provider.textContent='AI';
  left.appendChild(ht);
  left.appendChild(provider);
  const cl=document.createElement('button');
  cl.style.cssText='background:transparent;border:none;color:#71717a;cursor:pointer;font-size:20px;line-height:1;padding:0';
  cl.textContent='x';
  cl.addEventListener('click',toggleSidebar);
  hdr.appendChild(left);
  hdr.appendChild(cl);

  const modeRow=document.createElement('div');
  modeRow.style.cssText='padding:8px 12px;display:grid;grid-template-columns:1fr 1fr;gap:6px;border-bottom:1px solid rgba(255,255,255,.05)';
  [['ask','Ask'],['control','Control']].forEach(([mode,label])=>{
    const b=document.createElement('button');
    b.id=`cw_mode_${mode}`;
    b.textContent=label;
    b.style.cssText='border:1px solid rgba(255,255,255,.08);border-radius:7px;padding:6px 10px;background:rgba(255,255,255,.04);color:#a1a1aa;font-size:12px;cursor:pointer;font-family:inherit';
    b.addEventListener('click',()=>setSidebarMode(mode));
    modeRow.appendChild(b);
  });

  const chips=document.createElement('div');
  chips.id='cw_ai_chips';
  chips.style.cssText='padding:8px 12px;display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid rgba(255,255,255,.05)';
  const msgs=document.createElement('div');
  msgs.id='cw_msgs';
  msgs.style.cssText='flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px';
  const ir=document.createElement('div');
  ir.style.cssText='padding:10px 12px;border-top:1px solid rgba(255,255,255,.07);display:flex;gap:8px;flex-shrink:0';
  const input=document.createElement('input');
  input.id='cw_ai_input';
  input.placeholder='Ask about this page...';
  input.style.cssText='flex:1;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:8px 12px;font-size:13px;color:#e5e1e7;outline:none;font-family:inherit';
  const sb=document.createElement('button');
  sb.textContent='Send';
  sb.style.cssText='background:linear-gradient(135deg,#7c3aed,#4f46e5);border:none;border-radius:8px;padding:8px 14px;color:white;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit';
  sb.addEventListener('click',()=>{ sendMsg(input.value); input.value=''; });
  input.addEventListener('keydown',e=>{ if(e.key==='Enter'){ sendMsg(input.value); input.value=''; } });
  ir.appendChild(input);
  ir.appendChild(sb);
  sidebar.appendChild(hdr);
  sidebar.appendChild(modeRow);
  sidebar.appendChild(chips);
  sidebar.appendChild(msgs);
  sidebar.appendChild(ir);
  document.body.appendChild(sidebar);
  setSidebarMode('ask');
  refreshSidebarProvider();
}

function renderChips(items) {
  const chips = document.getElementById('cw_ai_chips'); if (!chips) return;
  chips.innerHTML = '';
  items.forEach(({ label, prompt, mode }) => {
    const c=document.createElement('button');
    c.textContent=label;
    c.style.cssText='background:rgba(124,58,237,.12);border:1px solid rgba(124,58,237,.25);border-radius:6px;padding:4px 10px;font-size:11px;color:#a78bfa;cursor:pointer;font-family:inherit';
    c.addEventListener('click',()=>sendMsg(prompt, mode || sidebarMode));
    chips.appendChild(c);
  });
}

function setSidebarMode(mode) {
  sidebarMode = mode === 'control' ? 'control' : 'ask';
  const ask = document.getElementById('cw_mode_ask'), control = document.getElementById('cw_mode_control');
  [ask, control].forEach(b => {
    if (!b) return;
    b.style.background='rgba(255,255,255,.04)';
    b.style.color='#a1a1aa';
    b.style.borderColor='rgba(255,255,255,.08)';
  });
  const active = document.getElementById(`cw_mode_${sidebarMode}`);
  if (active) {
    active.style.background='rgba(124,58,237,.18)';
    active.style.color='#c4b5fd';
    active.style.borderColor='rgba(124,58,237,.4)';
  }
  const input = document.getElementById('cw_ai_input');
  if (input) input.placeholder = sidebarMode === 'control' ? 'Tell AI what to do on this page...' : 'Ask about this page...';
  renderChips(sidebarMode === 'control'
    ? [
        { label:'Scroll Down', prompt:'Scroll down one screen.' },
        { label:'Find Contact', prompt:'Find contact information on this page.' },
        { label:'Open First Result', prompt:'Open the first relevant result or link.' }
      ]
    : [
        { label:'Summarize', prompt:'Summarize this page in 3 sentences.' },
        { label:'Key Points', prompt:'What are the key points?' },
        { label:'Explain Code', prompt:'Explain the main code on this page.' },
        { label:'Sentiment', prompt:'What is the sentiment?' }
      ]);
}

function toggleSidebar(forceOpen){
  buildSidebar();
  sidebarOpen = typeof forceOpen === 'boolean' ? forceOpen : !sidebarOpen;
  sidebar.style.right=sidebarOpen?'0':'-420px';
  if (sidebarOpen) refreshSidebarProvider();
}

function addMsg(text,role){
  const m=document.getElementById('cw_msgs'); if(!m) return null;
  const d=document.createElement('div');
  d.style.cssText=role==='user'
    ? 'background:rgba(124,58,237,.18);border-radius:10px 10px 4px 10px;padding:10px 12px;font-size:13px;color:#e5e1e7;align-self:flex-end;max-width:88%;line-height:1.55;word-break:break-word;white-space:pre-wrap'
    : 'background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:10px 10px 10px 4px;padding:10px 12px;font-size:13px;color:#d4d4d8;max-width:92%;line-height:1.55;word-break:break-word;white-space:pre-wrap';
  d.textContent=text;
  m.appendChild(d);
  m.scrollTop=m.scrollHeight;
  return d;
}

function pageContext() {
  return `You are a concise assistant on: "${document.title}" (${location.href}). Page: ${document.body.innerText.slice(0,2200)}`;
}

async function sendMsg(text, mode=sidebarMode){
  if(!text?.trim()) return;
  addMsg(text,'user');
  const t=addMsg(mode === 'control' ? 'Planning actions...' : 'Thinking...','assistant');
  if (mode === 'control') return sendControlMsg(text, t);
  const res = await runtimeMsg({type:'AI_CALL',provider:sidebarProvider || undefined,system:pageContext(),user:text,maxTokens:1000});
  if(t) t.textContent=res?.text||res?.error||'Error.';
}

function isVisible(el) {
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom >= 0 && r.top <= innerHeight;
}

function elementLabel(el) {
  return (el.innerText || el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || el.placeholder || el.value || el.href || '').trim().replace(/\s+/g, ' ').slice(0, 180);
}

function pageSnapshot() {
  const controls = Array.from(document.querySelectorAll('a[href],button,input,textarea,select,[role="button"],[contenteditable="true"]'))
    .filter(isVisible)
    .slice(0, 80)
    .map((el, id) => {
      el.dataset.cwAiId = String(id);
      return {
        id,
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute('type') || el.getAttribute('role') || '',
        text: elementLabel(el),
        href: el.href || '',
        placeholder: el.placeholder || '',
        value: el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? String(el.value || '').slice(0, 80) : ''
      };
    });
  return {
    title: document.title,
    url: location.href,
    selectedText: String(getSelection?.() || '').slice(0, 1000),
    visibleText: document.body.innerText.slice(0, 3000),
    controls
  };
}

function aiElement(id) {
  return document.querySelector(`[data-cw-ai-id="${Number(id)}"]`);
}

function shouldConfirmClick(el) {
  const text = elementLabel(el).toLowerCase();
  return /\b(delete|remove|checkout|purchase|buy|pay|sign out|logout|unsubscribe|disable|transfer)\b/.test(text);
}

async function runAction(action) {
  if (action.type === 'wait') {
    await new Promise(r => setTimeout(r, action.ms));
    return 'wait';
  }
  if (action.type === 'scroll') {
    scrollBy({ top: action.amount, behavior: 'smooth' });
    return `scroll ${action.amount}`;
  }
  if (action.type === 'navigate') {
    location.href = action.url;
    return `navigate ${action.url}`;
  }
  if (action.type === 'open' || action.type === 'search') {
    const res = await runtimeMsg({ type:'AI_WEB_ACTION', action });
    return res?.ok ? action.type : (res?.error || `${action.type} failed`);
  }
  const el = aiElement(action.targetId);
  if (!el) return `target ${action.targetId} not found`;
  if (action.type === 'click') {
    if (shouldConfirmClick(el) && !confirm(`Allow AI to click "${elementLabel(el)}"?`)) return 'click cancelled';
    el.click();
    return `clicked ${elementLabel(el) || action.targetId}`;
  }
  if (action.type === 'fill') {
    if ('value' in el) el.value = action.value;
    else el.textContent = action.value;
    el.dispatchEvent(new Event('input', { bubbles:true }));
    el.dispatchEvent(new Event('change', { bubbles:true }));
    return `filled ${elementLabel(el) || action.targetId}`;
  }
  if (action.type === 'select' && el.tagName === 'SELECT') {
    const option = Array.from(el.options).find(o => o.value === action.value || o.textContent.trim().toLowerCase() === action.value.toLowerCase());
    if (option) el.value = option.value;
    el.dispatchEvent(new Event('change', { bubbles:true }));
    return `selected ${action.value}`;
  }
  return `${action.type} skipped`;
}

async function executeActions(actions) {
  const results = [];
  for (const action of actions || []) results.push(await runAction(action));
  return results;
}

async function sendControlMsg(text, bubble){
  const res = await runtimeMsg({ type:'AI_WEB_CONTROL', provider:sidebarProvider || undefined, command:text, snapshot:pageSnapshot() });
  if (!res?.ok) { if (bubble) bubble.textContent = res?.error || 'Control failed.'; return; }
  if (bubble) bubble.textContent = res.reply || 'Ready.';
  if (Array.isArray(res.actions) && res.actions.length) {
    const results = await executeActions(res.actions);
    addMsg(`Executed ${results.length} action(s):\n${results.join('\n')}`,'assistant');
  }
}

function showOverlay(rewritten){
  document.getElementById('cw_overlay')?.remove();
  const el=document.createElement('div');
  el.id='cw_overlay';
  el.style.cssText='position:fixed;bottom:20px;left:50%;transform:translateX(-50%);width:460px;background:#18171c;border:1px solid rgba(124,58,237,.4);border-radius:14px;padding:18px;z-index:2147483646;box-shadow:0 20px 60px rgba(0,0,0,.5);font-family:system-ui';
  const lbl=document.createElement('div');
  lbl.style.cssText='font-size:10px;color:#52525b;text-transform:uppercase;letter-spacing:.1em;margin-bottom:8px';
  lbl.textContent='Rewritten by AI';
  const txt=document.createElement('p');
  txt.style.cssText='font-size:14px;color:#e5e1e7;line-height:1.6;margin:0 0 14px';
  txt.textContent=rewritten;
  const row=document.createElement('div');
  row.style.cssText='display:flex;gap:8px';
  const cp=document.createElement('button');
  cp.textContent='Copy';
  cp.style.cssText='background:linear-gradient(135deg,#7c3aed,#4f46e5);border:none;border-radius:8px;padding:7px 16px;color:white;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit';
  cp.addEventListener('click',()=>{ navigator.clipboard.writeText(rewritten); cp.textContent='Copied!'; });
  const dm=document.createElement('button');
  dm.textContent='Dismiss';
  dm.style.cssText='background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:7px 14px;color:#71717a;font-size:12px;cursor:pointer;font-family:inherit';
  dm.addEventListener('click',()=>el.remove());
  row.appendChild(cp);
  row.appendChild(dm);
  el.appendChild(lbl);
  el.appendChild(txt);
  el.appendChild(row);
  document.body.appendChild(el);
  setTimeout(()=>el.remove(),25000);
}

chrome.runtime.onMessage.addListener(msg=>{
  if(msg.provider) sidebarProvider = msg.provider;
  if(msg.type==='CW_SUMMARIZE'){ toggleSidebar(true); setSidebarMode('ask'); setTimeout(()=>sendMsg('Summarize this page.'),300); }
  if(msg.type==='CW_EXPLAIN')  { toggleSidebar(true); setSidebarMode('ask'); setTimeout(()=>sendMsg(`Explain this code:\n${msg.text}`),300); }
  if(msg.type==='CW_REWRITE'){
    const tones={formal:'professional and formal',casual:'conversational and casual',punchy:'short, punchy, impactful'};
    runtimeMsg({type:'AI_CALL',provider:sidebarProvider || undefined,system:`Rewrite to be ${tones[msg.tone]||'clear'}. Return ONLY rewritten text.`,user:msg.text,maxTokens:700})
      .then(res=>showOverlay(res?.text||res?.error||'Error.'));
  }
  if(msg.type==='CW_TOGGLE_SIDEBAR') toggleSidebar();
  if(msg.type==='CW_CONTROL_COMMAND'){
    toggleSidebar(true);
    setSidebarMode('control');
    const input = document.getElementById('cw_ai_input');
    if (input) input.value = msg.command || '';
    if (msg.command) setTimeout(()=>sendMsg(msg.command, 'control'), 250);
  }
});

document.addEventListener('keydown', e => {
  if (e.altKey && e.key.toLowerCase() === 'c') {
    const tag = e.target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
    e.preventDefault();
    toggleSidebar();
  }
});

if(document.readyState==='complete'){ addReadingTime(); applyCSS(); setTimeout(injectTLDR,2000); }
else window.addEventListener('load',()=>{ addReadingTime(); applyCSS(); setTimeout(injectTLDR,2000); });
