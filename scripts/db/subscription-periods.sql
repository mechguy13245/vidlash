-- Optional VidLash owner migration. The checkout process never runs this file.
-- A future trusted webhook worker calls record_paid_month after verifying the
-- invoice with the provider. The ordinary application login cannot activate a plan.
BEGIN;

INSERT INTO public.credit_plans (id, name, price_usd_cents, credits, sort_order)
VALUES ('creator-monthly','Starter',9900,990,10),
       ('pro-monthly','Business',49900,4990,20),
       ('studio-monthly','Enterprise',99900,9990,30)
ON CONFLICT (id) DO UPDATE SET name=excluded.name, price_usd_cents=excluded.price_usd_cents,
    credits=excluded.credits, bonus_pct=0, tag=NULL, sort_order=excluded.sort_order, active=true;
UPDATE public.credit_plans SET active=false WHERE id IN ('starter','growth','scale');

CREATE TABLE IF NOT EXISTS vidlash.subscription_periods (
  purchase_id uuid PRIMARY KEY REFERENCES public.credit_purchases(id),
  user_id text NOT NULL,
  plan_id text NOT NULL REFERENCES public.credit_plans(id),
  provider text NOT NULL,
  invoice text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CHECK (starts_at < ends_at AND ends_at <= starts_at + interval '32 days'),
  UNIQUE (provider, invoice),
  UNIQUE (user_id, starts_at)
);
ALTER TABLE vidlash.subscription_periods ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON vidlash.subscription_periods FROM PUBLIC, anon, authenticated, vidlash_app;
GRANT SELECT (user_id, plan_id, starts_at, ends_at, revoked_at) ON vidlash.subscription_periods TO vidlash_app;
DROP POLICY IF EXISTS vidlash_read_periods ON vidlash.subscription_periods;
CREATE POLICY vidlash_read_periods ON vidlash.subscription_periods
    FOR SELECT TO vidlash_app USING (true);

CREATE OR REPLACE FUNCTION vidlash.record_paid_month(
  account_id uuid, plan_key text, processor text, invoice_id text,
  amount_cents integer, currency text, begins timestamptz, ends timestamptz
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
AS $$
DECLARE
  purchase uuid;
  offer public.credit_plans%ROWTYPE;
  prior vidlash.subscription_periods%ROWTYPE;
BEGIN
  IF account_id IS NULL OR currency IS DISTINCT FROM 'USD' OR
     COALESCE(processor,'') !~ '^[a-zA-Z0-9_-]{1,50}$' OR
     COALESCE(length(trim(invoice_id)),0) NOT BETWEEN 1 AND 200 OR
     begins IS NULL OR ends IS NULL OR begins > now() OR ends <= now() OR
     ends - begins NOT BETWEEN interval '27 days' AND interval '32 days' THEN
    RAISE EXCEPTION 'Invalid or inactive invoice';
  END IF;
  SELECT * INTO offer FROM public.credit_plans WHERE id = plan_key AND active
    AND id IN ('creator-monthly','pro-monthly','studio-monthly');
  IF NOT FOUND OR offer.price_usd_cents IS DISTINCT FROM amount_cents OR offer.credits * 10 <> amount_cents THEN
    RAISE EXCEPTION 'Unknown or incorrectly priced plan';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(account_id::text));
  SELECT * INTO prior FROM vidlash.subscription_periods WHERE provider=processor AND invoice=invoice_id;
  IF FOUND THEN
    IF prior.user_id <> account_id::text OR prior.plan_id <> plan_key OR prior.starts_at <> begins OR prior.ends_at <> ends THEN
      RAISE EXCEPTION 'Conflicting invoice';
    END IF;
    RETURN prior.purchase_id;
  END IF;
  IF EXISTS (SELECT 1 FROM vidlash.subscription_periods WHERE user_id=account_id::text
      AND revoked_at IS NULL AND starts_at < ends AND ends_at > begins) THEN
    RAISE EXCEPTION 'Overlapping paid periods';
  END IF;
  INSERT INTO public.credit_purchases (user_id,plan_id,price_usd_cents,credits,status,provider,provider_ref,paid_at)
    VALUES (account_id::text,plan_key,amount_cents,offer.credits,'paid',processor,invoice_id,now())
    RETURNING id INTO purchase;
  INSERT INTO vidlash.subscription_periods (purchase_id,user_id,plan_id,provider,invoice,starts_at,ends_at)
    VALUES (purchase,account_id::text,plan_key,processor,invoice_id,begins,ends);
  INSERT INTO public.credit_ledger (user_id,delta,kind,reason,purchase_id,idempotency_key)
    VALUES (account_id::text,offer.credits,'purchase',offer.name || ' monthly credits',purchase,'paid-month:' || purchase::text);
  RETURN purchase;
END
$$;
REVOKE ALL ON FUNCTION vidlash.record_paid_month(uuid,text,text,text,integer,text,timestamptz,timestamptz)
  FROM PUBLIC, anon, authenticated, vidlash_app;
COMMIT;
