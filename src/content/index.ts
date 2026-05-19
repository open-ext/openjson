import './styles.css';
import { renderJson, searchTree, navigateSearch, collapseAll, expandAll, JsonValue } from './renderer';
import { getSettings } from '../shared/storage';
import { DEFAULT_SETTINGS } from '../shared/types';

const LARGE_JSON_THRESHOLD = 500 * 1024; // 500 KB

// ---- JSON Detection ----
function detectJson(): { json: string; isJson: boolean } {
  // 1. Content-Type header check
  if (document.contentType === 'application/json') {
    const body = document.body?.textContent ?? '';
    return { json: body.trim(), isJson: true };
  }

  // 2. URL pattern hints
  const url = location.href;
  const urlHints =
    url.includes('.json') ||
    url.includes('/api/') ||
    url.includes('/json') ||
    url.includes('format=json') ||
    url.includes('callback=') === false; // not JSONP

  // 3. Check if body is a single <pre> with JSON content
  const bodyChildren = Array.from(document.body?.children ?? []);
  if (bodyChildren.length === 1 && bodyChildren[0].tagName === 'PRE') {
    const text = (bodyChildren[0] as HTMLElement).textContent?.trim() ?? '';
    if (looksLikeJson(text)) {
      return { json: text, isJson: true };
    }
  }

  // 4. Check if entire body text looks like JSON (for servers that don't set content-type)
  const bodyText = document.body?.textContent?.trim() ?? '';
  if (
    bodyText.length > 0 &&
    (bodyText.startsWith('{') || bodyText.startsWith('[')) &&
    urlHints
  ) {
    if (looksLikeJson(bodyText)) {
      return { json: bodyText, isJson: true };
    }
  }

  return { json: '', isJson: false };
}

function looksLikeJson(text: string): boolean {
  if (!text) return false;
  const t = text.trim();
  if (
    (t.startsWith('{') && t.endsWith('}')) ||
    (t.startsWith('[') && t.endsWith(']')) ||
    t === 'null' ||
    t === 'true' ||
    t === 'false' ||
    /^-?\d/.test(t)
  ) {
    try {
      JSON.parse(t);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

// ---- Main ----
async function init(): Promise<void> {
  // Guard: only run on actual document pages
  if (document.documentElement.tagName !== 'HTML') return;

  // Check settings
  let settings = DEFAULT_SETTINGS;
  try {
    settings = await getSettings();
  } catch {
    // storage might not be available in all contexts
  }

  if (!settings.enabled) return;

  const { json, isJson } = detectJson();
  if (!isJson || !json) return;

  // Parse JSON
  let data: JsonValue;
  try {
    data = JSON.parse(json) as JsonValue;
  } catch {
    return; // Not valid JSON
  }

  // Render viewer
  renderViewer(data, json, settings);
}

function renderViewer(data: JsonValue, rawJson: string, settings: typeof DEFAULT_SETTINGS): void {
  const theme = settings.theme;
  const expandDepth = settings.expandDepth;
  const fontSize = settings.fontSize;
  const jsonSize = new TextEncoder().encode(rawJson).length;
  const isLarge = jsonSize > LARGE_JSON_THRESHOLD;

  // Count keys/items
  const keyCount = countKeys(data);

  // Replace page content
  document.documentElement.innerHTML = '';
  document.documentElement.lang = 'en';
  document.head.innerHTML = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OpenJSON</title>';

  const root = document.createElement('div');
  root.id = 'oj-root';
  if (theme !== 'auto') root.dataset.theme = theme;
  root.style.fontSize = `${fontSize}px`;

  // ---- Toolbar ----
  const toolbar = buildToolbar(rawJson, jsonSize, keyCount);
  root.appendChild(toolbar);

  // ---- Content area ----
  const content = document.createElement('div');
  content.id = 'oj-content';

  const raw = document.createElement('pre');
  raw.id = 'oj-raw';

  if (isLarge) {
    // Show warning first
    const warning = document.createElement('div');
    warning.id = 'oj-warning';
    const p = document.createElement('p');
    p.textContent = `⚠️ Large JSON detected (${formatBytes(jsonSize)}). Rendering may be slow.`;
    const renderBtn = document.createElement('button');
    renderBtn.className = 'oj-toolbar-btn';
    renderBtn.textContent = 'Render anyway';
    renderBtn.style.margin = '0 auto';
    renderBtn.style.display = 'block';
    renderBtn.addEventListener('click', () => {
      warning.remove();
      renderTree(content, data, expandDepth);
    });
    warning.appendChild(p);
    warning.appendChild(renderBtn);
    content.appendChild(warning);
  } else {
    renderTree(content, data, expandDepth);
  }

  // Raw JSON view
  raw.textContent = JSON.stringify(data, null, 2);
  root.appendChild(content);
  root.appendChild(raw);

  document.body.appendChild(root);

  // Wire up toolbar buttons
  const searchInput = toolbar.querySelector<HTMLInputElement>('#oj-search');
  const searchCount = toolbar.querySelector<HTMLElement>('#oj-search-count');
  const prevBtn = toolbar.querySelector<HTMLButtonElement>('#oj-search-prev');
  const nextBtn = toolbar.querySelector<HTMLButtonElement>('#oj-search-next');
  const collapseBtn = toolbar.querySelector<HTMLButtonElement>('#oj-collapse-all');
  const expandBtn = toolbar.querySelector<HTMLButtonElement>('#oj-expand-all');
  const rawBtn = toolbar.querySelector<HTMLButtonElement>('#oj-raw-toggle');

  let isRaw = false;
  rawBtn?.addEventListener('click', () => {
    isRaw = !isRaw;
    if (isRaw) {
      content.style.display = 'none';
      raw.style.display = 'block';
      rawBtn.classList.add('active');
      rawBtn.textContent = 'Tree';
    } else {
      content.style.display = 'block';
      raw.style.display = 'none';
      rawBtn.classList.remove('active');
      rawBtn.textContent = 'Raw';
    }
  });

  collapseBtn?.addEventListener('click', () => {
    const tree = content.querySelector<HTMLElement>('.oj-tree');
    if (tree) collapseAll(tree);
  });

  expandBtn?.addEventListener('click', () => {
    const tree = content.querySelector<HTMLElement>('.oj-tree');
    if (tree) expandAll(tree);
  });

  let searchTimeout: ReturnType<typeof setTimeout>;
  searchInput?.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      const tree = content.querySelector<HTMLElement>('.oj-tree');
      if (!tree) return;
      const q = searchInput.value;
      const result = searchTree(tree, q);
      if (searchCount) {
        searchCount.textContent = q ? `${result.count} match${result.count !== 1 ? 'es' : ''}` : '';
      }
      if (result.count > 0) navigateSearch('next');
    }, 200);
  });

  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      navigateSearch(e.shiftKey ? 'prev' : 'next');
    }
  });

  prevBtn?.addEventListener('click', () => navigateSearch('prev'));
  nextBtn?.addEventListener('click', () => navigateSearch('next'));
}

function renderTree(container: HTMLElement, data: JsonValue, expandDepth: number | 'all'): void {
  requestAnimationFrame(() => {
    const treeEl = renderJson(data, { expandDepth });
    container.appendChild(treeEl);
  });
}

function buildToolbar(rawJson: string, size: number, keyCount: number): HTMLElement {
  const toolbar = document.createElement('div');
  toolbar.id = 'oj-toolbar';

  // Logo
  const logo = document.createElement('span');
  logo.id = 'oj-logo';
  logo.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><text x="2" y="18" font-size="16" fill="currentColor">{}</text></svg>OpenJSON`;
  toolbar.appendChild(logo);

  // URL bar
  const urlBar = document.createElement('div');
  urlBar.id = 'oj-url-bar';
  const urlText = document.createElement('span');
  urlText.id = 'oj-url-text';
  urlText.textContent = location.href;
  urlText.title = location.href;
  const urlCopy = document.createElement('button');
  urlCopy.className = 'oj-icon-btn oj-toolbar-btn';
  urlCopy.id = 'oj-url-copy';
  urlCopy.title = 'Copy URL';
  urlCopy.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
  urlCopy.addEventListener('click', () => {
    navigator.clipboard.writeText(location.href).then(() => {
      urlCopy.classList.add('oj-copied');
      setTimeout(() => urlCopy.classList.remove('oj-copied'), 1200);
    });
  });
  urlBar.appendChild(urlText);
  urlBar.appendChild(urlCopy);
  toolbar.appendChild(urlBar);

  // Meta info
  const meta = document.createElement('span');
  meta.id = 'oj-meta';
  meta.textContent = `${keyCount} keys · ${formatBytes(size)}`;
  toolbar.appendChild(meta);

  // Raw toggle
  const rawBtn = document.createElement('button');
  rawBtn.className = 'oj-toolbar-btn';
  rawBtn.id = 'oj-raw-toggle';
  rawBtn.textContent = 'Raw';
  toolbar.appendChild(rawBtn);

  // Search
  const searchWrapper = document.createElement('div');
  searchWrapper.id = 'oj-search-wrapper';

  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.id = 'oj-search';
  searchInput.placeholder = 'Search…';
  searchWrapper.appendChild(searchInput);

  const prevBtn = document.createElement('button');
  prevBtn.className = 'oj-toolbar-btn';
  prevBtn.id = 'oj-search-prev';
  prevBtn.title = 'Previous match';
  prevBtn.textContent = '↑';
  searchWrapper.appendChild(prevBtn);

  const nextBtn = document.createElement('button');
  nextBtn.className = 'oj-toolbar-btn';
  nextBtn.id = 'oj-search-next';
  nextBtn.title = 'Next match';
  nextBtn.textContent = '↓';
  searchWrapper.appendChild(nextBtn);

  const searchCount = document.createElement('span');
  searchCount.id = 'oj-search-count';
  searchWrapper.appendChild(searchCount);

  toolbar.appendChild(searchWrapper);

  // Collapse all / Expand all
  const collapseBtn = document.createElement('button');
  collapseBtn.className = 'oj-toolbar-btn';
  collapseBtn.id = 'oj-collapse-all';
  collapseBtn.textContent = '−All';
  collapseBtn.title = 'Collapse all';
  toolbar.appendChild(collapseBtn);

  const expandBtn = document.createElement('button');
  expandBtn.className = 'oj-toolbar-btn';
  expandBtn.id = 'oj-expand-all';
  expandBtn.textContent = '+All';
  expandBtn.title = 'Expand all';
  toolbar.appendChild(expandBtn);

  // Copy all
  const copyAllBtn = document.createElement('button');
  copyAllBtn.className = 'oj-toolbar-btn';
  copyAllBtn.title = 'Copy formatted JSON';
  copyAllBtn.textContent = 'Copy';
  copyAllBtn.addEventListener('click', () => {
    const formatted = JSON.stringify(JSON.parse(rawJson), null, 2);
    navigator.clipboard.writeText(formatted).then(() => {
      const orig = copyAllBtn.textContent;
      copyAllBtn.textContent = 'Copied!';
      setTimeout(() => { copyAllBtn.textContent = orig; }, 1200);
    });
  });
  toolbar.appendChild(copyAllBtn);

  return toolbar;
}

function countKeys(data: JsonValue): number {
  if (data === null || typeof data !== 'object') return 0;
  if (Array.isArray(data)) {
    return data.length + (data as JsonValue[]).reduce<number>((sum, v) => sum + countKeys(v), 0);
  }
  const keys = Object.keys(data as Record<string, JsonValue>);
  return keys.length + keys.reduce<number>((sum, k) => sum + countKeys((data as Record<string, JsonValue>)[k]), 0);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Run
init();
