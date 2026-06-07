'use strict';
// ── Ad Blocker Settings Page Script ───────────────────

const $ = id => document.getElementById(id);
function bgMsg(data, cb) {
  try { chrome.runtime.sendMessage(data, res => { if (chrome.runtime.lastError) { cb?.(null); return; } cb?.(res); }); }
  catch(e) { cb?.(null); }
}
const store = {
  get: (k, cb) => { try { chrome.storage.local.get(k, cb); } catch { cb?.({}); } },
  set: (d, cb) => { try { chrome.storage.local.set(d, cb || (() => {})); } catch {} }
};

// ── Load current state ────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  loadStats();
  loadToggles();
  loadWhitelist();
  loadCustomRules();
  loadTopDomains();
  setInterval(loadStats, 10000);
});

function loadStats() {
  bgMsg({ type: 'GET_STATUS' }, res => {
    if (!res) return;
    const n = res.blocked || 0;
    $('stat-total').textContent = n >= 1000 ? `${(n/1000).toFixed(1)}k` : n;
    $('stat-mb').textContent = `${((res.bandwidth||0)/1048576).toFixed(1)} MB`;

    const on = res.adsEnabled;
    $('master-toggle').checked = on;
    $('master-status').textContent = on
      ? 'Active — blocking ads and trackers across all sites'
      : 'Paused — ads are showing on all sites';
    $('master-status').style.color = on ? '#7c3aed' : '#71717a';
  });
  // Show rule count from storage (custom rules)
  store.get('customRules', d => {
    const custom = d.customRules || [];
    $('stat-rules').textContent = 150 + custom.length;
  });
}

function loadToggles() {
  bgMsg({ type: 'GET_STATUS' }, res => {
    if (!res) return;
    $('tog-ads').checked = !!res.adsEnabled;
    $('tog-https').checked = !!res.httpsEnabled;
    $('tog-3p-cookies').checked = !!res.cookiesEnabled;
  });
  store.get(['cosmeticEnabled', 'cosmeticCookies', 'trackingEnabled', 'socialEnabled'], d => {
    $('tog-cosmetic').checked = d.cosmeticEnabled !== false;
    $('tog-cookies-cosmetic').checked = !!d.cosmeticCookies;
    $('tog-tracking').checked = d.trackingEnabled !== false;
    $('tog-social').checked = d.socialEnabled !== false;
  });
}

// Master toggle
$('master-toggle').addEventListener('change', function() {
  bgMsg({ type: 'TOGGLE_RULESET', id: 'ads' }, () => loadStats());
});

// Ruleset toggles
$('tog-ads').addEventListener('change', function() { bgMsg({ type: 'TOGGLE_RULESET', id: 'ads' }); });
$('tog-https').addEventListener('change', function() { bgMsg({ type: 'TOGGLE_RULESET', id: 'https' }); });
$('tog-3p-cookies').addEventListener('change', function() { bgMsg({ type: 'TOGGLE_RULESET', id: 'cookies' }); });

// Storage-backed toggles
$('tog-cosmetic').addEventListener('change', function() {
  store.set({ cosmeticEnabled: this.checked });
  bgMsg({ type: 'TOGGLE_COSMETIC', enabled: this.checked });
});
$('tog-cookies-cosmetic').addEventListener('change', function() { store.set({ cosmeticCookies: this.checked }); });
$('tog-tracking').addEventListener('change', function() { store.set({ trackingEnabled: this.checked }); });
$('tog-social').addEventListener('change', function() { store.set({ socialEnabled: this.checked }); });

// ── Top Blocked Domains ───────────────────────────────
function loadTopDomains() {
  bgMsg({ type: 'GET_BLOCKED_BY_DOMAIN' }, res => {
    const data = res?.data || {};
    const list = $('top-domains');
    const sorted = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 8);
    list.innerHTML = '';
    if (!sorted.length) {
      list.innerHTML = '<p style="font-size:12px;color:#52525b">No data yet — browse a bit and come back.</p>';
      return;
    }
    const max = sorted[0][1];
    sorted.forEach(([domain, count]) => {
      const pct = Math.round((count / max) * 100);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:10px';
      const lbl = document.createElement('span');
      lbl.style.cssText = 'font-size:12px;font-family:"JetBrains Mono",monospace;color:#d4d4d8;width:180px;flex-shrink:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      lbl.textContent = domain;
      const bw = document.createElement('div');
      bw.className = 'bar-wrap';
      const bar = document.createElement('div');
      bar.className = 'bar'; bar.style.width = '0%';
      bw.appendChild(bar);
      const cnt = document.createElement('span');
      cnt.style.cssText = 'font-size:11px;color:#52525b;width:40px;text-align:right;flex-shrink:0';
      cnt.textContent = count;
      row.appendChild(lbl); row.appendChild(bw); row.appendChild(cnt);
      list.appendChild(row);
      setTimeout(() => bar.style.width = `${pct}%`, 100);
    });
  });
}

// ── Whitelist ─────────────────────────────────────────
function loadWhitelist() {
  bgMsg({ type: 'GET_WHITELIST' }, res => {
    const list = res?.list || [];
    renderWhitelist(list);
  });
}

function renderWhitelist(sites) {
  const list = $('whitelist-list');
  $('whitelist-count').textContent = `${sites.length} site${sites.length !== 1 ? 's' : ''}`;
  if (!sites.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No sites whitelisted. Add sites that break with the blocker on.</p>';
    return;
  }
  list.innerHTML = '';
  sites.forEach((site, i) => {
    const chip = document.createElement('div');
    chip.className = 'domain-chip';
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined mi';
    icon.style.cssText = 'font-size:14px;color:#86efac';
    icon.textContent = 'check_circle';
    const name = document.createElement('span');
    name.style.cssText = 'flex:1';
    name.textContent = site;
    const del = document.createElement('button');
    del.textContent = '×';
    del.title = 'Remove from whitelist';
    del.addEventListener('click', () => {
      const newList = sites.filter((_, j) => j !== i);
      bgMsg({ type: 'SET_WHITELIST', list: newList }, () => renderWhitelist(newList));
    });
    chip.appendChild(icon); chip.appendChild(name); chip.appendChild(del);
    list.appendChild(chip);
  });
}

$('btn-whitelist-add').addEventListener('click', () => {
  let domain = $('whitelist-input').value.trim().toLowerCase();
  if (!domain) return;
  // Strip protocol and path
  domain = domain.replace(/^https?:\/\//i, '').split('/')[0];
  bgMsg({ type: 'GET_WHITELIST' }, res => {
    const list = res?.list || [];
    if (list.includes(domain)) { $('whitelist-input').value = ''; return; }
    list.push(domain);
    bgMsg({ type: 'SET_WHITELIST', list }, () => {
      $('whitelist-input').value = '';
      renderWhitelist(list);
    });
  });
});
$('whitelist-input').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-whitelist-add').click(); });

// ── Custom Block Rules ────────────────────────────────

function loadCustomRules() {
  store.get('customRules', d => renderCustomRules(d.customRules || []));
}

function renderCustomRules(rules) {
  const list = $('custom-rules-list');
  if (!rules.length) {
    list.innerHTML = '<p style="font-size:12px;color:#52525b">No custom rules. Add domains you want to block.</p>';
    return;
  }
  list.innerHTML = '';
  rules.forEach((domain, i) => {
    const chip = document.createElement('div');
    chip.className = 'domain-chip';
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined mi';
    icon.style.cssText = 'font-size:14px;color:#f87171';
    icon.textContent = 'block';
    const name = document.createElement('span'); name.style.cssText = 'flex:1'; name.textContent = domain;
    const del = document.createElement('button'); del.textContent = '×';
    del.addEventListener('click', () => {
      const newRules = rules.filter((_, j) => j !== i);
      store.set({ customRules: newRules }, () => {
        applyCustomRules(newRules);
        renderCustomRules(newRules);
      });
    });
    chip.appendChild(icon); chip.appendChild(name); chip.appendChild(del);
    list.appendChild(chip);
  });
}

async function applyCustomRules(domains) {
  bgMsg({ type: 'APPLY_CUSTOM_RULES', domains });
}

$('btn-custom-add').addEventListener('click', () => {
  let domain = $('custom-rule-input').value.trim().toLowerCase();
  if (!domain) return;
  domain = domain.replace(/^https?:\/\//i, '').split('/')[0];
  store.get('customRules', d => {
    const rules = d.customRules || [];
    if (rules.includes(domain)) { $('custom-rule-input').value = ''; return; }
    rules.push(domain);
    store.set({ customRules: rules }, () => {
      applyCustomRules(rules);
      $('custom-rule-input').value = '';
      renderCustomRules(rules);
    });
  });
});
$('custom-rule-input').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-custom-add').click(); });

// ── Reset ─────────────────────────────────────────────
$('btn-reset-counts').addEventListener('click', () => {
  if (!confirm('Reset all block counts and domain stats?')) return;
  bgMsg({ type: 'RESET_STATS' }, () => {
    loadStats();
    loadTopDomains();
    $('stat-total').textContent = '0';
    $('stat-mb').textContent = '0 MB';
  });
});

$('btn-reset-all').addEventListener('click', () => {
  if (!confirm('Reset EVERYTHING — stats, whitelist, custom rules? This cannot be undone.')) return;
  store.set({ whitelist: [], customRules: [], blockedByDomain: {} }, () => {
    bgMsg({ type: 'RESET_ALL' }, () => {
      loadStats(); loadWhitelist(); loadCustomRules(); loadTopDomains();
    });
  });
});
