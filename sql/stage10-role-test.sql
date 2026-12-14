BEGIN;

SET LOCAL ROLE service_role;

DO $$
DECLARE
    result jsonb;
BEGIN
    result := public.restore_stage10_note(
        '8a9e5e48-f9d9-4829-ab85-a848da1f1489',
        '8f96ac25-dc2b-4d53-9626-9baaf7605a52'
    );

    IF result->>'restored' IS DISTINCT FROM 'true'
    THEN
        RAISE EXCEPTION 'Service role recovery failed';
    END IF;

    IF result->>'id' IS DISTINCT FROM
        '8f96ac25-dc2b-4d53-9626-9baaf7605a52'
    THEN
        RAISE EXCEPTION 'Restored ID mismatch';
    END IF;

    IF result->>'contentSha256' IS DISTINCT FROM
        'e6af4240a4a178e19a8122340fea4c195efcf90b2c166d7509eabac075e96d43'
    THEN
        RAISE EXCEPTION 'Restored hash mismatch';
    END IF;
END $$;

SELECT 'PASS: service role recovery' AS result;

ROLLBACK;
