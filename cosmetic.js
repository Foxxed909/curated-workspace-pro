'use strict';
// ── Curated Workspace — Cosmetic Filter v1 ────────────
// Hides empty ad containers left behind after network blocks.
// Runs only when ad blocker is enabled. Never touches content.

const AD_SELECTORS = [
  // Generic ad wrappers
  '[id^="ad-"],[id^="ads-"],[id^="adv-"],[id^="advert"]',
  '[class^="ad-"],[class^="ads-"],[class^="adv-"],[class*=" ad-"],[class*=" ads-"]',
  '[data-ad],[data-adunit],[data-advertisement]',
  // Google
  'ins.adsbygoogle','#google_ads_div','#googleads','.googad',
  'div[id^="google_ads"]','iframe[src*="googlesyndication"]',
  'iframe[src*="doubleclick"]','iframe[src*="googleadservices"]',
  // Taboola / Outbrain
  'div[id^="taboola"]','.trc_related_container','#outbrain_widget',
  '.ob-widget','[data-widget-id^="taboola"]',
  // Generic iframes that are clearly ads
  'iframe[src*="adnxs"]','iframe[src*="rubiconproject"]',
  'iframe[src*="pubmatic"]','iframe[src*="openx"]',
  'iframe[src*="criteo"]','iframe[src*="moatads"]',
  'iframe[src*="adsrvr"]','iframe[src*="amazon-adsystem"]',
  // Sponsored content labels
  '.sponsored-content','[class*="sponsored"]','[id*="sponsored"]',
  '[class*="promotion"][class*="ad"]',
  // Social share / tracking junk
  '.addtoany_share_save_container','.addthis_toolbox',
  // Cookie consent banners (optional — only cosmetic)
  '#onetrust-banner-sdk','#cookie-law-info-bar',
  '#cookieConsentContainer','.cc-window','#gdpr-banner',
  '#cookie-notice','#cookie-bar','.cookie-consent',
].join(',');

// Selector for empty containers that held blocked resources
const EMPTY_SELECTORS = [
  'ins.adsbygoogle',
  'div[id^="google_ads"]',
  'div[data-ad]',
  'div[data-adunit]',
].join(',');

let enabled = true;
let observer = null;

// Check if ad blocker is enabled by querying the declarativeNetRequest rulesets
// The ad blocker state is managed via the 'ads' ruleset, not a storage key
function checkAdBlockerState() {
  try {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }, res => {
      if (chrome.runtime.lastError) { enabled = true; return; } // Default to enabled on error
      enabled = res?.adsEnabled !== false;
      if (enabled) {
        cleanAds();
        startObserver();
      }
    });
  } catch {
    // If messaging fails, default to enabled
    enabled = true;
    cleanAds();
    startObserver();
  }
}

checkAdBlockerState();

chrome.storage.onChanged.addListener((changes) => {
  // Also listen for declarative ruleset changes via background messages
  if ('cosmeticEnabled' in changes) {
    enabled = changes.cosmeticEnabled.newValue !== false;
    if (enabled) { cleanAds(); startObserver(); }
    else { restoreAds(); stopObserver(); }
  }
});

function cleanAds() {
  try {
    // Hide elements matching known ad selectors
    document.querySelectorAll(AD_SELECTORS).forEach(el => {
      if (isLikelyAd(el)) hideEl(el);
    });
    // Hide empty ad containers (network-blocked iframes leave empty ins tags)
    document.querySelectorAll(EMPTY_SELECTORS).forEach(el => {
      if (el.offsetHeight === 0 || el.offsetWidth === 0 || isEmptyContainer(el)) hideEl(el);
    });
  } catch(e) {}
}

function isLikelyAd(el) {
  try {
    // Guard against non-element nodes, null, or SVG/Math elements
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName?.toLowerCase();
    if (!tag) return false;
    // Skip SVG, style, script, link, meta, head elements
    if (['svg','math','style','script','link','meta','head','noscript'].includes(tag)) return false;
    // Don't hide if it has substantial text content (could be editorial)
    // innerText can throw on cross-origin iframes or certain elements
    let text = '';
    try { text = el.innerText?.trim() || ''; } catch { return false; }
    if (text.length > 200) return false;
    // Don't hide if it's a nav, main, article, or header
    if (['nav','main','article','header','footer','section'].includes(tag)) return false;
    // Don't hide if it contains interactive form elements
    // querySelector can also throw on certain elements
    try {
      if (el.querySelector('input,select,textarea,button')) return false;
    } catch { return false; }
    return true;
  } catch { return false; }
}

function isEmptyContainer(el) {
  try {
    return !el?.innerHTML?.trim() || el.innerHTML.trim() === '&nbsp;';
  } catch { return false; }
}

function hideEl(el) {
  if (el.dataset.cwHidden) return;
  el.dataset.cwHidden = '1';
  el.dataset.cwOrigDisplay = el.style.display || '';
  el.dataset.cwOrigVisibility = el.style.visibility || '';
  // Collapse rather than display:none to avoid layout shifts
  el.style.setProperty('max-height', '0', 'important');
  el.style.setProperty('overflow', 'hidden', 'important');
  el.style.setProperty('padding', '0', 'important');
  el.style.setProperty('margin', '0', 'important');
  el.style.setProperty('border', 'none', 'important');
  el.style.setProperty('min-height', '0', 'important');
}

function restoreAds() {
  document.querySelectorAll('[data-cw-hidden]').forEach(el => {
    el.style.removeProperty('max-height');
    el.style.removeProperty('overflow');
    el.style.removeProperty('padding');
    el.style.removeProperty('margin');
    el.style.removeProperty('border');
    el.style.removeProperty('min-height');
    delete el.dataset.cwHidden;
  });
}

function startObserver() {
  if (observer) return;
  observer = new MutationObserver(mutations => {
    let shouldClean = false;
    for (const m of mutations) {
      if (m.addedNodes.length) { shouldClean = true; break; }
    }
    if (shouldClean) cleanAds();
  });
  observer.observe(document.body || document.documentElement, {
    childList: true, subtree: true
  });
}

function stopObserver() {
  observer?.disconnect();
  observer = null;
}

// Run on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', cleanAds);
} else {
  cleanAds();
}
