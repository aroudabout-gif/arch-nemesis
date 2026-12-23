alter table public.bot_events drop constraint bot_events_status_check;
alter table public.bot_events add constraint bot_events_status_check check (status in ('pending','processing','delivered','failed'));
alter table public.bot_events
  add column claimed_until timestamptz,
  add column claimed_by text,
  add column discord_message_id text,
  add column dedupe_key text;
create unique index bot_events_dedupe_key_idx on public.bot_events (dedupe_key) where dedupe_key is not null;

alter table public.bot_settings
  add column bot_user text,
  add column bot_version text,
  add column bot_guild_count integer,
  add column bot_latency_ms integer;

create or replace function public.claim_bot_events(_limit integer, _lease_seconds integer, _worker text)
returns setof public.bot_events
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bot_events
     set status = 'failed', last_error = coalesce(last_error, 'The bot stopped while posting this alert'), claimed_until = null
   where status = 'processing' and claimed_until < now() and attempts >= 5;

  return query
  with picked as (
    select e.id
      from public.bot_events e
      cross join (select * from public.bot_settings limit 1) s
     where ((e.status = 'pending' and e.next_attempt_at <= now())
         or (e.status = 'processing' and e.claimed_until < now()))
       and (case e.channel
              when 'payment' then s.payment_channel_id
              when 'login' then s.login_channel_id
              when 'fraud' then s.fraud_channel_id
              when 'admin' then s.admin_channel_id
              when 'support' then s.support_channel_id
              else '' end) <> ''
     order by e.created_at
     limit greatest(1, least(_limit, 25))
     for update of e skip locked
  )
  update public.bot_events e
     set status = 'processing',
         claimed_until = now() + make_interval(secs => greatest(30, least(_lease_seconds, 600))),
         claimed_by = _worker,
         attempts = e.attempts + 1
    from picked
   where e.id = picked.id
  returning e.*;
end;
$$;
revoke execute on function public.claim_bot_events(integer, integer, text) from public, anon, authenticated;
grant execute on function public.claim_bot_events(integer, integer, text) to service_role;

create or replace function public.queue_order_status_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into public.bot_events (channel, event_type, payload, dedupe_key)
    values (
      'payment',
      'order.' || new.status,
      jsonb_build_object(
        'order_number', new.order_number,
        'status', new.status,
        'previous_status', old.status,
        'total_cents', new.total_cents,
        'currency', new.currency,
        'timestamp', now()
      ),
      'order:' || new.id || ':' || new.status || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint
    )
    on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.queue_order_status_event() from public, anon, authenticated;
create trigger orders_status_event after update of status on public.orders
  for each row execute function public.queue_order_status_event();