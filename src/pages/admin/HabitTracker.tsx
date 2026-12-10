/* eslint-disable @typescript-eslint/no-explicit-any -- Habit Tracker tables are added by the accompanying Supabase migration. */
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { CalendarDays, CheckCircle2, Plus, Save, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { campaignDatesFromHijri, formatHijriDate, HIJRI_MONTHS_ID } from "@/lib/hijriCalendar";
import { HABIT_GOALS, HabitGoal } from "@/lib/ramadanHabit";

const db = supabase as any;
type Campaign = { id: string; name: string; start_date: string; end_date: string; is_active: boolean; hijri_year?: number; hijri_start_month?: number; hijri_start_day?: number };
type Item = { id: string; goal: HabitGoal; title_id: string; title_en: string; sort_order: number; is_active: boolean };
const goalLabels: Record<HabitGoal, string> = { quran: "Al-Qur'an", prayer: "Shalat", fasting: "Puasa", charity: "Sedekah" };

export default function AdminHabitTracker() {
  const { isAdmin } = useAuth();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [participants, setParticipants] = useState(0);
  const [progressDays, setProgressDays] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "Habit Tracker Ramadan", hijriYear: String(new Date().getFullYear() - 579), hijriDay: "1" });
  const [itemForm, setItemForm] = useState({ goal: "quran" as HabitGoal, titleId: "", titleEn: "" });

  const load = async () => {
    setLoading(true);
    const { data: active } = await db.from("ramadan_campaigns").select("*").eq("is_active", true).maybeSingle();
    setCampaign(active);
    if (active) {
      setForm({ name: active.name, hijriYear: String(active.hijri_year ?? new Date().getFullYear() - 579), hijriDay: String(active.hijri_start_day ?? 1) });
      const [{ data: checklist }, { count: participantCount }, { count: progressCount }] = await Promise.all([
        db.from("ramadan_checklist_items").select("id,goal,title_id,title_en,sort_order,is_active").eq("campaign_id", active.id).order("goal").order("sort_order"),
        db.from("ramadan_participants").select("id", { count: "exact", head: true }).eq("campaign_id", active.id),
        db.from("ramadan_daily_progress").select("id", { count: "exact", head: true }).eq("campaign_id", active.id),
      ]);
      setItems(checklist ?? []); setParticipants(participantCount ?? 0); setProgressDays(progressCount ?? 0);
    } else { setItems([]); setParticipants(0); setProgressDays(0); }
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  if (!isAdmin) return <Navigate to="/admin/dashboard" replace />;
  const dates = campaignDatesFromHijri(Number(form.hijriYear), 7, Number(form.hijriDay));
  const saveCampaign = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!Number.isInteger(Number(form.hijriYear)) || Number(form.hijriYear) < 1300 || Number(form.hijriDay) < 1 || Number(form.hijriDay) > 30) { toast.error("Tahun dan tanggal Hijriah tidak valid"); return; }
    setSaving(true);
    const payload = { name: form.name.trim() || "Habit Tracker Ramadan", start_date: dates.startDate, end_date: dates.endDate, is_active: true, hijri_year: Number(form.hijriYear), hijri_start_month: 7, hijri_start_day: Number(form.hijriDay), calendar_system: "islamic-umalqura" };
    const result = campaign ? await db.from("ramadan_campaigns").update(payload).eq("id", campaign.id) : await db.from("ramadan_campaigns").insert(payload);
    if (result.error) toast.error(result.error.message); else { toast.success("Program Hijriah tersimpan"); await load(); }
    setSaving(false);
  };
  const addItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!campaign || !itemForm.titleId.trim() || !itemForm.titleEn.trim()) return;
    const { error } = await db.from("ramadan_checklist_items").insert({ campaign_id: campaign.id, goal: itemForm.goal, title_id: itemForm.titleId.trim(), title_en: itemForm.titleEn.trim(), sort_order: items.filter((item) => item.goal === itemForm.goal).length });
    if (error) toast.error(error.message); else { setItemForm({ goal: "quran", titleId: "", titleEn: "" }); await load(); toast.success("Checklist ditambahkan"); }
  };
  const toggleItem = async (item: Item) => { const { error } = await db.from("ramadan_checklist_items").update({ is_active: !item.is_active }).eq("id", item.id); if (error) toast.error(error.message); else await load(); };

  return <div className="space-y-6"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Habit Tracker</p><h1 className="font-display text-3xl font-bold">Pengaturan Habit Tracker</h1><p className="mt-1 text-sm text-muted-foreground">Kelola program, periode Hijriah, checklist, dan pantau penggunaan oleh peserta.</p></div>
    <div className="grid gap-4 sm:grid-cols-3"><Card><CardContent className="flex items-center gap-3 p-4"><CalendarDays className="h-5 w-5 text-accent" /><div><p className="text-xs text-muted-foreground">Periode</p><p className="font-semibold">{campaign ? `${formatHijriDate(campaign.start_date)} – ${formatHijriDate(campaign.end_date)}` : "Belum diatur"}</p></div></CardContent></Card><Card><CardContent className="flex items-center gap-3 p-4"><Users className="h-5 w-5 text-accent" /><div><p className="text-xs text-muted-foreground">Peserta</p><p className="font-semibold">{participants}</p></div></CardContent></Card><Card><CardContent className="flex items-center gap-3 p-4"><CheckCircle2 className="h-5 w-5 text-accent" /><div><p className="text-xs text-muted-foreground">Progres tersimpan</p><p className="font-semibold">{progressDays} hari</p></div></CardContent></Card></div>
    <Card><CardHeader><CardTitle>Program dan periode Hijriah</CardTitle></CardHeader><CardContent><form onSubmit={saveCampaign} className="grid gap-4 md:grid-cols-4"><div className="space-y-1.5 md:col-span-2"><Label>Nama program</Label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></div><div className="space-y-1.5"><Label>Tahun Hijriah</Label><Input type="number" min="1300" value={form.hijriYear} onChange={(event) => setForm({ ...form, hijriYear: event.target.value })} required /></div><div className="space-y-1.5"><Label>Tanggal mulai Rajab</Label><Input type="number" min="1" max="30" value={form.hijriDay} onChange={(event) => setForm({ ...form, hijriDay: event.target.value })} required /></div><div className="rounded-xl bg-muted p-3 text-sm md:col-span-3">Mulai: <strong>{formatHijriDate(dates.startDate)}</strong><br />90 hari Hijriah berakhir pada: <strong>{formatHijriDate(dates.endDate)}</strong><br /><span className="text-xs text-muted-foreground">Kalender teknis memakai Umm al-Qura dan tanggal Masehi hanya disimpan sebagai indeks pencarian.</span></div><Button type="submit" disabled={saving} className="self-end"><Save className="mr-2 h-4 w-4" />{saving ? "Menyimpan..." : "Simpan program"}</Button></form></CardContent></Card>
    <Card><CardHeader><CardTitle>Checklist amalan</CardTitle></CardHeader><CardContent className="space-y-4">{!campaign ? <p className="text-sm text-muted-foreground">Simpan program terlebih dahulu.</p> : <><form onSubmit={addItem} className="grid gap-3 rounded-xl border border-dashed p-4 md:grid-cols-4"><select className="h-10 rounded-md border bg-background px-3 text-sm" value={itemForm.goal} onChange={(event) => setItemForm({ ...itemForm, goal: event.target.value as HabitGoal })}>{HABIT_GOALS.map((goal) => <option key={goal} value={goal}>{goalLabels[goal]}</option>)}</select><Input placeholder="Nama Indonesia" value={itemForm.titleId} onChange={(event) => setItemForm({ ...itemForm, titleId: event.target.value })} /><Input placeholder="English label" value={itemForm.titleEn} onChange={(event) => setItemForm({ ...itemForm, titleEn: event.target.value })} /><Button type="submit"><Plus className="mr-2 h-4 w-4" />Tambah</Button></form><div className="divide-y">{items.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm"><div><span className="mr-2 rounded-full bg-muted px-2 py-1 text-xs">{goalLabels[item.goal]}</span>{item.title_id}<span className="ml-2 text-muted-foreground">/ {item.title_en}</span></div><Button size="sm" variant="outline" onClick={() => toggleItem(item)}>{item.is_active ? "Nonaktifkan" : "Aktifkan"}</Button></div>)}{!items.length && <p className="py-4 text-sm text-muted-foreground">Belum ada checklist. Tambahkan sesuai daftar amalan yang telah disepakati.</p>}</div></>}</CardContent></Card>
  </div>;
}
