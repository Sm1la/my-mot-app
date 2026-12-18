create function public.create_movement_unit(
  p_project_id uuid,
  p_block_id text,
  p_property_type text,
  p_unit_no text,
  p_in_on date,
  p_note text,
  p_allow_duplicate boolean
)
returns table (file_id uuid, movement_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Serialize concurrent submissions for the same unit before checking for duplicates.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    pg_catalog.jsonb_build_array(p_project_id, p_block_id, lower(btrim(p_unit_no)))::text, 0
  ));

  if p_allow_duplicate is not true and exists (
    select 1 from public.demo_physical_files f
    where f.owner_key = (select mot_private.demo_owner_key())
      and f.project_id = p_project_id
      and f.block_id is not distinct from p_block_id
      and lower(f.unit_no) = lower(btrim(p_unit_no))
  ) then
    raise unique_violation using message = 'This physical unit number already exists in this project or block.';
  end if;

  insert into public.demo_physical_files (project_id, block_id, property_type, unit_no)
  values (p_project_id, p_block_id, p_property_type, btrim(p_unit_no))
  returning id into file_id;

  if p_in_on is not null then
    insert into public.demo_file_movements (file_id, in_on, return_note)
    values (file_id, p_in_on, nullif(btrim(p_note), ''))
    returning id into movement_id;
  end if;

  return next;
end;
$$;

revoke all on function public.create_movement_unit(uuid, text, text, text, date, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.create_movement_unit(uuid, text, text, text, date, text, boolean) to anon;
