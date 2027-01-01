# Contributing

Thank you for your interest in contributing to `Firefly-hyde`!

## Before You Start

If you plan to make major changes (especially new features or design changes), please open an issue or discussion before starting work so the direction stays aligned with the project's text-first (`FireFly_Lite`) goals.

## Submitting Code

- Keep each pull request focused on a single purpose.
- Use the [Conventional Commits](https://www.conventionalcommits.org/) format for commit messages (`feat:`, `fix:`, `docs:`, `chore:`, etc.).
- Before submitting, run the local checks that match CI:

```bash
pnpm exec biome ci ./src
pnpm check:tests
pnpm test
pnpm check
pnpm run build
pnpm test:browser
```

To auto-fix Biome formatting and lint issues in `src/`:

```bash
pnpm lint
```

## CI and GitHub Pages

Pull requests run Biome (`biome.yml`), both Node 22 and Node 24 compatibility lanes (`build.yml`), and the Node 22 Playwright browser tests without publishing. On a push to `main`, or when **Deploy to GitHub Pages** (`deploy.yml`) is triggered manually, Node 22 runs the full `pnpm run build` (icons, LQIPs, Astro build, font subsetting, and Pagefind). The browser tests exercise that exact `dist/` directory, and Pages deploys the verified artifact directly without rebuilding.
