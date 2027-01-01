# SKOWOSY (`Firefly-hyde`)

[![Astro](https://img.shields.io/badge/Astro-7.0-orange)](https://astro.build/)
[![Svelte](https://img.shields.io/badge/Svelte-5-ff3e00)](https://svelte.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)](https://www.typescriptlang.org/)
[![Biome](https://img.shields.io/badge/Biome-2.5-60a5fa)](https://biomejs.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

[简体中文](./README.md) | [English](./README.en.md)

A personal static blog built with **Astro 7, Svelte 5, and Tailwind CSS 4** ([live site](https://zht0711.github.io/Firefly-hyde/)). Originally forked from Firefly / Fuwari, this repository has evolved into **FireFly_Lite** — a clean, text-first personal blog focused on reading clarity, fast client-side search, accessibility, and automated CI/CD, without a music player or distracting overlays.

---

## ✨ Highlights

- **Text-first presentation (`FireFly_Lite`)**: Minimal navigation bar, single-column post list, no cover-card clutter, calmer metadata, and comfortable reading measure (see [`FIREFLY_LITE.md`](./FIREFLY_LITE.md)).
- **Zero-hydration global controls & Swup transitions**: Header search modal (`/` shortcut), light/dark/system theme switcher, and floating TOC run as lightweight vanilla scripts alongside Swup page transitions.
- **Full-text search & archive filtering**: Static [Pagefind](https://pagefind.app/) index built automatically during `pnpm build`, powering both the header modal and `/search/`, plus tag/category filtering on `/archive/`.
- **Rich Markdown / MDX pipeline**:
  - GitHub Flavored Markdown + callouts (`rehype-callouts`)
  - Math and chemistry typesetting (KaTeX + `mhchem`)
  - Expressive Code blocks with line numbers and collapsible sections
  - Mermaid & PlantUML diagrams, GitHub repo cards, reading-time estimation, Fancybox lightbox, and build-time LQIP placeholders
  - Optional per-post password encryption (Web Crypto with randomized salt and IV)
- **Obsidian + Enveloppe workflow**: Portable Obsidian preferences and Enveloppe publishing configuration tracked in `.obsidian/` (see [`OBSIDIAN_CONFIG.md`](./OBSIDIAN_CONFIG.md)).
- **Accessibility & responsiveness**: Automated WCAG 2.2 AA contrast/structure checks and mobile-to-desktop (320px–1280px) Playwright regression tests.

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** `>= 22`
- **pnpm** `>= 9` (enforced via `preinstall`)

### Local Development

```bash
git clone https://github.com/ZHT0711/Firefly-hyde.git
cd Firefly-hyde

pnpm install
pnpm dev
```

The dev server starts at `http://localhost:4321/Firefly-hyde/`.

### Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` / `pnpm start` | Start the Astro development server |
| `pnpm build` | Full production build: `generate-icons` → `generate-lqips` → `astro build` → `subset-fonts` → `pagefind` |
| `pnpm preview` | Preview the built `./dist` site locally |
| `pnpm new-post <filename>` | Scaffold a new blog post in `src/content/posts/` |
| `pnpm check` | Run `astro check` for type and template diagnostics |
| `pnpm check:tests` | Type-check `tests/` with `tsconfig.tests.json` |
| `pnpm test` | Run Node unit and property-based tests (`tests/*.test.ts`) |
| `pnpm test:browser` | Run Playwright browser and accessibility tests against `./dist` |
| `pnpm lint` | Run Biome check with auto-fix on `./src` |
| `pnpm format` | Format `./src` with Biome |
| `pnpm exec biome ci ./src` | Strict Biome CI check (no writes; matches GitHub Actions) |
| `pnpm icons` / `pnpm lqips` | Regenerate icon manifest or LQIP placeholder map |

---

## 📁 Project Structure

```text
.
├── .github/workflows/       # CI and deployment workflows (biome.yml, build.yml, deploy.yml)
├── .obsidian/               # Portable Obsidian / Enveloppe settings
├── public/                  # Static assets (favicons, images, fonts)
├── scripts/                 # Build and maintenance scripts (icons, LQIPs, font subsetting, new-post)
├── src/
│   ├── components/          # Astro & Svelte components (see src/components/README.md)
│   ├── config/              # Modular site configuration (see src/config/README.md)
│   ├── constants/           # Constants, icon manifests, and LQIP data
│   ├── content/             # Content collections (posts / spec / moments / ziyuan)
│   ├── content.config.ts    # Astro Content Collections schema
│   ├── i18n/                # UI translations (zh_CN, zh_TW, en, ja, ru)
│   ├── layouts/             # Layout.astro & MainGridLayout.astro
│   ├── pages/               # File-based Astro routes
│   ├── plugins/             # Custom remark / rehype plugins
│   ├── styles/              # Global stylesheets (main.css, variables.css, firefly-lite.css)
│   ├── types/               # TypeScript configuration and data types
│   └── utils/               # Content, crypto, search, panel, image, and date utilities
├── tests/                   # Unit/property tests and Playwright browser suites
├── astro.config.mjs         # Astro, Swup, Markdown, Expressive Code, and base-path config
├── biome.json               # Biome lint and formatting rules
├── pagefind.yml             # Pagefind indexing configuration
├── playwright.config.ts     # Playwright test runner configuration
├── vercel.json              # Optional Vercel deployment config
└── wrangler.jsonc           # Optional Cloudflare Workers deployment config
```

---

## ⚙️ Configuration & Content

All configuration modules live in `src/config/` and are re-exported from `src/config/index.ts` (see [`src/config/README.md`](./src/config/README.md)):

- `siteConfig.ts` — site metadata, URL, language, theme hue, pagination, page toggles, and overlay flags
- `profileConfig.ts` — author avatar, name, bio, and social links
- `navBarConfig.ts` — navigation links and search method
- `sidebarConfig.ts` — sidebar toggle and widget configuration (disabled by default in FireFly_Lite)

Content collections are defined in `src/content.config.ts` (`posts`, `spec`, `moments`, `ziyuan`). Create a new post with `pnpm new-post <filename>` or add a `.md` / `.mdx` file under `src/content/posts/`:

```yaml
---
title: Post Title
published: 2026-01-01
updated: 2026-01-02          # optional
description: Short summary   # optional
tags: [Astro, Notes]         # optional
category: Tech               # optional
draft: false                 # excluded from production builds when true
pinned: false                # pin post to top
comment: true                # enable comments
password: ""                 # optional encryption password
passwordHint: ""             # optional password hint
---
```

---

## 🧪 Verification & CI

Run the full verification suite locally before opening a pull request:

```bash
pnpm exec biome ci ./src
pnpm check:tests
pnpm test
pnpm check
pnpm run build
pnpm test:browser
```

Pre-commit hooks are configured in `.pre-commit-config.yaml` (`pre-commit install`). See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for details.

---

## 🌐 Deployment

- **GitHub Pages (default)**: `.github/workflows/deploy.yml` runs Biome (`biome.yml`) and the full build + test matrix (`build.yml`, including Playwright against `dist/`), then publishes the verified `dist/` artifact without rebuilding. The site currently serves from `/Firefly-hyde/` (`SITE_BASE` in `astro.config.mjs`); change `SITE_BASE` to `"/"` and update `siteConfig.site_url` when using a root custom domain.
- **Cloudflare Workers (optional)**: Configured via `wrangler.jsonc`; set `CF_WORKERS=1` to enable `@astrojs/cloudflare`.
- **Vercel (optional)**: Configured via `vercel.json` with build command `pnpm run build` and output directory `dist`.

---

## 📄 License & Credits

- Licensed under the [MIT License](./LICENSE).
- Originally based on [Firefly](https://github.com/CuteLeaf/Firefly) and [Fuwari](https://github.com/saicaca/fuwari).
