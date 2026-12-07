-- Grant table and sequence permissions to the authenticated role.
-- PostgreSQL checks table-level GRANTs before evaluating RLS policies.

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.inspections,
  public.label_images,
  public.extracted_declarations,
  public.reviewed_declarations,
  public.screening_results
to authenticated;

grant usage, select on all sequences in schema public to authenticated;
