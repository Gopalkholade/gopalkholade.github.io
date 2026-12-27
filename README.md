# Developer Portfolio

A static, multi-page portfolio built with Astro and Tailwind CSS. At build time it reads published projects from Firebase Firestore (falling back to `src/data/projects.json` when Firestore is unavailable), streams certifications from a Google Drive JSON file, and deploys to GitHub Pages via GitHub Actions.

## Requirements

- Node.js 20 or newer
- npm
- A Firebase project with Firestore enabled (optional for local preview)

## Local development

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env` and fill in the values you need:

- `FIREBASE_SERVICE_ACCOUNT_BASE64`: base64-encoded Firebase service-account JSON (recommended), **or** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`
- `GITHUB_TOKEN` & `GITHUB_USERNAME`: used by `npm run sync:repos`
- `CERTIFICATES_DRIVE_URL`: Google Drive link to the certifications JSON used solely at build time by `npm run sync:certs` (never exposed in the deployed site)
- `SITE_URL`: deployed site origin (defaults to `https://gopalkholade.github.io`)

Alternatively, scripts also support a gitignored local `serviceAccountKey.json` file.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Astro development server |
| `npm run build` | Run `astro check` and build the static site into `dist/` |
| `npm run preview` | Preview the built site locally |
| `npm run sync:repos` | Sync public GitHub repositories into Firestore and `src/data/projects.json` |
| `npm run sync:certs` | Stream certifications JSON from `CERTIFICATES_DRIVE_URL` into `src/data/profile.json` |
| `npm run generate:resume` | Generate `public/resume.pdf`, `public/resume.md`, and `public/resume.json` |

## GitHub Actions workflow

- **Deploy Astro Static Site to GitHub Pages** (`.github/workflows/deploy.yml`): runs on pushes to `main`, manual dispatch, and weekly on a cron schedule (`0 0 * * 0`). Decodes `FIREBASE_SERVICE_ACCOUNT_BASE64`, syncs GitHub repos to Firestore, streams certifications from Drive (single source of truth), generates resume assets, builds the site, and deploys `./dist` to GitHub Pages.

Required repository secrets:

- `FIREBASE_SERVICE_ACCOUNT_BASE64`
- `GH_SYNC_TOKEN`
- `CERTIFICATES_DRIVE_URL`
