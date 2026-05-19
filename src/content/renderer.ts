export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

interface RenderOptions {
  expandDepth: number | 'all';
  currentDepth?: number;
}

let matchNodes: HTMLElement[] = [];
let currentMatchIndex = -1;

export function renderJson(data: JsonValue, options: RenderOptions): HTMLElement {
  matchNodes = [];
  currentMatchIndex = -1;
  const container = document.createElement('div');
  container.className = 'oj-tree';
  const node = renderValue(data, null, options, options.currentDepth ?? 0);
  container.appendChild(node);
  return container;
}

function renderValue(
  value: JsonValue,
  key: string | number | null,
  options: RenderOptions,
  depth: number
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'oj-node';

  if (Array.isArray(value)) {
    renderCollapsible(wrapper, value, key, options, depth, 'array');
  } else if (value !== null && typeof value === 'object') {
    renderCollapsible(wrapper, value, key, options, depth, 'object');
  } else {
    renderPrimitive(wrapper, value, key, depth);
  }

  return wrapper;
}

function renderCollapsible(
  wrapper: HTMLElement,
  value: JsonValue[] | { [key: string]: JsonValue },
  key: string | number | null,
  options: RenderOptions,
  depth: number,
  type: 'array' | 'object'
): void {
  const isArray = type === 'array';
  const entries = isArray
    ? (value as JsonValue[]).map((v, i) => [i, v] as [number | string, JsonValue])
    : Object.entries(value as { [key: string]: JsonValue });

  const openBracket = isArray ? '[' : '{';
  const closeBracket = isArray ? ']' : '}';
  const count = entries.length;

  const shouldExpand =
    options.expandDepth === 'all' || depth < (options.expandDepth as number);

  // Header line
  const header = document.createElement('div');
  header.className = 'oj-header';

  const toggle = document.createElement('span');
  toggle.className = `oj-toggle ${shouldExpand ? 'oj-expanded' : 'oj-collapsed'}`;
  toggle.setAttribute('aria-label', shouldExpand ? 'Collapse' : 'Expand');
  header.appendChild(toggle);

  if (key !== null) {
    const keySpan = renderKey(String(key), getPath(wrapper));
    header.appendChild(keySpan);
    const colon = document.createElement('span');
    colon.className = 'oj-colon';
    colon.textContent = ': ';
    header.appendChild(colon);
  }

  const openSpan = document.createElement('span');
  openSpan.className = 'oj-bracket';
  openSpan.textContent = openBracket;
  header.appendChild(openSpan);

  // Inline preview (shown when collapsed)
  const preview = document.createElement('span');
  preview.className = 'oj-preview';
  if (count === 0) {
    preview.textContent = isArray ? ' ]' : ' }';
  } else {
    const previewText = isArray
      ? ` ${count} item${count !== 1 ? 's' : ''} `
      : ` ${count} key${count !== 1 ? 's' : ''} `;
    preview.textContent = previewText;
    const closeBracketSpan = document.createElement('span');
    closeBracketSpan.className = 'oj-bracket';
    closeBracketSpan.textContent = closeBracket;
    preview.appendChild(closeBracketSpan);
  }
  header.appendChild(preview);

  wrapper.appendChild(header);

  // Children container
  const children = document.createElement('div');
  children.className = 'oj-children';
  if (!shouldExpand) {
    children.style.display = 'none';
    preview.style.display = 'inline';
  } else {
    preview.style.display = 'none';
  }

  for (const [k, v] of entries) {
    const childNode = renderValue(v, k, options, depth + 1);
    childNode.style.setProperty('--depth', String(depth + 1));
    children.appendChild(childNode);
  }

  // Closing bracket line
  const footer = document.createElement('div');
  footer.className = 'oj-footer';
  const closeSpan = document.createElement('span');
  closeSpan.className = 'oj-bracket';
  closeSpan.textContent = closeBracket;
  footer.appendChild(closeSpan);

  wrapper.appendChild(children);
  wrapper.appendChild(footer);

  // Toggle click handler
  header.addEventListener('click', (e) => {
    e.stopPropagation();
    const isExpanded = toggle.classList.contains('oj-expanded');
    if (isExpanded) {
      toggle.classList.remove('oj-expanded');
      toggle.classList.add('oj-collapsed');
      children.style.display = 'none';
      preview.style.display = 'inline';
      footer.style.display = 'none';
    } else {
      toggle.classList.remove('oj-collapsed');
      toggle.classList.add('oj-expanded');
      children.style.display = 'block';
      preview.style.display = 'none';
      footer.style.display = 'block';
    }
  });

  if (count === 0) {
    toggle.style.visibility = 'hidden';
    children.style.display = 'none';
    footer.style.display = 'none';
  }
}

function renderPrimitive(
  wrapper: HTMLElement,
  value: string | number | boolean | null,
  key: string | number | null,
  depth: number
): void {
  const line = document.createElement('div');
  line.className = 'oj-primitive';

  if (key !== null) {
    const keySpan = renderKey(String(key), getPath(wrapper));
    line.appendChild(keySpan);
    const colon = document.createElement('span');
    colon.className = 'oj-colon';
    colon.textContent = ': ';
    line.appendChild(colon);
  }

  const valSpan = document.createElement('span');
  valSpan.dataset.ojValue = JSON.stringify(value);

  if (typeof value === 'string') {
    valSpan.className = 'oj-string';
    valSpan.textContent = JSON.stringify(value);
  } else if (typeof value === 'number') {
    valSpan.className = 'oj-number';
    valSpan.textContent = String(value);
  } else if (typeof value === 'boolean') {
    valSpan.className = 'oj-boolean';
    valSpan.textContent = String(value);
  } else {
    valSpan.className = 'oj-null';
    valSpan.textContent = 'null';
  }

  // Copy button
  const copyBtn = document.createElement('button');
  copyBtn.className = 'oj-copy-btn';
  copyBtn.setAttribute('aria-label', 'Copy value');
  copyBtn.title = 'Copy value';
  copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
  copyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const jsonVal = valSpan.dataset.ojValue ?? '';
    copyToClipboard(jsonVal, copyBtn);
  });

  line.appendChild(valSpan);
  line.appendChild(copyBtn);
  wrapper.appendChild(line);
}

function renderKey(key: string, path: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'oj-key-wrapper';

  const keySpan = document.createElement('span');
  keySpan.className = 'oj-key';
  keySpan.textContent = JSON.stringify(key);
  span.appendChild(keySpan);

  const pathBtn = document.createElement('button');
  pathBtn.className = 'oj-path-btn';
  pathBtn.setAttribute('aria-label', 'Copy path');
  pathBtn.title = `Copy path: ${path}.${key}`;
  pathBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`;
  pathBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const fullPath = path ? `${path}.${key}` : key;
    copyToClipboard(fullPath, pathBtn);
  });

  span.appendChild(pathBtn);
  return span;
}

function getPath(el: HTMLElement): string {
  // Simple: walk up the DOM to reconstruct path (best-effort)
  return '';
}

function copyToClipboard(text: string, btn: HTMLElement): void {
  navigator.clipboard.writeText(text).then(() => {
    btn.classList.add('oj-copied');
    setTimeout(() => btn.classList.remove('oj-copied'), 1200);
  }).catch(() => {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    btn.classList.add('oj-copied');
    setTimeout(() => btn.classList.remove('oj-copied'), 1200);
  });
}

// ---- Search ----
export interface SearchResult {
  nodes: HTMLElement[];
  count: number;
}

export function searchTree(container: HTMLElement, query: string): SearchResult {
  // Clear previous highlights
  container.querySelectorAll('.oj-highlight').forEach((el) => {
    el.classList.remove('oj-highlight');
  });
  matchNodes = [];
  currentMatchIndex = -1;

  if (!query.trim()) return { nodes: [], count: 0 };

  const lq = query.toLowerCase();

  // Search all key and value spans
  container.querySelectorAll('.oj-key, .oj-string, .oj-number, .oj-boolean, .oj-null').forEach((el) => {
    if (el.textContent?.toLowerCase().includes(lq)) {
      el.classList.add('oj-highlight');
      matchNodes.push(el as HTMLElement);

      // Ensure parents are expanded
      let parent = el.parentElement;
      while (parent && parent !== container) {
        if (parent.classList.contains('oj-node')) {
          const childrenEl = parent.querySelector(':scope > .oj-children') as HTMLElement | null;
          const previewEl = parent.querySelector(':scope > .oj-header > .oj-preview') as HTMLElement | null;
          const toggleEl = parent.querySelector(':scope > .oj-header > .oj-toggle') as HTMLElement | null;
          const footerEl = parent.querySelector(':scope > .oj-footer') as HTMLElement | null;
          if (childrenEl && childrenEl.style.display === 'none') {
            childrenEl.style.display = 'block';
            if (previewEl) previewEl.style.display = 'none';
            if (footerEl) footerEl.style.display = 'block';
            if (toggleEl) {
              toggleEl.classList.remove('oj-collapsed');
              toggleEl.classList.add('oj-expanded');
            }
          }
        }
        parent = parent.parentElement;
      }
    }
  });

  return { nodes: matchNodes, count: matchNodes.length };
}

export function navigateSearch(direction: 'next' | 'prev'): HTMLElement | null {
  if (matchNodes.length === 0) return null;

  matchNodes[currentMatchIndex]?.classList.remove('oj-highlight-active');

  if (direction === 'next') {
    currentMatchIndex = (currentMatchIndex + 1) % matchNodes.length;
  } else {
    currentMatchIndex = (currentMatchIndex - 1 + matchNodes.length) % matchNodes.length;
  }

  const node = matchNodes[currentMatchIndex];
  node.classList.add('oj-highlight-active');
  node.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return node;
}

export function collapseAll(container: HTMLElement): void {
  container.querySelectorAll('.oj-node').forEach((nodeEl) => {
    const header = nodeEl.querySelector(':scope > .oj-header');
    if (!header) return;
    const toggle = header.querySelector('.oj-toggle') as HTMLElement | null;
    const children = nodeEl.querySelector(':scope > .oj-children') as HTMLElement | null;
    const preview = header.querySelector('.oj-preview') as HTMLElement | null;
    const footer = nodeEl.querySelector(':scope > .oj-footer') as HTMLElement | null;
    if (!toggle || !children) return;
    if (toggle.style.visibility === 'hidden') return; // empty container
    toggle.classList.remove('oj-expanded');
    toggle.classList.add('oj-collapsed');
    children.style.display = 'none';
    if (preview) preview.style.display = 'inline';
    if (footer) footer.style.display = 'none';
  });
}

export function expandAll(container: HTMLElement): void {
  container.querySelectorAll('.oj-node').forEach((nodeEl) => {
    const header = nodeEl.querySelector(':scope > .oj-header');
    if (!header) return;
    const toggle = header.querySelector('.oj-toggle') as HTMLElement | null;
    const children = nodeEl.querySelector(':scope > .oj-children') as HTMLElement | null;
    const preview = header.querySelector('.oj-preview') as HTMLElement | null;
    const footer = nodeEl.querySelector(':scope > .oj-footer') as HTMLElement | null;
    if (!toggle || !children) return;
    if (toggle.style.visibility === 'hidden') return;
    toggle.classList.remove('oj-collapsed');
    toggle.classList.add('oj-expanded');
    children.style.display = 'block';
    if (preview) preview.style.display = 'none';
    if (footer) footer.style.display = 'block';
  });
}
