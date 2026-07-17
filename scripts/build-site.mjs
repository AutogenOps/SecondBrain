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
  const siteData = {
    generatedAt: new Date().toISOString(),
    title: 'DataPilot Second Brain',
    description: 'A premium deployable knowledge graph generated from an Obsidian vault.',
    categoryMeta: CATEGORY_META,
    summary: summarize(notes, links),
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
