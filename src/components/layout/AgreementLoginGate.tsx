import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, FileText, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { supabase } from "../../supabase";

type PendingAgreement = {
  template_id: number;
  company_id: number | null;
  title: string;
  content: string;
  agreement_type: "staff_nda" | "partner_agreement" | string;
  template_version: number;
  require_reacceptance: boolean;
};

type ParsedClause = { id?: number | string; title?: string; text?: string };

function parseAgreementBody(raw: string): { preamble?: string; clauses: ParsedClause[] } {
  if (!raw) return { clauses: [] };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.clauses)) {
      return {
        preamble: parsed.preamble || undefined,
        clauses: parsed.clauses,
      };
    }
  } catch {
    // Plain-text template
  }
  return {
    clauses: [{ id: 1, title: "Terms & Conditions", text: String(raw) }],
  };
}

export default function AgreementLoginGate() {
  const { user, role, signOut } = useAuthStore();
  const [pending, setPending] = useState<PendingAgreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const [acceptedCheck, setAcceptedCheck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadPending = useCallback(async () => {
    if (!user || role === "admin") {
      setPending([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { data, error: fetchErr } = await supabase
        .from("my_pending_agreements")
        .select("*");
      if (fetchErr) throw fetchErr;
      setPending((data as PendingAgreement[]) || []);
    } catch (err: any) {
      console.error("Agreement gate load error:", err);
      setPending([]);
    } finally {
      setLoading(false);
    }
  }, [user, role]);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const activeAgreement = pending[0] || null;

  useEffect(() => {
    setScrolledToEnd(false);
    setAcceptedCheck(false);
    setError("");

    const timer = window.setTimeout(() => {
      const el = scrollRef.current;
      if (el && el.scrollHeight <= el.clientHeight + 24) {
        setScrolledToEnd(true);
      }
    }, 100);

    return () => window.clearTimeout(timer);
  }, [activeAgreement?.template_id]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || scrolledToEnd) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      setScrolledToEnd(true);
    }
  };

  const handleAccept = async () => {
    if (!activeAgreement || !scrolledToEnd || !acceptedCheck || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const { error: rpcErr } = await supabase.rpc("record_agreement_acceptance", {
        p_template_id: activeAgreement.template_id,
        p_user_agent: navigator.userAgent || null,
        p_ip: null,
      });
      if (rpcErr) throw rpcErr;
      setPending((prev) => prev.slice(1));
    } catch (err: any) {
      setError(err.message || "Could not record acceptance. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !activeAgreement) return null;

  const { preamble, clauses } = parseAgreementBody(activeAgreement.content);
  const typeLabel =
    activeAgreement.agreement_type === "partner_agreement"
      ? "PARTNER AGREEMENT"
      : "STAFF NDA";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="agreement-gate-title"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <header className="shrink-0 border-b border-slate-200 bg-[#f8fafc] px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
                  {typeLabel}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                  v{activeAgreement.template_version}
                </span>
                {pending.length > 1 && (
                  <span className="text-[11px] font-semibold text-slate-500">
                    1 of {pending.length} required
                  </span>
                )}
              </div>
              <h2
                id="agreement-gate-title"
                className="mt-2 text-xl font-bold tracking-tight text-[#0f172a]"
              >
                {activeAgreement.title}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Please read the full agreement below and confirm acceptance to continue.
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a]">
              <FileText size={18} aria-hidden="true" />
            </div>
          </div>
        </header>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-700"
        >
          {preamble && (
            <p className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4 text-[13px] text-slate-700">
              {preamble}
            </p>
          )}

          {clauses.map((clause, idx) => (
            <div key={clause.id ?? idx} className="space-y-1.5">
              {clause.title && (
                <h3 className="text-sm font-bold text-[#0f172a]">
                  {clause.title}
                </h3>
              )}
              <p className="whitespace-pre-wrap text-[13px] text-slate-600">
                {clause.text}
              </p>
            </div>
          ))}

          <div className="flex items-center gap-2 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>
              Acceptance records your employee ID, timestamp (UTC), device agent, and a unique audit UUID.
            </span>
          </div>
        </div>

        <footer className="shrink-0 space-y-3 border-t border-slate-200 bg-[#f8fafc] px-6 py-4">
          {error && (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              <AlertCircle size={14} className="shrink-0" />
              {error}
            </p>
          )}

          {!scrolledToEnd && (
            <p className="text-xs font-medium text-amber-800">
              Scroll to the bottom of the agreement to enable acceptance.
            </p>
          )}

          <label
            className={`flex items-start gap-2.5 text-xs font-semibold ${
              scrolledToEnd ? "cursor-pointer text-[#0f172a]" : "cursor-not-allowed text-slate-400"
            }`}
          >
            <input
              type="checkbox"
              disabled={!scrolledToEnd || submitting}
              checked={acceptedCheck}
              onChange={(e) => setAcceptedCheck(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1f2f7a] focus:ring-[#1f2f7a]"
            />
            <span>
              I have read and agree to the terms of this {activeAgreement.title} (v{activeAgreement.template_version}).
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void signOut()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
            >
              <LogOut size={14} /> Sign Out
            </button>

            <button
              type="button"
              disabled={!scrolledToEnd || !acceptedCheck || submitting}
              onClick={() => void handleAccept()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#1f2f7a] px-6 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
            >
              {submitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Recording...
                </>
              ) : (
                <>
                  <Check size={15} /> Accept & Continue
                </>
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}