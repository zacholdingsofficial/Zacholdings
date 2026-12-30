import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Search,
  Mail,
  Phone,
  Building2,
  Edit3,
  Trash2,
  X,
  Camera,
  Wallet,
  LayoutGrid,
  List,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Briefcase,
  UserPlus,
  UserX,
  UserCheck,
} from "lucide-react";
import {
  useAuthStore,
  type AccessLevel,
  ROLE_PRIORITY,
  ROLE_LABELS,
  getRoleLabel,
  getSubtreeCompanyIds,
} from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

type RoleDraft = {
  id?: string;
  company_id: string;
  role: string;
  access_level: AccessLevel;
};

const inputCls =
  "w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-base font-medium text-[#0f172a] placeholder:text-slate-400 outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10 disabled:bg-slate-50 disabled:text-slate-500";
const btnPrimary =
  "inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full bg-[#1f2f7a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none";
const btnSecondary =
  "inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50";
const hideScrollbar =
  "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");

const compressImage = async (
  file: File,
  maxWidth = 300,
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

function getRoleBadgeClass(level?: string | null): string {
  switch (level) {
    case "admin":
      return "bg-[#142352] text-white";
    case "head":
      return "bg-[#eff5ff] text-[#1d4ed8] border border-[#dbeafe]";
    case "ops_manager":
      return "bg-indigo-50 text-indigo-700 border border-indigo-200";
    case "marketing_central":
      return "bg-violet-50 text-violet-700 border border-violet-200";
    default:
      return "bg-slate-50 text-slate-600 border border-slate-200";
  }
}

function getHighestAccessLevel(
  levels: (string | null | undefined)[]
): AccessLevel {
  for (const candidate of ROLE_PRIORITY) {
    if (levels.includes(candidate)) return candidate;
  }
  return "user";
}

function roleRequiresCompany(level: string): boolean {
  return level !== "admin" && level !== "marketing_central";
}

export default function EmployeesPage() {
  const { role, activeWorkspace, companyId, employeeId } = useAuthStore();
  const {
    employees,
    companies,
    projectAllocations,
    salaryPayments,
    projects,
    fetchAllData,
  } = useDataStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isGlobalAdminView = isAdmin && !activeWorkspace;

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCompanyId, setFilterCompanyId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "active" | "inactive" | "all"
  >("active");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "compressing" | "uploading" | "saving"
  >("idle");
  const [isSavingLedger, setIsSavingLedger] = useState(false);

  const [isNetworkSearchOpen, setIsNetworkSearchOpen] = useState(false);
  const [networkQuery, setNetworkQuery] = useState("");
  const [networkResults, setNetworkResults] = useState<any[]>([]);
  const [isSearchingNetwork, setIsSearchingNetwork] = useState(false);

  const [existingNetworkEmployee, setExistingNetworkEmployee] =
    useState<any>(null);
  const [isConfirmingExisting, setIsConfirmingExisting] = useState(false);
  const [linkRoleData, setLinkRoleData] = useState<{
    company_id: string;
    role: string;
    access_level: AccessLevel;
  }>({ company_id: "", role: "", access_level: "user" });

  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [ledgerEmployee, setLedgerEmployee] = useState<any>(null);

  const today = new Date().toISOString().split("T")[0];
  const [showEmpPaymentForm, setShowEmpPaymentForm] = useState(false);

  const [empPaymentForm, setEmpPaymentForm] = useState<{
    amount: string | number;
    payment_type: string;
    payment_date: string;
    notes: string;
    project_id: string;
  }>({
    amount: "",
    payment_type: "Advance",
    payment_date: today,
    notes: "",
    project_id: "",
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const currentCompanyId = isAdmin ? activeWorkspace || "" : companyId;

  const scopeCompanyIds = useMemo<number[]>(() => {
    if (isGlobalAdminView) return companies.map((c) => Number(c.id));
    if (!currentCompanyId) return [];
    const rootId = Number(currentCompanyId);
    return isHead ? getSubtreeCompanyIds(companies, rootId) : [rootId];
  }, [isGlobalAdminView, currentCompanyId, isHead, companies]);

  const assignableCompanies = useMemo(() => {
    if (isAdmin) return companies;
    return companies.filter(
      (c) => scopeCompanyIds.includes(Number(c.id)) && c.status === "active"
    );
  }, [isAdmin, companies, scopeCompanyIds]);

  const allowedFinanceCompanyIds = useMemo<number[]>(() => {
    if (isAdmin) return companies.map((c) => Number(c.id));
    if (!isHead) return [];
    return scopeCompanyIds.filter((cid) => {
      const comp = companies.find((c) => Number(c.id) === cid);
      return comp && comp.allow_head_finance !== false;
    });
  }, [isAdmin, isHead, companies, scopeCompanyIds]);

  const hasAnyFinanceAccess = isAdmin || allowedFinanceCompanyIds.length > 0;

  const [formData, setFormData] = useState<{
    name: string;
    email: string;
    phone: string;
    password: string;
    is_active: boolean;
    company_roles: RoleDraft[];
  }>({
    name: "",
    email: "",
    phone: "",
    password: "",
    is_active: true,
    company_roles: [
      {
        company_id: currentCompanyId?.toString() || "",
        role: "",
        access_level: "user",
      },
    ],
  });

  const [initialFormData, setInitialFormData] = useState<any>(null);

  useEffect(() => {
    setLinkRoleData((prev) => ({
      ...prev,
      company_id: currentCompanyId?.toString() || "",
    }));
  }, [currentCompanyId]);

  const getAssignments = (emp: any): any[] => {
    if (Array.isArray(emp.company_roles) && emp.company_roles.length > 0) {
      return emp.company_roles;
    }
    return [
      {
        company_id: emp.company_id,
        role: emp.role,
        access_level: emp.access_level || "user",
      },
    ];
  };

  const empBelongsToCompanyIds = (emp: any, targetIds: number[]): boolean => {
    const assignments = getAssignments(emp);
    return assignments.some(
      (cr: any) =>
        cr.company_id != null && targetIds.includes(Number(cr.company_id))
    );
  };

  const canManageEmployeeFinance = (emp: any): boolean => {
    if (isAdmin) return true;
    if (!isHead || allowedFinanceCompanyIds.length === 0) return false;
    return empBelongsToCompanyIds(emp, allowedFinanceCompanyIds);
  };

  const canHeadEditEmployee = (emp: any): boolean => {
    if (isAdmin) return true;
    if (!isHead) return false;
    const assignments = getAssignments(emp);
    return assignments.some(
      (cr: any) =>
        cr.company_id != null &&
        scopeCompanyIds.includes(Number(cr.company_id)) &&
        (cr.access_level || "user") === "user"
    );
  };

  const getPrimaryRoleAssignment = (emp: any) => {
    const assignments = getAssignments(emp);
    if (currentCompanyId) {
      const exact = assignments.find(
        (cr: any) =>
          cr.company_id != null &&
          Number(cr.company_id) === Number(currentCompanyId)
      );
      if (exact) return exact;
    }
    if (scopeCompanyIds.length > 0 && !isGlobalAdminView) {
      const inSubtree = assignments.find(
        (cr: any) =>
          cr.company_id != null && scopeCompanyIds.includes(Number(cr.company_id))
      );
      if (inSubtree) return inSubtree;
    }
    for (const candidate of ROLE_PRIORITY) {
      const found = assignments.find(
        (cr: any) => (cr.access_level || "user") === candidate
      );
      if (found) return found;
    }
    return assignments[0];
  };

  const visibleEmployees = employees
    .filter((emp) => {
      const activeFlag = emp.is_active !== false;
      if (statusFilter === "active" && !activeFlag) return false;
      if (statusFilter === "inactive" && activeFlag) return false;

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        emp.name?.toLowerCase().includes(q) ||
        (emp.email && emp.email.toLowerCase().includes(q));

      const assignments = getAssignments(emp);
      const hasGlobalAdmin = assignments.some(
        (cr: any) => cr.access_level === "admin"
      );

      if (isGlobalAdminView) {
        const matchesCompany =
          filterCompanyId === "all" ||
          assignments.some(
            (cr: any) =>
              cr.company_id != null &&
              cr.company_id.toString() === filterCompanyId
          );
        return matchesSearch && matchesCompany;
      }

      const matchesScope = empBelongsToCompanyIds(emp, scopeCompanyIds);
      return matchesSearch && (matchesScope || hasGlobalAdmin);
    })
    .sort((a, b) => {
      const aActive = a.is_active !== false ? 0 : 1;
      const bActive = b.is_active !== false ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return (
        (a.created_at ? new Date(a.created_at).getTime() : a.id) -
        (b.created_at ? new Date(b.created_at).getTime() : b.id)
      );
    });

  const existingIdsInCompany = visibleEmployees.map((e) => e.id);

  const getProjectDue = (empId: number, projectIdStr: string) => {
    if (!projectIdStr) return 0;
    const pid = parseInt(projectIdStr, 10);
    const pAlloc = projectAllocations.filter(
      (a) => a.employee_id === empId && a.project_id === pid
    );
    const pPay = salaryPayments.filter(
      (p) => p.employee_id === empId && p.project_id === pid
    );
    return Math.max(
      0,
      pAlloc.reduce(
        (sum, a) =>
          sum +
          (parseFloat(a.allocated_amount || 0) +
            parseFloat(a.incentive_amount || 0)),
        0
      ) - pPay.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0)
    );
  };

  const getFinancials = (empId: number) => {
    const allocs = projectAllocations.filter((a) => a.employee_id === empId);
    const payments = salaryPayments.filter((p) => p.employee_id === empId);
    const totalAllocated = allocs.reduce(
      (sum, a) =>
        sum +
        (parseFloat(a.allocated_amount || 0) +
          parseFloat(a.incentive_amount || 0)),
      0
    );
    const totalPaid = payments.reduce(
      (sum, p) => sum + parseFloat(p.amount || 0),
      0
    );
    return {
      totalAllocated,
      totalPaid,
      balanceDue: Math.max(0, totalAllocated - totalPaid),
      allocs,
      payments,
    };
  };

  const handleSearchNetwork = async (query: string) => {
    setNetworkQuery(query);
    const cleaned = query.trim().replace(/[,()]/g, "");
    if (cleaned.length < 2) {
      setNetworkResults([]);
      return;
    }
    setIsSearchingNetwork(true);
    try {
      const table = isAdmin ? "employees" : "employees_public";
      const { data, error } = await supabase
        .from(table)
        .select("id, name, email, profile_image_url, is_active")
        .eq("is_active", true)
        .or(`name.ilike.%${cleaned}%,email.ilike.%${cleaned}%`)
        .limit(8);
      if (error) throw error;
      setNetworkResults(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearchingNetwork(false);
    }
  };

  const initiateInvite = (emp: any) => {
    setExistingNetworkEmployee(emp);
    setIsNetworkSearchOpen(false);
    setLinkRoleData({
      company_id:
        currentCompanyId?.toString() ||
        assignableCompanies[0]?.id?.toString() ||
        "",
      role: "",
      access_level: "user",
    });
    setIsConfirmingExisting(true);
  };

  const openNewEmployee = () => {
    setIsNetworkSearchOpen(false);
    setSelectedEmployee(null);
    const defaultCompId =
      currentCompanyId?.toString() ||
      (isHead && assignableCompanies[0]?.id
        ? assignableCompanies[0].id.toString()
        : "");
    const initial = {
      name: "",
      email: "",
      phone: "",
      password: "",
      is_active: true,
      company_roles: [
        {
          company_id: defaultCompId,
          role: "",
          access_level: "user" as AccessLevel,
        },
      ],
    };
    setFormData(initial);
    setInitialFormData(initial);
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(false);
    setIsModalOpen(true);
  };

  const openEditEmployee = (emp: any) => {
    setSelectedEmployee(emp);
    const initialRoles: RoleDraft[] =
      Array.isArray(emp.company_roles) && emp.company_roles.length > 0
        ? emp.company_roles.map((cr: any) => ({
            id: cr.id,
            company_id: cr.company_id?.toString() || "",
            role: cr.role || "",
            access_level: (cr.access_level || "user") as AccessLevel,
          }))
        : [
            {
              company_id: emp.company_id?.toString() || "",
              role: emp.role || "",
              access_level: (emp.access_level || "user") as AccessLevel,
            },
          ];

    const initial = {
      name: emp.name || "",
      email: emp.email || "",
      phone: emp.phone || "",
      password: "",
      is_active: emp.is_active !== false,
      company_roles: initialRoles,
    };
    setFormData(initial);
    setInitialFormData(initial);
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(false);
    setIsModalOpen(true);
  };

  const openLedger = (emp: any) => {
    if (!canManageEmployeeFinance(emp)) return;
    setLedgerEmployee(emp);
    setShowEmpPaymentForm(false);
    setEmpPaymentForm({
      amount: "",
      payment_type: "Advance",
      payment_date: today,
      notes: "",
      project_id: "",
    });
    setIsLedgerOpen(true);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setRemoveImage(false);
    }
  };

  const deleteOldAvatar = async (url: string | null) => {
    if (!url) return;
    try {
      const parts = url.split("/");
      const name = parts[parts.length - 1];
      if (name) await supabase.storage.from("avatars").remove([name]);
    } catch {
      // ignore storage cleanup failure
    }
  };

  const addCompanyRoleForm = () => {
    const defaultComp =
      !isGlobalAdminView && assignableCompanies[0]
        ? assignableCompanies[0].id.toString()
        : "";
    setFormData({
      ...formData,
      company_roles: [
        ...formData.company_roles,
        { company_id: defaultComp, role: "", access_level: "user" },
      ],
    });
  };

  const removeCompanyRoleForm = (index: number) => {
    const r = [...formData.company_roles];
    r.splice(index, 1);
    setFormData({ ...formData, company_roles: r });
  };

  const handleRoleChange = (
    index: number,
    field: keyof RoleDraft,
    value: string
  ) => {
    const r = [...formData.company_roles];
    r[index] = {
      ...r[index],
      [field]: field === "access_level" ? (value as AccessLevel) : value,
    };
    setFormData({ ...formData, company_roles: r });
  };

  const handleSaveEmployee = async () => {
    const isEditingSelf =
      selectedEmployee && Number(selectedEmployee.id) === Number(employeeId);

    if (selectedEmployee && !isAdmin) {
      setSaveStatus("saving");
      try {
        for (const cr of formData.company_roles) {
          if (!cr.company_id) continue;
          const compNum = parseInt(cr.company_id, 10);
          if (!scopeCompanyIds.includes(compNum)) continue;
          if (cr.access_level !== "user") continue;

          if (cr.id) {
            const { error } = await supabase
              .from("employee_company_roles")
              .update({ role: cr.role.trim() })
              .eq("id", cr.id);
            if (error) throw error;
          } else {
            const { error } = await supabase
              .from("employee_company_roles")
              .insert({
                employee_id: selectedEmployee.id,
                company_id: compNum,
                role: cr.role.trim(),
                access_level: "user",
              });
            if (error) throw error;
          }
        }
        await fetchAllData();
        setIsModalOpen(false);
      } catch (error: any) {
        alert(error.message);
      } finally {
        setSaveStatus("idle");
      }
      return;
    }

    const normalizedEmail = formData.email.trim().toLowerCase();
    if (!formData.name.trim() || !normalizedEmail) {
      return alert("Name and Email are required.");
    }
    if (!selectedEmployee && !formData.password.trim()) {
      return alert("Initial password is required for new employees.");
    }
    if (isEditingSelf && !formData.is_active) {
      return alert("You cannot deactivate your own active account.");
    }

    for (const cr of formData.company_roles) {
      if (roleRequiresCompany(cr.access_level) && !cr.company_id) {
        return alert(
          `Please select a company for the ${getRoleLabel(cr.access_level)} role.`
        );
      }
    }

    setSaveStatus("saving");

    try {
      if (!selectedEmployee) {
        const lookupTable = isAdmin ? "employees" : "employees_public";
        const { data: existingUsers } = await supabase
          .from(lookupTable)
          .select("id, name, email, profile_image_url")
          .ilike("email", normalizedEmail);
        if (existingUsers && existingUsers.length > 0) {
          setExistingNetworkEmployee(existingUsers[0]);
          setIsConfirmingExisting(true);
          setSaveStatus("idle");
          setIsModalOpen(false);
          return;
        }
      }

      let finalImageUrl = selectedEmployee?.profile_image_url || null;
      if (removeImage || imageFile) {
        if (selectedEmployee?.profile_image_url) {
          await deleteOldAvatar(selectedEmployee.profile_image_url);
        }
        if (removeImage) finalImageUrl = null;
      }
      if (imageFile) {
        setSaveStatus("compressing");
        const compressedFile = await compressImage(imageFile, 300, 0.8);
        setSaveStatus("uploading");
        const fileName = `${Date.now()}_${Math.random()
          .toString(36)
          .substring(2)}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(fileName, compressedFile);
        if (uploadError) throw uploadError;
        finalImageUrl = supabase.storage
          .from("avatars")
          .getPublicUrl(fileName).data.publicUrl;
      }
      setSaveStatus("saving");

      const validRoleEntries = formData.company_roles
        .filter((cr) => cr.company_id || !roleRequiresCompany(cr.access_level))
        .map((cr) => ({
          company_id: cr.company_id ? parseInt(cr.company_id, 10) : null,
          role: cr.role.trim(),
          access_level: (isAdmin ? cr.access_level : "user") as AccessLevel,
        }));

      const highestRole = getHighestAccessLevel(
        validRoleEntries.map((r) => r.access_level)
      );
      const firstCompanyEntry = validRoleEntries.find(
        (r) => r.company_id != null
      );
      const primaryCompanyId =
        highestRole === "admin" ||
        (highestRole === "marketing_central" && !firstCompanyEntry)
          ? null
          : firstCompanyEntry?.company_id ??
            (currentCompanyId ? Number(currentCompanyId) : null);

      const corePayload: any = {
        name: formData.name.trim(),
        email: normalizedEmail,
        phone: formData.phone.trim() || null,
        profile_image_url: finalImageUrl,
        access_level: isAdmin ? highestRole : "user",
        company_id: primaryCompanyId,
        role: validRoleEntries[0]?.role || null,
        is_active: isAdmin ? formData.is_active : true,
      };

      let finalEmployeeId = selectedEmployee?.id;

      if (!selectedEmployee) {
        // Insert employees row first so a duplicate/existing Auth identity can link cleanly
        const { data: newEmp, error: empError } = await supabase
          .from("employees")
          .insert([corePayload])
          .select("id")
          .single();

        if (empError) {
          if (empError.code === "23505") {
            const { data: existingRow } = await supabase
              .from("employees")
              .select("id, name, email, profile_image_url")
              .ilike("email", normalizedEmail)
              .maybeSingle();
            if (existingRow) {
              setExistingNetworkEmployee(existingRow);
              setIsConfirmingExisting(true);
              setSaveStatus("idle");
              setIsModalOpen(false);
              return;
            }
          }
          throw empError;
        }
        finalEmployeeId = newEmp.id;

        const { error: authError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: formData.password,
        });
        if (authError) {
          const msg = (authError.message || "").toLowerCase();
          if (msg.includes("already") || msg.includes("registered")) {
            alert(
              `Profile saved, but ${normalizedEmail} already has a Supabase Auth account. No duplicate was created.`
            );
          } else {
            throw authError;
          }
        }
      } else {
        const emailChanged =
          normalizedEmail !==
          (selectedEmployee.email || "").trim().toLowerCase();
        const passwordChanged = formData.password.trim().length > 0;
        if (emailChanged || passwordChanged) {
          const { data: rpcResult, error: rpcError } = await supabase.rpc(
            "admin_update_user_credentials",
            {
              old_email: selectedEmployee.email,
              new_email: normalizedEmail,
              new_password: formData.password.trim() || null,
            }
          );
          if (rpcError) throw rpcError;
          if (rpcResult !== "SUCCESS")
            throw new Error(`Auth Error: ${rpcResult}`);
        }
        const { error } = await supabase
          .from("employees")
          .update(corePayload)
          .eq("id", finalEmployeeId);
        if (error) throw error;

        const { error: deleteError } = await supabase
          .from("employee_company_roles")
          .delete()
          .eq("employee_id", finalEmployeeId);
        if (deleteError) throw deleteError;
      }

      if (validRoleEntries.length > 0) {
        const rowsToInsert = validRoleEntries.map((cr) => ({
          employee_id: finalEmployeeId,
          company_id: cr.company_id,
          role: cr.role,
          access_level: cr.access_level,
        }));
        const { error: rolesError } = await supabase
          .from("employee_company_roles")
          .insert(rowsToInsert);
        if (rolesError) throw rolesError;
      }

      await fetchAllData();
      setIsModalOpen(false);
    } catch (error: any) {
      alert(error.message || "Could not save employee.");
    } finally {
      setSaveStatus("idle");
    }
  };

  const handleConfirmExistingEmployee = async () => {
    if (
      roleRequiresCompany(linkRoleData.access_level) &&
      !linkRoleData.company_id
    ) {
      return alert(
        `Please select a company for the ${getRoleLabel(linkRoleData.access_level)} role.`
      );
    }

    setSaveStatus("saving");
    try {
      const assignedLevel: AccessLevel = isAdmin
        ? linkRoleData.access_level
        : "user";
      const payload = {
        employee_id: existingNetworkEmployee.id,
        company_id: linkRoleData.company_id
          ? parseInt(linkRoleData.company_id, 10)
          : null,
        role: linkRoleData.role.trim(),
        access_level: assignedLevel,
      };
      const { error } = await supabase
        .from("employee_company_roles")
        .insert([payload]);
      if (error) throw error;

      if (isAdmin && assignedLevel === "admin") {
        const { error: promoteErr } = await supabase
          .from("employees")
          .update({ access_level: "admin" })
          .eq("id", existingNetworkEmployee.id);
        if (promoteErr) throw promoteErr;
      }

      await fetchAllData();
      setIsConfirmingExisting(false);
      setExistingNetworkEmployee(null);
      setLinkRoleData({ company_id: "", role: "", access_level: "user" });
    } catch (error: any) {
      alert(error.message);
    } finally {
      setSaveStatus("idle");
    }
  };

  const handleDeleteEmployee = async () => {
    if (!selectedEmployee || !isAdmin) return;
    if (Number(selectedEmployee.id) === Number(employeeId)) {
      return alert("You cannot delete your own active account.");
    }
    if (
      !window.confirm(
        `Permanently remove ${selectedEmployee.name}? To preserve historical tasks, leads, and finance logs, consider toggling Active Account OFF instead.`
      )
    ) {
      return;
    }
    setSaveStatus("saving");
    try {
      if (selectedEmployee.profile_image_url) {
        await deleteOldAvatar(selectedEmployee.profile_image_url);
      }
      const { error } = await supabase
        .from("employees")
        .delete()
        .eq("id", selectedEmployee.id);
      if (error) throw error;
      await fetchAllData();
      setIsModalOpen(false);
    } catch (error: any) {
      alert(error.message);
    } finally {
      setSaveStatus("idle");
    }
  };

  const handleRecordEmployeePayment = async () => {
    const amountVal = parseFloat(empPaymentForm.amount.toString()) || 0;
    if (amountVal <= 0) return alert("Enter a valid amount.");

    const selectedProj = empPaymentForm.project_id
      ? projects.find((p) => p.id === parseInt(empPaymentForm.project_id, 10))
      : null;

    const targetCompanyId =
      selectedProj?.company_id ||
      (isAdmin
        ? ledgerEmployee.company_id || currentCompanyId
        : allowedFinanceCompanyIds.find((cid) =>
            empBelongsToCompanyIds(ledgerEmployee, [cid])
          ) || allowedFinanceCompanyIds[0]);

    if (!targetCompanyId) {
      return alert("No finance-enabled company found for this payout.");
    }

    setIsSavingLedger(true);
    try {
      let finalType = empPaymentForm.payment_type;
      let finalNotes = empPaymentForm.notes;
      if (empPaymentForm.project_id) {
        const projectDue = getProjectDue(
          ledgerEmployee.id,
          empPaymentForm.project_id
        );
        if (amountVal > projectDue && projectDue > 0) {
          finalType = `Bonus + ${empPaymentForm.payment_type}`;
          const bonusAmt = amountVal - projectDue;
          finalNotes = finalNotes
            ? `${finalNotes} (Includes ${money(bonusAmt)} Bonus)`
            : `Includes ${money(bonusAmt)} Extra/Bonus Payout`;
        }
      }
      const { error } = await supabase.from("salary_payments").insert([
        {
          employee_id: ledgerEmployee.id,
          company_id: targetCompanyId,
          project_id: empPaymentForm.project_id
            ? parseInt(empPaymentForm.project_id, 10)
            : null,
          amount: amountVal,
          payment_type: finalType,
          payment_date: empPaymentForm.payment_date,
          payment_month: empPaymentForm.payment_date.substring(0, 7),
          notes: finalNotes,
        },
      ]);
      if (error) throw error;

      setEmpPaymentForm({
        amount: "",
        payment_type: "Advance",
        payment_date: today,
        notes: "",
        project_id: "",
      });
      setShowEmpPaymentForm(false);
      await fetchAllData();
    } catch (error: any) {
      alert(error.message);
    } finally {
      setIsSavingLedger(false);
    }
  };

  const handleDeletePaymentRecord = async (paymentId: number) => {
    if (!isAdmin) return;
    if (!window.confirm("Remove this payment record permanently?")) return;
    try {
      const { error } = await supabase
        .from("salary_payments")
        .delete()
        .eq("id", paymentId);
      if (error) throw error;
      await fetchAllData();
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    }
  };

  const displayImage =
    imagePreview ||
    (!removeImage &&
    selectedEmployee?.profile_image_url &&
    selectedEmployee.profile_image_url.trim() !== ""
      ? selectedEmployee.profile_image_url
      : null);

  const hasChanges =
    !selectedEmployee ||
    JSON.stringify(formData) !== JSON.stringify(initialFormData) ||
    imageFile !== null ||
    removeImage;

  const isEditingSelf = Boolean(
    selectedEmployee && Number(selectedEmployee.id) === Number(employeeId)
  );
  const isHeadEditMode = Boolean(selectedEmployee && !isAdmin);

  const activeScopeCompany =
    filterCompanyId !== "all"
      ? companies.find((c) => c.id?.toString() === filterCompanyId)
      : activeWorkspace
      ? companies.find((c) => c.id?.toString() === String(activeWorkspace))
      : null;

  const scopeEyebrow = activeScopeCompany?.name
    ? activeScopeCompany.name.toUpperCase()
    : isAdmin
    ? "ZAC HOLDINGS · TEAM"
    : "TEAM DIRECTORY";

  return (
    <>
      <div className="relative z-0 mx-auto max-w-[1400px] space-y-5 pb-20 text-[#0f172a] animate-in fade-in duration-500 sm:space-y-6 sm:pb-10">
        {/* Header */}
        <header className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb] sm:text-[11px]">
              {scopeEyebrow}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0f172a] sm:mt-2.5 sm:text-[38px] sm:leading-none">
              Personnel.
            </h1>
          </div>

          {(isAdmin || isHead) && (
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="flex shrink-0 items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                <button
                  type="button"
                  aria-label="Grid view"
                  onClick={() => setViewMode("grid")}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    viewMode === "grid"
                      ? "bg-[#142352] text-white shadow-xs"
                      : "text-slate-500 hover:text-[#0f172a]"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  onClick={() => setViewMode("list")}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    viewMode === "list"
                      ? "bg-[#142352] text-white shadow-xs"
                      : "text-slate-500 hover:text-[#0f172a]"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (isGlobalAdminView) {
                    openNewEmployee();
                  } else {
                    setIsNetworkSearchOpen(true);
                    setNetworkQuery("");
                    setNetworkResults([]);
                  }
                }}
                className={`${btnPrimary} flex-1 sm:flex-none`}
              >
                <Plus className="h-4 w-4" /> Add{" "}
                <span className="hidden sm:inline">Employee</span>
              </button>
            </div>
          )}
        </header>

        {/* Search & Filters */}
        <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search personnel by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[42px] w-full rounded-xl bg-transparent pl-10 pr-4 text-base font-medium text-[#0f172a] placeholder:text-slate-400 outline-none sm:text-sm"
            />
          </div>

          <div className="sm:w-44 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 pt-2 sm:pt-0 sm:pl-2">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "active" | "inactive" | "all"
                )
              }
              className="min-h-[42px] sm:min-h-[40px] w-full cursor-pointer rounded-xl bg-[#f8fafc] px-3 text-sm font-semibold text-slate-700 outline-none transition hover:bg-slate-100"
            >
              <option value="active">Active Only</option>
              <option value="inactive">Deactivated</option>
              <option value="all">All Statuses</option>
            </select>
          </div>

          {isGlobalAdminView && (
            <div className="sm:w-60 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 pt-2 sm:pt-0 sm:pl-2">
              <select
                value={filterCompanyId}
                onChange={(e) => setFilterCompanyId(e.target.value)}
                className="min-h-[42px] sm:min-h-[40px] w-full cursor-pointer rounded-xl bg-[#f8fafc] px-3 text-sm font-semibold text-slate-700 outline-none transition hover:bg-slate-100"
              >
                <option value="all">All Companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id.toString()}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Grid View */}
        {viewMode === "grid" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleEmployees.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No personnel match the selected filters.
              </div>
            ) : (
              visibleEmployees.map((emp) => {
                const empFinanceVisible = canManageEmployeeFinance(emp);
                const { balanceDue } = empFinanceVisible
                  ? getFinancials(emp.id)
                  : { balanceDue: 0 };
                const isOwed = empFinanceVisible && balanceDue > 0;
                const primaryAssignment = getPrimaryRoleAssignment(emp);
                const level = primaryAssignment?.access_level || "user";
                const isInactive = emp.is_active === false;
                const allowEdit = canHeadEditEmployee(emp);

                return (
                  <motion.div
                    key={emp.id}
                    layout
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:shadow-md ${
                      isInactive
                        ? "border-slate-200 opacity-65"
                        : isOwed
                        ? "border-amber-300"
                        : "border-slate-200/90 hover:border-slate-300"
                    }`}
                  >
                    <div className="absolute right-3.5 top-3.5 z-10 flex flex-col items-end gap-1">
                      <span
                        className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${getRoleBadgeClass(
                          level
                        )}`}
                      >
                        {level === "admin" && (
                          <ShieldAlert className="h-2.5 w-2.5" />
                        )}
                        {getRoleLabel(level)}
                      </span>
                      {isInactive && (
                        <span className="flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-700">
                          <UserX className="h-2.5 w-2.5" /> Inactive
                        </span>
                      )}
                      {isGlobalAdminView &&
                        emp.company_roles &&
                        emp.company_roles.length > 1 && (
                          <span className="flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-700">
                            <Briefcase className="h-2.5 w-2.5" /> +
                            {emp.company_roles.length - 1}
                          </span>
                        )}
                    </div>

                    <div className="flex flex-row items-center gap-3.5 border-b border-slate-100 p-5 pt-10 sm:flex-col sm:pt-11 sm:text-center">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#eff5ff] text-lg font-bold text-[#142352] sm:h-20 sm:w-20 sm:text-2xl">
                        {emp.profile_image_url &&
                        emp.profile_image_url.trim() !== "" ? (
                          <img
                            src={emp.profile_image_url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : emp.name ? (
                          emp.name.charAt(0).toUpperCase()
                        ) : (
                          "U"
                        )}
                      </div>
                      <div className="min-w-0 flex-1 sm:w-full">
                        <h3 className="truncate text-sm font-bold text-[#0f172a] sm:text-base">
                          {emp.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                          {primaryAssignment?.role || "Unassigned Role"}
                        </p>
                        {(isGlobalAdminView || scopeCompanyIds.length > 1) && (
                          <p className="mt-2 flex items-center justify-start gap-1 truncate text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:justify-center">
                            <Building2 className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {companies.find(
                                (c) =>
                                  c.id.toString() ===
                                  primaryAssignment?.company_id?.toString()
                              )?.name || "Global"}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-auto flex items-center justify-between bg-[#f8fafc] px-4 py-3.5 sm:px-5">
                      {empFinanceVisible ? (
                        <div className="min-w-0 pr-2">
                          <p
                            className={`flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider ${
                              isOwed ? "text-amber-700" : "text-slate-400"
                            }`}
                          >
                            {isOwed && (
                              <AlertCircle className="h-3 w-3 shrink-0" />
                            )}
                            <span className="truncate">Pending Payouts</span>
                          </p>
                          <p
                            className={`mt-0.5 truncate text-sm font-black tabular-nums ${
                              isOwed ? "text-amber-700" : "text-[#0f172a]"
                            }`}
                          >
                            {money(balanceDue)}
                          </p>
                        </div>
                      ) : (
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {isInactive ? "Access Revoked" : "Active Member"}
                        </p>
                      )}

                      <div className="flex shrink-0 gap-1.5">
                        {empFinanceVisible && (
                          <button
                            type="button"
                            onClick={() => openLedger(emp)}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100"
                            title="Payment Ledger"
                          >
                            <Wallet className="h-4 w-4" />
                          </button>
                        )}
                        {allowEdit && (
                          <button
                            type="button"
                            onClick={() => openEditEmployee(emp)}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#1f2f7a]"
                            title={isAdmin ? "Edit Data" : "Edit Staff Title"}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        )}

        {/* List View */}
        {viewMode === "list" && (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-[#f8fafc]">
                  <tr>
                    <th className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Personnel
                    </th>
                    <th className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Contact
                    </th>
                    <th className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Access Level
                    </th>
                    {hasAnyFinanceAccess && (
                      <th className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Balance Due
                      </th>
                    )}
                    <th className="px-5 py-3.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleEmployees.length === 0 ? (
                    <tr>
                      <td
                        colSpan={hasAnyFinanceAccess ? 5 : 4}
                        className="px-6 py-10 text-center italic text-slate-400"
                      >
                        No personnel found.
                      </td>
                    </tr>
                  ) : (
                    visibleEmployees.map((emp) => {
                      const empFinanceVisible = canManageEmployeeFinance(emp);
                      const { balanceDue } = empFinanceVisible
                        ? getFinancials(emp.id)
                        : { balanceDue: 0 };
                      const isOwed = empFinanceVisible && balanceDue > 0;
                      const primaryAssignment = getPrimaryRoleAssignment(emp);
                      const level = primaryAssignment?.access_level || "user";
                      const isInactive = emp.is_active === false;
                      const allowEdit = canHeadEditEmployee(emp);

                      return (
                        <tr
                          key={emp.id}
                          className={`group transition hover:bg-[#f8fafc] ${
                            isInactive ? "bg-slate-50/40 opacity-65" : ""
                          }`}
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#eff5ff] text-xs font-bold text-[#142352]">
                                {emp.profile_image_url &&
                                emp.profile_image_url.trim() !== "" ? (
                                  <img
                                    src={emp.profile_image_url}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : emp.name ? (
                                  emp.name.charAt(0).toUpperCase()
                                ) : (
                                  "U"
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="truncate font-bold text-[#0f172a]">
                                    {emp.name}
                                  </p>
                                  {isInactive && (
                                    <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-700">
                                      Inactive
                                    </span>
                                  )}
                                </div>
                                <p className="truncate text-xs text-slate-500">
                                  {primaryAssignment?.role || "Unassigned Role"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            {emp.email ? (
                              <p className="flex items-center gap-1.5 truncate text-xs text-slate-600">
                                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate">{emp.email}</span>
                              </p>
                            ) : (
                              <p className="text-xs italic text-slate-400">
                                Hidden
                              </p>
                            )}
                            {emp.phone && (
                              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-600">
                                <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate">{emp.phone}</span>
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${getRoleBadgeClass(
                                level
                              )}`}
                            >
                              {getRoleLabel(level)}
                            </span>
                          </td>
                          {hasAnyFinanceAccess && (
                            <td className="px-5 py-3.5 tabular-nums">
                              {empFinanceVisible ? (
                                <p
                                  className={`font-bold ${
                                    isOwed
                                      ? "text-amber-700"
                                      : "text-[#0f172a]"
                                  }`}
                                >
                                  {money(balanceDue)}
                                </p>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  —
                                </span>
                              )}
                            </td>
                          )}
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex justify-end gap-1.5">
                              {empFinanceVisible && (
                                <button
                                  type="button"
                                  onClick={() => openLedger(emp)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  title="Payment Ledger"
                                >
                                  <Wallet className="h-4 w-4" />
                                </button>
                              )}
                              {allowEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditEmployee(emp)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#1f2f7a]"
                                  title={
                                    isAdmin ? "Edit Data" : "Edit Staff Title"
                                  }
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Network Search Modal */}
        {createPortal(
          <AnimatePresence>
            {isNetworkSearchOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsNetworkSearchOpen(false)}
                className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ opacity: 0, y: 24, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 24, scale: 0.98 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
                >
                  <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                  <div className="flex items-center gap-3.5 border-b border-slate-100 bg-[#f8fafc] p-5 sm:p-6">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a]">
                      <Search className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-[#0f172a] sm:text-lg">
                        Network Directory Search
                      </h3>
                      <p className="text-xs text-slate-500">
                        Find existing active personnel in Zac Holdings to assign.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsNetworkSearchOpen(false)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#0f172a]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 sm:p-6">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        autoFocus
                        placeholder="Search by name or email address..."
                        value={networkQuery}
                        onChange={(e) => void handleSearchNetwork(e.target.value)}
                        className={`${inputCls} !pl-11`}
                      />
                    </div>

                    <div className="flex min-h-[220px] flex-1 flex-col">
                      {isSearchingNetwork ? (
                        <div className="flex flex-1 flex-col items-center justify-center text-slate-400">
                          <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#1f2f7a]" />
                          <p className="text-sm font-medium">
                            Searching directory...
                          </p>
                        </div>
                      ) : networkResults.length > 0 ? (
                        <div className="space-y-2.5">
                          <p className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            Matching Profiles ({networkResults.length})
                          </p>
                          {networkResults.map((u) => {
                            const isAlreadyInCompany =
                              existingIdsInCompany.includes(u.id);
                            return (
                              <div
                                key={u.id}
                                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-slate-300"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#eff5ff] text-sm font-bold text-[#142352]">
                                    {u.profile_image_url ? (
                                      <img
                                        src={u.profile_image_url}
                                        alt=""
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      u.name?.charAt(0).toUpperCase()
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-[#0f172a]">
                                      {u.name}
                                    </p>
                                    {u.email && (
                                      <p className="truncate text-xs text-slate-500">
                                        {u.email}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {isAlreadyInCompany ? (
                                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                    In Team
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => initiateInvite(u)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#dbeafe] bg-[#eff5ff] px-3.5 text-xs font-bold text-[#1f2f7a] hover:bg-blue-100"
                                  >
                                    <UserPlus className="h-3.5 w-3.5" /> Invite
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                          <p className="text-sm font-medium text-slate-400">
                            {networkQuery.trim().length >= 2
                              ? "No matching personnel found. Create a new account below."
                              : "Type a name or email to search existing staff."}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-[#f8fafc] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:px-6">
                    <p className="text-xs font-medium text-slate-500">
                      Not in the directory yet?
                    </p>
                    <button
                      type="button"
                      onClick={openNewEmployee}
                      className={`${btnPrimary} w-full sm:w-auto`}
                    >
                      <Plus className="h-4 w-4" /> Create New Employee
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

        {/* HR Form Modal */}
        {createPortal(
          <AnimatePresence>
            {isModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => saveStatus === "idle" && setIsModalOpen(false)}
                className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ opacity: 0, y: 24, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 24, scale: 0.98 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-3xl"
                >
                  <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                  <div className="shrink-0 border-b border-slate-200 bg-[#f8fafc] px-5 pb-4 pt-3 sm:px-8 sm:pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="inline-block rounded-full bg-[#eff5ff] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
                          HR Record
                        </span>
                        <h3 className="mt-1.5 text-lg font-bold tracking-tight text-[#0f172a] sm:text-xl">
                          {selectedEmployee
                            ? isHeadEditMode
                              ? "Update Staff Role"
                              : "Edit Data"
                            : "Create New Profile"}
                        </h3>
                      </div>
                      <button
                        type="button"
                        aria-label="Close modal"
                        onClick={() => setIsModalOpen(false)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#0f172a]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div
                    className={`flex flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-5 sm:p-8 lg:flex-row lg:gap-10 ${hideScrollbar}`}
                  >
                    <div className="flex shrink-0 flex-row items-center gap-4 border-b border-slate-100 pb-5 lg:w-60 lg:flex-col lg:items-center lg:border-b-0 lg:pb-0">
                      <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handleImageSelect}
                        className="hidden"
                      />
                      <div className="group relative shrink-0">
                        <div
                          onClick={() =>
                            !isHeadEditMode && fileInputRef.current?.click()
                          }
                          className={`relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-slate-200 bg-[#f8fafc] text-slate-400 lg:h-36 lg:w-36 ${
                            isHeadEditMode
                              ? "cursor-default"
                              : "cursor-pointer hover:border-[#1f2f7a] hover:bg-[#eff5ff]"
                          }`}
                        >
                          {displayImage ? (
                            <img
                              src={displayImage}
                              alt="Profile"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center">
                              <Camera className="h-5 w-5 opacity-60 lg:h-6 lg:w-6" />
                              <span className="mt-1 hidden text-[10px] font-bold uppercase tracking-wider lg:block">
                                Photo
                              </span>
                            </div>
                          )}
                        </div>
                        {displayImage && !isHeadEditMode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setImageFile(null);
                              setImagePreview(null);
                              setRemoveImage(true);
                            }}
                            className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 shadow-sm hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 lg:text-center">
                        Upload a clear profile photo for the directory.
                      </p>
                    </div>

                    <div className="flex-1 space-y-5">
                      {isHeadEditMode && (
                        <div className="rounded-xl border border-[#dbeafe] bg-[#eff5ff] px-4 py-3 text-xs font-medium text-[#142352]">
                          Only a Global Admin can modify login credentials,
                          account status, or delete accounts.
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            disabled={isHeadEditMode}
                            value={formData.name}
                            onChange={(e) =>
                              setFormData({ ...formData, name: e.target.value })
                            }
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                            Email Address *
                          </label>
                          <input
                            type="email"
                            disabled={isHeadEditMode}
                            value={formData.email}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                email: e.target.value,
                              })
                            }
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                            Contact Number
                          </label>
                          <input
                            type="tel"
                            disabled={isHeadEditMode}
                            value={formData.phone}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                phone: e.target.value,
                              })
                            }
                            className={inputCls}
                          />
                        </div>
                        {!isHeadEditMode && (
                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                              Password {selectedEmployee ? "(Optional)" : "*"}
                            </label>
                            <input
                              type="password"
                              placeholder={
                                selectedEmployee
                                  ? "Leave blank to keep..."
                                  : "Set initial password"
                              }
                              value={formData.password}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  password: e.target.value,
                                })
                              }
                              className={inputCls}
                            />
                          </div>
                        )}
                      </div>

                      {isAdmin && selectedEmployee && (
                        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#f8fafc] p-4">
                          <div className="flex items-start gap-3">
                            {formData.is_active ? (
                              <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                            ) : (
                              <UserX className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                            )}
                            <div>
                              <p className="text-sm font-bold text-[#0f172a]">
                                {formData.is_active
                                  ? "Account Active"
                                  : "Account Deactivated"}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {isEditingSelf
                                  ? "You cannot deactivate your own account."
                                  : "Deactivating blocks login while preserving history."}
                              </p>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            disabled={isEditingSelf}
                            checked={formData.is_active}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                is_active: e.target.checked,
                              })
                            }
                            className="h-5 w-5 rounded border-slate-300 text-[#1f2f7a]"
                          />
                        </label>
                      )}

                      <div className="border-t border-slate-100 pt-5">
                        <div className="mb-3.5 flex items-center justify-between">
                          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0f172a]">
                            <Briefcase className="h-4 w-4 text-[#1f2f7a]" />{" "}
                            Company Assignments
                          </h4>
                          <button
                            type="button"
                            onClick={addCompanyRoleForm}
                            className="inline-flex items-center gap-1 rounded-full bg-[#eff5ff] px-3 py-1.5 text-xs font-bold text-[#1f2f7a] hover:bg-blue-100"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Role
                          </button>
                        </div>

                        <div className="space-y-3">
                          {formData.company_roles.map((cr, idx) => {
                            const rowCompanyNum = cr.company_id
                              ? parseInt(cr.company_id, 10)
                              : null;
                            const isOutOfHeadScope =
                              isHeadEditMode &&
                              (rowCompanyNum == null ||
                                !scopeCompanyIds.includes(rowCompanyNum) ||
                                cr.access_level !== "user");

                            return (
                              <div
                                key={cr.id || idx}
                                className="relative rounded-2xl border border-slate-200 bg-[#f8fafc] p-4"
                              >
                                {formData.company_roles.length > 1 &&
                                  !isHeadEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => removeCompanyRoleForm(idx)}
                                      className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 shadow-xs hover:bg-rose-50"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                  {(isGlobalAdminView ||
                                    assignableCompanies.length > 1) && (
                                    <div className="sm:col-span-2">
                                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        Company / Subsidiary
                                      </label>
                                      <select
                                        disabled={
                                          Boolean(isHeadEditMode && cr.id) ||
                                          isOutOfHeadScope
                                        }
                                        value={cr.company_id}
                                        onChange={(e) =>
                                          handleRoleChange(
                                            idx,
                                            "company_id",
                                            e.target.value
                                          )
                                        }
                                        className={inputCls}
                                      >
                                        {isAdmin && (
                                          <option value="">
                                            No specific company (Global)
                                          </option>
                                        )}
                                        {assignableCompanies.map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {c.name}
                                            {c.status === "on_hold"
                                              ? " (On Hold)"
                                              : ""}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}
                                  <div>
                                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                      Job Title
                                    </label>
                                    <input
                                      type="text"
                                      disabled={isOutOfHeadScope}
                                      placeholder="e.g., Junior Designer"
                                      value={cr.role}
                                      onChange={(e) =>
                                        handleRoleChange(
                                          idx,
                                          "role",
                                          e.target.value
                                        )
                                      }
                                      className={inputCls}
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                      Access Level
                                    </label>
                                    <select
                                      disabled={!isAdmin || isOutOfHeadScope}
                                      value={cr.access_level}
                                      onChange={(e) =>
                                        handleRoleChange(
                                          idx,
                                          "access_level",
                                          e.target.value
                                        )
                                      }
                                      className={inputCls}
                                    >
                                      <option value="user">
                                        {ROLE_LABELS.user}
                                      </option>
                                      {isAdmin && (
                                        <>
                                          <option value="ops_manager">
                                            {ROLE_LABELS.ops_manager}
                                          </option>
                                          <option value="marketing_central">
                                            {ROLE_LABELS.marketing_central}
                                          </option>
                                          <option value="head">
                                            {ROLE_LABELS.head}
                                          </option>
                                          <option value="admin">
                                            {ROLE_LABELS.admin}
                                          </option>
                                        </>
                                      )}
                                    </select>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 border-t border-slate-200 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
                    {selectedEmployee && isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteEmployee()}
                        disabled={saveStatus !== "idle" || isEditingSelf}
                        className="mr-auto flex h-11 w-11 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                        title="Delete employee"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className={`${btnSecondary} flex-1 sm:flex-none`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveEmployee()}
                      disabled={saveStatus !== "idle" || !hasChanges}
                      className={`${btnPrimary} flex-1 sm:flex-none`}
                    >
                      {saveStatus !== "idle" ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                        </>
                      ) : hasChanges ? (
                        "Save Record"
                      ) : (
                        "Saved"
                      )}
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

        {/* Link Existing Employee Modal */}
        {createPortal(
          <AnimatePresence>
            {isConfirmingExisting && existingNetworkEmployee && (
              <div className="fixed inset-0 z-[10010] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.98 }}
                  className="flex w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
                >
                  <div className="relative shrink-0 border-b border-slate-100 bg-[#f8fafc] p-6 text-center">
                    <button
                      type="button"
                      onClick={() => setIsConfirmingExisting(false)}
                      className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#0f172a]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#eff5ff] text-xl font-bold text-[#142352]">
                      {existingNetworkEmployee.profile_image_url ? (
                        <img
                          src={existingNetworkEmployee.profile_image_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        existingNetworkEmployee.name?.charAt(0).toUpperCase()
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-[#0f172a]">
                      {existingNetworkEmployee.name}
                    </h3>
                    {existingNetworkEmployee.email && (
                      <p className="mt-1 text-xs text-slate-500">
                        {existingNetworkEmployee.email}
                      </p>
                    )}
                  </div>

                  <div className="space-y-4 bg-white p-5 sm:p-6">
                    <div className="rounded-xl border border-[#dbeafe] bg-[#eff5ff] p-3.5 text-center text-xs font-medium text-[#142352]">
                      This person already exists in Zac Holdings. Assign a role
                      below to link them.
                    </div>

                    {(isGlobalAdminView || assignableCompanies.length > 1) && (
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Assign to Company
                        </label>
                        <select
                          value={linkRoleData.company_id}
                          onChange={(e) =>
                            setLinkRoleData({
                              ...linkRoleData,
                              company_id: e.target.value,
                            })
                          }
                          className={inputCls}
                        >
                          {isAdmin && (
                            <option value="">No specific company (Global)</option>
                          )}
                          {assignableCompanies.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                              {c.status === "on_hold" ? " (On Hold)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Job Title / Role
                      </label>
                      <input
                        type="text"
                        placeholder="e.g., Junior Designer"
                        value={linkRoleData.role}
                        onChange={(e) =>
                          setLinkRoleData({
                            ...linkRoleData,
                            role: e.target.value,
                          })
                        }
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Access Level
                      </label>
                      <select
                        disabled={!isAdmin}
                        value={linkRoleData.access_level}
                        onChange={(e) =>
                          setLinkRoleData({
                            ...linkRoleData,
                            access_level: e.target.value as AccessLevel,
                          })
                        }
                        className={inputCls}
                      >
                        <option value="user">{ROLE_LABELS.user}</option>
                        {isAdmin && (
                          <>
                            <option value="ops_manager">
                              {ROLE_LABELS.ops_manager}
                            </option>
                            <option value="marketing_central">
                              {ROLE_LABELS.marketing_central}
                            </option>
                            <option value="head">{ROLE_LABELS.head}</option>
                            <option value="admin">{ROLE_LABELS.admin}</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="flex shrink-0 gap-2.5 border-t border-slate-200 bg-[#f8fafc] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-6">
                    <button
                      type="button"
                      onClick={() => {
                        setIsConfirmingExisting(false);
                        setExistingNetworkEmployee(null);
                        setSaveStatus("idle");
                      }}
                      className={`${btnSecondary} flex-1 sm:flex-none`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmExistingEmployee()}
                      disabled={
                        saveStatus === "saving" || !linkRoleData.role.trim()
                      }
                      className={`${btnPrimary} flex-1 sm:flex-none`}
                    >
                      {saveStatus === "saving" ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />{" "}
                          Linking...
                        </>
                      ) : (
                        "Confirm & Link Role"
                      )}
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

        {/* Ledger Modal */}
        {createPortal(
          <AnimatePresence>
            {isLedgerOpen && ledgerEmployee && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsLedgerOpen(false)}
                className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ opacity: 0, y: 24, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 24, scale: 0.98 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[85svh] sm:rounded-3xl"
                >
                  <div className="relative shrink-0 border-b border-slate-100 bg-[#f8fafc] p-6 text-center">
                    <div className="absolute right-4 top-4 flex gap-2">
                      {canManageEmployeeFinance(ledgerEmployee) && (
                        <button
                          type="button"
                          onClick={() => setShowEmpPaymentForm(true)}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          title="Issue Payout"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsLedgerOpen(false)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#0f172a]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#eff5ff] text-xl font-bold text-[#142352]">
                      {ledgerEmployee.profile_image_url ? (
                        <img
                          src={ledgerEmployee.profile_image_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : ledgerEmployee.name ? (
                        ledgerEmployee.name.charAt(0)
                      ) : (
                        "U"
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-[#0f172a] sm:text-xl">
                      {ledgerEmployee.name}&apos;s Ledger
                    </h3>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Payment Ledger
                    </p>
                  </div>

                  <div
                    className={`flex-1 space-y-6 overflow-y-auto overscroll-contain bg-white p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8 ${hideScrollbar}`}
                  >
                    {(() => {
                      const { totalAllocated, totalPaid, balanceDue, payments } =
                        getFinancials(ledgerEmployee.id);
                      const assignedProjectIds = projectAllocations
                        .filter((a) => a.employee_id === ledgerEmployee.id)
                        .map((a) => a.project_id);
                      const assignedProjects = projects.filter(
                        (p) =>
                          assignedProjectIds.includes(p.id) &&
                          (isAdmin ||
                            allowedFinanceCompanyIds.includes(
                              Number(p.company_id)
                            ))
                      );

                      return (
                        <>
                          {showEmpPaymentForm && (
                            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5">
                              <h4 className="mb-3.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                                Record New Transaction
                              </h4>
                              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                <div>
                                  <label className="mb-1 block text-[10px] font-bold uppercase text-emerald-700">
                                    Amount (₹) *
                                  </label>
                                  <input
                                    type="number"
                                    value={empPaymentForm.amount}
                                    onChange={(e) =>
                                      setEmpPaymentForm({
                                        ...empPaymentForm,
                                        amount: e.target.value,
                                      })
                                    }
                                    className={`${inputCls} font-black tabular-nums text-emerald-700`}
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[10px] font-bold uppercase text-emerald-700">
                                    Date
                                  </label>
                                  <input
                                    type="date"
                                    value={empPaymentForm.payment_date}
                                    onChange={(e) =>
                                      setEmpPaymentForm({
                                        ...empPaymentForm,
                                        payment_date: e.target.value,
                                      })
                                    }
                                    className={inputCls}
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[10px] font-bold uppercase text-emerald-700">
                                    Type
                                  </label>
                                  <select
                                    value={empPaymentForm.payment_type}
                                    onChange={(e) =>
                                      setEmpPaymentForm({
                                        ...empPaymentForm,
                                        payment_type: e.target.value,
                                      })
                                    }
                                    className={inputCls}
                                  >
                                    <option>Advance</option>
                                    <option>Installment</option>
                                    <option>Final Payout</option>
                                    <option>Incentive / Bonus</option>
                                    <option>General Reimbursement</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="mb-1 block text-[10px] font-bold uppercase text-emerald-700">
                                    Link Project
                                  </label>
                                  <select
                                    value={empPaymentForm.project_id}
                                    onChange={(e) => {
                                      const pid = e.target.value;
                                      let newAmount = empPaymentForm.amount;
                                      if (pid) {
                                        const due = getProjectDue(
                                          ledgerEmployee.id,
                                          pid
                                        );
                                        if (due > 0) newAmount = due.toString();
                                      }
                                      setEmpPaymentForm({
                                        ...empPaymentForm,
                                        project_id: pid,
                                        amount: newAmount,
                                      });
                                    }}
                                    className={inputCls}
                                  >
                                    <option value="">-- General Payment --</option>
                                    {assignedProjects.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="mb-1 block text-[10px] font-bold uppercase text-emerald-700">
                                    Notes / Ref (Optional)
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Bank ref, details..."
                                    value={empPaymentForm.notes}
                                    onChange={(e) =>
                                      setEmpPaymentForm({
                                        ...empPaymentForm,
                                        notes: e.target.value,
                                      })
                                    }
                                    className={inputCls}
                                  />
                                </div>
                              </div>
                              <div className="mt-4 flex gap-2 sm:justify-end">
                                <button
                                  type="button"
                                  onClick={() => setShowEmpPaymentForm(false)}
                                  className={`${btnSecondary} flex-1 sm:flex-none`}
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRecordEmployeePayment()}
                                  disabled={isSavingLedger}
                                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full bg-emerald-600 px-6 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 sm:flex-none"
                                >
                                  {isSavingLedger ? (
                                    <>
                                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />{" "}
                                      Saving...
                                    </>
                                  ) : (
                                    "Record Payment"
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 tabular-nums">
                            <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-3 text-center sm:p-5">
                              <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                                Earned
                              </p>
                              <p className="text-sm font-black text-[#0f172a] sm:text-xl">
                                {money(totalAllocated)}
                              </p>
                            </div>
                            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center sm:p-5">
                              <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                                Paid
                              </p>
                              <p className="text-sm font-black text-emerald-800 sm:text-xl">
                                {money(totalPaid)}
                              </p>
                            </div>
                            <div
                              className={`rounded-2xl border p-3 text-center sm:p-5 ${
                                balanceDue > 0
                                  ? "border-amber-200 bg-amber-50"
                                  : "border-slate-200 bg-[#f8fafc]"
                              }`}
                            >
                              <p
                                className={`mb-1 text-[9px] font-bold uppercase tracking-wider ${
                                  balanceDue > 0
                                    ? "text-amber-700"
                                    : "text-slate-400"
                                }`}
                              >
                                Due
                              </p>
                              <p
                                className={`text-sm font-black sm:text-xl ${
                                  balanceDue > 0
                                    ? "text-amber-700"
                                    : "text-slate-400"
                                }`}
                              >
                                {money(balanceDue)}
                              </p>
                            </div>
                          </div>

                          <div>
                            <h4 className="mb-3 border-b border-slate-100 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Recent Transactions
                            </h4>
                            <div className="space-y-2.5">
                              {payments.length === 0 ? (
                                <p className="py-4 text-center text-sm italic text-slate-400">
                                  No payments recorded yet.
                                </p>
                              ) : (
                                payments
                                  .sort(
                                    (a, b) =>
                                      new Date(b.payment_date).getTime() -
                                      new Date(a.payment_date).getTime()
                                  )
                                  .map((p) => (
                                    <div
                                      key={p.id}
                                      className="group flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5"
                                    >
                                      <div className="flex min-w-0 items-center gap-3 pr-2">
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                                          <CheckCircle2 className="h-4 w-4" />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="truncate text-xs font-bold text-[#0f172a] sm:text-sm">
                                            {p.project_id
                                              ? projects.find(
                                                  (proj) =>
                                                    proj.id === p.project_id
                                                )?.name
                                              : "General / Misc Payment"}
                                          </p>
                                          <p className="truncate text-[10px] text-slate-500 tabular-nums">
                                            {p.payment_date
                                              ? new Date(
                                                  p.payment_date
                                                ).toLocaleDateString()
                                              : "N/A"}{" "}
                                            · {p.payment_type}
                                            {p.notes && ` · ${p.notes}`}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-2">
                                        <p className="text-sm font-black tabular-nums text-emerald-700">
                                          +{money(parseFloat(p.amount || 0))}
                                        </p>
                                        {isAdmin && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleDeletePaymentRecord(
                                                p.id
                                              )
                                            }
                                            className="rounded-lg bg-rose-50 p-1.5 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
                                            title="Delete Payment"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  ))
                              )}
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
      </div>
    </>
  );
}
