export type ShopOrderStatus =
  | "awaiting_payment"
  | "processing"
  | "ready_for_pickup"
  | "cancelled";

export type ShopCategory = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  sort_order?: number;
  is_active?: boolean;
};

export type ShopProduct = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price: number;
  discount_enabled: boolean;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  discount_amount: number;
  final_price: number;
  stock: number;
  is_available: boolean;
  is_featured: boolean;
};

export type ShopOrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name_snapshot: string;
  product_image_snapshot: string | null;
  unit_price: number;
  original_price_snapshot: number;
  discount_type_snapshot: "percentage" | "fixed" | null;
  discount_value_snapshot: number;
  discount_amount_snapshot: number;
  final_price_snapshot: number;
  quantity: number;
  subtotal: number;
};

export type ShopOrder = {
  id: string;
  order_code: string;
  user_id: string;
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  total_amount: number;
  status: ShopOrderStatus;
  payment_proof_path: string | null;
  cancelled_by: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
  shop_order_items?: ShopOrderItem[];
};

export type ShopPaymentMethod = {
  id: string;
  name: string;
  method_type: "bank" | "qris" | "other";
  account_name: string | null;
  account_number: string | null;
  qr_url: string | null;
  instructions: string | null;
  whatsapp_number: string | null;
  is_active: boolean;
};

export const ORDER_STATUS_META: Record<ShopOrderStatus, { label: string; className: string; dot: string }> = {
  awaiting_payment: { label: "Menunggu Konfirmasi Pembayaran", className: "border-amber-200 bg-amber-50 text-amber-800", dot: "bg-amber-500" },
  processing: { label: "Diproses", className: "border-blue-200 bg-blue-50 text-blue-800", dot: "bg-blue-500" },
  ready_for_pickup: { label: "Siap Diambil", className: "border-emerald-200 bg-emerald-50 text-emerald-800", dot: "bg-emerald-500" },
  cancelled: { label: "Dibatalkan", className: "border-red-200 bg-red-50 text-red-800", dot: "bg-red-500" },
};

export const ORDER_STATUSES: ShopOrderStatus[] = ["awaiting_payment", "processing", "ready_for_pickup", "cancelled"];

export const formatRupiah = (value: number | string | null | undefined) => `Rp ${Number(value ?? 0).toLocaleString("id-ID")}`;

export const calculateDiscountAmount = (price: number, enabled: boolean, type: "percentage" | "fixed", value: number) => {
  if (!enabled || !Number.isFinite(price) || price <= 0) return 0;
  const safeValue = Math.max(0, Number(value) || 0);
  const amount = type === "percentage" ? price * Math.min(safeValue, 100) / 100 : safeValue;
  return Math.min(price, Math.max(0, Math.round(amount * 100) / 100));
};

export const calculateFinalPrice = (price: number, enabled: boolean, type: "percentage" | "fixed", value: number) =>
  Math.max(0, Math.round((price - calculateDiscountAmount(price, enabled, type, value)) * 100) / 100);

export const getProductDiscountPercent = (product: Pick<ShopProduct, "price" | "discount_enabled" | "discount_amount" | "final_price">) =>
  product.price > 0 ? Math.round((product.discount_amount / product.price) * 100) : 0;

export const normalizeWhatsapp = (value: string | null | undefined) => {
  const digits = (value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
};

export const buildWhatsappUrl = (phone: string | null | undefined, message: string) => {
  const normalized = normalizeWhatsapp(phone);
  return normalized ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}` : "";
};

export const DEFAULT_SHOP_MESSAGE_TEMPLATES = {
  payment: "Halo Cashier, saya {nama} sudah melakukan pembayaran untuk pesanan #{id}. Total {total}. Saya mengirimkan bukti pembayaran melalui WhatsApp. Mohon diperiksa. Terima kasih.",
  ready: "Halo {nama}, pesanan Anda dengan ID #{id} sudah selesai disiapkan dan siap diambil. Terima kasih telah berbelanja di Teras Dakwah.",
  cancelled: "Halo {nama}, kami ingin menginformasikan bahwa pesanan Anda dengan ID #{id} telah dibatalkan.{alasan} Silakan hubungi kami jika membutuhkan informasi lebih lanjut.",
} as const;

type MessageOrder = Pick<ShopOrder, "order_code" | "customer_name_snapshot" | "total_amount">;

const renderShopMessage = (template: string, order: MessageOrder, reason?: string | null) => template
  .replace(/\{nama\}/g, () => order.customer_name_snapshot)
  .replace(/\{id\}/g, () => order.order_code)
  .replace(/\{total\}/g, () => formatRupiah(order.total_amount))
  .replace(/\{alasan\}/g, () => reason ? ` Alasan: ${reason}.` : "");

export const orderWhatsappMessage = (order: MessageOrder, template: string = DEFAULT_SHOP_MESSAGE_TEMPLATES.payment) => renderShopMessage(template, order);
export const readyWhatsappMessage = (order: MessageOrder, template: string = DEFAULT_SHOP_MESSAGE_TEMPLATES.ready) => renderShopMessage(template, order);
export const cancelledWhatsappMessage = (order: MessageOrder, reason?: string | null, template: string = DEFAULT_SHOP_MESSAGE_TEMPLATES.cancelled) => renderShopMessage(template, order, reason);

export const safeDate = (value: string) => new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
