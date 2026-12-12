/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Shop types are generated after migration deployment. */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ClipboardList, Package, RefreshCw } from "lucide-react";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatRupiah, ORDER_STATUS_META, ShopOrder, ShopOrderStatus, safeDate } from "@/lib/shop";

const db = supabase as any;

export default function ShopOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [status, setStatus] = useState<"all" | ShopOrderStatus>("all");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await db.from("shop_orders").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) console.error("load shop orders", error);
    setOrders((data ?? []).map((order: any) => ({ ...order, total_amount: Number(order.total_amount) })));
    setLoading(false);
  };

  useEffect(() => { void load(); }, [user]);
  useEffect(() => {
    if (!user) return;
    const channel = db.channel(`shop-orders-${user.id}`).on("postgres_changes", { event: "*", schema: "public", table: "shop_orders", filter: `user_id=eq.${user.id}` }, () => { void load(); }).subscribe();
    return () => { void db.removeChannel(channel); };
  }, [user]);

  const visibleOrders = useMemo(() => status === "all" ? orders : orders.filter((order) => order.status === status), [orders, status]);

  return <div className="min-h-screen bg-background pb-28">
    <Header />
    <main className="container px-4 py-6">
      <Link to="/shop" className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-sm font-semibold text-primary transition hover:bg-muted"><ArrowLeft className="h-4 w-4" /> Kembali ke Shop</Link>
      <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Shop</p><h1 className="mt-1 font-display text-3xl font-bold">Riwayat Pesanan</h1><p className="mt-1 text-sm text-muted-foreground">Pantau pembayaran dan status pesanan Anda.</p></div><button type="button" onClick={() => void load()} className="rounded-full border border-border bg-card p-2.5" aria-label="Muat ulang"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button></div>
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">{(["all", "awaiting_payment", "processing", "ready_for_pickup", "cancelled"] as const).map((item) => <button key={item} type="button" onClick={() => setStatus(item)} className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${status === item ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground"}`}>{item === "all" ? "Semua" : ORDER_STATUS_META[item].label}</button>)}</div>
      <section className="mt-5 space-y-3">{loading ? Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-32 animate-pulse rounded-2xl bg-muted" />) : visibleOrders.length === 0 ? <div className="rounded-3xl border border-dashed border-border bg-card px-5 py-14 text-center"><ClipboardList className="mx-auto h-10 w-10 text-muted-foreground/50" /><p className="mt-3 font-semibold">Belum ada pesanan</p><p className="mt-1 text-sm text-muted-foreground">Pesanan Shop Anda akan muncul di sini.</p><Link to="/shop" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent">Mulai belanja <ArrowRight className="h-4 w-4" /></Link></div> : visibleOrders.map((order) => { const meta = ORDER_STATUS_META[order.status]; return <Link key={order.id} to={`/shop/orders/${order.id}`} className="block rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-start justify-between gap-3"><div><p className="font-display text-lg font-bold">#{order.order_code}</p><p className="mt-1 text-xs text-muted-foreground">{safeDate(order.created_at)}</p></div><span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold ${meta.className}`}>{meta.label}</span></div><div className="mt-4 flex items-end justify-between gap-3"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Package className="h-4 w-4" /> Pesanan online</div><div className="text-right"><p className="text-[10px] text-muted-foreground">Total</p><p className="font-bold text-accent">{formatRupiah(order.total_amount)}</p></div></div></Link>; })}</section>
      <div className="mt-6 text-center"><Link to="/shop" className="text-sm font-semibold text-accent">Kembali ke katalog Shop</Link></div>
    </main>
    <BottomNav />
  </div>;
}
