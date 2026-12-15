# Contributing to @kanmon-hq/kura-ui

Thank you for considering contributing to **`@kanmon-hq/kura-ui`**!

> 日本語版は [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md) を参照してください。

## Development Setup

### Prerequisites

- **Node.js**: 22+
- **npm**: 10+

### Quick Start

```bash
git clone https://github.com/kanmon-hq/kura-ui.git
cd kura-ui
cp .env.example .env
npm install
npm run dev
```

## Scripts

```bash
npm run dev       # Start Vite dev server (proxies /v1, /livez, /readyz -> http://localhost:8080)
npm test          # Run Vitest unit tests
npm run build     # Type-check (vue-tsc) and build ESM + UMD + .d.ts into dist/
```

## Guidelines

- Follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- Keep Shadow DOM isolation intact (never leak global styles outside `<kura-console>`).
- Never hardcode `ADMIN_API_KEY` or secrets in source files.
- Keep `README.md` and `README.ja.md` in sync when updating user-facing behavior or props.
- Ensure `npm test` and `npm run build` pass before opening a pull request.
