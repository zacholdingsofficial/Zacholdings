type AlertChannel = "email" | "whatsapp";

type AlertPayload = {
  channels: AlertChannel[];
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

type ChannelResult = {
  channel: AlertChannel;
  status: "sent" | "skipped" | "failed";
  id?: string;
  error?: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildEmailHtml(payload: AlertPayload) {
  const company = escapeHtml(payload.companyName || "Zac Holdings");
  const subject = escapeHtml(payload.subject);
  const message = escapeHtml(payload.message).replace(/\n/g, "<br/>");
  const actionButton =
    payload.actionUrl && /^https?:\/\//i.test(payload.actionUrl)
      ? `<p style="margin:24px 0 0 0;">
           <a href="${escapeHtml(payload.actionUrl)}"
              style="display:inline-block;background:#1f2f7a;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 20px;border-radius:999px;">
             ${escapeHtml(payload.actionLabel || "Open Workspace")}
           </a>
         </p>`
      : "";

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f4f7fc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="padding:20px 24px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
        <span style="display:inline-block;background:#eff5ff;color:#2563eb;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;padding:4px 10px;border-radius:999px;">
          ${company}
        </span>
        <h1 style="margin:12px 0 0 0;font-size:18px;line-height:1.3;color:#0f172a;">${subject}</h1>
      </div>
      <div style="padding:24px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin:0;">${message}</p>
        ${actionButton}
      </div>
      <div style="padding:14px 24px;border-top:1px solid #f1f5f9;background:#f8fafc;font-size:11px;color:#64748b;">
        Automated notification from ${company} Business OS.
      </div>
    </div>
  </body>
</html>`;
}

async function authorizeRequest(req: any): Promise<boolean> {
  const webhookSecret = process.env.ALERTS_WEBHOOK_SECRET;
  const headerSecret = req.headers?.["x-webhook-secret"];
  if (webhookSecret && headerSecret && headerSecret === webhookSecret) {
    return true;
  }

  const authHeader = String(req.headers?.authorization || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!token || !supabaseUrl || !supabaseAnonKey) return false;

  try {
    const verifyRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
      },
    });
    return verifyRes.ok;
  } catch {
    return false;
  }
}

async function sendResendEmail(payload: AlertPayload): Promise<ChannelResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ALERTS_FROM_EMAIL;
  const recipients = Array.isArray(payload.emailTo)
    ? payload.emailTo.filter(Boolean)
    : payload.emailTo
    ? [payload.emailTo]
    : [];

  if (!apiKey || !from) {
    return {
      channel: "email",
      status: "skipped",
      error: "RESEND_API_KEY or ALERTS_FROM_EMAIL is not configured.",
    };
  }
  if (recipients.length === 0) {
    return {
      channel: "email",
      status: "skipped",
      error: "No email recipient provided.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: payload.subject,
        html: buildEmailHtml(payload),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        channel: "email",
        status: "failed",
        error: data?.message || `Resend returned ${res.status}`,
      };
    }

    return { channel: "email", status: "sent", id: data?.id };
  } catch (err: any) {
    return {
      channel: "email",
      status: "failed",
      error: err?.message || "Email dispatch error.",
    };
  }
}

async function sendWhatsAppAlert(payload: AlertPayload): Promise<ChannelResult> {
  const rawPhone = String(payload.whatsappTo || "").replace(/\D/g, "");
  if (!rawPhone) {
    return {
      channel: "whatsapp",
      status: "skipped",
      error: "No WhatsApp number provided.",
    };
  }
  const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
  const textBody = [
    `*${payload.subject}*`,
    payload.message,
    payload.actionUrl ? `Link: ${payload.actionUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  // Option A: Custom WhatsApp Bot / Gateway Webhook
  const customWebhook = process.env.WHATSAPP_WEBHOOK_URL;
  if (customWebhook) {
    try {
      const res = await fetch(customWebhook, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.WHATSAPP_WEBHOOK_SECRET
            ? { "x-webhook-secret": process.env.WHATSAPP_WEBHOOK_SECRET }
            : {}),
        },
        body: JSON.stringify({
          to: phone,
          eventType: payload.eventType,
          message: textBody,
          companyName: payload.companyName || null,
        }),
      });
      if (!res.ok) {
        return {
          channel: "whatsapp",
          status: "failed",
          error: `WhatsApp webhook returned ${res.status}`,
        };
      }
      return { channel: "whatsapp", status: "sent" };
    } catch (err: any) {
      return {
        channel: "whatsapp",
        status: "failed",
        error: err?.message || "WhatsApp webhook error.",
      };
    }
  }

  // Option B: Meta WhatsApp Cloud API
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken) {
    return {
      channel: "whatsapp",
      status: "skipped",
      error: "WhatsApp credentials are not configured.",
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: phone,
          type: "text",
          text: { body: textBody },
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        channel: "whatsapp",
        status: "failed",
        error: data?.error?.message || `Meta API returned ${res.status}`,
      };
    }

    return {
      channel: "whatsapp",
      status: "sent",
      id: data?.messages?.[0]?.id,
    };
  } catch (err: any) {
    return {
      channel: "whatsapp",
      status: "failed",
      error: err?.message || "WhatsApp Cloud API error.",
    };
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }

  const isAuthorized = await authorizeRequest(req);
  if (!isAuthorized) {
    return res.status(401).json({ ok: false, error: "Unauthorized." });
  }

  const payload = (typeof req.body === "string"
    ? JSON.parse(req.body || "{}")
    : req.body || {}) as AlertPayload;

  if (!payload.subject?.trim() || !payload.message?.trim()) {
    return res
      .status(400)
      .json({ ok: false, error: "subject and message are required." });
  }

  const channels = Array.isArray(payload.channels) ? payload.channels : [];
  if (channels.length === 0) {
    return res
      .status(400)
      .json({ ok: false, error: "At least one channel is required." });
  }

  const tasks: Promise<ChannelResult>[] = [];
  if (channels.includes("email")) tasks.push(sendResendEmail(payload));
  if (channels.includes("whatsapp")) tasks.push(sendWhatsAppAlert(payload));

  const results = await Promise.all(tasks);
  const hasFailure = results.some((r) => r.status === "failed");

  return res.status(hasFailure ? 207 : 200).json({
    ok: !hasFailure,
    results,
  });
}