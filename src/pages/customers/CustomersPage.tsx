import { useState, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import {
  Search,
  Plus,
  X,
  Building2,
  Phone,
  Briefcase,
  FileText,
  Trash2,
  UserSquare2,
  AlertCircle,
  Edit3,
  ImagePlus,
  Loader2,
  CheckCircle2,
  GraduationCap,
  BookOpen,
  User,
  Download,
  Printer,
  Lock,
} from "lucide-react";
import { getSubtreeCompanyIds, useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

type MasterContactMeta = {
  id: string;
  phone_normalized: string;
  primary_name: string | null;
  primary_email: string | null;
  contact_tag: "ZAC_INHOUSE" | "RADIX_IBP" | "EXTERNAL_CLIENT";
  zac_employee_id: number | null;
  zac_designation: string | null;
  company_count: number;
};

const CONTACT_TAG_META: Record<
  "ZAC_INHOUSE" | "RADIX_IBP" | "EXTERNAL_CLIENT",
  { label: string; cls: string }
> = {
  ZAC_INHOUSE: {
    label: "ZAC In-House",
    cls: "bg-[#142352] text-white border-[#142352]",
  },
  RADIX_IBP: {
    label: "RADIX IBP",
    cls: "bg-[#eff5ff] text-[#1d4ed8] border-[#dbeafe]",
  },
  EXTERNAL_CLIENT: {
    label: "External",
    cls: "bg-slate-50 text-slate-600 border-slate-200",
  },
};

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

export default function CustomersPage() {
  const navigate = useNavigate();
  const { role, activeWorkspace, companyId } = useAuthStore();
  const {
    customers,
    masterContacts,
    companies,
    projects,
    invoices,
    fetchAllData,
  } = useDataStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isOpsManager = role === "ops_manager";
  const canManageOps = isAdmin || isHead || isOpsManager;

  const currentCompanyId = isAdmin ? activeWorkspace || "" : companyId;
  const currentCompany = companies.find(
    (c: any) => c.id?.toString() === currentCompanyId?.toString()
  );

  const masterContactById = useMemo(() => {
    const map = new Map<string, MasterContactMeta>();
    for (const mc of (masterContacts || []) as MasterContactMeta[]) {
      if (mc?.id) map.set(mc.id, mc);
    }
    return map;
  }, [masterContacts]);

  const scopeCompanyIds = useMemo<number[]>(() => {
    if (isAdmin && !activeWorkspace) {
      return companies.map((c: any) => Number(c.id));
    }
    if (!currentCompanyId) return [];
    const rootId = Number(currentCompanyId);
    return isHead ? getSubtreeCompanyIds(companies, rootId) : [rootId];
  }, [isAdmin, activeWorkspace, currentCompanyId, isHead, companies]);

  const filterableCompanies = useMemo(() => {
    if (isAdmin && !activeWorkspace) return companies;
    return companies.filter((c: any) =>
      scopeCompanyIds.includes(Number(c.id))
    );
  }, [isAdmin, activeWorkspace, companies, scopeCompanyIds]);

  const assignableCompanies = useMemo(() => {
    if (isAdmin) return companies;
    return companies.filter(
      (c: any) =>
        scopeCompanyIds.includes(Number(c.id)) && c.status === "active"
    );
  }, [isAdmin, companies, scopeCompanyIds]);

  const allowedFinanceCompanyIds = useMemo<number[]>(() => {
    if (isAdmin) return companies.map((c: any) => Number(c.id));
    if (!isHead) return [];
    return scopeCompanyIds.filter((cid) => {
      const comp = companies.find((item: any) => Number(item.id) === cid);
      return comp && comp.allow_head_finance !== false;
    });
  }, [isAdmin, isHead, companies, scopeCompanyIds]);

  const canViewFinance =
    isAdmin || (isHead && allowedFinanceCompanyIds.length > 0);
  const canViewCompanyFinance = (compId: number | string | null | undefined) => {
    if (isAdmin) return true;
    if (!isHead || compId == null) return false;
    return allowedFinanceCompanyIds.includes(Number(compId));
  };

  const canFilterByCompany =
    (isAdmin && !activeWorkspace) ||
    (isHead && filterableCompanies.length > 1);
  const showCompanyBadge =
    (isAdmin && !activeWorkspace) || (isHead && scopeCompanyIds.length > 1);

  const isAcademy =
    currentCompany?.business_type === "academy" ||
    currentCompany?.business_type?.includes("education");

  const defaultCompanyIdStr = isAdmin
    ? currentCompanyId?.toString() || ""
    : assignableCompanies.some(
        (c: any) => Number(c.id) === Number(currentCompanyId)
      )
    ? currentCompanyId?.toString() || ""
    : assignableCompanies[0]?.id?.toString() || "";

  const [searchQuery, setSearchQuery] = useState("");
  const [filterCompanyId, setFilterCompanyId] = useState<string>("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<"profile" | "projects" | "finance">(
    "profile"
  );
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

  const [saveStatus, setSaveStatus] = useState<
    "idle" | "compressing" | "uploading" | "saving"
  >("idle");
  const [saveError, setSaveError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);

  const [isReportConfigOpen, setIsReportConfigOpen] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [reportConfig, setReportConfig] = useState({
    courseId: "all",
    showPhone: true,
    showEmail: true,
    showAddress: false,
    showCourse: true,
    showFinancials: true,
  });

  const [formData, setFormData] = useState({
    company_id: defaultCompanyIdStr,
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
  });

  const visibleCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers
      .filter((c: any) => {
        const mc = c.master_contact_id
          ? masterContactById.get(c.master_contact_id)
          : undefined;
        const matchesSearch =
          !q ||
          [
            c.name,
            c.contact_person,
            c.phone,
            c.phone_normalized,
            mc?.contact_tag,
            mc?.zac_designation,
          ].some((v) => String(v || "").toLowerCase().includes(q));
        const cid = Number(c.company_id);

        if (isAdmin && !activeWorkspace) {
          const matchesCompany =
            filterCompanyId === "all" || cid.toString() === filterCompanyId;
          return matchesSearch && matchesCompany;
        }
        if (!scopeCompanyIds.includes(cid)) return false;
        const matchesCompany =
          filterCompanyId === "all" || cid.toString() === filterCompanyId;
        return matchesSearch && matchesCompany;
      })
      .sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""));
  }, [
    customers,
    masterContactById,
    searchQuery,
    isAdmin,
    activeWorkspace,
    filterCompanyId,
    scopeCompanyIds,
  ]);

  const reportProjectOptions = useMemo(() => {
    return projects.filter((p: any) => {
      const cid = Number(p.company_id);
      if (isAdmin && !activeWorkspace) {
        return filterCompanyId === "all" || cid.toString() === filterCompanyId;
      }
      if (!scopeCompanyIds.includes(cid)) return false;
      return filterCompanyId === "all" || cid.toString() === filterCompanyId;
    });
  }, [projects, isAdmin, activeWorkspace, filterCompanyId, scopeCompanyIds]);

  const modalCompanyOptions = useMemo(() => {
    if (isAdmin) return companies;
    const base = [...assignableCompanies];
    if (
      selectedCustomer?.company_id != null &&
      !base.some(
        (c: any) => Number(c.id) === Number(selectedCustomer.company_id)
      )
    ) {
      const existingComp = companies.find(
        (c: any) => Number(c.id) === Number(selectedCustomer.company_id)
      );
      if (existingComp) base.push(existingComp);
    }
    return base;
  }, [isAdmin, companies, assignableCompanies, selectedCustomer]);

  if (!canManageOps) {
    return (
      <div className="mx-auto my-20 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-base font-bold text-[#0f172a]">
          Directory Access Restricted
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Only Global Admins, Company Leads, and Ops Managers can access the
          client directory.
        </p>
      </div>
    );
  }

  const hasUnsavedChanges =
    formData.name.trim() !== (selectedCustomer?.name || "").trim() ||
    formData.contact_person.trim() !==
      (selectedCustomer?.contact_person || "").trim() ||
    formData.email.trim() !== (selectedCustomer?.email || "").trim() ||
    formData.phone.trim() !== (selectedCustomer?.phone || "").trim() ||
    formData.address.trim() !== (selectedCustomer?.address || "").trim() ||
    formData.company_id !==
      (selectedCustomer?.company_id?.toString() || defaultCompanyIdStr) ||
    imageFile !== null ||
    removeImage;

  const openNewCustomer = () => {
    setSelectedCustomer(null);
    const prefillCompId =
      filterCompanyId !== "all" &&
      assignableCompanies.some(
        (c: any) => c.id?.toString() === filterCompanyId
      )
        ? filterCompanyId
        : defaultCompanyIdStr;

    setFormData({
      company_id: prefillCompId,
      name: "",
      contact_person: "",
      email: "",
      phone: "",
      address: "",
    });
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(false);
    setShowPhotoMenu(false);
    setSaveError("");
    setIsSuccess(false);
    setModalTab("profile");
    setIsModalOpen(true);
  };

  const openCustomerDossier = (customer: any) => {
    setSelectedCustomer(customer);
    setFormData({
      company_id: customer.company_id?.toString() || "",
      name: customer.name || "",
      contact_person: customer.contact_person || "",
      email: customer.email || "",
      phone: customer.phone || "",
      address: customer.address || "",
    });
    setImageFile(null);
    setImagePreview(customer.profile_image_url || null);
    setRemoveImage(false);
    setShowPhotoMenu(false);
    setSaveError("");
    setIsSuccess(false);
    setModalTab("profile");
    setIsModalOpen(true);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImageFile(e.target.files[0]);
      setImagePreview(URL.createObjectURL(e.target.files[0]));
      setRemoveImage(false);
      setShowPhotoMenu(false);
    }
  };

  const handleRemovePhoto = () => {
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(true);
    setShowPhotoMenu(false);
  };

  const deleteOldAvatar = async (url: string | null) => {
    if (!url) return;
    try {
      const urlParts = url.split("/");
      const fileName = urlParts[urlParts.length - 1];
      if (fileName) await supabase.storage.from("avatars").remove([fileName]);
    } catch {
      console.warn("Could not delete old image.");
    }
  };

  const handleSaveCustomer = async () => {
    setSaveError("");
    if (!formData.name.trim()) {
      setSaveError(
        isAcademy
          ? "Student name is required."
          : "Company or client name is required."
      );
      return;
    }
    if (!formData.company_id) {
      setSaveError("Please select a company.");
      return;
    }

    const targetCompanyId = parseInt(formData.company_id, 10);
    if (!isAdmin && !scopeCompanyIds.includes(targetCompanyId)) {
      setSaveError("You do not have permission for the selected company.");
      return;
    }

    setSaveStatus("saving");
    setIsSuccess(false);

    try {
      let avatarUrl = selectedCustomer?.profile_image_url || null;

      if (imageFile || removeImage) {
        if (selectedCustomer?.profile_image_url) {
          await deleteOldAvatar(selectedCustomer.profile_image_url);
        }
      }

      if (imageFile) {
        setSaveStatus("compressing");
        const compressedFile = await compressImage(imageFile, 400, 0.8);

        setSaveStatus("uploading");
        const fileName = `client_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2)}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(fileName, compressedFile);
        if (!uploadError) {
          const { data } = supabase.storage
            .from("avatars")
            .getPublicUrl(fileName);
          avatarUrl = data.publicUrl;
        }
      } else if (removeImage) {
        avatarUrl = null;
      }

      setSaveStatus("saving");
      const payload = {
        company_id: targetCompanyId,
        name: formData.name.trim(),
        contact_person: formData.contact_person.trim() || null,
        email: formData.email.trim() || null,
        phone: formData.phone.trim() || null,
        address: formData.address.trim() || null,
        profile_image_url: avatarUrl,
      };

      if (!selectedCustomer) {
        const { error } = await supabase.from("customers").insert([payload]);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("customers")
          .update(payload)
          .eq("id", selectedCustomer.id);
        if (error) throw error;
        setSelectedCustomer({ ...selectedCustomer, ...payload });
      }

      await fetchAllData();

      setImageFile(null);
      setRemoveImage(false);

      setSaveStatus("idle");
      setIsSuccess(true);
      setTimeout(() => setIsSuccess(false), 3000);

      if (!selectedCustomer) setIsModalOpen(false);
    } catch (error: any) {
      setSaveError(error.message || "Could not save profile.");
      setSaveStatus("idle");
    }
  };

  const handleDeleteCustomer = async () => {
    if (!selectedCustomer || !isAdmin) return;
    if (
      !window.confirm(
        `Are you sure you want to delete ${selectedCustomer.name}? This cannot be undone.`
      )
    ) {
      return;
    }

    setSaveStatus("saving");
    setSaveError("");
    try {
      if (selectedCustomer.profile_image_url) {
        await deleteOldAvatar(selectedCustomer.profile_image_url);
      }
      const { error } = await supabase
        .from("customers")
        .delete()
        .eq("id", selectedCustomer.id);
      if (error) throw error;
      await fetchAllData();
      setIsModalOpen(false);
    } catch (error: any) {
      setSaveError(
        isAcademy
          ? `Error deleting student: ${error.message}`
          : `Error deleting client: ${error.message}`
      );
    } finally {
      setSaveStatus("idle");
    }
  };

  const handleProjectClick = (projectId: number) => {
    setIsModalOpen(false);
    navigate("/projects", { state: { openProjectId: projectId } });
  };

  const getClientFinancials = (clientId: number, clientCompanyId: number) => {
    if (!canViewCompanyFinance(clientCompanyId)) {
      return { totalBilled: 0, totalPaid: 0, totalPending: 0, invoiceCount: 0 };
    }
    const clientInvoices = invoices.filter(
      (i: any) =>
        Number(i.customer_id) === Number(clientId) &&
        Number(i.company_id) === Number(clientCompanyId)
    );
    const totalBilled = clientInvoices.reduce(
      (sum: number, inv: any) => sum + parseFloat(inv.total_amount || 0),
      0
    );
    const totalPaid = clientInvoices.reduce(
      (sum: number, inv: any) => sum + parseFloat(inv.amount_paid || 0),
      0
    );
    const totalPending = Math.max(0, totalBilled - totalPaid);
    return {
      totalBilled,
      totalPaid,
      totalPending,
      invoiceCount: clientInvoices.length,
    };
  };

  const displayImage =
    imagePreview ||
    (!removeImage && selectedCustomer?.profile_image_url
      ? selectedCustomer.profile_image_url
      : null);

  const selectedMasterContact = selectedCustomer?.master_contact_id
    ? masterContactById.get(selectedCustomer.master_contact_id) || null
    : null;

  const selectedCanViewFinance = Boolean(
    selectedCustomer && canViewCompanyFinance(selectedCustomer.company_id)
  );

  const showPrintFinancials = canViewFinance && reportConfig.showFinancials;

  const handlePrintPDF = () => {
    setIsReportConfigOpen(false);
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => setIsPrinting(false), 500);
    }, 500);
  };

  const printFilteredCustomers = visibleCustomers.filter((client: any) => {
    if (reportConfig.courseId === "all") return true;
    const isEnrolled =
      projects.some(
        (p: any) =>
          p.id.toString() === reportConfig.courseId &&
          Number(p.customer_id) === Number(client.id)
      ) ||
      invoices.some(
        (i: any) =>
          i.project_id?.toString() === reportConfig.courseId &&
          Number(i.customer_id) === Number(client.id)
      );
    return isEnrolled;
  });

  const getPrintFinancials = (clientId: number, clientCompanyId: number) => {
    if (!canViewCompanyFinance(clientCompanyId)) {
      return { billed: 0, paid: 0, due: 0, allowed: false };
    }
    let clientInvoices = invoices.filter(
      (i: any) =>
        Number(i.customer_id) === Number(clientId) &&
        Number(i.company_id) === Number(clientCompanyId)
    );
    if (reportConfig.courseId !== "all") {
      clientInvoices = clientInvoices.filter(
        (i: any) => i.project_id?.toString() === reportConfig.courseId
      );
    }
    const billed = clientInvoices.reduce(
      (sum: number, inv: any) => sum + parseFloat(inv.total_amount || 0),
      0
    );
    const paid = clientInvoices.reduce(
      (sum: number, inv: any) => sum + parseFloat(inv.amount_paid || 0),
      0
    );
    return { billed, paid, due: Math.max(0, billed - paid), allowed: true };
  };

  const scopeEyebrow = isAcademy
    ? "STUDENT DIRECTORY"
    : "CLIENT DIRECTORY";

  return (
    <>
      <div className="mx-auto max-w-[1400px] space-y-6 pb-8 text-[#0f172a] print:hidden">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
              {scopeEyebrow}
            </span>
            <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-[#0f172a] sm:text-[38px] sm:leading-none">
              {isAcademy ? "Students." : "Customers."}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setIsReportConfigOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-4 w-4" /> PDF Report
            </button>
            <button
              type="button"
              onClick={openNewCustomer}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e]"
            >
              <Plus className="h-4 w-4" />{" "}
              {isAcademy ? "Register Student" : "Add Client"}
            </button>
          </div>
        </header>

        <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={
                isAcademy
                  ? "Search students by name, phone, or tag..."
                  : "Search clients by name, phone, tag, or designation..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-[#0f172a] outline-none placeholder:text-slate-400"
            />
          </div>
          {canFilterByCompany && (
            <div className="border-t border-slate-100 pt-2 sm:w-64 sm:shrink-0 sm:border-l sm:border-t-0 sm:pl-2 sm:pt-0">
              <select
                value={filterCompanyId}
                onChange={(e) => setFilterCompanyId(e.target.value)}
                className="h-10 w-full cursor-pointer rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3 text-sm font-semibold text-slate-700 outline-none focus:border-[#1f2f7a] focus:bg-white"
              >
                <option value="all">
                  {isAdmin
                    ? "All Subsidiaries"
                    : "All Authorized Divisions"}
                </option>
                {filterableCompanies.map((c: any) => (
                  <option key={c.id} value={c.id.toString()}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleCustomers.length === 0 ? (
            <div className="col-span-full flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-slate-400">
              {isAcademy ? (
                <GraduationCap className="mb-2 h-8 w-8 text-slate-300" />
              ) : (
                <UserSquare2 className="mb-2 h-8 w-8 text-slate-300" />
              )}
              <p className="text-xs font-bold uppercase tracking-wider">
                {isAcademy ? "No Students Found" : "No Clients Found"}
              </p>
            </div>
          ) : (
            visibleCustomers.map((client: any) => {
              const showClientFinance = canViewCompanyFinance(client.company_id);
              const financials = getClientFinancials(
                client.id,
                client.company_id
              );
              const mc = client.master_contact_id
                ? masterContactById.get(client.master_contact_id)
                : undefined;
              const tagMeta = mc ? CONTACT_TAG_META[mc.contact_tag] : null;
              const isCrossCompany = Boolean(mc && mc.company_count > 1);

              const clientProjectIds = new Set([
                ...projects
                  .filter(
                    (p: any) => Number(p.customer_id) === Number(client.id)
                  )
                  .map((p: any) => p.id),
                ...invoices
                  .filter(
                    (i: any) =>
                      Number(i.customer_id) === Number(client.id) &&
                      i.project_id
                  )
                  .map((i: any) => i.project_id),
              ]);
              const customerProjects = projects.filter((p: any) =>
                clientProjectIds.has(p.id)
              );

              const latestProject = customerProjects.sort(
                (a: any, b: any) =>
                  new Date(b.created_at).getTime() -
                  new Date(a.created_at).getTime()
              )[0];

              return (
                <article
                  key={client.id}
                  onClick={() => openCustomerDossier(client)}
                  className="flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300"
                >
                  <div className="relative flex flex-row items-center border-b border-slate-100 p-5 text-left sm:flex-col sm:items-start">
                    {showClientFinance && financials.totalPending > 0 && (
                      <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                        <AlertCircle className="h-3 w-3" /> Due
                      </span>
                    )}

                    <div className="mr-3 flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#f8fafc] text-slate-400 sm:mb-3.5 sm:mr-0 sm:h-14 sm:w-14">
                      {client.profile_image_url ? (
                        <img
                          src={client.profile_image_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : isAcademy ? (
                        <GraduationCap className="h-6 w-6" />
                      ) : (
                        <Building2 className="h-6 w-6" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 w-full">
                      <h3 className="truncate pr-14 text-base font-bold text-[#0f172a] sm:pr-0">
                        {client.name}
                      </h3>

                      {((tagMeta && mc?.contact_tag !== "EXTERNAL_CLIENT") ||
                        isCrossCompany) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {tagMeta && mc?.contact_tag !== "EXTERNAL_CLIENT" && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tagMeta.cls}`}
                            >
                              {tagMeta.label}
                            </span>
                          )}
                          {isCrossCompany && (
                            <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                              Cross-Company · {mc?.company_count}
                            </span>
                          )}
                        </div>
                      )}

                      {isAcademy && latestProject && (
                        <span className="mt-1.5 inline-block max-w-full truncate rounded-full border border-[#dbeafe] bg-[#eff5ff] px-2.5 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                          Enrolled: {latestProject.name}
                        </span>
                      )}

                      <div className="mt-2.5 space-y-1">
                        <p className="flex items-center gap-1.5 truncate text-xs text-slate-600">
                          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {client.contact_person ||
                              (isAcademy
                                ? "No Guardian Listed"
                                : "No Primary Contact")}
                          </span>
                        </p>
                        {client.phone && (
                          <p className="flex items-center gap-1.5 truncate text-xs text-slate-600">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{client.phone}</span>
                          </p>
                        )}
                        {showCompanyBadge && (
                          <p className="mt-2 flex items-center gap-1.5 truncate border-t border-slate-100 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            <Building2 className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {
                                companies.find(
                                  (c: any) =>
                                    Number(c.id) === Number(client.company_id)
                                )?.name
                              }
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between bg-[#f8fafc] px-5 py-3.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {isAcademy ? "Total Courses" : "Total Projects"}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#0f172a]">
                        {isAcademy ? (
                          <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                        ) : (
                          <Briefcase className="h-3.5 w-3.5 text-slate-500" />
                        )}
                        {customerProjects.length}
                      </p>
                    </div>
                    {showClientFinance && (
                      <div className="text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {isAcademy ? "Total Tuition" : "Total Billed"}
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-emerald-700">
                          ₹{financials.totalBilled.toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {isModalOpen && (
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/35 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex h-full max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl sm:h-[680px]"
            >
              <div className="shrink-0 border-b border-slate-200 bg-[#f8fafc] px-6 pt-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#eff5ff] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
                      {isAcademy ? "Student Profile" : "Client Profile"}
                    </span>
                    <h3 className="mt-1.5 truncate text-xl font-bold text-[#0f172a]">
                      {selectedCustomer
                        ? selectedCustomer.name
                        : isAcademy
                        ? "Register New Student"
                        : "Register New Client"}
                    </h3>

                    {selectedMasterContact && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            CONTACT_TAG_META[selectedMasterContact.contact_tag]
                              .cls
                          }`}
                        >
                          {
                            CONTACT_TAG_META[selectedMasterContact.contact_tag]
                              .label
                          }
                          {selectedMasterContact.contact_tag ===
                            "ZAC_INHOUSE" &&
                          selectedMasterContact.zac_designation
                            ? ` · ${selectedMasterContact.zac_designation}`
                            : ""}
                        </span>
                        {selectedMasterContact.company_count > 1 && (
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                            Cross-Company ·{" "}
                            {selectedMasterContact.company_count} companies
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-slate-500">
                          {selectedMasterContact.phone_normalized}
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-[#0f172a]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button
                    type="button"
                    onClick={() => setModalTab("profile")}
                    className={`relative whitespace-nowrap pb-3 text-xs font-bold uppercase tracking-wider transition ${
                      modalTab === "profile"
                        ? "text-[#142352]"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    1. Profile & Details
                    {modalTab === "profile" && (
                      <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#1f2f7a]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalTab("projects")}
                    disabled={!selectedCustomer}
                    className={`relative whitespace-nowrap pb-3 text-xs font-bold uppercase tracking-wider transition ${
                      !selectedCustomer
                        ? "cursor-not-allowed opacity-35"
                        : modalTab === "projects"
                        ? "text-[#142352]"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    2. {isAcademy ? "Academic Record" : "Project History"}
                    {modalTab === "projects" && (
                      <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#1f2f7a]" />
                    )}
                  </button>
                  {selectedCanViewFinance && (
                    <button
                      type="button"
                      onClick={() => setModalTab("finance")}
                      disabled={!selectedCustomer}
                      className={`relative whitespace-nowrap pb-3 text-xs font-bold uppercase tracking-wider transition ${
                        !selectedCustomer
                          ? "cursor-not-allowed opacity-35"
                          : modalTab === "finance"
                          ? "text-[#142352]"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      3. {isAcademy ? "Tuition Ledger" : "Billing & Payouts"}
                      {modalTab === "finance" && (
                        <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#1f2f7a]" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col overflow-y-auto bg-white p-6">
                {modalTab === "profile" && (
                  <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 md:flex-row">
                    <div className="flex shrink-0 flex-col items-center">
                      <div className="relative">
                        <input
                          type="file"
                          accept="image/*"
                          ref={fileInputRef}
                          onChange={handleImageSelect}
                          className="hidden"
                        />
                        <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafc] text-slate-300">
                          {displayImage ? (
                            <img
                              src={displayImage}
                              alt="Client"
                              className="h-full w-full object-cover"
                            />
                          ) : isAcademy ? (
                            <GraduationCap className="h-10 w-10" />
                          ) : (
                            <Building2 className="h-10 w-10" />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowPhotoMenu(!showPhotoMenu)}
                          className="absolute -bottom-2 -right-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {showPhotoMenu && (
                          <>
                            <div
                              className="fixed inset-0 z-10"
                              onClick={() => setShowPhotoMenu(false)}
                            />
                            <div className="absolute left-1/2 top-full z-20 mt-3 w-44 -translate-x-1/2 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="flex w-full items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <ImagePlus className="h-3.5 w-3.5" /> Upload
                                Image
                              </button>
                              {displayImage && (
                                <button
                                  type="button"
                                  onClick={handleRemovePhoto}
                                  className="flex w-full items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Remove
                                  Image
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 space-y-5">
                      {((isAdmin && !activeWorkspace) ||
                        modalCompanyOptions.length > 1) && (
                        <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4">
                          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                            Owning Subsidiary
                          </label>
                          <select
                            value={formData.company_id}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                company_id: e.target.value,
                              })
                            }
                            className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                          >
                            <option value="" disabled>
                              Select company
                            </option>
                            {modalCompanyOptions.map((c: any) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                                {c.status === "on_hold" ? " (On Hold)" : ""}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4">
                        <h4 className="border-b border-slate-200/80 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          {isAcademy ? "Student Details" : "Company Details"}
                        </h4>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                            {isAcademy
                              ? "Student Full Name *"
                              : "Company / Entity Name *"}
                          </label>
                          <input
                            type="text"
                            value={formData.name}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                name: e.target.value,
                              })
                            }
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                          />
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                              {isAcademy
                                ? "Parent / Guardian Name"
                                : "Primary Contact"}
                            </label>
                            <input
                              type="text"
                              placeholder="Contact name"
                              value={formData.contact_person}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  contact_person: e.target.value,
                                })
                              }
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                            />
                          </div>
                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                              {isAcademy
                                ? "Student / Guardian Email"
                                : "Contact Email"}
                            </label>
                            <input
                              type="email"
                              placeholder="contact@email.com"
                              value={formData.email}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  email: e.target.value,
                                })
                              }
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                            />
                          </div>
                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                              Phone Number
                            </label>
                            <input
                              type="text"
                              placeholder="+91 98765 43210"
                              value={formData.phone}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  phone: e.target.value,
                                })
                              }
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                              {isAcademy
                                ? "Residential Address"
                                : "Registered Address"}
                            </label>
                            <textarea
                              value={formData.address}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  address: e.target.value,
                                })
                              }
                              className="h-20 w-full resize-none rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                              placeholder="Street address, city, state..."
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {modalTab === "projects" && selectedCustomer && (
                  <div className="space-y-4">
                    {(() => {
                      const linkedProjectIds = Array.from(
                        new Set([
                          ...projects
                            .filter(
                              (p: any) =>
                                Number(p.customer_id) ===
                                Number(selectedCustomer.id)
                            )
                            .map((p: any) => p.id),
                          ...invoices
                            .filter(
                              (i: any) =>
                                Number(i.customer_id) ===
                                  Number(selectedCustomer.id) && i.project_id
                            )
                            .map((i: any) => i.project_id),
                        ])
                      );
                      const customerProjects = projects.filter((p: any) =>
                        linkedProjectIds.includes(p.id)
                      );

                      if (customerProjects.length === 0) {
                        return (
                          <p className="py-10 text-center text-sm text-slate-400">
                            {isAcademy
                              ? "No courses linked to this student yet."
                              : "No projects linked to this client yet."}
                          </p>
                        );
                      }

                      return (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {customerProjects.map((proj: any) => (
                            <div
                              key={proj.id}
                              onClick={() => handleProjectClick(proj.id)}
                              className="flex cursor-pointer flex-col rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4 transition hover:border-slate-300"
                            >
                              <p className="text-sm font-bold text-[#0f172a]">
                                {proj.name}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                    proj.status === "Completed" ||
                                    proj.status === "Graduated"
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-[#dbeafe] bg-[#eff5ff] text-[#1d4ed8]"
                                  }`}
                                >
                                  {proj.status}
                                </span>
                                {proj.is_archived && (
                                  <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                    Archived
                                  </span>
                                )}
                              </div>
                              <p className="mt-2 line-clamp-2 flex-1 text-xs text-slate-500">
                                {proj.description || "No description provided."}
                              </p>
                              <div className="mt-3 flex items-end justify-between border-t border-slate-200/80 pt-2.5">
                                {selectedCanViewFinance ? (
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                      {isAcademy
                                        ? "Tuition Fee"
                                        : "Expected Value"}
                                    </p>
                                    <p className="text-sm font-bold tabular-nums text-[#0f172a]">
                                      ₹
                                      {(
                                        proj.expected_amount || 0
                                      ).toLocaleString()}
                                    </p>
                                  </div>
                                ) : (
                                  <div />
                                )}
                                <div className="text-right">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    {isAcademy
                                      ? "Completion Date"
                                      : "Due Date"}
                                  </p>
                                  <p className="text-xs font-medium text-slate-600">
                                    {proj.due_date
                                      ? new Date(
                                          proj.due_date
                                        ).toLocaleDateString()
                                      : "Unscheduled"}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {modalTab === "finance" &&
                  selectedCustomer &&
                  selectedCanViewFinance && (
                    <div className="space-y-6">
                      {(() => {
                        const financials = getClientFinancials(
                          selectedCustomer.id,
                          selectedCustomer.company_id
                        );
                        const customerInvoices = invoices.filter(
                          (i: any) =>
                            Number(i.customer_id) ===
                              Number(selectedCustomer.id) &&
                            Number(i.company_id) ===
                              Number(selectedCustomer.company_id)
                        );

                        return (
                          <>
                            <div className="grid grid-cols-3 gap-3">
                              <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4 text-center">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  {isAcademy ? "Total Tuition" : "Total Billed"}
                                </p>
                                <p className="mt-1 text-lg font-bold tabular-nums text-[#0f172a] sm:text-xl">
                                  ₹{financials.totalBilled.toLocaleString()}
                                </p>
                              </div>
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                  Total Paid
                                </p>
                                <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700 sm:text-xl">
                                  ₹{financials.totalPaid.toLocaleString()}
                                </p>
                              </div>
                              <div
                                className={`rounded-xl border p-4 text-center ${
                                  financials.totalPending > 0
                                    ? "border-amber-200 bg-amber-50"
                                    : "border-slate-200/80 bg-[#f8fafc]"
                                }`}
                              >
                                <p
                                  className={`text-[10px] font-bold uppercase tracking-wider ${
                                    financials.totalPending > 0
                                      ? "text-amber-700"
                                      : "text-slate-400"
                                  }`}
                                >
                                  Pending Balance
                                </p>
                                <p
                                  className={`mt-1 text-lg font-bold tabular-nums sm:text-xl ${
                                    financials.totalPending > 0
                                      ? "text-amber-800"
                                      : "text-slate-500"
                                  }`}
                                >
                                  ₹{financials.totalPending.toLocaleString()}
                                </p>
                              </div>
                            </div>

                            <div>
                              <h4 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <FileText className="h-3.5 w-3.5" />
                                {isAcademy
                                  ? "Fee & Payment Ledger"
                                  : "Invoicing Ledger"}
                              </h4>

                              {customerInvoices.length === 0 ? (
                                <p className="py-8 text-center text-sm text-slate-400">
                                  No records issued to this{" "}
                                  {isAcademy ? "student" : "client"}.
                                </p>
                              ) : (
                                <div className="overflow-hidden rounded-xl border border-slate-200/90">
                                  <div className="overflow-x-auto">
                                    <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                                      <thead className="border-b border-slate-200 bg-[#f8fafc] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        <tr>
                                          <th className="px-4 py-2.5">
                                            {isAcademy
                                              ? "Ref No."
                                              : "Invoice No."}
                                          </th>
                                          <th className="px-4 py-2.5">
                                            {isAcademy ? "Course" : "Project"}
                                          </th>
                                          <th className="px-4 py-2.5">Status</th>
                                          <th className="px-4 py-2.5 text-right">
                                            {isAcademy
                                              ? "Tuition (₹)"
                                              : "Billed (₹)"}
                                          </th>
                                          <th className="px-4 py-2.5 text-right">
                                            Paid (₹)
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {customerInvoices
                                          .sort(
                                            (a: any, b: any) =>
                                              new Date(b.created_at).getTime() -
                                              new Date(a.created_at).getTime()
                                          )
                                          .map((inv: any) => (
                                            <tr key={inv.id}>
                                              <td className="px-4 py-3">
                                                <p className="font-bold text-[#0f172a]">
                                                  {inv.invoice_number}
                                                </p>
                                                <p className="text-[10px] text-slate-400">
                                                  {isAcademy
                                                    ? "Deadline:"
                                                    : "Due:"}{" "}
                                                  {inv.due_date
                                                    ? new Date(
                                                        inv.due_date
                                                      ).toLocaleDateString()
                                                    : "N/A"}
                                                </p>
                                              </td>
                                              <td className="px-4 py-3 text-slate-600">
                                                {inv.project_id
                                                  ? projects.find(
                                                      (p: any) =>
                                                        p.id === inv.project_id
                                                    )?.name
                                                  : "General / Standalone"}
                                              </td>
                                              <td className="px-4 py-3">
                                                <span
                                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                                    inv.status === "Paid"
                                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                      : inv.status ===
                                                        "Partially Paid"
                                                      ? "border-[#dbeafe] bg-[#eff5ff] text-[#1d4ed8]"
                                                      : "border-amber-200 bg-amber-50 text-amber-800"
                                                  }`}
                                                >
                                                  {inv.status}
                                                </span>
                                              </td>
                                              <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0f172a]">
                                                ₹
                                                {parseFloat(
                                                  inv.total_amount || 0
                                                ).toLocaleString()}
                                              </td>
                                              <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">
                                                ₹
                                                {parseFloat(
                                                  inv.amount_paid || 0
                                                ).toLocaleString()}
                                              </td>
                                            </tr>
                                          ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              )}
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
              </div>

              <div className="shrink-0 border-t border-slate-200 bg-[#f8fafc] px-6 py-4">
                {saveError && (
                  <p
                    role="alert"
                    className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{saveError}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    {selectedCustomer && isAdmin && modalTab === "profile" && (
                      <button
                        type="button"
                        onClick={handleDeleteCustomer}
                        disabled={saveStatus !== "idle"}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    )}
                  </div>

                  <div className="ml-auto flex items-center gap-2">
                    {isSuccess && !hasUnsavedChanges && modalTab === "profile" && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="inline-flex h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      Close
                    </button>

                    {hasUnsavedChanges && modalTab === "profile" && (
                      <button
                        type="button"
                        onClick={handleSaveCustomer}
                        disabled={saveStatus !== "idle"}
                        className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] disabled:opacity-50"
                      >
                        {saveStatus !== "idle" && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        {saveStatus === "compressing"
                          ? "Compressing..."
                          : saveStatus === "uploading"
                          ? "Uploading..."
                          : saveStatus === "saving"
                          ? "Saving..."
                          : "Save Changes"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {isReportConfigOpen && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/35 p-4 print:hidden">
            <div className="flex w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 bg-[#f8fafc] px-5 py-4">
                <h3 className="text-base font-bold text-[#0f172a]">
                  Export {isAcademy ? "Student Roster" : "Client List"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsReportConfigOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Filter by {isAcademy ? "Course / Batch" : "Project"}
                  </label>
                  <select
                    value={reportConfig.courseId}
                    onChange={(e) =>
                      setReportConfig({
                        ...reportConfig,
                        courseId: e.target.value,
                      })
                    }
                    className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0f172a] outline-none focus:border-[#1f2f7a]"
                  >
                    <option value="all">
                      All {isAcademy ? "Students" : "Clients"}
                    </option>
                    {reportProjectOptions.map((p: any) => (
                      <option key={p.id} value={p.id.toString()}>
                        {p.name}
                        {p.is_archived ? " (Archived)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="mb-2.5 text-xs font-semibold text-slate-600">
                    Columns to Include
                  </p>
                  <div className="space-y-2.5">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={reportConfig.showPhone}
                        onChange={(e) =>
                          setReportConfig({
                            ...reportConfig,
                            showPhone: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      Phone Number
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={reportConfig.showEmail}
                        onChange={(e) =>
                          setReportConfig({
                            ...reportConfig,
                            showEmail: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      Email Address
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={reportConfig.showAddress}
                        onChange={(e) =>
                          setReportConfig({
                            ...reportConfig,
                            showAddress: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      Registered Address
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={reportConfig.showCourse}
                        onChange={(e) =>
                          setReportConfig({
                            ...reportConfig,
                            showCourse: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      {isAcademy ? "Enrolled Courses" : "Linked Projects"}
                    </label>
                    {canViewFinance && (
                      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={reportConfig.showFinancials}
                          onChange={(e) =>
                            setReportConfig({
                              ...reportConfig,
                              showFinancials: e.target.checked,
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        Financials (Billed / Paid / Due)
                      </label>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 bg-[#f8fafc] px-5 py-4">
                <button
                  type="button"
                  onClick={() => setIsReportConfigOpen(false)}
                  className="inline-flex h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePrintPDF}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1f2f7a] px-4 text-xs font-semibold text-white hover:bg-[#17245e]"
                >
                  <Printer className="h-3.5 w-3.5" /> Generate PDF
                </button>
              </div>
            </div>
          </div>
        )}

        {isPrinting &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className="fixed inset-0 z-[999999] overflow-visible bg-white p-12 font-sans text-[#0f172a] print:relative print:block print:h-auto print:w-full print:m-0 print:p-0"
              style={{
                WebkitPrintColorAdjust: "exact",
                printColorAdjust: "exact",
              }}
            >
              <div className="mb-6 flex items-start justify-between border-b-2 border-[#0f172a] pb-6">
                <div className="flex items-center gap-4">
                  {currentCompany?.logo_url ? (
                    <img
                      src={currentCompany.logo_url}
                      className="h-14 max-w-[140px] object-contain"
                      alt=""
                    />
                  ) : (
                    <Building2 className="h-9 w-9 text-[#0f172a]" />
                  )}
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">
                      {currentCompany?.name || "Zac Holdings"}
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {reportConfig.courseId !== "all"
                        ? `${
                            projects.find(
                              (p: any) =>
                                p.id.toString() === reportConfig.courseId
                            )?.name || "Selected Project"
                          } Roster`
                        : isAcademy
                        ? "Student Roster"
                        : "Client Roster"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <h1 className="text-xl font-bold uppercase tracking-tight text-[#0f172a]">
                    REPORT
                  </h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Date: {new Date().toLocaleDateString()}
                  </p>
                </div>
              </div>

              <table className="w-full border-collapse text-left text-[10px]">
                <thead>
                  <tr className="border-b-2 border-slate-800 uppercase tracking-wider text-[#0f172a]">
                    <th className="py-2 pr-2 font-bold">
                      {isAcademy ? "Student" : "Client"}
                    </th>
                    {reportConfig.showPhone && (
                      <th className="px-2 py-2 font-bold">Phone</th>
                    )}
                    {reportConfig.showEmail && (
                      <th className="px-2 py-2 font-bold">Email</th>
                    )}
                    {reportConfig.showAddress && (
                      <th className="w-48 px-2 py-2 font-bold">Address</th>
                    )}
                    {reportConfig.showCourse && (
                      <th className="px-2 py-2 font-bold">
                        {isAcademy ? "Course / Project" : "Linked Projects"}
                      </th>
                    )}
                    {showPrintFinancials && (
                      <>
                        <th className="px-2 py-2 text-right font-bold">
                          Billed
                        </th>
                        <th className="px-2 py-2 text-right font-bold">Paid</th>
                        <th className="py-2 pl-2 text-right font-bold">Due</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {printFilteredCustomers.map((client: any) => {
                    const linkedProjectIds = Array.from(
                      new Set([
                        ...projects
                          .filter(
                            (p: any) =>
                              Number(p.customer_id) === Number(client.id)
                          )
                          .map((p: any) => p.id),
                        ...invoices
                          .filter(
                            (i: any) =>
                              Number(i.customer_id) === Number(client.id) &&
                              i.project_id
                          )
                          .map((i: any) => i.project_id),
                      ])
                    );

                    const displayCourses =
                      reportConfig.courseId !== "all"
                        ? projects.find(
                            (p: any) =>
                              p.id.toString() === reportConfig.courseId
                          )?.name || ""
                        : projects
                            .filter((p: any) => linkedProjectIds.includes(p.id))
                            .map((p: any) => p.name)
                            .join(", ") || "-";

                    const clientFinancials = showPrintFinancials
                      ? getPrintFinancials(client.id, client.company_id)
                      : { billed: 0, paid: 0, due: 0, allowed: false };

                    return (
                      <tr key={client.id} className="print:break-inside-avoid">
                        <td className="py-2.5 pr-2 align-top">
                          <p className="text-xs font-bold text-[#0f172a]">
                            {client.name}
                          </p>
                          {client.contact_person && (
                            <p className="mt-0.5 text-[9px] text-slate-500">
                              {client.contact_person}
                            </p>
                          )}
                        </td>
                        {reportConfig.showPhone && (
                          <td className="px-2 py-2.5 align-top font-medium">
                            {client.phone || "-"}
                          </td>
                        )}
                        {reportConfig.showEmail && (
                          <td className="px-2 py-2.5 align-top font-medium">
                            {client.email || "-"}
                          </td>
                        )}
                        {reportConfig.showAddress && (
                          <td className="max-w-xs truncate px-2 py-2.5 align-top text-slate-600">
                            {client.address || "-"}
                          </td>
                        )}
                        {reportConfig.showCourse && (
                          <td className="px-2 py-2.5 align-top font-medium text-slate-600">
                            {displayCourses}
                          </td>
                        )}
                        {showPrintFinancials && (
                          <>
                            <td className="px-2 py-2.5 text-right align-top font-bold text-slate-800">
                              {clientFinancials.allowed
                                ? `₹${clientFinancials.billed.toLocaleString()}`
                                : "—"}
                            </td>
                            <td className="px-2 py-2.5 text-right align-top font-bold text-emerald-700">
                              {clientFinancials.allowed
                                ? `₹${clientFinancials.paid.toLocaleString()}`
                                : "—"}
                            </td>
                            <td
                              className={`py-2.5 pl-2 text-right align-top font-bold ${
                                clientFinancials.allowed &&
                                clientFinancials.due > 0
                                  ? "text-rose-600"
                                  : "text-slate-400"
                              }`}
                            >
                              {clientFinancials.allowed
                                ? `₹${clientFinancials.due.toLocaleString()}`
                                : "—"}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>,
            document.body
          )}
      </div>
    </>
  );
}