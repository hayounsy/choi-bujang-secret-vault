BEGIN;

CREATE OR REPLACE FUNCTION public.restore_stage10_note(
    p_owner uuid,
    p_note uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    b public.note_recovery_backup%ROWTYPE;
    restored public.notes%ROWTYPE;
BEGIN
    IF p_note IS DISTINCT FROM
        '8f96ac25-dc2b-4d53-9626-9baaf7605a52'::uuid
    OR p_owner IS DISTINCT FROM
        '8a9e5e48-f9d9-4829-ab85-a848da1f1489'::uuid
    THEN
        RAISE EXCEPTION 'Recovery scope denied';
    END IF;

    SELECT * INTO b
    FROM public.note_recovery_backup
    WHERE id = p_note
    AND owner_id = p_owner;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Backup not found';
    END IF;

    IF b.content_sha256 IS DISTINCT FROM
        'e6af4240a4a178e19a8122340fea4c195efcf90b2c166d7509eabac075e96d43'
    OR b.content_sha256 IS DISTINCT FROM
        encode(sha256(convert_to(b.content,'UTF8')),'hex')
    OR b.record_sha256 IS DISTINCT FROM
        encode(sha256(convert_to(
            jsonb_build_array(
                b.id,b.owner_id,b.title,b.content
            )::text,'UTF8'
        )),'hex')
    THEN
        RAISE EXCEPTION 'Backup integrity failure';
    END IF;

    INSERT INTO public.notes AS n (
        id, owner_id, title, content, created_at
    )
    VALUES (
        b.id, b.owner_id, b.title, b.content, b.created_at
    )
    ON CONFLICT (id) DO UPDATE
    SET title = EXCLUDED.title,
        content = EXCLUDED.content,
        created_at = EXCLUDED.created_at
    WHERE n.owner_id = b.owner_id
    RETURNING * INTO restored;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Owner mismatch';
    END IF;

    IF restored.id IS DISTINCT FROM b.id
    OR restored.owner_id IS DISTINCT FROM b.owner_id
    OR restored.title IS DISTINCT FROM b.title
    OR restored.created_at IS DISTINCT FROM b.created_at
    OR encode(sha256(convert_to(
        restored.content,'UTF8'
    )),'hex') IS DISTINCT FROM b.content_sha256
    THEN
        RAISE EXCEPTION 'Restore verification failed';
    END IF;

    INSERT INTO public.note_recovery_audit (
        note_id, action
    )
    VALUES (b.id, 'restore_verified');

    RETURN jsonb_build_object(
        'restored', true,
        'id', b.id,
        'contentSha256', b.content_sha256
    );
END;
$$;

REVOKE ALL ON FUNCTION public.restore_stage10_note(uuid,uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.restore_stage10_note(uuid,uuid)
TO service_role;

COMMIT;
