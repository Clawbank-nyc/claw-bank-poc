# Authentication (Supabase Auth)

The app uses **strict authentication**: almost every route requires a valid Supabase session. There is **no middleware bypass** when Supabase env vars are missing — the app redirects to `/auth/error`.

## What you get

| Feature | Implementation |
|--------|----------------|
| **Access + refresh tokens** | Supabase stores tokens in **httpOnly cookies** and refreshes the session automatically (`@supabase/ssr` + `getUser()` in middleware). |
| **Absolute session timeout** | Cookie `clawbank_sess_start` + `AUTH_MAX_SESSION_SECONDS` (default 7 days). Forces re-login after that wall-clock period. |
| **Email/password** | Sign up / sign in on `/auth/login`. |
| **Forgot password** | `/auth/forgot-password` → email link → `/auth/callback` → `/auth/reset-password`. |
| **Social login** | Google and GitHub via `signInWithOAuth` (enable providers in Supabase). |

## Supabase Dashboard checklist

1. **Authentication → URL configuration**
   - **Site URL**: `http://localhost:3000` (prod: your real origin).
   - **Redirect URLs** (add **every origin** users may open — OAuth uses the **browser’s current origin**, not only `NEXT_PUBLIC_APP_URL`):
     - `http://localhost:3000/auth/callback`
     - `http://127.0.0.1:3000/auth/callback` (if you use this host)
     - Production / preview: `https://yourdomain.com/auth/callback` (and wildcard patterns Supabase supports)

2. **Authentication → Providers**
   - Enable **Email** (confirm email recommended for production).
   - Enable **Google** (OAuth client ID/secret from Google Cloud Console).
   - Enable **GitHub** (OAuth app from GitHub).

3. **JWT / session (optional tightening)**
   - Shorter **JWT expiry** in Supabase = access token rotates more often; refresh token still extends the session until `AUTH_MAX_SESSION_SECONDS` forces re-auth.

## Environment variables

See root `.env.example`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `AUTH_MAX_SESSION_SECONDS` — optional; default `604800` (7 days).
- `CRON_SECRET` — **required in production** for `/api/cron/*` (Bearer token).

## Public routes (unauthenticated)

- `/auth/login`, `/auth/callback`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/error`, `/auth/sign-out`
- `GET /api/marketplace` (and HEAD/OPTIONS) — JSON listing only; the **home page `/`** requires a session so guests land on **login**, not the marketplace UI.
- `/api/cron/*` (must still pass `Authorization: Bearer <CRON_SECRET>` in production)

Everything else (including `/`, `/agents`, `/workflow`, `/api/agents`, etc.) requires a session.

## Security notes

- Never commit real `.env` values. Rotate credentials if they were exposed.
- Use the **anon** key in the browser only; service role key stays server-side only (future: Nest/Edge admin tasks).
