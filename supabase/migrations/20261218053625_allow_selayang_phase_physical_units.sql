alter policy demo_physical_files_create on public.demo_physical_files
  with check (
    owner_key = (select mot_private.demo_owner_key())
    and char_length(btrim(unit_no)) between 1 and 80
    and exists (
      select 1 from public.demo_projects p
      where p.owner_key = demo_physical_files.owner_key and p.id = demo_physical_files.project_id
        and (p.company_id in ('selangor-properties', 'keruan-jaya')
          or (p.company_id = 'selayang-mulia'
            and lower(btrim(p.name)) in ('phase 1', 'phase 1b', 'phase 1c', 'low cost flat and shop')))
    )
  );
