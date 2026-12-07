# Routes

Page UI modules live here and are imported by Next.js App Router pages under `app/`.

| File | Used by |
| --- | --- |
| `index.tsx` / `login.tsx` | `app/page.tsx`, `app/login/page.tsx` |
| `signup.tsx` | `app/signup/page.tsx` |
| `forgot-password.tsx` | `app/forgot-password/page.tsx` |
| `verify.tsx` | `app/verify/page.tsx` |

Dashboard UI lives in `src/components/dashboard/` and is mounted from `app/dashboard/page.tsx`.
