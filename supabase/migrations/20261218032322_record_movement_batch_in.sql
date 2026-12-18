create function public.record_movement_batch_in(p_units jsonb, p_in_on date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  unit record;
  saved_count integer := 0;
begin
  if p_in_on is null or p_in_on > (now() at time zone 'Asia/Kuala_Lumpur')::date then
    raise exception 'Enter a date in on or before today.';
  end if;
  if jsonb_typeof(p_units) is distinct from 'array' or jsonb_array_length(p_units) not between 1 and 100 then
    raise exception 'Select between 1 and 100 units to record in.';
  end if;

  for unit in
    select * from jsonb_to_recordset(p_units) as selected(file_id uuid, movement_id uuid)
    order by selected.file_id
  loop
    if not exists (select 1 from public.demo_physical_files f
      where f.id = unit.file_id and f.owner_key = (select mot_private.demo_owner_key())) then
      raise exception 'A selected unit is no longer available. Refresh and select the units again.';
    end if;

    -- Match the lock used by the movement trigger and take locks in consistent order.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(unit.file_id::text, 0));
    if unit.movement_id is null then
      insert into public.demo_file_movements (file_id, in_on)
      values (unit.file_id, p_in_on);
    else
      if exists (select 1 from public.demo_file_movements m
        where m.id = unit.movement_id and m.file_id = unit.file_id and m.in_on is null and m.out_on > p_in_on) then
        raise exception 'The date in cannot be earlier than the date out of a selected unit.';
      end if;

      update public.demo_file_movements m
      set in_on = p_in_on
      where m.id = unit.movement_id and m.file_id = unit.file_id and m.in_on is null;
      if not found then
        raise exception 'A selected checkout is no longer open. Refresh and select the units again.';
      end if;
    end if;
    saved_count := saved_count + 1;
  end loop;
  return saved_count;
end;
$$;

revoke all on function public.record_movement_batch_in(jsonb, date) from public, anon, authenticated, service_role;
grant execute on function public.record_movement_batch_in(jsonb, date) to anon;
