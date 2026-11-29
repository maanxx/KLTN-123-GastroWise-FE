# GastroWise Web User (`KLTN-123-GastroWise-FE`)

Next.js 14 end-user application (`http://localhost:3000` locally), communicating with Core Service, Planning Service, and AI Service exclusively through the Nginx API Gateway (`/api/v1`).

## Environment Variables

Copy `.env.example` to `.env.local` (never commit `.env.local`):

| Variable | Required | Default / Example | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_GATEWAY_URL` | Yes (staging/prod) | `http://localhost:8080/api/v1` | Browser-facing Nginx API Gateway base URL (`/api/v1`) |
| `API_GATEWAY_INTERNAL_URL` | No | Falls back to `NEXT_PUBLIC_API_GATEWAY_URL`, then `http://127.0.0.1:8080/api/v1` | Optional SSR Gateway override |
| `NEXT_PUBLIC_APP_NAME` | No | `GastroWise` | Application title |

## Local Development & Verification

```bash
npm ci
cp .env.example .env.local
npm run dev          # http://localhost:3000
npm run type-check
npm run lint
npm test             # Gateway config, ObjectId, HH:MM itinerary & token storage regression tests
npm run build
```

## Free-Tier Staging Deployment (Vercel)

1. Deploy only after Backend Gateway (`:8080` / HTTPS staging tunnel) permits the Vercel Web origin.
2. Configure `NEXT_PUBLIC_API_GATEWAY_URL=https://<STAGING_GATEWAY_HOST>/api/v1` in Vercel Project Settings -> Environment Variables.
3. Never configure MongoDB URIs, `JWT_SECRET`, `INTERNAL_SERVICE_KEY`, or direct `:3001` / `:3003` / `:5000` internal ports in Web User.

## Rollback Instructions

- **Git revert:** `git revert <commit_sha>` and push to retrigger deployment.
- **Vercel free-tier instant rollback:** Vercel Dashboard -> Deployments -> select previous healthy deployment -> **Promote to Production / Instant Rollback**.
