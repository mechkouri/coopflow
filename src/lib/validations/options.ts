export const currencies = ["MAD", "EUR", "USD", "GBP", "AED"] as const;
export const units = ["pieces", "kg", "g", "l", "ml", "bottles", "boxes", "packages", "sets", "jars"] as const;
export const industries = ["agriculture", "argan_cosmetics", "food", "handicrafts", "ceramics", "textiles", "other"] as const;
export const countries = ["MA", "FR", "ES", "DE", "IT", "GB", "BE", "NL", "CH", "US", "CA", "AE", "SA", "QA", "JP", "TN", "DZ", "SN", "CI", "PT", "SE"] as const;
export const timezones = ["Africa/Casablanca", "Europe/Paris", "Europe/London", "Europe/Madrid", "Asia/Dubai", "America/New_York", "UTC"] as const;
export const orderStatuses = ["draft", "requested", "confirmed", "in_production", "ready", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof orderStatuses)[number];
export const batchStatuses = ["planned", "in_progress", "quality_check", "completed", "cancelled"] as const;
export type BatchStatus = (typeof batchStatuses)[number];
export const productStatuses = ["draft", "active", "archived"] as const;
export const buyerTypes = ["wholesaler", "retailer", "distributor", "importer", "hotel", "restaurant", "other"] as const;
export const notificationTypes = ["quote_request", "order_new", "order_status", "production_started", "production_completed", "low_stock", "batch_deadline", "team"] as const;

export const orderTransitions: Record<OrderStatus, OrderStatus[]> = {
  draft: ["requested", "confirmed", "cancelled"],
  requested: ["confirmed", "draft", "cancelled"],
  confirmed: ["in_production", "ready", "cancelled"],
  in_production: ["ready", "cancelled"],
  ready: ["shipped", "in_production", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};
/** The usual next step of an order, offered as the one-click action. */
export const nextOrderStep: Partial<Record<OrderStatus, OrderStatus>> = {
  draft: "confirmed", requested: "confirmed", confirmed: "in_production", in_production: "ready", ready: "shipped", shipped: "delivered",
};
/** Late: the expected delivery day has passed and the goods have not left. Days are ISO strings. */
export const isLateOrder = (status: OrderStatus, expected: string | null, today: string) =>
  !!expected && expected < today && !["shipped", "delivered", "cancelled"].includes(status);

export const batchTransitions: Record<BatchStatus, BatchStatus[]> = {
  planned: ["in_progress", "cancelled"],
  in_progress: ["quality_check", "cancelled"],
  quality_check: ["completed", "in_progress", "cancelled"],
  completed: [],
  cancelled: [],
};
