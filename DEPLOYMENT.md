# Deployment Guide

This project has two separate concerns:

1. Git push hygiene
2. Hosting a frontend, backend, and an Ollama endpoint

## Why pushes fail

This repository was tracking generated and machine-local files such as:

- `.env`
- `frontend/.next`
- `backend/backend/data/history.json`

That causes at least three common problems:

- GitHub push protection can reject secrets found in `.env`
- push size becomes large because `.next` contains build caches
- noisy diffs appear on every local run

## Clean the repo before pushing

Run these commands from the repo root:

```bash
git rm -r --cached frontend/.next
git rm --cached .env
git rm --cached backend/backend/data/history.json
git add .gitignore backend/.dockerignore frontend/.dockerignore
git commit -m "Stop tracking generated files and local secrets"
```

If GitHub still rejects the push after that, the sensitive or generated files are likely already present in earlier local commits that have not been pushed yet. In that case:

- rotate any secret that was ever stored in `.env`
- rewrite the local branch history before pushing, or create a fresh clean branch/repository from the sanitized working tree

## Hosting reality for this app

The frontend and backend can be hosted on common Node-friendly platforms, but Ollama is the special part:

- Vercel is a good fit for the frontend only
- Render, Railway, Fly.io, or a VPS can run the backend
- Ollama usually needs a VPS or dedicated machine because most serverless platforms are not a good fit for running local models

The simplest reliable deployment is:

- frontend: Node host or Docker
- backend: Node host or Docker
- Postgres: managed or Docker
- Redis: managed or Docker
- Ollama: a VPS or another machine reachable from the backend through `OLLAMA_URL`

## Easiest self-hosted option

Use the production compose file:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Before starting it, set these values in `.env`:

```dotenv
FRONTEND_URL=http://your-domain-or-server-ip:3000
BACKEND_URL=http://backend:4000
NEXT_PUBLIC_BACKEND_URL=http://your-domain-or-server-ip:4000
OLLAMA_URL=http://host.docker.internal:11434
DATABASE_URL=postgres://postgres:postgres@postgres:5432/ecommerce_ai_scraper
REDIS_URL=redis://redis:6379
USE_QUEUE=true
ENABLE_INLINE_WORKER=false
```

If Ollama runs on another machine, replace `OLLAMA_URL` with that reachable URL.

## Split-host deployment

If you want the frontend and backend on separate platforms:

- deploy the frontend with `frontend/`
- deploy the backend with `backend/`
- point frontend `BACKEND_URL` and `NEXT_PUBLIC_BACKEND_URL` at the backend
- point backend `FRONTEND_URL` at the frontend
- keep `OLLAMA_URL`, `DATABASE_URL`, and `REDIS_URL` configured on the backend host

## Minimal backend-only mode

If you do not want Redis and a worker at first, you can simplify deployment:

```dotenv
USE_QUEUE=false
ENABLE_INLINE_WORKER=false
```

With that setup:

- the backend processes requests directly
- Redis and the worker are not required
- Postgres remains optional because the app can fall back to the JSON history file
