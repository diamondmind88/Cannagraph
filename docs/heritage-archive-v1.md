# Heritage Archive V1 (private editorial model)

This additive migration creates three RLS-protected tables, without changing existing cultivar, claim, lineage or research tables. The model distinguishes institutional accessions, herbarium specimens, historical catalogs, catalog listings and provenance records. An archive object is not a canonical entity. A proposal may instead reference an existing legacy candidate without creating an archive object. Each evidence association references original candidate IDs and captures the SHA-256 of PostgreSQL candidate_data::text for subject, claim and source snapshots. Source IDs are not independent-document counts. Intake is an administrator-only, transactional operation; verify types, pending state, source/subject ID matching and exact subject fingerprint before inserting. Private proposal content and IDs are intentionally excluded from public source control.

The authenticated editor-only reader is /editorial-review/heritage. It has no writes. Existing candidate review notes may be recorded via the existing ledger, but are not approval of a proposal. Client grants are SELECT only; anon has no grant. The existing app_metadata authorization is enforced both by Supabase RLS and the server page. Revocation of the role in a JWT may take effect when the token expires; the page checks Auth server user metadata at each request.

## Acceptance
- Verify proposal/evidence counts and stored fingerprints against the source rows; revalidate before a later approval gate.
- Verify denied anon and non-editor reads, and no client insert/update/delete privileges.
- Review source authenticity, dates, original classifications, conflict disposition, rights and identity boundaries. No public renderer, asset release, lineage changes or publication action in this milestone.
- Future publication requires an explicitly approved fixed manifest, public visibility design, transactional preflight, audit and post-release readback. Do not apply a public read policy to these private drafts.
- V1 uses a bounded reader (100 objects, 100 proposals, 1000 evidence links); expand via pagination when needed.
