import { supabaseUrl } from "@/lib/supabase/env";
/** Bundled demo assets start with "/"; everything else is a key in the public "media" bucket. */
export const mediaUrl = (path: string | null | undefined) =>
  !path ? null : path.startsWith("/") ? path : `${supabaseUrl}/storage/v1/object/public/media/${path}`;
