-- AQUAGUARD 02: FUNCTIONS, TRIGGERS, ROW LEVEL SECURITY, REALTIME
-- Run after 01_schema.sql.

---------------- helper functions ----------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not is_suspended)
$$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and not is_suspended)
$$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','tankers','tanker_requests','leak_reports',
    'flood_zones','flood_reports','flood_alerts','notifications'] loop
    execute format('create trigger touch_%1$s before update on public.%1$I
      for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Create a profile for every new sign-up. The role is ALWAYS citizen:
-- anything the browser sends about roles is ignored.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id,
          left(coalesce(new.raw_user_meta_data->>'full_name', ''), 100),
          left(coalesce(new.raw_user_meta_data->>'phone', ''), 30));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

---------------- business rules ----------------
-- Keep request timestamps and tanker availability consistent.
create or replace function public.before_request_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.status in ('delivered','cancelled') and new.status <> old.status then
    raise exception 'A % request cannot be changed', old.status;
  end if;
  if new.status <> old.status and new.status in ('assigned','on_the_way','delivered') and new.tanker_id is null then
    raise exception 'Assign a tanker first';
  end if;
  if new.status = 'delivered' and old.status <> 'delivered' then new.delivered_at = now(); end if;
  return new;
end $$;
create trigger request_rules before update on public.tanker_requests
  for each row execute function public.before_request_update();

create or replace function public.after_request_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.tanker_id is not null
     and (old.tanker_id is distinct from new.tanker_id or new.status in ('delivered','cancelled','requested')) then
    update tankers set status = 'available' where id = old.tanker_id and status <> 'maintenance';
  end if;
  if new.tanker_id is not null and new.status in ('assigned','on_the_way') then
    update tankers set status = new.status where id = new.tanker_id;
  end if;
  if old.status is distinct from new.status then
    insert into notifications (user_id, type, title, message)
    values (new.user_id, 'tanker', 'Tanker request ' || new.request_code,
            'Status changed to ' || replace(new.status, '_', ' ') || '.');
  end if;
  return new;
end $$;
create trigger request_effects after update on public.tanker_requests
  for each row execute function public.after_request_update();

create or replace function public.before_leak_update() returns trigger
language plpgsql as $$
begin
  if new.status = 'resolved' and old.status <> 'resolved' then new.resolved_at = now(); end if;
  if new.status <> 'resolved' then new.resolved_at = null; end if;
  return new;
end $$;
create trigger leak_rules before update on public.leak_reports
  for each row execute function public.before_leak_update();

create or replace function public.after_leak_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status is distinct from new.status then
    insert into notifications (user_id, type, title, message)
    values (new.user_id, 'leak', 'Complaint ' || new.report_code,
            'Status changed to ' || replace(new.status, '_', ' ') || '.');
  end if;
  return new;
end $$;
create trigger leak_effects after update on public.leak_reports
  for each row execute function public.after_leak_update();

-- A new medium/high alert notifies every active user.
create or replace function public.after_alert_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_active and new.risk_level <> 'low' then
    insert into notifications (user_id, type, title, message)
    select id, 'flood',
           case when new.is_simulated then '[SIMULATED] ' else '' end || new.title, new.message
    from profiles where not is_suspended;
  end if;
  return new;
end $$;
create trigger alert_fanout after insert on public.flood_alerts
  for each row execute function public.after_alert_insert();

---------------- actions called from the app (RPC) ----------------
create or replace function public.cancel_request(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update tanker_requests set status = 'cancelled'
  where id = p_request and user_id = auth.uid() and status in ('requested','assigned');
  if not found then raise exception 'This request can no longer be cancelled'; end if;
end $$;

create or replace function public.driver_update_location(p_tanker uuid, p_lat double precision, p_lng double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  update tankers set lat = p_lat, lng = p_lng, location_source = 'gps', location_updated_at = now()
  where id = p_tanker and driver_id = auth.uid() and is_active_user()
    and exists (select 1 from profiles where id = auth.uid() and role = 'driver');
  if not found then raise exception 'You are not the driver of this tanker'; end if;
end $$;

create or replace function public.driver_update_status(p_request uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('on_the_way','delivered') then raise exception 'Invalid status'; end if;
  update tanker_requests r set status = p_status
  from tankers t, profiles p
  where r.id = p_request and t.id = r.tanker_id and t.driver_id = auth.uid()
    and p.id = auth.uid() and p.role = 'driver' and not p.is_suspended
    and ((p_status = 'on_the_way' and r.status = 'assigned')
      or (p_status = 'delivered' and r.status = 'on_the_way'));
  if not found then raise exception 'Update not allowed for this delivery'; end if;
end $$;

create or replace function public.admin_set_user(p_user uuid, p_role text, p_suspended boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own role or suspension'; end if;
  update profiles set role = p_role, is_suspended = p_suspended where id = p_user;
  if p_role <> 'driver' or p_suspended then
    update tankers set driver_id = null where driver_id = p_user;
  end if;
end $$;

-- p_user null = send to everyone
create or replace function public.admin_send_notification(p_user uuid, p_type text, p_title text, p_message text)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  insert into notifications (user_id, type, title, message)
  select id, p_type, p_title, p_message from profiles
  where (p_user is null or id = p_user) and not is_suspended;
  get diagnostics n = row_count;
  return n;
end $$;

---------------- safe public data (no names, phones or descriptions) ----------------
create or replace function public.public_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'tankers', (select count(*) from tankers),
    'available', (select count(*) from tankers where status = 'available'),
    'delivered', (select count(*) from tanker_requests where status = 'delivered'),
    'leaks', (select count(*) from leak_reports),
    'resolved', (select count(*) from leak_reports where status = 'resolved'),
    'alerts', (select count(*) from flood_alerts where is_active),
    'streets', (select count(*) from flood_zones where is_active))
$$;

create or replace function public.public_tankers()
returns table (id uuid, code text, capacity_litres int, status text, lat double precision,
  lng double precision, location_source text, location_updated_at timestamptz, is_demo boolean)
language sql stable security definer set search_path = public as $$
  select id, code, capacity_litres, status, lat, lng, location_source, location_updated_at, is_demo
  from tankers
$$;

-- Locations are rounded to about 100 m to protect reporters.
create or replace function public.public_leak_points()
returns table (id uuid, category text, status text, area text, lat numeric, lng numeric, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select id, category, status, area, round(lat::numeric, 3), round(lng::numeric, 3), created_at
  from leak_reports where status <> 'resolved'
  order by created_at desc limit 300
$$;

create or replace function public.public_flood_points()
returns table (id uuid, zone_id uuid, street text, area text, water_depth text, status text,
  lat numeric, lng numeric, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select id, zone_id, street, area, water_depth, status,
         round(lat::numeric, 3), round(lng::numeric, 3), created_at
  from flood_reports
  where status in ('pending','verified') and created_at > now() - interval '6 hours'
  order by created_at desc limit 300
$$;

---------------- row level security ----------------
alter table public.profiles        enable row level security;
alter table public.tankers         enable row level security;
alter table public.tanker_requests enable row level security;
alter table public.leak_reports    enable row level security;
alter table public.flood_zones     enable row level security;
alter table public.flood_reports   enable row level security;
alter table public.flood_alerts    enable row level security;
alter table public.notifications   enable row level security;

create policy "read own or admin" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- Users may edit ONLY name and phone. role/is_suspended change via admin_set_user().
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create policy "signed-in read" on public.tankers for select to authenticated using (true);
create policy "admin insert" on public.tankers for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.tankers for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.tankers for delete to authenticated using (public.is_admin());

create policy "read own, assigned driver or admin" on public.tanker_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.tankers t where t.id = tanker_id and t.driver_id = auth.uid()));
create policy "create own" on public.tanker_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'requested' and delivered_at is null and tanker_id is null
    and public.is_active_user());
create policy "admin update" on public.tanker_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "read own or admin" on public.leak_reports for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "create own" on public.leak_reports for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and admin_note = ''
    and resolved_at is null and public.is_active_user());
create policy "admin update" on public.leak_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.leak_reports for delete to authenticated using (public.is_admin());

create policy "public read active" on public.flood_zones for select to anon, authenticated
  using (is_active or public.is_admin());
create policy "admin insert" on public.flood_zones for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.flood_zones for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.flood_zones for delete to authenticated using (public.is_admin());

create policy "read own or admin" on public.flood_reports for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "create own" on public.flood_reports for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and public.is_active_user());
create policy "admin update" on public.flood_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "public read" on public.flood_alerts for select to anon, authenticated using (true);
create policy "admin insert" on public.flood_alerts for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.flood_alerts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "read own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "mark own read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

-- The policy functions must be callable by anon because flood_zones uses is_admin().
revoke execute on function public.cancel_request(uuid),
  public.driver_update_location(uuid, double precision, double precision),
  public.driver_update_status(uuid, text),
  public.admin_set_user(uuid, text, boolean),
  public.admin_send_notification(uuid, text, text, text) from public, anon;
grant execute on function public.cancel_request(uuid),
  public.driver_update_location(uuid, double precision, double precision),
  public.driver_update_status(uuid, text),
  public.admin_set_user(uuid, text, boolean),
  public.admin_send_notification(uuid, text, text, text) to authenticated;

---------------- realtime (RLS still applies to what each user receives) ----------------
alter publication supabase_realtime add table
  public.notifications, public.tankers, public.tanker_requests,
  public.leak_reports, public.flood_alerts, public.flood_zones;
