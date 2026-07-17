import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const WEB_DIR = path.join(ROOT, 'web');
const DIST_DIR = path.join(ROOT, 'dist');

const INCLUDED_EXTENSIONS = new Set(['.md', '.canvas']);
const EXCLUDED_DIRECTORIES = new Set([
  '.agents',
  '.git',
  '.obsidian',
  '.vercel',
  'dist',
  'node_modules'
]);
const EXCLUDED_FILES = new Set(['README.md']);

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

const CATEGORY_META = {
  home: {
    label: 'Home',
    description: 'The command surface for the whole second brain.',
    color: '#f8fafc'
  },
  projects: {
    label: 'Projects',
    description: 'Time-bound outcomes and active work.',
    color: '#8b95ff'
  },
  areas: {
    label: 'Areas',
    description: 'Ongoing responsibilities, standards, and routines.',
    color: '#6ee7f2'
  },
  knowledge: {
    label: 'Knowledge',
    description: 'Reusable notes, references, and concepts.',
    color: '#bd91ff'
  },
  journal: {
    label: 'Journal',
    description: 'Daily thinking, decisions, and personal signal.',
    color: '#e9c46a'
  },
  people: {
    label: 'People',
    description: 'Relationships, conversations, and follow-ups.',
    color: '#ef7f9b'
  },
  dashboards: {
    label: 'Dashboards',
    description: 'High-signal views for reviewing the system.',
    color: '#65e1bd'
  },
  maps: {
    label: 'Maps',
    description: 'Spatial views of connected ideas.',
    color: '#f8fafc'
  },
  inbox: {
    label: 'Inbox',
    description: 'Frictionless capture before ideas are organized.',
    color: '#f59e7a'
  },
  archive: {
    label: 'Archive',
    description: 'Inactive material preserved for reference.',
    color: '#94a3b8'
  },
  templates: {
    label: 'Templates',
    description: 'Reusable note structures and system patterns.',
    color: '#a9b5d3'
  },
  datapilot: {
    label: 'DataPilot',
    description: 'Data platform architecture, operations, and agents.',
    color: '#5eead4'
  }
};

const DATAPILOT_FOLDERS = new Set([
  'Agents',
  'Architecture',
  'Data Contracts',
  'Glossary',
  'Incidents',
  'Pipelines',
  'Prompts',
  'Runbooks'
]);

function toPosix(filePath) {
  return filePath.split(path.sep).join('/');
}

function stripExtension(filePath) {
  return filePath.replace(/\.(md|canvas)$/i, '');
}

function slugify(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'note';
}

function normalizeLookupKey(value) {
  return stripExtension(String(value || ''))
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
}

function parseScalar(value) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return trimmed
      .slice(1, -1)
      .split(',')
      .map((item) => parseScalar(item))
      .filter(Boolean);
  }
  return trimmed;
}

function parseYamlLite(source) {
  const result = {};
  let currentKey = null;

  for (const rawLine of source.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    const keyMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);

    if (keyMatch) {
      const [, key, value] = keyMatch;
      currentKey = key;
      result[key] = value.trim() ? parseScalar(value) : [];
      continue;
    }

    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && currentKey) {
      if (!Array.isArray(result[currentKey])) result[currentKey] = [];
      result[currentKey].push(parseScalar(listMatch[1]));
    }
  }

  return result;
}

function splitFrontmatter(source) {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  if (lines[0] !== '---') {
    return { frontmatter: {}, body: normalized };
  }

  const endIndex = lines.findIndex((line, index) => index > 0 && line === '---');
  if (endIndex === -1) {
    return { frontmatter: {}, body: normalized };
  }

  return {
    frontmatter: parseYamlLite(lines.slice(1, endIndex).join('\n')),
    body: lines.slice(endIndex + 1).join('\n').trim()
  };
}

function arrayify(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (value === undefined || value === null || value === '') return [];
  return [String(value)];
}

function cleanInline(value) {
  return String(value || '')
    .replace(/\[\[([^\]|#]+)(#[^\]|]*)?\|([^\]]+)\]\]/g, '$3')
    .replace(/\[\[([^\]|#]+)(#[^\]|]*)?\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripMarkdown(value) {
  return cleanInline(
    String(value || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/^---[\s\S]*?---/m, ' ')
      .replace(/^>\s?\[![^\]]+\].*$/gm, ' ')
      .replace(/^>\s?/gm, '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      .replace(/\|/g, ' ')
  );
}

function extractTags(frontmatter, body) {
  const tags = new Set(arrayify(frontmatter.tags).map((tag) => tag.replace(/^#/, '')));
  const inlineTags = body.match(/(^|\s)#([A-Za-z0-9_/-]+)/g) || [];

  for (const tag of inlineTags) {
    tags.add(tag.trim().replace(/^#/, ''));
  }

  return [...tags].sort((a, b) => a.localeCompare(b));
}

function titleFromMarkdown(body, fallback) {
  const heading = body.match(/^#\s+(.+)$/m);
  return cleanInline(heading ? heading[1] : fallback);
}

function inferCategory(relativePath, frontmatter = {}) {
  const normalized = toPosix(relativePath);
  const topLevel = normalized.split('/')[0];

  if (frontmatter.category) return String(frontmatter.category);
  if (normalized === 'Home.md') return 'home';
  if (normalized === 'DataPilot.md' || DATAPILOT_FOLDERS.has(topLevel)) return 'datapilot';
  if (topLevel === '00 Inbox') return 'inbox';
  if (topLevel === '01 Projects') return 'projects';
  if (topLevel === '02 Areas') return 'areas';
  if (topLevel === '03 Resources') return 'knowledge';
  if (topLevel === '04 Archive') return 'archive';
  if (topLevel === '05 Journal') return 'journal';
  if (topLevel === '06 People') return 'people';
  if (topLevel === '07 Templates') return 'templates';
  if (topLevel === '08 Dashboards') return 'dashboards';
  if (topLevel === '09 Maps') return 'maps';
  return 'knowledge';
}

function typeFromPath(relativePath, frontmatter = {}) {
  if (frontmatter.type) return String(frontmatter.type);
  const normalized = toPosix(relativePath);
  const extension = path.extname(normalized);
  const topLevel = normalized.split('/')[0];

  if (extension === '.canvas') return 'canvas';
  if (normalized === 'Home.md') return 'home';
  if (topLevel === '01 Projects') return 'project';
  if (topLevel === '05 Journal') return 'journal';
  if (topLevel === '07 Templates') return 'template';
  if (topLevel === '08 Dashboards') return 'dashboard';
  if (normalized === 'DataPilot.md') return 'dashboard';
  return 'note';
}

function extractWikiLinks(body) {
  const links = [];
  const pattern = /\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]+))?\]\]/g;
  let match;

  while ((match = pattern.exec(body)) !== null) {
    const [, target, anchor = '', label] = match;
    links.push({
      target: target.trim(),
      anchor: anchor.replace(/^#/, ''),
      label: cleanInline(label || target)
    });
  }

  return links;
}

async function walkContentFiles(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRECTORIES.has(entry.name)) continue;
      files.push(...(await walkContentFiles(path.join(directory, entry.name))));
      continue;
    }

    if (!entry.isFile()) continue;
    if (EXCLUDED_FILES.has(entry.name)) continue;

    const extension = path.extname(entry.name).toLowerCase();
    if (INCLUDED_EXTENSIONS.has(extension)) {
      files.push(path.join(directory, entry.name));
    }
  }

  return files;
}

function noteFromCanvas(relativePath, source) {
  const parsed = JSON.parse(source);
  const title = cleanInline(path.basename(relativePath, '.canvas'));
  const textNodes = (parsed.nodes || [])
    .filter((node) => node.type === 'text' && node.text)
    .map((node) => cleanInline(node.text));
  const fileNodes = (parsed.nodes || [])
    .filter((node) => node.type === 'file' && node.file)
    .map((node) => stripExtension(node.file).replace(/\\/g, '/'));

  const textSection = textNodes.length
    ? `\n\n## Canvas highlights\n${textNodes.map((item) => `- ${item}`).join('\n')}`
    : '';
  const linkedSection = fileNodes.length
    ? `\n\n## Linked notes\n${fileNodes.map((item) => `- [[${item}]]`).join('\n')}`
    : '';

  return {
    frontmatter: {
      type: 'canvas',
      tags: ['map', 'canvas']
    },
    body: `# ${title}\n\n> [!map] Spatial knowledge map\n> This canvas is part of the vault and is represented here as a deployable web note.${textSection}${linkedSection}`
  };
}

async function readNote(filePath) {
  const relativePath = toPosix(path.relative(ROOT, filePath));
  const source = await fs.readFile(filePath, 'utf8');
  const stat = await fs.stat(filePath);
  const extension = path.extname(relativePath).toLowerCase();
  const parsed = extension === '.canvas' ? noteFromCanvas(relativePath, source) : splitFrontmatter(source);
  const relNoExtension = stripExtension(relativePath);
  const title = titleFromMarkdown(parsed.body, path.basename(relNoExtension));
  const category = inferCategory(relativePath, parsed.frontmatter);
  const plainText = stripMarkdown(parsed.body);
  const words = plainText ? plainText.split(/\s+/).filter(Boolean) : [];

  return {
    id: slugify(relNoExtension),
    title,
    path: relativePath,
    pathNoExtension: relNoExtension,
    folder: relativePath.includes('/') ? relativePath.split('/')[0] : 'Root',
    category,
    categoryLabel: CATEGORY_META[category]?.label || category,
    categoryColor: CATEGORY_META[category]?.color || '#a9b5d3',
    type: typeFromPath(relativePath, parsed.frontmatter),
    status: parsed.frontmatter.status ? String(parsed.frontmatter.status) : 'active',
    aliases: arrayify(parsed.frontmatter.aliases),
    cssclasses: arrayify(parsed.frontmatter.cssclasses),
    tags: extractTags(parsed.frontmatter, parsed.body),
    excerpt: plainText.slice(0, 220) + (plainText.length > 220 ? '…' : ''),
    content: parsed.body,
    wordCount: words.length,
    readingTime: Math.max(1, Math.ceil(words.length / 220)),
    updatedAt: stat.mtime.toISOString(),
    rawLinks: extractWikiLinks(parsed.body),
    links: []
  };
}

function buildLookup(notes) {
  const lookup = new Map();

  for (const note of notes) {
    const keys = [
      note.path,
      note.pathNoExtension,
      note.title,
      path.posix.basename(note.pathNoExtension),
      ...note.aliases
    ];

    for (const key of keys) {
      const normalized = normalizeLookupKey(key);
      if (normalized && !lookup.has(normalized)) {
        lookup.set(normalized, note);
      }
    }
  }

  return lookup;
}

function resolveTarget(lookup, target) {
  const normalized = normalizeLookupKey(target);
  if (!normalized) return null;

  return (
    lookup.get(normalized) ||
    lookup.get(path.posix.basename(normalized)) ||
    lookup.get(normalized.replace(/^.*\//, '')) ||
    null
  );
}

function connectNotes(notes) {
  const lookup = buildLookup(notes);
  const links = [];
  const seen = new Set();

  for (const note of notes) {
    for (const rawLink of note.rawLinks) {
      const target = resolveTarget(lookup, rawLink.target);
      if (!target) continue;

      const key = `${note.id}->${target.id}:${rawLink.anchor}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const link = {
        source: note.id,
        target: target.id,
        label: rawLink.label,
        anchor: rawLink.anchor
      };

      note.links.push({
        targetId: target.id,
        targetPath: target.path,
        label: rawLink.label,
        anchor: rawLink.anchor
      });
      links.push(link);
    }

    delete note.rawLinks;
  }

  return links;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function categoryRank(category) {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length + 1 : index;
}

function seededPoint(seedText) {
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

function clusterTarget(note, index) {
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
  const orbit = seededPoint(`${note.id}:${index}`);

  return {
    x: base.x + orbit.x * 42,
    y: base.y + orbit.y * 42
  };
}

function isGraphHub(note, degree = 0) {
  return (
    degree >= 9 ||
    note.type === 'home' ||
    note.type === 'dashboard' ||
    note.type === 'canvas' ||
    /\/(Projects|Areas|Resources|Journal|People|Command Center|Knowledge Dashboard|System Matrix)\.md$/i.test(note.path)
  );
}

function buildGraphLayout(notes, links) {
  const degrees = new Map(notes.map((note) => [note.id, 0]));
  for (const link of links) {
    degrees.set(link.source, (degrees.get(link.source) || 0) + 1);
    degrees.set(link.target, (degrees.get(link.target) || 0) + 1);
  }

  const layoutNodes = notes.map((note, index) => {
    const target = clusterTarget(note, index);
    const degree = degrees.get(note.id) || 0;
    const hub = isGraphHub(note, degree);
    const jitter = seededPoint(note.id);

    return {
      id: note.id,
      category: note.category,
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
  const nodeMap = new Map(layoutNodes.map((node) => [node.id, node]));
  const layoutLinks = links
    .map((link) => ({
      source: link.source,
      target: link.target,
      sourceNode: nodeMap.get(link.source),
      targetNode: nodeMap.get(link.target)
    }))
    .filter((link) => link.sourceNode && link.targetNode && link.source !== link.target);

  runGraphSimulation(layoutNodes, layoutLinks, 620);

  const bounds = layoutNodes.reduce(
    (result, node) => ({
      minX: Math.min(result.minX, node.x - node.radius),
      minY: Math.min(result.minY, node.y - node.radius),
      maxX: Math.max(result.maxX, node.x + node.radius),
      maxY: Math.max(result.maxY, node.y + node.radius)
    }),
    {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity
    }
  );

  return {
    nodes: layoutNodes.map(({ id, degree, hub, radius, x, y }) => ({
      id,
      degree,
      hub,
      radius: Number(radius.toFixed(3)),
      x: Number(x.toFixed(3)),
      y: Number(y.toFixed(3))
    })),
    bounds: Object.fromEntries(
      Object.entries(bounds).map(([key, value]) => [key, Number(value.toFixed(3))])
    )
  };
}

function runGraphSimulation(nodes, links, iterations) {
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

function summarize(notes, links) {
  const categories = {};
  const tags = {};

  for (const note of notes) {
    categories[note.category] = (categories[note.category] || 0) + 1;
    for (const tag of note.tags) {
      tags[tag] = (tags[tag] || 0) + 1;
    }
  }

  return {
    noteCount: notes.length,
    linkCount: links.length,
    categories,
    topTags: Object.entries(tags)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12)
      .map(([tag, count]) => ({ tag, count }))
  };
}

async function build() {
  const files = await walkContentFiles(ROOT);
  const notes = (await Promise.all(files.map(readNote))).sort((a, b) => {
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.title.localeCompare(b.title);
  });
  const links = connectNotes(notes);
  const graphLayout = buildGraphLayout(notes, links);
  const siteData = {
    generatedAt: new Date().toISOString(),
    title: 'DataPilot Second Brain',
    description: 'A premium deployable knowledge graph generated from an Obsidian vault.',
    categoryMeta: CATEGORY_META,
    summary: summarize(notes, links),
    graphLayout,
    notes,
    links
  };

  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });
  await fs.cp(WEB_DIR, DIST_DIR, { recursive: true });
  await fs.writeFile(
    path.join(DIST_DIR, 'content.json'),
    `${JSON.stringify(siteData, null, 2)}\n`,
    'utf8'
  );

  console.log(
    `Built ${notes.length} notes and ${links.length} resolved links into ${toPosix(path.relative(ROOT, DIST_DIR))}/`
  );
}

await build();

if (process.argv.includes('--watch')) {
  console.log('Watching for changes. Press Ctrl+C to stop.');
  let timeout;

  fs.watch(ROOT, { recursive: true }, (_event, filename) => {
    if (!filename) return;

    const normalized = toPosix(filename);
    if (
      normalized.startsWith('dist/') ||
      normalized.startsWith('node_modules/') ||
      normalized.startsWith('.git/') ||
      normalized.startsWith('.obsidian/') ||
      normalized.startsWith('.vercel/')
    ) {
      return;
    }

    clearTimeout(timeout);
    timeout = setTimeout(() => {
      build().catch((error) => {
        console.error(error);
        process.exitCode = 1;
      });
    }, 150);
  });
}
