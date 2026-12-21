-- ===== helpers =====
create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

create type public.app_role as enum ('owner','administrator','moderator','support','customer');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, update, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
create or replace function public.is_staff(_user_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('owner','administrator','moderator','support')) $$;
create or replace function public.is_admin(_user_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('owner','administrator')) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_staff(uuid) from public, anon;
revoke execute on function public.is_admin(uuid) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function public.is_staff(uuid) to authenticated, service_role;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

create policy "roles read own or staff" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "roles insert admin" on public.user_roles for insert to authenticated
  with check ((select public.is_admin((select auth.uid()))) and (role <> 'owner' or (select public.has_role((select auth.uid()), 'owner'))));
create policy "roles update admin" on public.user_roles for update to authenticated
  using ((select public.is_admin((select auth.uid()))) and (role <> 'owner' or (select public.has_role((select auth.uid()), 'owner'))))
  with check ((select public.is_admin((select auth.uid()))) and (role <> 'owner' or (select public.has_role((select auth.uid()), 'owner'))));
create policy "roles delete admin" on public.user_roles for delete to authenticated
  using ((select public.is_admin((select auth.uid()))) and (role <> 'owner' or (select public.has_role((select auth.uid()), 'owner'))));

-- ===== profiles =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles read own or staff" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email,''), '@', 1)))
  on conflict (id) do nothing;
  if not exists (select 1 from public.user_roles where role = 'owner') then
    insert into public.user_roles (user_id, role) values (new.id, 'owner') on conflict do nothing;
  else
    insert into public.user_roles (user_id, role) values (new.id, 'customer') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ===== catalogue =====
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  short_description text not null default '',
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  currency text not null default 'USD',
  image_url text,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_id_idx on public.products (category_id);
create index products_published_idx on public.products (is_published, created_at desc);
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();
grant select on public.categories, public.products to anon;
grant select, insert, update, delete on public.categories, public.products to authenticated;
grant all on public.categories, public.products to service_role;
alter table public.categories enable row level security;
alter table public.products enable row level security;
create policy "categories public read" on public.categories for select to anon, authenticated using (true);
create policy "categories insert admin" on public.categories for insert to authenticated with check ((select public.is_admin((select auth.uid()))));
create policy "categories update admin" on public.categories for update to authenticated using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "categories delete admin" on public.categories for delete to authenticated using ((select public.is_admin((select auth.uid()))));
create policy "products anon read published" on public.products for select to anon using (is_published);
create policy "products read published or staff" on public.products for select to authenticated using (is_published or (select public.is_staff((select auth.uid()))));
create policy "products insert admin" on public.products for insert to authenticated with check ((select public.is_admin((select auth.uid()))));
create policy "products update admin" on public.products for update to authenticated using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "products delete admin" on public.products for delete to authenticated using ((select public.is_admin((select auth.uid()))));

-- private delivery configuration per product
create table public.product_delivery (
  product_id uuid primary key references public.products(id) on delete cascade,
  delivery_type text not null default 'manual' check (delivery_type in ('automatic','manual')),
  delivery_method text not null default 'instructions' check (delivery_method in ('file','license_key','instructions')),
  instructions text not null default '',
  file_path text,
  updated_at timestamptz not null default now()
);
create table public.license_keys (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  key_value text not null,
  assigned_order_item_id uuid,
  assigned_at timestamptz,
  created_at timestamptz not null default now(),
  unique (product_id, key_value)
);
create index license_keys_product_free_idx on public.license_keys (product_id) where assigned_order_item_id is null;
grant select, insert, update, delete on public.product_delivery, public.license_keys to authenticated;
grant all on public.product_delivery, public.license_keys to service_role;
alter table public.product_delivery enable row level security;
alter table public.license_keys enable row level security;
create policy "product_delivery admin all" on public.product_delivery for all to authenticated using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "license_keys admin all" on public.license_keys for all to authenticated using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));

-- ===== orders =====
create sequence public.order_number_seq start 1001;
create sequence public.ticket_number_seq start 1001;
grant usage on sequence public.order_number_seq to service_role;
grant usage on sequence public.ticket_number_seq to authenticated, service_role;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('AN-' || nextval('public.order_number_seq')::text),
  user_id uuid not null,
  customer_email text not null default '',
  status text not null default 'pending' check (status in ('pending','paid','completed','failed','refunded','cancelled')),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create trigger orders_updated before update on public.orders for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null default 1 check (quantity > 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  transaction_ref text,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  status text not null default 'initiated' check (status in ('initiated','pending','succeeded','failed','refund_requested','refunded','chargeback','verification_failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, transaction_ref)
);
create index payments_order_idx on public.payments (order_id);
create index payments_status_idx on public.payments (status, created_at desc);
create trigger payments_updated before update on public.payments for each row execute function public.set_updated_at();

create table public.digital_deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  user_id uuid not null,
  delivery_method text not null default 'instructions' check (delivery_method in ('file','license_key','instructions')),
  license_key text,
  file_path text,
  instructions text not null default '',
  status text not null default 'pending' check (status in ('pending','delivered')),
  delivered_at timestamptz,
  delivered_by uuid,
  created_at timestamptz not null default now()
);
create index deliveries_user_idx on public.digital_deliveries (user_id, created_at desc);
create index deliveries_order_idx on public.digital_deliveries (order_id);
create index deliveries_item_idx on public.digital_deliveries (order_item_id);
create index deliveries_product_idx on public.digital_deliveries (product_id);

grant select, update on public.orders, public.digital_deliveries to authenticated;
grant select on public.order_items, public.payments to authenticated;
grant all on public.orders, public.order_items, public.payments, public.digital_deliveries to service_role;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.digital_deliveries enable row level security;
create policy "orders read own or staff" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "orders update staff" on public.orders for update to authenticated
  using ((select public.is_staff((select auth.uid())))) with check ((select public.is_staff((select auth.uid()))));
create policy "order_items read own or staff" on public.order_items for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid())) or (select public.is_staff((select auth.uid()))));
create policy "payments read own or staff" on public.payments for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid())) or (select public.is_staff((select auth.uid()))));
create policy "deliveries read own delivered or staff" on public.digital_deliveries for select to authenticated
  using ((user_id = (select auth.uid()) and status = 'delivered') or (select public.is_staff((select auth.uid()))));
create policy "deliveries update staff" on public.digital_deliveries for update to authenticated
  using ((select public.is_staff((select auth.uid())))) with check ((select public.is_staff((select auth.uid()))));

-- ===== support =====
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique default ('T-' || nextval('public.ticket_number_seq')::text),
  user_id uuid not null default auth.uid(),
  subject text not null check (char_length(subject) between 3 and 200),
  category text not null default 'general' check (category in ('general','order','payment','delivery','account','technical')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','pending','resolved','closed')),
  assigned_to uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index tickets_status_idx on public.support_tickets (status, updated_at desc);
create trigger tickets_updated before update on public.support_tickets for each row execute function public.set_updated_at();
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid not null default auth.uid(),
  is_staff_reply boolean not null default false,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index messages_ticket_idx on public.support_messages (ticket_id, created_at);
grant select, insert, update on public.support_tickets to authenticated;
grant select, insert on public.support_messages to authenticated;
grant all on public.support_tickets, public.support_messages to service_role;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
create policy "tickets read own or staff" on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "tickets insert own" on public.support_tickets for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open' and assigned_to is null);
create policy "tickets update staff" on public.support_tickets for update to authenticated
  using ((select public.is_staff((select auth.uid())))) with check ((select public.is_staff((select auth.uid()))));
create policy "messages read own ticket or staff" on public.support_messages for select to authenticated
  using (ticket_id in (select id from public.support_tickets where user_id = (select auth.uid())) or (select public.is_staff((select auth.uid()))));
create policy "messages insert own ticket or staff" on public.support_messages for insert to authenticated
  with check (author_id = (select auth.uid())
    and is_staff_reply = (select public.is_staff((select auth.uid())))
    and (ticket_id in (select id from public.support_tickets where user_id = (select auth.uid())) or (select public.is_staff((select auth.uid())))));

-- ===== store settings + faq =====
create table public.store_settings (
  id boolean primary key default true check (id),
  store_name text not null default 'ARCH NEMESIS',
  logo_url text,
  announcement text not null default '',
  announcement_enabled boolean not null default false,
  hero_title text not null default 'Digital goods. Delivered without mercy.',
  hero_subtitle text not null default 'Premium software, keys and tools — verified payment, instant release.',
  about text not null default '',
  accent_color text not null default '#E33446',
  default_currency text not null default 'USD',
  support_email text not null default '',
  social_links jsonb not null default '{}'::jsonb,
  maintenance_mode boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger store_settings_updated before update on public.store_settings for each row execute function public.set_updated_at();
create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.store_settings, public.faqs to anon;
grant select, insert, update, delete on public.faqs to authenticated;
grant select, update on public.store_settings to authenticated;
grant all on public.store_settings, public.faqs to service_role;
alter table public.store_settings enable row level security;
alter table public.faqs enable row level security;
create policy "settings public read" on public.store_settings for select to anon, authenticated using (true);
create policy "settings update admin" on public.store_settings for update to authenticated using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "faqs public read" on public.faqs for select to anon, authenticated using (true);
create policy "faqs insert admin" on public.faqs for insert to authenticated with check ((select public.is_admin((select auth.uid()))));
create policy "faqs update admin" on public.faqs for update to authenticated using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "faqs delete admin" on public.faqs for delete to authenticated using ((select public.is_admin((select auth.uid()))));
insert into public.store_settings (id) values (true);

-- ===== payments config, bot, security =====
create table public.payment_settings (
  provider text primary key,
  enabled boolean not null default false,
  mode text not null default 'test' check (mode in ('test','live')),
  updated_at timestamptz not null default now()
);
create table public.bot_settings (
  id boolean primary key default true check (id),
  bot_name text not null default 'ARCH NEMESIS SECURITY BOT',
  bot_avatar_url text,
  guild_id text not null default '',
  guild_name text not null default '',
  payment_channel_id text not null default '',
  login_channel_id text not null default '',
  fraud_channel_id text not null default '',
  admin_channel_id text not null default '',
  support_channel_id text not null default '',
  authorized_role_ids text[] not null default '{}',
  last_heartbeat_at timestamptz,
  last_delivery_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.bot_settings (id) values (true);
create table public.bot_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  channel text not null check (channel in ('payment','login','fraud','admin','support')),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','delivered','failed')),
  attempts integer not null default 0,
  last_error text,
  next_attempt_at timestamptz not null default now(),
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
create index bot_events_queue_idx on public.bot_events (status, next_attempt_at);
create index bot_events_created_idx on public.bot_events (created_at desc);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  event_type text not null,
  result text not null default 'success',
  ip_address text,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_type_idx on public.audit_logs (event_type, created_at desc);
create table public.fraud_alerts (
  id uuid primary key default gen_random_uuid(),
  severity text not null check (severity in ('low','medium','high','critical')),
  reason text not null,
  user_id uuid,
  order_id uuid references public.orders(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  recommended_steps text not null default '',
  status text not null default 'open' check (status in ('open','investigating','resolved')),
  handled_by uuid,
  handled_by_discord_id text,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index fraud_alerts_status_idx on public.fraud_alerts (status, created_at desc);
create index fraud_alerts_order_idx on public.fraud_alerts (order_id);
create index fraud_alerts_user_idx on public.fraud_alerts (user_id);
create table public.admin_activity (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_discord_id text,
  action text not null,
  target_type text,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_activity_created_idx on public.admin_activity (created_at desc);
create index admin_activity_actor_idx on public.admin_activity (actor_id, created_at desc);

grant select, insert, update on public.payment_settings to authenticated;
grant select, update on public.bot_settings, public.fraud_alerts to authenticated;
grant select on public.bot_events, public.audit_logs to authenticated;
grant select, insert on public.admin_activity to authenticated;
grant all on public.payment_settings, public.bot_settings, public.bot_events, public.audit_logs, public.fraud_alerts, public.admin_activity to service_role;
alter table public.payment_settings enable row level security;
alter table public.bot_settings enable row level security;
alter table public.bot_events enable row level security;
alter table public.audit_logs enable row level security;
alter table public.fraud_alerts enable row level security;
alter table public.admin_activity enable row level security;
create policy "payment_settings read staff" on public.payment_settings for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "payment_settings insert owner" on public.payment_settings for insert to authenticated with check ((select public.has_role((select auth.uid()), 'owner')));
create policy "payment_settings update owner" on public.payment_settings for update to authenticated using ((select public.has_role((select auth.uid()), 'owner'))) with check ((select public.has_role((select auth.uid()), 'owner')));
create policy "bot_settings read staff" on public.bot_settings for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "bot_settings update owner" on public.bot_settings for update to authenticated using ((select public.has_role((select auth.uid()), 'owner'))) with check ((select public.has_role((select auth.uid()), 'owner')));
create policy "bot_events read staff" on public.bot_events for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "audit_logs read staff" on public.audit_logs for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "fraud_alerts read staff" on public.fraud_alerts for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "fraud_alerts update staff" on public.fraud_alerts for update to authenticated using ((select public.is_staff((select auth.uid())))) with check ((select public.is_staff((select auth.uid()))));
create policy "admin_activity read staff" on public.admin_activity for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "admin_activity insert staff" on public.admin_activity for insert to authenticated with check (actor_id = (select auth.uid()) and (select public.is_staff((select auth.uid()))));

-- dashboard figures, computed in SQL as the caller (RLS applies)
create or replace function public.admin_dashboard_stats() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'revenue_cents', coalesce((select sum(amount_cents) from public.payments where status = 'succeeded'), 0),
    'total_orders', (select count(*) from public.orders),
    'pending_orders', (select count(*) from public.orders where status = 'pending'),
    'completed_orders', (select count(*) from public.orders where status in ('paid','completed')),
    'failed_payments', (select count(*) from public.payments where status in ('failed','verification_failed')),
    'total_customers', (select count(*) from public.profiles),
    'total_products', (select count(*) from public.products),
    'open_alerts', (select count(*) from public.fraud_alerts where status <> 'resolved'),
    'revenue_by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'cents', c) order by d) from (
      select to_char(g.day, 'YYYY-MM-DD') as d,
             coalesce((select sum(p.amount_cents) from public.payments p where p.status = 'succeeded' and p.created_at >= g.day and p.created_at < g.day + interval '1 day'), 0) as c
      from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') as g(day)) s), '[]'::jsonb)
  ) $$;
revoke execute on function public.admin_dashboard_stats() from public, anon;
grant execute on function public.admin_dashboard_stats() to authenticated, service_role;