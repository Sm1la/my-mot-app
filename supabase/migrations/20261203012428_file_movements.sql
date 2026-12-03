create table public.demo_file_movements (
  id uuid primary key default gen_random_uuid(),
  owner_key text not null default mot_private.demo_owner_key()
    references public.demo_workspaces (owner_key) on delete cascade,
  file_id uuid not null,
  company_id text not null references public.companies (id),
  project_name text not null,
  unit_label text not null,
  out_on date,
  holder text,
  purpose text,
  due_on date,
  in_on date,
  received_by text,
  return_note text,
  created_at timestamptz not null default now(),
  check ((out_on is null and holder is null and purpose is null and due_on is null and in_on is not null)
    or (out_on is not null and holder is not null and char_length(btrim(holder)) between 1 and 180)),
  check (due_on is null or due_on >= out_on),
  check (in_on is null or out_on is null or in_on >= out_on),
  check ((in_on is null and received_by is null and return_note is null)
    or (in_on is not null and received_by is not null and char_length(btrim(received_by)) between 1 and 180)),
  check (char_length(purpose) <= 500 and char_length(return_note) <= 500)
);

create index demo_file_movements_workspace_history on public.demo_file_movements (owner_key, created_at desc, id desc);
create index demo_file_movements_workspace_unit on public.demo_file_movements (owner_key, file_id);
create unique index demo_file_movements_one_open on public.demo_file_movements (file_id) where in_on is null;

-- Snapshot the unit location so its history remains readable after a move or deletion.
create function mot_private.prepare_demo_file_movement() returns trigger
language plpgsql security invoker
set search_path = ''
as $$
declare
  last_return date;
  local_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  select p.company_id, p.name, coalesce(nullif(f.unit_no, ''), f.file_ref)
  into new.company_id, new.project_name, new.unit_label
  from public.demo_files f
  join public.demo_projects p on p.id = f.project_id and p.owner_key = f.owner_key
  where f.id = new.file_id and f.owner_key = (select mot_private.demo_owner_key())
    and p.company_id in ('selangor-properties', 'selayang-mulia', 'keruan-jaya')
  for update of f;

  if not found then
    raise exception 'Choose a unit in one of the three participating companies.' using errcode = 'P0001';
  end if;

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

revoke all on function mot_private.prepare_demo_file_movement() from public, anon, authenticated;
create trigger prepare_demo_file_movement before insert on public.demo_file_movements
  for each row execute function mot_private.prepare_demo_file_movement();

alter table public.demo_file_movements enable row level security;
revoke all on public.demo_file_movements from public, anon, authenticated;
grant select (id, file_id, company_id, project_name, unit_label, out_on, holder, purpose, due_on,
  in_on, received_by, return_note, created_at)
  on public.demo_file_movements to anon;
grant insert (file_id, out_on, holder, purpose, due_on, in_on, received_by, return_note)
  on public.demo_file_movements to anon;
grant update (in_on, received_by, return_note) on public.demo_file_movements to anon;

create policy demo_file_movement_read on public.demo_file_movements for select to anon
  using (owner_key = (select mot_private.demo_owner_key()));
create policy demo_file_movement_create on public.demo_file_movements for insert to anon
  with check (owner_key = (select mot_private.demo_owner_key()));
create policy demo_file_movement_return on public.demo_file_movements for update to anon
  using (owner_key = (select mot_private.demo_owner_key()) and in_on is null)
  with check (owner_key = (select mot_private.demo_owner_key())
    and in_on <= (now() at time zone 'Asia/Kuala_Lumpur')::date);
