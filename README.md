# Yankee AI Academy

The learning app at **learn.yankee-solutions.com**: 6 lines, 37 courses, 148 lessons, projects and verifiable certificates.

- Built with Vite, React and TypeScript. Accounts and progress live in Supabase.
- Hosted as a Cloudflare Worker (`yankee-academy`) that serves the built `dist/` folder.
- With no Supabase keys it runs in **preview mode**: everything works, progress is saved in the visitor's browser only, and a banner says so.

## Everyday commands

| Command | What it does |
|---|---|
| `npm install` | Install the tools (once) |
| `npm run dev` | Run locally at http://localhost:5173 |
| `npm test` | Unit tests |
| `npm run build` | Type-check and build into `dist/` |
| `npm run content` | Rebuild course data from `scripts/academy_data.py` and `content/*.json` |

## Changing courses and lessons

- Course list, lines, levels, goals: `scripts/academy_data.py` (the same data as the course map on the marketing site).
- Lesson text, key points, "Try it today" and quizzes: `content/<line>.json`.
- Then run `npm run content`, check the app, and commit. If you added or removed courses or lessons, run `supabase/seed_courses.sql` again in Supabase.

Lesson text is a first draft. Trainers should review it before launch.

## Going live (one-time setup)

### 1. Supabase (accounts and progress)
1. Create a free project at supabase.com (name it `yankee-academy`, region close to Kenya, e.g. Europe West).
2. **SQL Editor** → paste and run `supabase/schema.sql`, then `supabase/seed_courses.sql`. Both are safe to run again.
3. **Authentication → URL Configuration**:
   - Site URL: `https://learn.yankee-solutions.com`
   - Redirect URLs: `https://learn.yankee-solutions.com/**` and your `*.workers.dev` test address followed by `/**`
4. **Authentication → Providers → Email**: keep "Confirm email" on.
5. **Project Settings → API**: copy the Project URL and the `anon` `public` key. Never use the `service_role` key in this app.

### 2. Cloudflare (hosting)
1. **Workers & Pages → Create → Import a repository** → `yankee-solutions/yankee-academy`.
2. Build command `npm run build`, deploy command `npx wrangler deploy`.
3. **Settings → Variables and secrets → Build**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (both are public values), then redeploy.
4. Test on the `yankee-academy.<account>.workers.dev` address.

### If the Git import isn't set up yet

The app can also be deployed from a terminal with a Cloudflare API token (template "Edit Cloudflare Workers"):

```sh
npm run build
CLOUDFLARE_API_TOKEN=... npx wrangler deploy                     # normal
node scripts/build_embedded_worker.mjs && npx wrangler deploy -c .embedded/wrangler.jsonc   # one-file fallback
```

The fallback packs every file into the Worker script, for networks that block Cloudflare's separate asset upload. Both serve the same app with the same security headers. The test address is https://yankee-academy.jafarfaiz8.workers.dev

### 3. First admin
1. Join the Academy with your own email and confirm it.
2. In Supabase **SQL Editor** run:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'YOUR-EMAIL');
   ```
3. Sign in again. The Admin page lets you make other people trainers. Nobody can choose a role when they join; everyone starts as a learner.

### 4. Switch learn.yankee-solutions.com
Only after the test address works: in Cloudflare open the Worker → **Settings → Domains & Routes → Add custom domain** → `learn.yankee-solutions.com`. Remove the old `learn` record that points at Vercel first. Keep the old Codewords app until you're happy, then retire it.

## Security

- Every table has row-level security: learners see only their own data; trainers and admins see learners.
- Roles can only be changed by an admin (`set_role`); a trigger blocks every other route, including sign-up data.
- Certificates are issued only by `issue_certificate()`, which checks every lesson is done and a project is submitted.
- Track certificates are issued only by `issue_track_certificate()`, which checks the learner holds the certificate for every course in the track (`track_courses`, seeded by `seed_courses.sql`). Anyone can check one with `verify_track_certificate`.
- Project reviews go through `review_submission()` (trainers only).
- Anyone can check a certificate by code (`verify_certificate`), which shows name, course and date only.
- The browser rules in `public/_headers` allow scripts only from this site and connections only to Supabase.

Database tests: `supabase/tests/` holds a stub of Supabase's auth schema and 22 attack and rule checks. To run them on a local Postgres 16:

```sh
psql -f supabase/tests/stub.sql            # creates database "academy"
psql -d academy -f supabase/schema.sql
psql -d academy -f supabase/seed_courses.sql
psql -f supabase/tests/rls_test.sql        # each "expect ERROR" line must error
```

### Practical exams and answer keys

Every course has a practical exam (`exam` in `content/<line>.json`), with shared practice files in `public/practice/`. Answer keys are **not** in this public repo: they live in the Supabase `exam_keys` table, which only trainers and admins can read, and are loaded in the Trainer checklist. To change them, edit a local, git-ignored `supabase/private/exam_keys.json`, run `npm run content`, and run the generated `supabase/private/seed_exam_keys.sql` in the Supabase SQL editor.
