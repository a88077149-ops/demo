# TaskFlow — Full-Stack React + Hono on Vercel

A full-stack **Task & Project Manager** built with **React 19 + Vite + Tailwind CSS v4** on the frontend and **Hono** serverless API routes (`/api/*`) on the backend — structured so both frontend and backend deploy together as a single Vercel project.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Hono (Vercel Serverless Function at `api/index.ts`, local Node adapter in `dev-server.ts`)
- **Storage:** Zero-config automatic driver selection:
  - **Local dev:** `.data/workspace.json`
  - **Vercel (default):** `/tmp/taskflow-workspace.json` + in-memory cache (ephemeral across cold starts)
  - **Vercel (persistent, optional):** Set `KV_REST_API_URL` & `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`) for durable Redis REST persistence

## Local Development

```bash
npm install
npm run dev
```

- React + Vite runs at `http://localhost:5173` (proxying `/api/*` to port `3001`)
- Hono API runs at `http://localhost:3001/api`

## Deploy to Vercel

### Option 1: Vercel CLI

```bash
npm i -g vercel
vercel
```

### Option 2: Git Push

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in the [Vercel Dashboard](https://vercel.com/new).
3. Keep the defaults (`vercel.json` configures `npm run build`, `dist`, and `/api/*` rewrites).
4. *(Optional)* Add `KV_REST_API_URL` and `KV_REST_API_TOKEN` in **Project Settings -> Environment Variables** if you attach an Upstash Redis / Vercel KV store.

## API Endpoints

- `GET /api/health` — runtime & active storage mode
- `GET /api/projects` / `POST /api/projects` / `DELETE /api/projects/:id`
- `GET /api/tasks` (supports `?status=`, `?priority=`, `?projectId=`, `?q=`)
- `POST /api/tasks` / `PATCH /api/tasks/:id` / `DELETE /api/tasks/:id`
- `POST /api/workspace/reset` — restore seeded demo data
