alter table public.demo_file_movements
  drop constraint demo_file_movements_check,
  add constraint demo_file_movements_checkout_details_check check (
    (out_on is null and holder is null and purpose is null and due_on is null and in_on is not null)
    or (out_on is not null and (holder is null or char_length(btrim(holder)) between 1 and 180))
  );
