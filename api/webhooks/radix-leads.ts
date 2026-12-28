import { createClient } from "@supabase/supabase-js";

interface RadixLeadPayload {
  client_name?: string;
  phone?: string;
  location?: string;
  company_slug?: string;
  notes?: string;
  is_ibp?: boolean;
}

export default async function handler(req: any, res: any) {
  // Handle CORS preflight
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-radix-api-key");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  // 1. Validate x-radix-api-key header
  const expectedKey = process.env.RADIX_WEBHOOK_API_KEY;
  const providedKey = req.headers["x-radix-api-key"] || req.headers["X-Radix-Api-Key"];

  if (!expectedKey) {
    return res.status(500).json({ error: "Server misconfigured: RADIX_WEBHOOK_API_KEY is missing." });
  }

  if (!providedKey || providedKey !== expectedKey) {
    return res.status(401).json({ error: "Unauthorized: Invalid x-radix-api-key." });
  }

  // 2. Initialize server-side Supabase client
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(500).json({ error: "Server misconfigured: Supabase credentials missing." });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // 3. Parse & validate payload
  const body: RadixLeadPayload =
    typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

  const clientName = body.client_name?.trim();
  const phone = body.phone?.trim();
  const location = body.location?.trim() || null;
  const companySlug = body.company_slug?.trim().toLowerCase();
  const notes = body.notes?.trim() || null;
  const isIbp = Boolean(body.is_ibp);

  if (!clientName || !phone || !companySlug) {
    return res.status(400).json({
      error: "Missing required fields: client_name, phone, and company_slug are required.",
    });
  }

  try {
    // 4. Resolve target company by slug (fallback to case-insensitive name match)
    let { data: company, error: compError } = await supabase
      .from("companies")
      .select("id, name, slug")
      .eq("slug", companySlug)
      .maybeSingle();

    if (compError) throw compError;

    if (!company) {
      const normalizedName = companySlug.replace(/[-_]+/g, " ");
      const { data: fallbackComp, error: fbError } = await supabase
        .from("companies")
        .select("id, name, slug")
        .ilike("name", `%${normalizedName}%`)
        .limit(1)
        .maybeSingle();

      if (fbError) throw fbError;
      company = fallbackComp;
    }

    if (!company) {
      return res.status(404).json({
        error: `Company not found for company_slug: "${companySlug}".`,
      });
    }

    // 5. Insert lead (DB trigger auto-links/creates customer_id in Master Client DB)
    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .insert({
        company_id: company.id,
        title: `${clientName}${isIbp ? " (IBP)" : ""}`,
        contact_name: clientName,
        phone,
        location,
        source: "radix_app",
        status: "new_lead",
        sla_status: "normal",
        expected_value: 0,
        is_ibp: isIbp,
        notes,
      })
      .select("id, company_id, customer_id, status, source, is_ibp, created_at")
      .single();

    if (leadError) throw leadError;

    // 6. Notify assigned company heads / ops managers
    const [{ data: directHeads }, { data: roleHeads }] = await Promise.all([
      supabase
        .from("employees")
        .select("id")
        .eq("company_id", company.id)
        .eq("access_level", "head"),
      supabase
        .from("employee_company_roles")
        .select("employee_id")
        .eq("company_id", company.id)
        .eq("access_level", "head"),
    ]);

    const recipientIds = Array.from(
      new Set([
        ...(directHeads || []).map((e: any) => Number(e.id)),
        ...(roleHeads || []).map((r: any) => Number(r.employee_id)),
      ])
    ).filter(Boolean);

    if (recipientIds.length > 0) {
      await supabase.from("notifications").insert(
        recipientIds.map((empId) => ({
          employee_id: empId,
          company_id: company.id,
          type: "radix_lead",
          title: `New RADIX${isIbp ? " IBP" : ""} Lead`,
          message: `${clientName} (${phone})${location ? ` · ${location}` : ""} received for ${company.name}.`,
          entity_type: "lead",
          entity_id: lead.id,
        }))
      );
    }

    return res.status(201).json({
      success: true,
      lead,
    });
  } catch (err: any) {
    console.error("RADIX webhook error:", err);
    return res.status(500).json({
      error: err?.message || "Internal server error while ingesting RADIX lead.",
    });
  }
}