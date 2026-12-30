(() => {
  'use strict';

  const GOOGLE_ENABLED_KEY = 'googleEnabled';
  const YOUTUBE_ENABLED_KEY = 'youtubeEnabled';
  const LEGACY_ENABLED_KEY = 'enabled';
  const STYLE_ID = 'no-search-suggestions-style';

  const host = location.hostname;
  const isYouTube = /(^|\.)youtube\.com$/.test(host) || /(^|\.)youtube-nocookie\.com$/.test(host);
  const isGoogle = !isYouTube && /(^|\.)google\./.test(host);
  const siteKey = isYouTube ? YOUTUBE_ENABLED_KEY : GOOGLE_ENABLED_KEY;

  // Network rules stop the suggestion requests; this stylesheet is the visual
  // fallback for dropdown markup sites may already have in the DOM.
  const GOOGLE_CSS = `
    .UUbT9,
    .U8SdJc,
    .Gy9Hze,
    .erkvQe,
    #lst-ib,
    .RNNXgb [role="listbox"],
    form[role="search"] [role="listbox"],
    [role="listbox"][aria-label*="suggestion" i],
    [aria-label*="Search suggestions" i],
    [aria-label*="Suggested searches" i] {
      display: none !important;
      visibility: hidden !important;
      height: 0 !important;
      overflow: hidden !important;
    }
  `;

  const YOUTUBE_CSS = `
    .sbdd_b,
    .sbsb_a,
    .sbdd_a,
    .gstl_50,
    .ytSuggestionComponentContainer,
    #i0.ytSearchboxComponentSuggestionsContainer,
    .ytSearchboxComponentSuggestionsContainer {
      display: none !important;
      visibility: hidden !important;
      height: 0 !important;
      overflow: hidden !important;
    }
  `;

  const GOOGLE_SUGGESTION_SELECTORS = [
    '.UUbT9',
    '.U8SdJc',
    '.Gy9Hze',
    '.erkvQe',
    '#lst-ib',
    '.RNNXgb [role="listbox"]',
    'form[role="search"] [role="listbox"]',
    '[role="listbox"][aria-label*="suggestion" i]',
    '[aria-label*="Search suggestions" i]',
    '[aria-label*="Suggested searches" i]'
  ];

  const YOUTUBE_SUGGESTION_SELECTORS = [
    '.sbdd_b',
    '.sbsb_a',
    '.sbdd_a',
    '.gstl_50',
    '.ytSuggestionComponentContainer',
    '.ytSearchboxComponentSuggestionsContainer',
    '.ytSearchboxComponentDesktopSuggestionContainer'
  ];

  const GOOGLE_INPUT_SELECTORS = [
    'textarea[name="q"]',
    'input[name="q"]',
    '.RNNXgb input',
    'form[role="search"] input',
    'form[role="search"] textarea'
  ];

  const YOUTUBE_INPUT_SELECTORS = [
    'input#search',
    'input.ytSearchboxComponentInput',
    'input[name="search_query"]'
  ];

  const CSS = isYouTube ? YOUTUBE_CSS : GOOGLE_CSS;
  const SUGGESTION_SELECTORS = (isYouTube ? YOUTUBE_SUGGESTION_SELECTORS : GOOGLE_SUGGESTION_SELECTORS).join(', ');
  const SEARCH_INPUT_SELECTORS = (isYouTube ? YOUTUBE_INPUT_SELECTORS : GOOGLE_INPUT_SELECTORS).join(', ');

  const listOriginals = new Map();
  const inputOriginals = new Map();
  let observer = null;
  let enabled = true;

  function hideLists(root) {
    if (!SUGGESTION_SELECTORS) return;
    for (const el of root.querySelectorAll(SUGGESTION_SELECTORS)) {
      if (!listOriginals.has(el)) {
        listOriginals.set(el, {
          hidden: el.getAttribute('hidden'),
          ariaHidden: el.getAttribute('aria-hidden'),
          display: el.style.getPropertyValue('display'),
          displayPriority: el.style.getPropertyPriority('display')
        });
      }
      el.setAttribute('hidden', '');
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('display', 'none', 'important');
    }
  }

  function neutralizeInput(input) {
    if (!inputOriginals.has(input)) {
      inputOriginals.set(input, {
        autocomplete: input.getAttribute('autocomplete'),
        ariaAutocomplete: input.getAttribute('aria-autocomplete')
      });
    }
    if (input.getAttribute('autocomplete') !== 'off') {
      input.setAttribute('autocomplete', 'off');
    }
    if (input.getAttribute('aria-autocomplete') !== 'none') {
      input.setAttribute('aria-autocomplete', 'none');
    }
  }

  function suppressAll(root = document) {
    hideLists(root);
    if (!SEARCH_INPUT_SELECTORS) return;
    for (const input of root.querySelectorAll(SEARCH_INPUT_SELECTORS)) {
      neutralizeInput(input);
    }
  }

  function restoreAttribute(el, name, value) {
    if (value === null) el.removeAttribute(name);
    else el.setAttribute(name, value);
  }

  function start() {
    if (observer) return;
    if (!isGoogle && !isYouTube) return;

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);

    suppressAll();

    observer = new MutationObserver((mutations) => {
      let fullScan = false;
      for (const mutation of mutations) {
        if (mutation.type === 'attributes') {
          const target = mutation.target;
          if (target instanceof Element && SEARCH_INPUT_SELECTORS && target.matches(SEARCH_INPUT_SELECTORS)) {
            neutralizeInput(target);
          }
        } else {
          fullScan = true;
        }
      }
      if (fullScan) suppressAll();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['autocomplete', 'aria-autocomplete']
    });
  }

  function stop() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    document.getElementById(STYLE_ID)?.remove();

    for (const [el, original] of listOriginals) {
      restoreAttribute(el, 'hidden', original.hidden);
      restoreAttribute(el, 'aria-hidden', original.ariaHidden);
      el.style.setProperty('display', original.display, original.displayPriority);
    }
    listOriginals.clear();

    for (const [input, original] of inputOriginals) {
      restoreAttribute(input, 'autocomplete', original.autocomplete);
      restoreAttribute(input, 'aria-autocomplete', original.ariaAutocomplete);
    }
    inputOriginals.clear();
  }

  function setEnabled(next) {
    enabled = next;
    if (enabled) start();
    else stop();
  }

  // Assume enabled at document_start to avoid a flash of suggestions, then
  // apply the persisted user preference as soon as storage is readable.
  if (enabled) start();

  chrome.storage.local.get([siteKey, LEGACY_ENABLED_KEY]).then((stored) => {
    const value = typeof stored[siteKey] === 'boolean' ? stored[siteKey] : stored[LEGACY_ENABLED_KEY];
    setEnabled(value !== false);
  }).catch(() => {});

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (changes[siteKey]) {
      setEnabled(changes[siteKey].newValue !== false);
    } else if (changes[LEGACY_ENABLED_KEY] && typeof changes[siteKey] === 'undefined') {
      // Legacy fallback only when the per-site key is not present.
      setEnabled(changes[LEGACY_ENABLED_KEY].newValue !== false);
    }
  });
})();
