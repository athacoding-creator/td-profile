/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Shop types are generated after migration deployment. */
import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowDownToLine, ArrowLeft, Check, CheckCircle2, Clock3, Copy, CreditCard, ExternalLink, Loader2, MessageCircle, Package, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { buildWhatsappUrl, cancelledWhatsappMessage, DEFAULT_SHOP_MESSAGE_TEMPLATES, formatRupiah, ORDER_STATUS_META, orderWhatsappMessage, safeDate, ShopOrder, ShopOrderItem, ShopPaymentMethod } from "@/lib/shop";

const db = supabase as any;

type ShopSetting = { key: string; value: string | null };

export default function ShopOrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [order, setOrder] = useState<ShopOrder | null>(null);
  const [items, setItems] = useState<ShopOrderItem[]>([]);
  const [methods, setMethods] = useState<ShopPaymentMethod[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [proofUrl, setProofUrl] = useState<string | null>(null);

  const load = async () => {
    if (!id) return;
    const [{ data: orderData, error: orderError }, { data: itemData }, { data: methodData }, { data: settingData }] = await Promise.all([
      db.from("shop_orders").select("*").eq("id", id).maybeSingle(),
      db.from("shop_order_items").select("*").eq("order_id", id).order("created_at"),
      db.from("shop_payment_methods").select("*").eq("is_active", true).order("sort_order").order("created_at"),
      db.from("shop_settings").select("key,value").in("key", ["cashier_whatsapp", "shop_pickup_instructions", "shop_message_payment", "shop_message_cancelled"]),
    ]);
    if (orderError || !orderData) {
      if (!orderData) toast.error("Pesanan tidak ditemukan");
      setOrder(null);
      setLoading(false);
      return;
    }
    const normalizedOrder = { ...orderData, total_amount: Number(orderData.total_amount) } as ShopOrder;
    setOrder(normalizedOrder);
    setItems((itemData ?? []).map((item: any) => ({ ...item, unit_price: Number(item.unit_price), original_price_snapshot: Number(item.original_price_snapshot ?? item.unit_price), discount_value_snapshot: Number(item.discount_value_snapshot ?? 0), discount_amount_snapshot: Number(item.discount_amount_snapshot ?? 0), final_price_snapshot: Number(item.final_price_snapshot ?? item.unit_price), subtotal: Number(item.subtotal) })));
    setMethods((methodData ?? []) as ShopPaymentMethod[]);
    setSettings(Object.fromEntries((settingData ?? []).map((item: ShopSetting) => [item.key, item.value ?? ""])));
    setLoading(false);
    if (orderData.payment_proof_path && user) {
      const { data } = await db.storage.from("shop_payment_proofs").createSignedUrl(orderData.payment_proof_path, 600);
      setProofUrl(data?.signedUrl ?? null);
    }
  };

  useEffect(() => { void load(); }, [id, user]);

  useEffect(() => {
    if (!id) return;
    const channel = db.channel(`shop-order-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shop_orders", filter: `id=eq.${id}` }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "shop_order_status_history", filter: `order_id=eq.${id}` }, () => { void load(); })
      .subscribe();
    return () => { void db.removeChannel(channel); };
  }, [id]);

  const cashierWhatsapp = useMemo(() => methods.find((method) => method.whatsapp_number)?.whatsapp_number || settings.cashier_whatsapp, [methods, settings.cashier_whatsapp]);
  const statusMeta = order ? ORDER_STATUS_META[order.status] : null;
  const paymentMethod = methods[0];

  const uploadProof = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !order || !user) return;
    if (!file.type.startsWith("image/")) return toast.error("Bukti pembayaran harus berupa gambar");
    if (file.size > 8 * 1024 * 1024) return toast.error("Ukuran bukti pembayaran maksimal 8MB");
    setUploading(true);
    try {
      const path = `${user.id}/${order.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: uploadError } = await db.storage.from("shop_payment_proofs").upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { error } = await db.rpc("shop_attach_payment_proof", { _order_id: order.id, _path: path });
      if (error) throw error;
      toast.success("Bukti pembayaran berhasil diunggah");
      await load();
    } catch (error: any) {
      toast.error(error?.message ?? "Gagal mengunggah bukti pembayaran");
    } finally {
      setUploading(false);
    }
  };

  const cancelOrder = async () => {
    if (!order || !window.confirm("Batalkan pesanan ini? Stok akan dikembalikan.")) return;
    const reason = window.prompt("Alasan pembatalan (opsional):") ?? "";
    setCancelling(true);
    try {
      const { error } = await db.rpc("shop_cancel_order", { _order_id: order.id, _reason: reason });
      if (error) throw error;
      toast.success("Pesanan dibatalkan");
      await load();
    } catch (error: any) {
      toast.error(error?.message ?? "Pesanan tidak dapat dibatalkan");
    } finally {
      setCancelling(false);
    }
  };

  const openCashierWhatsapp = () => {
    if (!order || !cashierWhatsapp) return toast.error("Nomor WhatsApp Cashier belum dikonfigurasi");
    const url = buildWhatsappUrl(cashierWhatsapp, orderWhatsappMessage(order, settings.shop_message_payment || DEFAULT_SHOP_MESSAGE_TEMPLATES.payment));
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const copyCode = async () => {
    if (!order) return;
    await navigator.clipboard?.writeText(order.order_code);
    toast.success("ID pesanan disalin");
  };

  const downloadQris = async () => {
    const url = paymentMethod?.method_type === "qris" ? paymentMethod.qr_url : null;
    if (!url) return;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("QRIS tidak dapat diunduh");
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `QRIS-${paymentMethod.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "Shop"}.webp`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success("QRIS berhasil diunduh");
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
      toast.info("QRIS dibuka di tab baru. Tekan lama gambar untuk menyimpannya.");
    }
  };

  if (loading) return <div className="min-h-screen bg-background"><Header /><main className="container space-y-4 px-4 py-8"><div className="h-8 w-48 animate-pulse rounded bg-muted" /><div className="h-56 animate-pulse rounded-3xl bg-muted" /></main><BottomNav /></div>;
  if (!order) return <div className="min-h-screen bg-background"><Header /><main className="container px-4 py-16 text-center"><Package className="mx-auto h-12 w-12 text-muted-foreground/50" /><p className="mt-4 font-semibold">Pesanan tidak ditemukan</p><Link to="/shop/orders" className="mt-4 inline-block text-sm text-accent">Kembali ke riwayat</Link></main><BottomNav /></div>;

  const isAwaiting = order.status === "awaiting_payment";
  const isReady = order.status === "ready_for_pickup";
  const isCancelled = order.status === "cancelled";

  return <div className="min-h-screen bg-background pb-28">
    <Header />
    <main className="container space-y-4 px-4 py-5">
      <button type="button" onClick={() => navigate("/shop/orders")} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Riwayat pesanan</button>
      <section className="rounded-3xl bg-card p-5 shadow-sm ring-1 ring-border/60">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">ID Pesanan</p><button type="button" onClick={copyCode} className="mt-1 inline-flex items-center gap-1 font-display text-2xl font-bold">#{order.order_code}<Copy className="h-4 w-4 text-muted-foreground" /></button><p className="mt-1 text-xs text-muted-foreground">{safeDate(order.created_at)}</p></div>{statusMeta && <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusMeta.className}`}><span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />{statusMeta.label}</span>}</div>
        <div className="mt-5 grid grid-cols-4 gap-1 text-center text-[10px] text-muted-foreground"><div className="space-y-1"><span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full ${!isCancelled ? "bg-accent text-accent-foreground" : "bg-muted"}`}><Clock3 className="h-4 w-4" /></span><span>Dibuat</span></div><div className="space-y-1"><span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full ${["processing", "ready_for_pickup"].includes(order.status) ? "bg-accent text-accent-foreground" : "bg-muted"}`}><CreditCard className="h-4 w-4" /></span><span>Dikonfirmasi</span></div><div className="space-y-1"><span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full ${isReady ? "bg-accent text-accent-foreground" : "bg-muted"}`}><Package className="h-4 w-4" /></span><span>Disiapkan</span></div><div className="space-y-1"><span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full ${isReady ? "bg-accent text-accent-foreground" : "bg-muted"}`}><Check className="h-4 w-4" /></span><span>Siap diambil</span></div></div>
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-sm ring-1 ring-border/60"><h2 className="font-semibold">Ringkasan Produk</h2><div className="mt-4 space-y-3">{items.map((item) => <div key={item.id} className="flex gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted">{item.product_image_snapshot && <img src={item.product_image_snapshot} alt="" className="h-full w-full object-cover" />}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.product_name_snapshot}</p><div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold text-accent">{formatRupiah(item.final_price_snapshot || item.unit_price)}</span>{item.discount_amount_snapshot > 0 && <><span className="text-muted-foreground line-through">{formatRupiah(item.original_price_snapshot)}</span><span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-700">Hemat {formatRupiah(item.discount_amount_snapshot)}</span></>}<span className="text-muted-foreground">× {item.quantity}</span></div></div><p className="text-sm font-semibold">{formatRupiah(item.subtotal)}</p></div>)}</div><div className="mt-4 flex justify-between border-t border-border pt-4"><span className="font-semibold">Total pembayaran</span><span className="text-xl font-bold text-accent">{formatRupiah(order.total_amount)}</span></div></section>

      {isAwaiting && <>
      <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-amber-950"><div className="flex gap-3"><CreditCard className="mt-0.5 h-5 w-5 shrink-0" /><div><h2 className="font-bold">Selesaikan pembayaran</h2><p className="mt-1 text-sm leading-6">Transfer sesuai total pembayaran, Checkout belum berarti pembayaran berhasil—Cashier akan memeriksa dan mengonfirmasi secara manual.</p></div></div>{paymentMethod && <div className="mt-4 rounded-2xl bg-white/70 p-4 text-sm"><p className="font-semibold">{paymentMethod.name}</p>{paymentMethod.method_type === "qris" && paymentMethod.qr_url && <><img src={paymentMethod.qr_url} alt="QRIS" className="mx-auto my-3 h-48 w-48 rounded-xl bg-white object-contain p-2" /><Button type="button" variant="outline" onClick={downloadQris} className="mx-auto flex rounded-xl border-amber-300 bg-white"><ArrowDownToLine className="mr-2 h-4 w-4" /> Download QRIS</Button><p className="mt-2 text-center text-xs text-muted-foreground">Simpan gambar QRIS agar mudah dibuka saat melakukan pembayaran.</p></>}{paymentMethod.account_number && <p className="mt-2">Nomor rekening: <strong>{paymentMethod.account_number}</strong></p>}{paymentMethod.account_name && <p>Atas nama: <strong>{paymentMethod.account_name}</strong></p>}{paymentMethod.instructions && <p className="mt-2 whitespace-pre-line text-xs leading-5 text-muted-foreground">{paymentMethod.instructions}</p>}</div>}
          <div className="mt-4 grid gap-2 sm:grid-cols-2"><label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-3 text-sm font-semibold"><input type="file" accept="image/*" onChange={uploadProof} disabled={uploading} className="hidden" />{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {order.payment_proof_path ? "Ganti bukti pembayaran" : "Upload bukti pembayaran"}</label><Button type="button" onClick={openCashierWhatsapp} className="rounded-xl bg-green-600 text-white hover:bg-green-700"><MessageCircle className="mr-2 h-4 w-4" /> Konfirmasi via whatsapp</Button></div>{order.payment_proof_path && <div className="mt-3 flex items-center justify-between rounded-xl bg-white/70 px-3 py-2 text-xs"><span className="flex items-center gap-2 font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Bukti tersimpan di website</span>{proofUrl && <a href={proofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent">Lihat <ExternalLink className="h-3 w-3" /></a>}</div>}</section>
        <Button type="button" variant="outline" onClick={cancelOrder} disabled={cancelling} className="w-full rounded-xl border-red-200 text-red-700 hover:bg-red-50"><XCircle className="mr-2 h-4 w-4" />{cancelling ? "Membatalkan..." : "Batalkan Pesanan"}</Button>
      </>}

      {isReady && <section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5 text-center text-emerald-900"><CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" /><h2 className="mt-2 font-display text-xl font-bold">Pesanan siap diambil</h2><p className="mt-1 text-sm leading-6">{settings.shop_pickup_instructions || "Silakan ambil pesanan Anda di Teras Dakwah."}</p></section>}
      {isCancelled && <section className="rounded-3xl border border-red-200 bg-red-50 p-5 text-red-900"><div className="flex gap-3"><XCircle className="h-5 w-5 shrink-0 text-red-600" /><div><h2 className="font-bold">Pesanan dibatalkan</h2><p className="mt-1 text-sm">{order.cancellation_reason || "Cashier atau Anda membatalkan pesanan ini."}</p>{cashierWhatsapp && <a href={buildWhatsappUrl(cashierWhatsapp, cancelledWhatsappMessage(order, order.cancellation_reason, settings.shop_message_cancelled || DEFAULT_SHOP_MESSAGE_TEMPLATES.cancelled))} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold underline"><MessageCircle className="h-4 w-4" /> Hubungi Cashier</a>}</div></div></section>}
      {!isAwaiting && !isCancelled && <Button type="button" variant="outline" onClick={openCashierWhatsapp} className="w-full rounded-xl"><MessageCircle className="mr-2 h-4 w-4" /> Hubungi Cashier via WhatsApp</Button>}
    </main>
    <BottomNav />
  </div>;
}
