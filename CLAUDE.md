# CLAUDE.md

This file provides guidance to coding agents working in `ZHT0711/Firefly-hyde`.

## Project Overview

`Firefly-hyde` is SKOWOSY's personal static blog built on **Astro 7**, **Svelte 5** (runes), **Tailwind CSS 4**, and **TypeScript 5.9**. Originally derived from Firefly / Fuwari, it has been customized into a text-first presentation (**FireFly_Lite**, see `FIREFLY_LITE.md`) with zero-hydration global controls, Pagefind search, Obsidian + Enveloppe publishing (`OBSIDIAN_CONFIG.md`), and no music player. Primary language is Simplified Chinese (`zh_CN`) with i18n dictionaries for `en`, `zh_TW`, `ja`, and `ru`.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Dev server at `http://localhost:4321/Firefly-hyde/` |
| `pnpm build` | Production build (`generate-icons.js` → `generate-lqips.ts` → `astro build` → `subset-fonts.ts` → `pagefind --site dist`) |
| `pnpm preview` | Preview production build |
| `pnpm check` | `astro check` for type and template diagnostics |
| `pnpm check:tests` | Type-check unit and browser tests (`tsconfig.tests.json`) |
| `pnpm test` | Run Node unit and property regression tests (`tests/*.test.ts`) |
| `pnpm test:browser` | Run Playwright browser and accessibility tests against `dist/` |
| `pnpm type-check` | `tsc --noEmit --isolatedDeclarations` |
| `pnpm lint` | Biome lint + auto-fix on `./src` |
| `pnpm format` | Biome format on `./src` |
| `pnpm exec biome ci ./src` | Strict Biome CI check (no auto-fix, matches `.github/workflows/biome.yml`) |
| `pnpm new-post <filename>` | Scaffold a new blog post |

Package manager is **pnpm** (enforced). Node.js >= 22 required.

### Pre-Commit Hooks

Local pre-commit guardrails are configured in `.pre-commit-config.yaml` to match CI (`Biome` and `Astro check`) plus baseline file hygiene checks:

```bash
# Install the git pre-commit hook once per clone
pre-commit install

# Run all hooks across the repository
pre-commit run --all-files
```

If Biome fails on staged files, run `pnpm lint` (or `pnpm format`) to auto-fix formatting and import sorting before committing.

## Architecture

### Astro + Zero-Hydration Controls + Svelte 5

- `.astro` components for layouts, static content, and zero-hydration global controls (`SearchModal.astro`, `LightDarkSwitch.astro`, `FloatingTOC.astro`, `CopyMessage.astro`) — enforced by `tests/no-global-svelte-hydration.test.ts` and `tests/browser/zero-hydration-controls.spec.ts`.
- `.svelte` components (Svelte 5 runes) for page-level interactive UI (`AdvancedSearch.svelte`, `ClientPagination.svelte`, `BangumiGrid.svelte`, `SharePoster.svelte`).
- Swup.js (`@swup/astro`) handles SPA-like page transitions across container targets.

### Configuration-Driven

All features are configured via TypeScript files in `src/config/`, exported through `src/config/index.ts`. Key configs:

- `siteConfig.ts` — core site settings, `site_url`, theme, pagination, page toggles (`pages.*`), and `overlays.*` (default all `false`)
- `profileConfig.ts` — author avatar, name, bio, social links
- `navBarConfig.ts` — navbar links and Pagefind search config
- `sidebarConfig.ts` — sidebar layout (disabled by default in FireFly_Lite)
- `commentConfig.ts`, `analyticsConfig.ts`, `fontConfig.ts`, `backgroundWallpaper.ts`, etc.

### Layout & Styles

- `src/layouts/Layout.astro` — base HTML shell (head, theme init, analytics, Swup hooks, global managers)
- `src/layouts/MainGridLayout.astro` — page grid with navbar, optional sidebar(s), wallpaper, footer, floating controls
- `src/styles/firefly-lite.css` — text-first FireFly_Lite styling overrides

### Content Collections

Defined in `src/content.config.ts`:
- `posts` — blog posts (`.md`/`.mdx`) in `src/content/posts/`
- `spec` — special pages (`about`, `guestbook`, etc.) in `src/content/spec/`
- `moments` — short-form updates in `src/content/moments/`
- `ziyuan` — announcements and quotes in `src/content/ziyuan/`

### Key Directories

- `src/components/` — organized by domain: `analytics/`, `comment/`, `common/`, `controls/`, `features/`, `layout/`, `misc/`, `pages/`, `widget/`
- `src/plugins/` — custom remark/rehype plugins (Mermaid, PlantUML, KaTeX + mhchem, GitHub cards, callouts, reading time, image grid, email protection, external links)
- `src/i18n/` — translation keys in `i18nKey.ts`, locale files in `languages/*.ts`, lookup via `translation.ts`
- `src/utils/` — content sorting, crypto (encrypted posts), date formatting, image/LQIP helpers, floating panel accessibility (`panel-utils.ts`), sitemap filtering
- `src/pages/` — Astro file-based routing (including `admin/`, `api/`, `posts/`, `archive`, `search`, `moments`, `rss`, etc.)
- `scripts/` — build-time and maintenance utilities (`generate-icons.js`, `generate-lqips.ts`, `subset-fonts.ts`, `new-post.js`, etc.)

### Path Aliases (`tsconfig.json`)

`@components/*`, `@assets/*`, `@constants/*`, `@utils/*`, `@i18n/*`, `@layouts/*` → `./src/<dir>/*`; `@/*` → `./src/*`

## Code Style

- **Biome** enforces: tab indentation, double quotes, recommended lint rules
- Relaxed rules for `.svelte`/`.astro` files (`useConst` off, `noUnusedVariables` off)
- Commit convention: **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`, etc.)

## Build Pipeline & Deployment

- Multi-step build: `scripts/generate-icons.js` → `scripts/generate-lqips.ts` → `astro build` → `scripts/subset-fonts.ts` → `pagefind --site dist`
- Generated icon/LQIP data live in `src/constants/` (regenerate with `pnpm icons` or `pnpm lqips`).
- **GitHub Pages** (default, `SITE_BASE = "/Firefly-hyde"` in `astro.config.mjs`, deployed via `.github/workflows/deploy.yml` after `biome.yml` and `build.yml` pass).
- **Cloudflare Workers** (optional, `wrangler.jsonc`, set `CF_WORKERS=1`) and **Vercel** (optional, `vercel.json`).
