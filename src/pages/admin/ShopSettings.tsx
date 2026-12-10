/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Shop types are generated after migration deployment. */
import { FormEvent, useEffect, useState } from "react";
import { CreditCard, MessageCircle, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Section } from "./components";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_SHOP_MESSAGE_TEMPLATES, ShopPaymentMethod } from "@/lib/shop";

const db = supabase as any;
const blankMethod = { id: "", name: "", method_type: "bank", account_name: "", account_number: "", qr_url: "", instructions: "", whatsapp_number: "", is_active: true, sort_order: 0 };

export default function ShopSettings() {
  const [methods, setMethods] = useState<ShopPaymentMethod[]>([]);
  const [method, setMethod] = useState<any>(blankMethod);
  const [cashierWhatsapp, setCashierWhatsapp] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [messageTemplates, setMessageTemplates] = useState<{ payment: string; ready: string; cancelled: string }>({ ...DEFAULT_SHOP_MESSAGE_TEMPLATES });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: methodData, error: methodError }, { data: settingData, error: settingError }] = await Promise.all([
      db.from("shop_payment_methods").select("*").order("sort_order").order("created_at"),
      db.from("shop_settings").select("key,value").in("key", ["cashier_whatsapp", "shop_pickup_instructions", "shop_message_payment", "shop_message_ready", "shop_message_cancelled"]),
    ]);
    if (methodError || settingError) {
      toast.error(methodError?.message ?? settingError?.message ?? "Pengaturan Shop belum tersedia. Terapkan migration Supabase Shop.");
    }
    setMethods((methodData ?? []) as ShopPaymentMethod[]);
    const settings = Object.fromEntries((settingData ?? []).map((item: any) => [item.key, item.value ?? ""]));
    setCashierWhatsapp(settings.cashier_whatsapp ?? "");
    setPickupInstructions(settings.shop_pickup_instructions ?? "");
    setMessageTemplates({
      payment: settings.shop_message_payment || DEFAULT_SHOP_MESSAGE_TEMPLATES.payment,
      ready: settings.shop_message_ready || DEFAULT_SHOP_MESSAGE_TEMPLATES.ready,
      cancelled: settings.shop_message_cancelled || DEFAULT_SHOP_MESSAGE_TEMPLATES.cancelled,
    });
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const saveSettings = async () => {
    setSaving(true);
    const { error } = await db.from("shop_settings").upsert([
      { key: "cashier_whatsapp", value: cashierWhatsapp.trim() },
      { key: "shop_pickup_instructions", value: pickupInstructions.trim() },
      { key: "shop_message_payment", value: messageTemplates.payment.trim() },
      { key: "shop_message_ready", value: messageTemplates.ready.trim() },
      { key: "shop_message_cancelled", value: messageTemplates.cancelled.trim() },
    ], { onConflict: "key" });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Pengaturan Shop tersimpan");
  };

  const saveMethod = async (event: FormEvent) => {
    event.preventDefault();
    if (!method.name.trim()) return toast.error("Nama metode pembayaran wajib diisi");
    const payload = { name: method.name.trim(), method_type: method.method_type, account_name: method.account_name.trim() || null, account_number: method.account_number.trim() || null, qr_url: method.qr_url.trim() || null, instructions: method.instructions.trim() || null, whatsapp_number: method.whatsapp_number.trim() || null, is_active: method.is_active, sort_order: Number(method.sort_order) || 0 };
    const result = method.id ? await db.from("shop_payment_methods").update(payload).eq("id", method.id) : await db.from("shop_payment_methods").insert(payload);
    if (result.error) return toast.error(result.error.message);
    toast.success(method.id ? "Metode pembayaran diperbarui" : "Metode pembayaran ditambahkan");
    setMethod(blankMethod);
    await load();
  };

  const removeMethod = async (id: string) => {
    if (!window.confirm("Hapus metode pembayaran ini?")) return;
    const { error } = await db.from("shop_payment_methods").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Metode pembayaran dihapus");
    await load();
  };

  if (loading) return <div className="py-12 text-center text-sm text-muted-foreground">Memuat pengaturan Shop...</div>;
  return <div className="w-full space-y-6">
    <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Shop Configuration</p><h1 className="font-display text-3xl font-bold">Pengaturan Shop</h1><p className="text-sm text-muted-foreground">Konfigurasi kontak Cashier dan informasi pembayaran manual yang dilihat user.</p></div>
    <Section title="Kontak Cashier & Pengambilan"><div className="grid gap-4 md:grid-cols-2"><div className="space-y-1.5"><Label>Nomor WhatsApp Cashier</Label><div className="relative"><MessageCircle className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={cashierWhatsapp} onChange={(event) => setCashierWhatsapp(event.target.value)} placeholder="628123456789" className="pl-9" /></div><p className="text-xs text-muted-foreground">Gunakan format internasional, contoh 628123456789.</p></div><div className="space-y-1.5"><Label>Instruksi pengambilan</Label><textarea value={pickupInstructions} onChange={(event) => setPickupInstructions(event.target.value)} className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Silakan ambil pesanan di..." /></div></div><div className="mt-5 space-y-4 border-t border-border/60 pt-5">
      <div><h3 className="font-semibold">Template pesan WhatsApp</h3><p className="text-xs text-muted-foreground">Pesan ini dipakai saat Cashier menghubungi user. Placeholder: <code>{"{nama}"}</code>, <code>{"{id}"}</code>, <code>{"{total}"}</code>, dan <code>{"{alasan}"}</code> (khusus pembatalan).</p></div>
      <div className="space-y-1.5"><Label>Pesan bukti pembayaran</Label><textarea value={messageTemplates.payment} onChange={(event) => setMessageTemplates({ ...messageTemplates, payment: event.target.value })} className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
      <div className="space-y-1.5"><Label>Pesan pesanan siap diambil</Label><textarea value={messageTemplates.ready} onChange={(event) => setMessageTemplates({ ...messageTemplates, ready: event.target.value })} className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
      <div className="space-y-1.5"><Label>Pesan pesanan dibatalkan</Label><textarea value={messageTemplates.cancelled} onChange={(event) => setMessageTemplates({ ...messageTemplates, cancelled: event.target.value })} className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
    </div><Button onClick={saveSettings} disabled={saving} className="mt-4"><Save className="mr-2 h-4 w-4" />{saving ? "Menyimpan..." : "Simpan Pengaturan"}</Button></Section>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.8fr)]"><Section title="Metode Pembayaran Aktif"><div className="space-y-3">{methods.length === 0 ? <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Belum ada metode pembayaran.</p> : methods.map((item) => <div key={item.id} className="rounded-2xl border border-border/60 p-4"><div className="flex items-start justify-between gap-2"><div><p className="flex items-center gap-2 font-semibold"><CreditCard className="h-4 w-4 text-accent" />{item.name}</p><p className="mt-1 text-xs text-muted-foreground">{item.method_type === "qris" ? "QRIS" : item.account_number || "Informasi manual"}{item.account_name ? ` · ${item.account_name}` : ""}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{item.is_active ? "Aktif" : "Nonaktif"}</span></div><div className="mt-3 flex gap-2"><Button type="button" variant="outline" size="sm" onClick={() => setMethod({ ...item, account_name: item.account_name ?? "", account_number: item.account_number ?? "", qr_url: item.qr_url ?? "", instructions: item.instructions ?? "", whatsapp_number: item.whatsapp_number ?? "" })}>Edit</Button><Button type="button" variant="ghost" size="sm" onClick={() => void removeMethod(item.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></div></div>)}</div></Section><Section title={method.id ? "Edit Metode" : "Tambah Metode"}><form onSubmit={saveMethod} className="space-y-3"><div className="space-y-1.5"><Label>Nama</Label><Input value={method.name} onChange={(event) => setMethod({ ...method, name: event.target.value })} placeholder="Bank BCA / QRIS Teras Dakwah" /></div><div className="space-y-1.5"><Label>Jenis</Label><select value={method.method_type} onChange={(event) => setMethod({ ...method, method_type: event.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="bank">Rekening Bank</option><option value="qris">QRIS</option><option value="other">Lainnya</option></select></div><div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Atas nama</Label><Input value={method.account_name} onChange={(event) => setMethod({ ...method, account_name: event.target.value })} /></div><div className="space-y-1.5"><Label>No. rekening</Label><Input value={method.account_number} onChange={(event) => setMethod({ ...method, account_number: event.target.value })} /></div></div><div className="space-y-1.5"><Label>URL gambar QRIS</Label><Input value={method.qr_url} onChange={(event) => setMethod({ ...method, qr_url: event.target.value })} placeholder="https://..." /></div><div className="space-y-1.5"><Label>Nomor WA khusus metode (opsional)</Label><Input value={method.whatsapp_number} onChange={(event) => setMethod({ ...method, whatsapp_number: event.target.value })} placeholder="628..." /></div><div className="space-y-1.5"><Label>Instruksi pembayaran</Label><textarea value={method.instructions} onChange={(event) => setMethod({ ...method, instructions: event.target.value })} className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={method.is_active} onChange={(event) => setMethod({ ...method, is_active: event.target.checked })} /> Tampilkan ke user</label><div className="flex gap-2"><Button type="submit" className="flex-1"><Plus className="mr-2 h-4 w-4" />{method.id ? "Simpan Perubahan" : "Tambah Metode"}</Button>{method.id && <Button type="button" variant="outline" onClick={() => setMethod(blankMethod)}>Batal</Button>}</div></form></Section></div>
  </div>;
}
