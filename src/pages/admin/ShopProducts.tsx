/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Shop types are generated after migration deployment. */
import { FormEvent, useEffect, useState } from "react";
import { Edit3, ImagePlus, Layers3, Plus, Save, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImagePicker } from "@/components/admin/ImagePicker";
import { Section } from "./components";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdminDraft } from "@/hooks/useAdminDraft";
import { calculateDiscountAmount, calculateFinalPrice, formatRupiah, getProductDiscountPercent, ShopCategory, ShopProduct } from "@/lib/shop";

const db = supabase as any;
const blankForm = { id: "", category_id: "", name: "", description: "", image_url: "", price: "", discount_enabled: false, discount_type: "percentage" as "percentage" | "fixed", discount_value: "0", stock: "0", is_available: true, is_featured: false };
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || crypto.randomUUID();

export default function ShopProducts() {
  const { user } = useAuth();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [form, setForm, clearFormDraft] = useAdminDraft(user?.id, "shop-product-form", blankForm);
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: categoryData, error: categoryError }, { data: productData, error: productError }] = await Promise.all([
      db.from("shop_product_categories").select("*").order("sort_order").order("name"),
      db.from("shop_products").select("*").order("created_at", { ascending: false }),
    ]);
    if (categoryError || productError) {
      toast.error(categoryError?.message ?? productError?.message ?? "Katalog Shop belum tersedia. Terapkan migration Supabase Shop.");
    }
    setCategories((categoryData ?? []) as ShopCategory[]);
    setProducts((productData ?? []).map((product: any) => ({ ...product, price: Number(product.price), discount_enabled: Boolean(product.discount_enabled), discount_type: product.discount_type === "fixed" ? "fixed" : "percentage", discount_value: Number(product.discount_value ?? 0), discount_amount: Number(product.discount_amount ?? 0), final_price: Number(product.final_price ?? product.price), stock: Number(product.stock), is_featured: Boolean(product.is_featured) })));
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const saveCategory = async (event: FormEvent) => {
    event.preventDefault();
    if (!categoryName.trim()) return;
    const payload = { name: categoryName.trim(), slug: slugify(categoryName), description: categoryDescription.trim() || null };
    let result = editingCategoryId
      ? await db.from("shop_product_categories").update(payload).eq("id", editingCategoryId)
      : await db.from("shop_product_categories").insert({ ...payload, sort_order: categories.length });
    if (result.error && /description.*schema cache|column.*description/i.test(result.error.message ?? "")) {
      const fallbackPayload = { name: payload.name, slug: payload.slug };
      result = editingCategoryId
        ? await db.from("shop_product_categories").update(fallbackPayload).eq("id", editingCategoryId)
        : await db.from("shop_product_categories").insert({ ...fallbackPayload, sort_order: categories.length });
      if (!result.error) toast.info("Kategori tersimpan. Terapkan migration deskripsi untuk menyimpan keterangannya.");
    }
    const { error } = result;
    if (error) return toast.error(error.message);
    setCategoryName(""); setCategoryDescription(""); setEditingCategoryId(null);
    toast.success(editingCategoryId ? "Kategori diperbarui" : "Kategori dibuat");
    await load();
  };

  const editCategory = (category: ShopCategory) => {
    setEditingCategoryId(category.id);
    setCategoryName(category.name);
    setCategoryDescription(category.description ?? "");
  };

  const editProduct = (product: ShopProduct) => setForm({ id: product.id, category_id: product.category_id ?? "", name: product.name, description: product.description ?? "", image_url: product.image_url ?? "", price: String(product.price), discount_enabled: product.discount_enabled, discount_type: product.discount_type, discount_value: String(product.discount_value), stock: String(product.stock), is_available: product.is_available, is_featured: product.is_featured });
  const reset = () => { clearFormDraft(); setForm(blankForm); };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return toast.error("Nama produk wajib diisi");
    const price = Number(form.price);
    const discountValue = Number(form.discount_value);
    const stock = Number(form.stock);
    if (!Number.isFinite(price) || price < 0) return toast.error("Harga tidak valid");
    if (!Number.isFinite(discountValue) || discountValue < 0 || (form.discount_type === "percentage" && discountValue > 100)) return toast.error(form.discount_type === "percentage" ? "Diskon persentase harus 0–100%" : "Nominal diskon tidak valid");
    if (!Number.isInteger(stock) || stock < 0) return toast.error("Stok harus berupa bilangan bulat");
    setSaving(true);
    try {
      const payload = { category_id: form.category_id || null, name: form.name.trim(), slug: slugify(form.name), description: form.description.trim() || null, image_url: form.image_url.trim() || null, price, discount_enabled: form.discount_enabled, discount_type: form.discount_type, discount_value: discountValue, stock, is_available: form.is_available, is_featured: form.is_featured };
      const result = form.id ? await db.from("shop_products").update(payload).eq("id", form.id) : await db.from("shop_products").insert(payload);
      if (result.error) throw result.error;
      toast.success(form.id ? "Produk diperbarui" : "Produk ditambahkan");
      reset();
      await load();
    } catch (error: any) {
      toast.error(error?.message ?? "Produk gagal disimpan");
    } finally {
      setSaving(false);
    }
  };

  const archiveProduct = async (product: ShopProduct) => {
    if (!window.confirm(`Nonaktifkan produk ${product.name}?`)) return;
    const { error } = await db.from("shop_products").update({ is_available: false }).eq("id", product.id);
    if (error) return toast.error(error.message);
    toast.success("Produk dinonaktifkan");
    await load();
  };

  const visible = products.filter((product) => `${product.name} ${product.description ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  return <div className="w-full space-y-6">
    <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Shop Catalog</p><h1 className="font-display text-3xl font-bold">Produk Shop</h1><p className="text-sm text-muted-foreground">Kelola katalog, foto, harga, diskon, dan status ketersediaan produk.</p></div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
      <Section title="Daftar Produk" action={<div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari produk..." className="h-9 w-44 pl-9" /></div>}>
        <div className="space-y-3">{loading ? <div className="py-10 text-center text-sm text-muted-foreground">Memuat produk...</div> : visible.length === 0 ? <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">Belum ada produk.</div> : visible.map((product) => <div key={product.id} className="flex gap-3 rounded-2xl border border-border/60 p-3"><div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-muted">{product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><ImagePlus className="h-7 w-7 text-muted-foreground/40" /></div>}</div><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div><h3 className="truncate text-sm font-semibold">{product.name}</h3><p className="mt-0.5 text-xs text-muted-foreground">{categories.find((category) => category.id === product.category_id)?.name ?? "Tanpa kategori"}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${product.is_available && product.stock > 0 ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{product.is_available ? (product.stock > 0 ? "Tersedia" : "Habis") : "Nonaktif"}</span></div><div className="mt-0.5 flex items-center justify-between gap-2"><div><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-accent">{formatRupiah(product.final_price)}</p>{product.discount_enabled && product.discount_amount > 0 && <><p className="text-[11px] text-muted-foreground line-through">{formatRupiah(product.price)}</p><span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">-{getProductDiscountPercent(product)}%</span></>}</div><p className={`text-[11px] font-semibold ${product.is_available && product.stock > 0 ? "text-emerald-700" : "text-muted-foreground"}`}>{product.is_available && product.stock > 0 ? "Tersedia" : product.is_available ? "Habis" : "Nonaktif"}</p></div><div className="flex gap-1"><Button type="button" variant="outline" size="sm" onClick={() => editProduct(product)}><Edit3 className="mr-1 h-3.5 w-3.5" />Edit</Button>{product.is_available && <Button type="button" variant="ghost" size="sm" onClick={() => void archiveProduct(product)} className="text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>}</div></div></div></div>)}</div>
      </Section>
      <div className="space-y-6">
        <Section title={form.id ? "Edit Produk" : "Tambah Produk"} action={form.id ? <button type="button" onClick={reset} className="text-xs text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button> : undefined}>
          <form onSubmit={saveProduct} className="space-y-4"><div className="space-y-1.5"><Label>Foto produk</Label><ImagePicker value={form.image_url} onChange={(value) => setForm((current) => ({ ...current, image_url: value }))} bucket="shop-products" /></div><div className="space-y-1.5"><Label>Nama produk</Label><Input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Contoh: Kaos Teras Dakwah" /></div><div className="space-y-1.5"><Label>Kategori</Label><select value={form.category_id} onChange={(event) => setForm((current) => ({ ...current, category_id: event.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">Tanpa kategori</option>{categories.filter((category) => category.is_active !== false).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div><div className="space-y-1.5"><Label>Deskripsi</Label><textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Deskripsi singkat produk" /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Harga asli (Rp)</Label><Input type="number" min="0" value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} /></div><div className="space-y-1.5"><Label>Stok</Label><Input type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm((current) => ({ ...current, stock: event.target.value }))} /></div></div><div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3"><label className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><input type="checkbox" checked={form.discount_enabled} onChange={(event) => setForm((current) => ({ ...current, discount_enabled: event.target.checked }))} /> Aktifkan diskon</label>{form.discount_enabled && <div className="mt-3 grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Jenis diskon</Label><select value={form.discount_type} onChange={(event) => setForm((current) => ({ ...current, discount_type: event.target.value as "percentage" | "fixed" }))} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="percentage">Persentase (%)</option><option value="fixed">Nominal (Rp)</option></select></div><div className="space-y-1.5"><Label>Besaran diskon</Label><Input type="number" min="0" max={form.discount_type === "percentage" ? "100" : undefined} step="0.01" value={form.discount_value} onChange={(event) => setForm((current) => ({ ...current, discount_value: event.target.value }))} /></div></div>}<div className="mt-3 flex items-center justify-between border-t border-emerald-200 pt-3 text-sm"><span className="text-emerald-900">Harga akhir</span><strong className="text-lg text-emerald-700">{formatRupiah(calculateFinalPrice(Number(form.price) || 0, form.discount_enabled, form.discount_type, Number(form.discount_value) || 0))}</strong></div>{form.discount_enabled && <p className="mt-1 text-xs text-emerald-800">Potongan: {formatRupiah(calculateDiscountAmount(Number(form.price) || 0, form.discount_enabled, form.discount_type, Number(form.discount_value) || 0))}</p>}</div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_featured} onChange={(event) => setForm((current) => ({ ...current, is_featured: event.target.checked }))} /> Tampilkan di Paling Laris jika belum ada data penjualan</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_available} onChange={(event) => setForm((current) => ({ ...current, is_available: event.target.checked }))} /> Produk ditampilkan dan dapat dipesan</label><Button type="submit" disabled={saving} className="w-full"><Save className="mr-2 h-4 w-4" />{saving ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Tambah Produk"}</Button></form>
        </Section>
        <Section title="Kategori Produk" action={editingCategoryId ? <button type="button" onClick={() => { setEditingCategoryId(null); setCategoryName(""); setCategoryDescription(""); }} className="text-xs text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button> : undefined}><form onSubmit={saveCategory} className="space-y-2"><Input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="Nama kategori baru" /><div className="flex gap-2"><Input value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)} placeholder="Keterangan singkat kategori" /><Button type="submit" size="icon" aria-label={editingCategoryId ? "Simpan kategori" : "Tambah kategori"}>{editingCategoryId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</Button></div></form><div className="mt-3 space-y-2">{categories.map((category) => <div key={category.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2 text-sm"><span className="flex min-w-0 items-center gap-2"><Layers3 className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0"><span className="block truncate font-medium">{category.name}</span>{category.description && <span className="block truncate text-xs text-muted-foreground">{category.description}</span>}</span></span><span className="flex shrink-0 items-center gap-2"><span className="text-xs text-muted-foreground">{category.is_active ? "Aktif" : "Nonaktif"}</span><Button type="button" variant="ghost" size="icon" onClick={() => editCategory(category)} aria-label={`Edit kategori ${category.name}`}><Edit3 className="h-3.5 w-3.5" /></Button></span></div>)}</div></Section>
      </div>
    </div>
  </div>;
}
