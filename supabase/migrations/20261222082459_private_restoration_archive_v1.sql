-- Bounded private restoration archive; not an editorial verification or release.
create table public.restoration_archive (
 id uuid primary key default gen_random_uuid(),
 slot smallint not null unique check(slot between 1 and 10),
 reference_id uuid not null references public.media_references(id) on delete restrict,
 editor_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
 original_sha256 text not null check(original_sha256 ~ '^[a-f0-9]{64}$'),
 derivative_sha256 text not null check(derivative_sha256 ~ '^[a-f0-9]{64}$'),
 original_mime text not null check(original_mime in ('image/jpeg','image/png','image/webp')),
 original_bytes integer not null check(original_bytes between 1 and 6291456),
 derivative_bytes integer not null check(derivative_bytes between 1 and 6291456),
 manifest jsonb not null check(jsonb_typeof(manifest)='object' and octet_length(manifest::text)<=12000 and coalesce(manifest->>'schema','')='cannagraph-restoration-v1' and coalesce(manifest#>>'{original,sha256}','')=original_sha256 and coalesce(manifest#>>'{derivative,sha256}','')=derivative_sha256 and coalesce(manifest#>>'{rights,category}','') in ('own','public-domain','cc0','cc-by','cc-by-sa','permission') and coalesce(manifest#>'{rights,editor_attestation}','false'::jsonb)='true'::jsonb and length(btrim(coalesce(manifest->>'creator',''))) between 1 and 200 and length(btrim(coalesce(manifest->>'source',''))) between 1 and 1000 and length(btrim(coalesce(manifest#>>'{rights,evidence}',''))) between 10 and 2000),
 created_at timestamptz not null default now(),
 unique(reference_id,original_sha256,derivative_sha256)
);
alter table public.restoration_archive enable row level security;
revoke all on public.restoration_archive from public,anon,authenticated;
grant select on public.restoration_archive to authenticated;
grant insert (id,slot,reference_id,original_sha256,derivative_sha256,original_mime,original_bytes,derivative_bytes,manifest) on public.restoration_archive to authenticated;
create policy restoration_editor_read on public.restoration_archive for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
create policy restoration_editor_reserve on public.restoration_archive for insert to authenticated with check ((select auth.uid())=editor_id and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('cannagraph-restorations-v1','cannagraph-restorations-v1',false,6291456,array['image/jpeg','image/png','image/webp']);
create policy restoration_objects_read on storage.objects for select to authenticated using (bucket_id='cannagraph-restorations-v1' and (select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb and exists(select 1 from public.restoration_archive a where storage.objects.name in (a.id::text||'/original',a.id::text||'/restored')));
create policy restoration_objects_insert on storage.objects for insert to authenticated with check (bucket_id='cannagraph-restorations-v1' and (select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb and exists(select 1 from public.restoration_archive a where a.editor_id=(select auth.uid()) and storage.objects.name in (a.id::text||'/original',a.id::text||'/restored')));
comment on table public.restoration_archive is 'Ten immutable storage reservations, two objects each, maximum 120 MiB. Manifest is editor supplied; byte verification is separate. No publication authority.';
