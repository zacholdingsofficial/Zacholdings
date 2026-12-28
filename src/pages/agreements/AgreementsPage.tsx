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
  ExternalLink,
  Lock,
  ShieldCheck,
} from "lucide-react";

type ClauseItem = { id: number; title: string; text: string };

type AgreementType =
  | "staff_nda"
  | "partner_agreement"
  | "client_service"
  | "vendor_freelancer"
  | "radix_nda";

const AGREEMENT_TYPE_LABELS: Record<AgreementType, string> = {
  staff_nda: "Staff NDA (Login Gate)",
  partner_agreement: "Partner Agreement (Login Gate)",
  client_service: "Client Service Agreement",
  vendor_freelancer: "Vendor / Freelancer",
  radix_nda: "RADIX NDA",
};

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
    // Plain-text fallback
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
        <p className="text-[11px] text-slate-400">Draw signature inside the box</p>
        <button
          type="button"
          onClick={clear}
          className="text-[12px] font-bold text-rose-600 transition-colors hover:text-rose-700"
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
  const canManageTemplates = isAdmin;

  const canDeleteAgreement = (agreement: any) => {
    if (isAdmin) return true;
    if (isHead || isOpsManager) {
      return agreement.status === "pending" || agreement.status === "rejected";
    }
    return false;
  };

  const [localCompanyId, setLocalCompanyId] = useState<string | null>(
    activeWorkspace ? activeWorkspace.toString() : null
  );

  useEffect(() => {
    if (isAdmin) {
      setLocalCompanyId(activeWorkspace ? activeWorkspace.toString() : null);
    }
  }, [isAdmin, activeWorkspace]);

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

  // Template Editor State
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(
    null
  );
  const [templateTitle, setTemplateTitle] = useState("");
  const [templateType, setTemplateType] =
    useState<AgreementType>("client_service");
  const [templateVersion, setTemplateVersion] = useState(1);
  const [requireReacceptance, setRequireReacceptance] = useState(false);
  const [templateActive, setTemplateActive] = useState(true);
  const [templateHeader, setTemplateHeader] = useState({
    showMaster: true,
    showCompany: true,
    showClient: true,
  });
  const [templateClauses, setTemplateClauses] = useState<ClauseItem[]>([]);

  // Agreement Editor State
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

  if (!canManageAgreements) {
    return (
      <div className="mx-auto my-20 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-base font-bold text-[#0f172a]">
          Agreements Access Restricted
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Only Global Admins, Company Leads, and Ops Managers can access legal
          agreements and templates.
        </p>
      </div>
    );
  }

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

  const openNewTemplate = () => {
    if (!canManageTemplates) return;
    setEditingTemplateId(null);
    setTemplateTitle("");
    setTemplateType("client_service");
    setTemplateVersion(1);
    setRequireReacceptance(false);
    setTemplateActive(true);
    setTemplateClauses([]);
    setTemplateHeader({ showMaster: true, showCompany: true, showClient: true });
    setIsTemplateModalOpen(true);
  };

  const handleEditTemplate = (template: any) => {
    if (!canManageTemplates) return;
    const payload = safeParseAgreementContent(template.content);
    setTemplateTitle(template.title);
    setTemplateType((template.agreement_type || "client_service") as AgreementType);
    setTemplateVersion(Number(template.version || 1));
    setRequireReacceptance(Boolean(template.require_reacceptance));
    setTemplateActive(template.is_active !== false);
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
        const nextVersion = requireReacceptance
          ? templateVersion + 1
          : templateVersion;
        const { error } = await supabase
          .from("agreement_templates")
          .update({
            title: templateTitle.trim(),
            agreement_type: templateType,
            version: nextVersion,
            require_reacceptance: requireReacceptance,
            is_active: templateActive,
            content: JSON.stringify(payload),
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingTemplateId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("agreement_templates").insert([
          {
            company_id: parseInt(effectiveCompanyId, 10),
            title: templateTitle.trim(),
            agreement_type: templateType,
            version: 1,
            require_reacceptance: requireReacceptance,
            is_active: templateActive,
            content: JSON.stringify(payload),
          },
        ]);
        if (error) throw error;
      }

      await fetchAllData();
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

  const handleDeleteAgreement = async (agreement: any) => {
    if (!canDeleteAgreement(agreement)) return;
    const msg =
      agreement.status === "signed"
        ? `Permanently delete signed agreement "${agreement.title}"? This removes the executed record and audit trail.`
        : `Delete agreement "${agreement.title}"?`;
    if (!window.confirm(msg)) return;

    const { error } = await supabase
      .from("client_agreements")
      .delete()
      .eq("id", agreement.id);
    if (error) alert("Failed to delete: " + error.message);
    else {
      if (viewingAgreement?.id === agreement.id) {
        setIsViewModalOpen(false);
        setViewingAgreement(null);
      }
      await fetchAllData();
    }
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

      if (existingAgreement && existingAgreement.status !== "rejected") {
        const existingContent = safeParseAgreementContent(
          existingAgreement.content
        );
        if (existingContent.clientSignature) {
          finalPayload.clientSignature = existingContent.clientSignature;
        }
      }

      const finalTitle = draftTitle.trim() || "Client Agreement";
      const agType =
        selectedTemplate?.agreement_type ||
        existingAgreement?.agreement_type ||
        "client_service";
      const agVersion = Number(
        selectedTemplate?.version || existingAgreement?.template_version || 1
      );

      if (editingAgreementId) {
        const wasRejected = existingAgreement?.status === "rejected";
        const { error } = await supabase
          .from("client_agreements")
          .update({
            customer_id: selectedCustomer.id,
            project_id: selectedProject?.id || null,
            template_id: selectedTemplate?.id || null,
            agreement_type: agType,
            template_version: agVersion,
            title: finalTitle,
            content: JSON.stringify(finalPayload),
            ...(wasRejected
              ? { status: "pending", rejection_reason: null }
              : {}),
          })
          .eq("id", editingAgreementId);
        if (error) throw error;
        if (wasRejected) setAgreementSubTab("pending");
      } else {
        const { error } = await supabase.from("client_agreements").insert([
          {
            company_id: parseInt(effectiveCompanyId, 10),
            customer_id: selectedCustomer.id,
            project_id: selectedProject?.id || null,
            template_id: selectedTemplate?.id || null,
            agreement_type: agType,
            template_version: agVersion,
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
      ? agreementItem?.client_signature || payload.clientSignature || null
      : null;

    return (
      <div
        className={`${
          !isPrintPreview
            ? "relative mx-auto flex min-h-[800px] w-full max-w-[800px] flex-col border border-slate-200 bg-white p-8 shadow-sm sm:p-12"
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
        <div className="print-header-layout mb-8 flex w-full shrink-0 items-end justify-between gap-4 border-b-2 border-slate-100 pb-6">
          {showMasterSection ? (
            <div
              onClick={() => toggleHeader("showMaster")}
              className={`print-logo-box print-logo-left flex w-1/3 flex-col items-start ${
                isTemplateEditor
                  ? "cursor-pointer rounded-lg border border-dashed p-2 hover:bg-slate-50"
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
                    className="print-img mb-2 h-10 w-auto max-w-[140px] object-contain object-left sm:h-12"
                    alt="Master"
                  />
                  <span className="print-brand-name text-[10px] font-bold uppercase tracking-widest text-slate-700 sm:text-[11px]">
                    Zac Holdings
                  </span>
                </>
              ) : isTemplateEditor ? (
                <span className="w-full text-center text-[10px] font-bold uppercase text-slate-400">
                  Master Logo
                </span>
              ) : null}
            </div>
          ) : (
            <div className="print-logo-box w-1/3" />
          )}

          {showClientSection ? (
            <div
              onClick={() => toggleHeader("showClient")}
              className={`print-logo-box print-logo-center flex w-1/3 flex-col items-center justify-center text-center ${
                isTemplateEditor
                  ? "cursor-pointer rounded-lg border border-dashed p-2 hover:bg-slate-50"
                  : ""
              } ${
                !headerData.showClient && isTemplateEditor
                  ? "border-slate-300"
                  : "border-transparent"
              }`}
            >
              {headerData.showClient ? (
                isTemplateEditor ? (
                  <span className="w-full text-center text-[10px] font-bold uppercase text-slate-400">
                    Client Logo & Name
                  </span>
                ) : hasClientLogo ? (
                  <>
                    <img
                      src={clientLogoPreview || cust?.profile_image_url}
                      className="print-img mb-2 h-10 w-auto max-w-[140px] object-contain object-center sm:h-12"
                      alt="Client"
                    />
                    <span className="print-brand-name text-[10px] font-bold uppercase tracking-widest text-slate-700 sm:text-[11px]">
                      {cust?.name}
                    </span>
                  </>
                ) : null
              ) : isTemplateEditor ? (
                <span className="w-full text-center text-[10px] font-bold uppercase text-slate-400">
                  Client Logo
                </span>
              ) : null}
            </div>
          ) : (
            <div className="print-logo-box w-1/3" />
          )}

          {showSubSection ? (
            <div
              onClick={() => toggleHeader("showCompany")}
              className={`print-logo-box print-logo-right flex w-1/3 flex-col items-end text-right ${
                isTemplateEditor
                  ? "cursor-pointer rounded-lg border border-dashed p-2 hover:bg-slate-50"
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
                      className="print-img mb-2 h-10 w-auto max-w-[140px] object-contain object-right sm:h-12"
                      alt="Company"
                    />
                    <span className="print-brand-name text-[10px] font-bold uppercase tracking-widest text-slate-700 sm:text-[11px]">
                      {currentCompany.name}
                    </span>
                  </>
                ) : isTemplateEditor ? (
                  <>
                    <Building2 className="mb-2 h-8 w-8 text-slate-300" />
                    <span className="print-brand-name text-[10px] font-bold uppercase tracking-widest text-slate-700 sm:text-[11px]">
                      {currentCompany?.name || "Subsidiary"}
                    </span>
                  </>
                ) : null
              ) : isTemplateEditor ? (
                <span className="w-full text-center text-[10px] font-bold uppercase text-slate-400">
                  Sub Logo
                </span>
              ) : null}
            </div>
          ) : (
            <div className="print-logo-box w-1/3" />
          )}
        </div>

        {isTemplateEditor ? (
          <h1 className="mb-6 shrink-0 text-center text-xl font-bold uppercase tracking-wide text-slate-900 sm:text-2xl">
            {activeTitle || "AGREEMENT TITLE"}
          </h1>
        ) : isAgreementEditor ? (
          <input
            type="text"
            value={activeTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="mb-6 w-full border-b border-transparent bg-transparent text-center text-xl font-bold uppercase tracking-wide text-slate-900 outline-none transition-colors hover:border-slate-300 focus:border-[#1f2f7a] sm:text-2xl"
            placeholder="Agreement Title"
          />
        ) : (
          <h1 className="mb-6 shrink-0 text-center text-xl font-bold uppercase tracking-wide text-slate-900 sm:text-2xl">
            {activeTitle}
          </h1>
        )}

        {isAgreementEditor ? (
          <textarea
            value={activePreamble}
            onChange={(e) => setDraftPreamble(e.target.value)}
            className="mb-8 w-full resize-y overflow-hidden rounded-lg border border-transparent bg-transparent p-2 text-justify text-[13px] leading-relaxed text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-[#1f2f7a] sm:text-[14px]"
            rows={4}
          />
        ) : activePreamble ? (
          <div className="mb-8 shrink-0 px-2 text-justify text-[13px] leading-relaxed text-slate-700 sm:text-[14px]">
            {activePreamble}
          </div>
        ) : null}

        <div className="flex-1 space-y-6 px-2">
          {activeClauses.map((clause: ClauseItem, index: number) => (
            <div key={clause.id || index} className="clause group relative">
              {(isTemplateEditor || isAgreementEditor) && (
                <button
                  onClick={() => onRemoveClause(clause.id)}
                  className="absolute -right-8 top-1 text-rose-400 opacity-0 transition-all hover:text-rose-600 group-hover:opacity-100"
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
                    className="mb-1 w-full rounded bg-transparent px-2 text-[14px] font-bold text-slate-900 outline-none transition-colors placeholder:text-slate-300 hover:bg-slate-50 sm:text-[15px]"
                    placeholder="Clause Title..."
                  />
                  <textarea
                    value={clause.text}
                    onChange={(e) =>
                      onUpdateClause(clause.id, "text", e.target.value)
                    }
                    className="w-full resize-y overflow-hidden rounded bg-transparent px-2 text-justify text-[13px] leading-relaxed text-slate-700 outline-none transition-colors placeholder:text-slate-300 hover:bg-slate-50 sm:text-[14px]"
                    placeholder="Clause terms..."
                    rows={3}
                  />
                </>
              ) : (
                <>
                  <h3 className="mb-1 text-[14px] font-bold text-slate-900 sm:text-[15px]">
                    {clause.title}
                  </h3>
                  <p className="whitespace-pre-wrap text-justify text-[13px] leading-relaxed text-slate-700 sm:text-[14px]">
                    {clause.text}
                  </p>
                </>
              )}
            </div>
          ))}
          {(isTemplateEditor || isAgreementEditor) && (
            <button
              onClick={onAddClause}
              className="mt-8 w-full rounded-xl border-2 border-dashed border-slate-200 py-4 text-[13px] font-bold text-slate-400 transition-all hover:bg-slate-50 hover:text-slate-600"
            >
              + Add Clause Section
            </button>
          )}
        </div>

        <div className="print-sig-block mt-20 flex shrink-0 items-end justify-between px-2 pb-4">
          <div className="print-sig-col flex flex-col items-center">
            {!isTemplateEditor && docCompanySig ? (
              <img
                src={docCompanySig}
                className="print-sig-img mb-2 h-16 w-32 object-contain"
                alt="Company Sig"
              />
            ) : isTemplateEditor ? (
              <div className="print-sig-space mb-2 flex h-16 w-32 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-[10px] text-slate-400">
                Company Sig
              </div>
            ) : (
              <div className="print-sig-space mb-2 h-16" />
            )}
            <div className="print-sig-line w-40 whitespace-nowrap border-t border-slate-400 pt-2 text-center text-[12px] font-medium text-slate-500 sm:w-56">
              Company Representative
            </div>
          </div>

          <div className="print-sig-col flex flex-col items-center">
            {!isTemplateEditor && docClientSig ? (
              <img
                src={docClientSig}
                className="print-sig-img mb-2 h-16 w-32 object-contain"
                alt="Client Sig"
              />
            ) : isTemplateEditor ? (
              <div className="print-sig-space mb-2 flex h-16 w-32 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-[10px] text-slate-400">
                Client Sig
              </div>
            ) : (
              <div className="print-sig-space mb-2 h-16" />
            )}
            <div className="print-sig-line w-40 whitespace-nowrap border-t border-slate-400 pt-2 text-center text-[12px] font-medium text-slate-500 sm:w-56">
              Client Signature
            </div>
          </div>
        </div>

        {isViewer &&
          (agreementItem?.accepted_at || agreementItem?.signed_at) && (
            <div className="mt-8 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0f172a]">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  Audit Trail Verified (v{agreementItem.template_version || 1})
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  UUID: {agreementItem.accepted_uuid || agreementItem.id}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Signed:{" "}
                {new Date(
                  agreementItem.accepted_at || agreementItem.signed_at
                ).toLocaleString()}
                {agreementItem.otp_verified_at
                  ? ` · OTP verified: ${new Date(
                      agreementItem.otp_verified_at
                    ).toLocaleString()}`
                  : ""}
              </p>
            </div>
          )}

        {isViewer &&
          agreementItem?.status === "rejected" &&
          agreementItem?.rejection_reason && (
            <div className="mt-8 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                Client Decline / Revision Request
              </p>
              <p className="mt-1 whitespace-pre-wrap">
                {agreementItem.rejection_reason}
              </p>
            </div>
          )}
      </div>
    );
  };

  if (isAdmin && !effectiveCompanyId) {
    return (
      <div className="mx-auto max-w-[1200px] space-y-6 animate-in fade-in duration-500">
        <div>
          <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
            LEGAL & COMPLIANCE
          </span>
          <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-[#0f172a]">
            Agreements.
          </h1>
          <p className="mt-1.5 text-sm font-medium text-slate-500">
            Select a subsidiary below to manage its templates and client
            agreements.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {companies.map((c: any, i: number) => (
            <motion.button
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              key={c.id}
              onClick={() => setLocalCompanyId(c.id.toString())}
              className="group flex h-full flex-col gap-5 rounded-3xl border border-slate-200/90 bg-white p-6 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-slate-300"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafc]">
                  {c.logo_url ? (
                    <img
                      src={c.logo_url}
                      className="h-full w-full object-contain p-2"
                      alt=""
                    />
                  ) : (
                    <Building2 className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-[16px] font-bold leading-tight text-[#0f172a]">
                      {c.name}
                    </h3>
                    {c.status === "on_hold" && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800">
                        On Hold
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[12px] font-medium text-slate-500">
                    {c.area || "Subsidiary"}
                  </p>
                </div>
              </div>
              <div className="mt-auto flex w-full items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  Manage Documents
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff5ff] text-[#1f2f7a]">
                  <ArrowRight className="h-4 w-4" />
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex items-start gap-3">
          {isAdmin && (
            <button
              onClick={() => setLocalCompanyId(null)}
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition-all hover:text-[#142352] sm:h-10 sm:w-10"
              title="Back to Companies"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          )}
          <div>
            <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
              {currentCompany?.name || "AGREEMENTS"}
            </span>
            <h1 className="mt-2 text-2xl font-bold leading-none tracking-tight text-[#0f172a] sm:text-3xl">
              Agreements.
            </h1>
            <p className="mt-1.5 text-sm font-medium text-slate-500">
              Manage contracts, login gates, and audit trails.
              {currentCompany?.status === "on_hold" && (
                <span className="ml-2 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  On Hold
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {isHead && headSelectableCompanies.length > 1 && (
            <select
              aria-label="Select division"
              value={effectiveCompanyId || ""}
              onChange={(e) => setHeadCompanyId(e.target.value)}
              className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 shadow-sm outline-none focus:border-[#1f2f7a]"
            >
              {headSelectableCompanies.map((c: any) => (
                <option key={c.id} value={c.id.toString()}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex shrink-0 rounded-full border border-slate-200 bg-white p-1">
            <button
              onClick={() => setActiveTab("agreements")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                activeTab === "agreements"
                  ? "bg-[#142352] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#0f172a]"
              }`}
            >
              Client Agreements
            </button>
            <button
              onClick={() => setActiveTab("templates")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                activeTab === "templates"
                  ? "bg-[#142352] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#0f172a]"
              }`}
            >
              Templates
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "agreements" && (
          <motion.div
            key="agreements"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  onClick={() => setAgreementSubTab("pending")}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-1.5 text-[13px] font-bold transition-all ${
                    agreementSubTab === "pending"
                      ? "bg-amber-50 text-amber-700"
                      : "text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" /> Sent & Pending
                </button>
                <button
                  onClick={() => setAgreementSubTab("signed")}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-1.5 text-[13px] font-bold transition-all ${
                    agreementSubTab === "signed"
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Accepted
                </button>
                <button
                  onClick={() => setAgreementSubTab("rejected")}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-1.5 text-[13px] font-bold transition-all ${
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
                className="flex shrink-0 items-center justify-center rounded-full bg-[#1f2f7a] px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-blue-950/20 transition-all hover:bg-[#17245e]"
              >
                <Plus className="mr-2 h-4 w-4" /> Send New Agreement
              </button>
            </div>

            {filteredAgreements.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/90 bg-white p-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <FileText className="mx-auto mb-4 h-12 w-12 text-slate-300" />
                <h3 className="text-lg font-bold text-slate-800">
                  No {agreementSubTab} Agreements
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {agreementSubTab === "pending"
                    ? "Generate a new agreement to send to a client."
                    : `No agreements have been ${agreementSubTab} yet.`}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredAgreements.map((agreement: any) => {
                  const client = customers.find(
                    (c: any) => c.id === agreement.customer_id
                  );
                  const isSigned = agreement.status === "signed";
                  const isRejected = agreement.status === "rejected";
                  const isPending = agreement.status === "pending";
                  const allowDelete = canDeleteAgreement(agreement);

                  return (
                    <div
                      key={agreement.id}
                      className="group flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-shadow hover:shadow-md"
                    >
                      <div className="mb-3 flex items-start justify-between">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
                          <FileSignature className="h-5 w-5" />
                        </div>
                        <span
                          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest ${
                            isSigned
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : isRejected
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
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
                      <h3 className="mb-1 text-[15px] font-bold leading-tight text-[#0f172a]">
                        {agreement.title}
                      </h3>
                      <p className="mb-3 flex items-center gap-1.5 text-[13px] text-slate-500">
                        <UserCircle className="h-3.5 w-3.5" />{" "}
                        {client?.name || "Unknown Client"}
                      </p>

                      {isRejected && agreement.rejection_reason && (
                        <p className="mb-3 line-clamp-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                          {agreement.rejection_reason}
                        </p>
                      )}

                      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                          v{agreement.template_version || 1} ·{" "}
                          {new Date(agreement.created_at).toLocaleDateString()}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setViewingAgreement(agreement);
                              setIsViewModalOpen(true);
                            }}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-50"
                            title="View Document"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {isPending && (
                            <>
                              <button
                                onClick={() => copyToClipboard(agreement.id)}
                                className="flex items-center gap-1 rounded-lg bg-[#eff5ff] px-2.5 py-1.5 text-[12px] font-bold text-[#1f2f7a] transition-colors hover:bg-blue-100"
                                title="Copy Client Signing Link"
                              >
                                {copiedId === agreement.id ? (
                                  "Copied"
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" /> Link
                                  </>
                                )}
                              </button>
                              <a
                                href={`/sign/${agreement.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-[#1f2f7a]"
                                title="Open Client Portal"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </>
                          )}

                          {(isPending || isRejected) && (
                            <button
                              onClick={() => handleEditAgreement(agreement)}
                              className="rounded-lg p-2 text-blue-600 transition-colors hover:bg-blue-50"
                              title={
                                isRejected
                                  ? "Revise & Re-send Agreement"
                                  : "Edit Agreement"
                              }
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                          )}

                          {allowDelete && (
                            <button
                              onClick={() => handleDeleteAgreement(agreement)}
                              className="rounded-lg p-2 text-rose-500 transition-colors hover:bg-rose-50"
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

        {activeTab === "templates" && (
          <motion.div
            key="templates"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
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
                  onClick={openNewTemplate}
                  className="flex items-center rounded-full bg-[#142352] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#0f172a]"
                >
                  <PenTool className="mr-2 h-4 w-4" /> Create Template
                </button>
              )}
            </div>

            {companyTemplates.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/90 bg-white p-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <PenTool className="mx-auto mb-4 h-12 w-12 text-slate-300" />
                <h3 className="text-lg font-bold text-slate-800">
                  No Templates Found
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {canManageTemplates
                    ? "Create standard agreement structures for this company."
                    : "Ask a Global Admin to publish pre-approved templates for this company."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {companyTemplates.map((template: any) => {
                  const payload = safeParseAgreementContent(template.content);
                  const clauses = payload.clauses;
                  const agType = (template.agreement_type ||
                    "client_service") as AgreementType;
                  return (
                    <div
                      key={template.id}
                      className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300"
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#eff5ff] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
                          {AGREEMENT_TYPE_LABELS[agType] || agType}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          v{template.version || 1}
                        </span>
                        {template.require_reacceptance && (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Re-Accept Required
                          </span>
                        )}
                      </div>
                      <h3 className="mb-2 text-[15px] font-bold text-[#0f172a]">
                        {template.title}
                      </h3>
                      <p className="mb-4 inline-block self-start rounded-md border border-slate-100 bg-slate-50 px-2 py-1 text-[12px] font-bold text-slate-500">
                        {clauses.length} Clauses Structured
                      </p>
                      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                          {template.is_active === false ? "Inactive · " : ""}
                          {new Date(template.created_at).toLocaleDateString()}
                        </span>
                        {canManageTemplates ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleEditTemplate(template)}
                              className="rounded-lg p-2 text-blue-600 transition-colors hover:bg-blue-50"
                              title="Edit Template"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteTemplate(template.id)}
                              className="rounded-lg p-2 text-rose-500 transition-colors hover:bg-rose-50"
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

      {/* VIEW AGREEMENT MODAL */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isViewModalOpen && viewingAgreement && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm sm:p-6"
              >
                <motion.div
                  initial={{ scale: 0.95, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.95, y: 20 }}
                  className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] bg-[#F8F9FC] shadow-2xl"
                >
                  <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-[16px] font-bold text-slate-800">
                          {viewingAgreement.title}
                        </h2>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                          Status: {viewingAgreement.status} · v
                          {viewingAgreement.template_version || 1}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {canDeleteAgreement(viewingAgreement) && (
                        <button
                          onClick={() => handleDeleteAgreement(viewingAgreement)}
                          className="flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 py-2 text-[13px] font-bold text-rose-700 transition-colors hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" /> Delete
                        </button>
                      )}
                      <button
                        onClick={() =>
                          downloadPDFFromRef(viewerRef, viewingAgreement.title)
                        }
                        className="flex items-center gap-2 rounded-full bg-[#142352] px-4 py-2 text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-[#0f172a]"
                      >
                        <Download className="h-4 w-4" /> Download PDF
                      </button>
                      <button
                        onClick={() => {
                          setIsViewModalOpen(false);
                          setViewingAgreement(null);
                        }}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:text-slate-900"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <div className="w-full flex-1 overflow-y-auto p-4 sm:p-8">
                    {renderDocumentPreview("viewer", viewingAgreement)}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* TEMPLATE EDITOR MODAL */}
      {canManageTemplates &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isTemplateModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm sm:p-6"
              >
                <motion.div
                  initial={{ scale: 0.95, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.95, y: 20 }}
                  className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] bg-[#F8F9FC] shadow-2xl"
                >
                  <div className="flex shrink-0 flex-col items-center justify-between gap-4 border-b border-slate-200 bg-white p-5 sm:flex-row sm:p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
                        <PenTool className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-[16px] font-bold text-slate-800">
                          {editingTemplateId
                            ? `Edit Template (v${templateVersion})`
                            : "Template Editor"}
                        </h2>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        onClick={() => applySkeleton("nda")}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[12px] font-bold text-slate-600 hover:bg-slate-100"
                      >
                        Standard NDA
                      </button>
                      <button
                        onClick={() => applySkeleton("service")}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[12px] font-bold text-slate-600 hover:bg-slate-100"
                      >
                        Service Contract
                      </button>
                      <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
                      <button
                        onClick={() => setIsTemplateModalOpen(false)}
                        className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-[13px] font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveTemplate}
                        disabled={isProcessing}
                        className="flex items-center rounded-full bg-[#1f2f7a] px-6 py-1.5 text-[13px] font-bold text-white shadow-md transition-colors hover:bg-[#17245e]"
                      >
                        {isProcessing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : editingTemplateId ? (
                          requireReacceptance
                            ? `Publish v${templateVersion + 1}`
                            : "Update Template"
                        ) : (
                          "Save Template"
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="w-full flex-1 overflow-y-auto p-4 sm:p-8">
                    <div className="mx-auto mb-6 grid max-w-[800px] gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Document Title *
                        </label>
                        <input
                          type="text"
                          value={templateTitle}
                          onChange={(e) => setTemplateTitle(e.target.value)}
                          placeholder="e.g., Staff Confidentiality NDA"
                          className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm font-bold text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Agreement Level / Type
                        </label>
                        <select
                          value={templateType}
                          onChange={(e) =>
                            setTemplateType(e.target.value as AgreementType)
                          }
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#1f2f7a]"
                        >
                          {Object.entries(AGREEMENT_TYPE_LABELS).map(
                            ([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      <div className="flex flex-col justify-center gap-2.5 pt-2">
                        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-slate-700">
                          <input
                            type="checkbox"
                            checked={requireReacceptance}
                            onChange={(e) =>
                              setRequireReacceptance(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#1f2f7a]"
                          />
                          Require re-acceptance on publish (bumps version)
                        </label>
                        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-slate-700">
                          <input
                            type="checkbox"
                            checked={templateActive}
                            onChange={(e) => setTemplateActive(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-[#1f2f7a]"
                          />
                          Active template
                        </label>
                      </div>
                    </div>

                    {renderDocumentPreview("editor")}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* GENERATE / EDIT AGREEMENT MODAL */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isGenerateModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm sm:p-6"
              >
                <motion.div
                  initial={{ scale: 0.95 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0.95 }}
                  className={`flex max-h-[90vh] w-full ${
                    generateStep === 1 ? "max-w-md" : "max-w-5xl"
                  } flex-col overflow-hidden rounded-[2rem] bg-[#F8F9FC] shadow-2xl transition-all duration-300`}
                >
                  <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
                        <FileSignature className="h-5 w-5" />
                      </div>
                      <h2 className="text-[16px] font-bold text-slate-800">
                        {editingAgreementId
                          ? "Edit Agreement"
                          : "Generate Agreement"}
                      </h2>
                    </div>
                    <button
                      onClick={() => {
                        setIsGenerateModalOpen(false);
                        setGenerateStep(1);
                        setIsConfirmed(false);
                        setEditingAgreementId(null);
                        setCompanySignatureData(null);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-400 transition-colors hover:text-slate-900"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="w-full flex-1 overflow-y-auto p-5 sm:p-8">
                    {generateStep === 1 ? (
                      <div className="space-y-5">
                        <h3 className="mb-4 border-b border-slate-100 pb-4 text-lg font-bold text-slate-900">
                          Step 1: Document Details
                        </h3>
                        <form onSubmit={handlePreviewNext} className="space-y-5">
                          <div>
                            <label className="mb-2 block text-[11px] font-bold uppercase tracking-widest text-slate-500">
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
                              className="h-12 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-4 text-[14px] font-bold text-slate-700 shadow-sm outline-none focus:border-[#1f2f7a]"
                            >
                              <option value="">
                                {editingAgreementId
                                  ? "Keep existing content..."
                                  : "Choose a template..."}
                              </option>
                              {companyTemplates
                                .filter((t: any) => t.is_active !== false)
                                .map((t: any) => (
                                  <option key={t.id} value={t.id}>
                                    {t.title} (v{t.version || 1})
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-2 block text-[11px] font-bold uppercase tracking-widest text-slate-500">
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
                              className="h-12 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-4 text-[14px] font-bold text-slate-700 shadow-sm outline-none focus:border-[#1f2f7a]"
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
                              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                <label className="mb-2 block text-[10px] font-bold uppercase tracking-widest text-slate-500">
                                  Client Brand Logo
                                </label>
                                {selectedCustomer.profile_image_url ? (
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={selectedCustomer.profile_image_url}
                                      alt="Logo"
                                      className="h-10 w-10 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1 shadow-sm"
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
                                        className="h-10 w-10 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1 shadow-sm"
                                        alt=""
                                      />
                                    ) : (
                                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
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
                                        className="cursor-pointer rounded-lg border border-[#dbeafe] bg-[#eff5ff] px-3 py-1.5 text-[12px] font-bold text-[#1f2f7a] transition-colors hover:bg-blue-100"
                                      >
                                        Upload Logo
                                      </label>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                <label className="mb-2 block text-[10px] font-bold uppercase tracking-widest text-slate-500">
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
                            <label className="mb-2 block text-[11px] font-bold uppercase tracking-widest text-slate-500">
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
                              className="h-12 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-4 text-[14px] font-bold text-slate-700 shadow-sm outline-none focus:border-[#1f2f7a] disabled:bg-slate-50"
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
                            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1f2f7a] text-[14px] font-bold text-white shadow-md transition-all hover:bg-[#17245e]"
                          >
                            Review Final Document{" "}
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </form>
                      </div>
                    ) : (
                      <div className="mx-auto max-w-[800px]">
                        <div className="mb-8 flex flex-col items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm sm:flex-row">
                          <div className="hidden shrink-0 rounded-xl bg-amber-100 p-2 text-amber-600 sm:block">
                            <AlertTriangle className="h-5 w-5" />
                          </div>
                          <div className="w-full">
                            <h3 className="flex items-center gap-2 text-[15px] font-bold text-amber-800 sm:block">
                              <AlertTriangle className="h-4 w-4 sm:hidden" />{" "}
                              Review Final Document
                            </h3>
                            <p className="mt-1 text-[13px] leading-relaxed text-amber-700">
                              This is what the client will see. You can click
                              and edit the title, preamble, and clauses directly
                              below before generating the link.
                            </p>

                            <div className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                              <label className="flex cursor-pointer items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={isConfirmed}
                                  onChange={(e) =>
                                    setIsConfirmed(e.target.checked)
                                  }
                                  className="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                                />
                                <span className="select-none text-[13px] font-bold text-amber-900">
                                  I confirm the preview is accurate.
                                </span>
                              </label>
                            </div>

                            <div className="mt-5 flex flex-col gap-3 border-t border-amber-200/50 pt-4 sm:flex-row">
                              <div className="flex w-full gap-2 sm:w-auto">
                                <button
                                  onClick={() => setGenerateStep(1)}
                                  className="flex-1 rounded-lg border border-amber-200 bg-white px-4 py-2 text-[12px] font-bold text-amber-700 transition-colors hover:bg-amber-100 sm:flex-none"
                                >
                                  Back to Edit
                                </button>
                                <button
                                  onClick={() =>
                                    downloadPDFFromRef(printRef, draftTitle)
                                  }
                                  className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-amber-200 bg-white px-4 py-2 text-[12px] font-bold text-amber-700 transition-colors hover:bg-amber-100 sm:flex-none"
                                >
                                  <Download className="h-3.5 w-3.5" /> PDF
                                </button>
                              </div>
                              <button
                                onClick={handleSaveOrGenerateAgreement}
                                disabled={!isConfirmed || isProcessing}
                                className="flex w-full items-center justify-center rounded-lg bg-amber-600 px-6 py-2 text-[13px] font-bold text-white shadow-md transition-all hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto sm:w-auto"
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