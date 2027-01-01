-- Demonstration data: a fictional cooperative with fictional buyers. Safe to run more than once.
-- It creates no user account. To see it in the dashboard, register in the app and then run:
--   insert into public.memberships (organization_id, user_id, role)
--   select o.id, p.id, 'owner' from public.organizations o, public.profiles p
--   where o.slug = 'tazart-cooperative' and p.email = '<your email>';
do $$
declare
  org uuid; main uuid; shop uuid; y int := extract(year from now())::int; d date := current_date;
  p record; o record; v_order uuid; v_batch uuid; b record;
begin
  if exists (select 1 from public.organizations where slug = 'tazart-cooperative') then return; end if;

  insert into public.organizations (name, slug, industry, country, city, address, currency, locale, description, contact_email, banner_path)
  values ('Tazart Cooperative', 'tazart-cooperative', 'argan_cosmetics', 'MA', 'Marrakech', 'Demo address, Marrakech', 'MAD', 'fr',
    'A fictional demonstration cooperative producing oils, ceramics, basketry and saffron.', 'contact@tazart.example', '/images/hero/workshop.jpg')
  returning id into org;
  insert into public.catalog_settings (organization_id, is_published, headline, intro, show_prices)
  values (org, true, 'Rooted in craft, ready for wholesale', 'Demonstration catalogue. Products, prices and quantities on this page are examples.', true);
  insert into public.inventory_locations (organization_id, name, is_default) values (org, 'Main warehouse', true) returning id into main;
  insert into public.inventory_locations (organization_id, name) values (org, 'Workshop store') returning id into shop;

  insert into public.categories (organization_id, name, sort_order) values
    (org, 'Oils', 1), (org, 'Cosmetics', 2), (org, 'Ceramics', 3), (org, 'Basketry', 4), (org, 'Spices', 5);

  for p in select * from (values
    ('ARG-250', 'Argan oil 250 ml', 'Oils', 'bottles', 85.00, 50, 14, 60, 320, 'argan-oil-bottle', 'Cold-pressed culinary argan oil in glass bottles.'),
    ('OLV-500', 'Olive oil 500 ml', 'Oils', 'bottles', 62.00, 60, 10, 80, 45, 'olive-oil-bottle', 'Olive oil pressed from the autumn harvest.'),
    ('CER-BWL', 'Glazed ceramic bowl', 'Ceramics', 'pieces', 70.00, 24, 21, 20, 96, 'ceramics', 'Wheel-thrown bowl with a hand-applied glaze.'),
    ('BSK-PLM', 'Woven palm basket', 'Basketry', 'pieces', 120.00, 20, 28, 15, 38, 'woven-basket', 'Hand-woven basket made from palm leaf.'),
    ('SAF-001', 'Saffron threads 1 g', 'Spices', 'boxes', 45.00, 100, 7, 120, 410, 'saffron-jars', 'Saffron threads packed in small boxes.'),
    ('COS-CRM', 'Argan face cream 50 ml', 'Cosmetics', 'pieces', 95.00, 30, 18, 25, 72, 'face-cream', 'Face cream made with argan oil.')
  ) as t(sku, name, category, unit, price, moq, lead, threshold, stock, image, summary) loop
    with product as (
      insert into public.products (organization_id, category_id, name, sku, short_description, unit, wholesale_price, currency, moq, lead_time_days, low_stock_threshold, origin, is_public)
      select org, c.id, p.name, p.sku, p.summary, p.unit, p.price, 'MAD', p.moq, p.lead, p.threshold, 'Morocco', true
      from public.categories c where c.organization_id = org and c.name = p.category
      returning id
    ), image as (
      insert into public.product_images (organization_id, product_id, path) select org, id, '/images/products/' || p.image || '.jpg' from product
    ), movement as (
      insert into public.inventory_movements (organization_id, product_id, location_id, type, quantity, unit, note)
      select org, id, main, 'entry', p.stock, p.unit, 'Opening stock' from product
    )
    insert into public.stock_levels (organization_id, product_id, location_id, quantity) select org, id, main, p.stock from product;
  end loop;

  insert into public.buyers (organization_id, company_name, contact_name, email, country, city, buyer_type, tags) values
    (org, 'Atlas Hospitality (demo)', 'Demo Contact A', 'purchasing@atlas-hospitality.example', 'MA', 'Casablanca', 'hotel', '{hotel}'),
    (org, 'Maison Lumière (demo)', 'Demo Contact B', 'achats@maison-lumiere.example', 'FR', 'Lyon', 'retailer', '{export}'),
    (org, 'Nordic Pantry (demo)', 'Demo Contact C', 'orders@nordic-pantry.example', 'SE', 'Stockholm', 'importer', '{export,food}'),
    (org, 'Riad Table (demo)', 'Demo Contact D', 'kitchen@riad-table.example', 'MA', 'Marrakech', 'restaurant', '{}'),
    (org, 'Souk Wholesale (demo)', 'Demo Contact E', 'sales@souk-wholesale.example', 'MA', 'Agadir', 'wholesaler', '{}');

  for o in select * from (values
    (1, 'Atlas Hospitality (demo)', 'delivered'::public.order_status, 75, 'ARG-250', 120),
    (2, 'Maison Lumière (demo)', 'delivered', 48, 'COS-CRM', 60),
    (3, 'Nordic Pantry (demo)', 'shipped', 30, 'SAF-001', 200),
    (4, 'Riad Table (demo)', 'ready', 16, 'CER-BWL', 48),
    (5, 'Souk Wholesale (demo)', 'in_production', 9, 'BSK-PLM', 40),
    (6, 'Atlas Hospitality (demo)', 'confirmed', 4, 'OLV-500', 90),
    (7, 'Maison Lumière (demo)', 'requested', 1, 'ARG-250', 80)
  ) as t(n, buyer, status, age, sku, qty) loop
    insert into public.orders (organization_id, number, buyer_id, status, currency, order_date, expected_delivery, confirmed_at)
    select org, 'ORD-' || y || '-' || lpad(o.n::text, 3, '0'), id, o.status, 'MAD', d - o.age, d - o.age + 21,
      case when o.status <> 'requested' then now() - make_interval(days => o.age) end
    from public.buyers where organization_id = org and company_name = o.buyer
    returning id into v_order;
    insert into public.order_items (organization_id, order_id, product_id, description, unit, quantity, unit_price)
    select org, v_order, id, name, unit, o.qty, wholesale_price from public.products where organization_id = org and sku = o.sku;
    update public.orders set subtotal = o.qty * (select wholesale_price from public.products where organization_id = org and sku = o.sku),
      total = o.qty * (select wholesale_price from public.products where organization_id = org and sku = o.sku) where id = v_order;
    insert into public.order_status_history (organization_id, order_id, to_status) values (org, v_order, o.status);
  end loop;

  for b in select * from (values
    (1, 'ARG-250', 'completed'::public.batch_status, 200, 196, 4, 30, -18),
    (2, 'BSK-PLM', 'in_progress', 60, 24, 1, 8, 12),
    (3, 'CER-BWL', 'quality_check', 80, 78, 2, 20, 2),
    (4, 'OLV-500', 'planned', 150, 0, 0, 0, 20)
  ) as t(n, sku, status, target, done, rejected, started, due) loop
    insert into public.production_batches (organization_id, number, product_id, planned_quantity, target_quantity, completed_quantity, rejected_quantity, unit, start_date, expected_date, completed_at, status)
    select org, 'B-' || y || '-' || lpad(b.n::text, 3, '0'), id, b.target, b.target, b.done, b.rejected, unit,
      case when b.status <> 'planned' then d - b.started end, d + b.due,
      case when b.status = 'completed' then now() - interval '20 days' end, b.status
    from public.products where organization_id = org and sku = b.sku
    returning id into v_batch;
    insert into public.batch_events (organization_id, batch_id, event_type, to_status) values (org, v_batch, 'status', b.status);
    if b.status = 'completed' then
      insert into public.batch_publications (batch_id, organization_id, is_enabled, story)
      values (v_batch, org, true, 'Demonstration story: this batch was pressed and bottled in small runs.');
    end if;
  end loop;

  insert into private.org_counters (organization_id, kind, year, value) values (org, 'order', y, 7), (org, 'batch', y, 4);
end $$;
