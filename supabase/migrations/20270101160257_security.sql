-- Helpers, triggers, Row Level Security and table privileges.

create or replace function private.role_in(p_org uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select role from public.memberships where organization_id = p_org and user_id = auth.uid()
$$;

create or replace function private.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.role_in(p_org) is not null
$$;

create or replace function private.has_role(p_org uuid, p_roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(p_org)::text = any(p_roles), false)
$$;

create or replace function private.shares_org(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships a join public.memberships b using (organization_id)
    where a.user_id = auth.uid() and b.user_id = p_user
  )
$$;

create or replace function private.require_role(p_org uuid, p_roles text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if not private.has_role(p_org, p_roles) then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

create or replace function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create or replace function private.keep_organization() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'organization_immutable' using errcode = '42501';
  end if;
  return new;
end $$;

-- A unit cannot be relabelled once stock, orders or batches were recorded in it.
create or replace function private.lock_unit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.unit is distinct from old.unit and (
    exists (select 1 from public.inventory_movements where product_id = old.id)
    or exists (select 1 from public.order_items where product_id = old.id)
    or exists (select 1 from public.production_batches where product_id = old.id)
  ) then
    raise exception 'unit_locked';
  end if;
  return new;
end $$;
create trigger lock_unit before update of unit on public.products for each row execute function private.lock_unit();

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, locale)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120),
    case when new.raw_user_meta_data->>'locale' in ('en','fr','ar') then new.raw_user_meta_data->>'locale' else 'en' end
  ) on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

do $$
declare t text;
begin
  foreach t in array array['profiles','organizations','categories','products','buyers','orders','production_batches','batch_publications','catalog_settings'] loop
    execute format('create trigger touch_%1$s before update on public.%1$I for each row execute function private.touch_updated_at()', t);
  end loop;
  foreach t in array array['categories','products','product_images','buyers','buyer_notes','inventory_locations','batch_publications','batch_documents','catalog_settings','notification_preferences','notifications'] loop
    execute format('create trigger keep_org_%1$s before update on public.%1$I for each row execute function private.keep_organization()', t);
  end loop;
end $$;

-- Start from nothing: no table or function is reachable unless granted below.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema private from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.role_in(uuid), private.is_member(uuid), private.has_role(uuid, text[]),
  private.shares_org(uuid), private.require_role(uuid, text[]) to authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- Invitation token hashes are never readable by clients.
revoke select on public.invitations from authenticated;
grant select (id, organization_id, email, role, invited_by, expires_at, accepted_at, revoked_at, created_at) on public.invitations to authenticated;

create policy profiles_read on public.profiles for select to authenticated using (id = (select auth.uid()) or private.shares_org(id));
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant update (full_name, locale) on public.profiles to authenticated;

create policy org_read on public.organizations for select to authenticated using (private.is_member(id));
create policy org_update on public.organizations for update to authenticated
  using (private.has_role(id, '{owner,admin}')) with check (private.has_role(id, '{owner,admin}'));
grant update (name, industry, country, city, address, currency, locale, timezone, date_format, description, logo_path, banner_path, contact_email, contact_phone, website)
  on public.organizations to authenticated;

create policy memberships_read on public.memberships for select to authenticated using (private.is_member(organization_id));
create policy invitations_read on public.invitations for select to authenticated using (private.has_role(organization_id, '{owner,admin}'));
create policy audit_read on public.audit_logs for select to authenticated using (private.has_role(organization_id, '{owner,admin}'));

-- Every member may read operational data of their own cooperative.
do $$
declare t text;
begin
  foreach t in array array['categories','products','product_images','buyers','buyer_notes','orders','order_items','order_status_history',
    'inventory_locations','inventory_movements','stock_levels','production_batches','batch_events','order_batch_links',
    'batch_publications','batch_documents','catalog_settings','quote_requests','quote_request_items'] loop
    execute format('create policy %1$s_read on public.%1$I for select to authenticated using (private.is_member(organization_id))', t);
  end loop;
end $$;

-- Direct writes, by role. Everything not listed here is written only through RPC functions.
do $$
declare
  spec record;
begin
  for spec in select * from (values
    ('categories', '{owner,admin,sales}', 'insert,update,delete'),
    ('products', '{owner,admin,sales}', 'insert,update'),
    ('product_images', '{owner,admin,sales}', 'insert,update,delete'),
    ('buyers', '{owner,admin,sales}', 'insert,update,delete'),
    ('buyer_notes', '{owner,admin,sales}', 'insert,delete'),
    ('inventory_locations', '{owner,admin,inventory}', 'insert,update'),
    ('batch_publications', '{owner,admin}', 'insert,update'),
    ('batch_documents', '{owner,admin}', 'insert,update,delete'),
    ('catalog_settings', '{owner,admin}', 'insert,update')
  ) as s(tbl, roles, ops) loop
    if spec.ops like '%insert%' then
      execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (private.has_role(organization_id, %2$L))', spec.tbl, spec.roles);
      execute format('grant insert on public.%I to authenticated', spec.tbl);
    end if;
    if spec.ops like '%update%' then
      execute format('create policy %1$s_update on public.%1$I for update to authenticated using (private.has_role(organization_id, %2$L)) with check (private.has_role(organization_id, %2$L))', spec.tbl, spec.roles);
      execute format('grant update on public.%I to authenticated', spec.tbl);
    end if;
    if spec.ops like '%delete%' then
      execute format('create policy %1$s_delete on public.%1$I for delete to authenticated using (private.has_role(organization_id, %2$L))', spec.tbl, spec.roles);
      execute format('grant delete on public.%I to authenticated', spec.tbl);
    end if;
  end loop;
end $$;

-- Products referenced by orders or stock history cannot be deleted (foreign keys); owners/admins may delete unused ones.
create policy products_delete on public.products for delete to authenticated using (private.has_role(organization_id, '{owner,admin}'));
grant delete on public.products to authenticated;

create policy notifications_read on public.notifications for select to authenticated using (user_id = (select auth.uid()) and private.is_member(organization_id));
create policy notifications_mark on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (read_at) on public.notifications to authenticated;

create policy preferences_read on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy preferences_insert on public.notification_preferences for insert to authenticated with check (user_id = (select auth.uid()) and private.is_member(organization_id));
create policy preferences_update on public.notification_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.is_member(organization_id));
grant insert, update on public.notification_preferences to authenticated;
