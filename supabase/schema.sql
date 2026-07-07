-- Supabase Schema for Virtual Recruiter Bot

-- Create Applicants Table
CREATE TABLE public.applicants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    cnic TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL
);

-- Create Interviews Table
CREATE TABLE public.interviews (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    applicant_id UUID NOT NULL REFERENCES public.applicants(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'completed', 'scored', 'approved', 'rejected'
    audio_url TEXT,
    transcript TEXT,
    overall_score INTEGER,
    english_proficiency INTEGER,
    vocabulary_score INTEGER,
    confidence_rating INTEGER,
    ai_summary TEXT
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.applicants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;

-- Create Policies (For this prototype, allow anon reads/writes for onboarding)
-- WARNING: In production, restrict anon access and use authenticated sessions or service roles.
CREATE POLICY "Allow public inserts to applicants" ON public.applicants FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow public select on applicants" ON public.applicants FOR SELECT TO anon USING (true);

CREATE POLICY "Allow public inserts to interviews" ON public.interviews FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow public select on interviews" ON public.interviews FOR SELECT TO anon USING (true);
CREATE POLICY "Allow public update on interviews" ON public.interviews FOR UPDATE TO anon USING (true);

-- Create Storage Bucket for Audio
INSERT INTO storage.buckets (id, name, public) VALUES ('interviews', 'interviews', true);
CREATE POLICY "Allow public uploads to interviews bucket" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'interviews');
CREATE POLICY "Allow public reads from interviews bucket" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'interviews');
