BEGIN;

SET LOCAL ROLE service_role;

DO $$
BEGIN
    BEGIN
        PERFORM public.restore_stage10_note(
            'b89f3081-3fba-44de-a5c5-98551cdb527b',
            '8f96ac25-dc2b-4d53-9626-9baaf7605a52'
        );

        RAISE EXCEPTION 'Unexpected recovery success';

    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM <> 'Recovery scope denied' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        PERFORM public.restore_stage10_note(
            '8a9e5e48-f9d9-4829-ab85-a848da1f1489',
            '2585be96-ea88-469f-928b-f5d3d1023289'
        );

        RAISE EXCEPTION 'Unexpected recovery success';

    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM <> 'Recovery scope denied' THEN
            RAISE;
        END IF;
    END;
END $$;

SELECT 'PASS: wrong owner and wrong note rejected' AS result;

ROLLBACK;
