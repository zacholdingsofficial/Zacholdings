import { supabase } from "../supabase";

export type AlertDispatchInput = {
  channels: ("email" | "whatsapp")[];
  eventType:
    | "sla_escalation"
    | "task_overdue"
    | "agreement_sent"
    | "agreement_signed"
    | "payment_verified"
    | "general";
  subject: string;
  message: string;
  companyName?: string;
  actionUrl?: string;
  actionLabel?: string;
  emailTo?: string | string[];
  whatsappTo?: string;
};

export async function dispatchExternalAlert(input: AlertDispatchInput) {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const token = session?.access_token;
    if (!token) {
      return { ok: false, error: "No active user session." };
    }

    const res = await fetch("/api/alerts/dispatch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });

    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(res.ok && data?.ok),
      results: data?.results || [],
      error: data?.error,
    };
  } catch (err: any) {
    return {
      ok: false,
      results: [],
      error: err?.message || "Failed to reach alert endpoint.",
    };
  }
}