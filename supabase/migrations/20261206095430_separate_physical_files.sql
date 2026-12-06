create table public.demo_physical_files (
  id uuid primary key default gen_random_uuid(),
  owner_key text not null default mot_private.demo_owner_key()
    references public.demo_workspaces (owner_key) on delete cascade,
  project_id uuid not null,
  block_id text check (block_id in ('tower-a', 'tower-b', 'mawar', 'teratai')),
  property_type text check (
    property_type is null or (property_type in ('flat', 'shop') and coalesce(block_id in ('mawar', 'teratai'), false))
  ),
  unit_no text not null,
  foreign key (owner_key, project_id) references public.demo_projects (owner_key, id)
);

create index demo_physical_files_project_idx on public.demo_physical_files (owner_key, project_id, unit_no, id);

alter table public.demo_physical_files enable row level security;
revoke all on public.demo_physical_files from public, anon, authenticated;
grant select (id, owner_key, project_id, block_id, property_type, unit_no) on public.demo_physical_files to anon;
grant insert (project_id, block_id, property_type, unit_no) on public.demo_physical_files to anon;

create policy demo_physical_files_read on public.demo_physical_files for select to anon
  using (owner_key = (select mot_private.demo_owner_key()));

create policy demo_physical_files_create on public.demo_physical_files for insert to anon
  with check (
    owner_key = (select mot_private.demo_owner_key())
    and char_length(btrim(unit_no)) between 1 and 80
    and exists (
      select 1 from public.demo_projects p
      where p.owner_key = demo_physical_files.owner_key and p.id = demo_physical_files.project_id
        and (p.company_id in ('selangor-properties', 'keruan-jaya')
          or (p.company_id = 'selayang-mulia' and lower(btrim(p.name)) = 'low cost flat and shop'))
    )
  );

-- Copy the former movement roster once, keeping its IDs so existing history still resolves.
insert into public.demo_physical_files (id, owner_key, project_id, block_id, property_type, unit_no)
select f.id, f.owner_key, f.project_id, f.block_id, f.property_type,
  coalesce(nullif(f.unit_no, ''), f.file_ref, 'Unnumbered unit')
from public.demo_files f
join public.demo_projects p on p.owner_key = f.owner_key and p.id = f.project_id
where p.company_id in ('selangor-properties', 'selayang-mulia', 'keruan-jaya');

create trigger check_physical_file_project_block before insert on public.demo_physical_files
  for each row execute function mot_private.check_file_project_block();

create or replace function mot_private.prepare_demo_file_movement() returns trigger
language plpgsql security invoker
set search_path = ''
as $$
declare
  last_return date;
  local_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  select p.company_id, p.name, f.unit_no
    into new.company_id, new.project_name, new.unit_label
  from public.demo_physical_files f
  join public.demo_projects p on p.id = f.project_id and p.owner_key = f.owner_key
  where f.id = new.file_id and f.owner_key = (select mot_private.demo_owner_key());

  if not found then
    raise exception 'Choose a physical file from File movements.' using errcode = 'P0001';
  end if;

  -- Serialize first intake and checkout without granting updates on physical file records.
  perform pg_advisory_xact_lock(hashtextextended(new.file_id::text, 0));

  if new.out_on is null then
    if exists (select 1 from public.demo_file_movements where file_id = new.file_id) then
      raise exception 'This file already has a movement history. Refresh to see its current status.' using errcode = 'P0001';
    end if;
  else
    if new.in_on is not null then
      raise exception 'Record the return separately.' using errcode = 'P0001';
    end if;
    select max(in_on) into last_return from public.demo_file_movements where file_id = new.file_id;
    if new.out_on < last_return then
      raise exception 'The date out cannot be earlier than the last date in.' using errcode = 'P0001';
    end if;
  end if;

  if coalesce(new.out_on, new.in_on) > local_today then
    raise exception 'The movement date cannot be in the future.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
