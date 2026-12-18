# The Goals

Live demo: https://miyalee.github.io/the-goals/

A full-stack app for exploring and comparing Australian cities by job demand, growth, and stability. Select from 48 occupations across eight cities, compare individual and shared city rankings, and explore interactive maps, market shares, demand trends, history and career-fit charts. Built with React, TypeScript and D3, backed by a Node.js / Express / PostgreSQL API on Azure with Docker and Caddy HTTPS. The source now includes all seven data-driven analysis screens; the hosted release is tracked below.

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

GitHub Pages serves the `gh-pages` branch, which holds only the built files. After committing to `main`:

```sh
# Run from the repository root; preserve the gh-pages branch history.
npm --prefix web run build
pages_release_dir=$(mktemp -d "${TMPDIR:-/tmp}/the-goals-pages.XXXXXX")
git clone --single-branch --branch gh-pages https://github.com/miyalee/the-goals.git "$pages_release_dir"
git -C "$pages_release_dir" rm -r --ignore-unmatch .
cp -R web/dist/. "$pages_release_dir/"
touch "$pages_release_dir/.nojekyll"
git -C "$pages_release_dir" add -A
git -C "$pages_release_dir" commit -m "Deploy web"
git -C "$pages_release_dir" push origin gh-pages
```

Run each step only after the previous step succeeds. GitHub Pages automatically publishes the pushed build; pushing source code to main does not currently build or deploy the frontend. Remove the temporary release directory when finished.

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
│   │   ├── charts/         # Shared D3/SVG maps, time series and comparison charts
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

Initialize an empty database from the repository root using `docker compose exec db psql -U goals -d goals -f /db/schema.sql`, then `docker compose exec db psql -U goals -d goals -f /db/import.sql`. These scripts import the included 74,496-row dataset; reruns skip existing primary keys rather than updating values.

Run `npm test` in `api/` for scoring tests. Scores are normalized across all eight cities, and household rankings use the weaker member score. The frontend now loads occupations and scores from this local API. The original production API is deployed; the new demand/share endpoints must be deployed before publishing this frontend version. Run `npm test` in `web/` with Node.js 24+ to verify ranking and summary logic.

## Container logs

All three Compose services use Docker's `json-file` logging driver with rotation: `max-size: "10m"` and `max-file: "3"`. Each container retains approximately 30 MB of stdout/stderr logs; older files are removed automatically. This limit covers Docker logs, not database storage or files written inside containers.

After pulling a logging configuration change on the server, apply it by recreating the services (a restart alone does not update logging options):

```sh
docker compose --profile server up -d db api caddy
```

This can briefly interrupt API access while containers are replaced. Named database and certificate volumes are retained. View recent API logs with `docker compose logs api --tail 100`.

## Current milestone and next work

As of 16 December 2026, the first full-stack release is live: Docker Compose runs PostgreSQL, the Node.js API and Caddy on Azure; GitHub Pages serves the frontend. The live Job stability chart and all summary rankings use the scoring API. Release: main `8e76592`, Pages `47ada62`; the Pages deployment completed successfully.

On 18 December 2026, the source gained the monthly demand and market-share endpoints and the remaining six interactive charts. Backend and frontend integration has been verified locally; this feature update is not yet deployed. Deploy the API first, verify both new endpoints, then build and publish the frontend.

Successful public-data responses cache for one day; health and errors use `no-store`. Bump `DATA_VERSION` in `web/src/api.ts` when changing the dataset or scoring rules to invalidate cached responses. Market-share labels always use all eight cities as the denominator; only selected cities are drawn and their rectangles reflow to fill the plot. History shows one average of all twelve monthly observations per year, from 2019 to 2025. Member-colour gradients share the same demand scale across both panels; remaining rows expand when cities are filtered. Demand-trend lines use a consistent colour per city across members and a shared axis fitted to selected demand.

Australian state boundaries are bundled from public-domain Natural Earth data; [source and attribution](web/src/charts/data/README.md).

Next: add a clearly labelled default-scenario snapshot for API outages after chart acceptance. Snapshot fallback, custom CI/CD, AI chat and report export remain unimplemented.
