'use strict';
// ── Curated Workspace Pro v10.0 ────────────────────
// Ultimate productivity hub: AI search, notes vault, expense tracker, meetings, themes & more

// ── Helpers ───────────────────────────────────────────
// Expose on window so features-pro.js can access them
window.$ = id => document.getElementById(id);
window.qsa = s => document.querySelectorAll(s);
window.qs = s => document.querySelector(s);
const $ = window.$, qsa = window.qsa, qs = window.qs;

function bgMsg(data, cb) {
  try {
    chrome.runtime.sendMessage(data, res => {
      if (chrome.runtime.lastError) { cb?.(null); return; }
      cb?.(res);
    });
  } catch { cb?.(null); }
}

window.store = {
  get: (k, cb)  => { try { chrome.storage.local.get(k, d => cb(d)); }  catch { cb({}); } },
  set: (d, cb)  => { try { chrome.storage.local.set(d, cb || (()=>{})); } catch {} },
  sync: {
    get: (k, cb) => { try { chrome.storage.sync.get(k, d => cb(d)); } catch { cb({}); } },
    set: (d, cb) => { try { chrome.storage.sync.set(d, cb || (()=>{})); } catch {} }
  }
};
const store = window.store;

const AI_PROVIDER_FALLBACKS = {
  claude: { label: 'Claude', defaultModel: 'claude-sonnet-4-20250514', keyPlaceholder: 'sk-ant-...' },
  codex: { label: 'Codex', defaultModel: 'gpt-5.2', keyPlaceholder: 'sk-...' },
  openrouter: { label: 'OpenRouter', defaultModel: 'openrouter/auto', keyPlaceholder: 'sk-or-v1-...' }
};

function fillAIProviderSelect(el, providers, selected) {
  if (!el) return;
  const opts = providers || AI_PROVIDER_FALLBACKS;
  el.innerHTML = Object.entries(opts).map(([id, cfg]) => `<option value="${id}">${esc(cfg.label || id)}</option>`).join('');
  el.value = opts[selected] ? selected : 'claude';
}

function loadAIProviderControls() {
  bgMsg({ type: 'GET_AI_STATUS' }, res => {
    const providers = res?.providers || AI_PROVIDER_FALLBACKS;
    const provider = res?.provider || 'claude';
    fillAIProviderSelect($('ai-provider'), providers, provider);
    fillAIProviderSelect($('aichat-provider'), providers, provider);
    const model = $('ai-model');
    if (model) model.value = res?.model || providers[provider]?.defaultModel || '';
    const key = $('api-key');
    if (key) key.placeholder = providers[provider]?.keyPlaceholder || 'API key';
    const ks = $('key-status');
    if (ks) {
      ks.textContent = res?.configured ? `Saved for ${res.providerLabel}` : `No ${providers[provider]?.label || provider} key saved`;
      ks.style.color = res?.configured ? '#86efac' : '#52525b';
    }
  });
}
window.loadAIProviderControls = loadAIProviderControls;

window.ago = function(ts) {
  if (!ts) return 'recently';
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};
const ago = window.ago;

function fmtNum(n) {
  if (n >= 1e6) return `${(n/1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n/1e3).toFixed(1)}k`;
  return String(n);
}

window.safe = function(fn, label) {
  if (typeof fn !== 'function') return;
  try { fn(); } catch(e) { console.error(`[CW] ${label}:`, e); }
};
const safe = window.safe;

// ── XSS Prevention Helpers ────────────────────────────
window.esc = function(s) {
  if (s == null) return '';
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};
const esc = window.esc;

function escLong(s) {
  if (s == null) return '';
  // esc() already converts &→&amp; <→&lt; >→&gt; via textContent/innerHTML.
  // Only handle quotes which esc() leaves unescaped.
  return esc(s)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ── localStorage Quota Management ─────────────────────
const STORAGE_QUOTA_WARNING = 4 * 1024 * 1024; // 4MB (out of ~5-10MB limit)

function checkStorageQuota() {
  try {
    let total = 0;
    for (let key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        total += localStorage[key].length + key.length;
      }
    }
    if (total > STORAGE_QUOTA_WARNING) {
      const mb = (total / 1024 / 1024).toFixed(2);
      console.warn(`[CW] localStorage usage is ${mb}MB - approaching limit. Consider clearing old data.`);
      // Show warning in settings panel if it exists
      const warningEl = $('storage-warning');
      if (warningEl) {
        warningEl.style.display = 'block';
        warningEl.innerHTML = `<p style="font-size:11px;color:#f87171">⚠️ Storage usage: ${mb}MB. Consider exporting and clearing old data.</p>`;
      }
    }
    return total;
  } catch (e) {
    console.error('[CW] Storage quota check failed:', e);
    return 0;
  }
}

// Check quota every 5 minutes
setInterval(checkStorageQuota, 5 * 60 * 1000);

// ── Offline Detection & Fallback Helper ───────────────
function isOffline() {
  return !navigator.onLine;
}

function offlineMsg(el, msg) {
  if (!el) return;
  el.innerHTML = `<div style="text-align:center;padding:16px">
    <span style="font-size:24px;display:block;margin-bottom:6px">📡</span>
    <p style="font-size:12px;color:#52525b;margin:0">${msg || 'You are offline. Some features are unavailable.'}</p>
  </div>`;
}

// Listen for online/offline events
window.addEventListener('offline', () => console.log('[CW] Offline detected'));
window.addEventListener('online', () => console.log('[CW] Back online'));

// ── Boot ─────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => document.body.classList.add('rdy'), 60);
  safe(initClock,       'clock');
  safe(initWeather,     'weather');
  safe(initSearch,      'search');
  safe(initShortcuts,   'shortcuts');
  safe(initSidebarNav,  'sidebar');
  safe(initInlineHandlerBridge, 'inlineHandlers');
  safe(initNotes,       'notes');
  safe(initRecentTabs,  'recentTabs');
  safe(initBookmarks,   'bookmarks');
  safe(initNews,        'news');
  safe(initAdBlocker,   'adBlocker');
  safe(initCommandPalette,'cmd');
  safe(loadWallpaper,   'wallpaper');
  safe(loadAccentColor, 'accent');
  safe(initClipboard,   'clipboard');
  safe(initCryptoTicker,'crypto');
  safe(initCalendar,    'calendar');
  safe(initQuickTimer,  'quickTimer');
  safe(initDailyQuote,  'dailyQuote');
  safe(initShortcutsModal, 'shortcutsModal');
  safe(initPanelToggles, 'panelToggles');
  // Pro v10.0 features
  safe(window.initNotesPro, 'notesPro');
  safe(window.initExpenses, 'expenses');
  safe(window.initMeetings, 'meetings');
  // Pro v11.0 features
  safe(window.initHabits, 'habits');
  safe(window.initSnippets, 'snippets');
  safe(window.initVault, 'vault');
  safe(window.initFocusMode, 'focusMode');
  safe(window.initPomodoroAnalytics, 'pomoAnalytics');
  safe(window.initDataExport, 'dataExport');
  safe(window.initThemeBuilder, 'themeBuilder');
  safe(window.initCommandPalettePro, 'cmdPalettePro');
  safe(window.initNotificationCenter, 'notificationCenter');
  // Pro v12.0 features
  safe(window.initAIChat, 'aichat');
  safe(window.initReadingList, 'reading');
  safe(window.initWorldClock, 'worldclock');
  safe(window.initJournal, 'journal');
  safe(window.initPassGen, 'passgen');
  safe(window.initProjects, 'projects');
});

// ── Panel switching ───────────────────────────────────
function switchPanel(name) {
  qsa('.tnav').forEach(b => b.classList.remove('active'));
  qsa('.panel').forEach(p => p.classList.remove('active'));
  const btn = qs(`.tnav[data-panel="${name}"]`);
  if (btn) {
    btn.classList.add('active');
    btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
  const panel = $(`panel-${name}`);
  if (panel) panel.classList.add('active');
  const inits = {
    stats: initStats,
    settings: initSettings,
    focus: initFocusPanel,
    dev: initDevPanel,
    github: initGitHub,
    data: initDataPanel,
    tasks: initTasks,
    workspaces: initWorkspaces,
    apitester: initAPITester,
    rss: initRSS,
    'notes-pro': window.initNotesPro,
    expenses: window.initExpenses,
    meetings: window.initMeetings,
    aichat: window.initAIChat,
    reading: window.initReadingList,
    worldclock: window.initWorldClock,
    journal: window.initJournal,
    passgen: window.initPassGen,
    projects: window.initProjects,
    history: initHistory,
    bookmarks: initBookmarks
  };
  if (inits[name]) safe(inits[name], name);
}

qsa('.tnav').forEach(btn => {
  btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
});

function setPanelEmptyState(name, visible) {
  const el = qs(`[data-empty-state="${name}"]`);
  if (el) el.style.display = visible ? '' : 'none';
}

// ── Sidebar ───────────────────────────────────────────
const sidebarEl = $('sidebar');
$('sidebar-toggle')?.addEventListener('click', () => sidebarEl?.classList.toggle('expanded'));
qsa('[data-nav]').forEach(el => {
  el.addEventListener('click', () => {
    const chromePages = {
      home: null,
      reading: 'chrome://reading-list',
      history: 'chrome://history',
      bookmarks: 'chrome://bookmarks',
      downloads: 'chrome://downloads',
      'chrome-settings': 'chrome://settings'
    };
    qsa('[data-nav]').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
    const url = chromePages[el.dataset.nav];
    if (url) {
      // Extensions can't use window.location for chrome:// URLs, use chrome.tabs API
      chrome.tabs.update({ url });
    }
  });
});

function isWebTabUrl(url) {
  return /^https?:\/\//i.test(url || '');
}

function openAISidebarOnWebTab(command = '', provider = '') {
  chrome.tabs.query({ currentWindow: true }, tabs => {
    const target = (tabs || [])
      .filter(t => isWebTabUrl(t.url))
      .sort((a, b) => Number(!!b.active) - Number(!!a.active) || (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
    if (!target) {
      switchPanel('aichat');
      alert('Open a normal http or https page first, then use the AI web sidebar.');
      return;
    }
    const payload = command
      ? { type: 'CW_CONTROL_COMMAND', command, provider }
      : { type: 'CW_TOGGLE_SIDEBAR', provider };
    chrome.tabs.update(target.id, { active: true }, () => {
      chrome.tabs.sendMessage(target.id, payload, () => {
        if (chrome.runtime.lastError) alert('Reload that page once so Curated Workspace can attach the AI sidebar.');
      });
    });
  });
}
window.openAISidebarOnWebTab = openAISidebarOnWebTab;

// MV3 blocks inline event-handler attributes. Older feature renderers still
// emit onclick/onchange snippets, so this bridge removes those attributes and
// dispatches the supported calls through real listeners.
function initInlineHandlerBridge() {
  const attrs = ['onclick','onchange','onkeydown','ondragstart','ondragover','ondrop','onmouseenter','onmouseleave','onerror'];
  const selector = attrs.map(a => `[${a}]`).join(',');
  const seen = new WeakSet();

  function firstQuotedArg(code) {
    const m = String(code).match(/['"]((?:\\.|[^'"\\])*)['"]/);
    return m ? m[1].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, '\\') : '';
  }

  function parseArgs(raw, event, el) {
    const args = [];
    const re = /'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)"|this\.value|this\.checked|event|true|false|null|-?\d+(?:\.\d+)?/g;
    let m;
    while ((m = re.exec(raw || ''))) {
      const token = m[0];
      if (m[1] != null) args.push(m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
      else if (m[2] != null) args.push(m[2].replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
      else if (token === 'this.value') args.push(el.value);
      else if (token === 'this.checked') args.push(el.checked);
      else if (token === 'event') args.push(event);
      else if (token === 'true') args.push(true);
      else if (token === 'false') args.push(false);
      else if (token === 'null') args.push(null);
      else args.push(Number(token));
    }
    return args;
  }

  function callNamedFunction(name, rawArgs, event, el) {
    const fn = window[name];
    if (typeof fn !== 'function') return false;
    fn(...parseArgs(rawArgs, event, el));
    return true;
  }

  function runInlineHandler(code, event, el) {
    if (!code) return;
    const src = String(code);
    if (src.includes('event.preventDefault()')) event.preventDefault();
    if (src.includes('event.stopPropagation()')) event.stopPropagation();
    if (event.type === 'keydown' && src.includes("event.key==='Enter'") && event.key !== 'Enter') return;

    for (const m of src.matchAll(/this\.style\.([A-Za-z][\w-]*)='([^']*)'/g)) {
      el.style[m[1]] = m[2];
    }

    if (src.includes('navigator.clipboard.writeText')) {
      navigator.clipboard.writeText(firstQuotedArg(src));
      return;
    }
    if (src.includes('window.open(')) {
      const args = parseArgs(src.slice(src.indexOf('window.open(')), event, el);
      if (args[0]) window.open(args[0], args[1] || '_blank');
      return;
    }
    const displayNone = src.match(/\$\('([^']+)'\)\.style\.display='none'/);
    if (displayNone) {
      const target = $(displayNone[1]);
      if (target) target.style.display = 'none';
      return;
    }

    const calls = [...src.matchAll(/(?:window\.)?([A-Za-z_$][\w$]*)\(([^()]*)\)/g)];
    for (const call of calls) {
      const name = call[1];
      if (name === 'preventDefault' || name === 'stopPropagation') continue;
      callNamedFunction(name, call[2], event, el);
    }
  }

  function bindElement(el) {
    if (!el || el.nodeType !== 1 || seen.has(el)) return;
    let hasInline = false;
    attrs.forEach(attr => {
      const code = el.getAttribute(attr);
      if (!code) return;
      hasInline = true;
      el.removeAttribute(attr);
      const type = attr.slice(2);
      el.addEventListener(type, event => runInlineHandler(code, event, el));
    });
    if (hasInline) seen.add(el);
  }

  function scan(root = document) {
    if (root.nodeType === 1 && root.matches?.(selector)) bindElement(root);
    root.querySelectorAll?.(selector).forEach(bindElement);
  }

  scan();
  new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => scan(node)));
  }).observe(document.body, { childList:true, subtree:true });
}
qsa('#sidebar [data-panel]').forEach(el => {
  el.addEventListener('click', () => {
    qsa('#sidebar .sbi').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
    switchPanel(el.dataset.panel);
  });
});
$('btn-new-coll')?.addEventListener('click', () => {
  const n = prompt('Collection name:');
  if (n) alert(`"${n}" — Collections feature coming in v8!`);
});

// ── Clock ─────────────────────────────────────────────
function initClock() {
  const D = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const M = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const pad = v => String(v).padStart(2, '0');
  function tick() {
    const n = new Date();
    const clockEl = $('clock'), dateEl = $('date');
    if (clockEl) clockEl.textContent = `${pad(n.getHours())}:${pad(n.getMinutes())}`;
    if (dateEl)  dateEl.textContent  = `${D[n.getDay()]}  ·  ${M[n.getMonth()]} ${n.getDate()}, ${n.getFullYear()}`;
  }
  tick(); setInterval(tick, 1000);
}

// ── Weather (current + 3-day forecast) ───────────────
const WX_ICONS = { 0:'sunny', 1:'partly_cloudy_day', 2:'partly_cloudy_day', 3:'cloud', 45:'foggy', 48:'foggy', 51:'rainy', 53:'rainy', 55:'rainy', 61:'rainy', 63:'rainy', 65:'rainy', 71:'weather_snowy', 73:'weather_snowy', 75:'weather_snowy', 80:'rainy', 81:'rainy', 82:'rainy', 95:'thunderstorm', 96:'thunderstorm', 99:'thunderstorm' };

function initWeather() {
  if (isOffline()) {
    offlineMsg($('weather-detail'), 'Offline — weather unavailable. Showing last cached data if available.');
    // Try to show cached weather data
    store.get(['weatherData'], d => {
      if (d.weatherData && d.weatherData.current && d.weatherData.daily) {
        const age = Date.now() - (d.weatherData.ts || 0);
        if (age < 30 * 60 * 1000) { // Use if less than 30 min old
          renderWeatherDetail(d.weatherData.current, d.weatherData.daily, d.weatherData.city);
        }
      }
    });
    return;
  }
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(async ({ coords: { latitude: lat, longitude: lon } }) => {
    try {
      const d = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,weathercode,windspeed_10m,relativehumidity_2m` +
        `&daily=weathercode,temperature_2m_max,temperature_2m_min` +
        `&timezone=auto&forecast_days=4`
      ).then(r => r.json());

      const curr = d.current;
      const city = (d.timezone || '').split('/').pop().replace(/_/g, ' ');

      // Header pill
      const wIcon = $('w-icon'), wTemp = $('w-temp'), wCity = $('w-city'), wEl = $('weather');
      if (wIcon) wIcon.textContent = WX_ICONS[curr.weathercode] || 'partly_cloudy_day';
      if (wTemp) wTemp.textContent = `${Math.round(curr.temperature_2m)}°C`;
      if (wCity) wCity.textContent = city;
      if (wEl)   wEl.classList.add('show');

      // Store forecast for stats panel
      store.set({ weatherData: { current: curr, daily: d.daily, city, lat, lon, ts: Date.now() } });

      // Populate weather-detail on home tab
      renderWeatherDetail(curr, d.daily, city);
    } catch (e) { console.warn('Weather:', e); }
  }, () => {});
}

function renderWeatherDetail(curr, daily, city) {
  const el = $('weather-detail'); if (!el) return;
  const wind = curr.windspeed_10m?.toFixed(1) || '--';
  const hum = curr.relativehumidity_2m ?? '--';
  const icon = WX_ICONS[curr.weathercode] || 'partly_cloudy_day';
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  const forecastDays = daily?.time ? Array.from({length: Math.min(4, daily.time.length)}, (_, i) => {
    const dt = new Date(daily.time[i] + 'T00:00:00');
    return { day: i === 0 ? 'Today' : days[dt.getDay()], hi: Math.round(daily.temperature_2m_max[i]), lo: Math.round(daily.temperature_2m_min[i]), icon: WX_ICONS[daily.weathercode[i]] || 'cloud' };
  }) : [];

  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:14px">
      <span class="material-symbols-outlined mi" style="font-size:36px;color:#93c5fd">${icon}</span>
      <div>
        <p style="font-family:Manrope;font-size:22px;font-weight:800;color:#f4f4f5;margin:0">${Math.round(curr.temperature_2m)}°C</p>
        <p style="font-size:11px;color:#52525b;margin:2px 0 0">${city}</p>
      </div>
      <div style="margin-left:auto;display:flex;gap:18px">
        <div style="text-align:center"><p style="font-size:9px;color:#52525b;text-transform:uppercase;margin:0">Wind</p><p style="font-size:13px;font-weight:700;color:#d4d4d8;margin:2px 0 0">${wind} km/h</p></div>
        <div style="text-align:center"><p style="font-size:9px;color:#52525b;text-transform:uppercase;margin:0">Humidity</p><p style="font-size:13px;font-weight:700;color:#d4d4d8;margin:2px 0 0">${hum}%</p></div>
      </div>
    </div>
    <div style="display:flex;gap:8px">
      ${forecastDays.map(d => `
        <div style="flex:1;text-align:center;padding:8px 6px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">
          <p style="font-size:9px;color:#52525b;text-transform:uppercase;margin:0 0 4px">${d.day}</p>
          <span class="material-symbols-outlined mi" style="font-size:16px;color:#93c5fd;display:block;margin-bottom:3px">${d.icon}</span>
          <p style="font-size:12px;font-weight:700;color:#f4f4f5;margin:0">${d.hi}°</p>
          <p style="font-size:10px;color:#52525b;margin:1px 0 0">${d.lo}°</p>
        </div>`).join('')}
    </div>`;
}

// ── Search ────────────────────────────────────────────
function initSearch() {
  const inp = $('search-input');
  if (!inp) return;
  let engine = localStorage.getItem('engine') || 'https://www.google.com/search?q=';

  qsa('.eng').forEach(b => {
    if (b.dataset.url === engine) b.classList.add('active');
    b.addEventListener('click', () => {
      qsa('.eng').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      engine = b.dataset.url;
      localStorage.setItem('engine', engine);
    });
  });

  function go() {
    const q = inp.value.trim(); if (!q) return;
    saveToHistory(q);
    const isURL = /^https?:\/\//i.test(q) || /^www\./i.test(q) || /^[a-zA-Z0-9-]+\.[a-z]{2,}(\/|$)/.test(q);
    window.location.href = isURL ? (q.startsWith('http') ? q : 'https://' + q) : engine + encodeURIComponent(q);
  }

  // ── Search Suggestions ──
  const sugBox = $('search-suggestions');
  let suggestions = [], selectedIdx = -1, sugTimer = null;

  function fetchSuggestions(q) {
    if (!q.trim()) { hideSuggestions(); return; }
    clearTimeout(sugTimer);
    sugTimer = setTimeout(async () => {
      try {
        let results = [];
        // Use DuckDuckGo autocomplete for all search engines (CORS-friendly, works universally)
        const res = await fetch(`https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`);
        const data = await res.json();
        results = (data[1] || []).map(s => s.phrase || s);

        // Merge with local search history
        const history = getSearchHistory(q);
        results = [...new Set([...history, ...results])].slice(0, 8);
        suggestions = results;
        selectedIdx = -1;
        renderSuggestions(q);
      } catch (err) {
        console.warn('[CW] Search suggestions failed:', err);
        hideSuggestions();
      }
    }, 150);
  }

  function renderSuggestions(q) {
    if (!suggestions.length) { hideSuggestions(); return; }
    const lq = q.toLowerCase();
    sugBox.innerHTML = suggestions.map((s, i) => {
      const isURL = /^https?:\/\//i.test(s) || /^www\./i.test(s);
      const icon = isURL ? 'language' : lq ? 'search' : 'history';
      // Highlight matching text - use lq.length to avoid race condition
      let html = s;
      if (lq) {
        const idx = s.toLowerCase().indexOf(lq);
        if (idx >= 0) {
          html = s.slice(0, idx) + `<span style="color:#f4f4f5;font-weight:600">${s.slice(idx, idx + lq.length)}</span>` + s.slice(idx + lq.length);
        }
      }
      return `<div class="sug-item" data-idx="${i}" style="display:flex;align-items:center;gap:12px;padding:9px 16px;cursor:pointer;transition:background .1s">
        <span class="material-symbols-outlined mi" style="font-size:15px;color:#52525b;flex-shrink:0">${icon}</span>
        <span style="flex:1;font-size:13px;color:#d4d4d8">${html}</span>
        <span style="font-size:10px;color:#3a3840">↵</span>
      </div>`;
    }).join('');
    sugBox.style.display = 'block';

    // Hover & click handlers
    sugBox.querySelectorAll('.sug-item').forEach(el => {
      el.addEventListener('mouseenter', () => {
        sugBox.querySelectorAll('.sug-item').forEach(x => x.style.background = '');
        el.style.background = 'rgba(124,58,237,.15)';
        selectedIdx = parseInt(el.dataset.idx);
      });
      el.addEventListener('click', () => {
        inp.value = suggestions[parseInt(el.dataset.idx)];
        hideSuggestions();
        go();
      });
    });
  }

  function hideSuggestions() { sugBox.style.display = 'none'; suggestions = []; selectedIdx = -1; }

  // ── Local Search History ──
  function getSearchHistory(q) {
    const hist = JSON.parse(localStorage.getItem('searchHist') || '[]');
    const lq = q.toLowerCase();
    return hist.filter(h => h.toLowerCase().includes(lq) && h.toLowerCase() !== lq).slice(0, 4);
  }
  function saveToHistory(q) {
    if (!q.trim()) return;
    const hist = JSON.parse(localStorage.getItem('searchHist') || '[]');
    const filtered = hist.filter(h => h.toLowerCase() !== q.toLowerCase());
    filtered.unshift(q);
    localStorage.setItem('searchHist', JSON.stringify(filtered.slice(0, 50)));
  }

  inp.addEventListener('input', () => {
    selectedIdx = -1;
    highlightSuggestion._originalQuery = null;
    fetchSuggestions(inp.value);
  });
  inp.addEventListener('focus', () => {
    if (suggestions.length) sugBox.style.display = 'block';
    else if (!inp.value.trim()) {
      // Show recent search history on focus
      const hist = JSON.parse(localStorage.getItem('searchHist') || '[]');
      if (hist.length) {
        suggestions = hist.slice(0, 6);
        renderSuggestions('');
      }
    }
  });
  inp.addEventListener('blur', () => { setTimeout(hideSuggestions, 150); });

  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = Math.min(selectedIdx + 1, suggestions.length - 1);
      highlightSuggestion();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = Math.max(selectedIdx - 1, 0);
      highlightSuggestion();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIdx >= 0 && suggestions[selectedIdx]) {
        inp.value = suggestions[selectedIdx];
        hideSuggestions();
      }
      go();
    } else if (e.key === 'Escape') {
      hideSuggestions();
      inp.blur();
    }
  });

  function highlightSuggestion() {
    // Save original query when first navigating with arrows
    if (selectedIdx >= 0 && !highlightSuggestion._originalQuery) {
      highlightSuggestion._originalQuery = inp.value;
    }

    sugBox.querySelectorAll('.sug-item').forEach((el, i) => {
      const idx = parseInt(el.dataset.idx);
      el.style.background = idx === selectedIdx ? 'rgba(124,58,237,.15)' : '';
      if (idx === selectedIdx) inp.value = suggestions[idx];
    });

    // Clear saved query when no selection and restore original
    if (selectedIdx < 0) {
      if (highlightSuggestion._originalQuery) {
        inp.value = highlightSuggestion._originalQuery;
        highlightSuggestion._originalQuery = null;
      }
    }
  }

  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    const inInput = tag === 'TEXTAREA' || tag === 'INPUT' || document.activeElement === inp;
    const cmdOpen = $('cmd-overlay')?.classList.contains('open');
    if (e.key === '/' && !inInput && !cmdOpen) { e.preventDefault(); inp.focus(); inp.select(); }
    if (e.key === 'Escape') { inp.blur(); hideSuggestions(); $('cmd-overlay')?.classList.remove('open'); }
  });

  $('btn-mic')?.addEventListener('click', () => {
    if (!('webkitSpeechRecognition' in window)) return;
    const sr = new webkitSpeechRecognition();
    sr.onresult = e => { inp.value = e.results[0][0].transcript; go(); };
    sr.start();
  });
  $('btn-imgs')?.addEventListener('click', () => {
    const q = inp.value.trim();
    const eng = engine.includes('google') ? 'https://www.google.com/search?tbm=isch&q=' :
                engine.includes('duckduckgo') ? 'https://duckduckgo.com/?q=' :
                'https://www.bing.com/images/search?q=';
    window.open(q ? eng + encodeURIComponent(q) : 'https://images.google.com', '_blank');
  });
  $('btn-claude')?.addEventListener('click', () => openAISidebarOnWebTab('', $('aichat-provider')?.value || ''));

  ['history','bookmarks','downloads'].forEach(p => {
    $(`h-${p}`)?.addEventListener('click', e => {
      e.preventDefault();
      // Use chrome.tabs API instead of window.location for chrome:// URLs
      chrome.tabs.update({ url: `chrome://${p}` });
    });
  });

  window.addEventListener('load', () => inp.focus());
}

// ── Shortcuts ─────────────────────────────────────────
const DEFAULT_SC = [
  // ── User presets: AI + Social ──
  { id:'1',  icon:'smart_toy',     label:'ChatGPT',      url:'https://chatgpt.com' },
  { id:'2',  icon:'tag',           label:'X',            url:'https://x.com' },
  { id:'3',  icon:'auto_awesome',  label:'Claude',       url:'https://claude.com' },
  { id:'4',  icon:'science',       label:'AI Studio',    url:'https://aistudio.google.com' },
  { id:'5',  icon:'auto_awesome',  label:'Gemini',       url:'https://gemini.com' },
  { id:'6',  icon:'smart_toy',     label:'Qwen',         url:'https://chat.qwen.ai' },
  { id:'7',  icon:'smart_toy',     label:'DeepSeek',     url:'https://chat.deepseek.com' },
  { id:'8',  icon:'play_circle',   label:'YouTube',      url:'https://youtube.com' },
  // ── 15 curated dev/workspace shortcuts ──
  { id:'9',  icon:'code',          label:'GitHub',       url:'https://github.com' },
  { id:'10', icon:'terminal',      label:'StackOverflow',url:'https://stackoverflow.com' },
  { id:'11', icon:'article',       label:'MDN Docs',     url:'https://developer.mozilla.org' },
  { id:'12', icon:'rocket',        label:'Vercel',       url:'https://vercel.com' },
  { id:'13', icon:'cloud',         label:'AWS Console',  url:'https://aws.amazon.com/console' },
  { id:'14', icon:'palette',       label:'Figma',        url:'https://www.figma.com' },
  { id:'15', icon:'chat',          label:'Discord',      url:'https://discord.com/app' },
  { id:'16', icon:'work',          label:'Notion',       url:'https://www.notion.so' },
  { id:'17', icon:'bug_report',    label:'Jira',         url:'https://www.atlassian.com/software/jira' },
  { id:'18', icon:'inventory_2',   label:'Docker Hub',   url:'https://hub.docker.com' },
  { id:'19', icon:'folder_special',label:'Netlify',      url:'https://app.netlify.com' },
  { id:'20', icon:'translate',     label:'DeepL',        url:'https://www.deepl.com/translator' },
  { id:'21', icon:'cloud_queue',   label:'Cloudflare',   url:'https://dash.cloudflare.com' },
  { id:'22', icon:'book',          label:'Hacker News',  url:'https://news.ycombinator.com' },
  { id:'23', icon:'mail',          label:'Gmail',        url:'https://mail.google.com' },
];

function getSC() { try { return JSON.parse(localStorage.getItem('sc')) || DEFAULT_SC; } catch { return DEFAULT_SC; } }
function saveSC(v) { localStorage.setItem('sc', JSON.stringify(v)); }

function initShortcuts() { renderSC(); }

function renderSC() {
  const c = $('sc-wrap'); if (!c) return;
  c.innerHTML = '';
  getSC().forEach((s, i) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;padding:6px 4px;border-radius:10px;transition:background .15s';
    wrap.addEventListener('mouseenter', () => wrap.style.background = 'rgba(255,255,255,.05)');
    wrap.addEventListener('mouseleave', () => wrap.style.background = '');

    const del = document.createElement('button');
    del.style.cssText = 'display:none;position:absolute;top:1px;right:1px;width:15px;height:15px;border-radius:50%;background:#ef4444;color:white;font-size:9px;line-height:15px;text-align:center;cursor:pointer;border:none;font-family:inherit;z-index:2';
    del.textContent = '×';
    del.addEventListener('click', e => { e.stopPropagation(); const a = getSC(); a.splice(i, 1); saveSC(a); renderSC(); });
    wrap.appendChild(del);

    const ci = document.createElement('div');
    ci.style.cssText = 'width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);display:flex;align-items:center;justify-content:center;transition:all .2s';
    ci.addEventListener('mouseenter', () => { ci.style.background = 'rgba(124,58,237,.18)'; del.style.display = 'block'; });
    ci.addEventListener('mouseleave', () => { ci.style.background = 'rgba(255,255,255,.05)'; del.style.display = 'none'; });
    const ic = document.createElement('span');
    ic.className = 'material-symbols-outlined mi';
    ic.style.cssText = 'color:#a78bfa;font-size:16px';
    ic.textContent = s.icon;
    ci.appendChild(ic);

    const lb = document.createElement('div');
    lb.style.cssText = 'font-size:9px;color:#71717a;text-align:center;max-width:56px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.2';
    lb.textContent = s.label;

    wrap.appendChild(ci); wrap.appendChild(lb);
    wrap.addEventListener('click', e => { if (e.target === del) return; window.open(s.url, '_blank'); });
    c.appendChild(wrap);
  });

  // Add button
  const add = document.createElement('div');
  add.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;padding:6px 4px;border-radius:10px;transition:background .15s';
  add.addEventListener('mouseenter', () => add.style.background = 'rgba(255,255,255,.05)');
  add.addEventListener('mouseleave', () => add.style.background = '');
  const ac = document.createElement('div');
  ac.style.cssText = 'width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;transition:all .2s';
  ac.addEventListener('mouseenter', () => ac.style.background = 'rgba(255,255,255,.08)');
  ac.addEventListener('mouseleave', () => ac.style.background = 'rgba(255,255,255,.04)');
  const ai = document.createElement('span'); ai.className = 'material-symbols-outlined mi'; ai.style.cssText = 'color:#52525b;font-size:16px'; ai.textContent = 'add';
  ac.appendChild(ai);
  const al = document.createElement('div'); al.style.cssText = 'font-size:9px;color:#52525b;text-align:center'; al.textContent = 'Add';
  add.appendChild(ac); add.appendChild(al);
  add.addEventListener('click', () => {
    const name = prompt('Shortcut name:'); if (!name) return;
    let url = prompt('URL:'); if (!url) return;
    if (!url.startsWith('http')) url = 'https://' + url;
    const a = getSC(); a.push({ id: Date.now() + '', icon: 'link', label: name, url }); saveSC(a); renderSC();
  });
  c.appendChild(add);
}

// ── Sidebar Nav ───────────────────────────────────────
function initSidebarNav() { /* wired in main panel switch above */ }

// ── Notes ─────────────────────────────────────────────
function initNotes() {
  const modal = $('notes-modal'), ta = $('notes-ta');
  if (!modal || !ta) return;
  ta.value = localStorage.getItem('notes') || '';
  ta.addEventListener('input', () => localStorage.setItem('notes', ta.value));
  $('fab')?.addEventListener('click', () => {
    modal.classList.toggle('open');
    if (modal.classList.contains('open')) ta.focus();
  });
  $('btn-notes-close')?.addEventListener('click', () => modal.classList.remove('open'));
  $('btn-notes-clear')?.addEventListener('click', () => {
    if (!confirm('Clear all notes?')) return;
    ta.value = ''; localStorage.removeItem('notes');
  });
}

// ── Keyboard Shortcuts Modal ──────────────────────────
function initShortcutsModal() {
  const modal = $('shortcuts-modal');
  if (!modal) return;

  const open = () => {
    modal.style.display = 'flex';
  };
  const close = () => {
    modal.style.display = 'none';
  };

  $('shortcuts-modal-close')?.addEventListener('click', close);
  modal.addEventListener('click', e => {
    if (e.target === modal) close();
  });

  // Add keyboard shortcut to open shortcuts modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal.style.display === 'flex') {
      close();
    }
    // Ctrl+Shift+/ or Ctrl+? to open shortcuts
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === '?' || e.key === '/')) {
      e.preventDefault();
      if (modal.style.display === 'flex') close();
      else open();
    }
  });

  // Add helper to command palette
  const cmdResults = $('cmd-results');
  if (cmdResults) {
    const origObserver = new MutationObserver(() => {});
    // Add a hint at the bottom of command palette
    const hint = document.createElement('div');
    hint.style.cssText = 'padding:8px 16px;border-top:1px solid rgba(255,255,255,.06);text-align:center';
    hint.innerHTML = '<span style="font-size:10px;color:#52525b">Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>/</kbd> for shortcuts</span>';
    $('cmd-box')?.appendChild(hint);
  }
}

// ── Recent Tabs ───────────────────────────────────────
function initRecentTabs() {
  $('btn-history')?.addEventListener('click', () => chrome.tabs.update({ url: 'chrome://history' }));
  const list = $('recent-tabs'); if (!list) return;
  if (!chrome?.sessions) { list.innerHTML = '<p style="color:#52525b;font-size:12px">Sessions API unavailable.</p>'; return; }
  chrome.sessions.getRecentlyClosed({ maxResults: 8 }, sessions => {
    const tabs = sessions.filter(s => s.tab).map(s => s.tab).slice(0, 4);
    list.innerHTML = '';
    if (!tabs.length) { list.innerHTML = '<p style="color:#52525b;font-size:12px">No recently closed tabs.</p>'; return; }
    tabs.forEach(tab => {
      let domain = ''; try { domain = new URL(tab.url).hostname; } catch {}
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:9px;padding:8px 11px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);cursor:pointer;transition:background .15s';
      row.addEventListener('mouseenter', () => row.style.background = 'rgba(255,255,255,.07)');
      row.addEventListener('mouseleave', () => row.style.background = 'rgba(255,255,255,.03)');
      row.addEventListener('click', () => window.open(tab.url, '_blank'));
      const iw = document.createElement('div');
      iw.style.cssText = 'width:20px;height:20px;border-radius:5px;background:#1c1b1f;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden';
      const img = document.createElement('img');
      img.src = tab.favIconUrl || `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
      img.style.cssText = 'width:13px;height:13px'; img.alt = '';
      img.addEventListener('error', () => img.style.display = 'none');
      iw.appendChild(img);
      const tx = document.createElement('div'); tx.style.cssText = 'flex:1;min-width:0';
      const ti = document.createElement('p'); ti.style.cssText = 'font-size:12px;font-weight:600;color:#d4d4d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0'; ti.textContent = tab.title || domain;
      const su = document.createElement('p'); su.style.cssText = 'font-size:10px;color:#52525b;margin:2px 0 0'; su.textContent = `${domain} · ${ago(tab.lastModified ? tab.lastModified * 1000 : null)}`;
      tx.appendChild(ti); tx.appendChild(su);
      row.appendChild(iw); row.appendChild(tx);
      list.appendChild(row);
    });
  });
}

// ── History Panel ─────────────────────────────────────
function initHistory() {
  const list = $('history-list');
  const searchInput = $('history-search');
  const rangeSelect = $('history-range');
  const searchBtn = $('btn-history-search');
  if (!list) return;

  function loadHistory(query = '', days = 7) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">Loading…</p>';
    const startTime = Date.now() - days * 24 * 60 * 60 * 1000;
    chrome.history.search({ text: query, maxResults: 200, startTime }, items => {
      if (!items || !items.length) {
        list.innerHTML = `<p style="font-size:12px;color:#52525b">No history found${query ? ' for "' + esc(query) + '"' : ''}.</p>`;
        return;
      }
      // Group by date
      const grouped = {};
      items.forEach(item => {
        const d = new Date(item.lastVisitTime);
        const key = d.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(item);
      });
      list.innerHTML = Object.entries(grouped).map(([date, entries]) => `
        <div style="margin-bottom:16px">
          <p style="font-size:10px;font-weight:700;color:#52525b;text-transform:uppercase;letter-spacing:.1em;margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,.05)">${date}</p>
          <div style="display:flex;flex-direction:column;gap:4px">
            ${entries.map(item => {
              let domain = ''; try { domain = new URL(item.url).hostname; } catch {}
              const time = new Date(item.lastVisitTime).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });
              return `<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:8px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05);cursor:pointer;transition:all .15s"
                onmouseenter="this.style.background='rgba(124,58,237,.08)';this.style.borderColor='rgba(124,58,237,.2)'"
                onmouseleave="this.style.background='rgba(255,255,255,.02)';this.style.borderColor='rgba(255,255,255,.05)'"
                onclick="window.open('${item.url.replace(/'/g, "\\'")}','_blank')">
                <img src="https://www.google.com/s2/favicons?domain=${domain}&sz=16" width="16" height="16" style="border-radius:3px;flex-shrink:0" onerror="this.style.display='none'"/>
                <div style="flex:1;min-width:0">
                  <p style="font-size:12px;font-weight:600;color:#d4d4d8;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.title || item.url)}</p>
                  <p style="font-size:10px;color:#52525b;margin:1px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(domain)}</p>
                </div>
                <span style="font-size:10px;color:#3a3840;flex-shrink:0">${time}</span>
                <span style="font-size:10px;color:#3a3840;flex-shrink:0">${item.visitCount > 1 ? item.visitCount + '×' : ''}</span>
              </div>`;
            }).join('')}
          </div>
        </div>`).join('');
    });
  }

  loadHistory('', parseInt(rangeSelect?.value || 7));
  searchBtn?.addEventListener('click', () => loadHistory(searchInput?.value.trim() || '', parseInt(rangeSelect?.value || 7)));
  searchInput?.addEventListener('keydown', e => { if (e.key === 'Enter') searchBtn?.click(); });
  rangeSelect?.addEventListener('change', () => loadHistory(searchInput?.value.trim() || '', parseInt(rangeSelect.value)));
}

// ── Bookmarks Panel ───────────────────────────────────
function initBookmarks() {
  const container = $('bookmarks-folders');
  const searchInput = $('bookmarks-search');
  if (!container) return;

  let allBookmarks = [];

  function flattenBookmarks(nodes) {
    const flat = [];
    function walk(node) {
      if (node.url) flat.push(node);
      if (node.children) node.children.forEach(walk);
    }
    nodes.forEach(walk);
    return flat;
  }

  function renderBookmarkFolder(node, depth = 0) {
    if (!node.children || !node.children.length) return '';
    const items = node.children.filter(n => n.url || (n.children && n.children.length));
    if (!items.length) return '';
    const isRoot = depth === 0;
    return `<div style="margin-bottom:${isRoot ? 20 : 12}px">
      ${!isRoot ? `<p style="font-size:11px;font-weight:700;color:#a78bfa;text-transform:uppercase;letter-spacing:.08em;margin:0 0 8px;display:flex;align-items:center;gap:6px"><span class="material-symbols-outlined mi" style="font-size:14px">folder</span>${esc(node.title)}</p>` : ''}
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px">
        ${items.filter(n => n.url).map(n => {
          let domain = ''; try { domain = new URL(n.url).hostname; } catch {}
          return `<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);cursor:pointer;transition:all .15s"
            onmouseenter="this.style.background='rgba(124,58,237,.1)';this.style.borderColor='rgba(124,58,237,.25)'"
            onmouseleave="this.style.background='rgba(255,255,255,.03)';this.style.borderColor='rgba(255,255,255,.07)'"
            onclick="window.open('${n.url.replace(/'/g, "\\'")}','_blank')" title="${esc(n.url)}">
            <img src="https://www.google.com/s2/favicons?domain=${domain}&sz=16" width="16" height="16" style="border-radius:3px;flex-shrink:0" onerror="this.style.display='none'"/>
            <div style="flex:1;min-width:0">
              <p style="font-size:12px;font-weight:600;color:#d4d4d8;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(n.title || domain)}</p>
              <p style="font-size:10px;color:#52525b;margin:1px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(domain)}</p>
            </div>
          </div>`;
        }).join('')}
      </div>
      ${items.filter(n => !n.url).map(n => renderBookmarkFolder(n, depth + 1)).join('')}
    </div>`;
  }

  function renderSearch(query) {
    if (!query) { loadAndRender(); return; }
    const lq = query.toLowerCase();
    const matches = allBookmarks.filter(b =>
      b.title?.toLowerCase().includes(lq) || b.url?.toLowerCase().includes(lq)
    );
    if (!matches.length) {
      container.innerHTML = `<p style="font-size:12px;color:#52525b">No bookmarks match "${esc(query)}".</p>`;
      return;
    }
    container.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px">` +
      matches.map(n => {
        let domain = ''; try { domain = new URL(n.url).hostname; } catch {}
        return `<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);cursor:pointer;transition:all .15s"
          onmouseenter="this.style.background='rgba(124,58,237,.1)';this.style.borderColor='rgba(124,58,237,.25)'"
          onmouseleave="this.style.background='rgba(255,255,255,.03)';this.style.borderColor='rgba(255,255,255,.07)'"
          onclick="window.open('${n.url.replace(/'/g, "\\'")}','_blank')">
          <img src="https://www.google.com/s2/favicons?domain=${domain}&sz=16" width="16" height="16" style="border-radius:3px;flex-shrink:0" onerror="this.style.display='none'"/>
          <div style="flex:1;min-width:0">
            <p style="font-size:12px;font-weight:600;color:#d4d4d8;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(n.title || domain)}</p>
            <p style="font-size:10px;color:#52525b;margin:1px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(domain)}</p>
          </div>
        </div>`;
      }).join('') + `</div>`;
  }

  function loadAndRender() {
    chrome.bookmarks.getTree(roots => {
      allBookmarks = flattenBookmarks(roots);
      if (!roots || !roots[0]) {
        container.innerHTML = '<p style="font-size:12px;color:#52525b">No bookmarks found.</p>';
        return;
      }
      const html = (roots[0].children || []).map(folder => renderBookmarkFolder(folder)).join('');
      container.innerHTML = html || '<p style="font-size:12px;color:#52525b">No bookmarks found.</p>';
    });
  }

  loadAndRender();

  let searchTimer = null;
  searchInput?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderSearch(searchInput.value.trim()), 200);
  });
}

// ── Tab Session Save/Restore ──────────────────────────
function initTabSessions() {
  // Auto-save current tabs periodically
  const SAVE_INTERVAL = 30000; // Every 30 seconds
  setInterval(autoSaveTabSession, SAVE_INTERVAL);
}

async function autoSaveTabSession() {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const session = {
      tabs: tabs.filter(t => !t.url.startsWith('chrome://') && !t.url.startsWith('chrome-extension://') && !t.url.startsWith('edge://'))
                  .map(t => ({ url: t.url, title: t.title, pinned: t.pinned })),
      timestamp: Date.now()
    };
    // Get existing sessions
    const sessions = JSON.parse(localStorage.getItem('tabSessions') || '[]');
    // Update or add current session
    const today = new Date().toDateString();
    const existingIdx = sessions.findIndex(s => new Date(s.timestamp).toDateString() === today);
    if (existingIdx >= 0) {
      sessions[existingIdx] = session;
    } else {
      sessions.unshift(session);
    }
    // Keep only last 7 sessions
    localStorage.setItem('tabSessions', JSON.stringify(sessions.slice(0, 7)));
  } catch (e) {
    console.warn('[CW] Auto-save tab session failed:', e);
  }
}

async function restoreTabSession(sessionIdx) {
  try {
    const sessions = JSON.parse(localStorage.getItem('tabSessions') || '[]');
    const session = sessions[sessionIdx];
    if (!session?.tabs?.length) return;

    if (!confirm(`Restore ${session.tabs.length} tabs from ${new Date(session.timestamp).toLocaleString()}?`)) return;

    // Open all tabs from the session
    for (const tab of session.tabs) {
      await chrome.tabs.create({ url: tab.url, pinned: tab.pinned || false, active: false });
    }
    // Switch to first tab
    if (session.tabs.length > 0) {
      const [firstTab] = await chrome.tabs.query({ currentWindow: true });
      if (firstTab) chrome.tabs.update(firstTab.id, { active: true });
    }
  } catch (e) {
    console.error('[CW] Restore tab session failed:', e);
    alert('Failed to restore tab session.');
  }
}

// ── News ──────────────────────────────────────────────
async function initNews() {
  const feat = $('news-feat'), more = $('news-more');
  try {
    const ids = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json').then(r => r.json());
    if (!Array.isArray(ids) || ids.length === 0) throw new Error('Empty response');
    const stories = await Promise.all(ids.slice(0, 6).map(id =>
      fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.json()).catch(() => null)
    ));
    // Filter out any null/failed stories
    const validStories = stories.filter(s => s && s.title);
    if (validStories.length === 0) throw new Error('No valid stories');
    
    if (feat && validStories[0]) {
      const card = buildNewsCard(validStories[0], true);
      if (card) {
        feat.className = '';
        feat.style.cssText = '';
        feat.appendChild(card);
      }
    }
    if (more) {
      more.innerHTML = '';
      validStories.slice(1).forEach(s => {
        const card = buildNewsCard(s, false);
        if (card) more.appendChild(card);
      });
    }
  } catch (e) {
    console.warn('[CW] News load failed:', e);
    if (feat) { feat.style.cssText = 'color:#52525b;font-size:12px;padding:8px'; feat.textContent = 'Could not load news.'; }
  }
}

function buildNewsCard(s, featured) {
  if (!s || !s.title) return null; // Skip invalid stories entirely
  
  let domain = 'news.ycombinator.com';
  try { if (s.url) domain = new URL(s.url).hostname.replace('www.', ''); } catch {}
  const url = s.url || `https://news.ycombinator.com/item?id=${s.id}`;
  const card = document.createElement('div');
  card.className = 'card card-hover';
  card.style.cssText = `padding:${featured ? '16px' : '12px'};display:flex;flex-direction:column;justify-content:space-between;cursor:pointer`;
  card.addEventListener('click', () => window.open(url, '_blank'));
  const tag = document.createElement('span'); tag.textContent = domain;
  tag.style.cssText = 'font-size:9px;font-weight:700;text-transform:uppercase;color:#7c3aed;letter-spacing:.08em;display:block;margin-bottom:6px';
  const title = document.createElement('p'); title.textContent = s.title || 'Untitled';
  title.style.cssText = `font-family:Manrope;font-weight:700;line-height:1.4;color:#d4d4d8;font-size:${featured ? '14px' : '12px'};margin:0;transition:color .15s`;
  card.addEventListener('mouseenter', () => title.style.color = '#c4b5fd');
  card.addEventListener('mouseleave', () => title.style.color = '#d4d4d8');
  const meta = document.createElement('p');
  const timeStr = s.time ? ago(s.time * 1000) : 'recently';
  meta.textContent = `▲${s.score || 0}  💬${s.descendants || 0}  ${timeStr}`;
  meta.style.cssText = 'font-size:10px;color:#3a3840;margin:8px 0 0';
  card.appendChild(tag); card.appendChild(title); card.appendChild(meta);
  return card;
}

// ── Ad Blocker widget ─────────────────────────────────
function initAdBlocker() {
  function refresh() {
    bgMsg({ type: 'GET_STATUS' }, res => {
      if (!res) return;
      const abCount = $('ab-count'), abMb = $('ab-mb'), abStatus = $('ab-status'), togAds = $('tog-ads'), abWL = $('ab-whitelist-count');
      if (abCount) abCount.textContent = fmtNum(res.blocked || 0);
      if (abMb)    abMb.textContent    = ((res.bandwidth || 0) / 1048576).toFixed(1);
      if (abStatus) { abStatus.textContent = res.adsEnabled ? 'Active — blocking ads & trackers' : 'Paused'; abStatus.style.color = res.adsEnabled ? '#7c3aed' : '#71717a'; }
      if (togAds) togAds.checked = !!res.adsEnabled;
      if (abWL) abWL.textContent = res.whitelistCount || 0;
    });
  }
  refresh();
  setInterval(refresh, 10000);

  $('tog-ads')?.addEventListener('change', () => bgMsg({ type: 'TOGGLE_RULESET', id: 'ads' }, () => refresh()));
  $('btn-ab-settings')?.addEventListener('click', () => bgMsg({ type: 'OPEN_ADBLOCKER' }));
}

// ── Crypto Ticker ─────────────────────────────────────
function initCryptoTicker() {
  const el = $('crypto-ticker'); if (!el) return;
  async function loadCrypto() {
    if (isOffline()) {
      el.innerHTML = '<p style="font-size:11px;color:#52525b">📡 Offline — crypto prices unavailable</p>';
      const elCard = $('crypto-ticker-card');
      if (elCard) elCard.innerHTML = '<p style="font-size:11px;color:#52525b">📡 Offline</p>';
      return;
    }
    try {
      const coins = ['bitcoin', 'ethereum', 'solana'];
      const data = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${coins.join(',')}&vs_currencies=usd&include_24hr_change=true`).then(r => r.json());
      const symbols = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL' };
      const html = coins.map(coin => {
        const p = data[coin]; if (!p) return '';
        const change = p.usd_24h_change?.toFixed(2) || '0';
        const pos = parseFloat(change) >= 0;
        return `<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)">
          <span style="font-size:12px;font-weight:700;color:#d4d4d8;font-family:'JetBrains Mono',monospace">${symbols[coin]}</span>
          <span style="font-size:13px;font-weight:700;color:#f4f4f5">$${p.usd.toLocaleString()}</span>
          <span style="font-size:11px;color:${pos ? '#86efac' : '#f87171'}">${pos ? '▲' : '▼'}${Math.abs(change)}%</span>
        </div>`;
      }).join('');
      el.innerHTML = html;
      const elCard = $('crypto-ticker-card'); if (elCard) elCard.innerHTML = html;
    } catch {
      const err = '<p style="font-size:12px;color:#52525b">Crypto prices unavailable.</p>';
      el.innerHTML = err;
      const elCard = $('crypto-ticker-card'); if (elCard) elCard.innerHTML = err;
    }
  }
  loadCrypto(); setInterval(loadCrypto, 60000);
}

// ── Calendar (read from Chrome bookmarks as proxy, show date events) ─────
function initCalendar() {
  const el = $('calendar-widget'); if (!el) return;
  // Simple week calendar UI
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  el.innerHTML = `<div style="display:flex;gap:6px;justify-content:center">` +
    Array.from({length:7}, (_, i) => {
      const d = new Date(startOfWeek); d.setDate(startOfWeek.getDate() + i);
      const isToday = d.toDateString() === now.toDateString();
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 10px;border-radius:10px;${isToday ? 'background:rgba(124,58,237,.2);border:1px solid rgba(124,58,237,.4)' : 'background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)'}">
        <span style="font-size:9px;color:#52525b;text-transform:uppercase">${days[d.getDay()]}</span>
        <span style="font-size:16px;font-weight:700;font-family:Manrope;color:${isToday ? '#c4b5fd' : '#d4d4d8'}">${d.getDate()}</span>
      </div>`;
    }).join('') + '</div>';
}

// ── Quick Timer Widget ────────────────────────────────
let quickTimerInterval = null;
function initQuickTimer() {
  const el = $('quick-timer'); if (!el) return;
  // Restore timer state from storage
  store.get(['quickTimerEnd', 'quickTimerTotal'], d => {
    const end = d.quickTimerEnd;
    const total = d.quickTimerTotal || 0;
    if (end && end > Date.now()) {
      startQuickTimerCountdown(end, total);
    } else {
      showQuickTimerIdle();
    }
  });
}

function showQuickTimerIdle() {
  const el = $('quick-timer'); if (!el) return;
  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px">
      <span class="material-symbols-outlined mi" style="font-size:18px;color:#52525b">timer</span>
      <div style="display:flex;gap:4px;align-items:center">
        <select id="qt-mins" style="width:60px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:4px 8px;color:#d4d4d8;font-size:12px;outline:none">
          <option value="5">5m</option><option value="10">10m</option><option value="15">15m</option>
          <option value="20">20m</option><option value="25">25m</option><option value="30">30m</option>
          <option value="45">45m</option><option value="60">60m</option>
        </select>
        <button id="qt-start" class="btn btn-p" style="font-size:11px;padding:4px 12px">Start</button>
      </div>
    </div>`;
  $('qt-start')?.addEventListener('click', () => {
    const mins = parseInt($('qt-mins')?.value) || 25;
    const end = Date.now() + mins * 60000;
    store.set({ quickTimerEnd: end, quickTimerTotal: mins * 60000 });
    startQuickTimerCountdown(end, mins * 60000);
  });
}

function startQuickTimerCountdown(end, total) {
  if (quickTimerInterval) clearInterval(quickTimerInterval);
  function tick() {
    const el = $('quick-timer'); if (!el) return;
    const rem = Math.max(0, end - Date.now());
    const m = Math.floor(rem / 60000), s = Math.floor((rem % 60000) / 1000);
    const pct = total > 0 ? (1 - rem / total) : 0;
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px">
        <span class="material-symbols-outlined mi" style="font-size:18px;color:#c4b5fd">timer</span>
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <span style="font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:700;color:#c4b5fd">${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}</span>
            <button id="qt-stop" class="btn btn-d" style="font-size:10px;padding:2px 8px">Stop</button>
          </div>
          <div style="height:4px;background:rgba(255,255,255,.08);border-radius:9999px;overflow:hidden">
            <div style="height:100%;width:${(pct*100).toFixed(1)}%;background:linear-gradient(to right,#7c3aed,#4f46e5);border-radius:9999px;transition:width 1s linear"></div>
          </div>
        </div>
      </div>`;
    $('qt-stop')?.addEventListener('click', () => {
      clearInterval(quickTimerInterval); quickTimerInterval = null;
      store.set({ quickTimerEnd: 0, quickTimerTotal: 0 });
      showQuickTimerIdle();
    });
    if (rem <= 0) {
      clearInterval(quickTimerInterval); quickTimerInterval = null;
      store.set({ quickTimerEnd: 0, quickTimerTotal: 0 });
      // Show completion
      el.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:18px">✅</span>
          <span style="font-size:13px;font-weight:600;color:#86efac">Timer complete!</span>
          <button id="qt-dismiss" class="btn btn-g" style="font-size:10px;padding:2px 8px">OK</button>
        </div>`;
      $('qt-dismiss')?.addEventListener('click', showQuickTimerIdle);
      // Auto-dismiss after 10 seconds
      setTimeout(() => { if ($('quick-timer')?.innerHTML.includes('Timer complete')) showQuickTimerIdle(); }, 10000);
    }
  }
  tick();
  quickTimerInterval = setInterval(tick, 1000);
}

// ── Daily Motivational Quotes ─────────────────────────
const QUOTES = [
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "Code is like humor. When you have to explain it, it's bad.", author: "Cory House" },
  { text: "First, solve the problem. Then, write the code.", author: "John Johnson" },
  { text: "Experience is the name everyone gives to their mistakes.", author: "Oscar Wilde" },
  { text: "The best error message is the one that never shows up.", author: "Thomas Fuchs" },
  { text: "Programs must be written for people to read, and only incidentally for machines to execute.", author: "Harold Abelson" },
  { text: "Any fool can write code that a computer can understand. Good programmers write code that humans can understand.", author: "Martin Fowler" },
  { text: "Truth can only be found in one place: the code.", author: "Robert C. Martin" },
  { text: "The most disastrous thing you can ever learn is your first programming language.", author: "Alan Kay" },
  { text: "Measuring programming progress by lines of code is like measuring aircraft building progress by weight.", author: "Bill Gates" },
  { text: "It's not a bug – it's an undocumented feature.", author: "Anonymous" },
  { text: "The computer was born to solve problems that did not exist before.", author: "Bill Gates" },
  { text: "Programming isn't about what you know; it's about what you can figure out.", author: "Chris Pine" },
  { text: "The most important property of a program is whether it accomplishes the intention of its user.", author: "C.A.R. Hoare" },
  { text: "Software and cathedrals are much the same — first we build them, then we pray.", author: "Anonymous" },
  { text: "Make it work, make it right, make it fast.", author: "Kent Beck" },
  { text: "You cannot escape the responsibility of tomorrow by evading it today.", author: "Abraham Lincoln" },
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "In the middle of difficulty lies opportunity.", author: "Albert Einstein" },
  { text: "Done is better than perfect.", author: "Sheryl Sandberg" },
];

function initDailyQuote() {
  const el = $('daily-quote'); if (!el) return;
  // Use date as seed so quote changes daily but is consistent throughout the day
  const today = new Date().toDateString();
  const quoteIdx = hashString(today) % QUOTES.length;
  const quote = QUOTES[quoteIdx];
  el.innerHTML = `
    <div style="text-align:center;padding:8px 16px">
      <p style="font-size:13px;color:#a1a1aa;font-style:italic;line-height:1.6;margin:0 0 4px">"${quote.text}"</p>
      <p style="font-size:11px;color:#52525b;margin:0">— ${quote.author}</p>
    </div>`;
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

// ── Command Palette ───────────────────────────────────
const ALL_COMMANDS = [
  { group:'Navigate', icon:'🏠', title:'Home',              sub:'New tab dashboard',         action: () => switchPanel('home') },
  { group:'Navigate', icon:'🛠', title:'Dev Tools',          sub:'Terminal, snippets, utils', action: () => switchPanel('dev') },
  { group:'Navigate', icon:'⏱', title:'Focus',              sub:'Pomodoro & habits',         action: () => switchPanel('focus') },
  { group:'Navigate', icon:'💻', title:'GitHub',             sub:'Repos & contributions',     action: () => switchPanel('github') },
  { group:'Navigate', icon:'📊', title:'Stats',              sub:'Screen time & analytics',  action: () => switchPanel('stats') },
  { group:'Navigate', icon:'📈', title:'Data',               sub:'Weather, currency, charts', action: () => switchPanel('data') },
  { group:'Navigate', icon:'⚙️', title:'Settings',           sub:'Configure everything',     action: () => switchPanel('settings') },
  { group:'Tools',    icon:'🔍', title:'Scan Localhost Ports',sub:'Check dev servers',        action: () => { switchPanel('dev'); setTimeout(() => $('btn-scan-ports')?.click(), 300); } },
  { group:'Tools',    icon:'✨', title:'Open AI Sidebar', sub:'AI assistant (Alt+C)',     action: () => $('btn-claude')?.click() },
  { group:'Tools',    icon:'📋', title:'Quick Notes',          sub:'Open notepad FAB',        action: () => $('fab')?.click() },
  { group:'Tools',    icon:'🛡', title:'Ad Blocker Settings', sub:'Whitelist, rules, stats',  action: () => bgMsg({ type: 'OPEN_ADBLOCKER' }) },
  { group:'Tools',    icon:'🔐', title:'Password Checker',    sub:'HaveIBeenPwned lookup',   action: () => switchPanel('stats') },
  { group:'Tools',    icon:'⏲', title:'Quick Timer',          sub:'Start a countdown timer',  action: () => { const el=$('qt-mins'); if(el) el.focus(); window.scrollTo({top:0,behavior:'smooth'}); } },
  { group:'Tools',    icon:'🎵', title:'Upload Music',         sub:'Add custom background music', action: () => { switchPanel('focus'); setTimeout(() => $('music-upload')?.click(), 300); } },
  { group:'Chrome',   icon:'📖', title:'History',             sub:'chrome://history',         action: () => chrome.tabs.update({ url: 'chrome://history' }) },
  { group:'Chrome',   icon:'🔖', title:'Bookmarks',           sub:'chrome://bookmarks',       action: () => chrome.tabs.update({ url: 'chrome://bookmarks' }) },
  { group:'Chrome',   icon:'⬇️', title:'Downloads',          sub:'chrome://downloads',       action: () => chrome.tabs.update({ url: 'chrome://downloads' }) },
  { group:'Chrome',   icon:'⚙️', title:'Chrome Settings',    sub:'chrome://settings',        action: () => chrome.tabs.update({ url: 'chrome://settings' }) },
  { group:'Chrome',   icon:'🧩', title:'Extensions',          sub:'chrome://extensions',      action: () => chrome.tabs.update({ url: 'chrome://extensions' }) },
  { group:'Search',   icon:'🔎', title:'Search Google',       sub:'Open new search',          action: () => { const q = prompt('Search:'); if (q) window.open('https://www.google.com/search?q=' + encodeURIComponent(q), '_blank'); } },
  { group:'Search',   icon:'🦆', title:'Search DuckDuckGo',   sub:'Private search',           action: () => { const q = prompt('Search:'); if (q) window.open('https://duckduckgo.com/?q=' + encodeURIComponent(q), '_blank'); } },
  { group:'Search',   icon:'📦', title:'NPM Package Lookup',  sub:'Search npm registry',      action: () => { switchPanel('dev'); setTimeout(() => { $('pkg-type').value = 'npm'; $('pkg-name').focus(); }, 300); } },
];

function initCommandPalette() {
  const overlay = $('cmd-overlay'), input = $('cmd-input'), results = $('cmd-results');
  if (!overlay || !input || !results) return;

  let selected = 0, filtered = [];

  const open  = () => { overlay.classList.add('open'); input.value = ''; renderCmds(''); input.focus(); };
  const close = () => { overlay.classList.remove('open'); };

  $('btn-cmd')?.addEventListener('click', open);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); overlay.classList.contains('open') ? close() : open(); return; }
    if (!overlay.classList.contains('open')) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); selected = Math.min(selected + 1, filtered.length - 1); highlight(); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); selected = Math.max(selected - 1, 0); highlight(); }
    if (e.key === 'Enter')     { e.preventDefault(); if (filtered[selected]) { filtered[selected].action(); close(); } }
  });
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  input.addEventListener('input', () => { selected = 0; renderCmds(input.value); });

  function renderCmds(q) {
    const lq = q.toLowerCase();
    filtered = ALL_COMMANDS.filter(c => !q || c.title.toLowerCase().includes(lq) || c.sub.toLowerCase().includes(lq) || c.group.toLowerCase().includes(lq));
    const groups = {};
    filtered.forEach(c => (groups[c.group] = groups[c.group] || []).push(c));
    results.innerHTML = '';
    if (!filtered.length) { results.innerHTML = '<p style="color:#52525b;font-size:13px;padding:16px;text-align:center">No results</p>'; return; }
    Object.entries(groups).forEach(([g, cmds]) => {
      const gl = document.createElement('div'); gl.className = 'cmd-group'; gl.textContent = g; results.appendChild(gl);
      cmds.forEach(c => {
        const idx = filtered.indexOf(c);
        const item = document.createElement('div'); item.className = 'cmd-item'; if (idx === selected) item.classList.add('selected');
        const icon = document.createElement('div'); icon.className = 'cmd-icon'; icon.textContent = c.icon;
        const info = document.createElement('div');
        const t = document.createElement('div'); t.className = 'cmd-title'; t.textContent = c.title;
        const s = document.createElement('div'); s.className = 'cmd-sub'; s.textContent = c.sub;
        info.appendChild(t); info.appendChild(s);
        item.appendChild(icon); item.appendChild(info);
        item.addEventListener('click', () => { c.action(); close(); });
        item.addEventListener('mouseenter', () => { selected = idx; highlight(); });
        results.appendChild(item);
      });
    });
  }

  function highlight() {
    qsa('.cmd-item').forEach((el, i) => { el.classList.toggle('selected', filtered[i] && filtered.indexOf(filtered[i]) === selected); });
  }
}

// ── Clipboard History ─────────────────────────────────
function initClipboard() {
  document.addEventListener('copy', (e) => {
    // Get text directly from the copy event instead of reading clipboard
    const text = e.clipboardData?.getData('text/plain')?.trim();
    if (!text || text.length > 10000) return;
    
    try {
      const hist = JSON.parse(localStorage.getItem('clipHist') || '[]');
      const f = hist.filter(t => t !== text);
      f.unshift(text);
      localStorage.setItem('clipHist', JSON.stringify(f.slice(0, 20)));
    } catch {}
  });
}

// ═══════════════════════════════════════════════════════
//  DEV PANEL
// ═══════════════════════════════════════════════════════
let devInited = false;
function initDevPanel() {
  if (devInited) return; devInited = true;
  safe(initPortScanner,   'ports');
  safe(initPackageLookup, 'pkg');
  safe(initSnippets,      'snippets');
  safe(initClipboardUI,   'clipUI');
  safe(initJSONTool,      'json');
  safe(initEncoders,      'enc');
  safe(initCronBuilder,   'cron');
  safe(initDNSLookup,     'dns');
  safe(initRegexBuilder,  'regex');
  safe(initNetInspector,  'netInspector');
  safe(initUptimeTracker, 'uptime');
}

// ── Port Scanner ──────────────────────────────────────
const PORTS = [
  {p:3000,l:'React/Node'},{p:3001,l:'Alt Dev'},{p:4000,l:'Rails/Phoenix'},
  {p:4200,l:'Angular'},{p:5000,l:'Flask/Python'},{p:5173,l:'Vite'},
  {p:5174,l:'Vite Alt'},{p:8000,l:'Django/HTTP'},{p:8080,l:'Alt HTTP'},
  {p:8081,l:'Alt HTTP 2'},{p:8888,l:'Jupyter'},{p:9000,l:'PHP/SonarQube'},
  {p:9090,l:'Prometheus'},{p:6379,l:'Redis'},{p:5432,l:'PostgreSQL'},
  {p:3306,l:'MySQL'},{p:27017,l:'MongoDB'},{p:11434,l:'Ollama AI'},
];

function initPortScanner() {
  $('btn-scan-ports')?.addEventListener('click', async () => {
    const list = $('ports-list'); if (!list) return;
    list.innerHTML = '<p style="color:#52525b;font-size:12px;padding:4px 0">Scanning…</p>';

    // Check port using WebSocket first, then HTTP fallback
    const checkPort = (port) => new Promise((resolve) => {
      // Try WebSocket first
      try {
        const ws = new WebSocket(`ws://localhost:${port}`);
        const timeout = setTimeout(() => {
          ws.close();
          // WebSocket timed out, try HTTP fallback
          checkHTTP(port, resolve);
        }, 600);

        ws.onopen = () => {
          clearTimeout(timeout);
          ws.close();
          resolve(true);
        };

        ws.onerror = () => {
          clearTimeout(timeout);
          ws.close();
          // WebSocket failed, try HTTP fallback
          checkHTTP(port, resolve);
        };
      } catch {
        checkHTTP(port, resolve);
      }
    });

    // HTTP fallback check
    const checkHTTP = (port, resolve) => {
      const ctrl = new AbortController();
      const timeout = setTimeout(() => {
        ctrl.abort();
        resolve(false);
      }, 600);

      fetch(`http://localhost:${port}`, { signal: ctrl.signal, mode: 'no-cors', cache: 'no-store' })
        .then(() => {
          clearTimeout(timeout);
          resolve(true);
        })
        .catch(() => {
          clearTimeout(timeout);
          resolve(false);
        });
    };

    const results = await Promise.all(PORTS.map(async ({ p, l }) => {
      const up = await checkPort(p);
      return { p, l, up };
    }));
    
    list.innerHTML = '';
    const live = results.filter(r => r.up);
    const dead = results.filter(r => !r.up);
    [...live, ...dead].forEach(({ p, l, up }) => {
      const row = document.createElement('div');
      row.style.cssText = `display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid ${up ? 'rgba(34,197,94,.2)' : 'rgba(255,255,255,.06)'}`;
      const dot = document.createElement('div');
      dot.style.cssText = `width:8px;height:8px;border-radius:50%;flex-shrink:0;background:${up ? '#22c55e' : '#3a3840'}`;
      const info = document.createElement('div'); info.style.cssText = 'flex:1';
      const name = document.createElement('span'); name.style.cssText = 'font-family:"JetBrains Mono",monospace;font-size:12px;color:#d4d4d8'; name.textContent = `:${p}`;
      const lbl  = document.createElement('span'); lbl.style.cssText  = 'font-size:11px;color:#52525b;margin-left:8px'; lbl.textContent = l;
      info.appendChild(name); info.appendChild(lbl);
      row.appendChild(dot); row.appendChild(info);
      if (up) {
        const link = document.createElement('a'); link.href = `http://localhost:${p}`; link.target = '_blank';
        link.style.cssText = 'font-size:11px;color:#7c3aed;text-decoration:none;font-weight:600';
        link.textContent = 'Open →'; row.appendChild(link);
      }
      list.appendChild(row);
    });
    if (!live.length) {
      const msg = document.createElement('p'); msg.style.cssText = 'font-size:12px;color:#52525b;margin-top:8px';
      msg.textContent = 'No live servers found. Start your dev server and scan again.';
      list.appendChild(msg);
    }
  });
}

// ── Package Lookup ────────────────────────────────────
function initPackageLookup() {
  async function search() {
    const name = $('pkg-name')?.value.trim(); const type = $('pkg-type')?.value;
    if (!name) return;
    const out = $('pkg-result'); if (!out) return;
    if (isOffline()) {
      out.innerHTML = '<span style="color:#52525b">📡 Offline — package search unavailable</span>';
      return;
    }
    out.innerHTML = '<span style="color:#52525b">Searching…</span>';
    try {
      if (type === 'npm') {
        const d = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`).then(r => r.json());
        if (d.error) { out.innerHTML = `<span style="color:#f87171">Package not found.</span>`; return; }
        const v = d['dist-tags']?.latest || '?';
        const desc = d.description || 'No description.';
        const homepage = d.homepage || `https://www.npmjs.com/package/${name}`;
        out.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:700;color:#c4b5fd">${esc(d.name)}</span>
              <span style="font-size:11px;color:#86efac;background:rgba(16,185,129,.1);padding:1px 7px;border-radius:9999px">v${esc(v)}</span>
            </div>
            <p style="font-size:12px;color:#a1a1aa;margin:0">${esc(desc)}</p>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <div style="background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:5px 10px;font-size:12px;display:flex;align-items:center;gap:8px">
                <code style="font-size:11px">npm i ${esc(d.name)}</code>
                <button onclick="navigator.clipboard.writeText('npm install ${d.name}')" style="background:transparent;border:none;color:#7c3aed;cursor:pointer;font-size:11px">Copy</button>
              </div>
              <a href="${esc(homepage)}" target="_blank" style="font-size:11px;color:#7c3aed">Docs →</a>
            </div>
          </div>`;
      } else {
        const d = await fetch(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`).then(r => r.json());
        const v = d.info?.version || '?', desc = d.info?.summary || '';
        out.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:700;color:#c4b5fd">${esc(name)}</span>
              <span style="font-size:11px;color:#86efac;background:rgba(16,185,129,.1);padding:1px 7px;border-radius:9999px">v${esc(v)}</span>
            </div>
            <p style="font-size:12px;color:#a1a1aa;margin:0">${esc(desc)}</p>
            <div style="background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:5px 10px;font-size:12px;display:inline-flex;align-items:center;gap:8px">
              <code style="font-size:11px">pip install ${esc(name)}</code>
              <button onclick="navigator.clipboard.writeText('pip install ${name}')" style="background:transparent;border:none;color:#7c3aed;cursor:pointer;font-size:11px">Copy</button>
            </div>
          </div>`;
      }
    } catch { out.innerHTML = '<span style="color:#f87171">Error fetching package.</span>'; }
  }
  $('btn-pkg-search')?.addEventListener('click', search);
  $('pkg-name')?.addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
}

// ── Snippets ──────────────────────────────────────────
function getSnippets() { try { return JSON.parse(localStorage.getItem('snippets')) || []; } catch { return []; } }
function saveSnippets(s) { localStorage.setItem('snippets', JSON.stringify(s)); }

function initSnippets() {
  renderSnippets();
  $('btn-add-snippet')?.addEventListener('click', () => {
    const title = prompt('Snippet title:'); if (!title) return;
    const lang  = prompt('Language (js/py/bash/etc):') || '';
    const code  = prompt('Code:'); if (!code) return;
    const s = getSnippets();
    s.push({ id: Date.now() + '', title, lang, code, created: new Date().toLocaleDateString() });
    saveSnippets(s); renderSnippets();
  });
}

function renderSnippets() {
  const list = $('snippets-list'); if (!list) return;
  const snips = getSnippets();
  if (!snips.length) { list.innerHTML = '<p style="font-size:12px;color:#52525b">No snippets yet. Click + Add Snippet.</p>'; return; }
  list.innerHTML = '';
  snips.forEach((s, i) => {
    const card = document.createElement('div');
    card.style.cssText = 'border:1px solid rgba(255,255,255,.07);border-radius:10px;overflow:hidden';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:rgba(255,255,255,.03)';
    const left = document.createElement('div'); left.style.cssText = 'display:flex;align-items:center;gap:8px';
    const t = document.createElement('span'); t.style.cssText = 'font-size:13px;font-weight:600;color:#d4d4d8'; t.textContent = s.title;
    if (s.lang) {
      const lg = document.createElement('span'); lg.style.cssText = 'font-size:10px;color:#71717a;font-family:"JetBrains Mono",monospace;background:rgba(255,255,255,.05);padding:1px 6px;border-radius:4px'; lg.textContent = s.lang;
      left.appendChild(lg);
    }
    left.prepend(t);
    const btns = document.createElement('div'); btns.style.cssText = 'display:flex;gap:6px';
    const cp = document.createElement('button'); cp.className = 'btn btn-s'; cp.style.cssText = 'font-size:10px;padding:3px 8px'; cp.textContent = 'Copy';
    cp.addEventListener('click', () => { navigator.clipboard.writeText(s.code); cp.textContent = 'Copied!'; setTimeout(() => cp.textContent = 'Copy', 1500); });
    const dl = document.createElement('button'); dl.className = 'btn btn-d'; dl.style.cssText = 'font-size:10px;padding:3px 8px'; dl.textContent = 'Del';
    dl.addEventListener('click', () => { const snips = getSnippets(); snips.splice(i, 1); saveSnippets(snips); renderSnippets(); });
    btns.appendChild(cp); btns.appendChild(dl);
    hdr.appendChild(left); hdr.appendChild(btns);
    const pre = document.createElement('div'); pre.className = 'code-block';
    pre.style.cssText = 'border-radius:0;border:none;border-top:1px solid rgba(255,255,255,.06);max-height:150px;overflow-y:auto';
    pre.textContent = s.code;
    card.appendChild(hdr); card.appendChild(pre); list.appendChild(card);
  });
}

// ── Clipboard UI ──────────────────────────────────────
function initClipboardUI() {
  renderClipboard();
  $('btn-clip-clear')?.addEventListener('click', () => {
    if (!confirm('Clear clipboard history?')) return;
    localStorage.removeItem('clipHist'); renderClipboard();
  });
}

function renderClipboard() {
  const list = $('clipboard-list'); if (!list) return;
  const hist = JSON.parse(localStorage.getItem('clipHist') || '[]');
  if (!hist.length) { list.innerHTML = '<p style="font-size:12px;color:#52525b">Nothing yet. Copy text on any page and it appears here.</p>'; return; }
  list.innerHTML = '';
  hist.forEach((text, i) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)';
    const preview = document.createElement('span');
    preview.style.cssText = 'flex:1;font-size:12px;color:#a1a1aa;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:"JetBrains Mono",monospace';
    preview.textContent = text.slice(0, 100) + (text.length > 100 ? '…' : '');
    const cp = document.createElement('button'); cp.className = 'btn btn-s'; cp.style.cssText = 'font-size:10px;padding:3px 8px;flex-shrink:0'; cp.textContent = 'Copy';
    cp.addEventListener('click', () => { navigator.clipboard.writeText(text); cp.textContent = '✓'; setTimeout(() => cp.textContent = 'Copy', 1500); });
    row.appendChild(preview); row.appendChild(cp); list.appendChild(row);
  });
}

// ── JSON Tool ─────────────────────────────────────────
function initJSONTool() {
  function showOutput(text, color = '#86efac') {
    const out = $('json-output'); if (!out) return;
    out.style.display = 'block'; out.style.color = color; out.textContent = text;
  }
  $('btn-json-fmt')?.addEventListener('click', () => {
    try { showOutput(JSON.stringify(JSON.parse($('json-input')?.value || ''), null, 2)); }
    catch (e) { showOutput('Invalid JSON: ' + e.message, '#f87171'); }
  });
  $('btn-json-min')?.addEventListener('click', () => {
    try { showOutput(JSON.stringify(JSON.parse($('json-input')?.value || ''))); }
    catch (e) { showOutput('Invalid JSON: ' + e.message, '#f87171'); }
  });
  $('btn-json-query')?.addEventListener('click', () => {
    const q = $('json-query')?.value.trim();
    if (!q) return;
    try {
      const data = JSON.parse($('json-input')?.value || '');
      const result = q.split('.').reduce((o, k) => {
        if (o === null || o === undefined) return undefined;
        const m = k.match(/^(.+?)\[(\d+)\]$/);
        return m ? o[m[1]]?.[parseInt(m[2])] : o[k];
      }, data);
      showOutput(JSON.stringify(result, null, 2));
    } catch (e) { showOutput('Query error: ' + e.message, '#f87171'); }
  });
}

// ── Encoders ──────────────────────────────────────────
let encMode = 'base64e';
function initEncoders() {
  qsa('.enc-btn').forEach(b => {
    b.addEventListener('click', () => {
      qsa('.enc-btn').forEach(x => { x.classList.remove('active'); x.style.borderColor = ''; x.style.color = ''; x.style.background = ''; });
      b.classList.add('active'); b.style.cssText += 'border-color:rgba(167,139,250,.5);color:#c4b5fd;background:rgba(124,58,237,.1)';
      encMode = b.dataset.mode;
    });
  });
  $('btn-enc-go')?.addEventListener('click', async () => {
    const inp = $('enc-input')?.value || '', out = $('enc-output');
    if (!out) return;
    try {
      if (encMode === 'base64e') out.value = btoa(unescape(encodeURIComponent(inp)));
      else if (encMode === 'base64d') out.value = decodeURIComponent(escape(atob(inp)));
      else if (encMode === 'urle')   out.value = encodeURIComponent(inp);
      else if (encMode === 'urld')   out.value = decodeURIComponent(inp);
      else if (encMode === 'jwt') {
        const parts = inp.split('.');
        if (parts.length !== 3) { out.value = 'Invalid JWT (need 3 parts)'; return; }
        const dec = p => JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
        out.value = JSON.stringify({ header: dec(parts[0]), payload: dec(parts[1]) }, null, 2);
      }
      else if (encMode === 'hash') {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inp));
        out.value = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { out.value = 'Error: ' + e.message; }
  });
  $('btn-enc-copy')?.addEventListener('click', () => {
    const v = $('enc-output')?.value;
    if (v) navigator.clipboard.writeText(v);
  });
}

// ── Cron Builder ─────────────────────────────────────
function initCronBuilder() {
  function explain() {
    const expr = $('cron-input')?.value.trim(); if (!expr) return;
    bgMsg({ type: 'AI_CALL', system: 'Explain this cron expression in plain English. Be concise (1-2 sentences max). Start with "Runs".', user: `Cron: ${expr}` }, res => {
      const el = $('cron-result'); if (!el) return;
      el.textContent = res?.text || localCronExplain(expr);
    });
  }
  $('btn-cron')?.addEventListener('click', explain);
  $('cron-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') explain(); });
}

function localCronExplain(expr) {
  const [min, hr, dom, mon, dow] = expr.split(' ');
  if (!dow) return 'Invalid cron expression.';
  if (min === '*' && hr === '*') return 'Runs every minute.';
  if (min?.startsWith('*/') && hr === '*') return `Runs every ${min.slice(2)} minutes.`;
  if (dom === '*' && mon === '*' && dow === '*') return `Runs daily at ${hr?.padStart(2,'0')}:${min?.padStart(2,'0')}.`;
  return 'Custom schedule — add API key for AI explanation.';
}

// ── DNS Lookup ────────────────────────────────────────
function initDNSLookup() {
  async function lookup() {
    const domain = $('dns-input')?.value.trim(); if (!domain) return;
    const res = $('dns-result'); if (!res) return;
    res.innerHTML = '<span style="color:#52525b">Looking up…</span>';
    try {
      const [a, aaaa, mx, txt, ns] = await Promise.all([
        fetch(`https://dns.google/resolve?name=${domain}&type=A`).then(r => r.json()),
        fetch(`https://dns.google/resolve?name=${domain}&type=AAAA`).then(r => r.json()),
        fetch(`https://dns.google/resolve?name=${domain}&type=MX`).then(r => r.json()),
        fetch(`https://dns.google/resolve?name=${domain}&type=TXT`).then(r => r.json()),
        fetch(`https://dns.google/resolve?name=${domain}&type=NS`).then(r => r.json()),
      ]);
      const fmt = (type, records) => {
        if (!records?.length) return '';
        return `<div style="margin-bottom:10px">
          <p style="font-size:10px;color:#52525b;text-transform:uppercase;letter-spacing:.1em;margin:0 0 5px">${type}</p>
          ${records.map(r => `<div class="code-block" style="font-size:11px;padding:4px 10px;margin-bottom:3px;color:#d4d4d8">${r.data || r.value || JSON.stringify(r)}</div>`).join('')}
        </div>`;
      };
      res.innerHTML = fmt('A', a.Answer) + fmt('AAAA', aaaa.Answer) + fmt('MX', mx.Answer) + fmt('NS', ns.Answer) + fmt('TXT', txt.Answer) || '<p style="font-size:12px;color:#52525b">No records found.</p>';
    } catch { res.innerHTML = '<span style="color:#f87171">Lookup failed. Check the domain and try again.</span>'; }
  }
  $('btn-dns')?.addEventListener('click', lookup);
  $('dns-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') lookup(); });
}

// ── Regex Builder ─────────────────────────────────────
function initRegexBuilder() {
  $('btn-regex')?.addEventListener('click', () => {
    const desc = $('regex-desc')?.value.trim(); if (!desc) return;
    const res = $('regex-result'); if (res) res.style.display = 'none';
    bgMsg({ type: 'AI_CALL', system: 'Generate a regex pattern. Return ONLY JSON (no markdown): {"pattern":"...","flags":"gi","explanation":"one sentence"}', user: desc }, res => {
      if (!res?.text) return;
      try {
        const j = JSON.parse(res.text.replace(/```json?|```/g, '').trim());
        const pat = $('regex-pattern'), exp = $('regex-explain'), rres = $('regex-result');
        if (pat) pat.textContent = `/${j.pattern}/${j.flags || 'gi'}`;
        if (exp) exp.textContent = j.explanation || '';
        if (rres) rres.style.display = 'block';
        const testBtn = $('btn-regex-test');
        if (testBtn) { testBtn.dataset.pattern = j.pattern; testBtn.dataset.flags = j.flags || 'gi'; }
      } catch {
        const pat = $('regex-pattern'), rres = $('regex-result');
        if (pat) pat.textContent = res.text;
        if (rres) rres.style.display = 'block';
      }
    });
  });
  $('btn-regex-test')?.addEventListener('click', () => {
    const test = $('regex-test')?.value;
    const btn = $('btn-regex-test');
    const pattern = btn?.dataset.pattern, flags = btn?.dataset.flags;
    if (!test || !pattern) return;
    try {
      const re = new RegExp(pattern, flags);
      const matches = test.match(re);
      const el = $('regex-test-result');
      if (el) { el.textContent = matches ? `✅ Matched: ${matches.slice(0,5).join(', ')}` : '❌ No match'; el.style.color = matches ? '#86efac' : '#f87171'; }
    } catch (e) {
      const el = $('regex-test-result'); if (el) { el.textContent = 'Invalid: ' + e.message; el.style.color = '#f87171'; }
    }
  });
}

// ── Network Inspector ─────────────────────────────────
function initNetInspector() {
  const el = $('net-log'); if (!el) return;
  let autoRefresh = null;
  function refresh() {
    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
      const tabId = tabs?.[0]?.id;
      bgMsg({ type: 'GET_TAB_REQUESTS', tabId }, res => {
        const reqs = res?.requests || [];
        if (!reqs.length) { el.innerHTML = '<p style="font-size:12px;color:#52525b">No requests captured yet. Browse a page and refresh.</p>'; return; }
        el.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <span style="font-size:12px;color:#52525b">${reqs.length} requests</span>
            <div style="display:flex;gap:8px">
              <input id="net-filter-inspector" placeholder="Filter by URL…" style="font-size:12px;width:200px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:4px 10px;color:#e5e1e7;outline:none"/>
            </div>
          </div>
          <div style="max-height:300px;overflow-y:auto;border:1px solid rgba(255,255,255,.07);border-radius:8px">
            <table style="width:100%;border-collapse:collapse;font-size:11px;font-family:'JetBrains Mono',monospace">
              <thead><tr style="border-bottom:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03)">
                <th style="padding:6px 10px;text-align:left;color:#52525b;font-weight:600">Status</th>
                <th style="padding:6px 10px;text-align:left;color:#52525b;font-weight:600">Method</th>
                <th style="padding:6px 10px;text-align:left;color:#52525b;font-weight:600">Type</th>
                <th style="padding:6px 10px;text-align:left;color:#52525b;font-weight:600">URL</th>
              </tr></thead>
              <tbody id="net-rows"></tbody>
            </table>
          </div>`;
        function renderRows(filter = '') {
          const tbody = document.getElementById('net-rows'); if (!tbody) return;
          tbody.innerHTML = '';
          reqs.filter(r => !filter || r.url.includes(filter)).slice(-50).reverse().forEach(r => {
            const tr = document.createElement('tr');
            tr.style.cssText = 'border-bottom:1px solid rgba(255,255,255,.04);transition:background .1s;cursor:default';
            tr.addEventListener('mouseenter', () => tr.style.background = 'rgba(255,255,255,.03)');
            tr.addEventListener('mouseleave', () => tr.style.background = '');
            const statusColor = r.status >= 200 && r.status < 300 ? '#86efac' : r.status === 0 ? '#71717a' : r.status < 400 ? '#fde047' : '#f87171';
            tr.innerHTML = `
              <td style="padding:5px 10px;color:${statusColor}">${r.status || '—'}</td>
              <td style="padding:5px 10px;color:#93c5fd">${r.method || 'GET'}</td>
              <td style="padding:5px 10px;color:#71717a">${r.type || '—'}</td>
              <td style="padding:5px 10px;color:#a1a1aa;max-width:400px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${r.url}">${r.url}</td>`;
            tbody.appendChild(tr);
          });
        }
        renderRows();
        document.getElementById('net-filter-inspector')?.addEventListener('input', e => renderRows(e.target.value));
      });
    });
  }
  $('btn-net-refresh')?.addEventListener('click', refresh);
  $('btn-net-auto')?.addEventListener('click', function() {
    if (autoRefresh) { clearInterval(autoRefresh); autoRefresh = null; this.textContent = 'Auto'; this.classList.remove('btn-p'); this.classList.add('btn-s'); }
    else { autoRefresh = setInterval(refresh, 2000); this.textContent = 'Stop'; this.classList.add('btn-p'); this.classList.remove('btn-s'); refresh(); }
  });
  $('btn-net-clear')?.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
      bgMsg({ type: 'CLEAR_TAB_REQUESTS', tabId: tabs?.[0]?.id }, () => refresh());
    });
  });
  $('btn-net-copy')?.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
      bgMsg({ type: 'GET_TAB_REQUESTS', tabId: tabs?.[0]?.id }, res => {
        const reqs = res?.requests || [];
        const text = reqs.map(r => `${r.status} ${r.method} ${r.type} ${r.url}`).join('\n');
        navigator.clipboard.writeText(text);
        const btn = $('btn-net-copy'); if (btn) { btn.textContent = 'Copied!'; setTimeout(() => btn.textContent = 'Copy', 1500); }
      });
    });
  });
  refresh();
}

// ── Website Uptime Tracker ────────────────────────────
function initUptimeTracker() {
  const el = $('websites-list'); if (!el) return;
  
  // Load saved websites
  const websites = JSON.parse(localStorage.getItem('trackedWebsites') || '[]');
  
  // Add website handler
  $('btn-add-website')?.addEventListener('click', () => {
    const url = $('website-url')?.value.trim();
    const name = $('website-name')?.value.trim() || url;
    if (!url) return;
    
    const normalizedUrl = url.startsWith('http') ? url : `https://${url}`;
    websites.push({ url: normalizedUrl, name, added: Date.now() });
    localStorage.setItem('trackedWebsites', JSON.stringify(websites));
    const urlInp = $('website-url'), nameInp = $('website-name');
    if (urlInp) urlInp.value = ''; if (nameInp) nameInp.value = '';
    renderWebsites();
  });
  
  $('website-url')?.addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-add-website')?.click(); });
  
  renderWebsites();
}

async function renderWebsites() {
  const el = $('websites-list'); if (!el) return;
  const websites = JSON.parse(localStorage.getItem('trackedWebsites') || '[]');
  
  if (!websites.length) {
    el.innerHTML = '<p style="font-size:12px;color:#52525b">Add websites to track their uptime.</p>';
    return;
  }
  
  el.innerHTML = '';
  for (const site of websites) {
    const card = document.createElement('div');
    card.style.cssText = 'padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)';
    
    // Check uptime
    const statusEl = document.createElement('div');
    statusEl.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:8px';
    
    const dot = document.createElement('div');
    dot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:#52525b';
    dot.textContent = '';
    
    const nameEl = document.createElement('span');
    nameEl.style.cssText = 'font-size:13px;font-weight:600;color:#d4d4d8;flex:1';
    nameEl.textContent = site.name;
    
    const removeBtn = document.createElement('button');
    removeBtn.textContent = '×';
    removeBtn.style.cssText = 'background:transparent;border:none;color:#52525b;cursor:pointer;font-size:15px;padding:0;line-height:1';
    removeBtn.addEventListener('click', () => {
      const sites = JSON.parse(localStorage.getItem('trackedWebsites') || '[]');
      const idx = sites.findIndex(s => s.url === site.url);
      if (idx >= 0) { sites.splice(idx, 1); localStorage.setItem('trackedWebsites', JSON.stringify(sites)); }
      renderWebsites();
    });
    
    statusEl.appendChild(dot); statusEl.appendChild(nameEl); statusEl.appendChild(removeBtn);
    
    const urlEl = document.createElement('a');
    urlEl.href = site.url; urlEl.target = '_blank';
    urlEl.style.cssText = 'font-size:11px;color:#7c3aed;text-decoration:none;display:block;margin-bottom:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    urlEl.textContent = site.url;
    
    const checkBtn = document.createElement('button');
    checkBtn.textContent = 'Check Now';
    checkBtn.className = 'btn btn-s';
    checkBtn.style.cssText = 'font-size:10px;padding:4px 10px';
    checkBtn.addEventListener('click', async () => {
      checkBtn.textContent = 'Checking…';
      checkBtn.disabled = true;
      const result = await checkWebsite(site.url);
      dot.style.background = result.up ? '#22c55e' : '#ef4444';
      const statusText = document.createElement('span');
      statusText.style.cssText = `font-size:10px;color:${result.up ? '#86efac' : '#f87171'}`;
      statusText.textContent = result.up ? `Online (${result.time}ms)` : `Offline`;
      // Remove old status if exists
      const oldStatus = card.querySelector('.uptime-status');
      if (oldStatus) oldStatus.remove();
      statusText.className = 'uptime-status';
      card.appendChild(statusText);
      checkBtn.textContent = 'Check Now';
      checkBtn.disabled = false;
    });
    
    card.appendChild(statusEl); card.appendChild(urlEl); card.appendChild(checkBtn);
    el.appendChild(card);
    
    // Auto-check on load
    checkBtn.click();
  }
}

async function checkWebsite(url) {
  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
    clearTimeout(timeout);
    return { up: true, time: Date.now() - start };
  } catch {
    clearTimeout(timeout);
    return { up: false, time: Date.now() - start };
  }
}

// ═══════════════════════════════════════════════════════
//  FOCUS PANEL
// ═══════════════════════════════════════════════════════
let focusInited = false;
function initFocusPanel() {
  if (focusInited) return; focusInited = true;
  safe(initPomodoro,  'pomo');
  safe(initFocusMode, 'focus');
  safe(initGoals,     'goals');
  safe(initHabits,    'habits');
  safe(initSounds,    'sounds');
}

// ── Pomodoro ─────────────────────────────────────────
// FIX: CIRC was mangled to "2" — corrected to proper value
const POMO_CIRC = 2 * Math.PI * 55; // ≈ 345.58
let pomoRunning = false, pomoEnd = 0, pomoTotal = 0, pomoTimer = null;

function initPomodoro() {
  store.get(['pomodoroRunning', 'pomodoroEnd', 'pomodoroTotal'], d => {
    if (d.pomodoroRunning && d.pomodoroEnd > Date.now()) {
      pomoRunning = true;
      pomoEnd = d.pomodoroEnd;
      pomoTotal = d.pomodoroTotal || 25 * 60000; // Restore saved total duration
      const btn = $('btn-pomo'); if (btn) btn.textContent = '⏸ Pause';
      const lbl = $('pomo-lbl'); if (lbl) lbl.textContent = 'Focus';
      clearInterval(pomoTimer);
      pomoTimer = setInterval(tickPomo, 1000); tickPomo();
    }
  });

  $('btn-pomo')?.addEventListener('click', () => {
    if (!pomoRunning) {
      const mins = parseInt($('pomo-dur')?.value) || 25;
      pomoTotal = mins * 60000;
      bgMsg({ type: 'START_POMODORO', minutes: mins }, res => {
        if (!res?.ok) return;
        pomoEnd = res.end; pomoRunning = true;
        const btn = $('btn-pomo'); if (btn) btn.textContent = '⏸ Pause';
        const lbl = $('pomo-lbl'); if (lbl) lbl.textContent = 'Focus';
        clearInterval(pomoTimer);
        pomoTimer = setInterval(tickPomo, 1000); tickPomo();
      });
    } else {
      clearInterval(pomoTimer); pomoRunning = false;
      bgMsg({ type: 'STOP_POMODORO' });
      const btn = $('btn-pomo'); if (btn) btn.textContent = '▶ Resume';
    }
  });

  $('btn-pomo-reset')?.addEventListener('click', () => {
    clearInterval(pomoTimer); pomoRunning = false; pomoEnd = 0; pomoTotal = 0;
    bgMsg({ type: 'STOP_POMODORO' });
    const dur = $('pomo-dur')?.value || '25';
    const t = $('pomo-time'); if (t) t.textContent = `${dur}:00`;
    const lbl = $('pomo-lbl'); if (lbl) lbl.textContent = 'Ready';
    const btn = $('btn-pomo'); if (btn) btn.textContent = '▶ Start';
    const arc = $('pomo-arc'); if (arc) arc.style.strokeDashoffset = POMO_CIRC;
  });

  $('pomo-dur')?.addEventListener('change', e => {
    if (!pomoRunning) { const t = $('pomo-time'); if (t) t.textContent = `${e.target.value}:00`; }
  });
}

function tickPomo() {
  const rem = Math.max(0, pomoEnd - Date.now());
  const m = Math.floor(rem / 60000), s = Math.floor((rem % 60000) / 1000);
  const t = $('pomo-time'); if (t) t.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  const arc = $('pomo-arc');
  if (arc) {
    const pct = pomoTotal > 0 ? (1 - rem / pomoTotal) : 0;
    arc.style.strokeDashoffset = POMO_CIRC * (1 - pct);
  }
  if (rem <= 0) {
    clearInterval(pomoTimer); pomoRunning = false;
    const lbl = $('pomo-lbl'); if (lbl) lbl.textContent = 'Done! 🎉';
    const btn = $('btn-pomo'); if (btn) btn.textContent = '▶ Start';
    store.set({ pomodoroRunning: false, pomodoroEnd: 0 });
    const completedMins = Math.round(pomoTotal / 60000);
    if (typeof window.recordPomodoroSession === 'function') window.recordPomodoroSession(completedMins);
  }
}

// ── Focus Mode ────────────────────────────────────────
function initFocusMode() {
  store.get(['focusActive', 'focusSites'], d => {
    const tog = $('tog-focus'); if (!tog) return;
    if (d.focusSites) { const fs = $('focus-sites'); if (fs) fs.value = (d.focusSites || []).join('\n'); }
    tog.checked = !!d.focusActive;
    updateFocusSt(!!d.focusActive);
  });
  
  // Debounce focus toggle to prevent rapid state changes
  // Add timeout fallback to prevent permanent lock if background script is unresponsive
  let focusToggleTimer = null;
  $('tog-focus')?.addEventListener('change', function() {
    // If a toggle operation is in progress, revert and ignore
    if (focusToggleTimer) {
      this.checked = !this.checked;
      return;
    }

    const desiredState = this.checked;
    focusToggleTimer = setTimeout(() => { focusToggleTimer = null; }, 5000); // 5 second timeout

    if (desiredState) {
      const sites = ($('focus-sites')?.value || '').split('\n').map(s => s.trim()).filter(Boolean);
      if (!sites.length) {
        alert('Enter at least one site to block.');
        this.checked = false;
        clearTimeout(focusToggleTimer);
        focusToggleTimer = null;
        return;
      }
      const mins = parseInt($('focus-dur')?.value) || 0;
      bgMsg({ type: 'START_FOCUS', sites, minutes: mins }, res => {
        clearTimeout(focusToggleTimer);
        focusToggleTimer = null;
        if (res?.ok) {
          updateFocusSt(true);
        } else {
          const tog = $('tog-focus'); if (tog) tog.checked = false;
          updateFocusSt(false);
        }
      });
    } else {
      bgMsg({ type: 'END_FOCUS' }, () => {
        clearTimeout(focusToggleTimer);
        focusToggleTimer = null;
        updateFocusSt(false);
      });
    }
  });
}
function updateFocusSt(on) {
  const el = $('focus-status'); if (!el) return;
  el.textContent = on ? '🎯 Focus active — sites blocked' : 'Off';
  el.style.color = on ? '#7c3aed' : '#52525b';
}

// ── Goals ─────────────────────────────────────────────
function initGoals() {
  renderGoals();
  $('btn-add-goal')?.addEventListener('click', () => {
    const t = prompt('Goal for today:'); if (!t) return;
    const g = getGoals(); g.push({ text: t, done: false }); saveGoals(g); renderGoals();
  });
}
function todayStr() { return new Date().toDateString(); }
function getGoals() { try { const d = JSON.parse(localStorage.getItem('goals') || '{}'); return d.date === todayStr() ? (d.items || []) : []; } catch { return []; } }
function saveGoals(items) { localStorage.setItem('goals', JSON.stringify({ date: todayStr(), items })); }
function renderGoals() {
  const list = $('goals-list'); if (!list) return;
  const goals = getGoals();
  const done = goals.filter(g => g.done).length;
  const pct = $('goals-pct'); if (pct) pct.textContent = `${done} / ${goals.length}`;
  if (!goals.length) { list.innerHTML = '<p style="color:#52525b;font-size:12px">No goals yet — add one below.</p>'; return; }
  list.innerHTML = '';
  goals.forEach((g, i) => {
    const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)';
    const cb = document.createElement('div');
    cb.style.cssText = `width:17px;height:17px;border-radius:5px;border:2px solid ${g.done ? '#7c3aed' : 'rgba(255,255,255,.15)'};background:${g.done ? '#7c3aed' : 'transparent'};display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:all .15s`;
    if (g.done) { const t = document.createElement('span'); t.textContent = '✓'; t.style.cssText = 'color:white;font-size:10px;font-weight:700'; cb.appendChild(t); }
    cb.addEventListener('click', () => { const gs = getGoals(); gs[i].done = !gs[i].done; saveGoals(gs); renderGoals(); });
    const tx = document.createElement('span'); tx.style.cssText = `flex:1;font-size:13px;color:${g.done ? '#52525b' : '#d4d4d8'};${g.done ? 'text-decoration:line-through' : ''}`; tx.textContent = g.text;
    const del = document.createElement('button'); del.textContent = '×'; del.style.cssText = 'background:transparent;border:none;color:#52525b;cursor:pointer;font-size:15px;padding:0;line-height:1';
    del.addEventListener('click', () => { const gs = getGoals(); gs.splice(i, 1); saveGoals(gs); renderGoals(); });
    row.appendChild(cb); row.appendChild(tx); row.appendChild(del); list.appendChild(row);
  });
}

// ── Habits ────────────────────────────────────────────
function initHabits() {
  renderHabits();
  $('btn-add-habit')?.addEventListener('click', () => {
    const n = prompt('Habit name:'); if (!n) return;
    const hs = getHabits(); hs.push({ name: n, log: [] }); saveHabits(hs); renderHabits();
  });
}
function getHabits() { try { return JSON.parse(localStorage.getItem('habits')) || []; } catch { return []; } }
function saveHabits(h) { localStorage.setItem('habits', JSON.stringify(h)); }
function calcStreak(logArray) { const logSet = new Set(logArray); let s = 0, d = new Date(); while (logSet.has(d.toDateString())) { s++; d = new Date(d - 86400000); } return s; }
function renderHabits() {
  const list = $('habits-list'); if (!list) return;
  const habits = getHabits();
  if (!habits.length) { list.innerHTML = '<p style="color:#52525b;font-size:12px">No habits yet — add one above.</p>'; return; }
  list.innerHTML = '';
  habits.forEach((h, i) => {
    const today = todayStr(), logSet = new Set(h.log || []), done = logSet.has(today);
    const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)';
    const cb = document.createElement('div');
    cb.style.cssText = `width:20px;height:20px;border-radius:6px;border:2px solid ${done ? '#7c3aed' : 'rgba(255,255,255,.15)'};background:${done ? '#7c3aed' : 'transparent'};display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:all .2s`;
    if (done) { const t = document.createElement('span'); t.textContent = '✓'; t.style.cssText = 'color:white;font-size:11px;font-weight:700'; cb.appendChild(t); }
    cb.addEventListener('click', () => {
      const hs = getHabits(), log = hs[i].log || [];
      hs[i].log = logSet.has(today) ? log.filter(d => d !== today) : [...log, today];
      saveHabits(hs); renderHabits();
    });
    const info = document.createElement('div'); info.style.cssText = 'flex:1;min-width:0';
    const nm = document.createElement('p'); nm.style.cssText = 'font-size:13px;font-weight:600;color:#d4d4d8;margin:0'; nm.textContent = h.name;
    const st = document.createElement('p'); st.style.cssText = 'font-size:10px;color:#52525b;margin:2px 0 0'; st.textContent = `${calcStreak(h.log || [])} day streak`;
    info.appendChild(nm); info.appendChild(st);
    const heat = document.createElement('div'); heat.style.cssText = 'display:flex;gap:2px;flex-wrap:wrap;width:110px;flex-shrink:0';
    for (let d = 27; d >= 0; d--) {
      const dt = new Date(Date.now() - d * 86400000).toDateString();
      const cell = document.createElement('div'); cell.className = `heat ${logSet.has(dt) ? 'h3' : 'h0'}`; cell.title = dt;
      heat.appendChild(cell);
    }
    const del = document.createElement('button'); del.textContent = '×'; del.style.cssText = 'background:transparent;border:none;color:#52525b;cursor:pointer;font-size:15px;padding:0;line-height:1';
    del.addEventListener('click', () => { if (!confirm(`Delete "${h.name}"?`)) return; const hs = getHabits(); hs.splice(i, 1); saveHabits(hs); renderHabits(); });
    row.appendChild(cb); row.appendChild(info); row.appendChild(heat); row.appendChild(del); list.appendChild(row);
  });
}

// ── Sounds ────────────────────────────────────────────
let audioCtx = null, gainNode = null, activeNodes = [];

function initSounds() {
  qsa('.snd').forEach(btn => {
    btn.addEventListener('click', () => {
      const on = btn.classList.contains('on');
      qsa('.snd').forEach(b => b.classList.remove('on'));
      if (on) { stopSnd(); return; }
      btn.classList.add('on'); playSnd(btn.dataset.sound);
    });
  });
  $('vol')?.addEventListener('input', e => { if (gainNode) gainNode.gain.value = parseFloat(e.target.value); });
}

function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function stopSnd() {
  activeNodes.forEach(node => { try { node.stop?.(); node.disconnect(); } catch {} });
  activeNodes = [];
}

function makeNoise(ctx, duration, type) {
  const sr = ctx.sampleRate, len = sr * duration;
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,li=0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { li=(li+w*0.02)/1.02; d[i]=li*3.5; }
      else if (type === 'pink') { b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;d[i]=(b0+b1+b2+b3+b4+b5+b5+w*.5362)*.11; }
      else d[i] = w;
    }
  }
  return buf;
}

function playSnd(type) {
  stopSnd();
  const ctx = getCtx();
  gainNode = ctx.createGain();
  gainNode.gain.value = parseFloat($('vol')?.value) || 0.5;
  gainNode.connect(ctx.destination);

  if (type === 'rain') {
    // Layer 1: Deep rumble
    const s1=ctx.createBufferSource(); s1.buffer=makeNoise(ctx,4,'brown'); s1.loop=true;
    const f1=ctx.createBiquadFilter(); f1.type='lowpass'; f1.frequency.value=350;
    const g1=ctx.createGain(); g1.gain.value=0.4;
    s1.connect(f1); f1.connect(g1); g1.connect(gainNode); s1.start(); activeNodes.push(s1);
    // Layer 2: Mid rain with LFO
    const s2=ctx.createBufferSource(); s2.buffer=makeNoise(ctx,4,'white'); s2.loop=true;
    const f2=ctx.createBiquadFilter(); f2.type='bandpass'; f2.frequency.value=700; f2.Q.value=0.3;
    const lfo=ctx.createOscillator(); lfo.frequency.value=0.12;
    const lg=ctx.createGain(); lg.gain.value=250;
    lfo.connect(lg); lg.connect(f2.frequency); lfo.start();
    const g2=ctx.createGain(); g2.gain.value=0.45;
    s2.connect(f2); f2.connect(g2); g2.connect(gainNode); s2.start(); activeNodes.push(s2,lfo);
    // Layer 3: High hiss
    const s3=ctx.createBufferSource(); s3.buffer=makeNoise(ctx,4,'white'); s3.loop=true;
    const f3=ctx.createBiquadFilter(); f3.type='highpass'; f3.frequency.value=3500;
    const g3=ctx.createGain(); g3.gain.value=0.1;
    s3.connect(f3); f3.connect(g3); g3.connect(gainNode); s3.start(); activeNodes.push(s3);
    // Layer 4: Random drops
    const drops=()=>{
      if(!activeNodes.length) return;
      const db=ctx.createBuffer(1,ctx.sampleRate*0.06,ctx.sampleRate),dd=db.getChannelData(0);
      for(let i=0;i<dd.length;i++) dd[i]=(Math.random()*2-1)*Math.exp(-i/(ctx.sampleRate*0.006));
      const ds=ctx.createBufferSource(); ds.buffer=db;
      const df=ctx.createBiquadFilter(); df.type='bandpass'; df.frequency.value=1500+Math.random()*4000; df.Q.value=0.8;
      const dg=ctx.createGain(); dg.gain.value=0.06+Math.random()*0.06;
      ds.connect(df); df.connect(dg); dg.connect(gainNode); ds.start();
      setTimeout(()=>{try{ds.disconnect();dg.disconnect();df.disconnect();}catch{}},120);
      setTimeout(drops, 40+Math.random()*180);
    }; drops();
  } else if (type === 'forest') {
    // Wind
    const s1=ctx.createBufferSource(); s1.buffer=makeNoise(ctx,5,'brown'); s1.loop=true;
    const f1=ctx.createBiquadFilter(); f1.type='lowpass'; f1.frequency.value=280;
    const lfo=ctx.createOscillator(); lfo.frequency.value=0.07; const lg=ctx.createGain(); lg.gain.value=130;
    lfo.connect(lg); lg.connect(f1.frequency); lfo.start();
    const g1=ctx.createGain(); g1.gain.value=0.45;
    s1.connect(f1); f1.connect(g1); g1.connect(gainNode); s1.start(); activeNodes.push(s1,lfo);
    // Birds
    const chirp=()=>{
      if(!activeNodes.length) return;
      const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=2200+Math.random()*1800;
      const g=ctx.createGain(); g.gain.setValueAtTime(0,ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.04,ctx.currentTime+0.02);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.18);
      o.connect(g); g.connect(gainNode); o.start(); o.stop(ctx.currentTime+0.25);
      setTimeout(chirp, 1500+Math.random()*6000);
    }; chirp();
  } else {
    const buf = makeNoise(ctx, 4, type === 'white' ? 'white' : 'brown');
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    src.connect(gainNode); src.start(); activeNodes.push(src);
  }
}

// ── Custom Background Music (IndexedDB) ──────────────
const MUSIC_DB = 'cw-music-db';
const MUSIC_STORE = 'tracks';
const MUSIC_DB_VERSION = 1;

function openMusicDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(MUSIC_DB, MUSIC_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MUSIC_STORE)) {
        db.createObjectStore(MUSIC_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveTrack(file) {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const tx = db.transaction(MUSIC_STORE, 'readwrite');
      const store = tx.objectStore(MUSIC_STORE);
      const track = {
        id: Date.now().toString(),
        name: file.name.replace(/\.[^/.]+$/, ''),
        size: (file.size / 1048576).toFixed(1),
        type: file.type,
        data: reader.result,
        addedAt: Date.now()
      };
      store.put(track);
      tx.oncomplete = () => resolve(track);
      tx.onerror = () => reject(tx.error);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function loadAllTracks() {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MUSIC_STORE, 'readonly');
    const store = tx.objectStore(MUSIC_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteTrack(id) {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MUSIC_STORE, 'readwrite');
    const store = tx.objectStore(MUSIC_STORE);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

let customAudioEl = null;
let currentCustomTrackId = null;

async function renderCustomMusicList() {
  const list = $('custom-music-list');
  if (!list) return;
  const tracks = await loadAllTracks();
  
  if (!tracks.length) {
    list.innerHTML = '<p style="font-size:11px;color:#3a3840">No custom tracks yet. Upload audio files to get started.</p>';
    return;
  }
  
  list.innerHTML = '';
  tracks.forEach(track => {
    const row = document.createElement('div');
    row.style.cssText = `display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid ${currentCustomTrackId === track.id ? 'rgba(124,58,237,.3)' : 'rgba(255,255,255,.06)'};transition:all .15s`;
    if (currentCustomTrackId === track.id) row.style.background = 'rgba(124,58,237,.1)';
    
    const isPlaying = currentCustomTrackId === track.id && customAudioEl && !customAudioEl.paused;
    const icon = isPlaying ? '⏸️' : '▶️';
    
    row.innerHTML = `
      <button class="custom-play-btn" data-id="${track.id}" style="background:transparent;border:none;cursor:pointer;font-size:14px;padding:0;flex-shrink:0">${icon}</button>
      <div style="flex:1;min-width:0">
        <div style="font-size:11px;color:#d4d4d8;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${track.name}</div>
        <div style="font-size:9px;color:#3a3840">${track.size} MB · ${track.type?.split('/')[1]?.toUpperCase() || 'AUDIO'}</div>
      </div>
      <button class="custom-del-btn" data-id="${track.id}" style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:13px;padding:0;flex-shrink:0" title="Delete">🗑️</button>
    `;
    list.appendChild(row);
  });
  
  list.querySelectorAll('.custom-play-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      if (currentCustomTrackId === id && customAudioEl && !customAudioEl.paused) {
        customAudioEl.pause();
      } else {
        await playCustomTrack(id);
      }
      renderCustomMusicList();
    });
  });
  
  list.querySelectorAll('.custom-del-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      if (currentCustomTrackId === id) stopCustomTrack();
      await deleteTrack(id);
      renderCustomMusicList();
    });
  });
}

async function playCustomTrack(id) {
  stopCustomTrack();
  const tracks = await loadAllTracks();
  const track = tracks.find(t => t.id === id);
  if (!track) return;
  
  customAudioEl = new Audio();
  customAudioEl.src = track.data;
  customAudioEl.loop = true;
  customAudioEl.volume = parseFloat($('vol')?.value) || 0.5;
  currentCustomTrackId = id;
  
  try {
    await customAudioEl.play();
    renderCustomMusicList();
  } catch (e) {
    console.warn('[CW] Custom track playback failed:', e);
    currentCustomTrackId = null;
  }
}

function stopCustomTrack() {
  if (customAudioEl) {
    customAudioEl.pause();
    customAudioEl.src = '';
    customAudioEl = null;
  }
  currentCustomTrackId = null;
}

// Volume sync for custom tracks
const origVolHandler = $('vol')?.oninput;
$('vol')?.addEventListener('input', e => {
  const vol = parseFloat(e.target.value);
  if (gainNode) gainNode.gain.value = vol;
  if (customAudioEl) customAudioEl.volume = vol;
});

// File upload handler
$('music-upload')?.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files);
  if (!files.length) return;
  
  const maxSize = 50 * 1048576;
  const validTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/flac', 'audio/webm'];
  
  for (const file of files) {
    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i)) {
      alert(`"${file.name}" is not a supported audio format.`);
      continue;
    }
    if (file.size > maxSize) {
      alert(`"${file.name}" exceeds the 50MB limit.`);
      continue;
    }
    try {
      await saveTrack(file);
      renderCustomMusicList();
    } catch (err) {
      console.error('[CW] Failed to save track:', err);
      alert(`Failed to save "${file.name}". Storage may be full.`);
    }
  }
  e.target.value = '';
});

// Stop custom music when switching to ambient sounds
const origStopSnd = stopSnd;
stopSnd = function() {
  stopCustomTrack();
  origStopSnd();
};

// Init custom music list on first focus panel visit
const origInitSounds = initSounds;
initSounds = function() {
  origInitSounds();
  renderCustomMusicList();
};

// ═══════════════════════════════════════════════════════
//  GITHUB PANEL
// ═══════════════════════════════════════════════════════
let ghInited = false, ghToken = null;

function initGitHub() {
  if (ghInited) return; ghInited = true;
  store.get('ghToken', d => {
    if (d.ghToken) { ghToken = d.ghToken; $('gh-token-input').placeholder = 'Token saved ✓'; loadGitHub(); }
  });
  $('btn-gh-connect')?.addEventListener('click', () => {
    const tok = $('gh-token-input')?.value.trim(); if (!tok) return;
    ghToken = tok;
    store.set({ ghToken: tok }, () => {
      const inp = $('gh-token-input'); if (inp) { inp.placeholder = 'Token saved ✓'; inp.value = ''; }
      loadGitHub();
    });
  });
  initRepoMonitor();
}

async function ghFetch(path) {
  if (!ghToken) throw new Error('No GitHub token');
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { 'Authorization': `token ${ghToken}`, 'Accept': 'application/vnd.github.v3+json' }
  });
  if (res.status === 401) throw new Error('Invalid token — check permissions');
  if (res.status === 403) throw new Error('Rate limited — wait a moment');
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  return res.json();
}

async function loadGitHub() {
  const statusEl = $('gh-status'); if (statusEl) { statusEl.textContent = 'Connecting…'; statusEl.style.color = '#52525b'; }
  try {
    const user = await ghFetch('/user');
    if (statusEl) { statusEl.textContent = `✓ @${user.login} · ${user.public_repos} public repos · ${user.followers} followers`; statusEl.style.color = '#86efac'; }
    // Load in parallel
    await Promise.all([
      loadContributions(user.login),
      loadPRs(user.login),
      loadCommits(user.login),
    ]);
  } catch (e) {
    if (statusEl) { statusEl.textContent = `Error: ${e.message}`; statusEl.style.color = '#f87171'; }
  }
}

async function loadContributions(login) {
  const wrap = $('gh-contrib-graph'); if (!wrap) return;
  try {
    const events = await ghFetch(`/users/${login}/events?per_page=100`);
    const counts = {};
    events.filter(e => e.type === 'PushEvent').forEach(e => {
      const d = e.created_at.split('T')[0];
      counts[d] = (counts[d] || 0) + (e.payload?.commits?.length || 1);
    });
    let total = 0;
    const grid = document.createElement('div'); grid.style.cssText = 'display:flex;gap:3px;flex-wrap:wrap';
    for (let d = 89; d >= 0; d--) {
      const dt = new Date(Date.now() - d * 86400000);
      const key = dt.toISOString().split('T')[0];
      const count = counts[key] || 0; total += count;
      const lvl = count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : 3;
      const cell = document.createElement('div'); cell.className = `heat h${lvl}`; cell.title = `${key}: ${count} commits`;
      grid.appendChild(cell);
    }
    wrap.innerHTML = ''; wrap.appendChild(grid);
    const tot = $('gh-contrib-total'); if (tot) tot.textContent = `${total} contributions (last 90 days)`;
  } catch (e) { wrap.innerHTML = `<p style="font-size:12px;color:#f87171">${e.message}</p>`; }
}

async function loadPRs(login) {
  const list = $('gh-prs'); if (!list) return;
  try {
    const prs = await ghFetch(`/search/issues?q=is:pr+is:open+author:${login}&per_page=8`);
    list.innerHTML = '';
    if (!prs.items?.length) { list.innerHTML = '<p style="font-size:12px;color:#52525b">No open PRs.</p>'; return; }
    prs.items.forEach(pr => {
      const repo = pr.repository_url?.split('/').slice(-2).join('/') || '';
      const row = document.createElement('a'); row.href = pr.html_url; row.target = '_blank';
      row.style.cssText = 'display:flex;align-items:flex-start;gap:8px;padding:9px 10px;border-radius:9px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);text-decoration:none;transition:background .15s;cursor:pointer';
      row.addEventListener('mouseenter', () => row.style.background = 'rgba(255,255,255,.06)');
      row.addEventListener('mouseleave', () => row.style.background = 'rgba(255,255,255,.03)');
      const info = document.createElement('div'); info.style.cssText = 'flex:1;min-width:0';
      const t = document.createElement('p'); t.style.cssText = 'font-size:12px;font-weight:600;color:#d4d4d8;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'; t.textContent = pr.title;
      const r = document.createElement('p'); r.style.cssText = 'font-size:10px;color:#52525b;margin:2px 0 0'; r.textContent = `${repo} · ${ago(new Date(pr.created_at).getTime())}`;
      info.appendChild(t); info.appendChild(r); row.appendChild(info); list.appendChild(row);
    });
  } catch (e) { list.innerHTML = `<p style="font-size:12px;color:#f87171">${e.message}</p>`; }
}

async function loadCommits(login) {
  const list = $('gh-commits'); if (!list) return;
  try {
    const events = await ghFetch(`/users/${login}/events?per_page=30`);
    const pushes = events.filter(e => e.type === 'PushEvent').slice(0, 6);
    list.innerHTML = '';
    if (!pushes.length) { list.innerHTML = '<p style="font-size:12px;color:#52525b">No recent commits.</p>'; return; }
    pushes.forEach(e => {
      const commit = e.payload?.commits?.[0]; if (!commit) return;
      const repo = e.repo?.name || '';
      const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:flex-start;gap:8px;padding:9px 10px;border-radius:9px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)';
      const info = document.createElement('div'); info.style.cssText = 'flex:1;min-width:0';
      const t = document.createElement('p'); t.style.cssText = 'font-size:12px;color:#d4d4d8;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:"JetBrains Mono",monospace'; t.textContent = commit.message?.split('\n')[0] || '';
      const r = document.createElement('p'); r.style.cssText = 'font-size:10px;color:#52525b;margin:2px 0 0'; r.textContent = `${repo} · ${ago(new Date(e.created_at).getTime())}`;
      info.appendChild(t); info.appendChild(r); row.appendChild(info); list.appendChild(row);
    });
  } catch (e) { list.innerHTML = `<p style="font-size:12px;color:#f87171">${e.message}</p>`; }
}

function initRepoMonitor() {
  loadRepos();
  $('btn-gh-repo')?.addEventListener('click', () => {
    const name = $('gh-repo-input')?.value.trim();
    if (!name || !name.includes('/')) { alert('Use format: owner/repo'); return; }
    store.get('ghRepos', d => {
      const repos = d.ghRepos || [];
      if (repos.includes(name)) return;
      repos.push(name);
      store.set({ ghRepos: repos }, loadRepos);
      const inp = $('gh-repo-input'); if (inp) inp.value = '';
    });
  });
  $('gh-repo-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-gh-repo')?.click(); });
}

async function loadRepos() {
  const list = $('gh-repos-list'); if (!list) return;
  store.get(['ghRepos', 'ghToken'], async d => {
    const repos = d.ghRepos || [];
    // Always prioritize storage value over global variable
    ghToken = d.ghToken || '';
    if (!repos.length) { list.innerHTML = '<p style="font-size:12px;color:#52525b">Add repos to monitor their stats.</p>'; return; }
    list.innerHTML = '';
    if (ghToken) {
      try {
        const repoDataList = await Promise.all(repos.map(repo => ghFetch(`/repos/${repo}`).then(data => ({repo, data})).catch(e => ({repo, error: e.message}))));
        repoDataList.forEach(({repo, data, error}) => {
          const card = document.createElement('div');
          card.style.cssText = 'padding:12px 14px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)';
          if (error) {
            card.innerHTML = `<div style="font-size:12px;color:#f87171">${repo}: ${error}</div>`;
          } else {
            const delRepo = () => { store.get('ghRepos', d => { store.set({ ghRepos: (d.ghRepos||[]).filter(r=>r!==repo) }, loadRepos); }); };
            card.innerHTML = `
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                <a href="${data.html_url}" target="_blank" style="font-family:'JetBrains Mono',monospace;font-size:13px;color:#c4b5fd;text-decoration:none">${repo}</a>
              </div>
              <p style="font-size:12px;color:#71717a;margin:0 0 10px">${data.description || 'No description.'}</p>
              <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
                <span style="font-size:12px;color:#d4d4d8">⭐ ${(data.stargazers_count||0).toLocaleString()}</span>
                <span style="font-size:12px;color:#d4d4d8">🍴 ${data.forks_count||0}</span>
                <span style="font-size:12px;color:#d4d4d8">🐛 ${data.open_issues_count||0} issues</span>
                <span style="font-size:10px;background:rgba(124,58,237,.15);color:#a78bfa;padding:2px 8px;border-radius:9999px;font-weight:700">${data.language||'N/A'}</span>
              </div>`;
            const delBtn = document.createElement('button');
            delBtn.textContent = '× Remove';
            delBtn.style.cssText = 'background:transparent;border:none;color:#52525b;cursor:pointer;font-size:11px;margin-top:8px;padding:0';
            delBtn.addEventListener('click', delRepo);
            card.appendChild(delBtn);
          }
          list.appendChild(card);
        });
      } catch (e) { list.innerHTML = `<div style="font-size:12px;color:#f87171">Error loading repos: ${e.message}</div>`; }
    }
  });
}

// ═══════════════════════════════════════════════════════
//  STATS PANEL
// ═══════════════════════════════════════════════════════
function initStats() {
  safe(loadStatNumbers,   'statNums');
  safe(loadScreenTime,    'screenTime');
  safe(loadWeatherForecast,'forecast');
  safe(loadCurrencyRates, 'currency');
  safe(loadDigest,        'digest');
  safe(loadAnalyticsChart,'analyticsChart');
  safe(loadSysInfo,       'sysInfo');
}

function loadStatNumbers() {
  bgMsg({ type: 'GET_STATUS' }, res => {
    if (!res) return;
    const sb = $('s-blocked'), sm = $('s-mb');
    if (sb) sb.textContent = fmtNum(res.blocked || 0);
    if (sm) sm.textContent = ((res.bandwidth||0)/1048576).toFixed(1);
  });
}

function loadScreenTime() {
  store.get('screenTime', d => {
    const st = d.screenTime || {}, today = new Date().toDateString(), todayST = st[today] || {};
    const total = Object.values(todayST).reduce((a,b) => a+b, 0);
    const st_el = $('s-time'); if (st_el) st_el.textContent = `${(total/3600000).toFixed(1)}h`;

    const list = $('st-list'); if (!list) return;
    list.innerHTML = '';
    const sorted = Object.entries(todayST).sort((a,b) => b[1]-a[1]).slice(0, 10);
    if (!sorted.length) { list.innerHTML = '<p style="color:#52525b;font-size:12px">No data yet — browse a bit then check back.</p>'; return; }
    const max = sorted[0][1];
    sorted.forEach(([dom, ms]) => {
      const pct = Math.round((ms/max)*100), mins = Math.round(ms/60000);
      const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:12px';
      const lbl = document.createElement('span'); lbl.style.cssText = 'font-size:12px;color:#d4d4d8;width:160px;flex-shrink:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'; lbl.textContent = dom;
      const bw = document.createElement('div'); bw.style.cssText = 'flex:1;background:rgba(255,255,255,.05);border-radius:9999px;height:4px';
      const bar = document.createElement('div'); bar.className = 'st-bar'; bar.style.width = '0%'; bw.appendChild(bar);
      const time = document.createElement('span'); time.style.cssText = 'font-size:11px;color:#52525b;width:44px;text-align:right;flex-shrink:0'; time.textContent = mins >= 60 ? `${(mins/60).toFixed(1)}h` : `${mins}m`;
      row.appendChild(lbl); row.appendChild(bw); row.appendChild(time); list.appendChild(row);
      setTimeout(() => bar.style.width = `${pct}%`, 100);
    });
  });
}

function loadAnalyticsChart() {
  const el = $('analytics-chart'); if (!el) return;
  store.get('screenTime', d => {
    const st = d.screenTime || {};
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const key = dt.toDateString();
      const dayST = st[key] || {};
      const total = Object.values(dayST).reduce((a, b) => a + b, 0);
      days.push({ label: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dt.getDay()], total, isToday: i === 0 });
    }
    const max = Math.max(...days.map(d => d.total), 1);
    el.innerHTML = `
      <div style="display:flex;align-items:flex-end;gap:8px;height:90px;padding-top:10px">
        ${days.map(d => {
          const h = Math.max(4, (d.total / max) * 80);
          const mins = Math.round(d.total / 60000);
          return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
            <span style="font-size:9px;color:#52525b">${mins >= 60 ? (mins/60).toFixed(1)+'h' : mins+'m'}</span>
            <div style="width:100%;height:${h}px;border-radius:4px;background:${d.isToday ? 'linear-gradient(to top,#7c3aed,#a78bfa)' : 'rgba(255,255,255,.08)'};transition:height .8s ease;min-height:4px"></div>
            <span style="font-size:9px;color:${d.isToday ? '#c4b5fd' : '#52525b'};font-weight:${d.isToday ? '700' : '400'}">${d.label}</span>
          </div>`;
        }).join('')}
      </div>`;
  });
}

function loadSysInfo() {
  const el = $('sys-info'); if (!el) return;
  // Get tab count
  chrome.tabs?.query({}, tabs => {
    const tabCount = tabs?.length || 0;
    // Get memory info if available
    let memInfo = '';
    if (chrome.runtime?.getPlatformInfo) {
      chrome.runtime.getPlatformInfo(info => {
        memInfo = `<p style="font-size:12px;color:#a1a1aa;margin:4px 0">OS: ${info.os} (${info.arch})</p>`;
      });
    }
    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
        <div style="text-align:center;padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#c4b5fd;margin:0">${tabCount}</p>
          <p style="font-size:10px;color:#52525b;text-transform:uppercase;margin:4px 0 0">Open Tabs</p>
        </div>
        <div style="text-align:center;padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#86efac;margin:0">${chrome.runtime?.getManifest?.()?.version || '7.0'}</p>
          <p style="font-size:10px;color:#52525b;text-transform:uppercase;margin:4px 0 0">Version</p>
        </div>
        <div style="text-align:center;padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">
          <p style="font-family:Manrope;font-size:20px;font-weight:800;color:#93c5fd;margin:0">${navigator.userAgentData?.brands?.[navigator.userAgentData.brands.length-1]?.version || ''}</p>
          <p style="font-size:10px;color:#52525b;text-transform:uppercase;margin:4px 0 0">Chrome</p>
        </div>
      </div>
      ${memInfo}
      <p style="font-size:11px;color:#3a3840;margin:8px 0 0">Curated Workspace — Dev-first new tab experience</p>`;
  });
}

// ═══════════════════════════════════════════════════════
//  DATA PANEL
// ═══════════════════════════════════════════════════════
let dataInited = false;
function initDataPanel() {
  if (dataInited) return; dataInited = true;
  safe(loadDataWeather, 'dataWeather');
  safe(loadDataCurrency, 'dataCurrency');
  safe(loadBrowsingDonut, 'browsingDonut');
}

function loadDataWeather() {
  const el = $('forecast-wrap'); if (!el) return;
  // First try cached data from storage
  store.get('weatherData', d => {
    if (d.weatherData && d.weatherData.current && d.weatherData.daily) {
      const age = Date.now() - (d.weatherData.ts || 0);
      if (age < 30 * 60 * 1000) { // Use if less than 30 min old
        renderDataWeather(d.weatherData.current, d.weatherData.daily, d.weatherData.city);
        return;
      }
    }
    // No fresh cached data - fetch directly
    fetchDataWeatherDirect();
  });
}

function renderDataWeather(current, daily, city) {
  const el = $('forecast-wrap'); if (!el) return;
  setPanelEmptyState('data', false);
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const hours = [];
  if (daily?.time) {
    for (let i = 0; i < Math.min(4, daily.time.length); i++) {
      const dt = new Date(daily.time[i] + 'T00:00:00');
      hours.push({ label: i === 0 ? 'Now' : days[dt.getDay()], icon: WX_ICONS[daily.weathercode[i]] || 'cloud', temp: Math.round(daily.temperature_2m_max[i]) });
    }
  }
  el.innerHTML = `
    <p style="font-size:12px;color:#52525b;margin:0 0 12px">${city} · ${Math.round(current?.temperature_2m || 0)}°C</p>
    <div style="display:flex;gap:8px;overflow-x:auto">
      ${hours.map(h => `
        <div style="text-align:center;padding:10px 14px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);flex-shrink:0">
          <p style="font-size:9px;color:#52525b;text-transform:uppercase;margin:0 0 6px">${h.label}</p>
          <span class="material-symbols-outlined mi" style="font-size:20px;color:#93c5fd;display:block;margin-bottom:4px">${h.icon}</span>
          <p style="font-size:13px;font-weight:700;color:#f4f4f5;margin:0">${h.temp}°</p>
        </div>`).join('')}
    </div>`;
}

async function fetchDataWeatherDirect() {
  const el = $('forecast-wrap');
  if (!el) return;
  el.innerHTML = '<p style="font-size:12px;color:#52525b">Loading forecast…</p>';
  try {
    // Use IP-based geolocation via a free API, then fetch weather
    const geoRes = await fetch('https://ipapi.co/json/');
    const geo = await geoRes.json();
    const { latitude, longitude, city } = geo;

    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      `&current=temperature_2m,weathercode,windspeed_10m,relativehumidity_2m` +
      `&daily=weathercode,temperature_2m_max,temperature_2m_min` +
      `&timezone=auto&forecast_days=4`
    );
    const data = await weatherRes.json();

    const current = data.current;
    const daily = data.daily;
    const cityName = city || data.timezone?.split('/').pop().replace(/_/g, ' ') || 'Unknown';

    // Cache the result
    store.set({ weatherData: { current, daily, city: cityName, latitude, longitude, ts: Date.now() } });

    renderDataWeather(current, daily, cityName);
  } catch (e) {
    console.warn('Data panel weather fetch failed:', e);
    el.innerHTML = '<p style="font-size:12px;color:#52525b">Weather unavailable — grant location permission on home tab or check back later.</p>';
  }
}

function loadDataCurrency() {
  const el = $('currency-wrap'); if (!el) return;
  fetch('https://api.exchangerate-api.com/v4/latest/USD').then(r => r.json()).then(data => {
    setPanelEmptyState('data', false);
    const rates = data.rates;
    const pairs = [['EUR','€'],['GBP','£'],['NGN','₦'],['JPY','¥'],['CAD','C$'],['AUD','A$'],['INR','₹'],['CHF','CHF']];
    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
        ${pairs.map(([code, sym]) => rates[code] ? `
          <div style="padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)">
            <p style="font-size:10px;color:#52525b;text-transform:uppercase;margin:0 0 3px">${code}</p>
            <p style="font-size:14px;font-weight:700;color:#d4d4d8;margin:0;font-family:'JetBrains Mono',monospace">${sym}${rates[code].toFixed(2)}</p>
          </div>` : '').join('')}
      </div>
      <p style="font-size:10px;color:#3a3840;margin:8px 0 0">Base: 1 USD · ${new Date(data.date).toLocaleDateString()}</p>`;
  }).catch(() => { el.innerHTML = '<p style="font-size:12px;color:#52525b">Exchange rates unavailable.</p>'; });
}

function loadBrowsingDonut() {
  const el = $('browsing-chart'); if (!el) return;
  store.get('screenTime', d => {
    const st = (d.screenTime || {})[new Date().toDateString()] || {};
    const entries = Object.entries(st).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const total = entries.reduce((sum, [, ms]) => sum + ms, 0);
    if (!total) { el.innerHTML = '<p style="font-size:12px;color:#52525b">No browsing data yet — browse a bit and check back.</p>'; return; }
    setPanelEmptyState('data', false);
    const COLORS = ['#7c3aed','#3b82f6','#22c55e','#f59e0b','#ef4444','#ec4899'];
    const RADIUS = 60, CIRCUMFERENCE = 2 * Math.PI * RADIUS;
    let offset = 0;
    const segments = entries.map(([dom, ms], i) => {
      const pct = ms / total;
      const dash = pct * CIRCUMFERENCE;
      const dashGap = CIRCUMFERENCE - dash;
      const seg = `<circle cx="80" cy="80" r="${RADIUS}" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="18" stroke-dasharray="${dash} ${dashGap}" stroke-dashoffset="${-offset}" style="transition:stroke-dasharray .8s ease"/>`;
      offset += dash;
      return { dom, ms, pct, html: seg };
    });
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:24px">
        <svg width="160" height="160" viewBox="0 0 160 160" style="flex-shrink:0;transform:rotate(-90deg)">
          ${segments.map(s => s.html).join('')}
          <circle cx="80" cy="80" r="${RADIUS - 18}" fill="#1a1820"/>
        </svg>
        <div style="flex:1;display:flex;flex-direction:column;gap:8px">
          ${segments.map((s, i) => `
            <div style="display:flex;align-items:center;gap:8px">
              <div style="width:10px;height:10px;border-radius:3px;background:${COLORS[i % COLORS.length]};flex-shrink:0"></div>
              <span style="font-size:12px;color:#d4d4d8;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${s.dom}</span>
              <span style="font-size:11px;color:#52525b;width:44px;text-align:right">${Math.round(s.ms / 60000)}m</span>
            </div>`).join('')}
        </div>
      </div>`;
  });
}

async function loadWeatherForecast() {
  const el = $('weather-forecast'); if (!el) return;
  store.get('weatherData', d => {
    if (!d.weatherData) { el.innerHTML = '<p style="font-size:12px;color:#52525b">Grant location permission to see forecast.</p>'; return; }
    const { daily, city } = d.weatherData;
    if (!daily) return;
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    el.innerHTML = `
      <p style="font-size:12px;color:#52525b;margin:0 0 12px">${city}</p>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
        ${Array.from({length:4}, (_,i) => {
          const dt = new Date(daily.time[i]); const dow = days[dt.getDay()];
          const icon = WX_ICONS[daily.weathercode[i]] || 'partly_cloudy_day';
          const hi = Math.round(daily.temperature_2m_max[i]);
          const lo = Math.round(daily.temperature_2m_min[i]);
          return `<div style="text-align:center;padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)">
            <p style="font-size:10px;color:#52525b;text-transform:uppercase;margin:0 0 6px">${i===0?'Today':dow}</p>
            <span class="material-symbols-outlined mi" style="font-size:22px;color:#93c5fd;display:block;margin-bottom:6px">${icon}</span>
            <p style="font-size:13px;font-weight:700;color:#f4f4f5;margin:0">${hi}°</p>
            <p style="font-size:11px;color:#52525b;margin:2px 0 0">${lo}°</p>
          </div>`;
        }).join('')}
      </div>`;
  });
}

async function loadCurrencyRates() {
  const el = $('currency-rates'); if (!el) return;
  try {
    const data = await fetch('https://api.exchangerate-api.com/v4/latest/USD').then(r => r.json());
    const rates = data.rates;
    const pairs = [['EUR','€'],['GBP','£'],['NGN','₦'],['JPY','¥'],['CAD','C$'],['AUD','A$']];
    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
        ${pairs.map(([code, sym]) => rates[code] ? `
          <div style="padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)">
            <p style="font-size:10px;color:#52525b;text-transform:uppercase;margin:0 0 3px">${code}</p>
            <p style="font-size:14px;font-weight:700;color:#d4d4d8;margin:0;font-family:'JetBrains Mono',monospace">${sym}${rates[code].toFixed(2)}</p>
          </div>` : '').join('')}
      </div>
      <p style="font-size:10px;color:#3a3840;margin:8px 0 0">Base: 1 USD · ${new Date(data.date).toLocaleDateString()}</p>`;
  } catch { el.innerHTML = '<p style="font-size:12px;color:#52525b">Exchange rates unavailable.</p>'; }
}

function loadDigest() {
  store.get('weeklyDigest', d => {
    const el = $('digest-text'); if (!el) return;
    if (d.weeklyDigest) el.innerHTML = `<span style="color:#d4d4d8;line-height:1.7">${d.weeklyDigest.text}</span><br><span style="font-size:10px;color:#52525b">Generated ${d.weeklyDigest.date}</span>`;
  });
}

$('btn-reset-stats')?.addEventListener('click', () => {
  if (!confirm('Reset all stats? Cannot be undone.')) return;
  bgMsg({ type: 'RESET_STATS' }, () => {
    ['s-blocked','s-mb'].forEach(id => { const el=$(id); if(el) el.textContent='0'; });
    const st = $('s-time'); if(st) st.textContent='0h';
    const sl = $('st-list'); if(sl) sl.innerHTML='<p style="color:#52525b;font-size:12px">Stats cleared.</p>';
    const ac = $('ab-count'); if(ac) ac.textContent='0';
    const am = $('ab-mb'); if(am) am.textContent='0';
  });
});

$('btn-digest')?.addEventListener('click', () => {
  const el = $('digest-text'); if (el) el.textContent = '✨ Generating…';
  store.get('screenTime', d => {
    const today = new Date().toDateString(), st = (d.screenTime||{})[today] || {};
    const top = Object.entries(st).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([dom,ms])=>`${dom}: ${Math.round(ms/60000)}min`).join(', ') || 'no data';
    bgMsg({ type:'AI_CALL', system:"You're a productivity coach. Write a 3-sentence insightful digest about today's browsing. Be direct and actionable.", user:`Today's sites: ${top}.` }, res => {
      if (!el) return;
      if (res?.text) { const dg={text:res.text,date:new Date().toLocaleDateString()}; store.set({weeklyDigest:dg}); el.innerHTML=`<span style="color:#d4d4d8;line-height:1.7">${res.text}</span><br><span style="font-size:10px;color:#52525b">Generated ${dg.date}</span>`; }
      else el.textContent = res?.error || 'Error generating digest.';
    });
  });
});

$('btn-pw')?.addEventListener('click', async () => {
  const pw = $('pw-input')?.value; if (!pw) return;
  const res = $('pw-result'); if (!res) return;
  res.style.display = 'block'; res.textContent = 'Checking…'; res.style.color = '#71717a';
  try {
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(pw)))).map(b => b.toString(16).padStart(2,'0')).join('').toUpperCase();
    const prefix = hash.slice(0,5), suffix = hash.slice(5);
    const txt = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`).then(r => r.text());
    const found = txt.split('\r\n').find(l => l.startsWith(suffix));
    if (found) { const n=parseInt(found.split(':')[1]); res.textContent=`⚠️ Pwned ${n.toLocaleString()} times — change this password now!`; res.style.color='#f87171'; }
    else { res.textContent='✅ Not found in known breaches — looks safe!'; res.style.color='#86efac'; }
  } catch { res.textContent='Error checking. Try again.'; res.style.color='#71717a'; }
});

// ═══════════════════════════════════════════════════════
//  SETTINGS PANEL
// ═══════════════════════════════════════════════════════
function initSettings() {
  safe(_loadSettingsToggles, 'settingsToggles');
  safe(renderCSSList, 'cssList');
  safe(renderWhitelistList, 'whitelistList');
  safe(renderWPGrid,  'wpGrid');
  safe(renderSceneGrid, 'sceneGrid');
  safe(renderWorkspaceHealth, 'workspaceHealth');
}

function getLocalArrayCount(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value.length : 0;
  } catch {
    return 0;
  }
}

function getLocalObjectCount(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value).length : 0;
  } catch {
    return 0;
  }
}

function formatBytes(bytes) {
  if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes > 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function renderWorkspaceHealth() {
  const el = $('workspace-health');
  if (!el) return;
  const panels = qsa('.tnav[data-panel]');
  const visiblePanels = [...panels].filter(btn => btn.style.display !== 'none').length;
  const savedItems =
    getLocalArrayCount('cw_tasks') +
    getLocalArrayCount('cw_workspaces') +
    getLocalArrayCount('cw_rss_feeds') +
    getLocalArrayCount('cw_api_reqs') +
    getLocalArrayCount('cw-v12-reading') +
    getLocalArrayCount('cw-v12-projects') +
    getLocalObjectCount('cw-v12-journal');
  const storageBytes = checkStorageQuota();
  const version = typeof chrome !== 'undefined' ? (chrome.runtime?.getManifest?.()?.version || '14.0') : '14.0';
  const cards = [
    ['Version', version, '#86efac'],
    ['Panels', `${visiblePanels}/${panels.length}`, '#c4b5fd'],
    ['Saved Items', savedItems, '#93c5fd'],
    ['Local Storage', formatBytes(storageBytes), '#fde047']
  ];
  el.innerHTML = cards.map(([label, value, color]) => `
    <div style="padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);min-width:0">
      <p style="font-family:Manrope;font-size:20px;font-weight:800;color:${color};margin:0;line-height:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${value}</p>
      <p style="font-size:10px;color:#52525b;text-transform:uppercase;margin:6px 0 0;letter-spacing:.08em">${label}</p>
    </div>`).join('');
}

function _loadSettingsToggles() {
  loadAIProviderControls();
  bgMsg({ type: 'GET_STATUS' }, res => {
    if (!res) return;
    const fields = { 's-ads': 'adsEnabled', 's-https': 'httpsEnabled', 's-cookies': 'cookiesEnabled', 's-autogroup': 'autoGroup' };
    Object.entries(fields).forEach(([id, key]) => { const el=$(id); if(el) el.checked = !!res[key]; });
    const tl = $('tab-limit'); if(tl) tl.value = res.tabLimit || '';
  });
  store.get(['fpEnabled','tldrEnabled'], d => {
    const fp=$('s-fp'), tl=$('s-tldr');
    if(fp) fp.checked = d.fpEnabled !== false;
    if(tl) tl.checked = !!d.tldrEnabled;
  });
  // Load panel visibility toggles
  loadPanelToggles();
}

// ── Panel Visibility Toggles ──────────────────────────
const DEFAULT_PANELS = { home: true, dev: true, focus: true, github: true, stats: true, data: true, tasks: true, workspaces: true, apitester: true, rss: true, 'notes-pro': true, expenses: true, meetings: true, habits: true, snippets: true, vault: true, aichat: true, reading: true, worldclock: true, journal: true, passgen: true, projects: true };

function loadPanelToggles() {
  store.get('panelVisibility', d => {
    const panels = { ...DEFAULT_PANELS, ...(d.panelVisibility || {}) };
    qsa('[data-panel-toggle]').forEach(toggle => {
      const panelName = toggle.dataset.panelToggle;
      toggle.checked = panels[panelName] !== false;
    });
  });
}

function initPanelToggles() {
  qsa('[data-panel-toggle]').forEach(toggle => {
    toggle.addEventListener('change', () => {
      const panelName = toggle.dataset.panelToggle;
      store.get('panelVisibility', d => {
        const panels = { ...DEFAULT_PANELS, ...(d.panelVisibility || {}) };
        panels[panelName] = toggle.checked;
        store.set({ panelVisibility: panels });
        applyPanelVisibility(panelName, toggle.checked);
      });
    });
  });
  // Load initial state
  loadPanelToggles();
}

function applyPanelVisibility(panelName, visible) {
  // Hide/show top nav button
  const navBtn = qs(`.tnav[data-panel="${panelName}"]`);
  if (navBtn) navBtn.style.display = visible ? '' : 'none';

  // If hiding current panel, switch to home
  if (!visible) {
    const activePanel = qs('.tnav.active');
    if (activePanel && activePanel.dataset.panel === panelName) {
      const firstVisible = qs('.tnav[data-panel]');
      if (firstVisible) switchPanel(firstVisible.dataset.panel);
    }
  }
}

$('btn-save-key')?.addEventListener('click', () => {
  const provider = $('ai-provider')?.value || 'claude';
  const k = $('api-key')?.value.trim(); if (!k) return;
  const model = $('ai-model')?.value.trim();
  store.get(['aiKeys','aiModels'], d => {
    const aiKeys = { ...(d.aiKeys || {}), [provider]: k };
    const aiModels = { ...(d.aiModels || {}) };
    if (model) aiModels[provider] = model;
    const update = { aiProvider: provider, aiKeys, aiModels };
    if (provider === 'claude') update.apiKey = k;
    store.set(update, () => {
      const ks=$('key-status'); if(ks){ks.textContent='Saved';ks.style.color='#86efac';}
      const ai=$('api-key'); if(ai){ai.value='';ai.placeholder='Saved';}
      setTimeout(loadAIProviderControls, 800);
    });
  });
});

$('ai-provider')?.addEventListener('change', function(){
  store.set({ aiProvider: this.value }, loadAIProviderControls);
});
$('aichat-provider')?.addEventListener('change', function(){
  store.set({ aiProvider: this.value }, () => {
    loadAIProviderControls();
    window.initAIChat?.();
  });
});
$('ai-model')?.addEventListener('change', function(){
  const provider = $('ai-provider')?.value || 'claude';
  const model = this.value.trim();
  store.get('aiModels', d => {
    const aiModels = { ...(d.aiModels || {}) };
    if (model) aiModels[provider] = model;
    store.set({ aiModels, aiProvider: provider }, loadAIProviderControls);
  });
});
$('btn-ai-test')?.addEventListener('click', () => {
  const provider = $('ai-provider')?.value || 'claude';
  const ks = $('key-status'); if (ks) { ks.textContent = 'Testing...'; ks.style.color = '#71717a'; }
  bgMsg({ type:'AI_CALL', provider, system:'You are a connection tester.', user:'Reply with OK only.', maxTokens:20 }, res => {
    if (!ks) return;
    if (res?.ok) { ks.textContent = `Connected to ${res.providerLabel}`; ks.style.color = '#86efac'; }
    else { ks.textContent = res?.error || 'Connection failed'; ks.style.color = '#f87171'; }
  });
});

function rTog(id, ruleId) { $(id)?.addEventListener('change', function(){ bgMsg({type:'TOGGLE_RULESET',id:ruleId},res=>{if(!res?.ok)this.checked=!this.checked;}); }); }
rTog('s-ads','ads'); rTog('s-https','https'); rTog('s-cookies','cookies');
$('s-fp')?.addEventListener('change', function(){ store.set({fpEnabled:this.checked}); });
$('s-tldr')?.addEventListener('change', function(){ store.set({tldrEnabled:this.checked}); });
$('s-autogroup')?.addEventListener('change', function(){ bgMsg({type:'SET_PREF',key:'autoGroup',value:this.checked}); });
$('autogroup-min-tabs')?.addEventListener('change', function(){ bgMsg({type:'SET_PREF',key:'autogroupMinTabs',value:parseInt(this.value)||2}); });
$('autogroup-whitelist')?.addEventListener('change', function(){ bgMsg({type:'SET_PREF',key:'autogroupWhitelist',value:this.value}); });
$('tab-limit')?.addEventListener('change', function(){ bgMsg({type:'SET_PREF',key:'tabLimit',value:parseInt(this.value)||0}); });

// Accent
function loadAccentColor() { store.get('accentColor', d => { if(d.accentColor) applyAccent(d.accentColor); const el=$('accent-color'); if(el&&d.accentColor) el.value=d.accentColor; }); }
function applyAccent(color) {
  let style = document.getElementById('accent-style');
  if (!style) { style=document.createElement('style'); style.id='accent-style'; document.head.appendChild(style); }
  style.textContent = `.tog input:checked~.tog-t{background:${color}!important}.btn-p{background:${color}!important}.tnav.active{border-bottom-color:${color}!important;color:${color}!important}.sbi.active{background:${color}22!important}.eng.active{border-color:${color}88!important;color:${color}!important;background:${color}18!important}`;
}
$('accent-color')?.addEventListener('input', e => { applyAccent(e.target.value); store.set({accentColor:e.target.value}); });
$('btn-reset-accent')?.addEventListener('click', () => { const el=$('accent-color'); if(el) el.value='#7c3aed'; applyAccent('#7c3aed'); store.set({accentColor:'#7c3aed'}); });

// Scene backgrounds + wallpaper
const SCENE_PRESETS = [
  { id: 'space', label: 'Space', accent: '#60a5fa' },
  { id: 'rain', label: 'Rain', accent: '#38bdf8' },
  { id: 'snow', label: 'Snow', accent: '#bfdbfe' },
  { id: 'thunder', label: 'Thunder', accent: '#94a3b8' },
  { id: 'lightning', label: 'Lightning', accent: '#a78bfa' },
  { id: 'minimal', label: 'Minimal', accent: '#7c3aed' }
];
const SCENE_CLASSES = SCENE_PRESETS.map(s => `scene-${s.id}`);

function clearSceneClasses() {
  document.body.classList.remove(...SCENE_CLASSES);
}

function applyBackgroundScene(sceneId = 'space', opts = {}) {
  const scene = SCENE_PRESETS.find(s => s.id === sceneId) || SCENE_PRESETS[0];
  const wp = $('bg-wp');
  clearSceneClasses();
  document.body.classList.remove('has-wp');
  document.body.classList.add(`scene-${scene.id}`);
  if (wp) wp.style.backgroundImage = '';
  if (!opts.keepAccent) {
    store.get('accentColor', d => {
      if (!d.accentColor) applyAccent(scene.accent);
    });
  }
  if (opts.persist !== false) store.set({ backgroundScene: scene.id, wallpaper: '' });
  updateSceneGridActive(scene.id);
}

function updateSceneGridActive(sceneId) {
  qsa('[data-scene]').forEach(tile => tile.classList.toggle('active', tile.dataset.scene === sceneId));
}

const WP_PRESETS = [
  'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&q=80',
  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80',
  'https://images.unsplash.com/photo-1518020382113-a7e8fc38eac9?w=1920&q=80',
  'https://images.unsplash.com/photo-1475274047050-1d0c0975c63e?w=1920&q=80',
  'https://images.unsplash.com/photo-1440342359743-84fcb8c21f21?w=1920&q=80',
];
function applyWP(url, opts = {}) {
  const wp=$('bg-wp');
  if(wp){
    clearSceneClasses();
    wp.style.backgroundImage=`url(${url})`;
    document.body.classList.add('has-wp');
    updateSceneGridActive('');
  }
  if (opts.persist !== false) store.set({ wallpaper:url, backgroundScene:'custom' });
}
function loadBackgroundScene() {
  store.get(['wallpaper','backgroundScene'], d => {
    if (d.wallpaper) applyWP(d.wallpaper, { persist:false });
    else applyBackgroundScene(d.backgroundScene && d.backgroundScene !== 'custom' ? d.backgroundScene : 'space', { persist:false });
  });
}
function loadWallpaper() { loadBackgroundScene(); }
function renderSceneGrid() {
  const grid = $('scene-grid'); if (!grid) return;
  grid.innerHTML = '';
  SCENE_PRESETS.forEach(scene => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'scene-tile';
    tile.dataset.scene = scene.id;
    tile.innerHTML = `<span>${scene.label}</span>`;
    tile.addEventListener('click', () => applyBackgroundScene(scene.id));
    grid.appendChild(tile);
  });
  store.get(['backgroundScene','wallpaper'], d => {
    updateSceneGridActive(d.wallpaper ? '' : (d.backgroundScene && d.backgroundScene !== 'custom' ? d.backgroundScene : 'space'));
  });
}
function renderWPGrid() {
  const grid=$('wp-grid'); if(!grid) return; grid.innerHTML='';
  WP_PRESETS.forEach(url => {
    const d=document.createElement('div'); d.style.cssText=`height:46px;border-radius:8px;background:url(${url}) center/cover;cursor:pointer;border:2px solid transparent;transition:border-color .15s`;
    d.addEventListener('mouseenter',()=>d.style.borderColor='rgba(167,139,250,.7)');
    d.addEventListener('mouseleave',()=>d.style.borderColor='transparent');
    d.addEventListener('click',()=>{applyWP(url);});
    grid.appendChild(d);
  });
}
$('btn-wp-set')?.addEventListener('click', () => { const u=$('wp-url')?.value.trim(); if(!u) return; applyWP(u); });
$('btn-wp-clear')?.addEventListener('click', () => { applyBackgroundScene('space'); const el=$('wp-url'); if(el) el.value=''; });

// CSS injector
function renderCSSList() {
  store.get('customCSS', d => {
    const rules=d.customCSS||{}, list=$('css-list'); if(!list) return;
    list.innerHTML='';
    if(!Object.keys(rules).length){list.innerHTML='<p style="color:#52525b;font-size:11px">No rules yet.</p>';return;}
    Object.entries(rules).forEach(([dom,css])=>{
      const row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.03);font-size:12px';
      const code=document.createElement('code'); code.textContent=dom;
      const snip=document.createElement('span'); snip.style.cssText='color:#52525b;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'; snip.textContent=css;
      const del=document.createElement('button'); del.textContent='×'; del.style.cssText='background:transparent;border:none;color:#52525b;cursor:pointer;font-size:13px;padding:0;line-height:1';
      del.addEventListener('click',()=>{store.get('customCSS',d=>{const r=d.customCSS||{};delete r[dom];store.set({customCSS:r},renderCSSList);});});
      row.appendChild(code); row.appendChild(snip); row.appendChild(del); list.appendChild(row);
    });
  });
}
$('btn-css-save')?.addEventListener('click', () => {
  const dom=$('css-dom')?.value.trim(), css=$('css-val')?.value.trim(); if(!dom||!css) return;
  store.get('customCSS', d => { const r=d.customCSS||{}; r[dom]=css; store.set({customCSS:r},()=>{const cd=$('css-dom'),cv=$('css-val');if(cd)cd.value='';if(cv)cv.value='';renderCSSList();}); });
});
function renderWhitelistList() {
  bgMsg({type:'GET_WHITELIST'}, res => {
    const list = $('whitelist-list'); if (!list) return;
    const items = res.list || [];
    list.innerHTML = '';
    if (!items.length) { list.innerHTML = '<p style="color:#52525b;font-size:11px">No whitelisted domains yet.</p>'; return; }
    items.forEach(domain => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.03);font-size:12px';
      const code = document.createElement('code');
      code.textContent = domain;
      const del = document.createElement('button');
      del.textContent = '×';
      del.style.cssText = 'background:transparent;border:none;color:#52525b;cursor:pointer;font-size:13px;padding:0;line-height:1;margin-left:auto';
      del.addEventListener('click', () => {
        bgMsg({type:'SET_WHITELIST', list: items.filter(d => d !== domain)}, () => renderWhitelistList());
      });
      row.appendChild(code);
      row.appendChild(del);
      list.appendChild(row);
    });
  });
}
$('btn-wl-add')?.addEventListener('click', () => {
  const dom = $('wl-domain')?.value.trim(); if (!dom) return;
  bgMsg({type:'GET_WHITELIST'}, res => {
    const items = res.list || [];
    if (!items.includes(dom)) {
      bgMsg({type:'SET_WHITELIST', list: [...items, dom]}, () => {
        const inp = $('wl-domain'); if (inp) inp.value = '';
        renderWhitelistList();
      });
    }
  });
});

// Sync
$('btn-sync-up')?.addEventListener('click', () => { store.get(['sc','notes','goals','habits'],d=>{store.sync.set(d,()=>setSyncSt('✓ Pushed!','#86efac'));}); });
$('btn-sync-down')?.addEventListener('click', () => { store.sync.get(['sc','notes','goals','habits'],d=>{store.set(d,()=>{setSyncSt('✓ Pulled!','#86efac');renderSC();renderGoals();renderHabits();const ta=$('notes-ta');if(d.notes&&ta)ta.value=d.notes;});}); });
function setSyncSt(t,c){const el=$('sync-status');if(el){el.textContent=t;el.style.color=c;setTimeout(()=>el.textContent='',3000);}}

// ── Export/Import All Settings ────────────────────────
$('btn-export')?.addEventListener('click', async () => {
  try {
    const data = await new Promise(resolve => {
      chrome.storage.local.get(null, resolve);
    });
    // Remove sensitive data
    delete data.apiKey;
    delete data.aiKeys;
    delete data.ghToken;
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `curated-workspace-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    const el = $('export-status');
    if (el) { el.textContent = '✓ Exported!'; el.style.color = '#86efac'; setTimeout(() => el.textContent = '', 3000); }
  } catch (e) {
    console.error('[CW] Export failed:', e);
    const el = $('export-status');
    if (el) { el.textContent = 'Export failed'; el.style.color = '#f87171'; setTimeout(() => el.textContent = '', 3000); }
  }
});

$('btn-import')?.addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      if (!confirm(`Import ${Object.keys(data).length} settings? This will overwrite current settings.`)) return;
      
      await new Promise(resolve => {
        chrome.storage.local.set(data, resolve);
      });
      
      const el = $('import-status');
      if (el) { el.textContent = '✓ Imported! Reload the page to apply.'; el.style.color = '#86efac'; }
      setTimeout(() => location.reload(), 2000);
    } catch (err) {
      console.error('[CW] Import failed:', err);
      const el = $('import-status');
      if (el) { el.textContent = 'Import failed — invalid file'; el.style.color = '#f87171'; setTimeout(() => el.textContent = '', 3000); }
    }
  });
  input.click();
});

// ═══════════════════════════════════════════════════════
//  NEW FEATURES FOR V8
// ═══════════════════════════════════════════════════════

// ── 1. Greeting Message ──────────────────────────────
function initGreeting() {
  const el = $('greeting-msg');
  if (!el) return;
  const h = new Date().getHours();
  let msg, emoji;
  if (h < 5) { msg = 'Burning the midnight oil'; emoji = '🌙'; }
  else if (h < 12) { msg = 'Good morning'; emoji = '☀️'; }
  else if (h < 17) { msg = 'Good afternoon'; emoji = '🌤️'; }
  else if (h < 21) { msg = 'Good evening'; emoji = '🌆'; }
  else { msg = 'Still going strong'; emoji = '🚀'; }
  el.textContent = `${emoji} ${msg}${' — ready to build something great?'}`;
}

// ── 2. Task Manager ──────────────────────────────────
function initTasks() {
  const modal = $('task-modal');
  if (!modal) return;
  if (initTasks._inited) { window._renderTasks?.(); return; }
  initTasks._inited = true;
  let editingId = null;

  function getTasks() { try { return JSON.parse(localStorage.getItem('cw_tasks') || '[]'); } catch { return []; } }
  function saveTasks(t) { localStorage.setItem('cw_tasks', JSON.stringify(t)); }

  function renderTasks(filter = 'all') {
    const list = $('tasks-list');
    if (!list) return;
    let tasks = getTasks();
    if (filter === 'completed') tasks = tasks.filter(t => t.done);
    else if (filter !== 'all') tasks = tasks.filter(t => t.priority === filter);

    // Sort: high priority first, then by due date
    const prio = { high: 0, medium: 1, low: 2 };
    tasks.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || prio[a.priority] - prio[b.priority] || (a.due || Infinity) - (b.due || Infinity));

    setPanelEmptyState('tasks', !getTasks().length);
    if (!tasks.length) { list.innerHTML = '<p style="font-size:12px;color:#52525b">No tasks match this filter.</p>'; }
    else {
      list.innerHTML = tasks.map(t => {
        const prioColor = t.priority === 'high' ? '#f87171' : t.priority === 'medium' ? '#fde047' : '#86efac';
        const dueStr = t.due ? `<span style="font-size:10px;color:#52525b">📅 ${new Date(t.due).toLocaleDateString()}</span>` : '';
        return `<div style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05);${t.done ? 'opacity:.5' : ''}">
          <input type="checkbox" ${t.done ? 'checked' : ''} onchange="window._taskToggle('${t.id}')" style="margin-top:3px;accent-color:#7c3aed;cursor:pointer;flex-shrink:0"/>
          <div style="flex:1;min-width:0">
            <p style="font-size:13px;font-weight:600;color:#d4d4d8;margin:0;${t.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(t.title)}</p>
            ${t.desc ? `<p style="font-size:11px;color:#52525b;margin:3px 0 0;line-height:1.4">${esc(t.desc)}</p>` : ''}
            <div style="display:flex;gap:8px;align-items:center;margin-top:5px">
              <span class="tag" style="background:${prioColor}22;color:${prioColor};font-size:9px">${t.priority}</span>
              ${dueStr}
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0">
            <button onclick="window._taskEdit('${t.id}')" style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px;padding:4px" title="Edit">✏️</button>
            <button onclick="window._taskDel('${t.id}')" style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:14px;padding:4px" title="Delete">🗑️</button>
          </div>
        </div>`;
      }).join('');
    }

    const count = $('tasks-count');
    if (count) {
      const all = getTasks();
      const done = all.filter(t => t.done).length;
      count.textContent = `${done}/${all.length} tasks`;
    }
  }

  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  window._taskToggle = function(id) {
    const tasks = getTasks();
    const t = tasks.find(x => x.id === id);
    if (t) { t.done = !t.done; saveTasks(tasks); renderTasks(currentTaskFilter); }
  };

  window._taskDel = function(id) {
    let tasks = getTasks().filter(t => t.id !== id);
    saveTasks(tasks); renderTasks(currentTaskFilter);
  };

  window._taskEdit = function(id) {
    const t = getTasks().find(x => x.id === id);
    if (!t) return;
    editingId = id;
    $('task-modal-title').textContent = 'Edit Task';
    $('task-title-input').value = t.title;
    $('task-desc-input').value = t.desc || '';
    $('task-priority-input').value = t.priority;
    $('task-due-input').value = t.due || '';
    modal.style.display = 'flex';
  };

  // Modal open/close
  $('btn-add-task')?.addEventListener('click', () => {
    editingId = null;
    $('task-modal-title').textContent = 'Add Task';
    $('task-title-input').value = '';
    $('task-desc-input').value = '';
    $('task-priority-input').value = 'medium';
    $('task-due-input').value = '';
    modal.style.display = 'flex';
  });

  ['task-modal-close', 'task-modal-cancel'].forEach(id => {
    $(id)?.addEventListener('click', () => { modal.style.display = 'none'; });
  });

  $('task-modal-save')?.addEventListener('click', () => {
    const title = $('task-title-input').value.trim();
    if (!title) return;
    const tasks = getTasks();
    if (editingId) {
      const t = tasks.find(x => x.id === editingId);
      if (t) { t.title = title; t.desc = $('task-desc-input').value.trim(); t.priority = $('task-priority-input').value; t.due = $('task-due-input').value || null; }
    } else {
      tasks.push({ id: Date.now() + '', title, desc: $('task-desc-input').value.trim(), priority: $('task-priority-input').value, due: $('task-due-input').value || null, done: false, created: Date.now() });
    }
    saveTasks(tasks); modal.style.display = 'none'; renderTasks(currentTaskFilter);
  });

  // Filter buttons
  let currentTaskFilter = 'all';
  window._renderTasks = () => renderTasks(currentTaskFilter);
  document.querySelectorAll('.task-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.task-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTaskFilter = btn.dataset.filter;
      renderTasks(currentTaskFilter);
    });
  });

  renderTasks();
}

// ── 3. Session Workspaces ────────────────────────────
function initWorkspaces() {
  const modal = $('workspace-modal');
  if (!modal) return;
  if (initWorkspaces._inited) { window._renderWorkspaces?.(); return; }
  initWorkspaces._inited = true;

  function getWS() { try { return JSON.parse(localStorage.getItem('cw_workspaces') || '[]'); } catch { return []; } }
  function saveWS(w) { localStorage.setItem('cw_workspaces', JSON.stringify(w)); }

  function esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  function agoLocal(ts) {
    if (!ts) return 'recently';
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  }

  function renderWS() {
    const list = $('workspaces-list');
    if (!list) return;
    const ws = getWS();
    setPanelEmptyState('workspaces', !ws.length);
    if (!ws.length) {
      list.innerHTML = `<div style="text-align:center;padding:32px 16px">
        <span style="font-size:32px;display:block;margin-bottom:10px">🗂️</span>
        <p style="font-size:13px;color:#a1a1aa;margin:0 0 4px">No saved workspaces yet</p>
        <p style="font-size:11px;color:#52525b;margin:0">Open some tabs and click <strong>"Save Current"</strong> to create a workspace.</p>
      </div>`;
      return;
    }
    list.innerHTML = ws.map((w, i) => `<div style="padding:12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div>
          <p style="font-size:13px;font-weight:700;color:#d4d4d8;margin:0">${esc(w.name)}</p>
          <p style="font-size:11px;color:#52525b;margin:2px 0 0">${w.tabs.length} tabs · Saved ${agoLocal(w.saved)}</p>
        </div>
        <div style="display:flex;gap:6px">
          <button class="btn btn-p" onclick="window._wsOpen(${i})" style="font-size:11px;padding:4px 12px">Open All</button>
          <button class="btn btn-d" onclick="window._wsDel(${i})" style="font-size:11px;padding:4px 10px">Delete</button>
        </div>
      </div>
      <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:4px">
        ${w.tabs.slice(0, 6).map(t => `<span class="tag tag-b" style="font-size:9px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(t.url)}">${esc(t.title || t.url)}</span>`).join('')}
        ${w.tabs.length > 6 ? `<span class="tag tag-y" style="font-size:9px">+${w.tabs.length - 6} more</span>` : ''}
      </div>
    </div>`).join('');
  }
  window._renderWorkspaces = renderWS;

  $('btn-save-workspace')?.addEventListener('click', async () => {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      const preview = $('workspace-tabs-preview');
      if (!tabs || !tabs.length) {
        preview.innerHTML = '<p style="font-size:11px;color:#52525b">No tabs open in this window.</p>';
      } else {
        preview.innerHTML = tabs.map(t => `<div style="font-size:11px;color:#71717a;padding:3px 0;display:flex;align-items:center;gap:6px">
          <span style="width:6px;height:6px;border-radius:50%;background:#7c3aed;flex-shrink:0"></span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.title)}</span>
        </div>`).join('');
      }
      modal.style.display = 'flex';
    } catch (e) {
      console.warn('Error querying tabs:', e);
      modal.style.display = 'flex'; // Still show modal even if tab query fails
    }
  });

  $('workspace-modal-close')?.addEventListener('click', () => { modal.style.display = 'none'; });
  $('workspace-modal-cancel')?.addEventListener('click', () => { modal.style.display = 'none'; });

  $('workspace-modal-save')?.addEventListener('click', async () => {
    const name = $('workspace-name-input').value.trim();
    if (!name) { alert('Please enter a workspace name.'); return; }
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      const ws = getWS();
      ws.unshift({ name, tabs: tabs.map(t => ({ url: t.url, title: t.title })), saved: Date.now() });
      saveWS(ws);
      modal.style.display = 'none';
      renderWS();
      $('workspace-name-input').value = '';
    } catch (e) {
      console.warn('Error saving workspace:', e);
      alert('Failed to save workspace. Check console for details.');
    }
  });

  // Close modal on backdrop click
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
  });

  window._wsOpen = function(i) {
    const ws = getWS();
    if (!ws[i]) return;
    ws[i].tabs.forEach((t, idx) => {
      if (idx === 0) chrome.tabs.update({ url: t.url });
      else chrome.tabs.create({ url: t.url, active: false });
    });
  };

  window._wsDel = function(i) {
    if (!confirm('Delete this workspace?')) return;
    const ws = getWS(); ws.splice(i, 1); saveWS(ws); renderWS();
  };

  renderWS();
}

// ── 4. API Tester ────────────────────────────────────
function initAPITester() {
  if (!$('api-url')) return;
  if (initAPITester._inited) { window._renderAPISaved?.(); return; }
  initAPITester._inited = true;
  let headers = [{ key: 'Content-Type', value: 'application/json' }];

  function renderHeaders() {
    const wrap = $('api-headers');
    wrap.innerHTML = headers.map((h, i) => `<div style="display:flex;gap:6px;align-items:center">
      <input type="text" value="${esc(h.key)}" onchange="window._apiHdrKey(${i},this.value)" placeholder="Header" style="flex:1;font-size:11px;padding:5px 8px"/>
      <input type="text" value="${esc(h.value)}" onchange="window._apiHdrVal(${i},this.value)" placeholder="Value" style="flex:1;font-size:11px;padding:5px 8px"/>
      <button onclick="window._apiHdrDel(${i})" style="background:transparent;border:none;color:#f87171;cursor:pointer;font-size:13px">✕</button>
    </div>`).join('');
  }

  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  window._apiHdrKey = (i, v) => { headers[i].key = v; };
  window._apiHdrVal = (i, v) => { headers[i].value = v; };
  window._apiHdrDel = (i) => { headers.splice(i, 1); renderHeaders(); };

  $('btn-api-add-header')?.addEventListener('click', () => { headers.push({ key: '', value: '' }); renderHeaders(); });
  $('api-url')?.addEventListener('input', () => renderSaved());

  $('btn-api-send')?.addEventListener('click', async () => {
    const url = $('api-url').value.trim();
    if (!url) return;
    const method = $('api-method').value;
    const body = $('api-body').value.trim();
    const start = Date.now();

    const opts = { method, headers: {} };
    headers.forEach(h => { if (h.key) opts.headers[h.key] = h.value; });
    if (['POST', 'PUT', 'PATCH'].includes(method) && body) opts.body = body;

    const respEl = $('api-response');
    const statusEl = $('api-status-code');
    const timeEl = $('api-time');
    respEl.innerHTML = '<p style="color:#52525b">Sending request…</p>';

    try {
      const res = await fetch(url, opts);
      const elapsed = Date.now() - start;
      statusEl.textContent = `${res.status} ${res.statusText}`;
      statusEl.style.display = 'inline-flex';
      statusEl.className = `tag ${res.ok ? 'tag-g' : 'tag-r'}`;
      timeEl.textContent = `${elapsed}ms`;

      let data;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('json')) { data = JSON.stringify(await res.json(), null, 2); }
      else { data = await res.text(); }

      respEl.innerHTML = `<pre style="margin:0;white-space:pre-wrap;word-break:break-all;color:${res.ok ? '#86efac' : '#f87171'}">${escLong(data)}</pre>`;
    } catch (err) {
      statusEl.textContent = 'Error'; statusEl.className = 'tag tag-r'; statusEl.style.display = 'inline-flex';
      respEl.innerHTML = `<pre style="margin:0;color:#f87171">${escLong(err.message)}</pre>`;
    }
  });

  function escLong(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  // Save/load requests
  function getSaved() { try { return JSON.parse(localStorage.getItem('cw_api_reqs') || '[]'); } catch { return []; } }
  function saveSaved(r) { localStorage.setItem('cw_api_reqs', JSON.stringify(r)); }

  function renderSaved() {
    const el = $('api-saved');
    const reqs = getSaved();
    setPanelEmptyState('apitester', !reqs.length && !$('api-url')?.value.trim());
    if (!reqs.length) { el.innerHTML = '<p style="font-size:11px;color:#52525b">No saved requests yet.</p>'; return; }
    el.innerHTML = reqs.map((r, i) => `<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:6px;background:rgba(255,255,255,.02);cursor:pointer" onclick="window._apiLoadSaved(${i})">
      <span class="tag tag-b" style="font-size:9px">${r.method}</span>
      <span style="font-size:11px;color:#71717a;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.url)}</span>
      <button onclick="event.stopPropagation();window._apiDelSaved(${i})" style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:12px">✕</button>
    </div>`).join('');
  }
  window._renderAPISaved = renderSaved;

  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  $('btn-api-save-req')?.addEventListener('click', () => {
    const url = $('api-url').value.trim(); if (!url) return;
    const reqs = getSaved();
    reqs.unshift({ method: $('api-method').value, url, headers: [...headers], body: $('api-body').value });
    saveSaved(reqs.slice(0, 20)); renderSaved();
  });

  window._apiLoadSaved = (i) => {
    const r = getSaved()[i]; if (!r) return;
    $('api-method').value = r.method; $('api-url').value = r.url; $('api-body').value = r.body || '';
    headers = r.headers || []; renderHeaders();
  };

  window._apiDelSaved = (i) => { const reqs = getSaved(); reqs.splice(i, 1); saveSaved(reqs); renderSaved(); };

  renderHeaders(); renderSaved();
}

// ── 5. RSS Feed Reader ───────────────────────────────
async function initRSS() {
  if (!$('rss-url-input')) return;
  if (initRSS._inited) { window._renderRSSFeeds?.(); return; }
  initRSS._inited = true;

  function getFeeds() { try { return JSON.parse(localStorage.getItem('cw_rss_feeds') || '[]'); } catch { return []; } }
  function saveFeeds(f) { localStorage.setItem('cw_rss_feeds', JSON.stringify(f)); }
  let activeFeedIdx = -1;

  async function parseRSS(url) {
    // Use a CORS proxy — rss2json is free and reliable
    const proxy = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}`;
    const res = await fetch(proxy);
    return res.json();
  }

  function normalizeFeedUrl(raw) {
    const value = raw.trim();
    if (!value) return null;
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol)) return null;
      return url.href;
    } catch {
      return null;
    }
  }

  async function loadFeed(url) {
    const articles = $('rss-articles');
    articles.innerHTML = '<p style="font-size:12px;color:#52525b">Loading feed…</p>';
    try {
      const data = await parseRSS(url);
      if (data.status !== 'ok') { articles.innerHTML = '<p style="font-size:12px;color:#f87171">Failed to load feed.</p>'; return; }
      articles.innerHTML = data.items.map(item => {
        const date = item.pubDate ? new Date(item.pubDate).toLocaleDateString() : '';
        const safeLink = esc(item.link);
        return `<div style="padding:12px;border-radius:8px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05);cursor:pointer;transition:border-color .15s" onmouseenter="this.style.borderColor='rgba(255,255,255,.12)'" onmouseleave="this.style.borderColor='rgba(255,255,255,.05)'">
          <a href="${safeLink}" target="_blank" rel="noopener" style="font-size:13px;font-weight:600;color:#a78bfa;text-decoration:none;line-height:1.4">${esc(item.title)}</a>
          ${item.author ? `<p style="font-size:10px;color:#52525b;margin:3px 0 0">by ${esc(item.author)}</p>` : ''}
          ${item.description ? `<p style="font-size:11px;color:#71717a;margin:4px 0 0;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(item.description.replace(/<[^>]*>/g, ''))}</p>` : ''}
          ${date ? `<p style="font-size:10px;color:#3a3840;margin:4px 0 0">${date}</p>` : ''}
        </div>`;
      }).join('');
    } catch { articles.innerHTML = '<p style="font-size:12px;color:#f87171">Error loading feed.</p>'; }
  }

  function renderTabs() {
    const feeds = getFeeds();
    const tabs = $('rss-feed-tabs');
    setPanelEmptyState('rss', !feeds.length);
    tabs.innerHTML = feeds.map((f, i) => `<button class="btn ${i === activeFeedIdx ? 'btn-p' : 'btn-g'}" onclick="window._rssSwitch(${i})" style="font-size:10px;padding:3px 10px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)} <span style="cursor:pointer" onclick="event.stopPropagation();window._rssDel(${i})">✕</span></button>`).join('');
  }

  window._renderRSSFeeds = renderTabs;

  $('btn-rss-add')?.addEventListener('click', () => {
    const url = normalizeFeedUrl($('rss-url-input').value);
    if (!url) {
      $('rss-articles').innerHTML = '<p style="font-size:12px;color:#f87171">Enter a valid http or https feed URL.</p>';
      return;
    }
    const feeds = getFeeds();
    const name = new URL(url).hostname.replace('www.', '');
    feeds.push({ name, url }); saveFeeds(feeds);
    $('rss-url-input').value = '';
    activeFeedIdx = feeds.length - 1;
    renderTabs(); loadFeed(url);
  });

  document.querySelectorAll('.rss-quick').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      const feeds = getFeeds();
      const exists = feeds.findIndex(f => f.url === url);
      if (exists >= 0) { activeFeedIdx = exists; }
      else {
        const name = new URL(url).hostname.replace('www.', '');
        feeds.push({ name, url }); saveFeeds(feeds);
        activeFeedIdx = feeds.length - 1;
      }
      renderTabs(); loadFeed(url);
    });
  });

  window._rssSwitch = (i) => { activeFeedIdx = i; renderTabs(); loadFeed(getFeeds()[i].url); };
  window._rssDel = (i) => { const feeds = getFeeds(); feeds.splice(i, 1); saveFeeds(feeds); activeFeedIdx = Math.min(activeFeedIdx, feeds.length - 1); renderTabs(); if (activeFeedIdx >= 0) loadFeed(feeds[activeFeedIdx].url); else $('rss-articles').innerHTML = '<p style="font-size:12px;color:#52525b">No feeds.</p>'; };

  renderTabs();
  if (getFeeds().length) { activeFeedIdx = 0; renderTabs(); loadFeed(getFeeds()[0].url); }
}

// ── 6. Meeting / Standup Notes ───────────────────────
function initStandupNotes() {
  if (!$('standup-notes')) return;

  function getNotes() { try { return JSON.parse(localStorage.getItem('cw_standup') || '[]'); } catch { return []; } }
  function saveNotes(n) { localStorage.setItem('cw_standup', JSON.stringify(n)); }

  function renderNotes() {
    const wrap = $('standup-notes');
    const notes = getNotes().sort((a, b) => b.date - a.date);
    if (!notes.length) { wrap.innerHTML = '<p style="font-size:12px;color:#52525b">No standup notes yet. Click "+ New" to start.</p>'; return; }
    wrap.innerHTML = notes.map((n, i) => `<div style="padding:12px;border-radius:8px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span class="tag tag-p" style="font-size:9px">${new Date(n.date).toLocaleDateString()}</span>
        <button onclick="window._standupDel(${i})" style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:12px">✕</button>
      </div>
      <div style="font-size:12px;color:#d4d4d8;line-height:1.5;white-space:pre-wrap">${esc(n.text)}</div>
    </div>`).join('');
  }

  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function todayTemplate() {
    return `**Yesterday:**\n\n**Today:**\n\n**Blockers:**`;
  }

  $('btn-standup-new')?.addEventListener('click', () => {
    const notes = getNotes();
    notes.push({ date: Date.now(), text: todayTemplate() });
    saveNotes(notes); renderNotes();
    // Focus the newest note for editing
    const el = $('standup-notes').querySelector('div[style*="white-space:pre-wrap"]');
    if (el) {
      el.contentEditable = 'true';
      el.focus();
      el.addEventListener('blur', () => {
        el.contentEditable = 'false';
        const notes = getNotes();
        notes[0].text = el.textContent;
        saveNotes(notes);
      });
    }
  });

  $('btn-standup-today')?.addEventListener('click', () => {
    const notes = getNotes();
    const today = notes.find(n => new Date(n.date).toDateString() === new Date().toDateString());
    if (!today) { $('standup-notes').innerHTML = '<p style="font-size:12px;color:#52525b">No standup note for today yet. Click "+ New" to create one.</p>'; return; }
    const wrap = $('standup-notes');
    wrap.innerHTML = `<div style="padding:12px;border-radius:8px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05)">
      <span class="tag tag-p" style="font-size:9px">Today</span>
      <div contenteditable="true" style="font-size:12px;color:#d4d4d8;line-height:1.5;white-space:pre-wrap;margin-top:6px;outline:none" id="standup-today-edit">${esc(today.text)}</div>
    </div>`;
    $('standup-today-edit')?.addEventListener('blur', () => {
      today.text = $('standup-today-edit').textContent;
      saveNotes(notes);
    });
  });

  window._standupDel = (i) => { const notes = getNotes(); notes.splice(i, 1); saveNotes(notes); renderNotes(); };

  renderNotes();
}

// ── 7. Color Palette Picker ──────────────────────────
function initPalettePicker() {
  if (!$('palette-modal')) return;

  const PRESETS = [
    { name: 'Ocean', colors: ['#0ea5e9', '#0284c7', '#0369a1', '#075985', '#0c4a6e'] },
    { name: 'Sunset', colors: ['#f97316', '#ea580c', '#dc2626', '#f59e0b', '#fbbf24'] },
    { name: 'Forest', colors: ['#22c55e', '#16a34a', '#15803d', '#4ade80', '#86efac'] },
    { name: 'Berry', colors: ['#a855f7', '#9333ea', '#7c3aed', '#c084fc', '#e9d5ff'] },
    { name: 'Rose', colors: ['#f43f5e', '#e11d48', '#fb7185', '#fda4af', '#ffe4e6'] },
    { name: 'Slate', colors: ['#64748b', '#475569', '#334155', '#94a3b8', '#cbd5e1'] },
  ];

  let currentPalette = [];

  function renderPresets() {
    const wrap = $('palette-presets');
    wrap.innerHTML = PRESETS.map((p, i) => `<button class="btn btn-g" onclick="window._paletteLoad(${i})" style="font-size:10px;padding:4px 10px;display:flex;gap:3px;align-items:center">
      ${p.colors.map(c => `<span style="width:10px;height:10px;border-radius:50%;background:${c};display:inline-block"></span>`).join('')}
      ${p.name}
    </button>`).join('');
  }

  function renderPalette(colors) {
    const wrap = $('palette-extracted');
    if (!colors.length) { wrap.innerHTML = '<p style="font-size:12px;color:#52525b">No colors yet.</p>'; return; }
    wrap.innerHTML = colors.map(c => `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer" onclick="navigator.clipboard.writeText('${c}')">
      <div style="width:48px;height:48px;border-radius:8px;background:${c};border:1px solid rgba(255,255,255,.1)"></div>
      <span style="font-size:9px;color:#71717a;font-family:'JetBrains Mono',monospace">${c}</span>
    </div>`).join('');
  }

  $('btn-palette-extract')?.addEventListener('click', async () => {
    // Simulate extraction (real extraction would need a proxy + canvas analysis)
    const hue = Math.floor(Math.random() * 360);
    currentPalette = [
      hslToHex(hue, 70, 55), hslToHex(hue, 65, 45), hslToHex(hue, 60, 35),
      hslToHex(hue + 30, 50, 60), hslToHex(hue - 30, 55, 65)
    ];
    renderPalette(currentPalette);
  });

  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => { const k = (n + h / 30) % 12; const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1); return Math.round(255 * color).toString(16).padStart(2, '0'); };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  window._paletteLoad = (i) => { currentPalette = PRESETS[i].colors; renderPalette(currentPalette); };

  $('btn-palette-copy')?.addEventListener('click', () => {
    if (!currentPalette.length) return;
    const css = `:root {\n${currentPalette.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n')}\n}`;
    navigator.clipboard.writeText(css);
  });

  $('btn-palette-save')?.addEventListener('click', () => {
    if (!currentPalette.length) return;
    const palettes = JSON.parse(localStorage.getItem('cw_palettes') || '[]');
    const name = prompt('Palette name:') || `Palette ${palettes.length + 1}`;
    palettes.push({ name, colors: currentPalette });
    localStorage.setItem('cw_palettes', JSON.stringify(palettes));
  });

  $('palette-modal-close')?.addEventListener('click', () => { $('palette-modal').style.display = 'none'; });
  renderPresets(); renderPalette([]);
}

// ── 8. Dev Commands Reference ────────────────────────
function initDevRef() {
  if (!$('devref-modal')) return;

  const COMMANDS = [
    { cat: 'Git', cmds: [
      { cmd: 'git status', desc: 'Show working tree status' },
      { cmd: 'git log --oneline -10', desc: 'Show last 10 commits' },
      { cmd: 'git branch -a', desc: 'List all branches' },
      { cmd: 'git stash && git stash pop', desc: 'Stash and restore changes' },
      { cmd: 'git rebase -i HEAD~3', desc: 'Interactive rebase last 3' },
      { cmd: 'git diff --staged', desc: 'Show staged changes' },
    ]},
    { cat: 'Docker', cmds: [
      { cmd: 'docker ps -a', desc: 'List all containers' },
      { cmd: 'docker compose up -d', desc: 'Start services in background' },
      { cmd: 'docker system prune -af', desc: 'Remove unused data' },
      { cmd: 'docker logs -f <container>', desc: 'Follow container logs' },
    ]},
    { cat: 'npm / Node', cmds: [
      { cmd: 'npm ls --depth=0', desc: 'List top-level dependencies' },
      { cmd: 'npx <package>', desc: 'Run package without installing' },
      { cmd: 'npm outdated', desc: 'Check for outdated packages' },
      { cmd: 'node --inspect', desc: 'Start Node with debugger' },
    ]},
    { cat: 'Linux / SSH', cmds: [
      { cmd: 'ssh user@host -i ~/.ssh/key', desc: 'Connect with key file' },
      { cmd: 'tmux new -s session', desc: 'Create tmux session' },
      { cmd: 'curl -sL url | bash', desc: 'Download and run script' },
      { cmd: 'tail -f /var/log/syslog', desc: 'Follow log file' },
      { cmd: 'du -sh * | sort -rh', desc: 'Show dir sizes sorted' },
    ]},
    { cat: 'Networking', cmds: [
      { cmd: 'nslookup domain.com', desc: 'DNS lookup' },
      { cmd: 'curl -I https://url', desc: 'Get response headers' },
      { cmd: 'netstat -tulpn', desc: 'Show listening ports' },
      { cmd: 'ping -c 4 host', desc: 'Ping 4 times' },
    ]},
  ];

  function render(filter = '') {
    const wrap = $('devref-list');
    const lq = filter.toLowerCase();
    let html = '';
    COMMANDS.forEach(cat => {
      const cmds = cat.cmds.filter(c => !lq || c.cmd.toLowerCase().includes(lq) || c.desc.toLowerCase().includes(lq) || cat.cat.toLowerCase().includes(lq));
      if (!cmds.length) return;
      html += `<p style="font-size:11px;color:#7c3aed;text-transform:uppercase;margin:12px 0 6px;font-weight:700">${cat.cat}</p>`;
      cmds.forEach(c => {
        html += `<div style="display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:6px;cursor:pointer;transition:background .1s" onmouseenter="this.style.background='rgba(255,255,255,.04)'" onmouseleave="this.style.background=''">
          <code style="flex:1;font-size:12px;color:#a78bfa;background:rgba(124,58,237,.08);padding:4px 8px;border-radius:4px">${esc(c.cmd)}</code>
          <span style="font-size:10px;color:#52525b;flex-shrink:0;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.desc}</span>
          <button onclick="navigator.clipboard.writeText('${c.cmd.replace(/'/g, "\\'")}')" style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:13px;flex-shrink:0" title="Copy">📋</button>
        </div>`;
      });
    });
    wrap.innerHTML = html || '<p style="color:#52525b;font-size:12px">No commands match.</p>';
  }

  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  $('btn-devref-open')?.addEventListener('click', () => { const m = $('devref-modal'); m.style.display = 'flex'; render(); });
  $('devref-modal-close')?.addEventListener('click', () => { $('devref-modal').style.display = 'none'; });
  $('devref-search')?.addEventListener('input', e => render(e.target.value));
  render();
}

// ── 9. Theme Presets ─────────────────────────────────
function initThemePresets() {
  if (!$('theme-modal')) return;

  const THEMES = [
    { name: 'Default Dark', bg: '#0d0c10', accent: '#7c3aed', text: '#e5e1e7' },
    { name: 'Midnight Blue', bg: '#0c1222', accent: '#3b82f6', text: '#e2e8f0' },
    { name: 'Forest', bg: '#0a1a0f', accent: '#22c55e', text: '#dcfce7' },
    { name: 'Sunset', bg: '#1a0a0a', accent: '#f97316', text: '#fef3c7' },
    { name: 'Rose', bg: '#1a0a14', accent: '#f43f5e', text: '#ffe4e6' },
    { name: 'Nord', bg: '#2e3440', accent: '#88c0d0', text: '#d8dee9' },
  ];

  function renderPresets() {
    const wrap = $('theme-presets');
    wrap.innerHTML = THEMES.map((t, i) => `<div onclick="window._themeApply(${i})" style="padding:14px;border-radius:10px;cursor:pointer;border:2px solid rgba(255,255,255,.06);transition:border-color .15s;background:${t.bg}" onmouseenter="this.style.borderColor='${t.accent}'" onmouseleave="this.style.borderColor='rgba(255,255,255,.06)'">
      <div style="display:flex;gap:5px;margin-bottom:8px">
        <span style="width:20px;height:20px;border-radius:50%;background:${t.bg};border:1px solid rgba(255,255,255,.15);display:inline-block"></span>
        <span style="width:20px;height:20px;border-radius:50%;background:${t.accent};display:inline-block"></span>
        <span style="width:20px;height:20px;border-radius:50%;background:${t.text};display:inline-block"></span>
      </div>
      <p style="font-size:11px;color:${t.text};font-weight:600;margin:0">${t.name}</p>
    </div>`).join('');
  }

  window._themeApply = (i) => {
    const t = THEMES[i];
    applyTheme(t.bg, t.accent, t.text);
  };

  function applyTheme(bg, accent, text) {
    document.body.style.background = bg;
    document.documentElement.style.setProperty('--accent', accent);
    document.body.style.color = text;
    localStorage.setItem('cw_theme', JSON.stringify({ bg, accent, text }));
  }

  // Load saved theme
  try {
    const saved = JSON.parse(localStorage.getItem('cw_theme'));
    if (saved) applyTheme(saved.bg, saved.accent, saved.text);
  } catch {}

  $('btn-theme-apply')?.addEventListener('click', () => {
    applyTheme($('theme-bg').value, $('theme-accent').value, $('theme-text').value);
  });

  $('btn-theme-save')?.addEventListener('click', () => {
    const name = prompt('Theme name:'); if (!name) return;
    const themes = JSON.parse(localStorage.getItem('cw_themes') || '[]');
    themes.push({ name, bg: $('theme-bg').value, accent: $('theme-accent').value, text: $('theme-text').value });
    localStorage.setItem('cw_themes', JSON.stringify(themes));
  });

  $('theme-modal-close')?.addEventListener('click', () => { $('theme-modal').style.display = 'none'; });
  renderPresets();
}

// ── 10. Layout Customization (drag reorder) ──────────
function initLayoutEditor() {
  const DEFAULT_ORDER = ['greeting', 'clock', 'search', 'shortcuts', 'weather', 'quote', 'recent', 'news', 'adblocker', 'crypto', 'calendar'];
  const LABELS = { greeting: '👋 Greeting', clock: '🕐 Clock', search: '🔍 Search', shortcuts: '⚡ Shortcuts', weather: '🌤 Weather', quote: '💬 Quote', recent: '📑 Recent Tabs', news: '📰 News', adblocker: '🛡 Ad Blocker', crypto: '💰 Crypto', calendar: '📅 Calendar' };

  function getOrder() { try { return JSON.parse(localStorage.getItem('cw_layout') || '[]'); } catch { return DEFAULT_ORDER; } }

  $('btn-layout-open')?.addEventListener('click', () => {
    const editor = $('layout-editor');
    editor.style.display = editor.style.display === 'none' ? 'block' : 'none';
    renderLayout();
  });

  function renderLayout() {
    const order = getOrder();
    const list = $('layout-list');
    list.innerHTML = order.map((key, i) => `<div draggable="true" ondragstart="window._layoutDragStart(event,${i})" ondragover="event.preventDefault()" ondrop="window._layoutDrop(event,${i})" style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:6px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);cursor:grab">
      <span style="color:#52525b;font-size:14px;cursor:grab">⠿</span>
      <span style="font-size:12px;color:#d4d4d8;flex:1">${LABELS[key] || key}</span>
    </div>`).join('');
  }

  let dragIdx = null;
  window._layoutDragStart = (e, i) => { dragIdx = i; };
  window._layoutDrop = (e, targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const order = getOrder();
    const [item] = order.splice(dragIdx, 1);
    order.splice(targetIdx, 0, item);
    localStorage.setItem('cw_layout', JSON.stringify(order));
    dragIdx = null;
    renderLayout();
  };

  $('btn-layout-reset')?.addEventListener('click', () => {
    localStorage.removeItem('cw_layout');
    renderLayout();
  });
}

// ── 11. Collections (Bookmarks) ──────────────────────
function initCollections() {
  const modal = $('collections-modal');
  if (!modal) return;

  function getCollections() { try { return JSON.parse(localStorage.getItem('cw_collections') || '{}'); } catch { return {}; } }
  function saveCollections(c) { localStorage.setItem('cw_collections', JSON.stringify(c)); }

  function renderCollections() {
    const cols = getCollections();
    const wrap = $('collections-list');
    const names = Object.keys(cols);
    if (!names.length) { wrap.innerHTML = '<p style="font-size:12px;color:#52525b">No collections yet. Create one above.</p>'; return; }
    wrap.innerHTML = names.map(name => `<details style="margin-bottom:10px">
      <summary style="font-size:13px;font-weight:700;color:#d4d4d8;cursor:pointer;padding:6px 0;display:flex;align-items:center;justify-content:space-between">
        <span>📁 ${esc(name)} (${cols[name].length})</span>
        <button onclick="event.preventDefault();event.stopPropagation();window._collDel('${esc(name)}')" style="background:transparent;border:none;color:#f87171;cursor:pointer;font-size:12px">🗑️</button>
      </summary>
      <div style="padding:6px 0 6px 16px;display:flex;flex-direction:column;gap:4px">
        ${cols[name].map((b, i) => `<div style="display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:6px;background:rgba(255,255,255,.02)">
          <a href="${esc(b.url)}" target="_blank" style="font-size:12px;color:#a78bfa;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none">${esc(b.title)}</a>
          <button onclick="window._collItemDel('${esc(name)}',${i})" style="background:transparent;border:none;color:#52525b;cursor:pointer;font-size:11px">✕</button>
        </div>`).join('')}
        <div style="display:flex;gap:6px;margin-top:4px">
          <input type="text" id="coll-add-url-${name}" placeholder="URL" style="flex:1;font-size:10px;padding:3px 6px"/>
          <input type="text" id="coll-add-title-${name}" placeholder="Title" style="flex:1;font-size:10px;padding:3px 6px"/>
          <button onclick="window._collAdd('${esc(name)}')" class="btn btn-g" style="font-size:9px;padding:2px 8px">+ Add</button>
        </div>
      </div>
    </details>`).join('');
  }

  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  $('btn-add-collection')?.addEventListener('click', () => {
    const name = $('collection-name-input').value.trim(); if (!name) return;
    const cols = getCollections();
    if (cols[name]) { alert('Collection already exists.'); return; }
    cols[name] = []; saveCollections(cols); $('collection-name-input').value = ''; renderCollections();
  });

  window._collDel = (name) => { if (!confirm(`Delete "${name}"?`)) return; const cols = getCollections(); delete cols[name]; saveCollections(cols); renderCollections(); };
  window._collItemDel = (name, i) => { const cols = getCollections(); cols[name].splice(i, 1); saveCollections(cols); renderCollections(); };
  window._collAdd = (name) => {
    const url = $(`coll-add-url-${name}`)?.value.trim();
    const title = $(`coll-add-title-${name}`)?.value.trim() || url;
    if (!url) return;
    const cols = getCollections();
    cols[name].push({ url, title }); saveCollections(cols); renderCollections();
  };

  $('collections-modal-close')?.addEventListener('click', () => { modal.style.display = 'none'; });
  renderCollections();
}

// ── 12. Bookmark Collections button on sidebar ───────
function initCollectionsButton() {
  // Add a "Collections" item to the sidebar if not present
  const sidebar = $('sidebar');
  if (!sidebar || sidebar.querySelector('[data-nav="collections"]')) return;
  const toggle = $('sidebar-toggle');
  const btn = document.createElement('div');
  btn.className = 'sbi';
  btn.dataset.nav = 'collections';
  btn.innerHTML = '<span class="material-symbols-outlined mi">collection</span><span class="sbi-label">Collections</span>';
  toggle.parentNode.insertBefore(btn, toggle);
  btn.addEventListener('click', () => {
    const modal = $('collections-modal');
    if (modal) { modal.style.display = 'flex'; initCollections(); }
  });
}

// ── 13. Screen Time / Tab Usage (enhanced) ──────────
function initScreenTimeEnhanced() {
  // Track page views and tab opens
  function getUsage() { try { return JSON.parse(localStorage.getItem('cw_usage') || '{}'); } catch { return {}; } }
  function saveUsage(u) { localStorage.setItem('cw_usage', JSON.stringify(u)); }

  const today = new Date().toISOString().slice(0, 10);
  const usage = getUsage();
  if (!usage[today]) usage[today] = { pages: 0, tabs: 0, domains: {} };
  usage[today].pages++;

  // Track domain from current URL
  try {
    const domain = new URL(window.location.href).hostname;
    if (!usage[today].domains[domain]) usage[today].domains[domain] = 0;
    usage[today].domains[domain]++;
  } catch {}

  saveUsage(usage);
}

// ═══════════════════════════════════════════════════════
//  BOOT HOOKS — wire new features into DOMContentLoaded
// ═══════════════════════════════════════════════════════

// Re-init boot to include new features
const origBoot = () => {}; // placeholder

// We need to re-register on DOMContentLoaded or just call them now if DOM is ready
// Since we're loaded, let's add a secondary boot:
function bootV8() {
  safe(initGreeting,       'greeting');
  safe(initTasks,          'tasks');
  safe(initWorkspaces,     'workspaces');
  safe(initAPITester,      'apiTester');
  safe(initRSS,            'rss');
  safe(initStandupNotes,   'standup');
  safe(initPalettePicker,  'palette');
  safe(initDevRef,         'devref');
  safe(initThemePresets,   'themes');
  safe(initLayoutEditor,   'layout');
  safe(initCollections,    'collections');
  safe(initCollectionsButton, 'collBtn');
  safe(initScreenTimeEnhanced, 'screenTime');
}

// Run if DOM already loaded, otherwise on event
if (document.readyState !== 'loading') bootV8();
else document.addEventListener('DOMContentLoaded', bootV8);

// Modal close handlers for all modals
document.addEventListener('click', e => {
  ['task-modal', 'workspace-modal', 'collections-modal', 'palette-modal', 'devref-modal', 'theme-modal'].forEach(id => {
    const modal = $(id);
    if (modal && e.target === modal) modal.style.display = 'none';
  });
});

// Keyboard shortcut: Escape closes modals
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    ['task-modal', 'workspace-modal', 'collections-modal', 'palette-modal', 'devref-modal', 'theme-modal'].forEach(id => {
      const m = $(id);
      if (m && m.style.display !== 'none') m.style.display = 'none';
    });
  }
});

// ── Collections sidebar trigger ─────────────────────
// Patch the sidebar nav to open collections modal
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav="collections"]');
  if (!nav) return;
  const modal = $('collections-modal');
  if (modal) { modal.style.display = 'flex'; modal.style.alignItems = 'center'; modal.style.justifyContent = 'center'; initCollections(); }
});
