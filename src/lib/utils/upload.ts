import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DOCUMENT_LIMIT, IMAGE_LIMIT, sniffFile } from "./files";

export async function uploadFile(supabase: SupabaseClient, orgId: string, file: unknown, kind: "image" | "document"):
  Promise<{ path: string; error?: never } | { error: string; path?: never }> {
  if (!(file instanceof File) || file.size === 0) return { error: "file_required" };
  if (file.size > (kind === "image" ? IMAGE_LIMIT : DOCUMENT_LIMIT)) return { error: "file_too_large" };
  const type = sniffFile(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  const allowed = kind === "image" ? ["jpg", "png", "webp"] : ["jpg", "png", "pdf"];
  if (!type || !allowed.includes(type.ext)) return { error: "file_type" };
  const path = `${orgId}/${randomUUID()}.${type.ext}`;
  const { error } = await supabase.storage.from(kind === "image" ? "media" : "documents").upload(path, file, { contentType: type.mime });
  return error ? { error: "upload_failed" } : { path };
}
