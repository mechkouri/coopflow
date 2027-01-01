-- Members' deliveries and payments, buyer payments, permits and product costs.
-- These record money that changed hands elsewhere; CoopFlow never moves money.

create table public.members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text check (char_length(phone) <= 60),
  village text check (char_length(village) <= 120),
  joined_on date,
  notes text check (char_length(notes) <= 2000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, id)
);
create index on public.members (organization_id, full_name);

-- Append-only: a mistake is voided and entered again, so the history stays honest.
create table public.member_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  member_id uuid not null,
  kind text not null check (kind in ('delivery','payment')),
  entry_date date not null,
  material text check (char_length(material) between 1 and 80),
  quantity numeric(14,3) check (quantity > 0),
  unit text check (char_length(unit) between 1 and 20),
  unit_price numeric(14,2) check (unit_price >= 0),
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  note text check (char_length(note) <= 300),
  voided_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (organization_id, member_id) references public.members (organization_id, id),
  check (kind <> 'delivery' or (material is not null and quantity is not null and unit is not null and unit_price is not null)),
  check (kind <> 'payment' or (amount > 0 and quantity is null and unit_price is null))
);
create index on public.member_entries (organization_id, member_id, entry_date desc);

alter table public.buyers add column payment_terms_days int not null default 60 check (payment_terms_days between 0 and 365);

create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null,
  amount numeric(14,2) not null check (amount > 0),
  paid_on date not null,
  method text not null default 'transfer' check (method in ('cash','transfer','cheque','other')),
  note text check (char_length(note) <= 300),
  voided_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (organization_id, order_id) references public.orders (organization_id, id) on delete cascade
);
create index on public.order_payments (organization_id, order_id);

create table public.permits (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  issuer text check (char_length(issuer) <= 120),
  reference text check (char_length(reference) <= 80),
  expires_on date not null,
  created_at timestamptz not null default now()
);
create index on public.permits (organization_id, expires_on);

create table public.product_costs (
  product_id uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  material numeric(12,2) not null default 0 check (material >= 0),
  packaging numeric(12,2) not null default 0 check (packaging >= 0),
  labour numeric(12,2) not null default 0 check (labour >= 0),
  other numeric(12,2) not null default 0 check (other >= 0),
  updated_at timestamptz not null default now(),
  foreign key (organization_id, product_id) references public.products (organization_id, id) on delete cascade
);

-- Delivery amounts are computed here, and entries use the cooperative's currency.
create function private.prepare_member_entry() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.currency := (select currency from public.organizations where id = new.organization_id);
  if new.kind = 'delivery' then new.amount := round(new.quantity * new.unit_price, 2); end if;
  return new;
end $$;
create trigger member_entries_prepare before insert on public.member_entries for each row execute function private.prepare_member_entry();

-- A buyer payment needs a confirmed order and can never exceed what is still owed.
create function private.check_order_payment() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.orders; paid numeric(14,2);
begin
  select * into o from public.orders where id = new.order_id and organization_id = new.organization_id for update;
  if o.id is null or o.status in ('draft','requested','cancelled') then raise exception 'order_not_payable'; end if;
  select coalesce(sum(amount), 0) into paid from public.order_payments where order_id = o.id and voided_at is null;
  if paid + new.amount > o.total then raise exception 'overpayment'; end if;
  return new;
end $$;
create trigger order_payments_check before insert on public.order_payments for each row execute function private.check_order_payment();

create trigger members_keep_org before update on public.members for each row execute function private.keep_organization();
create trigger permits_keep_org before update on public.permits for each row execute function private.keep_organization();
create trigger product_costs_keep_org before update on public.product_costs for each row execute function private.keep_organization();

revoke all on public.members, public.member_entries, public.order_payments, public.permits, public.product_costs from anon, authenticated;
revoke execute on function private.prepare_member_entry(), private.check_order_payment() from public, anon, authenticated;

alter table public.members enable row level security;
alter table public.member_entries enable row level security;
alter table public.order_payments enable row level security;
alter table public.permits enable row level security;
alter table public.product_costs enable row level security;

-- Members' money is private to owners and admins; the inventory role records and sees deliveries only.
grant select, insert, update on public.members to authenticated;
create policy members_read on public.members for select to authenticated using (private.has_role(organization_id, '{owner,admin,inventory}'));
create policy members_insert on public.members for insert to authenticated with check (private.has_role(organization_id, '{owner,admin}'));
create policy members_update on public.members for update to authenticated
  using (private.has_role(organization_id, '{owner,admin}')) with check (private.has_role(organization_id, '{owner,admin}'));

grant select on public.member_entries to authenticated;
grant insert (organization_id, member_id, kind, entry_date, material, quantity, unit, unit_price, amount, note) on public.member_entries to authenticated;
grant update (voided_at) on public.member_entries to authenticated;
create policy member_entries_read on public.member_entries for select to authenticated
  using (private.has_role(organization_id, '{owner,admin}') or (kind = 'delivery' and private.has_role(organization_id, '{inventory}')));
create policy member_entries_insert on public.member_entries for insert to authenticated
  with check (private.has_role(organization_id, '{owner,admin}') or (kind = 'delivery' and private.has_role(organization_id, '{inventory}')));
create policy member_entries_void on public.member_entries for update to authenticated
  using (voided_at is null and private.has_role(organization_id, '{owner,admin}')) with check (voided_at is not null);

grant select on public.order_payments to authenticated;
grant insert (organization_id, order_id, amount, paid_on, method, note) on public.order_payments to authenticated;
grant update (voided_at) on public.order_payments to authenticated;
create policy order_payments_read on public.order_payments for select to authenticated using (private.is_member(organization_id));
create policy order_payments_insert on public.order_payments for insert to authenticated with check (private.has_role(organization_id, '{owner,admin,sales}'));
create policy order_payments_void on public.order_payments for update to authenticated
  using (voided_at is null and private.has_role(organization_id, '{owner,admin,sales}')) with check (voided_at is not null);

grant select, insert, update, delete on public.permits to authenticated;
create policy permits_read on public.permits for select to authenticated using (private.is_member(organization_id));
create policy permits_insert on public.permits for insert to authenticated with check (private.has_role(organization_id, '{owner,admin}'));
create policy permits_update on public.permits for update to authenticated
  using (private.has_role(organization_id, '{owner,admin}')) with check (private.has_role(organization_id, '{owner,admin}'));
create policy permits_delete on public.permits for delete to authenticated using (private.has_role(organization_id, '{owner,admin}'));

grant select, insert, update on public.product_costs to authenticated;
create policy product_costs_read on public.product_costs for select to authenticated using (private.is_member(organization_id));
create policy product_costs_insert on public.product_costs for insert to authenticated with check (private.has_role(organization_id, '{owner,admin,sales}'));
create policy product_costs_update on public.product_costs for update to authenticated
  using (private.has_role(organization_id, '{owner,admin,sales}')) with check (private.has_role(organization_id, '{owner,admin,sales}'));

create view public.member_balances with (security_invoker = true) as
  select organization_id, member_id, currency,
    coalesce(sum(amount) filter (where kind = 'delivery'), 0) as delivered,
    coalesce(sum(amount) filter (where kind = 'payment'), 0) as paid,
    coalesce(sum(case when kind = 'delivery' then amount else -amount end), 0) as balance
  from public.member_entries where voided_at is null
  group by organization_id, member_id, currency;

create view public.order_balances with (security_invoker = true) as
  select o.organization_id, o.id as order_id, o.number, o.buyer_id, b.company_name, b.phone, b.country, o.currency, o.total,
    coalesce(p.paid, 0) as paid, o.total - coalesce(p.paid, 0) as balance,
    o.order_date + b.payment_terms_days as due_date
  from public.orders o
  join public.buyers b on b.id = o.buyer_id and b.organization_id = o.organization_id
  left join lateral (select sum(amount) as paid from public.order_payments where order_id = o.id and voided_at is null) p on true
  where o.status not in ('draft','requested','cancelled');

revoke all on public.member_balances, public.order_balances from anon, authenticated;
grant select on public.member_balances, public.order_balances to authenticated;
