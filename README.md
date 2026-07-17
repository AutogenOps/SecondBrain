# DataPilot Second Brain

A premium, deployable second-brain site generated from this Obsidian vault.

## Deploy on Vercel

This folder is Vercel-ready. Import the folder/repository into Vercel and keep these settings:

- Framework Preset: `Other`
- Build Command: `npm run build`
- Output Directory: `dist`

Those settings are already committed in [`vercel.json`](./vercel.json), so Vercel should pick them up automatically.

## Local preview

```bash
npm install
npm run build
npm run preview
```

Then open:

```text
http://localhost:4173
```

## How it works

- Your Markdown and Canvas files stay as the source of truth.
- `scripts/build-site.mjs` scans the vault, resolves Obsidian `[[wiki links]]`, precomputes the graph layout, and writes a deployable static site to `dist/`.
- `web/` contains the premium static frontend: fast Obsidian-style vault graph, search, navigation, note cards, and reader view.
- `.vercelignore` keeps local Obsidian/app metadata out of the deployment.

## After editing notes

Run:

```bash
npm run build
```

The generated site in `dist/` will refresh with your latest notes and graph links.
