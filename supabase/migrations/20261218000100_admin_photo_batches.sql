-- Increase the authenticated per-file import ledger capacity; no data or RLS changes.
begin;
create or replace function public.admin_create_import_batch(p_id uuid,p_source_name text,p_total integer,p_eligible integer,p_skipped integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v public.import_batches;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  if p_eligible not between 1 and 30 or p_total < p_eligible+p_skipped or p_skipped < 0 then raise exception 'Invalid import counts.'; end if;
  insert into public.import_batches(id,source_name,total_files,eligible_files,skipped_personal,status)
    values(p_id,p_source_name,p_total,p_eligible,p_skipped,'processing') on conflict(id) do nothing;
  select * into v from public.import_batches where id=p_id for update;
  if v.total_files<>p_total or v.eligible_files<>p_eligible or v.skipped_personal<>p_skipped or v.source_name is distinct from p_source_name then raise exception 'Import request identity mismatch.'; end if;
  return p_id;
end; $$;

commit;
