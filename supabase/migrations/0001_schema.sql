-- CoopFlow schema. Every tenant-owned row carries organization_id, and cross-table
-- references inside a tenant use composite foreign keys so that a row can never
-- point at another organization's data.

create schema if not exists private;

create type public.member_role as enum ('owner','admin','sales','production','inventory','viewer');
create type public.order_status as enum ('draft','requested','confirmed','in_production','ready','shipped','delivered','cancelled');
create type public.batch_status as enum ('planned','in_progress','quality_check','completed','cancelled');
create type public.movement_type as enum ('entry','issue','adjustment','transfer_in','transfer_out','production_receipt','order_shipment');
create type public.product_status as enum ('draft','active','archived');
create type public.buyer_type as enum ('wholesaler','retailer','distributor','importer','hotel','restaurant','other');
create type public.quote_status as enum ('new','reviewing','converted','rejected','spam');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null default '',
  locale text not null default 'en' check (locale in ('en','fr','ar')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  industry text not null default 'other' check (industry in ('agriculture','argan_cosmetics','food','handicrafts','ceramics','textiles','other')),
  country text not null default 'MA' check (country ~ '^[A-Z]{2}$'),
  city text check (char_length(city) <= 120),
  address text check (char_length(address) <= 300),
  currency text not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  locale text not null default 'fr' check (locale in ('en','fr','ar')),
  timezone text not null default 'Africa/Casablanca' check (char_length(timezone) <= 60),
  date_format text not null default 'medium' check (date_format in ('short','medium','long')),
  description text check (char_length(description) <= 2000),
  logo_path text,
  banner_path text,
  contact_email text check (char_length(contact_email) <= 200),
  contact_phone text check (char_length(contact_phone) <= 60),
  website text check (website is null or website ~* '^https?://'),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index on public.memberships (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 200),
  role public.member_role not null,
  token_hash text not null unique,
  invited_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invitations_pending_key on public.invitations (organization_id, email) where accepted_at is null and revoked_at is null;

create table private.org_counters (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null,
  year int not null,
  value int not null default 0,
  primary key (organization_id, kind, year)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);
create unique index categories_name_key on public.categories (organization_id, lower(name));

create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(name) between 2 and 160),
  sku text not null check (char_length(sku) between 1 and 60),
  short_description text check (char_length(short_description) <= 300),
  description text check (char_length(description) <= 5000),
  unit text not null default 'pieces' check (char_length(unit) between 1 and 24),
  wholesale_price numeric(14,2) not null default 0 check (wholesale_price >= 0),
  currency text not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  moq numeric(14,3) not null default 1 check (moq > 0),
  lead_time_days int not null default 0 check (lead_time_days between 0 and 730),
  low_stock_threshold numeric(14,3) not null default 0 check (low_stock_threshold >= 0),
  status public.product_status not null default 'active',
  is_public boolean not null default false,
  origin text check (char_length(origin) <= 200),
  specifications jsonb not null default '[]'::jsonb check (jsonb_typeof(specifications) = 'array' and pg_column_size(specifications) <= 8000),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, sku),
  foreign key (organization_id, category_id) references public.categories (organization_id, id) on delete set null (category_id)
);
create index on public.products (organization_id, status, name);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null,
  path text not null check (char_length(path) <= 300),
  position int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (organization_id, product_id) references public.products (organization_id, id) on delete cascade,
  -- an image row may only point into its own organization's storage folder or a bundled demo asset
  check (path like organization_id::text || '/%' or path like '/images/%')
);
create index on public.product_images (product_id, position);

create table public.buyers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_name text not null check (char_length(company_name) between 2 and 160),
  contact_name text check (char_length(contact_name) <= 120),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 60),
  country text check (country ~ '^[A-Z]{2}$'),
  city text check (char_length(city) <= 120),
  address text check (char_length(address) <= 300),
  website text check (website is null or website ~* '^https?://'),
  buyer_type public.buyer_type not null default 'wholesaler',
  category text check (char_length(category) <= 80),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  notes text check (char_length(notes) <= 4000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);
create index on public.buyers (organization_id, company_name);

create table public.buyer_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  buyer_id uuid not null,
  author_id uuid references public.profiles(id) on delete set null default auth.uid(),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (organization_id, buyer_id) references public.buyers (organization_id, id) on delete cascade
);
create index on public.buyer_notes (buyer_id, created_at desc);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  number text not null,
  buyer_id uuid not null,
  status public.order_status not null default 'draft',
  source text not null default 'manual' check (source in ('manual','quote_request')),
  order_date date not null default current_date,
  expected_delivery date,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0),
  tax_label text check (char_length(tax_label) <= 40),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  shipping_amount numeric(14,2) not null default 0 check (shipping_amount >= 0),
  subtotal numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  delivery_terms text check (char_length(delivery_terms) <= 120),
  delivery_address text check (char_length(delivery_address) <= 500),
  internal_notes text check (char_length(internal_notes) <= 4000),
  customer_notes text check (char_length(customer_notes) <= 4000),
  assigned_to uuid,
  confirmed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, buyer_id) references public.buyers (organization_id, id),
  foreign key (organization_id, assigned_to) references public.memberships (organization_id, user_id) on delete set null (assigned_to)
);
create index on public.orders (organization_id, status, order_date desc);
create index on public.orders (organization_id, buyer_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null,
  product_id uuid not null,
  description text not null,
  unit text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  line_total numeric(14,2) generated always as (round(quantity * unit_price, 2)) stored,
  position int not null default 0,
  unique (organization_id, id),
  foreign key (organization_id, order_id) references public.orders (organization_id, id) on delete cascade,
  foreign key (organization_id, product_id) references public.products (organization_id, id)
);
create index on public.order_items (order_id, position);
create index on public.order_items (organization_id, product_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null,
  from_status public.order_status,
  to_status public.order_status not null,
  note text check (char_length(note) <= 1000),
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (organization_id, order_id) references public.orders (organization_id, id) on delete cascade
);
create index on public.order_status_history (order_id, created_at);

create table public.inventory_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, name)
);
create unique index inventory_default_location on public.inventory_locations (organization_id) where is_default;

create table public.production_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  number text not null,
  product_id uuid not null,
  planned_quantity numeric(14,3) not null check (planned_quantity > 0),
  target_quantity numeric(14,3) not null check (target_quantity > 0),
  completed_quantity numeric(14,3) not null default 0 check (completed_quantity >= 0),
  rejected_quantity numeric(14,3) not null default 0 check (rejected_quantity >= 0),
  unit text not null,
  start_date date,
  expected_date date,
  completed_at timestamptz,
  status public.batch_status not null default 'planned',
  assigned_to uuid,
  internal_notes text check (char_length(internal_notes) <= 4000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, number),
  check (expected_date is null or start_date is null or expected_date >= start_date),
  foreign key (organization_id, product_id) references public.products (organization_id, id),
  foreign key (organization_id, assigned_to) references public.memberships (organization_id, user_id) on delete set null (assigned_to)
);
create index on public.production_batches (organization_id, status, expected_date);

create table public.batch_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  batch_id uuid not null,
  event_type text not null check (event_type in ('created','updated','status','progress','note')),
  from_status public.batch_status,
  to_status public.batch_status,
  completed_quantity numeric(14,3),
  rejected_quantity numeric(14,3),
  note text check (char_length(note) <= 1000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (organization_id, batch_id) references public.production_batches (organization_id, id) on delete cascade
);
create index on public.batch_events (batch_id, created_at);

create table public.order_batch_links (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null,
  batch_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (order_id, batch_id),
  foreign key (organization_id, order_id) references public.orders (organization_id, id) on delete cascade,
  foreign key (organization_id, batch_id) references public.production_batches (organization_id, id) on delete cascade
);

-- Append-only stock ledger. stock_levels is the locked running balance.
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null,
  location_id uuid not null,
  type public.movement_type not null,
  quantity numeric(14,3) not null check (quantity <> 0),
  unit text not null,
  batch_id uuid,
  order_id uuid,
  order_item_id uuid,
  transfer_id uuid,
  note text check (char_length(note) <= 1000),
  idempotency_key uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (organization_id, product_id) references public.products (organization_id, id),
  foreign key (organization_id, location_id) references public.inventory_locations (organization_id, id),
  foreign key (organization_id, batch_id) references public.production_batches (organization_id, id),
  foreign key (organization_id, order_id) references public.orders (organization_id, id),
  foreign key (organization_id, order_item_id) references public.order_items (organization_id, id)
);
create index on public.inventory_movements (organization_id, created_at desc);
create index on public.inventory_movements (product_id, created_at desc);
create unique index movements_one_receipt_per_batch on public.inventory_movements (batch_id) where type = 'production_receipt';
create unique index movements_one_shipment_per_item_location on public.inventory_movements (order_item_id, location_id) where type = 'order_shipment';
create unique index movements_idempotency on public.inventory_movements (organization_id, idempotency_key, type) where idempotency_key is not null;

create table public.stock_levels (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null,
  location_id uuid not null,
  quantity numeric(14,3) not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (product_id, location_id),
  foreign key (organization_id, product_id) references public.products (organization_id, id) on delete cascade,
  foreign key (organization_id, location_id) references public.inventory_locations (organization_id, id) on delete cascade
);
create index on public.stock_levels (organization_id);

create table public.batch_publications (
  batch_id uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '') check (token ~ '^[0-9a-f]{32}$'),
  is_enabled boolean not null default false,
  show_dates boolean not null default true,
  show_stages boolean not null default true,
  show_origin boolean not null default true,
  story text check (char_length(story) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (organization_id, batch_id) references public.production_batches (organization_id, id) on delete cascade
);

create table public.batch_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  batch_id uuid not null,
  title text not null check (char_length(title) between 1 and 160),
  path text not null unique,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (organization_id, batch_id) references public.production_batches (organization_id, id) on delete cascade,
  check (path like organization_id::text || '/%')
);

create table public.catalog_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  is_published boolean not null default false,
  headline text check (char_length(headline) <= 160),
  intro text check (char_length(intro) <= 1000),
  show_prices boolean not null default false,
  show_contact boolean not null default true,
  inquiries_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  status public.quote_status not null default 'new',
  company_name text not null check (char_length(company_name) between 2 and 160),
  contact_name text not null check (char_length(contact_name) between 2 and 120),
  email text not null check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and char_length(email) <= 200),
  phone text check (char_length(phone) <= 60),
  country text check (country ~ '^[A-Z]{2}$'),
  message text check (char_length(message) <= 2000),
  order_id uuid,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, order_id) references public.orders (organization_id, id) on delete set null (order_id)
);
create index on public.quote_requests (organization_id, status, created_at desc);

create table public.quote_request_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  quote_request_id uuid not null,
  product_id uuid not null,
  quantity numeric(14,3) not null check (quantity > 0 and quantity <= 10000000),
  foreign key (organization_id, quote_request_id) references public.quote_requests (organization_id, id) on delete cascade,
  foreign key (organization_id, product_id) references public.products (organization_id, id) on delete cascade
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  data jsonb not null default '{}'::jsonb,
  link text,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index on public.notifications (user_id, organization_id, created_at desc);

create table public.notification_preferences (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  type text not null check (type in ('quote_request','order_new','order_status','production_started','production_completed','low_stock','batch_deadline','team')),
  in_app boolean not null default true,
  primary key (organization_id, user_id, type)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.audit_logs (organization_id, created_at desc);

create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);
