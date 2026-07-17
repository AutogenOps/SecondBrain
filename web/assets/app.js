const CATEGORY_ORDER = [
  'home',
  'projects',
  'areas',
  'knowledge',
  'datapilot',
  'dashboards',
  'maps',
  'people',
  'journal',
  'inbox',
  'archive',
  'templates'
];

const FALLBACK_COLOR = '#a9b5d3';
const CALLOUT_COLORS = {
  abstract: '#6ee7f2',
  brain: '#8b95ff',
  'brain-domain': '#8b95ff',
  'brain-focus': '#e9c46a',
  'brain-hero': '#6ee7f2',
  'brain-metric': '#65e1bd',
  'brain-nav': '#bd91ff',
  'brain-note': '#65e1bd',
  'brain-signal': '#e9c46a',
  'brain-stat': '#65e1bd',
  datapilot: '#5eead4',
  'datapilot-card': '#5eead4',
  'datapilot-focus': '#e9c46a',
  'datapilot-guardrail': '#ef7f9b',
  'datapilot-prompt': '#bd91ff',
  map: '#f8fafc'
};

const elements = {
  categoryNav: document.querySelector('#categoryNav'),
  domainCount: document.querySelector('#domainCount'),
  filteredCount: document.querySelector('#filteredCount'),
  graphCanvas: document.querySelector('#graphCanvas'),
  graphLegend: document.querySelector('#graphLegend'),
  linkCount: document.querySelector('#linkCount'),
  noteCount: document.querySelector('#noteCount'),
  notePreview: document.querySelector('#notePreview'),
  notesList: document.querySelector('#notesList'),
  reader: document.querySelector('#reader'),
  resetGraphButton: document.querySelector('#resetGraphButton'),
  searchInput: document.querySelector('#searchInput'),
  sidebarStats: document.querySelector('#sidebarStats'),
  emptyStateTemplate: document.querySelector('#emptyStateTemplate')
};

const state = {
  category: 'all',
  data: null,
  graph: null,
  lookup: new Map(),
  notesById: new Map(),
  query: '',
  selectedId: null
};

async function boot() {
  try {
    const response = await fetch('/content.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Unable to load content.json (${response.status})`);

    state.data = await response.json();
    state.notesById = new Map(state.data.notes.map((note) => [note.id, note]));
    state.lookup = createLookup(state.data.notes);
    const hashNoteId = selectedFromHash();
    state.selectedId = state.notesById.has(hashNoteId)
      ? hashNoteId
      : state.notesById.get('home')?.id || state.data.notes[0]?.id;

    bindEvents();
    renderShell();
    renderAll();

    state.graph = new KnowledgeGraph(elements.graphCanvas, {
      onSelect: (noteId) => selectNote(noteId, true)
    });
    state.graph.setData(state.data);
    state.graph.setSelected(state.selectedId);
    state.graph.setFilter(state.query, state.category);
  } catch (error) {
    elements.reader.innerHTML = `
      <p class="eyebrow">Build issue</p>
      <h2>Could not load the generated vault index.</h2>
      <p>${escapeHtml(error.message)}</p>
      <p>Run <code>npm run build</code>, then preview again with <code>npm run preview</code>.</p>
    `;
  }
}

function bindEvents() {
  elements.searchInput.addEventListener('input', (event) => {
    state.query = event.target.value.trim().toLowerCase();
    renderAll();
    state.graph?.setFilter(state.query, state.category);
  });

  elements.resetGraphButton?.addEventListener('click', () => {
    state.graph?.resetView();
  });

  elements.categoryNav.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-category]');
    if (!button) return;
    state.category = button.dataset.category;
    renderAll();
    state.graph?.setFilter(state.query, state.category);
  });

  elements.notesList.addEventListener('click', (event) => {
    const card = event.target.closest('button[data-note-id]');
    if (!card) return;
    selectNote(card.dataset.noteId, true);
  });

  elements.reader.addEventListener('click', (event) => {
    const link = event.target.closest('[data-note-id]');
    if (!link) return;
    selectNote(link.dataset.noteId, true);
  });

  window.addEventListener('hashchange', () => {
    const noteId = selectedFromHash();
    if (noteId && state.notesById.has(noteId)) {
      selectNote(noteId, false);
    }
  });
}

function renderShell() {
  const { summary, categoryMeta } = state.data;
  const activeCategories = orderedCategories().filter((category) => summary.categories[category]);

  elements.noteCount.textContent = summary.noteCount;
  elements.linkCount.textContent = summary.linkCount;
  elements.domainCount.textContent = activeCategories.length;
  elements.sidebarStats.innerHTML = `
    <span><strong>${summary.noteCount}</strong> notes</span>
    <span><strong>${summary.linkCount}</strong> links</span>
    <span><strong>${activeCategories.length}</strong> domains</span>
    <span><strong>${summary.topTags.length}</strong> top tags</span>
  `;

  elements.graphLegend.innerHTML = activeCategories
    .map((category) => {
      const meta = categoryMeta[category] || { label: category, color: FALLBACK_COLOR };
      return `<span class="legend-pill" style="--legend-color:${meta.color}">${escapeHtml(meta.label)}</span>`;
    })
    .join('');
}

function renderAll() {
  renderCategories();
  renderNotesList();
  renderPreview();
  renderReader();
}

function renderCategories() {
  const categories = orderedCategories().filter((category) => state.data.summary.categories[category]);
  const allCount = state.data.summary.noteCount;

  const buttons = [
    categoryButton('all', 'All domains', allCount, '#f8fafc'),
    ...categories.map((category) => {
      const meta = state.data.categoryMeta[category] || { label: category, color: FALLBACK_COLOR };
      return categoryButton(category, meta.label, state.data.summary.categories[category], meta.color);
    })
  ];

  elements.categoryNav.innerHTML = buttons.join('');
}

function categoryButton(category, label, count, color) {
  const active = state.category === category ? ' active' : '';
  return `
    <button class="category-button${active}" type="button" data-category="${category}" style="--category-color:${color}">
      <span class="category-dot"></span>
      <span>${escapeHtml(label)}</span>
      <span class="category-count">${count}</span>
    </button>
  `;
}

function renderNotesList() {
  const notes = filteredNotes();
  elements.filteredCount.textContent = `${notes.length} shown`;

  if (!notes.length) {
    elements.notesList.innerHTML = elements.emptyStateTemplate.innerHTML;
    return;
  }

  elements.notesList.innerHTML = notes
    .map((note) => {
      const active = note.id === state.selectedId ? ' active' : '';
      const tags = note.tags.slice(0, 3).map((tag) => `<span>#${escapeHtml(tag)}</span>`).join('');
      return `
        <button class="note-card${active}" type="button" data-note-id="${note.id}" style="--note-color:${note.categoryColor}">
          <span class="note-card-top">
            <span class="note-card-dot"></span>
            <strong>${escapeHtml(note.title)}</strong>
          </span>
          <p>${escapeHtml(note.excerpt || 'No preview available yet.')}</p>
          <span class="note-meta">
            <span>${escapeHtml(note.categoryLabel)}</span>
            <span>${note.readingTime} min</span>
            ${tags}
          </span>
        </button>
      `;
    })
    .join('');
}

function renderPreview() {
  const note = selectedNote();
  if (!note) return;

  elements.notePreview.innerHTML = `
    <p class="eyebrow" style="color:${note.categoryColor}">${escapeHtml(note.categoryLabel)}</p>
    <h3>${escapeHtml(note.title)}</h3>
    <p>${escapeHtml(note.excerpt || 'Open this note to inspect the full content.')}</p>
    <div class="note-meta">
      <span>${note.links.length} links</span>
      <span>${note.wordCount} words</span>
      <span>${escapeHtml(note.type)}</span>
    </div>
  `;
}

function renderReader() {
  const note = selectedNote();
  if (!note) return;

  const tags = note.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join('');
  const outbound = note.links
    .slice(0, 8)
    .map((link) => `<button class="wiki-link" type="button" data-note-id="${link.targetId}">${escapeHtml(link.label)}</button>`)
    .join(' · ');

  elements.reader.innerHTML = `
    <header class="reader-header">
      <p class="eyebrow" style="color:${note.categoryColor}">${escapeHtml(note.categoryLabel)}</p>
      <h2 class="reader-title">${escapeHtml(note.title)}</h2>
      <div class="note-meta">
        <span>${escapeHtml(note.path)}</span>
        <span>${note.readingTime} min read</span>
        <span>${note.links.length} links</span>
        ${tags}
      </div>
    </header>
    <div class="reader-body">
      ${renderMarkdown(note.content)}
      ${
        outbound
          ? `<aside class="callout" style="--callout-color:${note.categoryColor}">
              <div class="callout-title">Connected notes</div>
              <p>${outbound}</p>
            </aside>`
          : ''
      }
    </div>
  `;
}

function filteredNotes() {
  const query = state.query;
  return state.data.notes
    .filter((note) => {
      const categoryMatch = state.category === 'all' || note.category === state.category;
      if (!categoryMatch) return false;
      if (!query) return true;

      const haystack = [
        note.title,
        note.path,
        note.categoryLabel,
        note.type,
        note.status,
        note.excerpt,
        note.tags.join(' ')
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    })
    .sort((a, b) => {
      const categoryCompare = categoryRank(a.category) - categoryRank(b.category);
      return categoryCompare || a.title.localeCompare(b.title);
    });
}

function selectNote(noteId, updateHash) {
  if (!state.notesById.has(noteId)) return;

  state.selectedId = noteId;
  renderNotesList();
  renderPreview();
  renderReader();
  state.graph?.setSelected(noteId);

  if (updateHash) {
    history.replaceState(null, '', `#note=${encodeURIComponent(noteId)}`);
  }
}

function selectedNote() {
  return state.notesById.get(state.selectedId) || state.data?.notes[0] || null;
}

function selectedFromHash() {
  const match = window.location.hash.match(/note=([^&]+)/);
  if (!match) return null;
  return decodeURIComponent(match[1]);
}

function orderedCategories() {
  const present = Object.keys(state.data.summary.categories);
  const known = CATEGORY_ORDER.filter((category) => present.includes(category));
  const unknown = present.filter((category) => !known.includes(category)).sort();
  return [...known, ...unknown];
}

function categoryRank(category) {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length + 1 : index;
}

function createLookup(notes) {
  const lookup = new Map();

  for (const note of notes) {
    const keys = [
      note.id,
      note.title,
      note.path,
      note.pathNoExtension,
      note.pathNoExtension.split('/').at(-1),
      ...note.aliases
    ];

    for (const key of keys) {
      lookup.set(normalizeLookupKey(key), note);
    }
  }

  return lookup;
}

function normalizeLookupKey(value) {
  return String(value || '')
    .replace(/\\/g, '/')
    .replace(/\.(md|canvas)$/i, '')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
}

function resolveWiki(target) {
  const key = normalizeLookupKey(target);
  return state.lookup.get(key) || state.lookup.get(key.split('/').at(-1));
}

function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const code = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = Math.min(3, heading[1].length);
      html.push(`<h${level}>${formatInline(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const block = [];
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        block.push(lines[index]);
        index += 1;
      }
      html.push(renderBlockquote(block));
      continue;
    }

    if (isTableStart(lines, index)) {
      const tableLines = [];
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        tableLines.push(lines[index]);
        index += 1;
      }
      html.push(renderTable(tableLines));
      continue;
    }

    if (isListItem(trimmed)) {
      const items = [];
      const ordered = /^\d+\.\s+/.test(trimmed);

      while (index < lines.length && isListItem(lines[index].trim())) {
        items.push(lines[index].trim());
        index += 1;
      }

      html.push(renderList(items, ordered));
      continue;
    }

    const paragraph = [trimmed];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !lines[index].trim().startsWith('>') &&
      !lines[index].trim().startsWith('#') &&
      !isListItem(lines[index].trim()) &&
      !isTableStart(lines, index)
    ) {
      paragraph.push(lines[index].trim());
      index += 1;
    }

    html.push(`<p>${formatInline(paragraph.join(' '))}</p>`);
  }

  return html.join('\n');
}

function renderBlockquote(blockLines) {
  const stripped = blockLines.map((line) => line.replace(/^>\s?/, ''));
  const callout = stripped[0].match(/^\[!([^\]|]+)(?:\|([^\]]+))?\]\s*(.*)$/);

  if (callout) {
    const kind = callout[1].toLowerCase();
    const title = callout[3] || callout[2] || callout[1].replace(/-/g, ' ');
    const baseKind = kind.split('|')[0];
    const color = CALLOUT_COLORS[kind] || CALLOUT_COLORS[baseKind] || '#8b95ff';
    const body = stripped.slice(1).join('\n').trim();

    return `
      <aside class="callout" style="--callout-color:${color}">
        <div class="callout-title">${formatInline(title)}</div>
        ${body ? renderMarkdown(body) : ''}
      </aside>
    `;
  }

  return `<blockquote>${renderMarkdown(stripped.join('\n'))}</blockquote>`;
}

function isTableStart(lines, index) {
  const current = lines[index] || '';
  const next = lines[index + 1] || '';
  return current.includes('|') && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(next);
}

function renderTable(tableLines) {
  const rows = tableLines
    .map((line) =>
      line
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((cell) => cell.trim())
    )
    .filter((row, index) => index !== 1 && row.length);

  const [head = [], ...body] = rows;
  return `
    <table>
      <thead><tr>${head.map((cell) => `<th>${formatInline(cell)}</th>`).join('')}</tr></thead>
      <tbody>
        ${body.map((row) => `<tr>${row.map((cell) => `<td>${formatInline(cell)}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
}

function isListItem(trimmed) {
  return /^([-*+]\s+|\d+\.\s+)/.test(trimmed);
}

function renderList(items, ordered) {
  const tag = ordered ? 'ol' : 'ul';
  const rendered = items
    .map((item) => {
      const checkbox = item.match(/^[-*+]\s+\[([ xX])]\s+(.+)$/);
      if (checkbox) {
        const checked = checkbox[1].toLowerCase() === 'x' ? ' checked' : '';
        return `<li><input type="checkbox" disabled${checked}> ${formatInline(checkbox[2])}</li>`;
      }
      return `<li>${formatInline(item.replace(/^([-*+]\s+|\d+\.\s+)/, ''))}</li>`;
    })
    .join('');

  return `<${tag}>${rendered}</${tag}>`;
}

function formatInline(value) {
  return escapeHtml(value)
    .replace(/\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_match, target, _anchor, label) => {
      const note = resolveWiki(target);
      const text = label || target;
      return note
        ? `<button class="wiki-link" type="button" data-note-id="${note.id}">${escapeHtml(text)}</button>`
        : `<span class="wiki-link missing">${escapeHtml(text)}</span>`;
    })
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function truncateLabel(value, maxLength) {
  const text = String(value || '');
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

class KnowledgeGraph {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.backgroundCanvas = document.createElement('canvas');
    this.backgroundContext = this.backgroundCanvas.getContext('2d');
    this.onSelect = options.onSelect || (() => {});
    this.data = null;
    this.hoveredId = null;
    this.selectedId = null;
    this.query = '';
    this.category = 'all';
    this.nodes = [];
    this.nodeMap = new Map();
    this.links = [];
    this.stars = this.createStars(160);
    this.transform = { x: 0, y: 0, zoom: 1 };
    this.drag = null;
    this.needsFit = true;
    this.framePending = false;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.bind();
    this.resize();
  }

  bind() {
    this.canvas.addEventListener('pointerdown', (event) => {
      const point = this.pointer(event);
      const hit = this.hitTest(point.x, point.y);
      this.drag = {
        startX: point.x,
        startY: point.y,
        lastX: point.x,
        lastY: point.y,
        hitId: hit?.id || null,
        moved: false
      };
      this.canvas.setPointerCapture(event.pointerId);
    });

    this.canvas.addEventListener('pointermove', (event) => {
      const point = this.pointer(event);

      if (this.drag) {
        const dx = point.x - this.drag.lastX;
        const dy = point.y - this.drag.lastY;
        const total = Math.hypot(point.x - this.drag.startX, point.y - this.drag.startY);
        if (total > 3) this.drag.moved = true;
        this.transform.x += dx;
        this.transform.y += dy;
        this.drag.lastX = point.x;
        this.drag.lastY = point.y;
        this.canvas.style.cursor = 'grabbing';
        this.scheduleDraw();
        return;
      }

      const hit = this.hitTest(point.x, point.y);
      const nextHoveredId = hit?.id || null;
      if (nextHoveredId === this.hoveredId) return;
      this.hoveredId = nextHoveredId;
      this.canvas.style.cursor = hit ? 'grab' : 'default';
      this.scheduleDraw();
    });

    this.canvas.addEventListener('pointerup', (event) => {
      const drag = this.drag;
      this.drag = null;
      this.canvas.releasePointerCapture(event.pointerId);
      this.canvas.style.cursor = this.hoveredId ? 'grab' : 'default';

      if (drag && !drag.moved && drag.hitId) {
        this.onSelect(drag.hitId);
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      if (!this.drag) {
        this.hoveredId = null;
        this.canvas.style.cursor = 'default';
        this.scheduleDraw();
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const point = this.pointer(event);
        const world = this.screenToWorld(point.x, point.y);
        const factor = event.deltaY > 0 ? 0.9 : 1.1;
        const nextZoom = clamp(this.transform.zoom * factor, 0.38, 2.7);
        this.transform.zoom = nextZoom;
        this.transform.x = point.x - world.x * nextZoom;
        this.transform.y = point.y - world.y * nextZoom;
        this.scheduleDraw();
      },
      { passive: false }
    );
  }

  setData(data) {
    this.data = data;
    this.prepareGraph();
    this.resetView();
  }

  setSelected(noteId) {
    this.selectedId = noteId;
    this.scheduleDraw();
  }

  setFilter(query, category) {
    this.query = query;
    this.category = category;
    this.scheduleDraw();
  }

  resetView() {
    this.fitToView();
    this.scheduleDraw();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    this.width = Math.max(320, rect.width);
    this.height = Math.max(460, rect.height);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderBackground();
    if (this.needsFit) this.fitToView();
    this.scheduleDraw();
  }

  createStars(count) {
    let seed = 1847;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    return Array.from({ length: count }, () => ({
      x: random(),
      y: random(),
      size: 0.28 + random() * 0.95,
      alpha: 0.12 + random() * 0.38
    }));
  }

  renderBackground() {
    const ctx = this.backgroundContext;
    if (!ctx) return;

    this.backgroundCanvas.width = Math.floor(this.width);
    this.backgroundCanvas.height = Math.floor(this.height);
    ctx.clearRect(0, 0, this.width, this.height);

    const gradient = ctx.createRadialGradient(
      this.width * 0.48,
      this.height * 0.44,
      0,
      this.width * 0.48,
      this.height * 0.44,
      Math.max(this.width, this.height) * 0.72
    );
    gradient.addColorStop(0, 'rgba(21, 27, 45, 0.58)');
    gradient.addColorStop(0.52, 'rgba(9, 13, 24, 0.36)');
    gradient.addColorStop(1, 'rgba(3, 7, 13, 0.08)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    for (const star of this.stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = '#8fb2ff';
      ctx.beginPath();
      ctx.arc(star.x * this.width, star.y * this.height, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  prepareGraph() {
    if (!this.data) return;

    const precomputedNodes = new Map((this.data.graphLayout?.nodes || []).map((node) => [node.id, node]));

    if (precomputedNodes.size) {
      this.nodes = this.data.notes.map((note) => {
        const layout = precomputedNodes.get(note.id);
        const degree = layout?.degree || 0;
        return {
          ...note,
          degree,
          hub: Boolean(layout?.hub),
          radius: layout?.radius || Math.min(15, 4.8 + Math.sqrt(degree) * 1.35),
          x: layout?.x || 0,
          y: layout?.y || 0,
          vx: 0,
          vy: 0
        };
      });

      this.nodeMap = new Map(this.nodes.map((node) => [node.id, node]));
      this.links = this.data.links
        .map((link) => ({
          ...link,
          sourceNode: this.nodeMap.get(link.source),
          targetNode: this.nodeMap.get(link.target)
        }))
        .filter((link) => link.sourceNode && link.targetNode && link.source !== link.target);

      this.needsFit = true;
      return;
    }

    const degrees = new Map();
    for (const note of this.data.notes) degrees.set(note.id, 0);
    for (const link of this.data.links) {
      degrees.set(link.source, (degrees.get(link.source) || 0) + 1);
      degrees.set(link.target, (degrees.get(link.target) || 0) + 1);
    }

    this.nodes = this.data.notes.map((note, index) => {
      const target = this.clusterTarget(note, index);
      const degree = degrees.get(note.id) || 0;
      const hub = this.isHub(note, degree);
      const jitter = this.seededPoint(note.id);

      return {
        ...note,
        degree,
        hub,
        radius: Math.min(15, 4.8 + Math.sqrt(degree) * 1.35 + (hub ? 3.5 : 0)),
        x: target.x + jitter.x * 84,
        y: target.y + jitter.y * 84,
        vx: 0,
        vy: 0,
        targetX: target.x,
        targetY: target.y
      };
    });

    this.nodeMap = new Map(this.nodes.map((node) => [node.id, node]));
    this.links = this.data.links
      .map((link) => ({
        ...link,
        sourceNode: this.nodeMap.get(link.source),
        targetNode: this.nodeMap.get(link.target)
      }))
      .filter((link) => link.sourceNode && link.targetNode && link.source !== link.target);

    this.runSimulation(240);
    this.needsFit = true;
  }

  clusterTarget(note, index) {
    const categoryTargets = {
      home: { x: -170, y: -40 },
      projects: { x: -470, y: 160 },
      areas: { x: -280, y: 250 },
      knowledge: { x: 80, y: 110 },
      dashboards: { x: -360, y: -70 },
      maps: { x: -10, y: 70 },
      people: { x: -10, y: -270 },
      journal: { x: -190, y: -280 },
      inbox: { x: -560, y: -30 },
      archive: { x: -610, y: 210 },
      templates: { x: -80, y: 300 },
      datapilot: { x: 440, y: 70 }
    };
    const fallbackAngle = -Math.PI / 2 + (categoryRank(note.category) / CATEGORY_ORDER.length) * Math.PI * 2;
    const fallback = {
      x: Math.cos(fallbackAngle) * 360,
      y: Math.sin(fallbackAngle) * 250
    };
    const base = categoryTargets[note.category] || fallback;
    const orbit = this.seededPoint(`${note.id}:${index}`);

    return {
      x: base.x + orbit.x * 42,
      y: base.y + orbit.y * 42
    };
  }

  seededPoint(seedText) {
    let seed = 0;
    for (let index = 0; index < seedText.length; index += 1) {
      seed = (seed * 31 + seedText.charCodeAt(index)) >>> 0;
    }
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random());
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius
    };
  }

  runSimulation(iterations) {
    const nodes = this.nodes;
    const links = this.links;

    for (let tick = 0; tick < iterations; tick += 1) {
      const alpha = 1 - tick / iterations;
      const charge = 1250 * alpha + 260;
      const springStrength = 0.0065 + alpha * 0.006;
      const targetStrength = 0.010 + alpha * 0.006;
      const centerStrength = 0.0035;

      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];

        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distanceSq = dx * dx + dy * dy;

          if (distanceSq < 0.01) {
            dx = 0.01;
            dy = 0.02;
            distanceSq = dx * dx + dy * dy;
          }

          const distance = Math.sqrt(distanceSq);
          const minDistance = a.radius + b.radius + 26;
          const force = (charge / distanceSq) * (a.category === b.category ? 1.2 : 0.85);
          const fx = (dx / distance) * force;
          const fy = (dy / distance) * force;

          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;

          if (distance < minDistance) {
            const collision = ((minDistance - distance) / minDistance) * 0.07;
            a.vx -= dx * collision;
            a.vy -= dy * collision;
            b.vx += dx * collision;
            b.vy += dy * collision;
          }
        }
      }

      for (const link of links) {
        const source = link.sourceNode;
        const target = link.targetNode;
        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const ideal = source.category === target.category ? 102 : 178;
        const force = (distance - ideal) * springStrength;
        const fx = (dx / distance) * force;
        const fy = (dy / distance) * force;
        const sourceWeight = target.hub ? 0.58 : 0.5;
        const targetWeight = source.hub ? 0.58 : 0.5;

        source.vx += fx * sourceWeight;
        source.vy += fy * sourceWeight;
        target.vx -= fx * targetWeight;
        target.vy -= fy * targetWeight;
      }

      for (const node of nodes) {
        node.vx += (node.targetX - node.x) * targetStrength;
        node.vy += (node.targetY - node.y) * targetStrength;
        node.vx += -node.x * centerStrength;
        node.vy += -node.y * centerStrength;
        node.vx *= 0.76;
        node.vy *= 0.76;
        node.x += node.vx;
        node.y += node.vy;
      }
    }
  }

  fitToView() {
    if (!this.nodes.length || !this.width || !this.height) return;

    const bounds = this.bounds();
    const graphWidth = Math.max(1, bounds.maxX - bounds.minX);
    const graphHeight = Math.max(1, bounds.maxY - bounds.minY);
    const padding = Math.min(this.width, this.height) * 0.15;
    const fitZoom = Math.min(
      (this.width - padding * 2) / graphWidth,
      (this.height - padding * 2) / graphHeight
    );
    const zoom = clamp(fitZoom, 0.72, 1.18);

    this.transform.zoom = zoom;
    this.transform.x = this.width / 2 - ((bounds.minX + bounds.maxX) / 2) * zoom;
    this.transform.y = this.height / 2 - ((bounds.minY + bounds.maxY) / 2) * zoom;
    this.needsFit = false;
  }

  bounds() {
    return this.nodes.reduce(
      (bounds, node) => ({
        minX: Math.min(bounds.minX, node.x - node.radius),
        minY: Math.min(bounds.minY, node.y - node.radius),
        maxX: Math.max(bounds.maxX, node.x + node.radius),
        maxY: Math.max(bounds.maxY, node.y + node.radius)
      }),
      {
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity
      }
    );
  }

  isHub(note, degree = 0) {
    return (
      degree >= 9 ||
      note.type === 'home' ||
      note.type === 'dashboard' ||
      note.type === 'canvas' ||
      /\/(Projects|Areas|Resources|Journal|People|Command Center|Knowledge Dashboard|System Matrix)\.md$/i.test(note.path)
    );
  }

  filteredIds() {
    const query = this.query;
    const category = this.category;
    return new Set(
      this.data.notes
        .filter((note) => {
          if (category !== 'all' && note.category !== category) return false;
          if (!query) return true;

          return [note.title, note.path, note.excerpt, note.tags.join(' '), note.categoryLabel]
            .join(' ')
            .toLowerCase()
            .includes(query);
        })
        .map((note) => note.id)
    );
  }

  scheduleDraw() {
    if (this.framePending) return;
    this.framePending = true;
    window.requestAnimationFrame(() => {
      this.framePending = false;
      this.draw();
    });
  }

  draw() {
    if (!this.data || !this.context) return;

    const ctx = this.context;
    const activeIds = this.filteredIds();

    ctx.clearRect(0, 0, this.width, this.height);
    this.drawBackground(ctx);
    this.drawLinks(ctx, activeIds);
    this.drawNodes(ctx, activeIds);
  }

  drawBackground(ctx) {
    ctx.drawImage(this.backgroundCanvas, 0, 0, this.width, this.height);
  }

  drawLinks(ctx, activeIds) {
    ctx.save();
    ctx.lineCap = 'round';

    for (const link of this.links) {
      const source = link.sourceNode;
      const target = link.targetNode;
      const sourcePoint = this.worldToScreen(source.x, source.y);
      const targetPoint = this.worldToScreen(target.x, target.y);
      const active = activeIds.has(source.id) && activeIds.has(target.id);
      const selected = source.id === this.selectedId || target.id === this.selectedId;
      const hovered = source.id === this.hoveredId || target.id === this.hoveredId;

      ctx.globalAlpha = active ? 1 : 0.1;
      ctx.strokeStyle = selected || hovered ? 'rgba(210, 202, 175, 0.56)' : 'rgba(148, 141, 120, 0.27)';
      ctx.lineWidth = (selected || hovered ? 1.35 : 0.86) * this.transform.zoom;
      ctx.beginPath();
      ctx.moveTo(sourcePoint.x, sourcePoint.y);
      ctx.lineTo(targetPoint.x, targetPoint.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawNodes(ctx, activeIds) {
    const orderedNodes = [...this.nodes].sort((a, b) => {
      const aFocus = Number(a.id === this.selectedId || a.id === this.hoveredId);
      const bFocus = Number(b.id === this.selectedId || b.id === this.hoveredId);
      return aFocus - bFocus || a.radius - b.radius;
    });

    ctx.save();
    for (const node of orderedNodes) {
      const active = activeIds.has(node.id);
      const selected = node.id === this.selectedId;
      const hovered = node.id === this.hoveredId;
      const point = this.worldToScreen(node.x, node.y);
      const radius = (node.radius + (selected ? 4.4 : hovered ? 2.6 : 0)) * this.transform.zoom;
      const visible =
        point.x > -40 &&
        point.x < this.width + 40 &&
        point.y > -40 &&
        point.y < this.height + 40;

      if (!visible) continue;

      ctx.globalAlpha = active ? 1 : 0.16;
      ctx.shadowColor = selected || hovered ? '#ffffff' : node.categoryColor;
      ctx.shadowBlur = selected ? 24 : hovered ? 18 : node.hub ? 12 : 5;
      ctx.fillStyle = selected ? '#ffffff' : node.categoryColor;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.globalAlpha = active ? 0.82 : 0.14;
      ctx.strokeStyle = selected ? '#ffffff' : hexToRgba(node.categoryColor, 0.58);
      ctx.lineWidth = selected ? 1.6 : 0.8;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius + 2.8, 0, Math.PI * 2);
      ctx.stroke();

      if (this.shouldShowLabel(node, selected, hovered, active)) {
        this.drawNodeLabel(ctx, node, point, selected || hovered);
      }
    }
    ctx.restore();
  }

  shouldShowLabel(node, selected, hovered, active) {
    if (!active) return false;
    if (selected || hovered) return true;
    if (this.transform.zoom >= 0.92) return true;
    return node.hub && this.transform.zoom >= 0.64;
  }

  drawNodeLabel(ctx, node, point, prominent) {
    const baseLabel = node.type === 'canvas' ? node.path.split('/').at(-1) : node.title;
    const label = truncateLabel(baseLabel, prominent ? 34 : 24);
    const fontSize = clamp(10.5 * this.transform.zoom, 9, prominent ? 14 : 12);
    const y = point.y + (node.radius + 9) * this.transform.zoom;

    ctx.save();
    ctx.globalAlpha = prominent ? 0.95 : 0.62;
    ctx.font = `${prominent ? 600 : 500} ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = prominent ? '#eef3ff' : '#7f889b';
    ctx.fillText(label, point.x, y);
    ctx.restore();
  }

  worldToScreen(x, y) {
    return {
      x: x * this.transform.zoom + this.transform.x,
      y: y * this.transform.zoom + this.transform.y
    };
  }

  screenToWorld(x, y) {
    return {
      x: (x - this.transform.x) / this.transform.zoom,
      y: (y - this.transform.y) / this.transform.zoom
    };
  }

  pointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  hitTest(x, y) {
    let closest = null;
    let closestDistance = Infinity;

    for (const node of this.nodes) {
      const point = this.worldToScreen(node.x, node.y);
      const radius = node.radius * this.transform.zoom + 9;
      const distance = Math.hypot(point.x - x, point.y - y);

      if (distance <= radius && distance < closestDistance) {
        closest = node;
        closestDistance = distance;
      }
    }

    return closest;
  }
}

function drawTrackedText(ctx, text, x, y, tracking = 2, align = 'center') {
  const chars = [...text];
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;

  chars.forEach((char, index) => {
    ctx.fillText(char, cursor, y);
    cursor += widths[index] + tracking;
  });
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  lines.slice(0, maxLines).forEach((part, index) => {
    ctx.fillText(part + (index === maxLines - 1 && lines.length > maxLines ? '…' : ''), x, y + index * lineHeight);
  });
}

function hexToRgba(hex, alpha) {
  const normalized = hex.replace('#', '');
  const bigint = Number.parseInt(
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized,
    16
  );
  const red = (bigint >> 16) & 255;
  const green = (bigint >> 8) & 255;
  const blue = bigint & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

boot();
