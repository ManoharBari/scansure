# ScanSure

**ScanSure** is an OCR-based preliminary screening assistant for Indian pre-packaged food labels under the **Legal Metrology Act, 2009** and the **Legal Metrology (Packaged Commodities) Rules, 2011**.

> **Disclaimer:** ScanSure is an assistance tool only. It never provides legal certification.

---

## Setup Guide

### 1. Create a Supabase Project
1. Sign in to [Supabase](https://supabase.com) and click **New project**.
2. Choose an organization, enter a project name (e.g. `scansure`), set a strong database password, and select a region.
3. Wait for the project to finish provisioning.

### 2. Run the Database Migration
1. In your Supabase project dashboard, open **SQL Editor** from the left sidebar.
2. Click **New query**.
3. Copy the entire contents of [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql) and paste it into the editor.
4. Click **Run** to create:
   - Tables: `inspections`, `label_images`, `extracted_declarations`, `reviewed_declarations`, `screening_results`
   - Indexes on `user_id` and `inspection_id`
   - Row Level Security (RLS) policies on every table
   - Private Storage bucket `label-images` with per-user folder policies
5. *(Optional for local testing)* Under **Authentication -> Providers -> Email**, you can disable **Confirm email** if you want immediate sign-in after signup without email verification.

### 3. Configure Environment Variables
1. In Supabase, go to **Project Settings -> API** and copy:
   - **Project URL**
   - **anon public** key
2. Create `.env.local` in the project root from `.env.example`:
   ```bash
   cp .env.example .env.local
   ```
3. Fill in your values:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
   ```
   > Never place `SUPABASE_SERVICE_ROLE_KEY` in client code or `NEXT_PUBLIC_*` variables.

### 4. Run Locally & Test
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000). Unauthenticated requests redirect to `/login`.

Run unit tests and production build verification:
```bash
npm test
npm run build
```

### 5. Deploy to Vercel
1. Push your repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the default Next.js framework settings (zero extra config required).
4. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Click **Deploy** and note your Vercel URL (e.g., `https://scansure.vercel.app`).
6. In Supabase, open **Authentication -> URL Configuration** and add your Vercel domain (`https://scansure.vercel.app/**` and preview URLs if needed) to **Redirect URLs** and **Site URL**.
