# The Goals

Live demo: https://miyalee.github.io/the-goals/

A frontend demo that walks Maya (Nursing) and Alex (ICT) from setup to a shared city recommendation. React 19, CSS and Vite, built from the Figma file `DDSS`, Page 2.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
cd web
npm install
npm run dev
```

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
│   │   ├── App.jsx          # State and hash routes
│   │   ├── components/      # Setup, analysis, summaries and shared UI
│   │   ├── data.js          # Cities, members and 9 analysis steps
│   │   ├── assets.js        # Image URLs for Vite
│   │   └── styles.css
│   └── assets/             # Static chart images, icons and avatars
├── api/                    # Node.js + TypeScript backend in progress
│   ├── src/                # API routes, scoring, database pool and shared types
│   ├── db/                 # PostgreSQL schema and CSV import scripts
│   └── data/               # Job demand dataset
├── compose.yml             # Local PostgreSQL 16 service
├── .env.example            # Configuration template; .env stays local
└── docs/                   # Local learning notes and design references (ignored)
```

## Screens

- `#/setup`: Setup 1 (Maya only). "Add Another Member" adds Alex (Setup 2); the × removes Alex.
- `#/analysis/<step-id>`: the 9 analysis screens. Step ids are in `web/src/data.js`.

Charts are static images. The prompt chips, AI assistant input and "Export Final Report" are visual only.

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

Run `npm test` in `api/` for scoring tests. Scores are normalized across all eight cities, and household rankings use the weaker member score. The frontend still runs independently with static demo data; frontend integration and deployment of the business API are pending.
