const checkbox = document.getElementById('enabled');
const status = document.getElementById('status');

function updateStatus(enabled) {
  status.textContent = enabled
    ? 'Suggestions are disabled on Google Search and YouTube.'
    : 'Extension paused — suggestions are allowed.';
}

chrome.storage.local.get('enabled').then(({ enabled = true }) => {
  checkbox.checked = enabled !== false;
  updateStatus(checkbox.checked);
}).catch(() => {
  updateStatus(checkbox.checked);
});

checkbox.addEventListener('change', async () => {
  updateStatus(checkbox.checked);
  try {
    await chrome.storage.local.set({ enabled: checkbox.checked });
  } catch (error) {
    console.error('Could not save preference:', error);
  }
});
