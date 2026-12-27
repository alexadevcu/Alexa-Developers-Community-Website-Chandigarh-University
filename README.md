# Alexa Developers Community (ADC) - Chandigarh University

Official web platform for the **Alexa Developers Community (ADC)** at Chandigarh University.

It serves as the central hub for events, leadership, alumni legacy, sponsorships, Core Team recruitment, and an authenticated Admin Hub for managing content, applications, and applicant communications in real time.

---

## Architecture & Tech Stack

### Frontend
- **React 19 + TypeScript + Vite 8** (`react-router-dom` v7 with lazy-loaded route chunks)
- **Tailwind CSS v4** with custom design tokens and responsive layouts
- **Framer Motion** for transitions and interactive UI states
- **Lucide React** & **react-hot-toast** for icons and notifications
- **Vercel Analytics** (`@vercel/analytics`) in production builds

### Backend, Storage & Serverless APIs
- **Supabase**
  - **PostgreSQL + RLS**: Stores events, team rosters, legacy profiles, hall of fame entries, sponsors, site settings (`core_team_hiring_open`), and Core Team applications.
  - **Supabase Auth**: Protects `/admin` via `sessionStorage`-persisted admin sessions and `<ProtectedRoute>`.
  - **Supabase Storage**: Public media buckets plus a **private `resumes` bucket** for applicant PDF/DOC/DOCX uploads (served to admins via short-lived signed URLs).
  - **Database Webhooks**: Triggers automated confirmation emails on new `core_team_applications` inserts.
- **Vercel Serverless Functions (`/api/*`)**
  - `api/drive-folder.ts`: Server-side Google Drive folder extractor using `GOOGLE_API_KEY`.
  - `api/send-confirmation.ts`: Sends an automated confirmation email via Gmail SMTP (`nodemailer`) on `INSERT` into `core_team_applications`, authenticated via `x-webhook-secret`.
  - `api/send-application-email.ts`: Sends personal emails from Admin to individual applicants via Gmail SMTP after verifying the caller's Supabase Auth JWT.
  - `api/_mailer.ts`: Shared `nodemailer` Gmail SMTP transporter and HTML escaping/validation utilities.

---

## Core Features

### 1. Public Website
- **Home (`/`)**: Hero showcase, Faculty Adviser & Mentors roster, community stats, and partner/sponsor highlights.
- **Events (`/events`, `/events/:id`, `/events/:id/highlights`)**: Upcoming and completed events, registration status, external event website links, and Google Drive / uploaded photo galleries.
- **Team (`/team`, `/team/:id`)**: Categorized current and past batch members with individual detail pages.
- **Legacy (`/legacy`) & Hall of Fame (`/hall-of-fame`)**: Chapter heritage, alumni leadership placements, and notable student achievements.
- **Core Team Recruitment (`/join`)**:
  - Dynamically reflects live hiring state (`site_settings.core_team_hiring_open`).
  - Collects applicant details (`name`, `uid`, `phone`, `email`, `year`, `degree`, multi-select `team`, `reason`) and accepts either a **private resume upload** (PDF/DOC/DOCX, max 5MB) or a Drive link.
  - Saves applications directly to Supabase `core_team_applications`, displays the recruitment WhatsApp group invite on submission, and triggers an automated confirmation email via Supabase Webhook → `/api/send-confirmation`.

### 2. Admin Hub (`/admin`)
Protected by Supabase Auth (`AdminLogin` + `ProtectedRoute`) with lazy-loaded tabs:
- **Events**: Create, edit, pin, archive, delete, and toggle registration status; lightweight list queries with on-demand full-row loading on edit, Drive gallery extraction, search/status/sort controls, and progressive card loading.
- **Team, Legacy & Hall of Fame**: Full CRUD management with search, sorting, ordering (`order_index`), and image uploads/Drive link previews.
- **Sponsors**: Manage partner logos, website URLs, and display order.
- **Applications**:
  - Toggle Core Team hiring **Open / Closed** globally.
  - Search by name/UID/phone/email/degree/team/reason, filter by team or status (`pending`, `reviewed`, `shortlisted`, `accepted`, `rejected`), and update application status inline.
  - Preview private applicant resumes via signed URLs.
  - Export filtered/all applications to CSV (with spreadsheet formula-injection sanitization).
  - Delete individual applications or bulk-delete filtered applications (automatically cleaning up uploaded resume files in storage).
  - **Send Personal Email**: Compose and send emails to any applicant directly from the club Gmail via `/api/send-application-email` using editable templates (*Interview Invite*, *Shortlisted*, *Welcome / Accepted*, or custom).

---

## Database Schema

Apply [`supabase_schema_update.sql`](./supabase_schema_update.sql) in the Supabase SQL Editor to configure the required columns, tables, RLS policies, and private `resumes` storage bucket policies:
- `events`
- `team_members`
- `legacy_members`
- `hall_of_fame`
- `sponsors`
- `site_settings`
- `core_team_applications`

---

## Local Setup & Environment Variables

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values:
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` — Supabase project credentials.
   - `VITE_WEB3FORMS_ACCESS_KEY` — Web3Forms key for the Contact modal.
   - `GOOGLE_API_KEY` — Server-side Google Drive API key (for `/api/drive-folder`).
   - `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `WEBHOOK_SECRET`, `EMAIL_FROM_NAME` — Server-only credentials in Vercel Environment Variables for automated confirmation & Admin personal emails.
3. Run locally or build for production:
   ```bash
   npm run dev
   npm run build
   ```

### Confirmation Email Webhook Setup (Supabase → Vercel)
1. Deploy to Vercel with `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `WEBHOOK_SECRET`, and optional `EMAIL_FROM_NAME` configured in **Vercel → Project Settings → Environment Variables**.
2. In **Supabase → Database → Webhooks**, create an `INSERT` webhook on `core_team_applications` pointing to `https://<your-domain>/api/send-confirmation` with headers:
   - `Content-Type: application/json`
   - `x-webhook-secret: <your WEBHOOK_SECRET>`
