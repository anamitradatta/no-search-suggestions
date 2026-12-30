(() => {
  'use strict';

  const ENABLED_KEY = 'enabled';
  const STYLE_ID = 'no-search-suggestions-style';

  // Network rules stop the suggestion requests; this stylesheet is the visual
  // fallback for dropdown markup sites may already have in the DOM.
  const CSS = `
    /* Google Search */
    .UUbT9,
    .U8SdJc,
    .Gy9Hze,
    .erkvQe,
    #lst-ib,
    .RNNXgb [role="listbox"],
    form[role="search"] [role="listbox"],
    [role="listbox"][aria-label*="suggestion" i],
    [aria-label*="Search suggestions" i],
    [aria-label*="Suggested searches" i],
    /* YouTube */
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

  const SUGGESTION_SELECTORS = [
    // Google Search
    '.UUbT9',
    '.U8SdJc',
    '.Gy9Hze',
    '.erkvQe',
    '#lst-ib',
    '.RNNXgb [role="listbox"]',
    'form[role="search"] [role="listbox"]',
    '[role="listbox"][aria-label*="suggestion" i]',
    '[aria-label*="Search suggestions" i]',
    '[aria-label*="Suggested searches" i]',
    // YouTube
    '.sbdd_b',
    '.sbsb_a',
    '.sbdd_a',
    '.gstl_50',
    '.ytSuggestionComponentContainer',
    '.ytSearchboxComponentSuggestionsContainer',
    '.ytSearchboxComponentDesktopSuggestionContainer'
  ].join(', ');

  const SEARCH_INPUT_SELECTORS = [
    // Google Search
    'textarea[name="q"]',
    'input[name="q"]',
    '.RNNXgb input',
    'form[role="search"] input',
    'form[role="search"] textarea',
    // YouTube
    'input#search',
    'input.ytSearchboxComponentInput',
    'input[name="search_query"]'
  ].join(', ');

  const listOriginals = new Map();
  const inputOriginals = new Map();
  let observer = null;
  let enabled = true;

  function hideLists(root) {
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
          if (target instanceof Element && target.matches(SEARCH_INPUT_SELECTORS)) {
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

  chrome.storage.local.get(ENABLED_KEY).then(({ [ENABLED_KEY]: value }) => {
    setEnabled(value !== false);
  }).catch(() => {});

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes[ENABLED_KEY]) {
      setEnabled(changes[ENABLED_KEY].newValue !== false);
    }
  });
})();
