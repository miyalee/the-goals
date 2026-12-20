# The Goals

Live demo: https://miyalee.github.io/the-goals/

A full-stack app for exploring and comparing Australian cities by job demand, growth, and stability. Select from 48 occupations across eight cities, compare individual and shared city rankings, and explore interactive maps, market shares, demand trends, history and career-fit charts. Built with React, TypeScript and D3, backed by a Node.js / Express / PostgreSQL API on Azure with Docker and Caddy HTTPS. If the API is down, the default example still loads from a saved snapshot.

## Design evolution

The Goals began as **Next Chapter**, an earlier city-analysis prototype. User research showed that the data charts and summaries were difficult to understand. This informed the redesign into The Goals, with a clearer visual hierarchy and a Quick Summary alongside each chart.

The current implementation builds on that direction with plain-language axis and metric explanations, short examples using the selected members’ actual results, and nearby tooltips for exploring individual data points. The aim is to help people understand how the data supports a city comparison.

| Next Chapter · earlier prototype | The Goals · redesigned prototype |
| --- | --- |
| ![Next Chapter prototype with a city map and recommendation panel](images/design-evolution/next-chapter.jpg) | ![The Goals redesigned prototype with a shared journey and ranked city shortlist](images/design-evolution/the-goals.jpg) |

These screenshots document the design iteration. The live app has since moved to a seven-step flow with API-driven rankings, chart explanations and interactive data exploration.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
cd web
npm install
npm run dev
```

Open `http://localhost:5173`. For the interactive charts, also start the local API on port 8080 (see below). The dev server uses a fixed port to match the API CORS origin.

## Build

```sh
cd web
npm run build
npm run preview
```

Deploy the contents of `web/dist/` to any static host. Asset paths are relative.

## Deploy to GitHub Pages

`.github/workflows/pages.yml` builds `web/` and publishes it to GitHub Pages whenever a push to `main` changes files under `web/`. It can also be run by hand from the Actions tab. The frontend tests run first, so a failing test stops the deployment. Pages uses **Settings → Pages → Source: GitHub Actions**; the `gh-pages` branch only records earlier manual releases.

To roll back, revert the commit on `main`, or re-run an earlier successful "Deploy web" run.

## Continuous integration

`.github/workflows/ci.yml` type-checks, tests and builds `api/` and `web/` on every push to `main` and every pull request. The API tests mock PostgreSQL, so no database is needed.

## When the API is unavailable

Each request times out after 8 seconds. If the API cannot be reached, times out or returns a 5xx error, the site uses API responses saved in `web/src/fallback/` and shows the date they were saved, with a Try again button. Saved data covers the default example only: Maya as Medical Practitioners and Nurses (`2H`), alone or followed by Alex as ICT Professionals (`26`). Other occupations show an error with options to retry or switch back to the default occupations. Cancelled requests and 4xx errors never use saved data.

Refresh the snapshot after changing the dataset or scoring rules, with the local API running:

```sh
cd web
node scripts/save-fallback.mjs
npm test
```

`npm test` checks that the saved files are complete and match `DATA_VERSION` in `web/src/api.ts`.

## Project structure

```text
the-goals/
├── web/                    # React frontend
│   ├── index.html
│   ├── scripts/            # save-fallback.mjs: saves the offline snapshot
│   ├── src/
│   │   ├── App.tsx          # State and hash routes
│   │   ├── components/      # Typed setup, analysis, summaries and shared UI
│   │   ├── data.ts          # Cities, member defaults and 7 analysis steps
│   │   ├── assets.ts        # Image URLs for Vite
│   │   ├── state/          # AnalysisProvider and useAnalysis
│   │   ├── hooks/          # Cancellable score requests
│   │   ├── charts/         # Shared D3/SVG maps, time series and comparison charts
│   │   ├── fallback/       # Saved API responses for the default example
│   │   └── styles.css
│   └── assets/             # Static chart images, icons and avatars
├── api/                    # Node.js + TypeScript backend
│   ├── src/                # API routes, scoring, database pool and shared types
│   ├── db/                 # PostgreSQL schema and CSV import scripts
│   └── data/               # Job demand dataset
├── .github/workflows/      # CI checks and GitHub Pages deployment
├── compose.yml             # PostgreSQL, API and Caddy; server profile for deployment
├── .env.example            # Configuration template; .env stays local
└── docs/                   # Local learning notes and design references (ignored)
```

## Screens

- `#/setup`: Setup 1 (Maya only). "Add Another Member" adds Alex (Setup 2); the × removes Alex.
- `#/analysis/<step-id>`: the 7 analysis screens. Step ids are in `web/src/data.ts`.

All seven analysis screens render interactive SVG from the API: city selection map, market-share treemaps, monthly demand lines, annual demand heatmaps, job-stability bubbles, career match and a recommendation map. Single-member career match uses grouped score bars. Rankings and summaries follow the selected members, cities and chart time windows. The prompt chips, AI assistant input and "Export Final Report" are visual only. Selection persists while navigating, but resets on a browser refresh.

## Backend development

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
| `/api/demand?occupation=2H` | 132 monthly observations per city, January 2015–December 2025 |
| `/api/market-share?occupation=2H` | Eight-city demand shares for 2015–2025 and growth from 2019 to 2025 |

Each visitor IP may make 300 requests per 15 minutes; after that the API returns `429`. Caddy is the only proxy in front of the API, so Express trusts one proxy hop to read the visitor's IP from `X-Forwarded-For`.

Initialize an empty database from the repository root using `docker compose exec db psql -U goals -d goals -f /db/schema.sql`, then `docker compose exec db psql -U goals -d goals -f /db/import.sql`. These scripts import the included 74,496-row dataset; reruns skip existing primary keys rather than updating values.

Run `npm test` in `api/` for scoring tests. Scores are normalized across all eight cities, and household rankings use the weaker member score. The frontend now loads occupations and scores from this local API. Run `npm test` in `web/` with Node.js 24+ to verify ranking and summary logic.

## Container health

The `api` service has a Docker health check that requests `/api/health` from inside the container every 30 seconds. `docker compose --profile server ps` shows `healthy` or `unhealthy`. The check does not restart the container; `restart: unless-stopped` only restarts it when the process exits.

## Container logs

All three Compose services use Docker's `json-file` logging driver with rotation: `max-size: "10m"` and `max-file: "3"`. Each container retains approximately 30 MB of stdout/stderr logs; older files are removed automatically. This limit covers Docker logs, not database storage or files written inside containers.

After pulling a logging configuration change on the server, apply it by recreating the services (a restart alone does not update logging options):

```sh
docker compose --profile server up -d db api caddy
```

This can briefly interrupt API access while containers are replaced. Named database and certificate volumes are retained. View recent API logs with `docker compose logs api --tail 100`.

## Current milestone and next work

As of 20 December 2026, the API serves all six endpoints and the site shows all seven interactive charts. Docker Compose runs PostgreSQL, the Node.js API and Caddy on Azure; GitHub Pages serves the frontend, built by GitHub Actions. The API is deployed by hand on the server: `git pull --ff-only origin main`, then `docker compose --profile server up -d --build api`.

Successful public-data responses cache for one day; health and errors use `no-store`. Bump `DATA_VERSION` in `web/src/api.ts` when changing the dataset or scoring rules to invalidate cached responses. Market-share labels always use all eight cities as the denominator; only selected cities are drawn and their rectangles reflow to fill the plot. History shows one average of all twelve monthly observations per year, from 2019 to 2025. Member-colour gradients share the same demand scale across both panels; remaining rows expand when cities are filtered. Demand-trend lines use a consistent colour per city across members and a shared axis fitted to selected demand.

Australian state boundaries are bundled from public-domain Natural Earth data; [source and attribution](web/src/charts/data/README.md).

The prompt chips, AI assistant and report export are still visual only. Automatic API deployment is not set up, because the server only accepts SSH from a fixed address.
