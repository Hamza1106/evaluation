# Venture Bazaar 2026 Jury App

Next.js 15 + Supabase. Jury scores on their phones, admin sees everything live.

## Routes
- `/`        Jury app (phones). Codes 101, 102, 103, 104, 105
- `/admin`   Admin dashboard (password = ADMIN_PASSWORD env var)

Code 105 is shared by Jury Member 5 and Jury Member 6. After the welcome screen they pick who is scoring on that phone. Both phones see the same list, so they can split the startups. Every score saves who gave it.

## Setup (about 15 minutes)

### 1. Supabase
1. supabase.com > New project (any name, pick the Singapore or Mumbai region, which are closest to Pakistan).
2. Left menu > SQL Editor > New query > paste all of `supabase/schema.sql` > Run.
3. Project Settings > API: copy the **Project URL** and the **service_role** secret key.
   The service_role key is secret. It only goes in Vercel env vars, never in code or GitHub.

### 2. Local test (optional)
```
cp .env.example .env.local     # fill in the 4 values
npm install
npm run dev
```

### 3. Vercel
1. Push this folder to a GitHub repo.
2. Vercel > Add New Project > import the repo.
3. Environment Variables (all 4):
   - SUPABASE_URL
   - SUPABASE_SERVICE_ROLE_KEY
   - ADMIN_PASSWORD
   - SESSION_SECRET  (any long random text, e.g. from https://generate-secret.vercel.app/64)
4. Deploy.

If you add or change an env var later, redeploy for it to take effect.

## Change names
`lib/data.js`
- `JUDGES`: jury names per code. Keep the `members` array on 105.
- `SECTION_E` / `SECTION_F`: startup names and members.

## How the ranking works (`lib/results.js`)
Average of all submitted scores for that startup. Ties go to the higher Executed part average, then Innovation.

## Event day checklist
1. Before the event: sign in with every code once on a test phone, submit one score, check it on /admin, then delete the test rows in Supabase > Table Editor > evaluations.
2. Share the site link + each code with each jury member.
3. When judging ends: /admin > Lock scoring > Export to Excel.

## Reset all scores
Supabase > SQL Editor: `delete from evaluations;`
