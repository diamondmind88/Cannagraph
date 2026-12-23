-- Frozen private reader edition. Not an approval or canonical record.
create table public.volume_reader_entries (
 id uuid primary key default gen_random_uuid(),
 edition text not null default 'legacy-v1' check(length(btrim(edition))>0),
 entry_no integer not null check(entry_no between 1 and 1000),
 chapter text not null check(length(btrim(chapter))>0),
 title text not null check(length(btrim(title))>0),
 subject_id uuid not null references public.media_subjects(id) on delete restrict,
 manuscript text not null check(length(btrim(manuscript))>0),
 manuscript_sha256 text not null check(manuscript_sha256=encode(sha256(convert_to(manuscript,'UTF8')),'hex')),
 photo_priority boolean not null default false,
 created_at timestamptz not null default now(),
 unique(edition,entry_no),unique(edition,subject_id)
);
alter table public.volume_reader_entries enable row level security;
revoke all on public.volume_reader_entries from public,anon,authenticated;
grant select on public.volume_reader_entries to authenticated;
create policy volume_reader_editor_read on public.volume_reader_entries for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
comment on table public.volume_reader_entries is 'Immutable private reading edition, independent of publication manifests and approvals.';
