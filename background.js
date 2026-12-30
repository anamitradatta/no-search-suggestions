const RULESET_ID = 'block-search-suggestions';
const ENABLED_KEY = 'enabled';

async function applyRuleset(enabled) {
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    enabled
      ? { enableRulesetIds: [RULESET_ID] }
      : { disableRulesetIds: [RULESET_ID] }
  );
}

async function syncFromStorage() {
  const { [ENABLED_KEY]: enabled = true } = await chrome.storage.local.get(ENABLED_KEY);
  await applyRuleset(enabled !== false);
}

chrome.runtime.onInstalled.addListener(syncFromStorage);
chrome.runtime.onStartup.addListener(syncFromStorage);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[ENABLED_KEY]) {
    applyRuleset(changes[ENABLED_KEY].newValue !== false);
  }
});
