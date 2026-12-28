import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { getSubtreeCompanyIds, useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";
import {
  FileText,
  Plus,
  CheckCircle2,
  Clock,
  Copy,
  Trash2,
  PenTool,
  Loader2,
  Building2,
  UserCircle,
  ArrowRight,
  ImagePlus,
  ArrowLeft,
  XCircle,
  AlertTriangle,
  Download,
  FileSignature,
  X,
  Edit2,
  Eye,
  Lock,
} from "lucide-react";

type ClauseItem = { id: number; title: string; text: string };

type ParsedAgreementContent = {
  header: { showMaster: boolean; showCompany: boolean; showClient: boolean };
  preamble?: string;
  clauses: ClauseItem[];
  companySignature?: string | null;
  clientSignature?: string | null;
};

function safeParseAgreementContent(raw?: string | null): ParsedAgreementContent {
  const defaultHeader = { showMaster: true, showCompany: true, showClient: true };
  if (!raw) return { header: defaultHeader, clauses: [] };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        header: parsed.header || defaultHeader,
        preamble: parsed.preamble,
        clauses: Array.isArray(parsed.clauses) ? parsed.clauses : [],
        companySignature: parsed.companySignature ?? null,
        clientSignature: parsed.clientSignature ?? null,
      };
    }
  } catch {
    // Plain-text fallback (e.g., draft generated from Lead Pipeline)
  }
  return {
    header: defaultHeader,
    clauses: [{ id: 1, title: "Agreement Terms", text: String(raw) }],
  };
}

const compressImage = async (
  file: File,
  maxWidth = 400,
  quality = 0.8
): Promise<File> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
        }
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(
                new File(
                  [blob],
                  file.name.replace(/\.[^/.]+$/, "") + ".jpg",
                  { type: "image/jpeg", lastModified: Date.now() }
                )
              );
            } else {
              reject(new Error("Compression failed"));
            }
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

// --- INLINE SIGNATURE PAD COMPONENT ---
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
    <div className="space-y-3">
      <div className="border-2 border-slate-200 border-dashed rounded-xl overflow-hidden bg-white touch-none">
        <canvas
          ref={canvasRef}
          width={600}
          height={200}
          className="w-full h-[150px] cursor-crosshair"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
      </div>
      <div className="flex justify-between items-center px-1">
        <p className="text-[11px] text-slate-400">Draw signature inside the box</p>
        <button
          type="button"
          onClick={clear}
          className="text-[12px] font-bold text-rose-500 hover:text-rose-700 transition-colors"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

const SKELETONS: Record<"blank" | "nda" | "service", ClauseItem[]> = {
  blank: [],
  nda: [
    {
      id: 1,
      title: "1. Confidential Information",
      text: "The Receiving Party acknowledges that they will have access to confidential data, business plans, and intellectual property. This information remains the exclusive property of the Disclosing Party.",
    },
    {
      id: 2,
      title: "2. Non-Disclosure Obligations",
      text: "The Receiving Party agrees to strictly maintain the confidentiality of all shared information and shall not disclose, copy, or distribute it to any third party without prior written authorization.",
    },
  ],
  service: [
    {
      id: 1,
      title: "1. Scope of Services",
      text: "The Service Provider agrees to deliver the professional services outlined in the project brief. Any modifications to the scope must be agreed upon in writing by both parties.",
    },
    {
      id: 2,
      title: "2. Payment Terms",
      text: "The Client agrees to pay the stipulated fees according to the project milestones. Late payments may result in a temporary suspension of services.",
    },
  ],
};

export default function AgreementsPage() {
  const {
    agreementTemplates,
    clientAgreements,
    customers,
    projects,
    companies,
    fetchAllData,
  } = useDataStore();
  const { role, activeWorkspace, companyId, employeeId } = useAuthStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isOpsManager = role === "ops_manager";
  const canManageAgreements = isAdmin || isHead || isOpsManager;
  const canManageTemplates = isAdmin; // Matches agreement_templates_admin_write RLS
  const canDeleteAgreements = isAdmin; // Matches client_agreements_delete_admin RLS

  const [localCompanyId, setLocalCompanyId] = useState<string | null>(
    activeWorkspace ? activeWorkspace.toString() : null
  );

  // Sync admin workspace changes cleanly
  useEffect(() => {
    if (isAdmin) {
      setLocalCompanyId(activeWorkspace ? activeWorkspace.toString() : null);
    }
  }, [isAdmin, activeWorkspace]);

  // Parent Company 'head' rolls down across child sub-brands;
  // ops_manager stays strictly isolated to their assigned company.
  const scopeCompanyIds = useMemo<number[]>(() => {
    if (isAdmin) return companies.map((c: any) => Number(c.id));
    if (!companyId) return [];
    const rootId = Number(companyId);
    return isHead ? getSubtreeCompanyIds(companies, rootId) : [rootId];
  }, [isAdmin, companies, companyId, isHead]);

  const headSelectableCompanies = useMemo(() => {
    if (!isHead) return [];
    return companies.filter(
      (c: any) =>
        scopeCompanyIds.includes(Number(c.id)) && c.status === "active"
    );
  }, [isHead, companies, scopeCompanyIds]);

  const [headCompanyId, setHeadCompanyId] = useState<string | null>(
    companyId ? companyId.toString() : null
  );

  useEffect(() => {
    if (isHead && companyId) {
      setHeadCompanyId((prev) =>
        prev && scopeCompanyIds.includes(Number(prev))
          ? prev
          : companyId.toString()
      );
    }
  }, [isHead, companyId, scopeCompanyIds]);

  const [activeTab, setActiveTab] = useState<"agreements" | "templates">(
    "agreements"
  );
  const [agreementSubTab, setAgreementSubTab] = useState<
    "pending" | "signed" | "rejected"
  >("pending");

  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [viewingAgreement, setViewingAgreement] = useState<any>(null);

  const [generateStep, setGenerateStep] = useState<1 | 2>(1);
  const [isProcessing, setIsProcessing] = useState(false);

  // Template Editor State (Global Admin only)
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(
    null
  );
  const [templateTitle, setTemplateTitle] = useState("");
  const [templateHeader, setTemplateHeader] = useState({
    showMaster: true,
    showCompany: true,
    showClient: true,
  });
  const [templateClauses, setTemplateClauses] = useState<ClauseItem[]>([]);

  // Generation / Editing Agreement State
  const [editingAgreementId, setEditingAgreementId] = useState<string | null>(
    null
  );
  const [generateForm, setGenerateForm] = useState({
    template_id: "",
    customer_id: "",
    project_id: "",
  });
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftPreamble, setDraftPreamble] = useState("");
  const [draftClauses, setDraftClauses] = useState<ClauseItem[]>([]);

  const [clientLogoFile, setClientLogoFile] = useState<File | null>(null);
  const [clientLogoPreview, setClientLogoPreview] = useState<string | null>(
    null
  );
  const [companySignatureData, setCompanySignatureData] = useState<
    string | null
  >(null);

  const documentRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const effectiveCompanyId = isAdmin
    ? localCompanyId
    : isHead
    ? headCompanyId
    : companyId?.toString() || null;
  const currentCompany = companies.find(
    (c: any) => c.id?.toString() === effectiveCompanyId?.toString()
  );

  const companyCustomers = customers.filter(
    (c: any) => c.company_id?.toString() === effectiveCompanyId?.toString()
  );
  const companyProjects = projects.filter(
    (p: any) =>
      p.company_id?.toString() === effectiveCompanyId?.toString() &&
      p.customer_id?.toString() === generateForm.customer_id &&
      (!p.is_archived || p.id?.toString() === generateForm.project_id)
  );
  const companyTemplates = agreementTemplates.filter(
    (t: any) => t.company_id?.toString() === effectiveCompanyId?.toString()
  );
  const companyAgreements = clientAgreements.filter(
    (a: any) => a.company_id?.toString() === effectiveCompanyId?.toString()
  );

  const filteredAgreements = companyAgreements.filter(
    (a: any) => a.status === agreementSubTab
  );
  const selectedCustomer = customers.find(
    (c: any) => c.id.toString() === generateForm.customer_id
  );
  const selectedTemplate = companyTemplates.find(
    (t: any) => t.id.toString() === generateForm.template_id
  );
  const selectedProject = projects.find(
    (p: any) => p.id.toString() === generateForm.project_id
  );

  // Guard unauthorized roles (Staff & Central Marketing)
  if (!canManageAgreements) {
    return (
      <div className="mx-auto my-20 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Agreements Access Restricted
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Only Global Admins, Company Leads, and Ops Managers can access legal
          agreements and templates.
        </p>
      </div>
    );
  }

  // --- TEMPLATE EDITOR ACTIONS (GLOBAL ADMIN ONLY) ---
  const applySkeleton = (type: "blank" | "nda" | "service") =>
    setTemplateClauses(JSON.parse(JSON.stringify(SKELETONS[type])));
  const addClause = () =>
    setTemplateClauses([
      ...templateClauses,
      { id: Date.now(), title: "", text: "" },
    ]);
  const removeClause = (id: number) =>
    setTemplateClauses(templateClauses.filter((c) => c.id !== id));
  const updateClause = (id: number, field: "title" | "text", value: string) =>
    setTemplateClauses(
      templateClauses.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );

  const handleEditTemplate = (template: any) => {
    if (!canManageTemplates) return;
    const payload = safeParseAgreementContent(template.content);
    setTemplateTitle(template.title);
    setTemplateHeader(payload.header);
    setTemplateClauses(payload.clauses);
    setEditingTemplateId(template.id);
    setIsTemplateModalOpen(true);
  };

  const handleSaveTemplate = async () => {
    if (!canManageTemplates) return;
    if (!effectiveCompanyId) return alert("Please select a workspace first.");
    if (!templateTitle.trim()) return alert("Please provide a template title.");
    if (templateClauses.length === 0)
      return alert("Please add at least one clause.");
    setIsProcessing(true);

    const payload = {
      header: templateHeader,
      clauses: templateClauses,
    };

    try {
      if (editingTemplateId) {
        const { error } = await supabase
          .from("agreement_templates")
          .update({
            title: templateTitle.trim(),
            content: JSON.stringify(payload),
          })
          .eq("id", editingTemplateId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("agreement_templates").insert([
          {
            company_id: parseInt(effectiveCompanyId, 10),
            title: templateTitle.trim(),
            content: JSON.stringify(payload),
          },
        ]);
        if (error) throw error;
      }

      await fetchAllData();
      setTemplateTitle("");
      setTemplateClauses([]);
      setTemplateHeader({ showMaster: true, showCompany: true, showClient: true });
      setEditingTemplateId(null);
      setIsTemplateModalOpen(false);
    } catch (error: any) {
      alert("Error: " + error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteTemplate = async (id: number) => {
    if (!canManageTemplates) return;
    if (!window.confirm("Permanently delete this template?")) return;
    const { error } = await supabase
      .from("agreement_templates")
      .delete()
      .eq("id", id);
    if (error) alert("Failed to delete: " + error.message);
    else await fetchAllData();
  };

  // --- AGREEMENT ACTIONS ---
  const handleEditAgreement = (agreement: any) => {
    setEditingAgreementId(agreement.id);
    setGenerateForm({
      template_id: agreement.template_id ? agreement.template_id.toString() : "",
      customer_id: agreement.customer_id ? agreement.customer_id.toString() : "",
      project_id: agreement.project_id ? agreement.project_id.toString() : "",
    });

    const parsedContent = safeParseAgreementContent(agreement.content);
    setCompanySignatureData(parsedContent.companySignature || null);

    setClientLogoPreview(null);
    setClientLogoFile(null);
    setIsConfirmed(false);
    setGenerateStep(1);
    setIsGenerateModalOpen(true);
  };

  const handleDeleteAgreement = async (id: string) => {
    if (!canDeleteAgreements) return;
    if (!window.confirm("Delete this agreement record?")) return;
    const { error } = await supabase
      .from("client_agreements")
      .delete()
      .eq("id", id);
    if (error) alert("Failed to delete: " + error.message);
    else await fetchAllData();
  };

  const handleClientLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setClientLogoFile(e.target.files[0]);
      setClientLogoPreview(URL.createObjectURL(e.target.files[0]));
    }
  };

  const handlePreviewNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!generateForm.customer_id) return alert("Client is required.");
    if (!editingAgreementId && !generateForm.template_id) {
      return alert("Template and Client are required.");
    }

    const template = companyTemplates.find(
      (t: any) => t.id.toString() === generateForm.template_id
    );
    const customer = customers.find(
      (c: any) => c.id.toString() === generateForm.customer_id
    );
    const templatePayload = safeParseAgreementContent(template?.content);

    let initialTitle = template?.title || "Client Agreement";
    let initialPreamble = `This Agreement is entered into on ${new Date().toLocaleDateString()}, by and between ${
      currentCompany?.name || "Zac Holdings"
    } and ${customer?.name || "Client"}.`;
    let initialClauses = templatePayload.clauses;

    if (editingAgreementId) {
      const existing = companyAgreements.find(
        (a: any) => a.id === editingAgreementId
      );
      const existingContent = safeParseAgreementContent(existing?.content);
      initialTitle = existing?.title || initialTitle;
      initialPreamble = existingContent.preamble || initialPreamble;
      initialClauses =
        existingContent.clauses.length > 0
          ? existingContent.clauses
          : initialClauses;
    }

    setDraftTitle(initialTitle);
    setDraftPreamble(initialPreamble);
    setDraftClauses(initialClauses);
    setGenerateStep(2);
  };

  const handleSaveOrGenerateAgreement = async () => {
    if (!effectiveCompanyId || !selectedCustomer) return;
    if (!editingAgreementId && !selectedTemplate) return;
    setIsProcessing(true);

    try {
      let finalCustomerLogo = selectedCustomer.profile_image_url;
      if (clientLogoFile && !finalCustomerLogo) {
        const compressed = await compressImage(clientLogoFile, 400, 0.8);
        const fileName = `client_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2)}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("logos")
          .upload(fileName, compressed);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage
          .from("logos")
          .getPublicUrl(fileName);
        finalCustomerLogo = urlData.publicUrl;
        await supabase
          .from("customers")
          .update({ profile_image_url: finalCustomerLogo })
          .eq("id", selectedCustomer.id);
      }

      const existingAgreement = editingAgreementId
        ? companyAgreements.find((a: any) => a.id === editingAgreementId)
        : null;
      const baseContent = selectedTemplate
        ? safeParseAgreementContent(selectedTemplate.content)
        : safeParseAgreementContent(existingAgreement?.content);

      const finalPayload: ParsedAgreementContent = {
        header: baseContent.header,
        preamble: draftPreamble,
        clauses: draftClauses,
        companySignature: companySignatureData,
      };

      if (existingAgreement) {
        const existingContent = safeParseAgreementContent(
          existingAgreement.content
        );
        if (existingContent.clientSignature) {
          finalPayload.clientSignature = existingContent.clientSignature;
        }
      }

      const finalTitle = draftTitle.trim() || "Client Agreement";

      if (editingAgreementId) {
        const { error } = await supabase
          .from("client_agreements")
          .update({
            customer_id: selectedCustomer.id,
            project_id: selectedProject?.id || null,
            template_id: selectedTemplate?.id || null,
            title: finalTitle,
            content: JSON.stringify(finalPayload),
          })
          .eq("id", editingAgreementId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("client_agreements").insert([
          {
            company_id: parseInt(effectiveCompanyId, 10),
            customer_id: selectedCustomer.id,
            project_id: selectedProject?.id || null,
            template_id: selectedTemplate?.id || null,
            title: finalTitle,
            content: JSON.stringify(finalPayload),
            created_by: employeeId,
          },
        ]);
        if (error) throw error;
      }

      await fetchAllData();
      setEditingAgreementId(null);
      setGenerateForm({ template_id: "", customer_id: "", project_id: "" });
      setClientLogoFile(null);
      setClientLogoPreview(null);
      setCompanySignatureData(null);
      setIsConfirmed(false);
      setGenerateStep(1);
      setIsGenerateModalOpen(false);
    } catch (error: any) {
      alert("Error: " + error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = (uuid: string) => {
    const link = `${window.location.origin}/sign/${uuid}`;
    void navigator.clipboard.writeText(link);
    setCopiedId(uuid);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadPDFFromRef = (
    ref: React.RefObject<HTMLDivElement | null>,
    title: string
  ) => {
    if (!ref.current) return;
    const printWindow = window.open("", "", "width=800,height=900");
    if (!printWindow) return alert("Pop-ups must be allowed to download PDF.");

    printWindow.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; line-height: 1.6; padding: 40px; max-width: 800px; margin: 0 auto; }
            h1 { font-size: 24px; text-align: center; margin-bottom: 10px; text-transform: uppercase; }
            .clause { margin-bottom: 20px; }
            .clause h3 { font-size: 16px; margin: 0 0 5px 0; }
            .clause p { font-size: 14px; margin: 0; text-align: justify; white-space: pre-wrap; }

            .print-header-layout { display: flex; align-items: flex-end; justify-content: space-between; border-bottom: 2px solid #f1f5f9; padding-bottom: 1.5rem; margin-bottom: 2rem; gap: 1rem; }
            .print-logo-box { width: 33.33%; display: flex; flex-direction: column; }
            .print-logo-left { align-items: flex-start; text-align: left; }
            .print-logo-center { align-items: center; text-align: center; }
            .print-logo-right { align-items: flex-end; text-align: right; }
            .print-img { height: 48px; width: auto; max-width: 140px; object-fit: contain; margin-bottom: 8px; }
            .print-brand-name { font-size: 11px; font-weight: bold; color: #334155; text-transform: uppercase; letter-spacing: 0.05em; }

            .print-sig-block { margin-top: 60px; display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 20px; page-break-inside: avoid; }
            .print-sig-col { display: flex; flex-direction: column; align-items: center; }
            .print-sig-img { height: 64px; max-width: 150px; object-fit: contain; margin-bottom: 10px; }
            .print-sig-space { height: 64px; margin-bottom: 10px; }
            .print-sig-line { border-top: 1px solid #94a3b8; width: 220px; padding-top: 8px; font-size: 12px; color: #64748b; text-align: center; white-space: nowrap; }
          </style>
        </head>
        <body>
          ${ref.current.innerHTML}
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

  const renderDocumentPreview = (
    mode: "editor" | "agreement-editor" | "viewer" | "print-preview",
    agreementItem?: any
  ) => {
    const isTemplateEditor = mode === "editor";
    const isAgreementEditor = mode === "agreement-editor";
    const isPrintPreview = mode === "print-preview";
    const isViewer = mode === "viewer";

    const editingAgreementFallback = editingAgreementId
      ? companyAgreements.find((a: any) => a.id === editingAgreementId)
      : null;
    const targetSource = isViewer
      ? agreementItem
      : selectedTemplate || editingAgreementFallback;
    const payload = safeParseAgreementContent(targetSource?.content);
    const headerData = isTemplateEditor ? templateHeader : payload.header;

    const activeTitle = isTemplateEditor
      ? templateTitle
      : isAgreementEditor || isPrintPreview
      ? draftTitle
      : targetSource?.title;
    const activeClauses = isTemplateEditor
      ? templateClauses
      : isAgreementEditor || isPrintPreview
      ? draftClauses
      : payload.clauses;
    const activePreamble = isTemplateEditor
      ? `This Agreement is entered into on ${new Date().toLocaleDateString()}, by and between ${
          currentCompany?.name || "Company"
        } and [Client Name].`
      : isAgreementEditor || isPrintPreview
      ? draftPreamble
      : payload.preamble || "";

    const cust = isViewer
      ? customers.find((c: any) => c.id === agreementItem?.customer_id)
      : selectedCustomer;

    const toggleHeader = (key: keyof typeof templateHeader) => {
      if (isTemplateEditor) {
        setTemplateHeader({ ...templateHeader, [key]: !templateHeader[key] });
      }
    };

    const onUpdateClause = (
      id: number,
      field: "title" | "text",
      val: string
    ) => {
      if (isTemplateEditor) updateClause(id, field, val);
      if (isAgreementEditor) {
        setDraftClauses(
          draftClauses.map((c) => (c.id === id ? { ...c, [field]: val } : c))
        );
      }
    };
    const onRemoveClause = (id: number) => {
      if (isTemplateEditor) removeClause(id);
      if (isAgreementEditor) {
        setDraftClauses(draftClauses.filter((c) => c.id !== id));
      }
    };
    const onAddClause = () => {
      if (isTemplateEditor) addClause();
      if (isAgreementEditor) {
        setDraftClauses([...draftClauses, { id: Date.now(), title: "", text: "" }]);
      }
    };

    const hasClientLogo = !!(clientLogoPreview || cust?.profile_image_url);
    const hasSubLogo = !!currentCompany?.logo_url;

    const showClientSection =
      isTemplateEditor || (headerData.showClient && hasClientLogo);
    const showSubSection =
      isTemplateEditor || (headerData.showCompany && hasSubLogo);
    const showMasterSection = isTemplateEditor || headerData.showMaster;

    const docCompanySig = isViewer
      ? payload.companySignature
      : companySignatureData;
    const docClientSig = isViewer
      ? payload.clientSignature || agreementItem?.client_signature || null
      : null;

    return (
      <div
        className={`${
          !isPrintPreview
            ? "bg-white border border-slate-200 shadow-sm mx-auto w-full max-w-[800px] min-h-[800px] p-8 sm:p-12 relative flex flex-col"
            : ""
        }`}
        ref={
          mode === "agreement-editor"
            ? documentRef
            : mode === "viewer"
            ? viewerRef
            : null
        }
      >
        {/* HEADER BLOCK */}
        <div className="print-header-layout flex items-end justify-between border-b-2 border-slate-100 pb-6 mb-8 shrink-0 w-full gap-4">
          {showMasterSection ? (
            <div
              onClick={() => toggleHeader("showMaster")}
              className={`print-logo-box print-logo-left flex flex-col items-start w-1/3 ${
                isTemplateEditor
                  ? "cursor-pointer hover:bg-slate-50 border border-dashed rounded-lg p-2"
                  : ""
              } ${
                !headerData.showMaster && isTemplateEditor
                  ? "border-slate-300"
                  : "border-transparent"
              }`}
            >
              {headerData.showMaster ? (
                <>
                  <img
                    src="/logo.png"
                    className="print-img h-10 sm:h-12 w-auto max-w-[140px] object-contain object-left mb-2"
                    alt="Master"
                  />
                  <span className="print-brand-name text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-widest">
                    Zac Holdings
                  </span>
                </>
              ) : isTemplateEditor ? (
                <span className="text-[10px] text-slate-400 font-bold uppercase text-center w-full">
                  Master Logo
                </span>
              ) : null}
            </div>
          ) : (
            <div className="print-logo-box w-1/3"></div>
          )}

          {showClientSection ? (
            <div
              onClick={() => toggleHeader("showClient")}
              className={`print-logo-box print-logo-center flex flex-col items-center justify-center w-1/3 text-center ${
                isTemplateEditor
                  ? "cursor-pointer hover:bg-slate-50 border border-dashed rounded-lg p-2"
                  : ""
              } ${
                !headerData.showClient && isTemplateEditor
                  ? "border-slate-300"
                  : "border-transparent"
              }`}
            >
              {headerData.showClient ? (
                isTemplateEditor ? (
                  <span className="text-[10px] text-slate-400 font-bold uppercase text-center w-full">
                    Client Logo & Name
                  </span>
                ) : hasClientLogo ? (
                  <>
                    <img
                      src={clientLogoPreview || cust?.profile_image_url}
                      className="print-img h-10 sm:h-12 w-auto max-w-[140px] object-contain object-center mb-2"
                      alt="Client"
                    />
                    <span className="print-brand-name text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-widest">
                      {cust?.name}
                    </span>
                  </>
                ) : null
              ) : isTemplateEditor ? (
                <span className="text-[10px] text-slate-400 font-bold uppercase text-center w-full">
                  Client Logo
                </span>
              ) : null}
            </div>
          ) : (
            <div className="print-logo-box w-1/3"></div>
          )}

          {showSubSection ? (
            <div
              onClick={() => toggleHeader("showCompany")}
              className={`print-logo-box print-logo-right flex flex-col items-end w-1/3 text-right ${
                isTemplateEditor
                  ? "cursor-pointer hover:bg-slate-50 border border-dashed rounded-lg p-2"
                  : ""
              } ${
                !headerData.showCompany && isTemplateEditor
                  ? "border-slate-300"
                  : "border-transparent"
              }`}
            >
              {headerData.showCompany ? (
                currentCompany?.logo_url ? (
                  <>
                    <img
                      src={currentCompany.logo_url}
                      className="print-img h-10 sm:h-12 w-auto max-w-[140px] object-contain object-right mb-2"
                      alt="Company"
                    />
                    <span className="print-brand-name text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-widest">
                      {currentCompany.name}
                    </span>
                  </>
                ) : isTemplateEditor ? (
                  <>
                    <Building2 className="h-8 w-8 text-slate-300 mb-2" />
                    <span className="print-brand-name text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-widest">
                      {currentCompany?.name || "Subsidiary"}
                    </span>
                  </>
                ) : null
              ) : isTemplateEditor ? (
                <span className="text-[10px] text-slate-400 font-bold uppercase text-center w-full">
                  Sub Logo
                </span>
              ) : null}
            </div>
          ) : (
            <div className="print-logo-box w-1/3"></div>
          )}
        </div>

        {/* TITLE */}
        {isTemplateEditor ? (
          <h1 className="text-xl sm:text-2xl font-bold text-center text-slate-900 mb-6 uppercase tracking-wide shrink-0">
            {activeTitle || "AGREEMENT TITLE"}
          </h1>
        ) : isAgreementEditor ? (
          <input
            type="text"
            value={activeTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full text-xl sm:text-2xl font-bold text-center text-slate-900 mb-6 uppercase tracking-wide bg-transparent outline-none border-b border-transparent hover:border-slate-300 focus:border-blue-500 transition-colors"
            placeholder="Agreement Title"
          />
        ) : (
          <h1 className="text-xl sm:text-2xl font-bold text-center text-slate-900 mb-6 uppercase tracking-wide shrink-0">
            {activeTitle}
          </h1>
        )}

        {/* PREAMBLE */}
        {isAgreementEditor ? (
          <textarea
            value={activePreamble}
            onChange={(e) => setDraftPreamble(e.target.value)}
            className="w-full text-[13px] sm:text-[14px] text-slate-700 leading-relaxed mb-8 text-justify bg-transparent outline-none border border-transparent hover:border-slate-300 focus:border-blue-500 rounded-lg p-2 transition-colors resize-y overflow-hidden"
            rows={4}
          />
        ) : activePreamble ? (
          <div className="text-[13px] sm:text-[14px] text-slate-700 leading-relaxed mb-8 text-justify shrink-0 px-2">
            {activePreamble}
          </div>
        ) : null}

        {/* CLAUSES */}
        <div className="space-y-6 flex-1 px-2">
          {activeClauses.map((clause: ClauseItem, index: number) => (
            <div key={clause.id || index} className="relative group clause">
              {(isTemplateEditor || isAgreementEditor) && (
                <button
                  onClick={() => onRemoveClause(clause.id)}
                  className="absolute -right-8 top-1 opacity-0 group-hover:opacity-100 text-rose-400 hover:text-rose-600 transition-all"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              {isTemplateEditor || isAgreementEditor ? (
                <>
                  <input
                    type="text"
                    value={clause.title}
                    onChange={(e) =>
                      onUpdateClause(clause.id, "title", e.target.value)
                    }
                    className="w-full text-[14px] sm:text-[15px] font-bold text-slate-900 outline-none placeholder:text-slate-300 mb-1 bg-transparent hover:bg-slate-50 px-2 rounded transition-colors"
                    placeholder="Clause Title..."
                  />
                  <textarea
                    value={clause.text}
                    onChange={(e) =>
                      onUpdateClause(clause.id, "text", e.target.value)
                    }
                    className="w-full text-[13px] sm:text-[14px] text-slate-700 outline-none placeholder:text-slate-300 resize-y overflow-hidden leading-relaxed text-justify bg-transparent hover:bg-slate-50 px-2 rounded transition-colors"
                    placeholder="Clause terms..."
                    rows={3}
                  />
                </>
              ) : (
                <>
                  <h3 className="text-[14px] sm:text-[15px] font-bold text-slate-900 mb-1">
                    {clause.title}
                  </h3>
                  <p className="text-[13px] sm:text-[14px] text-slate-700 leading-relaxed text-justify whitespace-pre-wrap">
                    {clause.text}
                  </p>
                </>
              )}
            </div>
          ))}
          {(isTemplateEditor || isAgreementEditor) && (
            <button
              onClick={onAddClause}
              className="w-full py-4 border-2 border-dashed border-slate-200 rounded-xl text-[13px] font-bold text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-all mt-8"
            >
              + Add Clause Section
            </button>
          )}
        </div>

        {/* SIGNATURE BLOCKS */}
        <div className="print-sig-block mt-20 flex justify-between items-end pb-4 shrink-0 px-2">
          <div className="print-sig-col flex flex-col items-center">
            {!isTemplateEditor && docCompanySig ? (
              <img
                src={docCompanySig}
                className="print-sig-img h-16 w-32 object-contain mb-2"
                alt="Company Sig"
              />
            ) : isTemplateEditor ? (
              <div className="print-sig-space h-16 w-32 mb-2 bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-[10px] text-slate-400 rounded-lg">
                Company Sig
              </div>
            ) : (
              <div className="print-sig-space h-16 mb-2"></div>
            )}
            <div className="print-sig-line border-t border-slate-400 w-40 sm:w-56 pt-2 text-[12px] text-slate-500 font-medium text-center whitespace-nowrap">
              Company Representative
            </div>
          </div>

          <div className="print-sig-col flex flex-col items-center">
            {!isTemplateEditor && docClientSig ? (
              <img
                src={docClientSig}
                className="print-sig-img h-16 w-32 object-contain mb-2"
                alt="Client Sig"
              />
            ) : isTemplateEditor ? (
              <div className="print-sig-space h-16 w-32 mb-2 bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-[10px] text-slate-400 rounded-lg">
                Client Sig
              </div>
            ) : (
              <div className="print-sig-space h-16 mb-2"></div>
            )}
            <div className="print-sig-line border-t border-slate-400 w-40 sm:w-56 pt-2 text-[12px] text-slate-500 font-medium text-center whitespace-nowrap">
              Client Signature
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (isAdmin && !effectiveCompanyId) {
    return (
      <div className="max-w-[1200px] mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-500">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Legal Agreements Overview
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Select a subsidiary below to manage its templates and client
            agreements.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {companies.map((c: any, i: number) => (
            <motion.button
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              key={c.id}
              onClick={() => setLocalCompanyId(c.id.toString())}
              className="bg-white border border-slate-100 p-6 rounded-3xl shadow-sm hover:shadow-md hover:border-blue-200 transition-all text-left group flex flex-col gap-5 h-full"
            >
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-105 transition-transform">
                  {c.logo_url ? (
                    <img
                      src={c.logo_url}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <Building2 className="h-6 w-6 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-[16px] text-slate-900 group-hover:text-blue-900 transition-colors leading-tight truncate">
                      {c.name}
                    </h3>
                    {c.status === "on_hold" && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800">
                        On Hold
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] font-medium text-slate-500 mt-1">
                    {c.area || "Subsidiary"}
                  </p>
                </div>
              </div>
              <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-50 w-full">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                  Manage Documents
                </span>
                <div className="h-8 w-8 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          {isAdmin && (
            <button
              onClick={() => setLocalCompanyId(null)}
              className="h-8 w-8 sm:h-10 sm:w-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-blue-900 hover:border-blue-200 shadow-sm transition-all shrink-0 mt-0.5"
              title="Back to Companies"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          )}
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight leading-none">
              Legal Agreements
            </h1>
            <p className="text-sm font-medium text-slate-500 mt-2 sm:mt-1.5">
              Manage contracts and digital signatures for {currentCompany?.name}.
              {currentCompany?.status === "on_hold" && (
                <span className="ml-2 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  On Hold
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isHead && headSelectableCompanies.length > 1 && (
            <select
              aria-label="Select division"
              value={effectiveCompanyId || ""}
              onChange={(e) => setHeadCompanyId(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none focus:border-blue-500 shadow-sm cursor-pointer"
            >
              {headSelectableCompanies.map((c: any) => (
                <option key={c.id} value={c.id.toString()}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex bg-slate-100/80 p-1 rounded-xl shrink-0">
            <button
              onClick={() => setActiveTab("agreements")}
              className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${
                activeTab === "agreements"
                  ? "bg-white text-blue-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Client Agreements
            </button>
            <button
              onClick={() => setActiveTab("templates")}
              className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${
                activeTab === "templates"
                  ? "bg-white text-blue-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Templates
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* --- CLIENT AGREEMENTS TAB --- */}
        {activeTab === "agreements" && (
          <motion.div
            key="agreements"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex gap-2 bg-white border border-slate-200 p-1.5 rounded-xl shadow-sm overflow-x-auto custom-scrollbar">
                <button
                  onClick={() => setAgreementSubTab("pending")}
                  className={`px-4 py-1.5 text-[13px] font-bold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                    agreementSubTab === "pending"
                      ? "bg-amber-50 text-amber-700"
                      : "text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" /> Sent & Pending
                </button>
                <button
                  onClick={() => setAgreementSubTab("signed")}
                  className={`px-4 py-1.5 text-[13px] font-bold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                    agreementSubTab === "signed"
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Accepted
                </button>
                <button
                  onClick={() => setAgreementSubTab("rejected")}
                  className={`px-4 py-1.5 text-[13px] font-bold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                    agreementSubTab === "rejected"
                      ? "bg-rose-50 text-rose-700"
                      : "text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <XCircle className="h-3.5 w-3.5" /> Rejected/Void
                </button>
              </div>
              <button
                onClick={() => {
                  setEditingAgreementId(null);
                  setGenerateForm({
                    template_id: "",
                    customer_id: "",
                    project_id: "",
                  });
                  setCompanySignatureData(null);
                  setIsConfirmed(false);
                  setGenerateStep(1);
                  setIsGenerateModalOpen(true);
                }}
                className="bg-gradient-to-r from-blue-900 to-indigo-800 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-md shadow-blue-900/20 hover:-translate-y-0.5 transition-all flex items-center justify-center shrink-0"
              >
                <Plus className="h-4 w-4 mr-2" /> Send New Agreement
              </button>
            </div>

            {filteredAgreements.length === 0 ? (
              <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center shadow-sm">
                <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-slate-800">
                  No {agreementSubTab} Agreements
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  {agreementSubTab === "pending"
                    ? "Generate a new agreement to send to a client."
                    : `No agreements have been ${agreementSubTab} yet.`}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAgreements.map((agreement: any) => {
                  const client = customers.find(
                    (c: any) => c.id === agreement.customer_id
                  );
                  const isSigned = agreement.status === "signed";
                  const isRejected = agreement.status === "rejected";
                  const isPending = agreement.status === "pending";

                  return (
                    <div
                      key={agreement.id}
                      className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition-shadow group flex flex-col h-full"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="h-10 w-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0">
                          <FileSignature className="h-5 w-5" />
                        </div>
                        <span
                          className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest rounded-lg border flex items-center gap-1 ${
                            isSigned
                              ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                              : isRejected
                              ? "bg-rose-50 text-rose-600 border-rose-100"
                              : "bg-amber-50 text-amber-600 border-amber-100"
                          }`}
                        >
                          {isSigned ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : isRejected ? (
                            <XCircle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {agreement.status}
                        </span>
                      </div>
                      <h3 className="font-bold text-[15px] text-slate-900 leading-tight mb-1">
                        {agreement.title}
                      </h3>
                      <p className="text-[13px] text-slate-500 mb-4 flex items-center gap-1.5">
                        <UserCircle className="h-3.5 w-3.5" />{" "}
                        {client?.name || "Unknown Client"}
                      </p>

                      <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                          {new Date(agreement.created_at).toLocaleDateString()}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setViewingAgreement(agreement);
                              setIsViewModalOpen(true);
                            }}
                            className="text-slate-500 hover:bg-slate-50 p-2 rounded-lg transition-colors"
                            title="View Document"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {isPending && (
                            <button
                              onClick={() => copyToClipboard(agreement.id)}
                              className="text-[12px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
                            >
                              {copiedId === agreement.id ? (
                                "Copied"
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" /> Link
                                </>
                              )}
                            </button>
                          )}

                          {(isPending || isRejected) && (
                            <button
                              onClick={() => handleEditAgreement(agreement)}
                              className="text-blue-500 hover:bg-blue-50 p-2 rounded-lg transition-colors"
                              title="Edit Agreement"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                          )}

                          {canDeleteAgreements && (isPending || isRejected) && (
                            <button
                              onClick={() =>
                                handleDeleteAgreement(agreement.id)
                              }
                              className="text-rose-500 hover:bg-rose-50 p-2 rounded-lg transition-colors"
                              title="Delete Agreement"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {/* --- TEMPLATES TAB (ADMIN WRITES; HEAD & OPS READ-ONLY) --- */}
        {activeTab === "templates" && (
          <motion.div
            key="templates"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              {!canManageTemplates ? (
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">
                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                  Pre-approved templates are read-only. Only Global Admins can
                  create or edit templates.
                </div>
              ) : (
                <div />
              )}

              {canManageTemplates && (
                <button
                  onClick={() => {
                    setEditingTemplateId(null);
                    setTemplateTitle("");
                    setTemplateClauses([]);
                    setTemplateHeader({
                      showMaster: true,
                      showCompany: true,
                      showClient: true,
                    });
                    setIsTemplateModalOpen(true);
                  }}
                  className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-md hover:-translate-y-0.5 transition-all flex items-center"
                >
                  <PenTool className="h-4 w-4 mr-2" /> Create Template
                </button>
              )}
            </div>

            {companyTemplates.length === 0 ? (
              <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center shadow-sm">
                <PenTool className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-slate-800">
                  No Templates Found
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  {canManageTemplates
                    ? "Create standard agreement structures for this company."
                    : "Ask a Global Admin to publish pre-approved templates for this company."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {companyTemplates.map((template: any) => {
                  const payload = safeParseAgreementContent(template.content);
                  const clauses = payload.clauses;
                  return (
                    <div
                      key={template.id}
                      className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:border-slate-300 transition-colors flex flex-col"
                    >
                      <h3 className="font-bold text-[15px] text-slate-900 mb-2">
                        {template.title}
                      </h3>
                      <p className="text-[12px] font-bold text-slate-500 bg-slate-50 border border-slate-100 inline-block px-2 py-1 rounded-md mb-4 self-start">
                        {clauses.length} Clauses Structured
                      </p>
                      <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                          {new Date(template.created_at).toLocaleDateString()}
                        </span>
                        {canManageTemplates ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleEditTemplate(template)}
                              className="text-blue-500 hover:bg-blue-50 p-2 rounded-lg transition-colors"
                              title="Edit Template"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteTemplate(template.id)}
                              className="text-rose-500 hover:bg-rose-50 p-2 rounded-lg transition-colors"
                              title="Delete Template"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Pre-Approved
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- VIEW AGREEMENT MODAL --- */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isViewModalOpen && viewingAgreement && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.95, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.95, y: 20 }}
                  className="bg-[#F8F9FC] rounded-[2rem] shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[90vh]"
                >
                  <div className="p-5 sm:p-6 border-b border-slate-200 bg-white flex justify-between items-center gap-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-[16px] font-bold text-slate-800">
                          {viewingAgreement.title}
                        </h2>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                          Status: {viewingAgreement.status}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          downloadPDFFromRef(viewerRef, viewingAgreement.title)
                        }
                        className="px-4 py-2 bg-slate-900 text-white rounded-xl text-[13px] font-bold flex items-center gap-2 hover:bg-slate-800 transition-colors shadow-sm"
                      >
                        <Download className="h-4 w-4" /> Download PDF
                      </button>
                      <button
                        onClick={() => {
                          setIsViewModalOpen(false);
                          setViewingAgreement(null);
                        }}
                        className="h-10 w-10 bg-slate-50 border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 w-full overflow-y-auto p-4 sm:p-8 custom-scrollbar">
                    {renderDocumentPreview("viewer", viewingAgreement)}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* --- TEMPLATE EDITOR MODAL (GLOBAL ADMIN ONLY) --- */}
      {canManageTemplates &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isTemplateModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.95, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.95, y: 20 }}
                  className="bg-[#F8F9FC] rounded-[2rem] shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[90vh]"
                >
                  <div className="p-5 sm:p-6 border-b border-slate-200 bg-white flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                        <PenTool className="h-5 w-5" />
                      </div>
                      <h2 className="text-[16px] font-bold text-slate-800">
                        {editingTemplateId ? "Edit Template" : "Template Editor"}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        onClick={() => applySkeleton("nda")}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[12px] font-bold text-slate-600 hover:bg-slate-100"
                      >
                        Standard NDA
                      </button>
                      <button
                        onClick={() => applySkeleton("service")}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[12px] font-bold text-slate-600 hover:bg-slate-100"
                      >
                        Service Contract
                      </button>
                      <div className="hidden sm:block w-px h-6 bg-slate-200 mx-1" />
                      <button
                        onClick={() => setIsTemplateModalOpen(false)}
                        className="px-4 py-1.5 bg-white border border-slate-200 rounded-lg text-[13px] font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveTemplate}
                        disabled={isProcessing}
                        className="px-6 py-1.5 bg-slate-900 text-white rounded-lg font-bold text-[13px] shadow-md flex items-center hover:bg-slate-800 transition-colors"
                      >
                        {isProcessing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : editingTemplateId ? (
                          "Update Template"
                        ) : (
                          "Save Template"
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 w-full overflow-y-auto p-4 sm:p-8 custom-scrollbar">
                    <div className="max-w-[800px] mx-auto mb-4 text-center">
                      <p className="text-[12px] font-bold text-slate-500 uppercase tracking-widest">
                        Document Header Layout
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Click the logo placeholders below to toggle them on or
                        off.
                      </p>
                    </div>

                    <div className="mb-8">
                      <input
                        type="text"
                        value={templateTitle}
                        onChange={(e) => setTemplateTitle(e.target.value)}
                        placeholder="Enter Document Title (e.g. Non-Disclosure Agreement)"
                        className="w-full max-w-[800px] mx-auto block h-14 bg-white border border-blue-200 rounded-xl px-5 text-[15px] font-bold outline-none focus:ring-4 focus:ring-blue-500/10 shadow-sm text-center"
                      />
                    </div>

                    {renderDocumentPreview("editor")}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* --- GENERATE/EDIT AGREEMENT MODAL --- */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isGenerateModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.95 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0.95 }}
                  className={`bg-[#F8F9FC] rounded-[2rem] shadow-2xl w-full ${
                    generateStep === 1 ? "max-w-md" : "max-w-5xl"
                  } overflow-hidden flex flex-col max-h-[90vh] transition-all duration-300`}
                >
                  <div className="p-5 sm:p-6 border-b border-slate-200 bg-white flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                        <FileSignature className="h-5 w-5" />
                      </div>
                      <h2 className="text-[16px] font-bold text-slate-800">
                        {editingAgreementId
                          ? "Edit Agreement"
                          : "Generate Agreement"}
                      </h2>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setIsGenerateModalOpen(false);
                          setGenerateStep(1);
                          setIsConfirmed(false);
                          setEditingAgreementId(null);
                          setCompanySignatureData(null);
                        }}
                        className="h-8 w-8 bg-slate-50 border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 w-full overflow-y-auto p-5 sm:p-8 custom-scrollbar">
                    {generateStep === 1 ? (
                      <div className="space-y-5">
                        <h3 className="text-lg font-bold text-slate-900 mb-4 border-b border-slate-100 pb-4">
                          Step 1: Document Details
                        </h3>
                        <form onSubmit={handlePreviewNext} className="space-y-5">
                          <div>
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                              Select Template
                            </label>
                            <select
                              required={!editingAgreementId}
                              value={generateForm.template_id}
                              onChange={(e) =>
                                setGenerateForm({
                                  ...generateForm,
                                  template_id: e.target.value,
                                })
                              }
                              className="w-full h-12 rounded-xl border border-slate-200 bg-white px-4 text-[14px] font-bold text-slate-700 outline-none focus:border-blue-500 shadow-sm cursor-pointer"
                            >
                              <option value="">
                                {editingAgreementId
                                  ? "Keep existing content..."
                                  : "Choose a template..."}
                              </option>
                              {companyTemplates.map((t: any) => (
                                <option key={t.id} value={t.id}>
                                  {t.title}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                              Select Client
                            </label>
                            <select
                              required
                              value={generateForm.customer_id}
                              onChange={(e) => {
                                setGenerateForm({
                                  ...generateForm,
                                  customer_id: e.target.value,
                                  project_id: "",
                                });
                                setClientLogoFile(null);
                                setClientLogoPreview(null);
                              }}
                              className="w-full h-12 rounded-xl border border-slate-200 bg-white px-4 text-[14px] font-bold text-slate-700 outline-none focus:border-blue-500 shadow-sm cursor-pointer"
                            >
                              <option value="" disabled>
                                Choose a client...
                              </option>
                              {companyCustomers.map((c: any) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          {selectedCustomer && (
                            <>
                              <div className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                                  Client Brand Logo
                                </label>
                                {selectedCustomer.profile_image_url ? (
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={selectedCustomer.profile_image_url}
                                      alt="Logo"
                                      className="h-10 w-10 rounded-lg object-contain bg-slate-50 border border-slate-200 p-1 shadow-sm"
                                    />
                                    <span className="text-[11.5px] font-bold text-emerald-600">
                                      Saved to profile
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-3">
                                    {clientLogoPreview ? (
                                      <img
                                        src={clientLogoPreview}
                                        className="h-10 w-10 rounded-lg object-contain bg-slate-50 border border-slate-200 p-1 shadow-sm"
                                      />
                                    ) : (
                                      <div className="h-10 w-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center">
                                        <ImagePlus className="h-4 w-4 text-slate-300" />
                                      </div>
                                    )}
                                    <div>
                                      <input
                                        type="file"
                                        id="logo-upload"
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleClientLogoChange}
                                      />
                                      <label
                                        htmlFor="logo-upload"
                                        className="cursor-pointer text-[12px] font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100 hover:bg-blue-100 transition-colors"
                                      >
                                        Upload Logo
                                      </label>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                                  Company Representative Signature
                                </label>
                                <SignaturePad
                                  onChange={setCompanySignatureData}
                                  initialValue={companySignatureData}
                                />
                              </div>
                            </>
                          )}

                          <div>
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                              Link Project (Optional)
                            </label>
                            <select
                              disabled={!generateForm.customer_id}
                              value={generateForm.project_id}
                              onChange={(e) =>
                                setGenerateForm({
                                  ...generateForm,
                                  project_id: e.target.value,
                                })
                              }
                              className="w-full h-12 rounded-xl border border-slate-200 bg-white px-4 text-[14px] font-bold text-slate-700 outline-none focus:border-blue-500 disabled:bg-slate-50 shadow-sm cursor-pointer"
                            >
                              <option value="">No specific project...</option>
                              {companyProjects.map((p: any) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                  {p.is_archived ? " (Archived)" : ""}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="submit"
                            className="w-full h-12 bg-slate-900 text-white rounded-xl font-bold text-[14px] flex items-center justify-center gap-2 mt-4 shadow-md hover:shadow-lg hover:bg-slate-800 transition-all"
                          >
                            Review Final Document{" "}
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </form>
                      </div>
                    ) : (
                      <div className="max-w-[800px] mx-auto">
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-8 flex flex-col sm:flex-row gap-4 items-start shadow-sm">
                          <div className="bg-amber-100 text-amber-600 p-2 rounded-xl shrink-0 hidden sm:block">
                            <AlertTriangle className="h-5 w-5" />
                          </div>
                          <div className="w-full">
                            <h3 className="font-bold text-amber-800 text-[15px] flex items-center gap-2 sm:block">
                              <AlertTriangle className="h-4 w-4 sm:hidden" />{" "}
                              Review Final Document
                            </h3>
                            <p className="text-[13px] text-amber-700 mt-1 leading-relaxed">
                              This is what the client will see. You can click
                              and edit the title, preamble, and clauses directly
                              below before generating the link.
                            </p>

                            <div className="mt-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isConfirmed}
                                  onChange={(e) =>
                                    setIsConfirmed(e.target.checked)
                                  }
                                  className="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                                />
                                <span className="text-[13px] font-bold text-amber-900 select-none">
                                  I confirm the preview is accurate.
                                </span>
                              </label>
                            </div>

                            <div className="mt-5 flex flex-col sm:flex-row gap-3 pt-4 border-t border-amber-200/50">
                              <div className="flex gap-2 w-full sm:w-auto">
                                <button
                                  onClick={() => setGenerateStep(1)}
                                  className="flex-1 sm:flex-none px-4 py-2 bg-white border border-amber-200 text-amber-700 rounded-lg text-[12px] font-bold hover:bg-amber-100 transition-colors"
                                >
                                  Back to Edit
                                </button>
                                <button
                                  onClick={() =>
                                    downloadPDFFromRef(printRef, draftTitle)
                                  }
                                  className="flex-1 sm:flex-none px-4 py-2 bg-white border border-amber-200 text-amber-700 rounded-lg text-[12px] font-bold flex items-center justify-center gap-2 hover:bg-amber-100 transition-colors"
                                >
                                  <Download className="h-3.5 w-3.5" /> PDF
                                </button>
                              </div>
                              <button
                                onClick={handleSaveOrGenerateAgreement}
                                disabled={!isConfirmed || isProcessing}
                                className="w-full sm:w-auto px-6 py-2 bg-amber-600 text-white rounded-lg text-[13px] font-bold shadow-md hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transition-all sm:ml-auto"
                              >
                                {isProcessing ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : editingAgreementId ? (
                                  "Save Changes"
                                ) : (
                                  "Confirm & Generate Link"
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {renderDocumentPreview("agreement-editor")}

                        <div className="hidden">
                          <div ref={printRef}>
                            {renderDocumentPreview("print-preview")}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}