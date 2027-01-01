-- Public (anonymous) access goes only through these functions, which return an explicit
-- list of fields. Anonymous users have no table privileges at all.

create or replace function public.get_public_catalog(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'organization', jsonb_build_object('name', o.name, 'slug', o.slug, 'description', o.description, 'city', o.city,
      'country', o.country, 'logo_path', o.logo_path, 'banner_path', o.banner_path, 'website', o.website,
      'contact_email', case when c.show_contact then o.contact_email end,
      'contact_phone', case when c.show_contact then o.contact_phone end,
      'address', case when c.show_contact then o.address end),
    'headline', c.headline, 'intro', c.intro, 'show_prices', c.show_prices, 'inquiries_enabled', c.inquiries_enabled,
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'short_description', p.short_description, 'description', p.description,
        'category', cat.name, 'unit', p.unit, 'moq', p.moq, 'lead_time_days', p.lead_time_days, 'origin', p.origin,
        'specifications', p.specifications,
        'price', case when c.show_prices then p.wholesale_price end,
        'currency', case when c.show_prices then p.currency end,
        'images', coalesce((select jsonb_agg(i.path order by i.position, i.created_at) from public.product_images i where i.product_id = p.id), '[]'::jsonb)
      ) order by cat.sort_order nulls last, p.name)
      from public.products p left join public.categories cat on cat.id = p.category_id
      where p.organization_id = o.id and p.is_public and p.status = 'active'), '[]'::jsonb))
  from public.organizations o join public.catalog_settings c on c.organization_id = o.id
  where o.slug = p_slug and c.is_published
$$;

create or replace function public.list_public_catalogs() returns table (slug text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.slug, greatest(o.updated_at, c.updated_at) from public.organizations o
  join public.catalog_settings c on c.organization_id = o.id where c.is_published
  limit 5000
$$;

create or replace function private.hit(p_key text, p_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into private.rate_limits as r (key, window_start, hits) values (p_key, date_trunc('hour', now()), 1)
  on conflict (key, window_start) do update set hits = r.hits + 1 returning hits into v;
  delete from private.rate_limits where window_start < now() - interval '2 days';
  return v <= p_limit;
end $$;

-- p: { company_name, contact_name, email, phone, country, message, items: [{ product_id, quantity }] }
create or replace function public.submit_quote_request(p_slug text, p jsonb, p_client text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_id uuid; item jsonb; v_email text := lower(btrim(p->>'email')); v_product uuid;
begin
  select o.id into v_org from public.organizations o join public.catalog_settings c on c.organization_id = o.id
    where o.slug = p_slug and c.is_published and c.inquiries_enabled;
  if v_org is null then raise exception 'not_found'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') not between 1 and 30 then
    raise exception 'order_items_required';
  end if;
  -- p_client is an opaque server-side hash; the per-email and per-cooperative caps hold even if it is forged
  if not private.hit('q:c:' || v_org || ':' || left(p_client, 64), 5)
     or not private.hit('q:e:' || v_org || ':' || v_email, 3)
     or not private.hit('q:o:' || v_org, 40) then
    raise exception 'rate_limited';
  end if;

  insert into public.quote_requests (organization_id, company_name, contact_name, email, phone, country, message)
  values (v_org, btrim(p->>'company_name'), btrim(p->>'contact_name'), v_email, nullif(p->>'phone', ''), nullif(p->>'country', ''), nullif(p->>'message', ''))
  returning id into v_id;

  for item in select * from jsonb_array_elements(p->'items') loop
    select id into v_product from public.products
      where id = (item->>'product_id')::uuid and organization_id = v_org and is_public and status = 'active';
    if v_product is null then raise exception 'product_not_found'; end if;
    insert into public.quote_request_items (organization_id, quote_request_id, product_id, quantity)
      values (v_org, v_id, v_product, (item->>'quantity')::numeric);
  end loop;

  perform private.notify(v_org, 'quote_request', '{owner,admin,sales}',
    jsonb_build_object('company', btrim(p->>'company_name')), '/orders/quotations/' || v_id, 'quote:' || v_id);
  return v_id;
end $$;

create or replace function public.set_quote_status(p_id uuid, p_status public.quote_status) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.quote_requests;
begin
  select * into q from public.quote_requests where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  perform private.require_role(q.organization_id, '{owner,admin,sales}');
  if q.status = 'converted' or p_status = 'converted' then raise exception 'invalid_transition'; end if;
  update public.quote_requests set status = p_status where id = p_id;
end $$;

-- Creates (or reuses) the buyer and a "requested" order in the currency the products are priced in.
-- Products priced in different currencies cannot share an order; nothing is ever converted.
create or replace function public.convert_quote_request(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare q public.quote_requests; v_buyer uuid; v_currency text; v_currencies int; v_items jsonb; v_order uuid;
begin
  select * into q from public.quote_requests where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  perform private.require_role(q.organization_id, '{owner,admin,sales}');
  if q.status = 'converted' then raise exception 'already_converted'; end if;

  select id into v_buyer from public.buyers where organization_id = q.organization_id and lower(email) = q.email and archived_at is null order by created_at limit 1;
  if v_buyer is null then
    insert into public.buyers (organization_id, company_name, contact_name, email, phone, country)
    values (q.organization_id, q.company_name, q.contact_name, q.email, q.phone, q.country) returning id into v_buyer;
  end if;
  select count(distinct pr.currency), min(pr.currency),
         jsonb_agg(jsonb_build_object('product_id', i.product_id, 'quantity', i.quantity, 'unit_price', pr.wholesale_price))
    into v_currencies, v_currency, v_items
    from public.quote_request_items i join public.products pr on pr.id = i.product_id where i.quote_request_id = q.id;
  if v_currencies > 1 then raise exception 'mixed_currencies'; end if;
  v_order := public.save_order(q.organization_id, null, jsonb_build_object(
    'buyer_id', v_buyer, 'currency', v_currency, 'status', 'requested', 'customer_notes', q.message, 'items', v_items));
  update public.orders set source = 'quote_request' where id = v_order;
  update public.quote_requests set status = 'converted', order_id = v_order where id = p_id;
  return v_order;
end $$;

create or replace function public.get_public_trace(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'organization', jsonb_build_object('name', o.name, 'logo_path', o.logo_path, 'city', o.city, 'country', o.country,
      'slug', case when c.is_published then o.slug end),
    'batch_number', b.number,
    'status', b.status,
    'product', jsonb_build_object('name', p.name, 'description', p.short_description,
      'origin', case when t.show_origin then p.origin end,
      'image', (select i.path from public.product_images i where i.product_id = p.id order by i.position, i.created_at limit 1)),
    'story', t.story,
    'start_date', case when t.show_dates then b.start_date end,
    'completed_date', case when t.show_dates then b.completed_at::date end,
    'stages', case when t.show_stages then coalesce((
      select jsonb_agg(jsonb_build_object('status', e.to_status, 'date', case when t.show_dates then e.created_at::date end) order by e.created_at)
      from public.batch_events e where e.batch_id = b.id and e.to_status is not null and e.to_status <> 'cancelled'), '[]'::jsonb) end,
    'documents', coalesce((select jsonb_agg(jsonb_build_object('title', d.title, 'path', d.path) order by d.created_at)
      from public.batch_documents d where d.batch_id = b.id and d.is_public), '[]'::jsonb))
  from public.batch_publications t
  join public.production_batches b on b.id = t.batch_id
  join public.products p on p.id = b.product_id
  join public.organizations o on o.id = t.organization_id
  left join public.catalog_settings c on c.organization_id = o.id
  where t.token = p_token and t.is_enabled and b.status <> 'cancelled'
$$;

-- Issues a new public token, which invalidates every previously printed QR code for the batch.
create or replace function public.rotate_trace_token(p_batch uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_token text := replace(gen_random_uuid()::text, '-', '');
begin
  select organization_id into v_org from public.batch_publications where batch_id = p_batch;
  if v_org is null then raise exception 'not_found'; end if;
  perform private.require_role(v_org, '{owner,admin}');
  update public.batch_publications set token = v_token where batch_id = p_batch;
  perform private.audit(v_org, 'traceability.token_rotated', jsonb_build_object('batch_id', p_batch));
  return v_token;
end $$;

------------------------------------------------------------------ reporting (runs with the caller's RLS)

create or replace view public.product_stock with (security_invoker = true) as
  select p.organization_id, p.id as product_id, coalesce(sum(s.quantity), 0)::numeric(14,3) as quantity,
         coalesce(sum(s.quantity), 0) <= p.low_stock_threshold as is_low
  from public.products p left join public.stock_levels s on s.product_id = p.id
  group by p.organization_id, p.id, p.low_stock_threshold;

create or replace view public.buyer_stats with (security_invoker = true) as
  select b.organization_id, b.id as buyer_id, count(o.id) filter (where o.status <> 'cancelled') as order_count,
         max(o.order_date) as last_order_date
  from public.buyers b left join public.orders o on o.buyer_id = b.id
  group by b.organization_id, b.id;

-- "Confirmed sales" = orders confirmed and not cancelled. Amounts are grouped per currency and never added across currencies.
create or replace function public.org_report(p_org uuid, p_from date, p_to date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with sales as (
    select * from public.orders where organization_id = p_org and confirmed_at is not null and status <> 'cancelled'
      and order_date between p_from and p_to
  ), lines as (
    select s.currency, s.buyer_id, i.product_id, i.quantity, i.line_total from sales s join public.order_items i on i.order_id = s.id
  )
  select jsonb_build_object(
    'sales_totals', coalesce((select jsonb_agg(x order by x.currency) from (select currency, sum(total) total, count(*) orders from sales group by currency) x), '[]'::jsonb),
    'sales_by_month', coalesce((select jsonb_agg(x order by x.month, x.currency) from (select to_char(order_date, 'YYYY-MM') as month, currency, sum(total) total from sales group by 1, 2) x), '[]'::jsonb),
    'by_product', coalesce((select jsonb_agg(x order by x.total desc) from (select p.name, l.currency, sum(l.quantity) quantity, p.unit, sum(l.line_total) total from lines l join public.products p on p.id = l.product_id group by p.id, p.name, p.unit, l.currency) x), '[]'::jsonb),
    'by_category', coalesce((select jsonb_agg(x order by x.total desc) from (select c.name, l.currency, sum(l.line_total) total from lines l join public.products p on p.id = l.product_id left join public.categories c on c.id = p.category_id group by c.name, l.currency) x), '[]'::jsonb),
    'by_buyer', coalesce((select jsonb_agg(x order by x.total desc) from (select b.company_name as name, s.currency, count(*) orders, sum(s.total) total from sales s join public.buyers b on b.id = s.buyer_id group by b.id, b.company_name, s.currency) x), '[]'::jsonb),
    'orders_by_status', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from public.orders where organization_id = p_org and order_date between p_from and p_to group by status) x), '{}'::jsonb),
    'pending_orders', (select count(*) from public.orders where organization_id = p_org and status in ('requested','confirmed','in_production','ready')),
    'active_products', (select count(*) from public.products where organization_id = p_org and status = 'active'),
    'low_stock', coalesce((select jsonb_agg(x order by x.name) from (select p.id, p.name, p.unit, s.quantity from public.product_stock s join public.products p on p.id = s.product_id where s.organization_id = p_org and s.is_low and p.status = 'active' and p.low_stock_threshold > 0) x), '[]'::jsonb),
    'stock_by_unit', coalesce((select jsonb_agg(x order by x.unit) from (select p.unit, sum(s.quantity) quantity from public.stock_levels s join public.products p on p.id = s.product_id where s.organization_id = p_org and p.status = 'active' group by p.unit) x), '[]'::jsonb),
    'batches_active', (select count(*) from public.production_batches where organization_id = p_org and status in ('planned','in_progress','quality_check')),
    'batches_completed', (select count(*) from public.production_batches where organization_id = p_org and status = 'completed' and completed_at::date between p_from and p_to),
    'production', (select jsonb_build_object('completed', coalesce(sum(completed_quantity), 0), 'rejected', coalesce(sum(rejected_quantity), 0),
        'on_time', count(*) filter (where expected_date is null or completed_at::date <= expected_date), 'late', count(*) filter (where completed_at::date > expected_date))
      from public.production_batches where organization_id = p_org and status = 'completed' and completed_at::date between p_from and p_to)
  )
$$;

revoke all on public.product_stock, public.buyer_stats from anon, authenticated;
grant select on public.product_stock, public.buyer_stats to authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.role_in(uuid), private.is_member(uuid), private.has_role(uuid, text[]),
  private.shares_org(uuid), private.require_role(uuid, text[]) to authenticated;

revoke execute on function public.get_public_catalog(text), public.list_public_catalogs(), public.submit_quote_request(text, jsonb, text),
  public.get_public_trace(text), public.set_quote_status(uuid, public.quote_status), public.convert_quote_request(uuid),
  public.rotate_trace_token(uuid), public.org_report(uuid, date, date) from public, anon, authenticated;
grant execute on function public.get_public_catalog(text), public.list_public_catalogs(), public.submit_quote_request(text, jsonb, text),
  public.get_public_trace(text) to anon, authenticated;
grant execute on function public.set_quote_status(uuid, public.quote_status), public.convert_quote_request(uuid),
  public.rotate_trace_token(uuid), public.org_report(uuid, date, date) to authenticated;
