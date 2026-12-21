create policy "product buckets admin read" on storage.objects for select to authenticated
  using (bucket_id in ('product-images','product-files') and (select public.is_admin((select auth.uid()))));
create policy "product buckets admin insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('product-images','product-files') and (select public.is_admin((select auth.uid()))));
create policy "product buckets admin update" on storage.objects for update to authenticated
  using (bucket_id in ('product-images','product-files') and (select public.is_admin((select auth.uid()))))
  with check (bucket_id in ('product-images','product-files') and (select public.is_admin((select auth.uid()))));
create policy "product buckets admin delete" on storage.objects for delete to authenticated
  using (bucket_id in ('product-images','product-files') and (select public.is_admin((select auth.uid()))));

create table public.bot_request_nonces (
  nonce text primary key,
  created_at timestamptz not null default now()
);
create index bot_request_nonces_created_idx on public.bot_request_nonces (created_at);
grant all on public.bot_request_nonces to service_role;
alter table public.bot_request_nonces enable row level security;