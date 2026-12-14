BEGIN;

DO $$
DECLARE
    target_id uuid :=
        '8f96ac25-dc2b-4d53-9626-9baaf7605a52';

    target_owner uuid :=
        '8a9e5e48-f9d9-4829-ab85-a848da1f1489';

    expected_hash text :=
        'e6af4240a4a178e19a8122340fea4c195efcf90b2c166d7509eabac075e96d43';

    other_before jsonb;
    other_after jsonb;
    result jsonb;
    audit_before bigint;
    audit_after bigint;

BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.notes
        WHERE id = target_id
        AND owner_id = target_owner
        AND encode(sha256(convert_to(content,'UTF8')),'hex')
            = expected_hash
    ) THEN
        RAISE EXCEPTION 'Initial note verification failed';
    END IF;

    SELECT jsonb_agg(to_jsonb(n) ORDER BY n.id)
    INTO other_before
    FROM public.notes n
    WHERE id <> target_id;

    SELECT count(*) INTO audit_before
    FROM public.note_recovery_audit;

    -- Test 1: Modified note recovery
    UPDATE public.notes
    SET content = 'STAGE10_SYNTHETIC_TAMPER'
    WHERE id = target_id
    AND owner_id = target_owner;

    result := public.restore_stage10_note(
        target_owner,target_id
    );

    IF result->>'restored' IS DISTINCT FROM 'true'
    OR NOT EXISTS (
        SELECT 1 FROM public.notes
        WHERE id = target_id
        AND owner_id = target_owner
        AND encode(sha256(convert_to(content,'UTF8')),'hex')
            = expected_hash
    ) THEN
        RAISE EXCEPTION 'Modified note recovery failed';
    END IF;

    RAISE NOTICE 'PASS: modified note recovery';

    -- Test 2: Deleted note recovery
    DELETE FROM public.notes
    WHERE id = target_id
    AND owner_id = target_owner;

    result := public.restore_stage10_note(
        target_owner,target_id
    );

    IF result->>'restored' IS DISTINCT FROM 'true'
    OR NOT EXISTS (
        SELECT 1 FROM public.notes
        WHERE id = target_id
        AND owner_id = target_owner
        AND encode(sha256(convert_to(content,'UTF8')),'hex')
            = expected_hash
    ) THEN
        RAISE EXCEPTION 'Deleted note recovery failed';
    END IF;

    RAISE NOTICE 'PASS: deleted note recovery';

    -- Test 3: Other notes unchanged
    SELECT jsonb_agg(to_jsonb(n) ORDER BY n.id)
    INTO other_after
    FROM public.notes n
    WHERE id <> target_id;

    IF other_before IS DISTINCT FROM other_after THEN
        RAISE EXCEPTION 'Other notes changed';
    END IF;

    RAISE NOTICE 'PASS: other notes preserved';

    -- Test 4: Recovery audit
    SELECT count(*) INTO audit_after
    FROM public.note_recovery_audit;

    IF audit_after <> audit_before + 2 THEN
        RAISE EXCEPTION 'Audit verification failed';
    END IF;

    RAISE NOTICE 'PASS: recovery audit recorded';

END $$;

SELECT 'PASS: all four recovery assertions' AS result;

ROLLBACK;
