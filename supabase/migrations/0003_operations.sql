-- Transactional operations. Each function verifies the caller's role itself.

create or replace function private.next_number(p_org uuid, p_kind text, p_prefix text) returns text
language plpgsql security definer set search_path = '' as $$
declare y int := extract(year from now())::int; v int;
begin
  insert into private.org_counters as c (organization_id, kind, year, value) values (p_org, p_kind, y, 1)
  on conflict (organization_id, kind, year) do update set value = c.value + 1
  returning value into v;
  return p_prefix || '-' || y || '-' || lpad(v::text, 3, '0');
end $$;

create or replace function private.audit(p_org uuid, p_action text, p_details jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (organization_id, actor_id, action, details) values (p_org, auth.uid(), p_action, p_details)
$$;

create or replace function private.notify(p_org uuid, p_type text, p_roles text[], p_data jsonb, p_link text, p_key text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (organization_id, user_id, type, data, link, dedupe_key)
  select p_org, m.user_id, p_type, p_data, p_link, p_key
  from public.memberships m
  left join public.notification_preferences pr
    on pr.organization_id = m.organization_id and pr.user_id = m.user_id and pr.type = p_type
  where m.organization_id = p_org and m.role::text = any(p_roles) and coalesce(pr.in_app, true)
  on conflict (user_id, dedupe_key) do nothing
$$;

------------------------------------------------------------------ organizations

create or replace function public.create_organization(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_base text; v_slug text; n int := 1; v_name text := btrim(p->>'name');
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if (select count(*) from public.memberships where user_id = auth.uid() and role = 'owner') >= 10 then
    raise exception 'workspace_limit';
  end if;
  v_base := trim(both '-' from left(regexp_replace(lower(translate(v_name,
    'àâäáãéèêëíìîïóòôöõúùûüçñÀÂÄÁÃÉÈÊËÍÌÎÏÓÒÔÖÕÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9]+', '-', 'g'), 60));
  if v_base = '' then v_base := 'coop'; end if;
  v_slug := v_base;
  while exists (select 1 from public.organizations where slug = v_slug) loop
    n := n + 1; v_slug := v_base || '-' || n;
  end loop;

  insert into public.organizations (name, slug, industry, country, city, currency, locale, timezone, description, created_by)
  values (v_name, v_slug, coalesce(p->>'industry', 'other'), coalesce(p->>'country', 'MA'), nullif(p->>'city', ''),
          coalesce(p->>'currency', 'MAD'), coalesce(p->>'locale', 'fr'), coalesce(nullif(p->>'timezone', ''), 'Africa/Casablanca'),
          nullif(p->>'description', ''), auth.uid())
  returning id into v_id;
  insert into public.memberships (organization_id, user_id, role) values (v_id, auth.uid(), 'owner');
  insert into public.inventory_locations (organization_id, name, is_default) values (v_id, coalesce(nullif(p->>'location_name', ''), 'Main warehouse'), true);
  insert into public.catalog_settings (organization_id) values (v_id);
  perform private.audit(v_id, 'organization.created', jsonb_build_object('name', v_name));
  return v_id;
end $$;

------------------------------------------------------------------ team

create or replace function public.create_invitation(p_org uuid, p_email text, p_role public.member_role) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); v_email text := lower(btrim(p_email)); v_id uuid;
begin
  perform private.require_role(p_org, '{owner,admin}');
  if p_role = 'owner' and private.role_in(p_org) <> 'owner' then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'invalid_email'; end if;
  if exists (select 1 from public.memberships m join public.profiles pr on pr.id = m.user_id
             where m.organization_id = p_org and lower(pr.email) = v_email) then
    raise exception 'already_member';
  end if;
  if (select count(*) from public.invitations where organization_id = p_org and created_at > now() - interval '1 day') >= 30 then
    raise exception 'rate_limited';
  end if;
  update public.invitations set revoked_at = now()
    where organization_id = p_org and email = v_email and accepted_at is null and revoked_at is null;
  insert into public.invitations (organization_id, email, role, token_hash, invited_by)
    values (p_org, v_email, p_role, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), auth.uid())
    returning id into v_id;
  perform private.audit(p_org, 'member.invited', jsonb_build_object('email', v_email, 'role', p_role));
  perform private.notify(p_org, 'team', '{owner,admin}', jsonb_build_object('event', 'invited', 'email', v_email), '/settings/team', 'invite:' || v_id);
  return v_token;
end $$;

create or replace function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare inv public.invitations;
begin
  select * into inv from public.invitations where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform private.require_role(inv.organization_id, '{owner,admin}');
  update public.invitations set revoked_at = now() where id = p_id and accepted_at is null and revoked_at is null;
  perform private.audit(inv.organization_id, 'member.invitation_revoked', jsonb_build_object('email', inv.email));
end $$;

create or replace function public.get_invitation(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('organization_name', o.name, 'email', i.email, 'role', i.role,
    'status', case when i.accepted_at is not null then 'accepted' when i.revoked_at is not null then 'revoked'
                   when i.expires_at < now() then 'expired' else 'pending' end)
  from public.invitations i join public.organizations o on o.id = i.organization_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invitations; v_email text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into inv from public.invitations where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'invitation_invalid';
  end if;
  select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is distinct from inv.email then raise exception 'invitation_email_mismatch' using errcode = '42501'; end if;
  insert into public.memberships (organization_id, user_id, role) values (inv.organization_id, auth.uid(), inv.role)
    on conflict do nothing;
  update public.invitations set accepted_at = now() where id = inv.id;
  perform private.audit(inv.organization_id, 'member.joined', jsonb_build_object('email', v_email, 'role', inv.role));
  return inv.organization_id;
end $$;

create or replace function public.update_member_role(p_org uuid, p_user uuid, p_role public.member_role) returns void
language plpgsql security definer set search_path = '' as $$
declare cur public.member_role; me public.member_role;
begin
  perform private.require_role(p_org, '{owner,admin}');
  perform 1 from public.organizations where id = p_org for update; -- serialises owner changes
  me := private.role_in(p_org);
  select role into cur from public.memberships where organization_id = p_org and user_id = p_user;
  if cur is null then raise exception 'not_found'; end if;
  if me <> 'owner' and (cur = 'owner' or p_role = 'owner') then raise exception 'forbidden' using errcode = '42501'; end if;
  if cur = 'owner' and p_role <> 'owner'
     and (select count(*) from public.memberships where organization_id = p_org and role = 'owner') <= 1 then
    raise exception 'last_owner';
  end if;
  update public.memberships set role = p_role where organization_id = p_org and user_id = p_user;
  perform private.audit(p_org, 'member.role_changed', jsonb_build_object('user_id', p_user, 'from', cur, 'to', p_role));
end $$;

create or replace function public.remove_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare cur public.member_role;
begin
  if p_user is distinct from auth.uid() then perform private.require_role(p_org, '{owner,admin}');
  elsif not private.is_member(p_org) then raise exception 'forbidden' using errcode = '42501'; end if;
  perform 1 from public.organizations where id = p_org for update;
  select role into cur from public.memberships where organization_id = p_org and user_id = p_user;
  if cur is null then raise exception 'not_found'; end if;
  if cur = 'owner' then
    if private.role_in(p_org) <> 'owner' then raise exception 'forbidden' using errcode = '42501'; end if;
    if (select count(*) from public.memberships where organization_id = p_org and role = 'owner') <= 1 then raise exception 'last_owner'; end if;
  end if;
  perform private.audit(p_org, 'member.removed', jsonb_build_object('user_id', p_user, 'role', cur));
  delete from public.memberships where organization_id = p_org and user_id = p_user;
end $$;

------------------------------------------------------------------ orders

-- p: { buyer_id, order_date, expected_delivery, currency, discount_amount, tax_label, tax_rate, shipping_amount,
--      delivery_terms, delivery_address, internal_notes, customer_notes, assigned_to, status,
--      items: [{ product_id, quantity, unit_price }] }
create or replace function public.save_order(p_org uuid, p_order uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_order; o public.orders; item jsonb; prod public.products; i int := 0;
  v_sub numeric(14,2); v_disc numeric(14,2); v_tax numeric(14,2); v_ship numeric(14,2); v_rate numeric(5,2); v_status public.order_status;
begin
  perform private.require_role(p_org, '{owner,admin,sales}');
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') not between 1 and 200 then
    raise exception 'order_items_required';
  end if;
  v_disc := coalesce((p->>'discount_amount')::numeric, 0);
  v_rate := coalesce((p->>'tax_rate')::numeric, 0);
  v_ship := coalesce((p->>'shipping_amount')::numeric, 0);

  if v_id is null then
    v_status := coalesce(p->>'status', 'draft')::public.order_status;
    if v_status not in ('draft','requested') then raise exception 'invalid_status'; end if;
    insert into public.orders (organization_id, number, buyer_id, status, currency, created_by)
    values (p_org, private.next_number(p_org, 'order', 'ORD'), (p->>'buyer_id')::uuid, v_status, p->>'currency', auth.uid())
    returning id into v_id;
    insert into public.order_status_history (organization_id, order_id, to_status, changed_by) values (p_org, v_id, v_status, auth.uid());
  else
    select * into o from public.orders where id = v_id and organization_id = p_org for update;
    if not found then raise exception 'not_found'; end if;
    if o.status not in ('draft','requested') then raise exception 'order_locked'; end if;
    delete from public.order_items where order_id = v_id;
  end if;

  for item in select * from jsonb_array_elements(p->'items') loop
    select * into prod from public.products where id = (item->>'product_id')::uuid and organization_id = p_org;
    if not found then raise exception 'product_not_found'; end if;
    insert into public.order_items (organization_id, order_id, product_id, description, unit, quantity, unit_price, position)
    values (p_org, v_id, prod.id, prod.name, prod.unit, (item->>'quantity')::numeric, (item->>'unit_price')::numeric, i);
    i := i + 1;
  end loop;

  select coalesce(sum(line_total), 0) into v_sub from public.order_items where order_id = v_id;
  if v_disc > v_sub then raise exception 'discount_exceeds_subtotal'; end if;
  v_tax := round((v_sub - v_disc) * v_rate / 100, 2);

  update public.orders set
    buyer_id = (p->>'buyer_id')::uuid,
    order_date = coalesce((p->>'order_date')::date, current_date),
    expected_delivery = nullif(p->>'expected_delivery', '')::date,
    currency = p->>'currency',
    discount_amount = v_disc, tax_rate = v_rate, tax_label = nullif(p->>'tax_label', ''), shipping_amount = v_ship,
    subtotal = v_sub, tax_total = v_tax, total = v_sub - v_disc + v_tax + v_ship,
    delivery_terms = nullif(p->>'delivery_terms', ''), delivery_address = nullif(p->>'delivery_address', ''),
    internal_notes = nullif(p->>'internal_notes', ''), customer_notes = nullif(p->>'customer_notes', ''),
    assigned_to = nullif(p->>'assigned_to', '')::uuid
  where id = v_id;

  if p_order is null then
    perform private.notify(p_org, 'order_new', '{owner,admin,sales}',
      jsonb_build_object('number', (select number from public.orders where id = v_id)), '/orders/' || v_id, 'order_new:' || v_id);
  end if;
  return v_id;
end $$;

create or replace function private.apply_movement(
  p_org uuid, p_product uuid, p_location uuid, p_type public.movement_type, p_qty numeric, p_note text,
  p_batch uuid default null, p_order uuid default null, p_item uuid default null, p_transfer uuid default null, p_key uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare prod public.products; v_id uuid; v_level numeric; v_before numeric; v_after numeric;
begin
  p_qty := round(p_qty, 3); -- the ledger and the balance must see the same number
  if p_qty is null or p_qty = 0 then raise exception 'invalid_quantity'; end if;
  -- locking the product row serialises all stock changes for that product
  select * into prod from public.products where id = p_product and organization_id = p_org for update;
  if not found then raise exception 'product_not_found'; end if;
  if not exists (select 1 from public.inventory_locations where id = p_location and organization_id = p_org) then
    raise exception 'location_not_found';
  end if;
  select coalesce(sum(quantity), 0) into v_before from public.stock_levels where product_id = p_product;
  insert into public.stock_levels (organization_id, product_id, location_id, quantity) values (p_org, p_product, p_location, 0)
    on conflict (product_id, location_id) do nothing;
  select quantity into v_level from public.stock_levels where product_id = p_product and location_id = p_location for update;
  if v_level + p_qty < 0 then raise exception 'insufficient_stock'; end if;
  insert into public.inventory_movements (organization_id, product_id, location_id, type, quantity, unit, batch_id, order_id, order_item_id, transfer_id, note, idempotency_key, created_by)
    values (p_org, p_product, p_location, p_type, p_qty, prod.unit, p_batch, p_order, p_item, p_transfer, p_note, p_key, auth.uid())
    returning id into v_id;
  update public.stock_levels set quantity = quantity + p_qty, updated_at = now() where product_id = p_product and location_id = p_location;
  v_after := v_before + p_qty;
  if p_type not in ('transfer_in','transfer_out') and v_after <= prod.low_stock_threshold and v_before > prod.low_stock_threshold then
    perform private.notify(p_org, 'low_stock', '{owner,admin,inventory,production}',
      jsonb_build_object('product', prod.name, 'quantity', v_after, 'unit', prod.unit), '/products/' || prod.id, 'low_stock:' || v_id);
  end if;
  return v_id;
end $$;

create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; it record; allowed boolean; remaining numeric; lvl record; take numeric;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  perform private.require_role(o.organization_id, '{owner,admin,sales}');
  allowed := case o.status
    when 'draft' then p_status in ('requested','confirmed','cancelled')
    when 'requested' then p_status in ('draft','confirmed','cancelled')
    when 'confirmed' then p_status in ('in_production','ready','cancelled')
    when 'in_production' then p_status in ('ready','cancelled')
    when 'ready' then p_status in ('in_production','shipped','cancelled')
    when 'shipped' then p_status = 'delivered'
    else false end;
  if not allowed then raise exception 'invalid_transition'; end if;

  if p_status = 'shipped' then
    -- a line may be taken from several locations, the default one first
    for it in select * from public.order_items where order_id = p_order order by product_id, position loop
      perform 1 from public.products where id = it.product_id for update;
      remaining := it.quantity;
      for lvl in select s.location_id, s.quantity from public.stock_levels s join public.inventory_locations l on l.id = s.location_id
        where s.product_id = it.product_id and s.quantity > 0 order by l.is_default desc, s.quantity desc, s.location_id loop
        take := least(lvl.quantity, remaining);
        perform private.apply_movement(o.organization_id, it.product_id, lvl.location_id, 'order_shipment', -take, o.number, null, o.id, it.id);
        remaining := remaining - take;
        exit when remaining = 0;
      end loop;
      if remaining > 0 then raise exception 'insufficient_stock'; end if;
    end loop;
  end if;

  update public.orders set status = p_status,
    confirmed_at = case when p_status = 'confirmed' then now() when p_status in ('draft','requested','cancelled') then null else confirmed_at end
    where id = p_order;
  insert into public.order_status_history (organization_id, order_id, from_status, to_status, note, changed_by)
    values (o.organization_id, o.id, o.status, p_status, nullif(p_note, ''), auth.uid());
  perform private.notify(o.organization_id, 'order_status', '{owner,admin,sales}',
    jsonb_build_object('number', o.number, 'status', p_status), '/orders/' || o.id,
    'order_status:' || (select id from public.order_status_history where order_id = o.id order by created_at desc limit 1));
end $$;

------------------------------------------------------------------ production

create or replace function public.save_batch(p_org uuid, p_batch uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_batch; b public.production_batches; prod public.products; v_order uuid := nullif(p->>'order_id', '')::uuid;
begin
  perform private.require_role(p_org, '{owner,admin,production}');
  select * into prod from public.products where id = (p->>'product_id')::uuid and organization_id = p_org;
  if not found then raise exception 'product_not_found'; end if;
  if v_id is null then
    insert into public.production_batches (organization_id, number, product_id, planned_quantity, target_quantity, unit,
      start_date, expected_date, assigned_to, internal_notes, created_by)
    values (p_org, private.next_number(p_org, 'batch', 'B'), prod.id, (p->>'planned_quantity')::numeric,
      coalesce((p->>'target_quantity')::numeric, (p->>'planned_quantity')::numeric), prod.unit,
      nullif(p->>'start_date', '')::date, nullif(p->>'expected_date', '')::date, nullif(p->>'assigned_to', '')::uuid,
      nullif(p->>'internal_notes', ''), auth.uid())
    returning id into v_id;
    insert into public.batch_events (organization_id, batch_id, event_type, to_status, created_by) values (p_org, v_id, 'created', 'planned', auth.uid());
  else
    select * into b from public.production_batches where id = v_id and organization_id = p_org for update;
    if not found then raise exception 'not_found'; end if;
    if b.status in ('completed','cancelled') then raise exception 'batch_locked'; end if;
    if b.status <> 'planned' and b.product_id <> prod.id then raise exception 'batch_locked'; end if;
    update public.production_batches set product_id = prod.id, unit = prod.unit,
      planned_quantity = (p->>'planned_quantity')::numeric,
      target_quantity = coalesce((p->>'target_quantity')::numeric, (p->>'planned_quantity')::numeric),
      start_date = nullif(p->>'start_date', '')::date, expected_date = nullif(p->>'expected_date', '')::date,
      assigned_to = nullif(p->>'assigned_to', '')::uuid, internal_notes = nullif(p->>'internal_notes', '')
    where id = v_id;
    insert into public.batch_events (organization_id, batch_id, event_type, created_by) values (p_org, v_id, 'updated', auth.uid());
  end if;
  if v_order is not null then
    insert into public.order_batch_links (organization_id, order_id, batch_id) values (p_org, v_order, v_id) on conflict do nothing;
  end if;
  return v_id;
end $$;

create or replace function public.update_batch_progress(p_batch uuid, p_completed numeric, p_rejected numeric, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.production_batches;
begin
  select * into b from public.production_batches where id = p_batch for update;
  if not found then raise exception 'not_found'; end if;
  perform private.require_role(b.organization_id, '{owner,admin,production}');
  if b.status not in ('in_progress','quality_check') then raise exception 'batch_locked'; end if;
  update public.production_batches set completed_quantity = p_completed, rejected_quantity = p_rejected where id = p_batch;
  insert into public.batch_events (organization_id, batch_id, event_type, completed_quantity, rejected_quantity, note, created_by)
    values (b.organization_id, b.id, 'progress', p_completed, p_rejected, nullif(p_note, ''), auth.uid());
end $$;

create or replace function public.set_batch_status(p_batch uuid, p_status public.batch_status, p_location uuid default null, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.production_batches; allowed boolean; v_loc uuid := p_location; v_event uuid;
begin
  select * into b from public.production_batches where id = p_batch for update;
  if not found then raise exception 'not_found'; end if;
  perform private.require_role(b.organization_id, '{owner,admin,production}');
  allowed := case b.status
    when 'planned' then p_status in ('in_progress','cancelled')
    when 'in_progress' then p_status in ('quality_check','cancelled')
    when 'quality_check' then p_status in ('in_progress','completed','cancelled')
    else false end;
  if not allowed then raise exception 'invalid_transition'; end if;

  if p_status = 'completed' then
    if b.completed_quantity <= 0 then raise exception 'completed_quantity_required'; end if;
    if v_loc is null then
      select id into v_loc from public.inventory_locations where organization_id = b.organization_id and is_default;
    end if;
    perform private.apply_movement(b.organization_id, b.product_id, v_loc, 'production_receipt', b.completed_quantity, b.number, b.id);
  end if;

  update public.production_batches set status = p_status,
    start_date = case when p_status = 'in_progress' then coalesce(start_date, least(current_date, coalesce(expected_date, current_date))) else start_date end,
    completed_at = case when p_status = 'completed' then now() else null end
    where id = p_batch;
  insert into public.batch_events (organization_id, batch_id, event_type, from_status, to_status, completed_quantity, rejected_quantity, note, created_by)
    values (b.organization_id, b.id, 'status', b.status, p_status, b.completed_quantity, b.rejected_quantity, nullif(p_note, ''), auth.uid())
    returning id into v_event;
  if p_status = 'in_progress' and b.status = 'planned' then
    perform private.notify(b.organization_id, 'production_started', '{owner,admin,production}', jsonb_build_object('number', b.number), '/production/' || b.id, 'started:' || b.id);
  elsif p_status = 'completed' then
    perform private.notify(b.organization_id, 'production_completed', '{owner,admin,production,sales,inventory}', jsonb_build_object('number', b.number), '/production/' || b.id, 'completed:' || b.id);
  end if;
end $$;

create or replace function public.link_order_batch(p_order uuid, p_batch uuid, p_link boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.production_batches where id = p_batch;
  if v_org is null then raise exception 'not_found'; end if;
  perform private.require_role(v_org, '{owner,admin,sales,production}');
  if not exists (select 1 from public.orders where id = p_order and organization_id = v_org) then raise exception 'not_found'; end if;
  if p_link then
    insert into public.order_batch_links (organization_id, order_id, batch_id) values (v_org, p_order, p_batch) on conflict do nothing;
  else
    delete from public.order_batch_links where order_id = p_order and batch_id = p_batch;
  end if;
end $$;

------------------------------------------------------------------ inventory

create or replace function public.record_movement(p_org uuid, p_product uuid, p_location uuid, p_type public.movement_type, p_quantity numeric, p_note text, p_key uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_qty numeric;
begin
  perform private.require_role(p_org, '{owner,admin,inventory}');
  if p_type not in ('entry','issue','adjustment') then raise exception 'invalid_movement_type'; end if;
  if p_quantity is null or p_quantity = 0 or (p_type <> 'adjustment' and p_quantity < 0) then raise exception 'invalid_quantity'; end if;
  if p_type = 'adjustment' and coalesce(btrim(p_note), '') = '' then raise exception 'note_required'; end if;
  v_qty := case when p_type = 'issue' then -p_quantity else p_quantity end;
  perform 1 from public.products where id = p_product and organization_id = p_org for update;
  select id into v_id from public.inventory_movements where organization_id = p_org and idempotency_key = p_key and type = p_type;
  if v_id is not null then return v_id; end if; -- repeated submission
  v_id := private.apply_movement(p_org, p_product, p_location, p_type, v_qty, nullif(p_note, ''), null, null, null, null, p_key);
  if p_type = 'adjustment' then
    perform private.audit(p_org, 'inventory.adjusted', jsonb_build_object('product_id', p_product, 'quantity', v_qty, 'note', p_note));
  end if;
  return v_id;
end $$;

create or replace function public.transfer_stock(p_org uuid, p_product uuid, p_from uuid, p_to uuid, p_quantity numeric, p_note text, p_key uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_transfer uuid := gen_random_uuid(); v_prev uuid;
begin
  perform private.require_role(p_org, '{owner,admin,inventory}');
  if p_from = p_to then raise exception 'same_location'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'invalid_quantity'; end if;
  perform 1 from public.products where id = p_product and organization_id = p_org for update;
  select transfer_id into v_prev from public.inventory_movements where organization_id = p_org and idempotency_key = p_key and type = 'transfer_out';
  if v_prev is not null then return v_prev; end if;
  perform private.apply_movement(p_org, p_product, p_from, 'transfer_out', -p_quantity, nullif(p_note, ''), null, null, null, v_transfer, p_key);
  perform private.apply_movement(p_org, p_product, p_to, 'transfer_in', p_quantity, nullif(p_note, ''), null, null, null, v_transfer, p_key);
  return v_transfer;
end $$;

------------------------------------------------------------------ deadlines

create or replace function public.refresh_deadline_notifications(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b record;
begin
  perform private.require_role(p_org, '{owner,admin,sales,production,inventory,viewer}');
  for b in select id, number, expected_date from public.production_batches
    where organization_id = p_org and status in ('planned','in_progress','quality_check') and expected_date <= current_date + 3 loop
    perform private.notify(p_org, 'batch_deadline', '{owner,admin,production}',
      jsonb_build_object('number', b.number, 'date', b.expected_date), '/production/' || b.id, 'deadline:' || b.id || ':' || b.expected_date);
  end loop;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.role_in(uuid), private.is_member(uuid), private.has_role(uuid, text[]),
  private.shares_org(uuid), private.require_role(uuid, text[]) to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_organization(jsonb), public.create_invitation(uuid, text, public.member_role), public.revoke_invitation(uuid),
  public.accept_invitation(text), public.update_member_role(uuid, uuid, public.member_role), public.remove_member(uuid, uuid),
  public.save_order(uuid, uuid, jsonb), public.set_order_status(uuid, public.order_status, text),
  public.save_batch(uuid, uuid, jsonb), public.update_batch_progress(uuid, numeric, numeric, text),
  public.set_batch_status(uuid, public.batch_status, uuid, text), public.link_order_batch(uuid, uuid, boolean),
  public.record_movement(uuid, uuid, uuid, public.movement_type, numeric, text, uuid),
  public.transfer_stock(uuid, uuid, uuid, uuid, numeric, text, uuid), public.refresh_deadline_notifications(uuid)
  to authenticated;
grant execute on function public.get_invitation(text) to anon, authenticated;
