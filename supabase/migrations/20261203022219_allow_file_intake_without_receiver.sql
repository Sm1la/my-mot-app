alter table public.demo_file_movements
  drop constraint demo_file_movements_check3,
  add constraint demo_file_movements_return_details_check check (
    (in_on is null and received_by is null and return_note is null)
    or (in_on is not null and (received_by is null or char_length(btrim(received_by)) between 1 and 180))
  );
