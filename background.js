const GOOGLE_RULESET_ID = 'block-google-suggestions';
const YOUTUBE_RULESET_ID = 'block-youtube-suggestions';
const GOOGLE_ENABLED_KEY = 'googleEnabled';
const YOUTUBE_ENABLED_KEY = 'youtubeEnabled';
const LEGACY_ENABLED_KEY = 'enabled';

async function applyRuleset(rulesetId, enabled) {
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    enabled ? { enableRulesetIds: [rulesetId] } : { disableRulesetIds: [rulesetId] }
  );
}

async function syncFromStorage() {
  const stored = await chrome.storage.local.get([
    GOOGLE_ENABLED_KEY,
    YOUTUBE_ENABLED_KEY,
    LEGACY_ENABLED_KEY
  ]);
  const legacy = stored[LEGACY_ENABLED_KEY];
  const googleEnabled =
    typeof stored[GOOGLE_ENABLED_KEY] === 'boolean'
      ? stored[GOOGLE_ENABLED_KEY]
      : legacy !== false;
  const youtubeEnabled =
    typeof stored[YOUTUBE_ENABLED_KEY] === 'boolean'
      ? stored[YOUTUBE_ENABLED_KEY]
      : legacy !== false;

  await Promise.all([
    applyRuleset(GOOGLE_RULESET_ID, googleEnabled),
    applyRuleset(YOUTUBE_RULESET_ID, youtubeEnabled)
  ]);

  // Migrate legacy single toggle to per-site toggles.
  if (
    typeof stored[GOOGLE_ENABLED_KEY] !== 'boolean' ||
    typeof stored[YOUTUBE_ENABLED_KEY] !== 'boolean'
  ) {
    await chrome.storage.local.set({
      [GOOGLE_ENABLED_KEY]: googleEnabled,
      [YOUTUBE_ENABLED_KEY]: youtubeEnabled
    });
  }
}

chrome.runtime.onInstalled.addListener(syncFromStorage);
chrome.runtime.onStartup.addListener(syncFromStorage);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;
  if (changes[GOOGLE_ENABLED_KEY]) {
    applyRuleset(GOOGLE_RULESET_ID, changes[GOOGLE_ENABLED_KEY].newValue !== false);
  }
  if (changes[YOUTUBE_ENABLED_KEY]) {
    applyRuleset(YOUTUBE_RULESET_ID, changes[YOUTUBE_ENABLED_KEY].newValue !== false);
  }
  // Support legacy key updates (e.g. older clients/tests).
  if (changes[LEGACY_ENABLED_KEY]) {
    const enabled = changes[LEGACY_ENABLED_KEY].newValue !== false;
    applyRuleset(GOOGLE_RULESET_ID, enabled);
    applyRuleset(YOUTUBE_RULESET_ID, enabled);
  }
});
