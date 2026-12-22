create table public.volume_atlas_accounts (
 id uuid primary key default gen_random_uuid(),
 entry_id uuid not null references public.volume_reader_entries(id) on delete restrict,
 account_key text not null,
 label text not null,
 evidence_state text not null check(evidence_state in ('attributed','disputed','research_lead')),
 terms jsonb not null check(jsonb_typeof(terms)='array' and jsonb_array_length(terms) between 1 and 4),
 evidence_note text not null,
 unique(entry_id,account_key)
);
alter table public.volume_atlas_accounts enable row level security;
revoke all on public.volume_atlas_accounts from public,anon,authenticated;
grant select on public.volume_atlas_accounts to authenticated;
create policy volume_atlas_editor_read on public.volume_atlas_accounts for select to authenticated using ((select auth.uid()) is not null and (select auth.jwt()->'app_metadata'->'cannagraph_editor')='true'::jsonb);
comment on table public.volume_atlas_accounts is 'Private manuscript-derived visual accounts, not canonical lineage assertions; separate competing accounts.';
