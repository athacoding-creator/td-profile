/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Shop types are generated after migration deployment. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Filter, MessageCircle, Package, RefreshCw, Search, ShoppingBag, Truck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { cancelledWhatsappMessage, DEFAULT_SHOP_MESSAGE_TEMPLATES, formatRupiah, ORDER_STATUS_META, readyWhatsappMessage, safeDate, ShopOrder, ShopOrderItem, ShopOrderStatus, buildWhatsappUrl } from "@/lib/shop";
import { Section, StatCard } from "./components";
import { useAuth } from "@/hooks/useAuth";

const db = supabase as any;

type AdminOrder = ShopOrder & { items: ShopOrderItem[] };

const statusOrder: Array<"all" | ShopOrderStatus> = ["all", "awaiting_payment", "processing", "ready_for_pickup", "cancelled"];

export default function ShopDashboard() {
  const { isCashier } = useAuth();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState<"all" | ShopOrderStatus>("all");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<"all" | "today" | "7days" | "30days">("all");
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [messageTemplates, setMessageTemplates] = useState({ ...DEFAULT_SHOP_MESSAGE_TEMPLATES });
  const notificationAudioRef = useRef<HTMLAudioElement | null>(null);

  const playNewOrderSound = useCallback(() => {
    if (!isCashier) return;
    const audio = notificationAudioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // Browser autoplay policy may require one interaction before sound can play.
    });
  }, [isCashier]);

  const load = async () => {
    setLoading(true);
    const [{ data, error }, { data: settingData }] = await Promise.all([
      db.from("shop_orders").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("shop_settings").select("key,value").in("key", ["shop_message_ready", "shop_message_cancelled"]),
    ]);
    if (error) {
      console.error("load shop dashboard", error);
      toast.error("Pesanan Shop belum dapat dimuat");
      setLoading(false);
      return;
    }
    const settings = Object.fromEntries((settingData ?? []).map((item: any) => [item.key, item.value ?? ""]));
    setMessageTemplates((current) => ({ ...current, ready: settings.shop_message_ready || current.ready, cancelled: settings.shop_message_cancelled || current.cancelled }));
    const orderRows = (data ?? []).map((order: any) => ({ ...order, total_amount: Number(order.total_amount), items: [] }));
    if (orderRows.length) {
      const { data: itemRows } = await db.from("shop_order_items").select("*").in("order_id", orderRows.map((order: AdminOrder) => order.id)).order("created_at");
      const itemsByOrder = new Map<string, ShopOrderItem[]>();
      for (const item of itemRows ?? []) {
        const list = itemsByOrder.get(item.order_id) ?? [];
        list.push({ ...item, unit_price: Number(item.unit_price), original_price_snapshot: Number(item.original_price_snapshot ?? item.unit_price), discount_value_snapshot: Number(item.discount_value_snapshot ?? 0), discount_amount_snapshot: Number(item.discount_amount_snapshot ?? 0), final_price_snapshot: Number(item.final_price_snapshot ?? item.unit_price), subtotal: Number(item.subtotal) });
        itemsByOrder.set(item.order_id, list);
      }
      for (const order of orderRows) order.items = itemsByOrder.get(order.id) ?? [];
    }
    setOrders(orderRows);
    setSelected((current) => current ? orderRows.find((order: AdminOrder) => order.id === current.id) ?? null : null);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);
  useEffect(() => {
    const channel = db.channel("shop-admin-orders")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "shop_orders" }, (payload: any) => {
        setNewOrderCount((value) => value + 1);
        playNewOrderSound();
        toast.success(`Pesanan baru masuk: #${String(payload.new?.order_code ?? "Shop")}`);
        void load();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "shop_orders" }, () => { void load(); })
      .subscribe();
    return () => { void db.removeChannel(channel); };
  }, [isCashier, playNewOrderSound]);

  const scopedOrders = useMemo(() => {
    const now = Date.now();
    const periodMs = period === "today" ? 24 * 60 * 60 * 1000 : period === "7days" ? 7 * 24 * 60 * 60 * 1000 : period === "30days" ? 30 * 24 * 60 * 60 * 1000 : null;
    const normalized = query.trim().toLowerCase();
    return orders.filter((order) => {
      const inPeriod = !periodMs || now - new Date(order.created_at).getTime() <= periodMs;
      const inStatus = filter === "all" || order.status === filter;
      const inSearch = !normalized || `${order.order_code} ${order.customer_name_snapshot} ${order.customer_phone_snapshot}`.toLowerCase().includes(normalized);
      return inPeriod && inStatus && inSearch;
    });
  }, [filter, orders, period, query]);

  const summaryOrders = useMemo(() => {
    const now = Date.now();
    const periodMs = period === "today" ? 24 * 60 * 60 * 1000 : period === "7days" ? 7 * 24 * 60 * 60 * 1000 : period === "30days" ? 30 * 24 * 60 * 60 * 1000 : null;
    return orders.filter((order) => !periodMs || now - new Date(order.created_at).getTime() <= periodMs);
  }, [orders, period]);
  const count = (value: ShopOrderStatus) => summaryOrders.filter((order) => order.status === value).length;
  const revenue = summaryOrders.filter((order) => order.status !== "cancelled").reduce((sum, order) => sum + order.total_amount, 0);

  const openUserWhatsapp = (order: AdminOrder, message: string) => {
    const url = buildWhatsappUrl(order.customer_phone_snapshot, message);
    if (!url) return toast.error("Nomor WhatsApp user belum tersedia");
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const updateStatus = async (order: AdminOrder, nextStatus: Exclude<ShopOrderStatus, "awaiting_payment">) => {
    let reason = "";
    if (nextStatus === "cancelled") {
      reason = window.prompt("Alasan pembatalan (opsional):") ?? "";
      if (!window.confirm(`Batalkan pesanan #${order.order_code}? Stok akan dikembalikan.`)) return;
    }
    setBusyId(order.id);
    try {
      const { error } = await db.rpc("shop_update_order_status", { _order_id: order.id, _status: nextStatus, _reason: reason });
      if (error) throw error;
      toast.success(`Status #${order.order_code} diperbarui`);
      await load();
      const updated = { ...order, status: nextStatus, cancellation_reason: reason || null };
      if (nextStatus === "ready_for_pickup") openUserWhatsapp(updated, readyWhatsappMessage(updated, messageTemplates.ready));
      if (nextStatus === "cancelled") openUserWhatsapp(updated, cancelledWhatsappMessage(updated, reason, messageTemplates.cancelled));
    } catch (error: any) {
      toast.error(error?.message ?? "Status pesanan gagal diperbarui");
    } finally {
      setBusyId(null);
    }
  };

  const viewProof = async (order: AdminOrder) => {
    if (!order.payment_proof_path) return toast.message("User belum upload bukti pembayaran di website. Periksa bukti yang dikirim melalui WhatsApp.");
    const { data, error } = await db.storage.from("shop_payment_proofs").createSignedUrl(order.payment_proof_path, 600);
    if (error || !data?.signedUrl) return toast.error("Bukti pembayaran tidak dapat dibuka");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  return <div className="w-full space-y-6">
    <audio ref={notificationAudioRef} src="/sounds/shop-new-order.mp3" preload="auto" aria-hidden="true" />
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Shop Operations</p><h1 className="font-display text-3xl font-bold">Dashboard Pesanan</h1><p className="text-sm text-muted-foreground">Kelola pembayaran dan persiapan pesanan tanpa refresh manual.</p></div><div className="flex items-center gap-2"><Button variant="outline" onClick={() => { setNewOrderCount(0); void load(); }} className="gap-2"><RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh</Button>{newOrderCount > 0 && <span className="rounded-full bg-accent px-3 py-2 text-xs font-bold text-accent-foreground">{newOrderCount} baru</span>}</div></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5"><StatCard label="PESANAN BARU" value={count("awaiting_payment")} accent /><StatCard label="MENUNGGU BAYAR" value={count("awaiting_payment")} /><StatCard label="DIPROSES" value={count("processing")} /><StatCard label="SIAP DIAMBIL" value={count("ready_for_pickup")} /><StatCard label="DIBATALKAN" value={count("cancelled")} /></div>
    <Section title="Ringkasan Transaksi"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs text-muted-foreground">Periode terpilih</p><p className="text-2xl font-bold text-accent">{formatRupiah(revenue)}</p><p className="text-xs text-muted-foreground">Dari {summaryOrders.length} pesanan, tidak termasuk pesanan dibatalkan.</p></div><select value={period} onChange={(event) => setPeriod(event.target.value as typeof period)} className="h-10 rounded-xl border border-input bg-background px-3 text-sm"><option value="all">Semua waktu</option><option value="today">Hari ini</option><option value="7days">7 hari terakhir</option><option value="30days">30 hari terakhir</option></select></div></Section>
    <Section title="Daftar Pesanan" action={<Filter className="h-4 w-4 text-muted-foreground" />}>
      <div className="grid gap-3 md:grid-cols-[1fr_220px]">
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari ID, nama, atau WhatsApp user..." className="pl-9" /></div>
        <select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="all">Semua status</option>{statusOrder.slice(1).map((item) => <option key={item} value={item}>{ORDER_STATUS_META[item].label}</option>)}</select>
      </div>
      <div className="mt-4 space-y-3">
        {scopedOrders.length === 0 ? <div className="rounded-2xl border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground"><ShoppingBag className="mx-auto mb-3 h-8 w-8 opacity-50" />Belum ada pesanan pada filter ini.</div> : scopedOrders.map((order) => {
          const meta = ORDER_STATUS_META[order.status];
          const isSelected = selected?.id === order.id;
          return <div key={order.id} className={`rounded-2xl border bg-background p-4 transition ${isSelected ? "border-accent shadow-sm" : "border-border/60"}`}>
            <button type="button" onClick={() => setSelected(isSelected ? null : order)} className="w-full text-left">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex items-center gap-2"><span className="font-display text-lg font-bold">#{order.order_code}</span><span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.className}`}>{meta.label}</span></div><p className="mt-1 text-sm font-semibold">{order.customer_name_snapshot}</p><p className="text-xs text-muted-foreground">{order.customer_phone_snapshot} · {safeDate(order.created_at)}</p></div><div className="text-left sm:text-right"><p className="text-xs text-muted-foreground">Total</p><p className="font-bold text-accent">{formatRupiah(order.total_amount)}</p></div></div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Package className="h-3.5 w-3.5" />{order.items.reduce((sum, item) => sum + item.quantity, 0)} produk</span><span>{order.items.map((item) => `${item.product_name_snapshot} ×${item.quantity} (${formatRupiah(item.final_price_snapshot || item.unit_price)})`).join(", ")}</span></div>
            </button>
            {isSelected && <div className="mt-4 border-t border-border/60 pt-4">
              <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Detail pelanggan</p><p className="mt-2 text-sm font-semibold">{order.customer_name_snapshot}</p><p className="text-sm text-muted-foreground">{order.customer_phone_snapshot}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bukti pembayaran</p><Button type="button" variant="outline" size="sm" onClick={() => void viewProof(order)} className="mt-2 gap-2"><ExternalLink className="h-3.5 w-3.5" />{order.payment_proof_path ? "Buka bukti upload" : "Bukti via WhatsApp"}</Button></div></div>
              <div className="mt-4 space-y-2"><div className="rounded-xl bg-muted/50 p-3 text-xs">{order.items.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-1"><span className="min-w-0 truncate">{item.product_name_snapshot} ×{item.quantity}{item.discount_amount_snapshot > 0 && <span className="ml-2 text-[10px] text-emerald-700">Hemat {formatRupiah(item.discount_amount_snapshot)}</span>}</span><span className="shrink-0 text-right"><span className="font-semibold text-accent">{formatRupiah(item.subtotal)}</span>{item.discount_amount_snapshot > 0 && <span className="ml-2 text-[10px] text-muted-foreground line-through">{formatRupiah(item.original_price_snapshot * item.quantity)}</span>}</span></div>)}<div className="mt-1 flex justify-between border-t border-border/60 pt-2 font-bold"><span>Total</span><span>{formatRupiah(order.total_amount)}</span></div></div>
                <div className="flex flex-wrap gap-2">{order.status === "awaiting_payment" && <Button type="button" size="sm" onClick={() => void updateStatus(order, "processing")} disabled={busyId === order.id}>Konfirmasi pembayaran & proses</Button>}{order.status === "processing" && <Button type="button" size="sm" onClick={() => void updateStatus(order, "ready_for_pickup")} disabled={busyId === order.id}><Truck className="mr-1.5 h-4 w-4" />Tandai siap diambil</Button>}{order.status !== "cancelled" && order.status !== "ready_for_pickup" && <Button type="button" variant="outline" size="sm" onClick={() => void updateStatus(order, "cancelled")} disabled={busyId === order.id} className="border-red-200 text-red-700 hover:bg-red-50"><XCircle className="mr-1.5 h-4 w-4" />Batalkan</Button>}{order.status === "ready_for_pickup" && <Button type="button" variant="outline" size="sm" onClick={() => openUserWhatsapp(order, readyWhatsappMessage(order, messageTemplates.ready))} className="gap-1.5"><MessageCircle className="h-4 w-4" />WhatsApp user</Button>}{order.status === "cancelled" && <Button type="button" variant="outline" size="sm" onClick={() => openUserWhatsapp(order, cancelledWhatsappMessage(order, order.cancellation_reason, messageTemplates.cancelled))} className="gap-1.5"><MessageCircle className="h-4 w-4" />Hubungi user</Button>}</div>
              </div>
            </div>}
          </div>;
        })}
      </div>
    </Section>
  </div>;
}
