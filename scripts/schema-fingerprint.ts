// Prints the fingerprint of a fresh database built from supabase/migrations.
import { readFileSync } from "node:fs";
import { createDb } from "../tests/integration/db.ts";

const { pg } = await createDb();
console.table((await pg.query(readFileSync("scripts/schema-fingerprint.sql", "utf8"))).rows);
