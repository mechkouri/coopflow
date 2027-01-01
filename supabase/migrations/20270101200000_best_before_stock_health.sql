-- Best-before date per batch, and stock levels with the pace they are used at.

alter table public.production_batches add column best_before date;

-- Allowed on completed batches too: the date is often only known once the lot is packed.
create function public.set_best_before(p_batch uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.production_batches;
begin
  select * into b from public.production_batches where id = p_batch for update;
  if not found then raise exception 'not_found'; end if;
  perform private.require_role(b.organization_id, '{owner,admin,production}');
  if b.status = 'cancelled' then raise exception 'batch_locked'; end if;
  if p_date < coalesce(b.start_date, b.created_at::date) then raise exception 'invalid_best_before'; end if;
  update public.production_batches set best_before = p_date where id = p_batch;
  perform private.audit(b.organization_id, 'traceability.best_before_set', jsonb_build_object('batch_id', p_batch, 'best_before', p_date));
end $$;

revoke all on function public.set_best_before(uuid, date) from public, anon, authenticated;
grant execute on function public.set_best_before(uuid, date) to authenticated;

-- "Used" means left the cooperative: shipments and issues of the last 90 days. The pace is measured over
-- the time the product has actually had movements (at least two weeks), so new products are not flattered.
create view public.product_stock_health with (security_invoker = true) as
with levels as (
  select product_id, sum(quantity) as quantity from public.stock_levels group by product_id
), usage as (
  select product_id,
         coalesce(-sum(quantity) filter (where type in ('issue','order_shipment') and created_at > now() - interval '90 days'), 0) as used,
         least(90, greatest(14, current_date - min(created_at)::date + 1)) as days
  from public.inventory_movements group by product_id
)
select p.organization_id, p.id as product_id, p.name, p.sku, p.unit,
       coalesce(l.quantity, 0)::numeric(14,3) as quantity,
       case when coalesce(l.quantity, 0) <= 0 then 'out' when l.quantity <= p.low_stock_threshold then 'low' else 'healthy' end as level,
       case when u.used > 0 then floor(coalesce(l.quantity, 0) * u.days / u.used)::int end as days_left
from public.products p
left join levels l on l.product_id = p.id
left join usage u on u.product_id = p.id
where p.status <> 'archived';

revoke all on public.product_stock_health from public, anon, authenticated;
grant select on public.product_stock_health to authenticated;

-- The public batch page also shows the best-before date, which is printed on the pack anyway.
create or replace function public.get_public_trace(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'organization', jsonb_build_object('name', o.name, 'logo_path', o.logo_path, 'city', o.city, 'country', o.country,
      'slug', case when c.is_published then o.slug end),
    'batch_number', b.number,
    'best_before', b.best_before,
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
