insert into public.companies (id, name, display_order) values
  ('tk-wen', 'T.K.Wen Company Sdn Bhd', 5)
on conflict (id) do nothing;
