import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type Settings = { profile_complete_bonus: number; default_attendance_points: number };

export type AdminData = {
  events: any[];
  programs: any[];
  settings: Settings;
  setSettings: (s: Settings) => void;
  redemptions: any[];
  registrations: any[];
  attendance: any[];
  profiles: any[];
  onlineCount: number;
  reloadEvents: () => Promise<void>;
  reloadPrograms: () => Promise<void>;
  reloadRegistrations: () => Promise<void>;
  reloadRedemptions: () => Promise<void>;
  reloadProfiles: () => Promise<void>;
};

export function useAdminData(): AdminData {
  const { isAdmin, isCashier } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [settings, setSettings] = useState<Settings>({ profile_complete_bonus: 50, default_attendance_points: 10 });
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const lastVisibilityReloadAt = useRef(0);

  const loadEvents = async () => {
    if (isCashier) return;
    if (!isAdmin) {
      const { data, error } = await supabase
        .from("events")
        .select("id,title,status,starts_at,ends_at,points_reward,is_recurring,recurring_until,registration_type")
        .eq("status", "active")
        .order("starts_at", { ascending: false });
      if (error) console.error("loadStaffEvents", error);
      setEvents(data ?? []);
      return;
    }

    const { data, error } = await supabase
      .from("events")
      .select("id,title,description,venue,city,starts_at,ends_at,status,gender,event_type,poster_url,group_link,registration_link,points_reward,program_id,created_by,created_at,updated_at,success_message,is_pinned,allow_group_registration,is_recurring,recurring_days,recurring_start_time,recurring_end_time,recurring_until,registration_type,price,min_infaq,max_infaq,max_participants,payment_category_id,qris_method_id,speaker,is_online,youtube_url,episode_count,episode_youtube_urls,google_pixel_id, programs(id, name, code)")
      .order("status", { ascending: true }) // active < finished < archived
      .order("is_pinned", { ascending: false })
      .order("starts_at", { ascending: false });
    if (error) console.error("loadEvents", error);
    setEvents(data ?? []);
  };
  const loadPrograms = async () => {
    if (!isAdmin) return;
    const { data } = await supabase.from("programs")
      .select("id,name,code,description,gender_restriction,category,created_at,updated_at")
      .order("name");
    setPrograms(data ?? []);
  };
  const loadSettings = async () => {
    if (!isAdmin) return;
    const { data } = await supabase.from("app_settings").select("*");
    if (data) {
      const s: any = { profile_complete_bonus: 50, default_attendance_points: 10 };
      data.forEach((row: any) => { s[row.key] = row.value; });
      setSettings(s);
    }
  };

  /**
   * Load all redemptions without limit
   * Uses pagination internally to fetch all data efficiently
   */
  const loadRedemptions = async () => {
    if (isCashier) return;
    if (!isAdmin) {
      const { data, error } = await supabase.rpc("staff_get_redemption_queue");
      if (error) {
        console.error("loadStaffRedemptions error:", error);
        setRedemptions([]);
        return;
      }
      setRedemptions((data ?? []).map((row) => ({
        ...row,
        rewards: { name: row.reward_name },
        profiles: { full_name: row.profile_full_name, phone: row.profile_phone },
      })));
      return;
    }

    let allData: any[] = [];
    let page = 0;
    const pageSize = 500;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("redemptions")
        .select("id, status, cost_points, created_at, user_id, reward_id, rewards(name), profiles:user_id(full_name, email, phone)")
        .order("created_at", { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (error) {
        console.error("loadRedemptions error:", error);
        break;
      }

      if (!data || data.length === 0) {
        hasMore = false;
      } else {
        allData = allData.concat(data);
        page++;
        if (data.length < pageSize) {
          hasMore = false;
        }
      }
    }

    setRedemptions(allData);
  };

  /**
   * Load all registrations without limit
   * Uses pagination internally to fetch all data efficiently
   */
  const loadRegistrations = async () => {
    if (isCashier) return;
    if (!isAdmin) {
      const { data, error } = await supabase.rpc("staff_get_payment_queue");
      if (error) {
        console.error("loadStaffPayments error:", error);
        setRegistrations([]);
        return;
      }
      setRegistrations((data ?? []).map((row) => ({
        ...row,
        profiles: { full_name: row.profile_full_name, phone: row.profile_phone },
      })));
      return;
    }

    let allData: any[] = [];
    let page = 0;
    const pageSize = 500;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("registrations")
        .select("id, created_at, event_id, user_id, payment_status, amount_paid, donor_message, payment_proof_url, paid_at, position, guest_name, guest_phone, guest_gender, registered_by, registrant:registered_by(full_name), events(title, programs(name), registration_type), profiles:user_id(full_name, email, phone, gender, city)")
        .order("created_at", { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (error) {
        console.error("loadRegistrations error:", error);
        break;
      }

      if (!data || data.length === 0) {
        hasMore = false;
      } else {
        allData = allData.concat(data);
        page++;
        if (data.length < pageSize) {
          hasMore = false;
        }
      }
    }

    setRegistrations(allData);
  };

  /**
   * Load all attendance records without limit
   * Uses pagination internally to fetch all data efficiently
   */
  const loadAttendance = async () => {
    if (!isAdmin) return;
    let allData: any[] = [];
    let page = 0;
    const pageSize = 500;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("attendance")
        .select("id, scanned_at, event_id, user_id, points_awarded, profiles:user_id(full_name, gender, phone, city, email, birth_date, address)")
        .order("scanned_at", { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (error) {
        console.error("loadAttendance error:", error);
        break;
      }

      if (!data || data.length === 0) {
        hasMore = false;
      } else {
        allData = allData.concat(data);
        page++;
        if (data.length < pageSize) {
          hasMore = false;
        }
      }
    }

    setAttendance(allData);
  };

  const loadProfiles = async () => {
    if (!isAdmin) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, points")
      .order("full_name");
    if (error) console.error("loadProfiles error:", error);
    setProfiles(data ?? []);
  };

  const reloadAll = async () => {
    if (isCashier) return;
    if (!isAdmin) {
      await Promise.all([loadEvents(), loadRedemptions(), loadRegistrations()]);
      return;
    }
    await Promise.all([loadEvents(), loadPrograms(), loadSettings(), loadRedemptions(), loadRegistrations(), loadAttendance(), loadProfiles()]);
  };

  const reloadAfterVisibility = () => {
    if (document.visibilityState !== "visible") return;
    const now = Date.now();
    // Browsers can emit visibility/focus events several times when restoring a
    // background tab. Avoid firing the full admin query bundle repeatedly.
    if (now - lastVisibilityReloadAt.current < 1500) return;
    lastVisibilityReloadAt.current = now;
    void reloadAll();
  };

  useEffect(() => {
    if (isCashier) return;
    void reloadAll();

    if (!isAdmin) {
      const channel = supabase
        .channel(`staff-admin-events-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "events" }, loadEvents)
        .subscribe();
      const onVisibilityChange = reloadAfterVisibility;
      document.addEventListener("visibilitychange", onVisibilityChange);
      return () => {
        document.removeEventListener("visibilitychange", onVisibilityChange);
        supabase.removeChannel(channel);
      };
    }

    const ch = supabase
      .channel(`admin-realtime-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, loadSettings)
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, loadEvents)
      .on("postgres_changes", { event: "*", schema: "public", table: "programs" }, loadPrograms)
      .on("postgres_changes", { event: "*", schema: "public", table: "redemptions" }, loadRedemptions)
      .on("postgres_changes", { event: "*", schema: "public", table: "registrations" }, loadRegistrations)
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance" }, loadAttendance)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, loadProfiles)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") reloadAll();
      });

    const presence = supabase.channel("online-users", { config: { presence: { key: "admin" } } });
    presence.on("presence", { event: "sync" }, () => {
      setOnlineCount(Object.keys(presence.presenceState()).length);
    }).subscribe(async (status) => {
      if (status === "SUBSCRIBED") await presence.track({ at: Date.now() });
    });

    const onVis = reloadAfterVisibility;
    document.addEventListener("visibilitychange", onVis);

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      supabase.removeChannel(ch);
      supabase.removeChannel(presence);
    };
  }, [isAdmin, isCashier]);

  return { events, programs, settings, setSettings, redemptions, registrations, attendance, profiles, onlineCount, reloadEvents: loadEvents, reloadPrograms: loadPrograms, reloadRegistrations: loadRegistrations, reloadRedemptions: loadRedemptions, reloadProfiles: loadProfiles };
}
