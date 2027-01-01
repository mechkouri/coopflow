"use server";
import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/auth/context";
import { done, fail, failFrom, type ActionResult } from "@/lib/utils/action";
import { notificationTypes } from "@/lib/validations/options";

export async function markRead(id: string | null): Promise<ActionResult> {
  const { supabase, org, user } = await requireOrg();
  let query = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("organization_id", org.id).eq("user_id", user.id).is("read_at", null);
  if (id) query = query.eq("id", id);
  const { error } = await query;
  if (error) return failFrom(error);
  revalidatePath("/", "layout");
  return done();
}

export async function setPreference(type: string, inApp: boolean): Promise<ActionResult> {
  const { supabase, org, user } = await requireOrg();
  if (!(notificationTypes as readonly string[]).includes(type)) return fail("invalid_input");
  const { error } = await supabase.from("notification_preferences").upsert({ organization_id: org.id, user_id: user.id, type, in_app: inApp }, { onConflict: "organization_id,user_id,type" });
  if (error) return failFrom(error);
  revalidatePath("/", "layout");
  return done();
}
