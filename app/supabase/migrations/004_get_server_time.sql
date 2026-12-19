-- Expose server timestamp so Admin and User dashboards stay synchronized
-- even when devices have different local system clocks.
create or replace function public.get_server_time()
returns timestamptz
language sql
stable
as $$
  select now();
$$;

grant execute on function public.get_server_time() to anon, authenticated;
