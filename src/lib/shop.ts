export type ShopOrderStatus =
  | "awaiting_payment"
  | "processing"
  | "ready_for_pickup"
  | "cancelled";

export type ShopCategory = {
  id: string;
  name: string;
  slug: string;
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
  stock: number;
  is_available: boolean;
};

export type ShopOrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name_snapshot: string;
  product_image_snapshot: string | null;
  unit_price: number;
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
  awaiting_payment: {
    label: "Menunggu Konfirmasi Pembayaran",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
  },
  processing: {
    label: "Diproses",
    className: "border-blue-200 bg-blue-50 text-blue-800",
    dot: "bg-blue-500",
  },
  ready_for_pickup: {
    label: "Siap Diambil",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
  },
  cancelled: {
    label: "Dibatalkan",
    className: "border-red-200 bg-red-50 text-red-800",
    dot: "bg-red-500",
  },
};

export const ORDER_STATUSES: ShopOrderStatus[] = [
  "awaiting_payment",
  "processing",
  "ready_for_pickup",
  "cancelled",
];

export const formatRupiah = (value: number | string | null | undefined) =>
  `Rp ${Number(value ?? 0).toLocaleString("id-ID")}`;

export const normalizeWhatsapp = (value: string | null | undefined) => {
  const digits = (value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
};

export const buildWhatsappUrl = (phone: string | null | undefined, message: string) => {
  const normalized = normalizeWhatsapp(phone);
  return normalized ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}` : "";
};

export const orderWhatsappMessage = (order: Pick<ShopOrder, "order_code" | "customer_name_snapshot" | "total_amount">) =>
  `Halo Cashier, saya ${order.customer_name_snapshot} sudah melakukan pembayaran untuk pesanan #${order.order_code}. Total ${formatRupiah(order.total_amount)}. Saya mengirimkan bukti pembayaran melalui WhatsApp. Mohon diperiksa. Terima kasih.`;

export const readyWhatsappMessage = (order: Pick<ShopOrder, "order_code" | "customer_name_snapshot">) =>
  `Halo ${order.customer_name_snapshot}, pesanan Anda dengan ID #${order.order_code} sudah selesai disiapkan dan siap diambil. Terima kasih telah berbelanja di Teras Dakwah.`;

export const cancelledWhatsappMessage = (order: Pick<ShopOrder, "order_code" | "customer_name_snapshot">, reason?: string | null) =>
  `Halo ${order.customer_name_snapshot}, kami ingin menginformasikan bahwa pesanan Anda dengan ID #${order.order_code} telah dibatalkan.${reason ? ` Alasan: ${reason}.` : ""} Silakan hubungi kami jika membutuhkan informasi lebih lanjut.`;

export const safeDate = (value: string) =>
  new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
