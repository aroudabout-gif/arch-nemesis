ALTER TABLE public.products
  ADD COLUMN gamepass_url text,
  ADD COLUMN gamepass_id bigint;

ALTER TABLE public.orders
  ADD COLUMN roblox_user_id bigint,
  ADD COLUMN roblox_username text;

ALTER TABLE public.order_items
  ADD COLUMN gamepass_id bigint,
  ADD COLUMN gamepass_url text,
  ADD COLUMN robux_price integer,
  ADD COLUMN paid_at timestamptz;

CREATE TABLE public.gamepass_claims (
  roblox_user_id bigint NOT NULL,
  gamepass_id bigint NOT NULL,
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (roblox_user_id, gamepass_id)
);
CREATE INDEX gamepass_claims_item_idx ON public.gamepass_claims(order_item_id);

GRANT SELECT ON public.gamepass_claims TO authenticated;
GRANT ALL ON public.gamepass_claims TO service_role;
ALTER TABLE public.gamepass_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "gamepass claims read staff" ON public.gamepass_claims
  FOR SELECT TO authenticated
  USING ((SELECT public.is_staff((SELECT auth.uid()))));