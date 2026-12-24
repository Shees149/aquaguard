# AquaGuard: setup from zero

**Terminal** below means the VS Code terminal (menu *Terminal → New Terminal*) unless a step says otherwise.
**SQL Editor** means the SQL Editor page inside your Supabase project (in the browser).

## Step 1 — Install Node.js
1. Go to https://nodejs.org, download the **LTS** installer and run it with the default options.
2. Install VS Code from https://code.visualstudio.com.
3. Open *Command Prompt* (Windows) or *Terminal* (Mac) and check:
```bash
node -v
npm -v
```
You need Node **20.19 or newer**, or **22.12 or newer**.

## Step 2 — The React + Vite project
The project is already created for you: unzip `aquaguard.zip`. **You do not need to run anything here.**
For learning, this is how an empty one is made (do it in a different folder, not inside `aquaguard`):
```bash
npm create vite@latest my-practice-app -- --template react
```

## Step 3 — Open it in VS Code
VS Code → *File → Open Folder* → choose the `aquaguard` folder (the one containing `package.json`) → open the terminal.

## Step 4 — Install the packages
```bash
npm install
```
This installs everything listed in `package.json`. To add them by hand to an empty project you would run:
```bash
npm install react-router-dom @supabase/supabase-js lucide-react recharts leaflet react-leaflet
```

## Step 5 — Folder structure (already created)
```
aquaguard/
├─ supabase/            SQL scripts 01–04
├─ public/              favicon, hosting redirect file
├─ test/                tests for the flood-risk rules
└─ src/
   ├─ assets/           illustration
   ├─ components/       reusable UI, maps, guards, weather
   ├─ context/          logged-in user (AuthContext)
   ├─ hooks/            live data, flood risk, admin actions
   ├─ layouts/          public site and dashboard frames
   ├─ pages/            one file per screen; admin/ for the admin panel
   ├─ services/         all database, storage and weather calls
   ├─ supabase/         Supabase client
   ├─ styles/           CSS
   ├─ utils/            risk rules, formatting, validation, config
   ├─ App.jsx           routes
   └─ main.jsx          entry point
```

## Step 6 — Create the Supabase project
1. Sign up at https://supabase.com.
2. *New project* → name `aquaguard`, set a database password (save it), pick the nearest region.
3. Wait until the project is ready.

## Step 7 — Copy the URL and key
In the project, open the **Connect** button (or *Project Settings → API Keys*). Copy:
- **Project URL** (`https://xxxx.supabase.co`)
- **Publishable key** (`sb_publishable_…`) or the legacy **anon** key

Never use the *secret* / *service_role* key in this app. It bypasses all security.

## Step 8 — Configure `.env`
Terminal, inside `aquaguard`:
```bash
cp .env.example .env        # Mac / Linux / PowerShell
copy .env.example .env      # Windows Command Prompt
```
Open `.env`, paste the URL and key, and change the city if you are not in Karachi.

## Step 9 — Create the database tables
SQL Editor → *New query*. Open `supabase/01_schema.sql` in VS Code, copy **everything**, paste, **Run**.
You should see *Success*. Tables: profiles, tankers, tanker_requests, leak_reports, flood_zones, flood_reports, flood_alerts, notifications.

## Step 10 — Configure authentication
1. *Authentication → Sign In / Providers → Email*: keep Email enabled, set the minimum password length to 8.
2. For a quick demo you may turn **Confirm email** off. Keep it on for real use.
3. *Authentication → URL Configuration*: set **Site URL** to `http://localhost:5173` and add these **Redirect URLs**:
   - `http://localhost:5173/dashboard`
   - `http://localhost:5173/reset-password`

Supabase's built-in email sender is heavily rate-limited and meant for testing. For real users configure your own SMTP.

## Step 11 — Security (RLS)
SQL Editor → new query → paste all of `supabase/02_security.sql` → **Run**.
This adds the profile-creation trigger, notifications, role checks, Row Level Security policies and Realtime.
**Run it before anyone signs up.** If you already signed up, delete that user in *Authentication → Users* and sign up again.

## Step 12 — Storage and demo data
1. Run `supabase/03_storage.sql`. It creates the private bucket `report-images` and its policies.
2. Run `supabase/04_demo_data.sql` for 5 demo tankers and 6 demo streets.

## Step 13 — Connect the frontend
Nothing more to code: `src/supabase/client.js` reads your `.env`.

## Step 14 — Run it
```bash
npm run dev
```
Open http://localhost:5173. Stop with `Ctrl + C`. Restart after editing `.env`.

### Make yourself admin
1. Sign up in the app.
2. SQL Editor (change the email):
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```
3. Refresh the app. **Administration** appears in the sidebar.

## Step 15 — Test everything
Use two browsers (or one normal and one private window): **A = admin**, **B = citizen**.

| # | Do this | Expected |
|---|---|---|
| 1 | B signs up and signs in | Citizen dashboard, no admin menu |
| 2 | B types `/admin` in the address bar | Sent back to the dashboard |
| 3 | B requests a tanker | Request ID `TR-…`, status Requested |
| 4 | A → Bookings → assign a tanker | B sees Assigned and gets a notification |
| 5 | B → Track → Run demo simulation | Marker moves, labelled SIMULATED |
| 6 | A moves it to On the way, then Delivered | Tanker becomes Available again |
| 7 | B reports a leak with a photo | Report ID `LK-…` |
| 8 | A → Complaints → Review → change status | B sees new status and note |
| 9 | B reports water on a monitored street | A sees it under Flood control |
| 10 | A verifies it, ticks Simulated rain, Run assessment & publish | Alerts marked SIMULATED; B notified |
| 11 | A sends a notification to everyone | Appears in B's bell |
| 12 | Live map filter buttons | Layers show and hide |
| 13 | Sign out, open `/dashboard` | Sent to login |

After the demo, end the simulated alerts in *Flood control*.

**Live GPS test:** sign up a third account → A → Users → set role **Driver** → A → Tankers → Edit → link the driver account. The driver opens **Driver console** on a phone and taps *Start sharing*. Phones only allow GPS on `https://` (or `localhost`), so do this after deploying (step 17). Keep the screen on.

Optional check of the risk rules: `npm test`.

## Step 16 — Common errors

| Problem | Fix |
|---|---|
| `npm` is not recognized | Reinstall Node.js, then close and reopen VS Code |
| `Could not read package.json` | You are in the wrong folder; `cd` into `aquaguard` |
| "Almost there" screen | `.env` missing or wrong name; restart `npm run dev` |
| `Invalid API key` | Copy the publishable/anon key again, no spaces or quotes |
| `relation ... does not exist` | Run the SQL files in order 01 → 04 |
| `already exists` when running SQL | The script already ran. Use a new project for a clean start |
| `new row violates row-level security` | Sign in again; check the account is not suspended |
| "Could not load your profile" | User signed up before `02_security.sql`; delete and sign up again |
| `Email not confirmed` | Click the email link or turn off Confirm email |
| Email link opens the wrong page | Check Redirect URLs in step 10 |
| Image upload fails | Run `03_storage.sql`; JPG/PNG/WEBP under 5 MB |
| Screens do not update live | Check `02_security.sql` finished; refresh the page |
| Grey map | Needs internet access to openstreetmap.org |
| Weather unavailable | Needs access to api.open-meteo.com; try again later |
| Port 5173 busy | Use the address Vite prints and add it to Redirect URLs |

## Step 17 — Deploy
1. Check the production build locally:
```bash
npm run build
npm run preview
```
2. Put the code on GitHub (install Git first; create an empty repository on github.com). Terminal:
```bash
git init
git add .
git commit -m "AquaGuard"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/aquaguard.git
git push -u origin main
```
`.env` is listed in `.gitignore`, so it is not uploaded.

3. **Vercel:** https://vercel.com → *Add New → Project* → import the repository. Add all `VITE_…` variables from your `.env` under *Environment Variables* → *Deploy*.
   **Netlify** also works: build command `npm run build`, publish directory `dist`.
4. In Supabase *URL Configuration*, set Site URL to your live address and add `https://YOUR-SITE/dashboard` and `https://YOUR-SITE/reset-password`.

## Before using it for a real client
- **Automatic warnings:** alerts are published when an admin runs the assessment, and stay until re-run or ended. For unattended warnings, run the same rules on a schedule (e.g. a Supabase Edge Function).
- **Out-of-app delivery:** notifications appear inside the app only. SMS / WhatsApp / push need a paid provider.
- **Data:** replace demo streets and tankers with official data, and have local drainage engineers calibrate `src/utils/riskRules.js`.
- **Services:** Open-Meteo's free tier is non-commercial, and the public OpenStreetMap tile server is not for heavy use. Use paid plans.
- **Abuse and privacy:** add rate limiting / CAPTCHA, a privacy policy and data retention rules. Signed-in users can see tanker drivers' names and phone numbers.
- **Scale:** lists load the latest 500 rows; add pagination.
