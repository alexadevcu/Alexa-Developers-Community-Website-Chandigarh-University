-- ============================================================================
-- SUPABASE SCHEMA UPDATE SCRIPT
-- Alexa Developers Community - Chandigarh University (ADC CU)
-- ============================================================================
-- Run this script in your Supabase SQL Editor (Dashboard > SQL Editor > New Query)
-- ============================================================================

-- 1. Add instagram_url and email to team_members table
ALTER TABLE team_members 
ADD COLUMN IF NOT EXISTS instagram_url TEXT,
ADD COLUMN IF NOT EXISTS email TEXT;

-- 2. Add show_external_website and event details to events table
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS show_external_website BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS why_participate TEXT,
ADD COLUMN IF NOT EXISTS eligibility TEXT,
ADD COLUMN IF NOT EXISTS rules_guidelines TEXT,
ADD COLUMN IF NOT EXISTS partnerships TEXT,
ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS venue TEXT,
ADD COLUMN IF NOT EXISTS website_url TEXT,
ADD COLUMN IF NOT EXISTS website_label TEXT;

-- 3. Create Sponsors Table for dynamic Homepage Marquee management
CREATE TABLE IF NOT EXISTS sponsors (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  logo_url TEXT NOT NULL,
  website_url TEXT,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE sponsors ENABLE ROW LEVEL SECURITY;

-- Allow public read access to sponsors
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'sponsors' AND policyname = 'Public Read Access'
  ) THEN
    CREATE POLICY "Public Read Access" ON sponsors FOR SELECT USING (true);
  END IF;
END $$;

-- Allow authenticated admin full access to sponsors
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'sponsors' AND policyname = 'Admin All Access'
  ) THEN
    CREATE POLICY "Admin All Access" ON sponsors FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

-- 4. Create Storage Bucket for Sponsors (if not existing)
INSERT INTO storage.buckets (id, name, public)
VALUES ('sponsors', 'sponsors', true)
ON CONFLICT (id) DO NOTHING;

-- Storage bucket access policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Public Access for Sponsor Logos'
  ) THEN
    CREATE POLICY "Public Access for Sponsor Logos" ON storage.objects FOR SELECT USING (bucket_id = 'sponsors');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Admin Upload for Sponsor Logos'
  ) THEN
    CREATE POLICY "Admin Upload for Sponsor Logos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'sponsors');
  END IF;
END $$;

-- 5. Seed Initial / Current Sponsors (if table is empty)
INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'Zomato', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/Zomato.png', 'https://www.zomato.com', 1
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'Zomato');

INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'GeeksforGeeks', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/GfG%20Horizontal%20Combination%20Mark%20(Light%20Mode)%402x.png', 'https://www.geeksforgeeks.org', 2
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'GeeksforGeeks');

INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'Event Eye', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/event%20eye.jpg', NULL, 3
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'Event Eye');

INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'Growbinar', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/growbinar.jpg', NULL, 4
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'Growbinar');

INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'Tamboobaba', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/Copy%20of%20TAMBOOBABA-LOGOS.png', NULL, 5
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'Tamboobaba');

INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'Partner Sponsor', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/Asset%2010%20horizontal%20logo.png', NULL, 6
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'Partner Sponsor');

INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'Community Partner', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/2.png', NULL, 7
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'Community Partner');

INSERT INTO sponsors (name, logo_url, website_url, order_index)
SELECT 'Event Sponsor', 'https://raw.githubusercontent.com/alexadevcu/Alexa-Developers-Community-Website-Chandigarh-University/main/src/assets/Sponsors/WhatsApp%20Image%202025-09-02%20at%2019.47.04_1d5320e8.jpg', NULL, 8
WHERE NOT EXISTS (SELECT 1 FROM sponsors WHERE name = 'Event Sponsor');

-- 6. Site Settings Table (for Core Team Hiring On/Off toggle)
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'site_settings' AND policyname = 'Public Read Access'
  ) THEN
    CREATE POLICY "Public Read Access" ON site_settings
      FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'site_settings' AND policyname = 'Admin All Access'
  ) THEN
    CREATE POLICY "Admin All Access" ON site_settings
      FOR ALL TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- Seed default Core Team hiring setting (open by default)
INSERT INTO site_settings (key, value)
VALUES ('core_team_hiring_open', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 7. Core Team Applications Table & RLS Policies
CREATE TABLE IF NOT EXISTS core_team_applications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT,
  uid TEXT NOT NULL,
  phone TEXT,
  email TEXT NOT NULL,
  year TEXT NOT NULL,
  degree TEXT NOT NULL,
  resume TEXT NOT NULL,
  team TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Ensure name, phone, and status columns exist if table was already created earlier
ALTER TABLE core_team_applications
ADD COLUMN IF NOT EXISTS name TEXT,
ADD COLUMN IF NOT EXISTS phone TEXT,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';

ALTER TABLE core_team_applications ENABLE ROW LEVEL SECURITY;

-- Allow public inserts ONLY when Core Team hiring is open
DROP POLICY IF EXISTS "Public Insert Access" ON core_team_applications;
CREATE POLICY "Public Insert Access" ON core_team_applications
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    COALESCE((SELECT value = 'true'::jsonb FROM public.site_settings WHERE key = 'core_team_hiring_open'), true)
  );

-- Allow authenticated admins to view, update, and delete applications
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'core_team_applications' AND policyname = 'Admin All Access'
  ) THEN
    CREATE POLICY "Admin All Access" ON core_team_applications
      FOR ALL TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- 8. Create Private Storage Bucket for Core Team Resumes
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'resumes',
  'resumes',
  false,
  5242880,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage bucket policies for resumes (private: public insert only when hiring is open, admin read/delete)
DROP POLICY IF EXISTS "Public Read for Applicant Resumes" ON storage.objects;
DROP POLICY IF EXISTS "Public Upload for Applicant Resumes" ON storage.objects;
CREATE POLICY "Public Upload for Applicant Resumes" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'resumes'
    AND COALESCE((SELECT value = 'true'::jsonb FROM public.site_settings WHERE key = 'core_team_hiring_open'), true)
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Admin Read for Applicant Resumes'
  ) THEN
    CREATE POLICY "Admin Read for Applicant Resumes" ON storage.objects
      FOR SELECT TO authenticated
      USING (bucket_id = 'resumes');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Admin Delete for Applicant Resumes'
  ) THEN
    CREATE POLICY "Admin Delete for Applicant Resumes" ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'resumes');
  END IF;
END $$;

-- Optional: Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
