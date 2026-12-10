/* eslint-disable @typescript-eslint/no-explicit-any -- Habit Tracker tables are added by the accompanying Supabase migration. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, HeartHandshake, Loader2, Moon, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useT } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { HABIT_GOALS, HabitGoal, dayNumber, isoToday, phaseForDay, validateGoals } from "@/lib/ramadanHabit";
import { formatHijriDate } from "@/lib/hijriCalendar";

const GOALS: { key: HabitGoal; id: string; en: string; icon: string }[] = [
  { key: "quran", id: "Al-Qur'an", en: "Qur'an", icon: "آ" },
  { key: "prayer", id: "Shalat", en: "Prayer", icon: "☽" },
  { key: "fasting", id: "Puasa", en: "Fasting", icon: "☀" },
  { key: "charity", id: "Sedekah", en: "Charity", icon: "♥" },
];

type Campaign = { id: string; name: string; start_date: string; end_date: string };
type Item = { id: string; goal: HabitGoal; title_id: string; title_en: string; sort_order: number };
type Participant = { id: string; campaign_id: string; goals: HabitGoal[] };
type RecordRow = { id?: string; progress_date: string; completed_item_ids: string[]; is_udzur: boolean };
const db = supabase as any;

export default function RamadanHabitTracker() {
  const { t, lang } = useT();
  const { user, loading: authLoading } = useAuth();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [selectedGoals, setSelectedGoals] = useState<HabitGoal[]>([]);
  const [checked, setChecked] = useState<string[]>([]);
  const [udzur, setUdzur] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const today = isoToday();

  const load = async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const { data: active } = await db.from("ramadan_campaigns").select("id,name,start_date,end_date,hijri_year,hijri_start_month,hijri_start_day").eq("is_active", true).maybeSingle();
    setCampaign(active);
    if (!active) { setLoading(false); return; }
    const { data: own } = await db.from("ramadan_participants").select("id,campaign_id,goals").eq("campaign_id", active.id).eq("user_id", user.id).maybeSingle();
    setParticipant(own);
    if (!own) { setLoading(false); return; }
    setSelectedGoals(own.goals);
    const [{ data: checklist }, { data: progress }] = await Promise.all([
      db.from("ramadan_checklist_items").select("id,goal,title_id,title_en,sort_order").eq("campaign_id", active.id).eq("is_active", true).in("goal", own.goals).order("sort_order"),
      db.from("ramadan_daily_progress").select("id,progress_date,completed_item_ids,is_udzur").eq("participant_id", own.id).order("progress_date"),
    ]);
    const rows = progress ?? [];
    setItems(checklist ?? []);
    setRecords(rows);
    const todayRecord = rows.find((row: RecordRow) => row.progress_date === today);
    setChecked(todayRecord?.completed_item_ids ?? []);
    setUdzur(todayRecord?.is_udzur ?? false);
    setLoading(false);
  };

  // The loader intentionally follows the authenticated user, not every local state change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [user?.id]);

  const day = campaign ? dayNumber(campaign.start_date, today) : 0;
  const phase = phaseForDay(day);
  const isBefore = day < 1;
  const isFinished = day > 90;
  const week = Math.max(0, Math.min(12, Math.floor((Math.max(day, 1) - 1) / 7)));
  const trend = participant && campaign ? weeklyTrend(records, campaign.start_date, week, items.length) : "same";
  const completedCount = checked.length;

  const toggleGoal = (goal: HabitGoal) => {
    setSelectedGoals((current) => current.includes(goal) ? current.filter((item) => item !== goal) : current.length < 3 ? [...current, goal] : current);
  };

  const startJourney = async () => {
    if (!user || !campaign || !validateGoals(selectedGoals)) return;
    setSaving(true);
    const { data, error } = await db.from("ramadan_participants").insert({ campaign_id: campaign.id, user_id: user.id, goals: selectedGoals }).select("id,campaign_id,goals").single();
    if (error) toast.error(error.message.includes("goals") ? t("Pilih 1–3 tujuan.") : t("Belum dapat memulai perjalanan."));
    else { setParticipant(data); await load(); toast.success(t("Perjalananmu dimulai.")); }
    setSaving(false);
  };

  const saveToday = async () => {
    if (!user || !participant || !campaign || isBefore || isFinished) return;
    setSaving(true);
    const { error } = await db.from("ramadan_daily_progress").upsert({ participant_id: participant.id, campaign_id: campaign.id, user_id: user.id, progress_date: today, completed_item_ids: udzur ? [] : checked, is_udzur: udzur }, { onConflict: "participant_id,progress_date" });
    if (error) toast.error(t("Progres belum tersimpan. Coba lagi."));
    else { toast.success(t("Progres hari ini tersimpan.")); await load(); }
    setSaving(false);
  };

  if (authLoading || (user && loading)) return <Card className="border-accent/20 bg-gradient-to-br from-accent/10 to-card"><CardContent className="flex items-center gap-3 p-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{t("Memuat perjalananmu…")}</CardContent></Card>;
  if (!campaign) return <Card className="border-accent/20 bg-gradient-to-br from-accent/10 to-card"><CardContent className="p-5"><div className="flex gap-3"><Moon className="mt-0.5 h-5 w-5 shrink-0 text-accent" /><div><h2 className="font-semibold">{t("Habit Tracker Ramadan")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("Kampanye berikutnya sedang disiapkan.")}</p></div></div></CardContent></Card>;
  if (!user) return <Card className="overflow-hidden border-accent/20 bg-gradient-to-br from-accent/15 via-card to-card"><CardContent className="p-5"><div className="flex items-start gap-3"><div className="rounded-2xl bg-accent/15 p-3 text-accent"><Sparkles className="h-5 w-5" /></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">{t("Perjalanan 90 hari")}</p><h2 className="mt-1 font-display text-xl font-semibold">{t("Tumbuhkan amal, satu hari demi satu hari")}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{t("Pilih tujuanmu, catat progres dengan tenang, dan lihat perjalananmu sendiri.")}</p><Button asChild className="mt-4 w-full"><Link to="/auth" onClick={() => { try { sessionStorage.setItem("postLoginRedirect", "/"); } catch { /* storage unavailable */ } }}>{t("Mulai perjalanan")}<ChevronRight className="ml-2 h-4 w-4" /></Link></Button></div></div></CardContent></Card>;
  if (!participant) return <Card className="border-accent/20 bg-gradient-to-br from-accent/10 to-card"><CardHeader className="p-5 pb-3"><CardTitle className="text-xl">{t("Pilih tujuanmu")}</CardTitle><CardDescription>{t("Pilih 1–3 tujuan untuk menjadi dasar checklist harian.")}</CardDescription></CardHeader><CardContent className="space-y-3 p-5 pt-2"><div className="grid grid-cols-2 gap-2">{GOALS.map((goal) => { const active = selectedGoals.includes(goal.key); return <button key={goal.key} type="button" onClick={() => toggleGoal(goal.key)} className={`rounded-2xl border p-3 text-left transition ${active ? "border-accent bg-accent/10 ring-1 ring-accent" : "border-border bg-card hover:border-accent/50"}`}><span className="flex items-center justify-between"><span className="text-lg text-accent">{goal.icon}</span>{active && <Check className="h-4 w-4 text-accent" />}</span><span className="mt-2 block text-sm font-medium">{lang === "en" ? goal.en : goal.id}</span></button>; })}</div><Button className="w-full" disabled={!validateGoals(selectedGoals) || saving} onClick={startJourney}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{t("Simpan tujuan")}</Button></CardContent></Card>;

  if (isFinished) return <Card className="border-accent/20 bg-gradient-to-br from-accent/15 to-card"><CardHeader className="p-5 pb-3"><CardTitle className="flex items-center gap-2 text-xl"><HeartHandshake className="h-5 w-5 text-accent" />{t("Ringkasan perjalanan")}</CardTitle><CardDescription>{t("Kampanye 90 hari telah selesai.")}</CardDescription></CardHeader><CardContent className="p-5 pt-2"><div className="rounded-2xl bg-accent/10 p-4"><p className="text-sm text-muted-foreground">{t("Hari terisi")}</p><p className="mt-1 text-3xl font-bold text-accent">{records.filter((record) => !record.is_udzur && record.completed_item_ids.length > 0).length}<span className="ml-1 text-base font-normal text-muted-foreground">/ 90</span></p></div><p className="mt-4 text-sm leading-6 text-muted-foreground">{t("Terima kasih telah menjaga perjalanan ini. Semoga menjadi kebiasaan yang terus tumbuh.")}</p></CardContent></Card>;

  return <Card className="border-accent/20 bg-gradient-to-br from-accent/10 via-card to-card"><CardHeader className="p-5 pb-3"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">{t("Habit Tracker Ramadan")}</p><CardTitle className="mt-1 text-xl">{phase ? t(phase.id) : t("Menuju perjalanan")}</CardTitle><CardDescription className="mt-1">{t("Hari")} {Math.max(day, 1)} / 90 · {campaign.name}</CardDescription><p className="mt-1 text-xs text-muted-foreground">{formatHijriDate(campaign.start_date)} – {formatHijriDate(campaign.end_date)}</p></div><div className="rounded-2xl bg-accent/15 p-2.5 text-accent"><ShieldCheck className="h-5 w-5" /></div></div><Progress value={Math.min(100, Math.max(0, day / 90 * 100))} className="mt-4 h-2" /></CardHeader><CardContent className="space-y-4 p-5 pt-2">{isBefore ? <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">{t("Perjalanan dimulai pada")} {formatHijriDate(campaign.start_date)}.</p> : <>{items.length === 0 ? <div className="rounded-2xl border border-dashed border-accent/30 p-4 text-sm leading-6 text-muted-foreground">{t("Checklist sedang disiapkan oleh admin. Tujuanmu sudah tersimpan.")}</div> : <div className="space-y-2">{items.map((item) => { const checkedItem = checked.includes(item.id); return <label key={item.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition ${checkedItem ? "border-accent bg-accent/10" : "border-border bg-card"}`}><input type="checkbox" checked={checkedItem} disabled={udzur} onChange={() => setChecked((current) => checkedItem ? current.filter((id) => id !== item.id) : [...current, item.id])} className="h-5 w-5 accent-[hsl(var(--accent))]" /><span className="min-w-0 flex-1 text-sm">{lang === "en" ? item.title_en : item.title_id}</span></label>; })}</div>}<button type="button" onClick={() => setUdzur((value) => !value)} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left text-sm transition ${udzur ? "border-accent bg-accent/10" : "border-border"}`}><span className={`flex h-5 w-5 items-center justify-center rounded-full border ${udzur ? "border-accent bg-accent text-accent-foreground" : "border-muted-foreground"}`}>{udzur && <Check className="h-3 w-3" />}</span><span className="flex-1">{t("Hari ini udzur")}</span><span className="text-xs text-muted-foreground">{t("tidak dihitung gagal")}</span></button><Button onClick={saveToday} disabled={saving} className="w-full">{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{t("Simpan progres")}<span className="ml-auto text-xs opacity-80">{udzur ? "—" : `${completedCount}/${items.length}`}</span></Button><div className="flex items-center justify-between rounded-2xl bg-muted/70 px-4 py-3 text-sm"><span className="text-muted-foreground">{t("Rekap pekan ini")}</span><span className={`font-semibold ${trend === "up" ? "text-emerald-600" : trend === "down" ? "text-amber-600" : "text-foreground"}`}>{trend === "up" ? t("Naik — diapresiasi") : trend === "down" ? t("Turun — disemangati") : t("Tetap — dijaga")}</span></div></>}</CardContent></Card>;
}
