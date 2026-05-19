import './popup.css';
import { getSettings, saveSettings } from '../shared/storage';
import { Theme, ExpandDepth, FontSize } from '../shared/types';

async function init(): Promise<void> {
  const settings = await getSettings();

  const enabledToggle = document.getElementById('toggle-enabled') as HTMLInputElement;
  const themeSelect = document.getElementById('select-theme') as HTMLSelectElement;
  const depthSelect = document.getElementById('select-depth') as HTMLSelectElement;
  const fontSelect = document.getElementById('select-font') as HTMLSelectElement;
  const mainSettings = document.getElementById('main-settings') as HTMLDivElement;
  const statusMsg = document.getElementById('status-msg') as HTMLElement;

  // Populate UI
  enabledToggle.checked = settings.enabled;
  themeSelect.value = settings.theme;
  depthSelect.value = String(settings.expandDepth);
  fontSelect.value = String(settings.fontSize);

  if (!settings.enabled) {
    mainSettings.classList.add('disabled');
  }

  function showSaved(): void {
    statusMsg.textContent = 'Settings saved ✓';
    setTimeout(() => { statusMsg.textContent = ''; }, 1500);
  }

  enabledToggle.addEventListener('change', async () => {
    const enabled = enabledToggle.checked;
    mainSettings.classList.toggle('disabled', !enabled);
    await saveSettings({ enabled });
    showSaved();
  });

  themeSelect.addEventListener('change', async () => {
    await saveSettings({ theme: themeSelect.value as Theme });
    showSaved();
  });

  depthSelect.addEventListener('change', async () => {
    const val = depthSelect.value;
    const depth: ExpandDepth = val === 'all' ? 'all' : (parseInt(val) as ExpandDepth);
    await saveSettings({ expandDepth: depth });
    showSaved();
  });

  fontSelect.addEventListener('change', async () => {
    await saveSettings({ fontSize: parseInt(fontSelect.value) as FontSize });
    showSaved();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  init();
});
