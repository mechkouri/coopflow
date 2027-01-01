// Database functions raise short codes; everything else becomes a generic message so internals never leak.
const known = [
  "not_authenticated", "forbidden", "not_found", "workspace_limit", "invalid_email", "already_member", "rate_limited",
  "invitation_invalid", "invitation_email_mismatch", "last_owner", "order_items_required", "invalid_status", "order_locked",
  "product_not_found", "discount_exceeds_subtotal", "location_not_found", "insufficient_stock", "invalid_transition",
  "batch_locked", "invalid_best_before", "completed_quantity_required", "invalid_movement_type", "invalid_quantity", "note_required", "same_location",
  "already_converted", "unit_locked", "mixed_currencies",
  "order_not_payable", "overpayment",
] as const;

export function errorKey(error: { message?: string; code?: string } | null | undefined): string {
  const message = error?.message ?? "";
  const hit = known.find((k) => message === k || message.includes(k));
  if (hit) return hit;
  if (error?.code === "23505") return "duplicate";
  if (error?.code === "23503") return "in_use";
  if (error?.code === "23514" || error?.code === "22P02" || error?.code === "22003") return "invalid_input";
  if (error?.code === "42501") return "forbidden";
  return "unexpected";
}
