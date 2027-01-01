// Runs the real migrations in an in-process Postgres (PGlite) with a minimal stand-in
// for the parts of Supabase they depend on: auth.users, auth.uid(), API roles and storage.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  -- Supabase grants everything on new public tables to API roles by default; mirror that
  -- so the tests prove the migrations take it away.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

export type Db = Awaited<ReturnType<typeof createDb>>;

export async function createDb() {
  const pg = new PGlite();
  await pg.exec(STUB);
  const dir = join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(dir).sort()) {
    await pg.exec(readFileSync(join(dir, file), "utf8"));
  }

  async function user(email: string) {
    const id = randomUUID();
    await pg.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [id, email]);
    return id;
  }

  /** Runs one statement as a signed-in user (or anonymously when userId is null). */
  async function as<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []) {
    await pg.exec(`set role ${userId ? "authenticated" : "anon"}`);
    await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
    try {
      return (await pg.query<T>(sql, params)).rows;
    } finally {
      await pg.exec("reset role");
    }
  }

  async function value<T = string>(userId: string | null, sql: string, params: unknown[] = []) {
    const rows = await as<Record<string, T>>(userId, sql, params);
    return Object.values(rows[0] ?? {})[0] as T;
  }

  return { pg, user, as, value };
}
