import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { useAdmin } from "./AdminLayout";
import { Section } from "./components";
import { formatPhoneDisplay } from "@/lib/phone";

export default function RedemptionsPage() {
  const { redemptions, reloadRedemptions } = useAdmin();
  return (
    <>
      <div>
        <h1 className="font-display text-3xl font-bold">Penukaran Poin</h1>
        <p className="text-sm text-muted-foreground">verifikasi permintaan reward jamaah</p>
      </div>
      <Section title="Daftar Penukaran">
        {redemptions.length === 0 && <p className="text-sm text-muted-foreground">Belum ada penukaran.</p>}
        <div className="space-y-2">
          {redemptions.map((r) => <RedemptionRow key={r.id} r={r} onChanged={reloadRedemptions} />)}
        </div>
      </Section>
    </>
  );
}

function RedemptionRow({ r, onChanged }: { r: any; onChanged: () => Promise<void> }) {
  const update = async (status: string) => {
    const { error } = await supabase.rpc("staff_update_redemption", {
      _redemption_id: r.id,
      _status: status,
    });
    if (error) return toast.error(error.message);
    toast.success("Status diperbarui");
    await onChanged();
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 p-3 text-sm">
      <div>
        <p className="font-medium">{r.rewards?.name ?? "Reward"}</p>
        <p className="text-xs text-muted-foreground">
          {r.cost_points} pts · {new Date(r.created_at).toLocaleString("id-ID")}
        </p>
        {r.profiles?.phone ? (
          <a
            href={`https://wa.me/${r.profiles.phone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {formatPhoneDisplay(r.profiles.phone)}
          </a>
        ) : (
          <p className="text-[11px] text-muted-foreground">{r.user_id.slice(0, 8)}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs ${r.status === "approved" ? "bg-accent/15 text-accent" : r.status === "rejected" ? "bg-destructive/15 text-destructive" : "bg-muted"}`}>
          {r.status}
        </span>
        {r.status === "pending" && (
          <>
            <Button size="sm" variant="outline" onClick={() => update("approved")}>Setujui</Button>
            <Button size="sm" variant="outline" onClick={() => update("rejected")}>Tolak</Button>
          </>
        )}
      </div>
    </div>
  );
}
