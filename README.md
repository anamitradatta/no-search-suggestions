# No Search Suggestions

A Manifest V3 Chrome extension that stops search autocomplete dropdowns from appearing as you type on Google Search and YouTube.

## Install (unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder (`no-search-suggestions/`).
4. Open `https://www.google.com` or `https://www.youtube.com` and start typing — no suggestion dropdown should appear.

## Usage

Click the extension's icon in the toolbar to enable/disable blocking separately for:

- **Google Search**
- **YouTube**

Each preference persists across browser sessions.

## How it works

Two layers of defense:

1. **Network blocking (`rules_google.json`, `rules_youtube.json`)** — `declarativeNetRequest` rulesets block suggestion requests used by supported sites (each can be enabled/disabled independently from the popup):
   - Google Search: `https://<google-domain>/complete/search?...` (covers `google.com`, country domains like `google.co.uk`/`google.com.au`, and `suggestqueries.google.com`).
   - YouTube: `https://<youtube-domain>/complete/search?...` and `https://<youtube-domain>/suggest?...` (covers `youtube.com` and related YouTube domains).
2. **Page-level suppression (`content.js`)** — injected at `document_start` on supported domains. It injects CSS that hides known dropdown containers, sets `autocomplete="off"` and `aria-autocomplete="none"` on search inputs, and watches for dynamically added dropdowns so nothing can pop up even if a request path changes.

`background.js` keeps the per-site network rulesets enabled/disabled in sync with the popup toggles.

## Limitations

- **Chrome's New Tab Page and address bar (omnibox) are not affected.** Both are Chrome-internal
  UI: extensions cannot inject content scripts into `chrome://` pages, and their suggestions come
  from Chrome's own autocomplete service, which `declarativeNetRequest` cannot intercept.
  To disable those too, open `chrome://settings/syncSetup` and turn off
  **Autocomplete searches and URLs**. This turns off suggestions in the address bar
  and on the New Tab Page as well.
- Google/YouTube occasionally change suggestion endpoints or DOM structure. If a dropdown returns,
  open DevTools → Network, type in the search box, and look for the new suggestion request URL or
  DOM container; update `rules_google.json` / `rules_youtube.json` and the corresponding selectors/CSS in `content.js` accordingly.

## Development

Regenerate the PNG icons:

```bash
python3 tools/make_icons.py
```

Sanity-check the manifest, rules, and JavaScript syntax:

```bash
node test/validate.mjs
```
