/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Shop types are generated after migration deployment. */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Gift, Minus, Package, Plus, Search, ShoppingBag, ShoppingCart, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatRupiah, getProductDiscountPercent, ShopCategory, ShopProduct } from "@/lib/shop";

const db = supabase as any;
type CartLine = { product: ShopProduct; quantity: number };
type CouponSummary = { stamp_balance: number; progress: number; stamps_remaining: number; can_redeem: boolean };

const readCart = (): CartLine[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem("td-shop-cart") ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
};

type ProductCardProps = {
  product: ShopProduct;
  quantity: number;
  onSelect: () => void;
  onUpdateQuantity: (quantity: number) => void;
};

function ProductCard({ product, quantity, onSelect, onUpdateQuantity }: ProductCardProps) {
  const soldOut = product.stock <= 0;
  return <article role="button" tabIndex={0} onClick={onSelect} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onSelect(); }} className="w-[164px] shrink-0 cursor-pointer overflow-hidden rounded-[1.1rem] border border-[#e8e3de] bg-white shadow-[0_8px_20px_-14px_hsl(var(--brand-prussian)/0.45)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_14px_26px_-14px_hsl(var(--brand-prussian)/0.5)] sm:w-[180px]">
    <div className="relative aspect-[1.05/1] overflow-hidden bg-[#eee9e4]">
      {product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center"><ShoppingBag className="h-10 w-10 text-muted-foreground/35" /></div>}
      {soldOut && <span className="absolute inset-x-2 top-2 rounded-full bg-black/70 px-2 py-1 text-center text-[10px] font-semibold text-white">Habis</span>}
    </div>
    <div className="space-y-1.5 p-4">
      <h3 className="line-clamp-2 text-[15px] font-bold leading-5 text-primary">{product.name}</h3>
      <div className="flex flex-wrap items-center gap-1.5"><span className="text-lg font-bold text-accent">{formatRupiah(product.final_price)}</span>{product.discount_enabled && product.discount_amount > 0 && <><span className="text-xs text-muted-foreground line-through">{formatRupiah(product.price)}</span><span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">-{getProductDiscountPercent(product)}%</span></>}</div>
      <p className={`text-xs font-semibold ${product.stock > 0 ? "text-emerald-700" : "text-muted-foreground"}`}>{product.stock > 0 ? "Tersedia" : "Habis"}</p>
      {quantity > 0 ? <div onClick={(event) => event.stopPropagation()} className="flex items-center justify-between rounded-xl bg-[#f2f4f5] p-1"><button type="button" onClick={() => onUpdateQuantity(quantity - 1)} className="rounded-lg p-1.5 hover:bg-white"><Minus className="h-4 w-4" /></button><span className="text-sm font-bold">{quantity}</span><button type="button" disabled={quantity >= product.stock} onClick={() => onUpdateQuantity(quantity + 1)} className="rounded-lg p-1.5 hover:bg-white disabled:opacity-40"><Plus className="h-4 w-4" /></button></div> : <Button type="button" disabled={soldOut} onClick={(event) => { event.stopPropagation(); onUpdateQuantity(1); }} className="h-11 w-full rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-sm hover:bg-primary/90">{soldOut ? "Habis" : "Tambah"}</Button>}
    </div>
  </article>;
}

export default function Shop() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [popularIds, setPopularIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [viewCategory, setViewCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ShopProduct | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [couponSummary, setCouponSummary] = useState<CouponSummary | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponRedeeming, setCouponRedeeming] = useState(false);
  const [couponProductId, setCouponProductId] = useState("");
  const [couponOpen, setCouponOpen] = useState(false);

  useEffect(() => { localStorage.setItem("td-shop-cart", JSON.stringify(cart)); }, [cart]);

  useEffect(() => {
    const clearCartAfterCheckout = () => {
      if (sessionStorage.getItem("td-shop-cart-clear-on-open") !== "1") return;
      sessionStorage.removeItem("td-shop-cart-clear-on-open");
      localStorage.removeItem("td-shop-cart");
      setCart([]);
      setCartOpen(false);
    };
    clearCartAfterCheckout();
    window.addEventListener("pageshow", clearCartAfterCheckout);
    return () => window.removeEventListener("pageshow", clearCartAfterCheckout);
  }, []);

  useEffect(() => {
    if (!user) {
      setCouponSummary(null);
      return;
    }
    let cancelled = false;
    const loadCoupons = async () => {
      setCouponLoading(true);
      const { data, error } = await db.rpc("shop_get_coupon_summary");
      if (!cancelled && !error) {
        const row = Array.isArray(data) ? data[0] : data;
        setCouponSummary(row ? { stamp_balance: Number(row.stamp_balance ?? 0), progress: Number(row.progress ?? 0), stamps_remaining: Number(row.stamps_remaining ?? 0), can_redeem: Boolean(row.can_redeem) } : { stamp_balance: 0, progress: 0, stamps_remaining: 10, can_redeem: false });
      }
      if (!cancelled) setCouponLoading(false);
    };
    void loadCoupons();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const loadCategories = async () => {
        const withDescription = await db.from("shop_product_categories").select("id,name,slug,description,sort_order,is_active").eq("is_active", true).order("sort_order").order("name");
        if (!withDescription.error || !/description.*schema cache|column.*description/i.test(withDescription.error.message ?? "")) return withDescription;
        const fallback = await db.from("shop_product_categories").select("id,name,slug,sort_order,is_active").eq("is_active", true).order("sort_order").order("name");
        return { ...fallback, data: (fallback.data ?? []).map((category: ShopCategory) => ({ ...category, description: null })) };
      };
      const [{ data: categoryData, error: categoryError }, { data: productData, error: productError }, { data: popularData, error: popularError }] = await Promise.all([
        loadCategories(),
        db.from("shop_products").select("id,category_id,name,slug,description,image_url,price,discount_enabled,discount_type,discount_value,discount_amount,final_price,stock,is_available,is_featured").eq("is_available", true).order("created_at", { ascending: false }),
        db.rpc("shop_get_popular_product_ids", { _limit: 12 }),
      ]);
      if (categoryError || productError) {
        console.error("load shop catalog", categoryError ?? productError);
        if (!cancelled) toast.error("Katalog Shop belum dapat dimuat. Coba lagi.");
      }
      if (popularError) console.warn("popular products unavailable; using featured fallback", popularError);
      if (!cancelled) {
        setCategories((categoryData ?? []) as ShopCategory[]);
        const nextProducts = (productData ?? []).map((product: any) => ({ ...product, price: Number(product.price), discount_enabled: Boolean(product.discount_enabled), discount_type: product.discount_type === "fixed" ? "fixed" : "percentage", discount_value: Number(product.discount_value ?? 0), discount_amount: Number(product.discount_amount ?? 0), final_price: Number(product.final_price ?? product.price), stock: Number(product.stock), is_featured: Boolean(product.is_featured) })) as ShopProduct[];
        setProducts(nextProducts);
        setPopularIds((popularData ?? []).map((row: any) => row.product_id));
        setCart((current) => current.map((line) => { const latest = nextProducts.find((product) => product.id === line.product.id); return latest ? { product: latest, quantity: Math.min(line.quantity, latest.stock) } : null; }).filter((line): line is CartLine => Boolean(line && line.quantity > 0)));
        setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = cart.reduce((sum, line) => sum + line.product.final_price * line.quantity, 0);
  const normalizedQuery = query.trim().toLowerCase();
  const matchesSearch = (product: ShopProduct) => !normalizedQuery || `${product.name} ${product.description ?? ""}`.toLowerCase().includes(normalizedQuery);
  const popularProducts = useMemo(() => {
    const ranked = popularIds.map((id) => products.find((product) => product.id === id)).filter((product): product is ShopProduct => Boolean(product));
    return ranked.length ? ranked : products.filter((product) => product.is_featured);
  }, [popularIds, products]);
  const sections = [
    { key: "popular", title: "Paling Laris", subtitle: "Pilihan favorit pelanggan", products: popularProducts },
    ...categories.map((category) => ({
      key: `category:${category.id}`,
      title: category.name,
      subtitle: category.description?.trim() || `Pilihan ${category.name.toLowerCase()} untuk menemani aktivitas`,
      products: products.filter((product) => product.category_id === category.id),
    })),
  ].map((section) => ({ ...section, products: section.products.filter(matchesSearch) }));
  const selectedSection = viewCategory ? sections.find((section) => section.key === viewCategory) : null;
  const coffeeProducts = products.filter((product) => {
    const category = categories.find((item) => item.id === product.category_id);
    return /(^|[^a-z])(coffee|kopi)([^a-z]|$)/i.test(`${category?.slug ?? ""} ${category?.name ?? ""}`) && product.stock > 0;
  });

  const updateQuantity = (product: ShopProduct, nextQuantity: number) => {
    setCart((current) => { if (nextQuantity <= 0) return current.filter((line) => line.product.id !== product.id); const quantity = Math.min(nextQuantity, product.stock); const existing = current.find((line) => line.product.id === product.id); if (existing) return current.map((line) => line.product.id === product.id ? { ...line, product, quantity } : line); return [...current, { product, quantity }]; });
  };

  const checkout = async () => {
    if (!cart.length) return;
    if (!user) { navigate("/auth", { state: { from: "/shop" } }); return; }
    setCheckoutLoading(true);
    try {
      const { data, error } = await db.rpc("shop_create_order", { _items: cart.map((line) => ({ product_id: line.product.id, quantity: line.quantity })), _idempotency_key: crypto.randomUUID() });
      if (error) throw error;
      const created = Array.isArray(data) ? data[0] : data;
      if (!created?.order_id) throw new Error("Pesanan tidak berhasil dibuat");
      localStorage.removeItem("td-shop-cart");
      sessionStorage.setItem("td-shop-cart-clear-on-open", "1");
      setCart([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      navigate(`/shop/orders/${created.order_id}`, { replace: true });
    } catch (error: any) { toast.error(error?.message?.replace("Error: ", "") ?? "Checkout gagal. Stok mungkin baru saja berubah."); } finally { setCheckoutLoading(false); }
  };

  const redeemCoupon = async () => {
    if (!user) { navigate("/auth", { state: { from: "/shop" } }); return; }
    if (!couponProductId) { toast.error("Pilih produk Coffee terlebih dahulu"); return; }
    setCouponRedeeming(true);
    try {
      const { data, error } = await db.rpc("shop_redeem_coffee_coupon", { _product_id: couponProductId, _redemption_key: crypto.randomUUID() });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      const { data: summaryData } = await db.rpc("shop_get_coupon_summary");
      const summary = Array.isArray(summaryData) ? summaryData[0] : summaryData;
      if (summary) setCouponSummary({ stamp_balance: Number(summary.stamp_balance ?? result?.remaining_stamps ?? 0), progress: Number(summary.progress ?? 0), stamps_remaining: Number(summary.stamps_remaining ?? 10), can_redeem: Boolean(summary.can_redeem) });
      setCouponProductId("");
      toast.success(`${result?.product_name ?? "Kopi"} berhasil ditukar dengan kupon`);
    } catch (error: any) { toast.error(error?.message?.replace("Error: ", "") ?? "Penukaran kupon gagal"); } finally { setCouponRedeeming(false); }
  };

  const renderCard = (product: ShopProduct) => <ProductCard key={product.id} product={product} quantity={cart.find((line) => line.product.id === product.id)?.quantity ?? 0} onSelect={() => setSelectedProduct(product)} onUpdateQuantity={(quantity) => updateQuantity(product, quantity)} />;

  return <div className="min-h-screen bg-[#f7f3f0] pb-28">
    <Header />
    <main className="container px-4 py-5">
      <section className="relative overflow-hidden rounded-[2rem] border border-sky-100 bg-gradient-to-br from-white via-[#f8f4f1] to-sky-50 px-4 py-5 shadow-[0_14px_35px_-24px_hsl(var(--brand-prussian)/0.45)] sm:px-6"><div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-sky-100/70 blur-2xl" /><div className="relative grid grid-cols-[minmax(0,0.88fr)_minmax(0,1.3fr)] items-center gap-4"><div><div className="ml-2 rounded-2xl bg-white/80 p-2 shadow-sm ring-1 ring-white sm:ml-4"><img src="/ruang-rasa-logo.png" alt="Ruang Rasa" className="h-24 w-full object-contain object-left sm:h-32" /></div></div><div className="space-y-4"><p className="max-w-[18rem] text-base font-bold leading-snug text-primary sm:text-2xl">Diskon pembelian hanya tersedia melalui website</p><div className="flex flex-wrap items-center gap-2"><Link to="/shop/orders" className="rounded-full border border-primary/15 bg-white/80 px-4 py-2 text-xs font-bold text-primary transition hover:bg-white">Riwayat</Link><button type="button" onClick={() => setCouponOpen(true)} className="rounded-full border border-primary/15 bg-white/80 px-4 py-2 text-xs font-bold text-primary transition hover:bg-white">Kupon</button></div></div></div></section>
      <section className="sticky top-0 z-20 -mx-4 mt-2 bg-[#f7f3f0]/95 px-4 py-3 backdrop-blur-md"><div className="relative"><Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari produk..." className="h-14 rounded-2xl border-[#e5ded8] bg-white pl-12 text-base shadow-[0_8px_24px_-18px_hsl(var(--brand-prussian)/0.5)] placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-sky-200" /></div></section>
      {couponOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => setCouponOpen(false)}><section id="coffee-stamp" onClick={(event) => event.stopPropagation()} className="mt-5 rounded-[1.5rem] border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-[0_12px_28px_-22px_rgba(146,64,14,0.45)]"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><Gift className="h-5 w-5 text-amber-700" /><h2 className="font-display text-xl font-bold text-primary">Coffee Stamp</h2></div><p className="mt-1 text-xs leading-5 text-amber-900/70">Kumpulkan 10 kupon dari pembelian Coffee dan tukarkan dengan kopi gratis.</p></div><div className="flex items-center gap-2"><Sparkles className="h-5 w-5 shrink-0 text-amber-500" /><button type="button" onClick={() => setCouponOpen(false)} className="rounded-full p-1 text-primary/60 hover:bg-amber-100" aria-label="Tutup kupon"><X className="h-5 w-5" /></button></div></div>{!user ? <button type="button" onClick={() => navigate("/auth", { state: { from: "/shop" } })} className="mt-4 w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground">Login untuk melihat kupon</button> : couponLoading ? <div className="mt-4 h-20 animate-pulse rounded-xl bg-amber-100/70" /> : <><div className="mt-4 flex items-center justify-between"><span className="text-sm font-semibold text-primary">{couponSummary?.stamp_balance ?? 0} kupon terkumpul</span><span className="text-xs font-medium text-amber-800">{couponSummary?.stamps_remaining ?? 10} lagi menuju hadiah</span></div><div className="mt-3 grid grid-cols-10 gap-1.5">{Array.from({ length: 10 }).map((_, index) => <span key={index} className={`flex aspect-square items-center justify-center rounded-full border text-[10px] font-bold ${index < (couponSummary?.progress ?? 0) ? "border-amber-500 bg-amber-400 text-white" : "border-amber-200 bg-white/80 text-amber-300"}`}>{index < (couponSummary?.progress ?? 0) ? "✓" : index + 1}</span>)}</div>{couponSummary?.can_redeem && <div className="mt-4 space-y-2"><label className="block text-xs font-semibold text-primary" htmlFor="coupon-product">Pilih kopi gratis</label><select id="coupon-product" value={couponProductId} onChange={(event) => setCouponProductId(event.target.value)} className="h-11 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm"><option value="">Pilih produk Coffee</option>{coffeeProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select><Button type="button" onClick={redeemCoupon} disabled={couponRedeeming || !couponProductId} className="h-11 w-full rounded-xl bg-amber-600 font-bold text-white hover:bg-amber-700">{couponRedeeming ? "Menukar..." : "Tukar Kopi Gratis"}</Button></div>}</>}</section></div>}
      {viewCategory && <button type="button" onClick={() => setViewCategory(null)} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-accent"><ArrowLeft className="h-4 w-4" /> Kembali ke kategori</button>}
      {loading ? <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="space-y-3"><Skeleton className="aspect-square rounded-2xl" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-2/5" /></div>)}</div> : selectedSection ? <section className="mt-6"><div className="mb-4"><h2 className="font-display text-2xl font-bold text-primary">{selectedSection.title}</h2><p className="mt-1 text-xs text-muted-foreground">{selectedSection.products.length} produk tersedia</p></div>{selectedSection.products.length ? <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-3">{selectedSection.products.map(renderCard)}</div> : <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center"><Package className="mx-auto h-10 w-10 text-muted-foreground/50" /><p className="mt-3 font-semibold">Produk belum tersedia</p></div>}</section> : <div className="mt-8 space-y-14">{sections.map((section) => <section key={section.key}><div className="mb-4 flex items-end justify-between gap-3"><div><div className="mb-2 h-1 w-9 rounded-full bg-accent" /><h2 className="font-display text-2xl font-bold tracking-tight text-primary">{section.title}</h2><p className="mt-1 text-sm text-muted-foreground">{section.subtitle}</p></div><button type="button" onClick={() => setViewCategory(section.key)} className="shrink-0 rounded-full px-2 py-1 text-sm font-bold text-accent transition hover:bg-emerald-50">Lihat Semua <ArrowRight className="ml-1 inline h-4 w-4" /></button></div>{section.products.length ? <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{section.products.slice(0, 10).map(renderCard)}</div> : <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">Belum ada produk di kategori ini.</div>}</section>)}</div>}
      <div className="mt-8 flex justify-center"><button type="button" onClick={() => setCartOpen(true)} className="relative rounded-full border border-border bg-card p-3 text-foreground shadow-sm" aria-label="Buka keranjang"><ShoppingCart className="h-5 w-5" />{itemCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">{itemCount}</span>}</button></div>
    </main>
    {itemCount > 0 && <div className="pointer-events-none fixed bottom-[88px] left-1/2 z-30 w-[calc(100%-2rem)] max-w-[480px] -translate-x-1/2"><button type="button" onClick={() => setCartOpen(true)} className="pointer-events-auto ml-auto flex items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-accent-foreground shadow-xl shadow-accent/20 transition hover:scale-[1.02]"><span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/15"><ShoppingCart className="h-4 w-4" /><span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-accent">{itemCount}</span></span><span className="text-right"><span className="block text-[10px] font-medium opacity-80">Keranjang</span><span className="block text-sm font-bold">{formatRupiah(subtotal)}</span></span></button></div>}
    <BottomNav />
    {selectedProduct && <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={() => setSelectedProduct(null)}><div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-background shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}><div className="relative aspect-[4/3] overflow-hidden bg-muted sm:rounded-t-3xl">{selectedProduct.image_url ? <img src={selectedProduct.image_url} alt={selectedProduct.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><ShoppingBag className="h-12 w-12 text-muted-foreground/35" /></div>}<button type="button" onClick={() => setSelectedProduct(null)} className="absolute right-3 top-3 rounded-full bg-black/60 p-2 text-white" aria-label="Tutup detail produk"><X className="h-5 w-5" /></button></div><div className="space-y-4 p-5"><div><h2 className="font-display text-2xl font-bold">{selectedProduct.name}</h2><p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{selectedProduct.description || "Tidak ada deskripsi produk."}</p></div><div className="flex flex-wrap items-center gap-2"><span className="text-2xl font-bold text-accent">{formatRupiah(selectedProduct.final_price)}</span>{selectedProduct.discount_enabled && selectedProduct.discount_amount > 0 && <><span className="text-sm text-muted-foreground line-through">{formatRupiah(selectedProduct.price)}</span><span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-700">-{getProductDiscountPercent(selectedProduct)}%</span></>}</div><p className={`text-sm font-semibold ${selectedProduct.stock > 0 ? "text-emerald-700" : "text-muted-foreground"}`}>{selectedProduct.stock > 0 ? "Tersedia" : "Habis"}</p>{selectedProduct.stock > 0 && <Button type="button" className="h-11 w-full rounded-xl" onClick={() => { updateQuantity(selectedProduct, (cart.find((item) => item.product.id === selectedProduct.id)?.quantity ?? 0) + 1); setSelectedProduct(null); }}>Tambah ke keranjang</Button>}</div></div></div>}
    {cartOpen && <div className="fixed inset-0 z-50 bg-black/40" onClick={() => setCartOpen(false)}><div className="absolute inset-x-0 bottom-0 mx-auto max-w-[480px] rounded-t-3xl bg-background p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="mb-4 flex items-center justify-between"><div><h2 className="font-display text-xl font-bold">Keranjang</h2><p className="text-xs text-muted-foreground">{itemCount} item dipilih</p></div><button type="button" onClick={() => setCartOpen(false)} className="rounded-full p-2 hover:bg-muted"><X className="h-5 w-5" /></button></div><div className="max-h-[48dvh] space-y-3 overflow-y-auto">{cart.map((line) => <div key={line.product.id} className="grid grid-cols-[4rem_minmax(0,1fr)_auto] gap-3 rounded-2xl border border-border/60 p-3"><div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">{line.product.image_url && <img src={line.product.image_url} alt="" className="h-full w-full object-cover" />}</div><div className="min-w-0"><div className="flex min-w-0 items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold">{line.product.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatRupiah(line.product.final_price)} × {line.quantity}</p></div><p className="shrink-0 text-sm font-bold">{formatRupiah(line.product.final_price * line.quantity)}</p></div><div className="mt-2 flex items-center gap-2"><button type="button" onClick={() => updateQuantity(line.product, line.quantity - 1)} className="rounded-lg border border-border p-1" aria-label={`Kurangi ${line.product.name}`}><Minus className="h-3.5 w-3.5" /></button><span className="w-5 text-center text-xs font-bold">{line.quantity}</span><button type="button" onClick={() => updateQuantity(line.product, line.quantity + 1)} disabled={line.quantity >= line.product.stock} className="rounded-lg border border-border p-1 disabled:opacity-40" aria-label={`Tambah ${line.product.name}`}><Plus className="h-3.5 w-3.5" /></button></div></div><button type="button" onClick={() => updateQuantity(line.product, 0)} className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center self-start rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive" aria-label={`Hapus ${line.product.name}`} title="Hapus dari keranjang"><Trash2 className="h-4 w-4" /></button></div>)}</div><div className="mt-5 border-t border-border pt-4"><div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Subtotal</span><span className="text-xl font-bold">{formatRupiah(subtotal)}</span></div><Button className="mt-4 h-12 w-full rounded-xl" disabled={!cart.length} onClick={() => setCheckoutOpen(true)}>Lanjut Checkout <ArrowRight className="ml-2 h-4 w-4" /></Button></div></div></div>}
    {checkoutOpen && <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => !checkoutLoading && setCheckoutOpen(false)}><div className="w-full max-w-md rounded-t-3xl bg-background p-5 sm:rounded-3xl" onClick={(event) => event.stopPropagation()}><div className="flex items-center justify-between"><h2 className="font-display text-xl font-bold">Konfirmasi Pesanan</h2><button type="button" onClick={() => setCheckoutOpen(false)} disabled={checkoutLoading} className="rounded-full p-2 hover:bg-muted"><X className="h-5 w-5" /></button></div><div className="mt-4 rounded-2xl bg-muted/60 p-4"><div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Total produk</span><span>{itemCount} item</span></div><div className="mt-2 flex items-center justify-between"><span className="font-semibold">Total pembayaran</span><span className="text-xl font-bold text-accent">{formatRupiah(subtotal)}</span></div></div><div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">Setelah checkout, pesanan berstatus <strong>Menunggu Konfirmasi Pembayaran</strong>. Anda akan melihat instruksi pembayaran.</div><Button className="mt-5 h-12 w-full rounded-xl" onClick={checkout} disabled={checkoutLoading}>{checkoutLoading ? "Membuat pesanan..." : "Buat Pesanan"}</Button></div></div>}
  </div>;
}
