BEGIN;

CREATE TABLE IF NOT EXISTS public.note_recovery_backup (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    created_at timestamptz NOT NULL,
    content_sha256 text NOT NULL,
    record_sha256 text NOT NULL,
    backed_up_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.note_recovery_backup
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.note_recovery_backup
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.note_recovery_backup
TO service_role;

CREATE TABLE IF NOT EXISTS public.note_recovery_audit (
    event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    note_id uuid NOT NULL,
    action text NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.note_recovery_audit
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.note_recovery_audit
FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, SELECT ON public.note_recovery_audit
TO service_role;

INSERT INTO public.note_recovery_backup (
    id,
    owner_id,
    title,
    content,
    created_at,
    content_sha256,
    record_sha256
)
SELECT
    id,
    owner_id,
    title,
    content,
    created_at,
    encode(sha256(convert_to(content,'UTF8')),'hex'),
    encode(sha256(convert_to(
        jsonb_build_array(id,owner_id,title,content)::text,
        'UTF8'
    )),'hex')
FROM public.notes
WHERE id = '8f96ac25-dc2b-4d53-9626-9baaf7605a52'
AND owner_id = '8a9e5e48-f9d9-4829-ab85-a848da1f1489'
AND encode(sha256(convert_to(content,'UTF8')),'hex')
    = 'e6af4240a4a178e19a8122340fea4c195efcf90b2c166d7509eabac075e96d43'
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.note_recovery_backup
        WHERE id = '8f96ac25-dc2b-4d53-9626-9baaf7605a52'
        AND owner_id = '8a9e5e48-f9d9-4829-ab85-a848da1f1489'
        AND content_sha256 =
        'e6af4240a4a178e19a8122340fea4c195efcf90b2c166d7509eabac075e96d43'
        AND content_sha256 =
        encode(sha256(convert_to(content,'UTF8')),'hex')
        AND record_sha256 =
        encode(sha256(convert_to(
            jsonb_build_array(id,owner_id,title,content)::text,
            'UTF8'
        )),'hex')
    ) THEN
        RAISE EXCEPTION 'Backup verification failed';
    END IF;
END $$;

COMMIT;
