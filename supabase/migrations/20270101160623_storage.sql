-- "media": logos, banners and product photographs (public read, unguessable names).
-- "documents": batch documents (private; anonymous read only while explicitly published).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('documents', 'documents', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

-- Object names are "<organization_id>/<random>.<ext>".
create or replace function private.object_org(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then split_part(p_name, '/', 1)::uuid end
$$;

create or replace function private.is_published_document(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.batch_documents d
    join public.batch_publications t on t.batch_id = d.batch_id and t.is_enabled
    join public.production_batches b on b.id = d.batch_id and b.status <> 'cancelled'
    where d.path = p_name and d.is_public)
$$;

revoke execute on function private.object_org(text), private.is_published_document(text) from public;
grant usage on schema private to anon;
grant execute on function private.object_org(text) to authenticated;
grant execute on function private.is_published_document(text) to anon, authenticated;

create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and private.is_member(private.object_org(name)));
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and private.has_role(private.object_org(name), '{owner,admin,sales}'));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and private.has_role(private.object_org(name), '{owner,admin,sales}'));

create policy documents_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and private.is_member(private.object_org(name)));
create policy documents_public_read on storage.objects for select to anon
  using (bucket_id = 'documents' and private.is_published_document(name));
create policy documents_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and private.has_role(private.object_org(name), '{owner,admin}'));
create policy documents_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and private.has_role(private.object_org(name), '{owner,admin}'));
