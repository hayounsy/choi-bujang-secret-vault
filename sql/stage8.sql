BEGIN;

CREATE TABLE IF NOT EXISTS public.class_notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.instructor_members (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id)
);

ALTER TABLE public.class_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instructor_members ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.class_notices FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.instructor_members FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.class_notices TO service_role;

GRANT SELECT
ON public.instructor_members TO service_role;

INSERT INTO public.class_notices (id, title, content)
VALUES (
    '80000000-0000-4000-8000-000000000001',
    'Sample Class Notice',
    'Stage 8 synthetic notice'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;

SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('notes', 'class_notices', 'instructor_members');
