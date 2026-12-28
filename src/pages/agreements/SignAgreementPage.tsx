import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { supabase } from "../../supabase";

type ClauseItem = { id?: number | string; title?: string; text?: string };

type PublicAgreement = {
  id: string;
  company_id: number;
  customer_id: number;
  title: string;
  content: string;
  status: "pending" | "signed" | "rejected" | string;
  template_version: number;
  created_at: string;
  signed_at: string | null;
  accepted_at: string | null;
  accepted_uuid: string | null;
  client_signature: string | null;
  rejection_reason: string | null;
  company: { name: string | null; logo_url: string | null } | null;
  customer: { name: string | null; profile_image_url: string | null } | null;
};

function safeParseContent(raw?: string | null) {
  const defaultHeader = {
    showMaster: true,
    showCompany: true,
    showClient: true,
  };
  if (!raw) {
    return {
      header: defaultHeader,
      preamble: "",
      clauses: [] as ClauseItem[],
      companySignature: null as string | null,
      clientSignature: null as string | null,
    };
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        header: parsed.header || defaultHeader,
        preamble: typeof parsed.preamble === "string" ? parsed.preamble : "",
        clauses: Array.isArray(parsed.clauses)
          ? (parsed.clauses as ClauseItem[])
          : [],
        companySignature: parsed.companySignature || null,
        clientSignature: parsed.clientSignature || null,
      };
    }
  } catch {
    // Plain-text agreement fallback
  }
  return {
    header: defaultHeader,
    preamble: "",
    clauses: [{ id: 1, title: "Agreement Terms", text: String(raw) }],
    companySignature: null,
    clientSignature: null,
  };
}

function SignaturePad({
  onChange,
  initialValue,
}: {
  onChange: (dataUrl: string | null) => void;
  initialValue: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && initialValue) {
      const ctx = canvas.getContext("2d");
      const img = new Image();
      img.onload = () => {
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        ctx?.drawImage(img, 0, 0);
      };
      img.src = initialValue;
    }
  }, [initialValue]);

  const getCoordinates = (canvas: HTMLCanvasElement, e: any) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.nativeEvent.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.nativeEvent.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoordinates(canvas, e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    setIsDrawing(true);
  };

  const draw = (e: any) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoordinates(canvas, e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL("image/png"));
    }
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      onChange(null);
    }
  };

  return (
    <div className="w-full space-y-2.5">
      <div className="overflow-hidden rounded-xl border-2 border-dashed border-slate-200 bg-white touch-none">
        <canvas
          ref={canvasRef}
          width={600}
          height={200}
          className="h-[150px] w-full cursor-crosshair"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
      </div>
      <div className="flex items-center justify-between px-1">
        <p className="text-[11px] font-medium text-slate-400">
          Draw your signature inside the box
        </p>
        <button
          type="button"
          onClick={clear}
          className="text-xs font-bold text-rose-600 transition hover:text-rose-700"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

export default function SignAgreementPage() {
  const { id } = useParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [agreement, setAgreement] = useState<PublicAgreement | null>(null);

  const [clientSignatureData, setClientSignatureData] = useState<string | null>(
    null
  );
  const [isAgreed, setIsAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const documentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchAgreement = async () => {
      if (!id) {
        setError("This agreement link is invalid.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const { data, error: rpcError } = await supabase.rpc(
          "get_public_agreement",
          { p_id: id }
        );
        if (rpcError) throw rpcError;
        if (!data) {
          throw new Error(
            "This agreement link is invalid, expired, or has been removed."
          );
        }
        setAgreement(data as PublicAgreement);
      } catch (err: any) {
        setError(
          err.message ||
            "This agreement link is invalid, expired, or does not exist."
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchAgreement();
  }, [id]);

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !clientSignatureData || !isAgreed || isSubmitting) return;
    setIsSubmitting(true);
    setActionError("");

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "respond_to_public_agreement",
        {
          p_id: id,
          p_action: "sign",
          p_signature: clientSignatureData,
          p_reason: null,
          p_user_agent: navigator.userAgent || null,
        }
      );
      if (rpcError) throw rpcError;
      if (data) setAgreement(data as PublicAgreement);
    } catch (err: any) {
      setActionError(err.message || "Failed to record signature.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!id || isSubmitting) return;
    if (!rejectionReason.trim()) {
      setActionError("Please enter a brief reason or requested change.");
      return;
    }

    setIsSubmitting(true);
    setActionError("");
    try {
      const { data, error: rpcError } = await supabase.rpc(
        "respond_to_public_agreement",
        {
          p_id: id,
          p_action: "reject",
          p_signature: null,
          p_reason: rejectionReason.trim(),
          p_user_agent: navigator.userAgent || null,
        }
      );
      if (rpcError) throw rpcError;
      if (data) setAgreement(data as PublicAgreement);
      setShowRejectBox(false);
    } catch (err: any) {
      setActionError(err.message || "Could not submit your response.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const downloadPDF = () => {
    if (!documentRef.current || !agreement) return;
    const printWindow = window.open("", "", "width=800,height=900");
    if (!printWindow) {
      return alert("Please allow pop-ups to download the PDF.");
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>${agreement.title}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; line-height: 1.6; padding: 40px; max-width: 800px; margin: 0 auto; }
            h1 { font-size: 22px; text-align: center; margin-bottom: 20px; text-transform: uppercase; letter-spacing: 0.5px; }
            .clause { margin-bottom: 20px; }
            .clause h3 { font-size: 15px; margin: 0 0 5px 0; }
            .clause p { font-size: 14px; margin: 0; text-align: justify; white-space: pre-wrap; }
            .print-header-layout { display: flex; align-items: flex-end; justify-content: space-between; border-bottom: 2px solid #f1f5f9; padding-bottom: 1.5rem; margin-bottom: 2rem; gap: 1rem; }
            .print-logo-box { width: 33.33%; display: flex; flex-direction: column; }
            .print-logo-left { align-items: flex-start; text-align: left; }
            .print-logo-center { align-items: center; text-align: center; }
            .print-logo-right { align-items: flex-end; text-align: right; }
            .print-img { height: 48px; width: auto; max-width: 140px; object-fit: contain; margin-bottom: 6px; }
            .print-brand-name { font-size: 11px; font-weight: bold; color: #334155; text-transform: uppercase; letter-spacing: 0.05em; }
            .print-sig-block { margin-top: 60px; display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 20px; page-break-inside: avoid; }
            .print-sig-col { display: flex; flex-direction: column; align-items: center; }
            .print-sig-img { height: 64px; max-width: 150px; object-fit: contain; margin-bottom: 10px; }
            .print-sig-space { height: 64px; margin-bottom: 10px; }
            .print-sig-line { border-top: 1px solid #94a3b8; width: 220px; padding-top: 8px; font-size: 12px; color: #64748b; text-align: center; white-space: nowrap; }
            .timestamp { font-size: 10px; color: #64748b; margin-top: 5px; text-align: center; }
          </style>
        </head>
        <body>
          ${documentRef.current.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#f4f7fc] p-4">
        <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#1f2f7a]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
          Loading Document...
        </p>
      </div>
    );
  }

  if (error || !agreement) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f4f7fc] p-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-[#0f172a]">
            Document Unavailable
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  const parsed = safeParseContent(agreement.content);
  const headerData = parsed.header;
  const clausesData = parsed.clauses;
  const companySig = parsed.companySignature;
  const clientSig = agreement.client_signature || parsed.clientSignature;

  const isSigned = agreement.status === "signed";
  const isRejected = agreement.status === "rejected";
  const signedTimestamp = agreement.accepted_at || agreement.signed_at;

  const companyName = agreement.company?.name || "Zac Holdings";
  const customerName = agreement.customer?.name || "Client";
  const hasClientLogo = Boolean(agreement.customer?.profile_image_url);
  const hasSubLogo = Boolean(agreement.company?.logo_url);
  const showClientSection = headerData.showClient && hasClientLogo;
  const showSubSection = headerData.showCompany && hasSubLogo;

  const preambleText =
    parsed.preamble ||
    `This Agreement is entered into on ${new Date(
      agreement.created_at
    ).toLocaleDateString()}, by and between ${companyName} ("Company") and ${customerName} ("Client").`;

  return (
    <div className="min-h-dvh bg-[#f4f7fc] px-4 py-8 font-sans text-[#0f172a] sm:px-6 sm:py-10">
      {/* Top Bar */}
      <div className="mx-auto mb-6 flex max-w-[1160px] flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-block rounded-full bg-[#eff5ff] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
              {companyName}
            </span>
            <h2 className="mt-0.5 text-base font-bold text-[#0f172a]">
              Document Verification Portal
            </h2>
          </div>
        </div>

        {isSigned && (
          <button
            type="button"
            onClick={downloadPDF}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#142352] px-5 text-xs font-semibold text-white transition hover:bg-[#0f172a]"
          >
            <Download className="h-4 w-4" /> Download Signed PDF
          </button>
        )}
      </div>

      <div className="mx-auto flex max-w-[1160px] flex-col items-start gap-6 lg:flex-row">
        {/* Document Preview */}
        <div className="flex min-h-[820px] w-full flex-1 flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-12">
          <div ref={documentRef} className="flex flex-1 flex-col">
            <div className="print-header-layout mb-8 flex shrink-0 items-end justify-between gap-4 border-b-2 border-slate-100 pb-6">
              {headerData.showMaster ? (
                <div className="print-logo-box print-logo-left flex w-1/3 flex-col items-start">
                  <img
                    src="/logo.png"
                    className="print-img mb-1.5 h-11 w-auto max-w-[140px] object-contain object-left"
                    alt="Zac Holdings"
                  />
                  <span className="print-brand-name text-[10px] font-bold uppercase tracking-widest text-slate-600">
                    Zac Holdings
                  </span>
                </div>
              ) : (
                <div className="print-logo-box w-1/3" />
              )}

              {showClientSection ? (
                <div className="print-logo-box print-logo-center flex w-1/3 flex-col items-center text-center">
                  <img
                    src={agreement.customer!.profile_image_url!}
                    className="print-img mb-1.5 h-11 w-auto max-w-[140px] object-contain object-center"
                    alt={customerName}
                  />
                  <span className="print-brand-name text-[10px] font-bold uppercase tracking-widest text-slate-600">
                    {customerName}
                  </span>
                </div>
              ) : (
                <div className="print-logo-box w-1/3" />
              )}

              {showSubSection ? (
                <div className="print-logo-box print-logo-right flex w-1/3 flex-col items-end text-right">
                  <img
                    src={agreement.company!.logo_url!}
                    className="print-img mb-1.5 h-11 w-auto max-w-[140px] object-contain object-right"
                    alt={companyName}
                  />
                  <span className="print-brand-name text-[10px] font-bold uppercase tracking-widest text-slate-600">
                    {companyName}
                  </span>
                </div>
              ) : (
                <div className="print-logo-box w-1/3" />
              )}
            </div>

            <h1 className="mb-6 shrink-0 text-center text-xl font-bold uppercase tracking-wide text-[#0f172a] sm:text-2xl">
              {agreement.title}
            </h1>

            <p className="mb-8 shrink-0 text-justify text-sm leading-relaxed text-slate-700">
              {preambleText}
            </p>

            <div className="flex-1 space-y-6">
              {clausesData.map((clause, index) => (
                <div key={clause.id ?? index} className="clause">
                  {clause.title && (
                    <h3 className="mb-1 text-[15px] font-bold text-[#0f172a]">
                      {clause.title}
                    </h3>
                  )}
                  <p className="whitespace-pre-wrap text-justify text-sm leading-relaxed text-slate-700">
                    {clause.text}
                  </p>
                </div>
              ))}
            </div>

            <div className="print-sig-block mt-20 flex shrink-0 items-end justify-between gap-4 pb-4">
              <div className="print-sig-col flex flex-col items-center">
                {companySig ? (
                  <img
                    src={companySig}
                    className="print-sig-img mb-2 h-16 w-32 object-contain"
                    alt="Company Signature"
                  />
                ) : (
                  <div className="print-sig-space mb-2 h-16" />
                )}
                <div className="print-sig-line w-36 border-t border-slate-400 pt-2 text-center text-xs font-medium text-slate-500 sm:w-56">
                  <strong className="text-[#0f172a]">{companyName}</strong>
                  <br />
                  Authorized Representative
                </div>
              </div>

              <div className="print-sig-col flex flex-col items-center">
                {isSigned && clientSig ? (
                  <img
                    src={clientSig}
                    className="print-sig-img mb-2 h-16 w-32 object-contain"
                    alt="Client Signature"
                  />
                ) : (
                  <div className="print-sig-space mb-2 h-16" />
                )}
                <div className="print-sig-line w-36 border-t border-slate-400 pt-2 text-center text-xs font-medium text-slate-500 sm:w-56">
                  <strong className="text-[#0f172a]">{customerName}</strong>
                  <br />
                  Client Signature
                </div>
                {isSigned && signedTimestamp && (
                  <p className="timestamp mt-1.5 text-[10px] tabular-nums text-slate-400">
                    Signed: {new Date(signedTimestamp).toLocaleString()}
                  </p>
                )}
              </div>
            </div>

            {isSigned && (
              <div className="mt-6 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-[11px] text-slate-500">
                <span className="font-semibold text-[#0f172a]">
                  Audit Ref:
                </span>{" "}
                <span className="font-mono">
                  {agreement.accepted_uuid || agreement.id}
                </span>{" "}
                · Version v{agreement.template_version || 1}
              </div>
            )}
          </div>
        </div>

        {/* Response Panel */}
        <aside className="w-full shrink-0 lg:sticky lg:top-8 lg:w-[380px]">
          {isSigned ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-[#0f172a]">
                Agreement Accepted
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                This document is signed and locked. You can download a copy at
                any time using the button above.
              </p>

              <div className="mt-5 space-y-2 rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4 text-center">
                {clientSig && (
                  <img
                    src={clientSig}
                    className="mx-auto h-12 object-contain"
                    alt="Your Signature"
                  />
                )}
                {signedTimestamp && (
                  <p className="text-xs font-semibold tabular-nums text-slate-700">
                    {new Date(signedTimestamp).toLocaleString()}
                  </p>
                )}
                <p className="truncate font-mono text-[10px] text-slate-400">
                  Ref: {agreement.accepted_uuid || agreement.id}
                </p>
              </div>
            </div>
          ) : isRejected ? (
            <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <XCircle className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-[#0f172a]">
                Changes Requested
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                You declined this version of the agreement. The team has been
                notified and can send an updated revision.
              </p>
              {agreement.rejection_reason && (
                <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 p-3 text-left text-xs text-rose-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                    Note Submitted
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">
                    {agreement.rejection_reason}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <h3 className="text-base font-bold text-[#0f172a]">
                Review & Respond
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Read the full agreement on the left, then draw your signature
                below to accept or request revisions.
              </p>

              {actionError && (
                <p
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{actionError}</span>
                </p>
              )}

              {!showRejectBox ? (
                <form onSubmit={handleSign} className="mt-5 space-y-4">
                  <SignaturePad
                    onChange={setClientSignatureData}
                    initialValue={clientSignatureData}
                  />

                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      required
                      checked={isAgreed}
                      onChange={(e) => setIsAgreed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1f2f7a] focus:ring-[#1f2f7a]"
                    />
                    <span className="select-none text-xs leading-relaxed text-slate-600">
                      I have read this agreement and consent to sign it
                      electronically.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={!clientSignatureData || !isAgreed || isSubmitting}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Sign & Accept Document"
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setActionError("");
                      setShowRejectBox(true);
                    }}
                    className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                  >
                    Decline / Request Changes
                  </button>
                </form>
              ) : (
                <div className="mt-5 space-y-4">
                  <label className="grid gap-1.5 text-xs font-semibold text-slate-600">
                    <span>Reason or Requested Changes *</span>
                    <textarea
                      rows={4}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Describe what needs to be updated..."
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                    />
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setActionError("");
                        setShowRejectBox(false);
                      }}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleReject()}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Submit Decline"
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}