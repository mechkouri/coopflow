-- French and Arabic product names and descriptions, shown in the public catalogue.
-- Shape: { "fr": { "name", "short_description", "description" }, "ar": { ... } }
alter table public.products add column translations jsonb not null default '{}'::jsonb
  check (jsonb_typeof(translations) = 'object' and pg_column_size(translations) <= 40000);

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
        'id', p.id, 'name', p.name, 'translations', p.translations, 'short_description', p.short_description, 'description', p.description,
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
