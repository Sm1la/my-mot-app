insert into public.companies (id, name, display_order) values
  ('keruan-jaya', 'Keruan Jaya Sdn Bhd', 3),
  ('sabaran', 'Sabaran (M) Sdn Bhd', 4)
on conflict (id) do nothing;
