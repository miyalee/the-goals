# The Goals

Live demo: https://miyalee.github.io/the-goals/

A React + TypeScript frontend for exploring Australian job markets by occupation. Context shares member and city selections, and the Job stability screen uses live API data with interactive D3 charts. The other charts remain labelled static examples while the backend integration is being completed. The production frontend connects to the API hosted on an Azure virtual machine behind Caddy HTTPS.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
cd web
npm install
npm run dev
```

Open `http://localhost:5173`. For the interactive chart, also start the local API on port 8080 (see below). The dev server uses a fixed port to match the API CORS origin.

## Build

```sh
cd web
npm run build
npm run preview
```

Deploy the contents of `web/dist/` to any static host. Asset paths are relative.

## Deploy to GitHub Pages

GitHub Pages serves the `gh-pages` branch, which holds only the built files. After committing to `main`:

```sh
cd web
npm run build
touch dist/.nojekyll
cd dist
git init -b gh-pages
git add -A
git commit -m "Deploy"
git push -f https://github.com/miyalee/the-goals.git gh-pages
cd .. && rm -rf dist
```

## Project structure

```text
the-goals/
├── web/                    # React frontend
│   ├── index.html
│   ├── src/
│   │   ├── App.tsx          # State and hash routes
│   │   ├── components/      # Typed setup, analysis, summaries and shared UI
│   │   ├── data.ts          # Cities, member defaults and 7 analysis steps
│   │   ├── assets.ts        # Image URLs for Vite
│   │   ├── state/          # AnalysisProvider and useAnalysis
│   │   ├── hooks/          # Cancellable score requests
│   │   ├── charts/         # D3/SVG job stability scatter plot
│   │   └── styles.css
│   └── assets/             # Static chart images, icons and avatars
├── api/                    # Node.js + TypeScript backend in progress
│   ├── src/                # API routes, scoring, database pool and shared types
│   ├── db/                 # PostgreSQL schema and CSV import scripts
│   └── data/               # Job demand dataset
├── compose.yml             # PostgreSQL, API and Caddy; server profile for deployment
├── .env.example            # Configuration template; .env stays local
└── docs/                   # Local learning notes and design references (ignored)
```

## Screens

- `#/setup`: Setup 1 (Maya only). "Add Another Member" adds Alex (Setup 2); the × removes Alex.
- `#/analysis/<step-id>`: the 7 analysis screens. Step ids are in `web/src/data.ts`.

The Job stability chart is interactive and reads the scoring API. Right-hand rankings and concise comparisons use live scores and selected cities. Other chart images remain marked as static examples. The prompt chips, AI assistant input and "Export Final Report" are visual only. Selection persists while navigating, but resets on a browser refresh.

## Backend development (in progress)

Requires Node.js 24+ and a running Docker engine. From the repository root, copy `.env.example` to `.env` and set a local `DB_PASSWORD` if `.env` does not already exist. Then run:

```sh
docker compose up -d db
cd api
npm ci
npm run typecheck
npm run dev
```

The local API exposes these GET endpoints on `http://localhost:8080`:

| Endpoint | Response |
|---|---|
| `/api/health` | Process liveness (`{ "ok": true }`); does not check the database |
| `/api/cities` | Eight cities with coordinates |
| `/api/occupations` | Available occupation codes and titles |
| `/api/scores?occupations=2H,26` | Per-member city scores and household rankings for one or two occupation codes |

Initialize an empty database from the repository root using `docker compose exec db psql -U goals -d goals -f /db/schema.sql`, then `docker compose exec db psql -U goals -d goals -f /db/import.sql`. These scripts import the included 74,496-row dataset; reruns skip existing primary keys rather than updating values.

Run `npm test` in `api/` for scoring tests. Scores are normalized across all eight cities, and household rankings use the weaker member score. The frontend now loads occupations and scores from this local API. The production API is deployed; the remaining interactive charts are pending. Run `npm test` in `web/` with Node.js 24+ to verify ranking and summary logic.

## Container logs

All three Compose services use Docker's `json-file` logging driver with rotation: `max-size: "10m"` and `max-file: "3"`. Each container retains approximately 30 MB of stdout/stderr logs; older files are removed automatically. This limit covers Docker logs, not database storage or files written inside containers.

After pulling a logging configuration change on the server, apply it by recreating the services (a restart alone does not update logging options):

```sh
docker compose --profile server up -d db api caddy
```

This can briefly interrupt API access while containers are replaced. Named database and certificate volumes are retained. View recent API logs with `docker compose logs api --tail 100`.
