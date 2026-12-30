const googleCheckbox = document.getElementById('google-enabled');
const youtubeCheckbox = document.getElementById('youtube-enabled');
const status = document.getElementById('status');

const GOOGLE_ENABLED_KEY = 'googleEnabled';
const YOUTUBE_ENABLED_KEY = 'youtubeEnabled';
const LEGACY_ENABLED_KEY = 'enabled';

function updateStatus() {
  const g = googleCheckbox.checked;
  const y = youtubeCheckbox.checked;
  if (g && y) status.textContent = 'Suggestions are disabled on Google Search and YouTube.';
  else if (g) status.textContent = 'Suggestions are disabled on Google Search only.';
  else if (y) status.textContent = 'Suggestions are disabled on YouTube only.';
  else status.textContent = 'Extension paused — suggestions are allowed on both sites.';
}

function resolveValue(stored, key) {
  if (typeof stored[key] === 'boolean') return stored[key];
  return stored[LEGACY_ENABLED_KEY] !== false;
}

async function load() {
  try {
    const stored = await chrome.storage.local.get([GOOGLE_ENABLED_KEY, YOUTUBE_ENABLED_KEY, LEGACY_ENABLED_KEY]);
    googleCheckbox.checked = resolveValue(stored, GOOGLE_ENABLED_KEY);
    youtubeCheckbox.checked = resolveValue(stored, YOUTUBE_ENABLED_KEY);
  } catch {
    googleCheckbox.checked = true;
    youtubeCheckbox.checked = true;
  }
  updateStatus();
}

async function save() {
  updateStatus();
  try {
    await chrome.storage.local.set({
      [GOOGLE_ENABLED_KEY]: googleCheckbox.checked,
      [YOUTUBE_ENABLED_KEY]: youtubeCheckbox.checked
    });
  } catch (error) {
    console.error('Could not save preference:', error);
  }
}

googleCheckbox.addEventListener('change', save);
youtubeCheckbox.addEventListener('change', save);
load();
