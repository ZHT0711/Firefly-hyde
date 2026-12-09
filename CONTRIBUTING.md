# Contributing

Thank you for your interest in contributing!

## Before You Start

If you plan to make major changes (especially new features or design changes), please open an issue or discussion before starting work. This helps ensure your effort aligns with the project's direction.

## Submitting Code

Please keep each pull request focused on a single purpose. Avoid mixing unrelated changes in one PR, as this can make reviewing and merging code more difficult.

Please use the [Conventional Commits](https://www.conventionalcommits.org/) format for your commit messages whenever possible. This keeps our history clear and consistent.

Before submitting code, please run the appropriate commands to check for errors and format your code.

```bash
pnpm check
pnpm format
```

## CI and GitHub Pages

Pull requests run Biome, both Node compatibility lanes, and the Node 22 browser tests without publishing. On a push to `main`, or when **Deploy to GitHub Pages** is run manually, Node 22 uses the full `pnpm run build` (icons, LQIPs, font subsets and Pagefind). The browser tests exercise this exact `dist/` directory. Only after quality and both lanes pass does Pages deploy the uploaded directory; the deploy job never rebuilds it.
