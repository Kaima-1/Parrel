// Order statuses and who may do what. The database enforces the same rules (transition_order in 079), this only decides what to show.

export type OrderStatus = "pending_payment" | "paid" | "packed" | "shipped" | "delivered" | "completed" | "cancelled" | "refund_requested" | "refunded";

export const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  refund_requested: "Refund requested",
  refunded: "Refunded",
};

export const STATUS_BADGE: Record<string, string> = {
  pending_payment: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  paid: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  packed: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  shipped: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
  delivered: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  refund_requested: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  refunded: "bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
};

/** The happy path, in order, for the timeline */
export const TIMELINE: OrderStatus[] = ["paid", "packed", "shipped", "delivered", "completed"];

export const FILTERS: { key: string; label: string; match: (s: string) => boolean }[] = [
  { key: "all", label: "All", match: () => true },
  { key: "active", label: "In progress", match: (s) => ["pending_payment", "paid", "packed", "shipped", "delivered"].includes(s) },
  { key: "completed", label: "Completed", match: (s) => s === "completed" },
  { key: "problem", label: "Cancelled and refunds", match: (s) => ["cancelled", "refund_requested", "refunded"].includes(s) },
];

export const buyerCanCancel = (status: string) => status === "pending_payment" || status === "paid";
export const buyerCanConfirmDelivery = (status: string) => status === "shipped";
export const buyerCanComplete = (status: string) => status === "delivered";
export const buyerCanDispute = (status: string, completedAt?: string | null, windowDays = 7) => {
  if (status === "shipped" || status === "delivered") return true;
  if (status === "completed" && completedAt) return Date.now() - new Date(completedAt).getTime() < windowDays * 86400000;
  return false;
};
export const buyerCanReview = (status: string) => status === "delivered" || status === "completed";

export const sellerCanPack = (status: string) => status === "paid";
export const sellerCanShip = (status: string) => status === "paid" || status === "packed";
export const sellerCanCancel = (status: string) => status === "pending_payment" || status === "paid" || status === "packed";

export const orderNumber = (o: { reference?: string | null; id: string }) => `#${o.reference || o.id.split("-")[0].toUpperCase()}`;

export const DISPUTE_REASONS = ["Item not received", "Item is not as described", "Item is damaged", "Wrong item sent", "Other"];

export const DISPUTE_LABEL: Record<string, string> = {
  open: "Waiting for the seller",
  seller_responded: "Seller responded, waiting for a decision",
  resolved_refund: "Decided: refunded",
  resolved_release: "Decided: in the seller's favour",
};

/** Runs a status change through the database, which checks who is asking and that the move is allowed. */
export async function transitionOrder(supabase: any, orderId: string, next: OrderStatus, opts: { note?: string; trackingText?: string; trackingUrl?: string } = {}) {
  const { data, error } = await supabase.rpc("transition_order", {
    p_order_id: orderId,
    p_next: next,
    p_note: opts.note ?? null,
    p_tracking_text: opts.trackingText ?? null,
    p_tracking_url: opts.trackingUrl ?? null,
  });
  if (error) throw new Error(error.message);
  return data;
}
