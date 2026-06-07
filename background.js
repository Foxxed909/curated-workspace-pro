'use strict';
// ── Curated Workspace Background v6 ──────────────────

const AVG_AD_BYTES = 51200;
let blockedCount = 0, bandwidthSaved = 0;
let tabRequests = {}; // Network request tracking

chrome.storage.local.get(['blockedTotal','bandwidthSaved'], d => {
  blockedCount = d.blockedTotal || 0;
  bandwidthSaved = d.bandwidthSaved || 0;
  updateBadge();
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(info => {
    if (info.rule.rulesetId !== 'ads') return;
    
    // Count blocked ads and bandwidth
    blockedCount++;
    bandwidthSaved += AVG_AD_BYTES;
    chrome.storage.local.set({ blockedTotal: blockedCount, bandwidthSaved });
    updateBadge();
    
    // Track per-domain stats
    try {
      const domain = new URL(info.request.url).hostname.replace(/^www\./, '');
      chrome.storage.local.get('blockedByDomain', d => {
        const bbd = d.blockedByDomain || {};
        bbd[domain] = (bbd[domain] || 0) + 1;
        chrome.storage.local.set({ blockedByDomain: bbd });
      });
    } catch {}
  });
}

function updateBadge() {
  const t = blockedCount >= 1000 ? `${(blockedCount/1000).toFixed(1)}k` : String(blockedCount||'');
  chrome.action?.setBadgeText?.({ text: t });
  chrome.action?.setBadgeBackgroundColor?.({ color: '#7c3aed' });
}

// ── Screen Time ───────────────────────────────────────
let activeTabId=null, activeTabDomain=null, sessionStart=null;
function getDomain(url){ try{ return new URL(url).hostname.replace(/^www\./,''); }catch{ return null; } }
function flushTime(){
  if(!activeTabDomain||!sessionStart) return;
  const elapsed=Date.now()-sessionStart;
  if(elapsed<1000){ sessionStart=null; return; }
  chrome.storage.local.get('screenTime', d=>{
    const st=d.screenTime||{}, today=new Date().toDateString();
    if(!st[today]) st[today]={};
    st[today][activeTabDomain]=(st[today][activeTabDomain]||0)+elapsed;
    chrome.storage.local.set({screenTime:st});
  });
  sessionStart=null;
}
function startTime(domain){ if(!domain||domain==='newtab') return; activeTabDomain=domain; sessionStart=Date.now(); }
chrome.tabs.onActivated.addListener(({tabId})=>{ flushTime(); activeTabId=tabId; chrome.tabs.get(tabId,tab=>{ if(!chrome.runtime.lastError) startTime(getDomain(tab?.url)); }); });
chrome.tabs.onUpdated.addListener((tabId,change)=>{ if(tabId===activeTabId&&change.url){ flushTime(); startTime(getDomain(change.url)); } });
chrome.windows.onFocusChanged.addListener(async wid => {
  if (wid === chrome.windows.WINDOW_ID_NONE) {
    // Lost focus - flush current session
    flushTime();
  } else {
    // Gained focus - get active tab from new window
    flushTime();
    try {
      const [tab] = await chrome.tabs.query({ active: true, windowId: wid });
      if (tab) startTime(getDomain(tab.url));
    } catch {}
  }
});

// Alarms
function nextMidnight(){ const d=new Date(); d.setHours(24,0,0,0); return d.getTime(); }
chrome.alarms.create('midnight',{when:nextMidnight(),periodInMinutes:1440});
chrome.alarms.onAlarm.addListener(alarm=>{
  if(alarm.name==='pomodoro_done'){
    chrome.notifications.create({type:'basic',iconUrl:'icon48.png',title:'✅ Pomodoro complete!',message:'Time for a break!'});
    chrome.storage.local.set({pomodoroRunning:false,pomodoroEnd:0});
  }
  if(alarm.name==='focus_end'){ removeFocusRules(); chrome.storage.local.set({focusActive:false}); chrome.notifications.create({type:'basic',iconUrl:'icon48.png',title:'🎯 Focus ended',message:'Distracting sites unblocked.'}); }
  if(alarm.name==='midnight'){ chrome.storage.local.get('screenTime',d=>{ chrome.storage.local.set({screenTimePrev:d.screenTime||{}}); }); }
});

// Tab limit
chrome.tabs.onCreated.addListener(async()=>{
  const d=await chrome.storage.local.get('tabLimit');
  if(!d.tabLimit) return;
  const all=await chrome.tabs.query({});
  if(all.length>d.tabLimit) chrome.notifications.create({type:'basic',iconUrl:'icon48.png',title:`Tab limit (${d.tabLimit}) reached`,message:'Consider closing some tabs.'});
});

// Auto group
let groupDebounce=null, lastGroupState={};
chrome.tabs.onUpdated.addListener((_,change)=>{ if(!change.url) return; clearTimeout(groupDebounce); groupDebounce=setTimeout(autoGroup,2000); });
chrome.tabs.onRemoved.addListener(async(_,removeInfo)=>{ if(!removeInfo.isWindowClosing){ clearTimeout(groupDebounce); groupDebounce=setTimeout(autoGroup,1000); } });
async function getColorForDomain(dom){
  const COLORS=['blue','cyan','green','yellow','orange','red','pink','purple','grey'];
  const d=await chrome.storage.local.get('domainColors');
  const colorMap=d.domainColors||{};
  if(!colorMap[dom]){ colorMap[dom]=COLORS[Object.keys(colorMap).length%COLORS.length]; await chrome.storage.local.set({domainColors:colorMap}); }
  return colorMap[dom];
}
async function autoGroupWindow(windowId){
  const d=await chrome.storage.local.get(['autogroupMinTabs','autogroupWhitelist']);
  const minTabs=d.autogroupMinTabs||2;
  const whitelist=(d.autogroupWhitelist||'').trim().split('\n').filter(Boolean).map(s=>s.toLowerCase().trim());
  const tabs=await chrome.tabs.query({windowId});
  const groups=await chrome.tabGroups.query({windowId});
  const byDomain={};
  tabs.forEach(t=>{
    // Skip special tabs that can't be grouped
    if(!t.url || t.url.startsWith('chrome://') || t.url.startsWith('chrome-extension://') || t.url.startsWith('edge://')) return;
    const dom=getDomain(t.url);
    if(!dom||dom==='newtab') return;
    if(whitelist.length>0&&!whitelist.includes(dom.toLowerCase())) return;
    (byDomain[dom]=byDomain[dom]||[]).push(t.id);
  });
  for(const [dom,ids] of Object.entries(byDomain)){
    if(ids.length<minTabs) continue;
    try{
      const existingGroup=groups.find(g => g.title && g.title.toLowerCase()===dom.split('.')[0].toLowerCase());
      const gid=existingGroup?existingGroup.id:await chrome.tabs.group({tabIds:ids});
      const color=await getColorForDomain(dom);
      await chrome.tabGroups.update(gid,{title:dom.split('.')[0],color});
    }catch(e){
      // Silently skip tabs that can't be grouped (e.g., already in different window)
      if(!e.message?.includes('Cannot group')) console.warn(`[CW] Auto-group failed for ${dom}:`, e.message);
    }
  }
  const groupsToBreak=[];
  for(const group of groups){
    const tabsInGroup=tabs.filter(t=>t.groupId===group.id);
    if(tabsInGroup.length<minTabs) groupsToBreak.push(group.id);
  }
  for(const gid of groupsToBreak){ try{ await chrome.tabs.ungroup(gid); }catch{} }
}
async function autoGroup(){
  const d=await chrome.storage.local.get('autoGroup'); if(!d.autoGroup) return;
  const windows=await chrome.windows.getAll();
  const currentState={};
  const allTabs=await chrome.tabs.query({});
  allTabs.forEach(t=>{ const dom=getDomain(t.url); if(dom&&dom!=='newtab') currentState[dom]=true; });

  // Reset lastGroupState if it's been more than 60 seconds since last check (prevents stale state)
  if (autoGroup._lastCheck && Date.now() - autoGroup._lastCheck > 60000) {
    lastGroupState = {};
  }
  autoGroup._lastCheck = Date.now();

  if(JSON.stringify(currentState)===JSON.stringify(lastGroupState)) return;
  lastGroupState=currentState;
  await Promise.all(windows.map(w=>autoGroupWindow(w.id)));
}

// Focus rules
const FOCUS_BASE=9000;
const FOCUS_MAX=9999; // Max rules before overlapping with CUSTOM_RULE_BASE (10000)
async function applyFocusRules(sites){
  await removeFocusRules();
  const rules=sites.filter(Boolean).map((s,i)=>({id:FOCUS_BASE+i,priority:5,action:{type:'block'},condition:{urlFilter:`||${s.trim()}^`,resourceTypes:['main_frame']}}));
  if(rules.length) await chrome.declarativeNetRequest.updateDynamicRules({addRules:rules});
}
async function removeFocusRules(){
  const ex=await chrome.declarativeNetRequest.getDynamicRules();
  const ids=ex.filter(r=>r.id>=FOCUS_BASE&&r.id<FOCUS_MAX).map(r=>r.id);
  if(ids.length) await chrome.declarativeNetRequest.updateDynamicRules({removeRuleIds:ids});
}

// Context menus
chrome.runtime.onInstalled.addListener(()=>{
  chrome.contextMenus.removeAll(()=>{
    chrome.contextMenus.create({id:'cw_summarize',title:'✨ Summarize with AI',contexts:['page','selection']});
    chrome.contextMenus.create({id:'cw_explain',title:'🔍 Explain this code',contexts:['selection']});
    chrome.contextMenus.create({id:'cw_formal',title:'📝 Rewrite: Formal',contexts:['selection']});
    chrome.contextMenus.create({id:'cw_casual',title:'😎 Rewrite: Casual',contexts:['selection']});
    chrome.contextMenus.create({id:'cw_punchy',title:'⚡ Rewrite: Punchy',contexts:['selection']});
    chrome.contextMenus.create({id:'cw_bookmark',title:'🔖 Smart Bookmark',contexts:['page']});
  });
});
chrome.contextMenus.onClicked.addListener((info,tab)=>{
  if(!tab?.id) return;
  if(info.menuItemId==='cw_summarize') chrome.tabs.sendMessage(tab.id,{type:'CW_SUMMARIZE',text:info.selectionText||''});
  if(info.menuItemId==='cw_explain')   chrome.tabs.sendMessage(tab.id,{type:'CW_EXPLAIN',text:info.selectionText});
  if(['cw_formal','cw_casual','cw_punchy'].includes(info.menuItemId)) chrome.tabs.sendMessage(tab.id,{type:'CW_REWRITE',tone:info.menuItemId.replace('cw_',''),text:info.selectionText});
  if(info.menuItemId==='cw_bookmark')  smartBookmark(tab);
});

// AI provider gateway. All extension AI features go through the service worker so
// credentials stay in chrome.storage.local and content scripts do not call APIs.
const AI_PROVIDER_CONFIG = Object.freeze({
  claude: {
    label: 'Claude',
    defaultModel: 'claude-sonnet-4-20250514',
    endpoint: 'https://api.anthropic.com/v1/messages',
    keyPlaceholder: 'sk-ant-...'
  },
  codex: {
    label: 'Codex',
    defaultModel: 'gpt-5.2',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    keyPlaceholder: 'sk-...'
  },
  openrouter: {
    label: 'OpenRouter',
    defaultModel: 'openrouter/auto',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    keyPlaceholder: 'sk-or-v1-...'
  }
});
const AI_MAX_TOKENS = 1024;

function normalizeAIProvider(provider) {
  return AI_PROVIDER_CONFIG[provider] ? provider : 'claude';
}

function publicAIProviderOptions() {
  return Object.fromEntries(Object.entries(AI_PROVIDER_CONFIG).map(([id, cfg]) => [id, {
    label: cfg.label,
    defaultModel: cfg.defaultModel,
    keyPlaceholder: cfg.keyPlaceholder
  }]));
}

async function readAISettings(requestedProvider) {
  const d = await chrome.storage.local.get(['aiProvider', 'aiKeys', 'aiModels', 'apiKey', 'claudeModel']);
  const provider = normalizeAIProvider(requestedProvider || d.aiProvider);
  const aiKeys = { ...(d.aiKeys || {}) };
  const storedModels = d.aiModels || {};
  const aiModels = {
    claude: storedModels.claude || d.claudeModel || AI_PROVIDER_CONFIG.claude.defaultModel,
    codex: storedModels.codex || AI_PROVIDER_CONFIG.codex.defaultModel,
    openrouter: storedModels.openrouter || AI_PROVIDER_CONFIG.openrouter.defaultModel
  };

  if (d.apiKey && !aiKeys.claude) {
    aiKeys.claude = d.apiKey;
    chrome.storage.local.set({ aiKeys });
  }

  const cfg = AI_PROVIDER_CONFIG[provider];
  return {
    provider,
    providerLabel: cfg.label,
    model: aiModels[provider] || cfg.defaultModel,
    key: aiKeys[provider] || '',
    keys: aiKeys,
    models: aiModels,
    configured: !!aiKeys[provider]
  };
}

function publicAISettings(settings) {
  return {
    provider: settings.provider,
    providerLabel: settings.providerLabel,
    model: settings.model,
    configured: settings.configured,
    providers: publicAIProviderOptions()
  };
}

function normalizeAIMessages({ system = '', user = '', messages = [] } = {}) {
  let out = Array.isArray(messages) ? messages : [];
  out = out
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: m.content.slice(0, 12000) }))
    .slice(-20);
  if (!out.length && user) out.push({ role: 'user', content: String(user).slice(0, 12000) });
  return { system: String(system || '').slice(0, 4000), messages: out };
}

async function readAIJsonResponse(res, label) {
  const raw = await res.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
  const err = data.error?.message || data.error?.error || data.message;
  if (!res.ok || data.error) throw new Error(err || `${label} request failed (${res.status})`);
  return data;
}

function extractOpenAIText(data) {
  const content = data.choices?.[0]?.message?.content;
  if (Array.isArray(content)) return content.map(p => p.text || '').join('').trim();
  if (typeof content === 'string') return content.trim();
  if (typeof data.output_text === 'string') return data.output_text.trim();
  return '';
}

function extractAnthropicText(data) {
  if (!Array.isArray(data.content)) return '';
  return data.content.map(p => p?.type === 'text' ? p.text : '').join('').trim();
}

async function callAI(opts = {}) {
  const settings = await readAISettings(opts.provider);
  const cfg = AI_PROVIDER_CONFIG[settings.provider];
  const apiKey = opts.apiKeyOverride || settings.key;
  if (!apiKey) throw new Error(`No ${cfg.label} API key saved. Add it in Settings.`);

  const model = String(opts.model || settings.model || cfg.defaultModel);
  const maxTokens = Math.max(1, Math.min(parseInt(opts.maxTokens || AI_MAX_TOKENS, 10) || AI_MAX_TOKENS, 4096));
  const { system, messages } = normalizeAIMessages(opts);

  if (settings.provider === 'claude') {
    const body = { model, max_tokens: maxTokens, messages };
    if (system) body.system = system;
    const data = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body)
    }).then(res => readAIJsonResponse(res, cfg.label));
    return { text: extractAnthropicText(data), provider: settings.provider, providerLabel: cfg.label, model };
  }

  const chatMessages = [];
  if (system) chatMessages.push({ role: settings.provider === 'codex' ? 'developer' : 'system', content: system });
  chatMessages.push(...messages);

  const body = { model, messages: chatMessages };
  if (settings.provider === 'codex') body.max_completion_tokens = maxTokens;
  else body.max_tokens = maxTokens;
  if (opts.responseFormat === 'json') body.response_format = { type: 'json_object' };

  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` };
  if (settings.provider === 'openrouter') headers['X-Title'] = 'Curated Workspace Pro';

  const data = await fetch(cfg.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  }).then(res => readAIJsonResponse(res, cfg.label));
  return { text: extractOpenAIText(data), provider: settings.provider, providerLabel: cfg.label, model };
}

function parseAIJson(text) {
  const raw = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try { return JSON.parse(raw); } catch {}
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch {}
  }
  return { reply: raw || 'No response.', actions: [] };
}

function safeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {}
  return '';
}

function normalizeWebAction(action) {
  if (!action || typeof action !== 'object') return null;
  const type = String(action.type || '').toLowerCase();
  if (type === 'click') {
    const targetId = Number(action.targetId);
    return Number.isInteger(targetId) ? { type, targetId } : null;
  }
  if (type === 'fill' || type === 'select') {
    const targetId = Number(action.targetId);
    if (!Number.isInteger(targetId)) return null;
    return { type, targetId, value: String(action.value || '').slice(0, 2000) };
  }
  if (type === 'scroll') {
    const amount = Math.max(-3000, Math.min(3000, Number(action.amount) || 650));
    return { type, amount };
  }
  if (type === 'navigate' || type === 'open') {
    const url = safeHttpUrl(action.url);
    return url ? { type, url } : null;
  }
  if (type === 'search') {
    const query = String(action.query || '').trim().slice(0, 500);
    return query ? { type, query } : null;
  }
  if (type === 'wait') {
    return { type, ms: Math.max(250, Math.min(5000, Number(action.ms) || 1000)) };
  }
  return null;
}

function normalizeWebPlan(plan) {
  const actions = Array.isArray(plan.actions) ? plan.actions : [];
  return {
    reply: String(plan.reply || plan.message || 'Ready.').slice(0, 1500),
    actions: actions.map(normalizeWebAction).filter(Boolean).slice(0, 6)
  };
}

async function buildAIWebControlPlan(msg) {
  const command = String(msg.command || '').trim();
  if (!command) throw new Error('No web control command provided.');
  const page = msg.snapshot || {};
  const system = [
    'You are a browser control planner for a Chrome extension.',
    'Return only JSON: {"reply":"short user-facing summary","actions":[...]}',
    'Allowed action shapes:',
    '{"type":"click","targetId":number}',
    '{"type":"fill","targetId":number,"value":"text"}',
    '{"type":"select","targetId":number,"value":"text"}',
    '{"type":"scroll","amount":number}',
    '{"type":"navigate","url":"https://..."}',
    '{"type":"open","url":"https://..."}',
    '{"type":"search","query":"text"}',
    '{"type":"wait","ms":number}',
    'Only use targetId values from the page snapshot.',
    'Do not click destructive, purchase, payment, account deletion, or sign-out controls unless the user explicitly asks for that exact action.',
    'If the task is ambiguous, return no actions and ask a concise clarification in reply.'
  ].join('\n');
  const user = JSON.stringify({ task: command, page }, null, 2).slice(0, 14000);
  const result = await callAI({ provider: msg.provider, system, user, maxTokens: 700, responseFormat: 'json' });
  return { ...normalizeWebPlan(parseAIJson(result.text)), provider: result.provider, providerLabel: result.providerLabel, model: result.model };
}

async function smartBookmark(tab){
  const ai = await readAISettings();
  if(!ai.configured){
    chrome.notifications.create({
      type:'basic', iconUrl:'icon48.png', title:'🔖 Smart Bookmark Failed',
      message:`Add your ${ai.providerLabel} API key in Settings first.`
    });
    return;
  }
  try{
    const result=await callAI({ system:'Generate 3-5 short topic tags. Return ONLY comma-separated lowercase tags.', user:`Title: ${tab.title}\nURL: ${tab.url}`, maxTokens:120 });
    const tags=result.text;
    await chrome.bookmarks.create({title:`${tab.title} [${tags.trim()}]`,url:tab.url});
    chrome.notifications.create({type:'basic',iconUrl:'icon48.png',title:'🔖 Smart Bookmarked',message:tags.trim()});
  }catch(e){
    console.error(e);
    chrome.notifications.create({
      type:'basic', iconUrl:'icon48.png', title:'🔖 Smart Bookmark Failed',
      message:`Error: ${e.message}`
    });
  }
}

// Message router
chrome.runtime.onMessage.addListener((msg,_sender,respond)=>{
  (async()=>{
    try{
      switch(msg.type){
        case 'GET_STATUS':{
          const ids=await chrome.declarativeNetRequest.getEnabledRulesets();
          const d=await chrome.storage.local.get(['blockedTotal','bandwidthSaved','focusActive','autoGroup','tabLimit','whitelist']);
          const wl=d.whitelist||[];
          respond({ok:true,adsEnabled:ids.includes('ads'),httpsEnabled:ids.includes('https'),cookiesEnabled:ids.includes('cookies'),blocked:d.blockedTotal||0,bandwidth:d.bandwidthSaved||0,focusActive:!!d.focusActive,autoGroup:!!d.autoGroup,tabLimit:d.tabLimit||0,whitelistCount:wl.length});
          break;
        }
        case 'OPEN_ADBLOCKER':{
          chrome.tabs.create({ url: 'adblocker.html' });
          respond({ok:true});
          break;
        }
        case 'TOGGLE_ADS':{
          // Quick toggle from keyboard shortcut
          const ids=await chrome.declarativeNetRequest.getEnabledRulesets();
          const on=ids.includes('ads');
          if(on) await chrome.declarativeNetRequest.updateEnabledRulesets({disableRulesetIds:['ads']});
          else   await chrome.declarativeNetRequest.updateEnabledRulesets({enableRulesetIds:['ads']});
          const newState = !on;
          chrome.notifications.create({
            type:'basic', iconUrl:'icon48.png',
            title: newState ? '🛡 Ad Blocker Enabled' : '⏸ Ad Blocker Paused',
            message: newState ? 'Ads and trackers are now blocked.' : 'Ads will show on all sites.'
          });
          respond({ok:true,enabled:newState});
          break;
        }
        case 'TOGGLE_RULESET':{
          const ids=await chrome.declarativeNetRequest.getEnabledRulesets();
          const on=ids.includes(msg.id);
          if(on) await chrome.declarativeNetRequest.updateEnabledRulesets({disableRulesetIds:[msg.id]});
          else   await chrome.declarativeNetRequest.updateEnabledRulesets({enableRulesetIds:[msg.id]});
          respond({ok:true,enabled:!on}); break;
        }
        case 'RESET_STATS':{ blockedCount=0; bandwidthSaved=0; await chrome.storage.local.set({blockedTotal:0,bandwidthSaved:0,screenTime:{}}); chrome.action?.setBadgeText?.({text:''}); respond({ok:true}); break; }
        case 'START_FOCUS':{ await applyFocusRules(msg.sites); await chrome.storage.local.set({focusActive:true,focusSites:msg.sites}); if(msg.minutes>0) chrome.alarms.create('focus_end',{delayInMinutes:msg.minutes}); else chrome.alarms.clear('focus_end'); respond({ok:true}); break; }
        case 'END_FOCUS':{ await removeFocusRules(); await chrome.storage.local.set({focusActive:false}); chrome.alarms.clear('focus_end'); respond({ok:true}); break; }
        case 'START_POMODORO':{
          // Clear any existing pomodoro alarm first to prevent race conditions
          chrome.alarms.clear('pomodoro_done');
          const end = Date.now() + msg.minutes * 60000;
          await chrome.storage.local.set({
            pomodoroRunning: true,
            pomodoroEnd: end,
            pomodoroTotal: msg.minutes * 60000 // Store total duration for restore
          });
          chrome.alarms.create('pomodoro_done', { delayInMinutes: msg.minutes });
          respond({ ok: true, end });
          break;
        }
        case 'STOP_POMODORO':{
          chrome.alarms.clear('pomodoro_done');
          await chrome.storage.local.set({ pomodoroRunning: false, pomodoroEnd: 0, pomodoroTotal: 0 });
          respond({ ok: true });
          break;
        }
        case 'SET_PREF':{ await chrome.storage.local.set({[msg.key]:msg.value}); respond({ok:true}); break; }
        case 'GET_AI_STATUS':{
          const settings=await readAISettings(msg.provider);
          respond({ok:true,...publicAISettings(settings)}); break;
        }
        case 'AI_CALL':
        case 'CLAUDE':{
          const result=await callAI(msg);
          respond({ok:true,text:result.text,provider:result.provider,providerLabel:result.providerLabel,model:result.model}); break;
        }
        case 'AI_WEB_CONTROL':{
          const plan=await buildAIWebControlPlan(msg);
          respond({ok:true,...plan}); break;
        }
        case 'AI_WEB_ACTION':{
          const action=normalizeWebAction(msg.action || msg);
          if(!action){ respond({ok:false,error:'Unsupported web action.'}); break; }
          if(action.type==='open'){
            await chrome.tabs.create({url:action.url,active:true});
            respond({ok:true}); break;
          }
          if(action.type==='search'){
            await chrome.tabs.create({url:`https://www.google.com/search?q=${encodeURIComponent(action.query)}`,active:true});
            respond({ok:true}); break;
          }
          if(action.type==='navigate'){
            const tabId=_sender?.tab?.id || msg.tabId;
            if(tabId) await chrome.tabs.update(tabId,{url:action.url});
            else await chrome.tabs.create({url:action.url,active:true});
            respond({ok:true}); break;
          }
          respond({ok:false,error:'This action must run inside the page.'}); break;
        }
        case 'AUTO_GROUP':{ await autoGroup(); respond({ok:true}); break; }
        case 'GET_TAB_REQUESTS':{
          const tabId = msg.tabId;
          const all = tabId ? (tabRequests[tabId] || []) : Object.values(tabRequests).flat();
          respond({ok:true, requests: all.slice(-200)}); break;
        }
        case 'CLEAR_TAB_REQUESTS':{
          if(msg.tabId) delete tabRequests[msg.tabId]; else tabRequests = {};
          respond({ok:true}); break;
        }
        // Whitelist messages (merged from second listener)
        case 'GET_WHITELIST':{
          chrome.storage.local.get('whitelist', d => respond({ ok: true, list: d.whitelist || [] }));
          break;
        }
        case 'SET_WHITELIST':{
          chrome.storage.local.set({ whitelist: msg.list }, async () => {
            await rebuildWhitelistRules();
            respond({ ok: true });
          });
          break;
        }
        case 'WHITELIST_CURRENT':{
          chrome.storage.local.get('whitelist', async d => {
            const list = d.whitelist || [];
            if (!list.includes(msg.domain)) {
              list.push(msg.domain);
              await chrome.storage.local.set({ whitelist: list });
              await rebuildWhitelistRules();
            }
            respond({ ok: true, list });
          });
          break;
        }
        case 'GET_BLOCKED_BY_DOMAIN':{
          chrome.storage.local.get('blockedByDomain', d => respond({ ok: true, data: d.blockedByDomain || {} }));
          break;
        }
        case 'TOGGLE_COSMETIC':{
          chrome.storage.local.set({ cosmeticEnabled: msg.enabled }, () => respond({ ok: true }));
          break;
        }
        case 'APPLY_CUSTOM_RULES':{
          const CUSTOM_RULE_BASE = 10000;
          const domains = msg.domains || [];
          const existing = await chrome.declarativeNetRequest.getDynamicRules();
          const oldIds = existing.filter(r => r.id >= CUSTOM_RULE_BASE).map(r => r.id);
          if (oldIds.length) await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: oldIds });
          if (domains.length) {
            const rules = domains.map((d, i) => ({
              id: CUSTOM_RULE_BASE + i,
              priority: 2,
              action: { type: 'block' },
              condition: {
                urlFilter: `||${d}^`,
                resourceTypes: ['main_frame','sub_frame','script','image','xmlhttprequest','media','stylesheet','font','object','other']
              }
            }));
            await chrome.declarativeNetRequest.updateDynamicRules({ addRules: rules });
          }
          respond({ ok: true });
          break;
        }
        case 'RESET_ALL':{
          const existing = await chrome.declarativeNetRequest.getDynamicRules();
          if (existing.length) await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: existing.map(r => r.id) });
          blockedCount = 0; bandwidthSaved = 0;
          await chrome.storage.local.set({ blockedTotal:0, bandwidthSaved:0, screenTime:{}, whitelist:[], customRules:[], blockedByDomain:{} });
          chrome.action?.setBadgeText?.({ text: '' });
          respond({ ok: true });
          break;
        }
        default: respond({ok:false,error:'Unknown type'});
      }
    }catch(e){ console.error('BG:',e); respond({ok:false,error:e.message}); }
  })();
  return true;
});

// ── Network Request Tracking ──────────────────────────
let requestIdCounter = 0;
const pendingRequests = new Map(); // requestId -> { tabId, request, addedAt }
const MAX_PENDING_REQUESTS = 5000; // Prevent unbounded memory growth

// Periodic cleanup: remove stale pending requests older than 30 seconds
// Also enforces hard cap to prevent memory issues during heavy browsing
setInterval(() => {
  const now = Date.now();
  // Remove stale entries first
  for (const [reqId, pending] of pendingRequests.entries()) {
    if (now - pending.addedAt > 30000) {
      pendingRequests.delete(reqId);
    }
  }
  // If still over cap, remove oldest entries
  if (pendingRequests.size > MAX_PENDING_REQUESTS) {
    const entries = Array.from(pendingRequests.entries()).sort((a, b) => a[1].addedAt - b[1].addedAt);
    const toRemove = entries.slice(0, entries.length - MAX_PENDING_REQUESTS);
    toRemove.forEach(([reqId]) => pendingRequests.delete(reqId));
  }
}, 5000); // Clean every 5 seconds for tighter control

chrome.webRequest.onBeforeRequest.addListener(
  ({ requestId, tabId, url, type, method }) => {
    if (!tabId || tabId < 0) return;
    if (!tabRequests[tabId]) tabRequests[tabId] = [];
    const reqId = ++requestIdCounter;
    const request = { id: reqId, url, type, method: method || 'GET', status: 0, timestamp: Date.now() };
    tabRequests[tabId].push(request);
    pendingRequests.set(requestId, { tabId, request, addedAt: Date.now() });
    // Keep last 200 per tab
    if (tabRequests[tabId].length > 200) tabRequests[tabId] = tabRequests[tabId].slice(-200);
  },
  { urls: ['<all_urls>'] },
  ['extraHeaders']
);

chrome.webRequest.onCompleted.addListener(
  ({ requestId, tabId, url, statusCode, type }) => {
    // First try to match by requestId (most accurate)
    const pending = pendingRequests.get(requestId);
    if (pending) {
      pending.request.status = statusCode;
      pendingRequests.delete(requestId);
      return;
    }
    // Fallback: match by tabId + URL + timestamp (for edge cases)
    if (!tabId || tabId < 0 || !tabRequests[tabId]) return;
    const req = tabRequests[tabId].find(r => r.url === url && r.status === 0 && Math.abs(Date.now() - r.timestamp) < 5000);
    if (req) req.status = statusCode;
  },
  { urls: ['<all_urls>'] },
  ['extraHeaders']
);

chrome.webRequest.onErrorOccurred.addListener(
  ({ requestId, tabId }) => {
    // Clean up pending request on error
    pendingRequests.delete(requestId);
  },
  { urls: ['<all_urls>'] },
  ['extraHeaders']
);

chrome.tabs.onRemoved.addListener(tabId => {
  delete tabRequests[tabId];
  // Clean up pending requests for this tab
  for (const [reqId, pending] of pendingRequests.entries()) {
    if (pending.tabId === tabId) pendingRequests.delete(reqId);
  }
});

// ── Whitelist / Allowlist System ──────────────────────
// Uses dynamic rules with high priority (10) to allow whitelisted domains.
// Priority 10 > ads priority 1, so whitelist always wins.

const WHITELIST_BASE_ID = 8000;
const WHITELIST_MAX_SITES = 500; // Max sites to prevent ID collision with FOCUS_BASE (9000)

async function rebuildWhitelistRules() {
  const d = await chrome.storage.local.get('whitelist');
  const sites = (d.whitelist || []).slice(0, WHITELIST_MAX_SITES); // Enforce limit

  // Remove existing whitelist rules
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const oldIds = existing.filter(r => r.id >= WHITELIST_BASE_ID && r.id < FOCUS_BASE).map(r => r.id);
  if (oldIds.length) await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: oldIds });

  // Add new allow rules
  if (!sites.length) return;
  const rules = sites.map((site, i) => ({
    id: WHITELIST_BASE_ID + i,
    priority: 10, // higher than ad block rules
    action: { type: 'allow' },
    condition: {
      urlFilter: `||${site.trim()}^`,
      resourceTypes: ['main_frame','sub_frame','script','image','xmlhttprequest','media','stylesheet','font','object','ping','csp_report','other']
    }
  }));
  await chrome.declarativeNetRequest.updateDynamicRules({ addRules: rules });
}

// Rebuild whitelist on startup in case storage was updated
// Use setTimeout to ensure chrome APIs are fully initialized
setTimeout(() => {
  rebuildWhitelistRules().catch(err => {
    console.warn('[CW] Whitelist rebuild failed:', err);
  });
}, 100);
