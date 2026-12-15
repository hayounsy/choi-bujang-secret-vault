BEGIN;

CREATE TABLE IF NOT EXISTS public.device_registrations (
    device_id text PRIMARY KEY
        CHECK (device_id ~ '^[0-9a-f]{16}$'),
    owner_id uuid NOT NULL,
    public_key jsonb NOT NULL,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'revoked')),
    created_at timestamptz NOT NULL DEFAULT now(),
    approved_at timestamptz,
    revoked_at timestamptz,

    CHECK (
        jsonb_typeof(public_key) = 'object'
        AND public_key @> '{"kty":"EC","crv":"P-256"}'::jsonb
        AND public_key ? 'x'
        AND public_key ? 'y'
        AND NOT (public_key ? 'd')
    ),

    CHECK (
        status <> 'approved'
        OR approved_at IS NOT NULL
    )
);

CREATE TABLE IF NOT EXISTS public.device_request_nonces (
    device_id text NOT NULL
        REFERENCES public.device_registrations(device_id),
    nonce uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (device_id, nonce)
);

CREATE INDEX IF NOT EXISTS device_registrations_owner_idx
    ON public.device_registrations(owner_id);

CREATE INDEX IF NOT EXISTS device_request_nonces_created_idx
    ON public.device_request_nonces(created_at);

ALTER TABLE public.device_registrations
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.device_request_nonces
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.device_registrations
    FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON public.device_request_nonces
    FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, INSERT
    ON public.device_registrations TO service_role;

GRANT SELECT, INSERT, DELETE
    ON public.device_request_nonces TO service_role;

COMMIT;
