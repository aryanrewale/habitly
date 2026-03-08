# Habitly Deployment Guide

## Recommended setup

Use one Node web service for both frontend and backend.

- App host: Render or Railway
- Persistent storage: mount a disk/volume for the `data` folder
- Domain: optional custom domain after first deploy

## Why this setup

Habitly writes user data to local JSON files:

- `data/habits.json`
- `data/auth.json`

If you deploy without persistent storage, user data can disappear on restart/redeploy.

## Required environment variables

- `NODE_ENV=production`
- `PORT` set by the host automatically
- `DATA_DIR` path to mounted persistent storage, example `/var/data/habitly`
- `GOOGLE_GEMINI_API_KEY` if you want AI chatbot enabled
- `GOOGLE_GEMINI_MODEL=gemini-1.5-flash` optional

## Render example

1. Push this repo to GitHub.
2. Create a new Web Service on Render.
3. Build command: `npm install`
4. Start command: `npm start`
5. Add a persistent disk.
6. Mount path example: `/var/data/habitly`
7. Add env var: `DATA_DIR=/var/data/habitly`
8. Add env var: `NODE_ENV=production`
9. Add env var: `GOOGLE_GEMINI_API_KEY=your_real_key`

## Railway example

1. Push this repo to GitHub.
2. Create a new project from the repo.
3. Railway will detect Node automatically.
4. Add a volume.
5. Set `DATA_DIR` to the mounted volume path.
6. Set `NODE_ENV=production`
7. Set `GOOGLE_GEMINI_API_KEY` if needed

## Important notes

- Do not keep API keys hardcoded in code.
- Do not deploy this as static hosting only.
- Do not use ephemeral filesystem hosting unless you also move data to a real database.

## Better long-term upgrade

For a proper production app, move `habits.json` and `auth.json` to MongoDB or PostgreSQL.
