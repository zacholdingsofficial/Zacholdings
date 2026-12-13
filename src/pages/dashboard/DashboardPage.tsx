import { useState, useRef, useEffect, type ReactNode } from "react";
import { motion, AnimatePresence, animate, useReducedMotion } from "framer-motion";
import { Building2, Plus, X, Globe, Trash2, Edit3, LogIn, Clock, CheckCircle2, Megaphone, ChevronLeft, ChevronRight, Loader2, ImagePlus, Activity, Briefcase, Wallet, FileText, Layers, Phone, UserRound, Search } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

/* ================================================================== */
/*  Helpers                                                            */
/* ================================================================== */

const compressImage = async (file: File, maxWidth = 400, quality = 0.8): Promise<File> => {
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
              resolve(new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() }));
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

const fieldCls =
  "w-full h-11 rounded-lg border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

const hideScroll = "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block">
    <span className="block text-[12px] font-semibold text-slate-600 mb-1.5">{label}</span>
    {children}
  </label>
);

const Avatar = ({ src, size = 44 }: { src?: string | null; size?: number }) => (
  <div style={{ height: size, width: size }} className="rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
    {src ? <img src={src} alt="" className="h-full w-full object-contain p-1.5" /> : <Building2 style={{ height: size * 0.42, width: size * 0.42 }} className="text-slate-300" />}
  </div>
);

/** Counts from the previous value (0 on first render) up to `value`. */
const CountUp = ({ value, prefix = "", duration = 1.6 }: { value: number; prefix?: string; duration?: number }) => {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);

  useEffect(() => {
    if (reduce) { setDisplay(value); from.current = value; return; }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => { from.current = v; setDisplay(Math.round(v)); },
    });
    return () => controls.stop();
  }, [value]);

  return <>{prefix}{display.toLocaleString()}</>;
};


const photoOf = (e: any) =>
  e?.avatar_url || e?.photo_url || e?.profile_image || e?.profile_image_url || e?.profile_photo || e?.profile_pic || e?.image_url || e?.image || e?.photo || e?.avatar || e?.picture || null;

/** Employee photo with initial fallback (also used if the image fails to load). */
const MemberAvatar = ({ person, size = 32 }: { person: any; size?: number }) => {
  const [failed, setFailed] = useState(false);
  const src = photoOf(person);
  const initial = (person?.name || "?").trim().charAt(0).toUpperCase() || "?";
  const box = { height: size, width: size };
  return src && !failed ? (
    <img src={src} alt="" onError={() => setFailed(true)} style={box} className="rounded-full object-cover border border-blue-100 shrink-0" />
  ) : (
    <div style={box} className="rounded-full bg-blue-50 text-blue-700 border border-blue-100 text-[12px] font-bold flex items-center justify-center shrink-0">{initial}</div>
  );
};

const TILE = 1200;

/** Two copies of a 1200px tile side by side, scrolled left forever so the loop has no seam. */
const ScrollLayer = ({ height, bottom, dur, z, delay = 0, children }: { height: number; bottom: number; dur: number; z: number; delay?: number; children: ReactNode }) => (
  <div className="scene-layer absolute left-0" style={{ bottom, height, width: TILE * 2, zIndex: z, animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
    <svg width={TILE * 2} height={height} viewBox={`0 0 ${TILE * 2} ${height}`} className="block">
      <g>{children}</g>
      <g transform={`translate(${TILE} 0)`}>{children}</g>
    </svg>
  </div>
);

const mountain = (px: number, py: number, hw: number, base: number, fill: string, snow = true) => {
  const snowDepth = 30;
  const half = hw * (snowDepth / (base - py));
  return (
    <g key={`${px}-${py}`}>
      <polygon points={`${px - hw},${base} ${px},${py} ${px + hw},${base}`} fill={fill} />
      {snow && <polygon points={`${px},${py} ${px - half},${py + snowDepth} ${px - half * 0.4},${py + snowDepth - 7} ${px + half * 0.2},${py + snowDepth} ${px + half},${py + snowDepth}`} fill="#FFFFFF" opacity="0.9" />}
    </g>
  );
};

const TOWN: [number, number, number, "b" | "h"][] = [
  [10, 54, 70, "b"], [72, 40, 48, "h"], [120, 62, 92, "b"], [190, 44, 52, "h"], [242, 70, 78, "b"], [330, 48, 44, "h"],
  [388, 58, 96, "b"], [454, 66, 66, "b"], [528, 42, 50, "h"], [578, 60, 84, "b"], [646, 50, 56, "h"], [704, 72, 98, "b"],
  [784, 46, 46, "h"], [838, 64, 74, "b"], [912, 52, 60, "h"], [972, 60, 90, "b"], [1040, 48, 50, "h"], [1096, 72, 80, "b"],
];
const TOWN_TONES = ["#DBEAFE", "#E0E7FF", "#BFDBFE", "#C7D2FE"];

const TREES = [60, 190, 330, 480, 640, 790, 930, 1060, 1150];

/**
 * Light masthead scene, drawn in code and looped like a short film: a car drives through a town
 * with mountains, hills, trees, traffic lights, cones and barricades, while birds fly overhead.
 * No text and no logos, so the banner copy stays readable.
 */
const HeroBackdrop = () => {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <style>{`
        @keyframes scene-scroll { from { transform: translateX(0) } to { transform: translateX(-${TILE}px) } }
        @keyframes sky-cloud { from { transform: translateX(0) } to { transform: translateX(1700px) } }
        @keyframes sky-win { 0%,100% { opacity: .25 } 50% { opacity: 1 } }
        @keyframes car-bob { from { transform: translateY(0) } to { transform: translateY(-1.5px) } }
        @keyframes car-spin { to { transform: rotate(360deg) } }
        @keyframes puff { 0% { transform: translate(0,0) scale(.4); opacity: .7 } 100% { transform: translate(-34px,-10px) scale(1.4); opacity: 0 } }
        @keyframes bird-fly { from { transform: translateX(-60px) } to { transform: translateX(1400px) } }
        @keyframes bird-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-9px) } }
        @keyframes bird-flap { 0%,100% { transform: scaleY(1) } 50% { transform: scaleY(-.7) } }
        @keyframes light-blink { 0%,45% { opacity: 1 } 50%,95% { opacity: .2 } 100% { opacity: 1 } }
        .scene-layer { animation: scene-scroll linear infinite }
        .sky-cloud { animation: sky-cloud linear infinite }
        .sky-win { animation: sky-win 4s ease-in-out infinite }
        .car-bob { animation: car-bob .45s ease-in-out infinite alternate }
        .car-wheel { transform-box: fill-box; transform-origin: center; animation: car-spin .5s linear infinite }
        .car-puff { animation: puff 1.6s ease-out infinite }
        .bird { animation: bird-fly linear infinite }
        .bird-bob { animation: bird-bob 2.2s ease-in-out infinite }
        .bird-wing { transform-box: fill-box; transform-origin: 50% 100%; animation: bird-flap .6s ease-in-out infinite }
        .light-a { animation: light-blink 6s linear infinite }
        .light-b { animation: light-blink 6s linear infinite reverse }
        @media (prefers-reduced-motion: reduce) {
          .scene-layer, .sky-cloud, .sky-win, .car-bob, .car-wheel, .car-puff, .bird, .bird-bob, .bird-wing, .light-a, .light-b { animation: none }
        }
      `}</style>

      {/* sun glow + clouds */}
      <div className="absolute right-[10%] top-4 h-20 w-20 rounded-full bg-amber-200/60 blur-2xl" />
      <div className="sky-cloud absolute -left-52 top-[10%] opacity-90" style={{ animationDuration: "110s" }}>
        <div className="relative h-9 w-40"><span className="absolute bottom-0 left-0 h-7 w-40 rounded-full bg-white" /><span className="absolute bottom-3 left-8 h-9 w-16 rounded-full bg-white" /><span className="absolute bottom-2 left-20 h-7 w-14 rounded-full bg-white" /></div>
      </div>
      <div className="sky-cloud absolute -left-52 top-[30%] opacity-70" style={{ animationDuration: "160s", animationDelay: "-70s" }}>
        <div className="relative h-8 w-28"><span className="absolute bottom-0 left-0 h-6 w-28 rounded-full bg-white" /><span className="absolute bottom-2 left-6 h-7 w-12 rounded-full bg-white" /></div>
      </div>

      {/* birds */}
      {[
        { top: "14%", dur: 26, delay: -4, scale: 1 },
        { top: "22%", dur: 32, delay: -15, scale: 0.8 },
        { top: "9%", dur: 38, delay: -27, scale: 0.65 },
      ].map((b, i) => (
        <div key={i} className="bird absolute left-0 z-[1]" style={{ top: b.top, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }}>
          <div className="bird-bob" style={{ transform: `scale(${b.scale})`, animationDelay: `${-i * 0.7}s` }}>
            <svg width="26" height="12" viewBox="0 0 26 12">
              <path className="bird-wing" d="M1 9 Q7 0 13 8 Q19 0 25 9" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" style={{ animationDelay: `${-i * 0.2}s` }} />
            </svg>
          </div>
        </div>
      ))}

      {/* mountains (slowest) */}
      <ScrollLayer height={170} bottom={30} dur={160} z={1}>
        {mountain(130, 70, 130, 170, "#C7D2FE", false)}
        {mountain(360, 30, 160, 170, "#C7D2FE")}
        {mountain(640, 80, 160, 170, "#C7D2FE", false)}
        {mountain(910, 25, 170, 170, "#C7D2FE")}
        {mountain(1110, 90, 90, 170, "#C7D2FE", false)}
        {mountain(210, 95, 120, 170, "#BFDBFE", false)}
        {mountain(560, 100, 130, 170, "#BFDBFE", false)}
        {mountain(960, 95, 140, 170, "#BFDBFE", false)}
      </ScrollLayer>

      {/* hills */}
      <ScrollLayer height={80} bottom={30} dur={90} z={2}>
        <ellipse cx="170" cy="80" rx="150" ry="60" fill="#DBEAFE" />
        <ellipse cx="440" cy="80" rx="170" ry="70" fill="#E0E7FF" />
        <ellipse cx="720" cy="80" rx="150" ry="55" fill="#DBEAFE" />
        <ellipse cx="1000" cy="80" rx="180" ry="65" fill="#E0E7FF" />
      </ScrollLayer>

      {/* town */}
      <ScrollLayer height={120} bottom={28} dur={48} z={3}>
        {TOWN.map(([x, w, h, kind], i) => {
          const y = 120 - h;
          const rows = Math.max(Math.floor((h - 10) / 14), 1);
          const cols = w >= 60 ? 3 : 2;
          const gapX = (w - cols * 7) / (cols + 1);
          return (
            <g key={i}>
              <rect x={x} y={y} width={w} height={h} rx={4} fill={TOWN_TONES[i % TOWN_TONES.length]} />
              {kind === "h" && <polygon points={`${x - 4},${y + 1} ${x + w / 2},${y - 16} ${x + w + 4},${y + 1}`} fill="#C7D2FE" />}
              {Array.from({ length: kind === "h" ? 1 : rows }).map((_, r) =>
                Array.from({ length: cols }).map((__, c) => {
                  const lit = (i + r * 2 + c * 3) % 3 !== 0;
                  return (
                    <rect
                      key={`${r}-${c}`}
                      x={x + gapX + c * (7 + gapX)}
                      y={y + 10 + r * 14}
                      width={7}
                      height={7}
                      rx={1.5}
                      fill={lit ? "#FCD34D" : "#FFFFFF"}
                      opacity={lit ? 0.65 : 0.7}
                      className={lit ? "sky-win" : undefined}
                      style={lit ? { animationDelay: `${((i * 7 + r * 3 + c * 5) % 11) * 0.6}s`, animationDuration: `${3 + ((i + r + c) % 4)}s` } : undefined}
                    />
                  );
                })
              )}
            </g>
          );
        })}
      </ScrollLayer>

      {/* roadside trees */}
      <ScrollLayer height={64} bottom={26} dur={26} z={4}>
        {TREES.map((x, i) =>
          i % 2 === 0 ? (
            <g key={i}>
              <rect x={x - 2} y={40} width={4} height={24} fill="#94A3B8" />
              <circle cx={x} cy={30} r={17} fill="#6EE7B7" />
              <circle cx={x - 9} cy={38} r={11} fill="#A7F3D0" />
            </g>
          ) : (
            <g key={i}>
              <rect x={x - 2} y={48} width={4} height={16} fill="#94A3B8" />
              <polygon points={`${x},4 ${x - 15},34 ${x + 15},34`} fill="#A7F3D0" />
              <polygon points={`${x},20 ${x - 19},52 ${x + 19},52`} fill="#6EE7B7" />
            </g>
          )
        )}
      </ScrollLayer>

      {/* road + traffic lights (same speed as the cones below) */}
      <ScrollLayer height={92} bottom={0} dur={6} z={5}>
        {[360, 960].map((x, i) => (
          <g key={x}>
            <rect x={x - 2} y={14} width={4} height={48} fill="#94A3B8" />
            <rect x={x - 7} y={4} width={14} height={32} rx={4} fill="#475569" />
            <circle cx={x} cy={11} r={3.2} fill="#FB7185" className={i === 0 ? "light-a" : "light-b"} />
            <circle cx={x} cy={20} r={3.2} fill="#FCD34D" opacity={0.35} />
            <circle cx={x} cy={29} r={3.2} fill="#34D399" className={i === 0 ? "light-b" : "light-a"} />
          </g>
        ))}
        <rect x="0" y="62" width={TILE} height="30" fill="#CBD5E1" />
        <rect x="0" y="62" width={TILE} height="4" fill="#E2E8F0" />
        {Array.from({ length: 12 }).map((_, i) => (
          <rect key={i} x={i * 100 + 20} y={78} width={46} height={3} rx={1.5} fill="#FFFFFF" />
        ))}
      </ScrollLayer>

      {/* car */}
      <div className="absolute z-[6] left-[52%] bottom-[12px] car-bob">
        <svg width="112" height="46" viewBox="0 0 112 46" className="overflow-visible">
          <circle className="car-puff" cx="6" cy="36" r="5" fill="#FFFFFF" />
          <circle className="car-puff" cx="6" cy="36" r="5" fill="#FFFFFF" style={{ animationDelay: "-0.8s" }} />
          <path d="M6 32 Q6 24 16 22 L30 11 Q34 7 40 7 H72 Q78 7 82 11 L94 22 Q106 24 106 32 V36 H6 Z" fill="#2563EB" />
          <path d="M34 21 L41 11 H54 V21 Z" fill="#DBEAFE" />
          <path d="M59 21 V11 H71 L80 21 Z" fill="#DBEAFE" />
          <rect x="6" y="31" width="100" height="3" fill="#1E3A8A" opacity="0.35" />
          <circle cx="102" cy="28" r="3" fill="#FCD34D" />
          <circle cx="9" cy="28" r="2.5" fill="#FB7185" />
          {[30, 84].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy={36} r={9} fill="#1E293B" />
              <g className="car-wheel">
                <circle cx={cx} cy={36} r={4} fill="#CBD5E1" />
                <rect x={cx - 0.8} y={32.5} width={1.6} height={7} fill="#64748B" />
                <rect x={cx - 3.5} y={35.2} width={7} height={1.6} fill="#64748B" />
              </g>
            </g>
          ))}
        </svg>
      </div>

      {/* foreground: cones + barricades (pass in front of the car) */}
      <ScrollLayer height={34} bottom={0} dur={6} z={7}>
        {[260, 290, 320].map((x) => (
          <g key={x}>
            <polygon points={`${x},12 ${x - 7},32 ${x + 7},32`} fill="#FBBF24" />
            <polygon points={`${x - 3.5},20 ${x + 3.5},20 ${x + 5},25 ${x - 5},25`} fill="#FFFFFF" />
            <rect x={x - 9} y={31} width={18} height={3} rx={1} fill="#F59E0B" />
          </g>
        ))}
        <g>
          <rect x="640" y="8" width="64" height="12" rx="2" fill="#FFFFFF" />
          {[0, 1, 2, 3].map((i) => (
            <polygon key={i} points={`${644 + i * 16},8 ${652 + i * 16},8 ${644 + i * 16 + 4},20 ${644 + i * 16 - 4},20`} fill="#FB7185" />
          ))}
          <rect x="646" y="20" width="3" height="14" fill="#94A3B8" />
          <rect x="695" y="20" width="3" height="14" fill="#94A3B8" />
        </g>
        {[1010, 1040].map((x) => (
          <g key={x}>
            <polygon points={`${x},12 ${x - 7},32 ${x + 7},32`} fill="#FBBF24" />
            <polygon points={`${x - 3.5},20 ${x + 3.5},20 ${x + 5},25 ${x - 5},25`} fill="#FFFFFF" />
            <rect x={x - 9} y={31} width={18} height={3} rx={1} fill="#F59E0B" />
          </g>
        ))}
      </ScrollLayer>
    </div>
  );
};

/** Centered dialog; keeps clear of the mobile bottom nav. */
const Dialog = ({ open, onClose, maxW = "max-w-4xl", children }: { open: boolean; onClose: () => void; maxW?: string; children: ReactNode }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}
        className="fixed inset-0 z-[100] flex items-center justify-center max-sm:px-4 max-sm:pt-20 max-sm:pb-[110px] sm:p-6 bg-slate-900/40 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className={`bg-white w-full ${maxW} h-full sm:h-auto sm:max-h-[85svh] rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden`}
        >
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

const CloseBtn = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} aria-label="Close" className="h-9 w-9 rounded-full border border-slate-200 bg-white text-slate-400 hover:text-slate-900 hover:border-slate-300 flex items-center justify-center transition shrink-0">
    <X className="h-4 w-4" />
  </button>
);

const gradientBtn = "bg-gradient-to-r from-blue-900 to-indigo-800 text-white font-bold shadow-md shadow-blue-900/20 hover:shadow-lg transition flex items-center justify-center disabled:opacity-60";
const outlineBtn = "bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 hover:border-slate-300 transition flex items-center justify-center";

const typeStyles: Record<string, { icon: any; tone: string }> = {
  Project: { icon: Briefcase, tone: "text-blue-500 bg-blue-50 border-blue-200" },
  Payment: { icon: Wallet, tone: "text-emerald-500 bg-emerald-50 border-emerald-200" },
  Announcement: { icon: Megaphone, tone: "text-indigo-500 bg-indigo-50 border-indigo-200" },
  Invoice: { icon: FileText, tone: "text-amber-500 bg-amber-50 border-amber-200" },
};

/* ================================================================== */
/*  Page                                                               */
/* ================================================================== */

export default function DashboardPage() {
  const { role, activeWorkspace, setActiveWorkspace, employeeId, companyId, user } = useAuthStore();
  const { companies, employees, projects, invoices, salaryPayments, announcements, fetchAllData } = useDataStore();

  // company directory: which company is shown in the detail panel, and which one the form edits (null = new)
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingCompany, setEditingCompany] = useState<any>(null);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [companyModalMode, setCompanyModalMode] = useState<"edit" | "add">("add");
  const [directoryQuery, setDirectoryQuery] = useState("");

  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({ title: "", content: "", company_id: "all" });
  const [activeAnnouncementIndex, setActiveAnnouncementIndex] = useState(0);

  const [businessTypes, setBusinessTypes] = useState<{ slug: string; label: string }[]>([]);
  const [showCustomTypeInput, setShowCustomTypeInput] = useState(false);
  const [customTypeLabel, setCustomTypeLabel] = useState("");

  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [activityFilterCompanyId, setActivityFilterCompanyId] = useState<string>("all");
  const [activityTypeFilter, setActivityTypeFilter] = useState<string>("All");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);

  const [isSavingAnnouncement, setIsSavingAnnouncement] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "compressing" | "uploading" | "saving">("idle");
  const [companyFormData, setCompanyFormData] = useState({ name: "", area: "", head_name: "", phone: "", website_url: "", logo_url: "", business_type: "normal", allow_head_finance: true });

  const isAdmin = role === "admin";

  // STRICT EVALUATION: Safely reads the empty string ("") as a Global Dashboard view
  const activeCompanyId = isAdmin ? activeWorkspace : activeWorkspace || companyId;
  const currentCompany = companies.find((c: any) => c.id?.toString() === activeCompanyId?.toString());

  const visibleAnnouncements = announcements.filter((a) => !a.company_id || a.company_id?.toString() === activeCompanyId?.toString());
  const safeAnnouncementIndex = activeAnnouncementIndex % (visibleAnnouncements.length || 1);

  const currentEmployee = employees.find((e) => e.id === employeeId);
  const firstName = currentEmployee?.name
    ? currentEmployee.name.split(" ")[0]
    : user?.email
    ? user.email.split("@")[0].toUpperCase()
    : "USER";

  useEffect(() => {
    const openAnnouncements = () => setIsAnnouncementModalOpen(true);
    const openActivity = () => setIsActivityModalOpen(true);
    window.addEventListener("open-announcements", openAnnouncements);
    window.addEventListener("open-activity", openActivity);
    return () => {
      window.removeEventListener("open-announcements", openAnnouncements);
      window.removeEventListener("open-activity", openActivity);
    };
  }, []);

  useEffect(() => {
    const fetchTypes = async () => {
      const { data } = await supabase.from("business_types").select("*");
      if (data) setBusinessTypes(data);
    };
    fetchTypes();
  }, []);

  useEffect(() => {
    if (visibleAnnouncements && visibleAnnouncements.length > 1) {
      const timer = setInterval(() => {
        setActiveAnnouncementIndex((prev) => (prev + 1) % visibleAnnouncements.length);
      }, 6000);
      return () => clearInterval(timer);
    }
  }, [announcements, activeCompanyId]);

  /* ---------------- company actions ---------------- */

  const resetLogoState = () => {
    setLogoFile(null); setLogoPreview(null); setRemoveLogo(false);
    setShowCustomTypeInput(false); setCustomTypeLabel("");
  };

  const openAddCompany = () => {
    setCompanyModalMode("add"); setEditingCompany(null);
    resetLogoState();
    setCompanyFormData({ name: "", area: "", head_name: "", phone: "", website_url: "", logo_url: "", business_type: "normal", allow_head_finance: true });
    setIsCompanyModalOpen(true);
  };

  const openEditCompany = (company: any) => {
    setCompanyModalMode("edit"); setEditingCompany(company);
    resetLogoState();
    setCompanyFormData({
      name: company.name || "",
      area: company.area || "",
      head_name: company.head_name || "",
      phone: company.phone || "",
      website_url: company.website_url || "",
      logo_url: company.logo_url || "",
      business_type: company.business_type || "normal",
      allow_head_finance: company.allow_head_finance ?? true,
    });
    setIsCompanyModalOpen(true);
  };

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setLogoFile(e.target.files[0]);
      setLogoPreview(URL.createObjectURL(e.target.files[0]));
      setRemoveLogo(false);
    }
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
    setRemoveLogo(true);
  };

  const deleteOldLogo = async (url: string | null) => {
    if (!url) return;
    try {
      const urlParts = url.split("/");
      const fileName = urlParts[urlParts.length - 1];
      if (fileName) await supabase.storage.from("logos").remove([fileName]);
    } catch (e) {
      console.warn("Could not delete old logo.");
    }
  };

  const handleSaveCompany = async () => {
    if (!companyFormData.name) return alert("Company Name is required.");
    setSaveStatus("saving");
    let finalLogoUrl = editingCompany?.logo_url || null;
    let finalBusinessType = companyFormData.business_type;

    try {
      if (showCustomTypeInput && customTypeLabel.trim()) {
        const newSlug = customTypeLabel.toLowerCase().replace(/[^a-z0-9]/g, "_");
        const { error: typeError } = await supabase.from("business_types").insert([{ slug: newSlug, label: customTypeLabel.trim() }]);
        if (typeError && typeError.code !== "23505") throw new Error(`Type Creation Error: ${typeError.message}`);
        finalBusinessType = newSlug;
        setBusinessTypes((prev) => [...prev, { slug: newSlug, label: customTypeLabel.trim() }]);
      }

      if (logoFile || removeLogo) {
        if (editingCompany?.logo_url) await deleteOldLogo(editingCompany.logo_url);
      }

      if (logoFile) {
        setSaveStatus("compressing");
        const compressedFile = await compressImage(logoFile, 400, 0.8);
        setSaveStatus("uploading");
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.jpg`;
        const { error: uploadError } = await supabase.storage.from("logos").upload(fileName, compressedFile);

        if (!uploadError) {
          const { data } = supabase.storage.from("logos").getPublicUrl(fileName);
          finalLogoUrl = data.publicUrl;
        } else {
          alert(`Logo Upload Error: ${uploadError.message}`);
          setSaveStatus("idle");
          return;
        }
      } else if (removeLogo) {
        finalLogoUrl = null;
      }

      setSaveStatus("saving");
      const payload = {
        name: companyFormData.name,
        area: companyFormData.area,
        head_name: companyFormData.head_name,
        phone: companyFormData.phone,
        website_url: companyFormData.website_url,
        logo_url: finalLogoUrl,
        business_type: finalBusinessType,
        allow_head_finance: companyFormData.allow_head_finance,
      };

      if (companyModalMode === "add") {
        const { error } = await supabase.from("companies").insert([payload]);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("companies").update(payload).eq("id", editingCompany.id);
        if (error) throw error;
      }

      await fetchAllData();
      setIsCompanyModalOpen(false);
    } catch (error: any) {
      alert(`Database Error: ${error.message}`);
    } finally {
      setSaveStatus("idle");
    }
  };

  const handleDeleteCompany = async () => {
    if (!editingCompany) return;
    if (!window.confirm(`Delete ${editingCompany.name}?`)) return;
    setSaveStatus("saving");
    try {
      if (editingCompany.logo_url) await deleteOldLogo(editingCompany.logo_url);
      await supabase.from("companies").delete().eq("id", editingCompany.id);
      if (selectedId === editingCompany.id?.toString()) setSelectedId(null);
      await fetchAllData();
      setIsCompanyModalOpen(false);
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    } finally {
      setSaveStatus("idle");
    }
  };

  const handlePostAnnouncement = async () => {
    if (!announcementForm.title.trim() || !announcementForm.content.trim()) return alert("Both title and content are required.");
    setIsSavingAnnouncement(true);
    const payload = {
      title: announcementForm.title,
      content: announcementForm.content,
      company_id: announcementForm.company_id === "all" ? null : parseInt(announcementForm.company_id),
    };
    await supabase.from("announcements").insert([payload]);
    await fetchAllData();
    setAnnouncementForm({ title: "", content: "", company_id: "all" });
    setIsAnnouncementModalOpen(false);
    setIsSavingAnnouncement(false);
  };

  const handleDeleteAnnouncement = async (id: number) => {
    if (!window.confirm("Delete this announcement?")) return;
    await supabase.from("announcements").delete().eq("id", id);
    await fetchAllData();
  };

  // STRICT OVERWRITE: Uses explicit string cast to force persist to save
  const handleEnterWorkspace = (company: any) => {
    if (setActiveWorkspace) setActiveWorkspace(company.id.toString());
    useAuthStore.setState({ activeWorkspace: company.id.toString() });
  };

  /* ---------------- STRICT DATA SCOPING ---------------- */

  const overviewCompanies = isAdmin ? (activeWorkspace ? companies.filter((c) => c.id?.toString() === activeWorkspace?.toString()) : companies) : [];
  const overviewEmployees = isAdmin
    ? activeWorkspace
      ? employees.filter((e) => e.company_id?.toString() === activeWorkspace?.toString() || (e.company_roles && e.company_roles.some((r: any) => r.company_id?.toString() === activeWorkspace?.toString())))
      : employees
    : [];
  const overviewProjects = isAdmin ? (activeWorkspace ? projects.filter((p) => p.company_id?.toString() === activeWorkspace?.toString()) : projects) : [];
  const overviewPayroll = isAdmin
    ? salaryPayments
        .filter((p) => (activeWorkspace ? p.company_id?.toString() === activeWorkspace?.toString() : true))
        .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0)
    : 0;

  const workspaceProjects = projects.filter((p) => p.company_id?.toString() === activeCompanyId?.toString());
  const completedProjects = workspaceProjects.filter((p) => p.status?.toLowerCase() === "completed").length;
  const pendingProjects = workspaceProjects.filter((p) => p.status?.toLowerCase() === "pending" || p.status?.toLowerCase() === "in progress").length;
  const otherProjects = Math.max(workspaceProjects.length - completedProjects - pendingProjects, 0);
  const workspaceEmployeesCount = employees.filter(
    (e) => e.company_id?.toString() === activeCompanyId?.toString() || (e.company_roles && e.company_roles.some((r: any) => r.company_id?.toString() === activeCompanyId?.toString()))
  ).length;

  const myProjects = !isAdmin ? projects.filter((p) => (p.assignee_ids || []).includes(employeeId)) : [];
  const mySalaries = !isAdmin
    ? salaryPayments.filter((s) => s.employee_id === employeeId).sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime())
    : [];
  const lastSalary = mySalaries[0];

  // directory detail panel
  const filteredCompanies = overviewCompanies.filter((c: any) => (c.name || "").toLowerCase().includes(directoryQuery.trim().toLowerCase()));
  const detailCompany: any = companies.find((c: any) => c.id?.toString() === selectedId) || filteredCompanies[0] || null;
  const detailEmployeeIds = detailCompany
    ? employees.filter((e) => e.company_id === detailCompany.id || (e.company_roles && e.company_roles.some((r: any) => r.company_id === detailCompany.id))).map((e) => e.id)
    : [];
  const detailPayroll = salaryPayments.filter((p) => detailEmployeeIds.includes(p.employee_id)).reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
  const detailPersonnel = detailCompany ? employees.filter((e) => e.company_id === detailCompany.id).length : 0;
  const detailOperations = detailCompany ? projects.filter((p) => p.company_id === detailCompany.id).length : 0;
  const detailType = detailCompany ? businessTypes.find((t) => t.slug === detailCompany.business_type)?.label || "Standard Corporate" : "";
  const detailProjects: any[] = detailCompany
    ? projects.filter((p) => p.company_id === detailCompany.id).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    : [];
  const detailTeam: any[] = detailCompany ? employees.filter((e) => detailEmployeeIds.includes(e.id)) : [];
  const statusTone = (st?: string) => {
    const v = (st || "").toLowerCase();
    if (v === "completed") return "bg-emerald-50 text-emerald-600 border-emerald-100";
    if (v === "pending" || v === "in progress") return "bg-amber-50 text-amber-600 border-amber-100";
    return "bg-indigo-50 text-indigo-600 border-indigo-100";
  };

  const displayLogo = logoPreview || (!removeLogo && editingCompany?.logo_url ? editingCompany.logo_url : null);

  const getActivityFeed = () => {
    let feed: any[] = [];
    const todayStr = new Date().toISOString();

    const isCompanyMatch = (itemCompanyId: any) => {
      if (isAdmin) {
        if (activeWorkspace) return itemCompanyId?.toString() === activeWorkspace?.toString();
        return activityFilterCompanyId === "all" || itemCompanyId?.toString() === activityFilterCompanyId;
      }
      return itemCompanyId?.toString() === activeCompanyId?.toString();
    };

    projects.forEach((p) => {
      if (!isAdmin && !(p.assignee_ids || []).includes(employeeId)) return;
      if (isAdmin && !isCompanyMatch(p.company_id)) return;
      const compName = companies.find((c) => c.id === p.company_id)?.name || "Subsidiary";
      feed.push({ id: `proj_${p.id}`, type: "Project", title: isAdmin ? `Project Initiated: ${p.name}` : `Assigned to Project: ${p.name}`, desc: p.description || "A new workflow was created.", date: p.created_at || todayStr, companyName: compName });
    });

    salaryPayments.forEach((p) => {
      if (!isAdmin && p.employee_id !== employeeId) return;
      const compId = p.company_id || employees.find((e) => e.id === p.employee_id)?.company_id;
      if (isAdmin && !isCompanyMatch(compId)) return;
      const emp = employees.find((e) => e.id === p.employee_id);
      const compName = companies.find((c) => c.id === compId)?.name || "Subsidiary";
      feed.push({ id: `pay_${p.id}`, type: "Payment", title: `Payout Disbursed: ₹${parseFloat(p.amount || 0).toLocaleString()}`, desc: isAdmin ? `Transferred to ${emp?.name || "Employee"} (${p.payment_type || "Standard"})` : `Your ${p.payment_type || "payout"} payment was processed.`, date: p.created_at || p.payment_date || todayStr, companyName: compName });
    });

    announcements.forEach((a) => {
      if (!isAdmin && a.company_id && a.company_id?.toString() !== activeCompanyId?.toString()) return;
      if (isAdmin && !isCompanyMatch(a.company_id)) return;
      const compName = a.company_id ? companies.find((c) => c.id === a.company_id)?.name || "Subsidiary" : "Global";
      feed.push({ id: `ann_${a.id}`, type: "Announcement", title: `Broadcast: ${a.title}`, desc: a.content, date: a.created_at || todayStr, companyName: compName });
    });

    if (isAdmin) {
      (invoices || []).forEach((inv) => {
        if (!isCompanyMatch(inv.company_id)) return;
        const compName = companies.find((c) => c.id === inv.company_id)?.name || "Subsidiary";
        feed.push({ id: `inv_${inv.id}`, type: "Invoice", title: `Invoice Generated: ${inv.invoice_number}`, desc: `Total: ₹${parseFloat(inv.total_amount || 0).toLocaleString()} · Status: ${inv.status}`, date: inv.created_at || inv.issue_date || todayStr, companyName: compName });
      });
    }

    return feed.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 50);
  };

  const pulseFeed = getActivityFeed();
  const feedTypes = ["All", ...Object.keys(typeStyles).filter((t) => pulseFeed.some((i) => i.type === t))];
  const shownFeed = activityTypeFilter === "All" ? pulseFeed : pulseFeed.filter((i) => i.type === activityTypeFilter);
  const dayKey = (d: string) => new Date(d).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const feedDays: { day: string; items: any[] }[] = [];
  shownFeed.forEach((item) => {
    const k = dayKey(item.date);
    const last = feedDays[feedDays.length - 1];
    if (last && last.day === k) last.items.push(item);
    else feedDays.push({ day: k, items: [item] });
  });

  const viewSub = isAdmin && !activeWorkspace ? "Global system overview." : isAdmin && activeWorkspace ? `Auditing workspace: ${currentCompany?.name || "Zac Holdings"}` : `Viewing workspace: ${currentCompany?.name || "Zac Holdings"}`;


  const announcementCompanies = (isAdmin ? overviewCompanies : [currentCompany]).filter(Boolean) as any[];
  const manageableAnnouncements = announcements.filter((a) => isAdmin || a.company_id?.toString() === activeCompanyId?.toString());
  const shownAnnouncement = visibleAnnouncements[safeAnnouncementIndex];

  /** One figure in the masthead. */
  const Figure = ({ label, value }: { label: string; value: ReactNode }) => (
    <div className="px-4 sm:px-6 first:pl-0 border-l border-slate-200 first:border-l-0">
      <p className="text-[12px] font-medium text-slate-500">{label}</p>
      <p className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 tabular-nums mt-0.5">{value}</p>
    </div>
  );

  /* ================================================================ */
  /*  Render                                                           */
  /* ================================================================ */

  return (
    <>
      <div className="max-w-[1200px] mx-auto space-y-6 sm:space-y-8 relative z-0">
        {/* ========== MASTHEAD (compact, fixed height) ========== */}
        <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-blue-50 via-white to-indigo-50 border border-blue-100 text-slate-900 shadow-sm">
          <div className="relative">
          <HeroBackdrop />

          <div className="relative z-10 grid lg:grid-cols-[1fr_auto] gap-5 lg:gap-12 items-end px-6 sm:px-10 pt-6 sm:pt-7 pb-20 sm:pb-24 min-h-[210px] sm:min-h-[230px]">
            <div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.05] text-slate-900">Welcome, {firstName}.</h1>
              <p className="text-[13px] sm:text-[14px] font-medium text-slate-500 mt-2">{viewSub}</p>

              {isAdmin && !activeWorkspace && (
                <button onClick={openAddCompany} className={`${gradientBtn} mt-4 h-10 px-5 rounded-full text-[13px]`}>
                  <Plus className="h-4 w-4 mr-1.5" /> Add company
                </button>
              )}
            </div>

            {/* figures */}
            {isAdmin && !activeWorkspace && (
              <div>
                <p className="text-[12px] font-medium text-slate-500">Total payroll</p>
                <p className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums mt-0.5 mb-3 text-blue-900"><CountUp value={overviewPayroll} prefix="₹" duration={2} /></p>
                <div className="flex">
                  <Figure label="Companies" value={<CountUp value={overviewCompanies.length || 0} />} />
                  <Figure label="Employees" value={<CountUp value={overviewEmployees.length || 0} />} />
                  <Figure label="Active projects" value={<CountUp value={overviewProjects.length || 0} />} />
                </div>
              </div>
            )}
            {isAdmin && activeWorkspace && (
              <div className="flex flex-wrap gap-y-3">
                <Figure label="Employees" value={<CountUp value={workspaceEmployeesCount} />} />
                <Figure label="Projects" value={<CountUp value={workspaceProjects.length} />} />
                {completedProjects > 0 && <Figure label="Completed" value={<CountUp value={completedProjects} />} />}
                {pendingProjects > 0 && <Figure label="Pending" value={<CountUp value={pendingProjects} />} />}
              </div>
            )}
            {!isAdmin && (
              <div className="rounded-2xl bg-white/80 border border-blue-100 backdrop-blur-sm shadow-sm p-4 sm:p-5 min-w-[260px]">
                {lastSalary ? (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-[13px] font-medium text-slate-500">Latest payout</p>
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full text-[11px] font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Disbursed
                      </span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums mt-2 text-blue-900"><CountUp value={parseFloat(lastSalary.amount) || 0} prefix="₹" duration={1.8} /></p>
                    <p className="text-[12px] text-slate-500 mt-1">Paid on {new Date(lastSalary.payment_date).toLocaleDateString()}</p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-[13px] font-medium text-slate-500">Next payout</p>
                      <span className="inline-flex items-center gap-1.5 text-amber-600 bg-amber-50 border border-amber-100 px-2.5 py-1 rounded-full text-[11px] font-semibold">
                        <Clock className="h-3.5 w-3.5" /> Processing
                      </span>
                    </div>
                    <p className="text-[14px] text-slate-500 mt-3">Ledger unavailable.</p>
                  </>
                )}
              </div>
            )}
          </div>
          </div>

          {/* announcement ticker */}
          {shownAnnouncement && (
            <div className="relative border-t border-blue-100 bg-white/70 backdrop-blur-sm px-4 sm:px-10 py-2.5 flex items-center gap-3">
              <Megaphone className="h-4 w-4 text-blue-600 shrink-0" />
              <AnimatePresence mode="wait">
                <motion.p
                  key={safeAnnouncementIndex}
                  initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}
                  className="flex-1 min-w-0 truncate text-[13px] text-slate-600"
                >
                  <span className="font-bold text-slate-900">{shownAnnouncement.title}</span>
                  <span className="hidden sm:inline"> — {shownAnnouncement.content}</span>
                </motion.p>
              </AnimatePresence>
              {visibleAnnouncements.length > 1 && (
                <div className="flex items-center gap-1 shrink-0 text-slate-500">
                  <button aria-label="Previous announcement" onClick={() => setActiveAnnouncementIndex((safeAnnouncementIndex - 1 + visibleAnnouncements.length) % visibleAnnouncements.length)} className="h-7 w-7 rounded-full hover:bg-blue-50 flex items-center justify-center"><ChevronLeft className="h-4 w-4" /></button>
                  <span className="text-[12px] tabular-nums w-9 text-center">{safeAnnouncementIndex + 1}/{visibleAnnouncements.length}</span>
                  <button aria-label="Next announcement" onClick={() => setActiveAnnouncementIndex((safeAnnouncementIndex + 1) % visibleAnnouncements.length)} className="h-7 w-7 rounded-full hover:bg-blue-50 flex items-center justify-center"><ChevronRight className="h-4 w-4" /></button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* ========== BODY ========== */}
        <AnimatePresence mode="wait">
          {isAdmin && activeWorkspace ? (
            /* ---------- ADMIN: SINGLE WORKSPACE (fixed-size cards) ---------- */
            <motion.div key="admin-workspace" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="grid lg:grid-cols-[320px_1fr] gap-6 lg:h-[340px]">
              <aside className="bg-white border border-slate-200 rounded-3xl p-6 flex flex-col items-center justify-center text-center min-w-0">
                <div className="h-28 w-28 rounded-3xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {currentCompany?.logo_url ? <img src={currentCompany.logo_url} alt="Logo" className="h-full w-full object-contain p-3" /> : <Building2 className="h-10 w-10 text-slate-300" />}
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight mt-5 max-w-full truncate">{currentCompany?.name}</h2>
                <p className="text-sm font-medium text-slate-500 mt-1 max-w-full truncate">{currentCompany?.area || "Subsidiary"}</p>
              </aside>

              <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col min-w-0">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">Project status</h3>
                  <p className="text-[13px] font-medium text-slate-400">{workspaceProjects.length} in total</p>
                </div>

                {workspaceProjects.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-6">No projects in this workspace yet.</p>
                ) : (
                  <>
                    <div className="flex h-4 w-full rounded-full overflow-hidden bg-slate-100 mt-6 gap-0.5">
                      {completedProjects > 0 && <motion.div initial={{ width: 0 }} animate={{ width: `${(completedProjects / workspaceProjects.length) * 100}%` }} transition={{ duration: 0.7 }} className="bg-emerald-500" />}
                      {pendingProjects > 0 && <motion.div initial={{ width: 0 }} animate={{ width: `${(pendingProjects / workspaceProjects.length) * 100}%` }} transition={{ duration: 0.7, delay: 0.1 }} className="bg-amber-500" />}
                      {otherProjects > 0 && <motion.div initial={{ width: 0 }} animate={{ width: `${(otherProjects / workspaceProjects.length) * 100}%` }} transition={{ duration: 0.7, delay: 0.2 }} className="bg-indigo-500" />}
                    </div>
                    <div className="grid grid-cols-3 gap-4 mt-6">
                      {[
                        { label: "Completed", n: completedProjects, dot: "bg-emerald-500" },
                        { label: "Pending", n: pendingProjects, dot: "bg-amber-500" },
                        { label: "Other", n: otherProjects, dot: "bg-indigo-500" },
                      ].map((s) => (
                        <div key={s.label}>
                          <p className="flex items-center gap-2 text-[13px] font-medium text-slate-500"><span className={`h-2 w-2 rounded-full ${s.dot}`} />{s.label}</p>
                          <p className="text-3xl font-semibold text-slate-900 tabular-nums mt-1">{s.n}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </motion.div>
          ) : isAdmin && !activeWorkspace ? (
            /* ---------- ADMIN: GLOBAL — master / detail (fixed-size) ---------- */
            <motion.div key="admin-global" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="grid lg:grid-cols-[360px_1fr] gap-6 lg:h-[640px]">
              {/* master list: fixed height, scrolls inside */}
              <aside className="bg-white border border-slate-200 rounded-3xl overflow-hidden flex flex-col h-[440px] lg:h-full min-w-0">
                <div className="p-4 border-b border-slate-100 shrink-0">
                  <h2 className="text-base font-bold text-slate-900 tracking-tight px-1 mb-3">Companies</h2>
                  <div className="relative">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input value={directoryQuery} onChange={(e) => setDirectoryQuery(e.target.value)} placeholder="Search companies" className={`${fieldCls} pl-10 bg-slate-50`} />
                  </div>
                </div>
                <ul className={`flex-1 min-h-0 overflow-y-auto p-2 ${hideScroll}`}>
                  {filteredCompanies.length === 0 && (
                    <li className="p-6 text-center text-sm text-slate-500">{overviewCompanies.length === 0 ? "No companies yet. Add your first one above." : "No company matches that search."}</li>
                  )}
                  {filteredCompanies.map((company: any) => {
                    const active = detailCompany?.id === company.id;
                    return (
                      <li key={company.id}>
                        <button
                          onClick={() => setSelectedId(company.id.toString())}
                          className={`relative w-full text-left flex items-center gap-3 px-3 py-3 rounded-2xl transition ${active ? "bg-blue-50" : "hover:bg-slate-50"}`}
                        >
                          {active && <motion.span layoutId="dir-active" className="absolute left-0 top-3 bottom-3 w-1 rounded-full bg-blue-600" />}
                          <Avatar src={company.logo_url} size={40} />
                          <div className="min-w-0 flex-1">
                            <p className={`text-[14px] font-bold truncate ${active ? "text-blue-900" : "text-slate-900"}`}>{company.name}</p>
                            <p className="text-[12px] font-medium text-slate-400 truncate">{company.area || "Subsidiary"}</p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>

              {/* detail: every block has a fixed height, long lists scroll inside their own slot */}
              <section className="bg-white border border-slate-200 rounded-3xl overflow-hidden flex flex-col lg:h-full min-w-0">
                {detailCompany ? (
                  <AnimatePresence mode="wait">
                    <motion.div key={detailCompany.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex-1 min-h-0 flex flex-col">
                      {/* identity (never wraps) */}
                      <div className="flex items-center justify-between gap-4 px-6 sm:px-8 pt-6 sm:pt-8 pb-6 shrink-0">
                        <div className="flex items-center gap-4 min-w-0">
                          <Avatar src={detailCompany.logo_url} size={72} />
                          <div className="min-w-0">
                            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight truncate">{detailCompany.name}</h2>
                            <p className="text-[13px] font-medium text-slate-500 mt-0.5 truncate">{detailCompany.area || "Subsidiary"}</p>
                          </div>
                        </div>
                        <span className="text-[12px] font-semibold text-blue-600 bg-blue-50 border border-blue-100 rounded-full px-3 py-1 shrink-0 max-w-[40%] truncate">{detailType}</span>
                      </div>

                      {/* key figures */}
                      <div className="grid grid-cols-3 gap-3 sm:gap-4 px-6 sm:px-8 shrink-0">
                        {[
                          { label: "Personnel", value: <CountUp value={detailPersonnel} duration={1} /> },
                          { label: "Operations", value: <CountUp value={detailOperations} duration={1} /> },
                          { label: "Payroll", value: <CountUp value={detailPayroll} prefix="₹" duration={1.2} /> },
                        ].map((s) => (
                          <div key={s.label} className="rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3.5 min-w-0 h-[74px]">
                            <p className="text-[12px] font-medium text-slate-400">{s.label}</p>
                            <p className="text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums mt-0.5 truncate">{s.value}</p>
                          </div>
                        ))}
                      </div>

                      {/* contact strip */}
                      <div className="grid sm:grid-cols-3 gap-4 px-6 sm:px-8 py-6 shrink-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-full bg-slate-50 border border-slate-100 text-slate-400 flex items-center justify-center shrink-0"><UserRound className="h-4 w-4" /></div>
                          <div className="min-w-0"><p className="text-[12px] font-medium text-slate-400">Director</p><p className="text-[13px] font-bold text-slate-800 truncate">{detailCompany.head_name || "Unassigned"}</p></div>
                        </div>
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-full bg-slate-50 border border-slate-100 text-slate-400 flex items-center justify-center shrink-0"><Phone className="h-4 w-4" /></div>
                          <div className="min-w-0"><p className="text-[12px] font-medium text-slate-400">Phone</p><p className="text-[13px] font-bold text-slate-800 truncate">{detailCompany.phone || "--"}</p></div>
                        </div>
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-full bg-slate-50 border border-slate-100 text-slate-400 flex items-center justify-center shrink-0"><Wallet className="h-4 w-4" /></div>
                          <div className="min-w-0"><p className="text-[12px] font-medium text-slate-400">Head finance access</p><p className="text-[13px] font-bold text-slate-800">{detailCompany.allow_head_finance === false ? "Off" : "On"}</p></div>
                        </div>
                      </div>

                      {/* live content: recent projects + team (fixed slots, internal scroll) */}
                      <div className="flex-1 min-h-0 grid md:grid-cols-2 md:grid-rows-1 gap-px bg-slate-100 border-t border-slate-100">
                        <div className="bg-white px-6 sm:px-8 py-5 flex flex-col min-h-0 h-[230px] md:h-auto">
                          <div className="flex items-baseline justify-between mb-3 shrink-0">
                            <h3 className="text-[14px] font-bold text-slate-900">Recent projects</h3>
                            <span className="text-[12px] font-medium text-slate-400">{detailProjects.length}</span>
                          </div>
                          {detailProjects.length === 0 ? (
                            <p className="text-[13px] text-slate-400">No projects yet.</p>
                          ) : (
                            <ul className={`space-y-3 flex-1 min-h-0 overflow-y-auto ${hideScroll}`}>
                              {detailProjects.map((p) => (
                                <li key={p.id} className="flex items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-[13px] font-semibold text-slate-800 truncate">{p.name}</p>
                                    <p className="text-[12px] text-slate-400">{new Date(p.created_at).toLocaleDateString()}</p>
                                  </div>
                                  <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${statusTone(p.status)}`}>{p.status || "Active"}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="bg-white px-6 sm:px-8 py-5 flex flex-col min-h-0 h-[230px] md:h-auto">
                          <div className="flex items-baseline justify-between mb-3 shrink-0">
                            <h3 className="text-[14px] font-bold text-slate-900">Team</h3>
                            <span className="text-[12px] font-medium text-slate-400">{detailTeam.length}</span>
                          </div>
                          {detailTeam.length === 0 ? (
                            <p className="text-[13px] text-slate-400">No team members assigned.</p>
                          ) : (
                            <ul className={`space-y-3 flex-1 min-h-0 overflow-y-auto ${hideScroll}`}>
                              {detailTeam.map((m) => (
                                <li key={m.id} className="flex items-center gap-3 min-w-0">
                                  <MemberAvatar person={m} size={36} />
                                  <p className="text-[13px] font-semibold text-slate-800 truncate">{m.name}</p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>

                      {/* actions, pinned to the bottom edge */}
                      <div className="flex flex-wrap items-center gap-3 px-6 sm:px-8 py-4 border-t border-slate-100 bg-slate-50/60 shrink-0">
                        <button onClick={() => handleEnterWorkspace(detailCompany)} className={`${gradientBtn} group h-11 px-6 rounded-full text-[13px]`}>
                          Enter workspace <LogIn className="h-4 w-4 ml-2 group-hover:translate-x-1 transition-transform" />
                        </button>
                        <button onClick={() => openEditCompany(detailCompany)} className={`${outlineBtn} h-11 px-5 rounded-full text-[13px]`}>
                          <Edit3 className="h-4 w-4 mr-2 text-slate-400" /> Edit data
                        </button>
                        {detailCompany.website_url && (
                          <a href={detailCompany.website_url.startsWith("http") ? detailCompany.website_url : `https://${detailCompany.website_url}`} target="_blank" rel="noopener noreferrer" className="ml-auto text-[13px] font-semibold text-slate-500 hover:text-blue-700 inline-flex items-center transition">
                            <Globe className="h-4 w-4 mr-2" /> Website
                          </a>
                        )}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                ) : (
                  <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center p-8">
                    <Building2 className="h-10 w-10 text-slate-300 mb-3" />
                    <p className="text-sm font-medium text-slate-500">Select a company to see its profile.</p>
                  </div>
                )}
              </section>
            </motion.div>
          ) : (
            /* ---------- USER & HEAD ---------- */
            <motion.div key="user-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <div className="flex items-baseline justify-between mb-4 px-1">
                <h2 className="text-lg font-bold text-slate-900 tracking-tight">My active projects</h2>
                {myProjects.length > 0 && <p className="text-[13px] font-medium text-slate-400">{myProjects.length} assigned</p>}
              </div>

              {myProjects.length === 0 ? (
                <div className="p-10 bg-white rounded-3xl border border-dashed border-slate-300 text-center">
                  <Briefcase className="h-9 w-9 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-slate-500">No active projects assigned to you.</p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myProjects.map((project) => (
                    <article key={project.id} className="bg-white border border-slate-200 rounded-3xl overflow-hidden flex flex-col">
                      <div className="h-1.5 bg-gradient-to-r from-blue-900 to-indigo-800" />
                      <div className="p-5 sm:p-6 flex-1 flex flex-col">
                        <span className="self-start text-[11px] font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100">{project.status || "Active"}</span>
                        <h3 className="text-lg font-bold text-slate-900 tracking-tight leading-snug mt-3">{project.name}</h3>
                        <p className="text-[13px] text-slate-500 leading-relaxed line-clamp-3 mt-2 flex-1">{project.description || "No description provided."}</p>
                        <p className="text-[12px] font-medium text-slate-400 mt-5 pt-4 border-t border-slate-100">Started {new Date(project.created_at).toLocaleDateString()}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ================================================================ */}
      {/*  ACTIVITY PULSE — filter rail + grouped feed                      */}
      {/* ================================================================ */}
      <Dialog open={isActivityModalOpen} onClose={() => setIsActivityModalOpen(false)} maxW="max-w-4xl">
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <Activity className="h-5 w-5 text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">Activity pulse</h3>
              <p className="text-[12px] font-medium text-slate-500">Real-time audit trail</p>
            </div>
          </div>
          <CloseBtn onClick={() => setIsActivityModalOpen(false)} />
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          <nav className="md:w-56 shrink-0 p-3 sm:p-4 border-b md:border-b-0 md:border-r border-slate-100 bg-slate-50/60 flex md:flex-col gap-1.5 overflow-x-auto">
            {feedTypes.map((t) => {
              const count = t === "All" ? pulseFeed.length : pulseFeed.filter((i) => i.type === t).length;
              const on = activityTypeFilter === t;
              return (
                <button key={t} onClick={() => setActivityTypeFilter(t)} className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap transition ${on ? "bg-blue-900 text-white" : "text-slate-600 hover:bg-white"}`}>
                  <span>{t === "All" ? "Everything" : t === "Announcement" ? "Announcements" : `${t}s`}</span>
                  <span className={`text-[11px] tabular-nums ${on ? "text-blue-200" : "text-slate-400"}`}>{count}</span>
                </button>
              );
            })}
            {isAdmin && !activeWorkspace && (
              <select value={activityFilterCompanyId} onChange={(e) => setActivityFilterCompanyId(e.target.value)} className={`${fieldCls} md:mt-3 h-10 text-[12px] font-semibold cursor-pointer min-w-[170px]`}>
                <option value="all">All companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id.toString()}>{c.name}</option>
                ))}
              </select>
            )}
          </nav>

          <div className={`flex-1 overflow-y-auto px-4 sm:px-7 py-5 ${hideScroll}`}>
            {feedDays.length === 0 ? (
              <p className="text-[13px] text-slate-400 py-10 text-center">No recent activity yet. New projects, payouts and announcements will show up here.</p>
            ) : (
              feedDays.map((group) => (
                <div key={group.day} className="mb-7 last:mb-0">
                  <p className="text-[13px] font-bold text-slate-900 mb-2 sticky top-0 bg-white py-1">{group.day}</p>
                  <ul className="divide-y divide-slate-100">
                    {group.items.map((item) => {
                      const st = typeStyles[item.type];
                      return (
                        <li key={item.id} className="flex gap-3 sm:gap-4 py-3.5">
                          <div className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${st.tone}`}><st.icon className="h-4 w-4" /></div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] sm:text-[14px] font-bold text-slate-800 leading-snug">{item.title}</p>
                            <p className="text-[12px] sm:text-[13px] text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                            <p className="text-[12px] text-slate-400 mt-1.5">{item.companyName}</p>
                          </div>
                          <p className="text-[12px] font-medium text-slate-400 tabular-nums shrink-0">{new Date(item.date).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>
        </div>
      </Dialog>

      {/* ================================================================ */}
      {/*  ANNOUNCEMENTS — composer + live list side by side                */}
      {/* ================================================================ */}
      <Dialog open={isAnnouncementModalOpen} onClose={() => setIsAnnouncementModalOpen(false)} maxW="max-w-4xl">
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <Megaphone className="h-5 w-5 text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">Announcements</h3>
              <p className="text-[12px] font-medium text-slate-500">Broadcast an update to your teams</p>
            </div>
          </div>
          <CloseBtn onClick={() => setIsAnnouncementModalOpen(false)} />
        </div>

        <div className={`flex-1 min-h-0 overflow-y-auto md:overflow-hidden grid md:grid-cols-2 ${hideScroll}`}>
          <div className="p-5 sm:p-7 space-y-4 md:overflow-y-auto">
            <Field label="Target audience">
              <select value={announcementForm.company_id} onChange={(e) => setAnnouncementForm({ ...announcementForm, company_id: e.target.value })} className={`${fieldCls} cursor-pointer`}>
                {isAdmin && <option value="all">General (all companies)</option>}
                {announcementCompanies.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Headline">
              <input type="text" value={announcementForm.title} onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })} className={fieldCls} placeholder="Important update..." />
            </Field>
            <Field label="Message">
              <textarea value={announcementForm.content} onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })} placeholder="Provide the details..." className="w-full h-32 rounded-lg border border-slate-200 bg-white p-3.5 text-[13px] font-medium outline-none transition resize-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
            </Field>
            <button onClick={handlePostAnnouncement} disabled={isSavingAnnouncement} className={`${gradientBtn} w-full h-12 rounded-xl text-[13px]`}>
              {isSavingAnnouncement ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Broadcasting...</> : "Broadcast announcement"}
            </button>
          </div>

          <div className="p-5 sm:p-7 bg-slate-50/60 border-t md:border-t-0 md:border-l border-slate-100 md:overflow-y-auto">
            <div className="flex items-baseline justify-between mb-3">
              <h4 className="text-[14px] font-bold text-slate-900">Active broadcasts</h4>
              <span className="text-[12px] font-medium text-slate-400">{manageableAnnouncements.length}</span>
            </div>
            <div className="space-y-2.5">
              {manageableAnnouncements.length === 0 && <p className="text-[13px] text-slate-400">No active announcements. Broadcast one from the form.</p>}
              {manageableAnnouncements.map((ann) => (
                <div key={ann.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-slate-900">{ann.title}</p>
                    <p className="text-[12px] text-slate-600 mt-1 leading-relaxed">{ann.content}</p>
                    <p className="text-[11px] text-slate-400 mt-2">
                      {ann.company_id ? companies.find((c) => c.id === ann.company_id)?.name || "Specific" : "General"} · {new Date(ann.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <button onClick={() => handleDeleteAnnouncement(ann.id)} aria-label="Delete announcement" className="text-rose-500 hover:bg-rose-50 p-2 rounded-lg transition shrink-0">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Dialog>

      {/* ================================================================ */}
      {/*  COMPANY FORM — identity column + details column                  */}
      {/* ================================================================ */}
      <Dialog open={isCompanyModalOpen} onClose={() => setIsCompanyModalOpen(false)} maxW="max-w-3xl">
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-100 shrink-0">
          <h3 className="text-base font-bold text-slate-900 tracking-tight">{companyModalMode === "add" ? "Add company" : "Edit details"}</h3>
          <CloseBtn onClick={() => setIsCompanyModalOpen(false)} />
        </div>

        <div className={`flex-1 min-h-0 overflow-y-auto md:overflow-hidden flex flex-col md:flex-row ${hideScroll}`}>
          {/* identity */}
          <div className="md:w-64 shrink-0 p-5 sm:p-7 bg-slate-50/60 border-b md:border-b-0 md:border-r border-slate-100 flex flex-col items-center gap-4">
            <input type="file" accept="image/*" ref={fileInputRef} onChange={handleLogoSelect} className="hidden" />
            <div className="h-28 w-28 rounded-3xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shadow-sm">
              {displayLogo ? <img src={displayLogo} alt="Logo" className="h-full w-full object-contain p-3" /> : <Building2 className="h-10 w-10 text-slate-300" />}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => fileInputRef.current?.click()} className={`${outlineBtn} h-9 px-3.5 rounded-full text-[12px]`}>
                <ImagePlus className="h-3.5 w-3.5 mr-1.5 text-slate-400" /> {displayLogo ? "Replace" : "Upload logo"}
              </button>
              {displayLogo && (
                <button type="button" onClick={handleRemoveLogo} aria-label="Remove logo" className="h-9 w-9 rounded-full border border-rose-200 text-rose-600 bg-white hover:bg-rose-50 flex items-center justify-center transition">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="w-full">
              <Field label="Company name">
                <input type="text" value={companyFormData.name} onChange={(e) => setCompanyFormData({ ...companyFormData, name: e.target.value })} className={`${fieldCls} font-bold`} />
              </Field>
            </div>
          </div>

          {/* details */}
          <div className={`flex-1 p-5 sm:p-7 space-y-5 md:overflow-y-auto ${hideScroll}`}>
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <Layers className="h-4 w-4 text-blue-600" />
                <span className="text-[13px] font-bold text-slate-900">Workspace architecture</span>
              </div>
              <p className="text-[12px] text-slate-500 mb-3">Defines the custom UI and operational workflow for this subsidiary.</p>
              <select
                value={showCustomTypeInput ? "ADD_NEW" : companyFormData.business_type}
                onChange={(e) => {
                  if (e.target.value === "ADD_NEW") {
                    setShowCustomTypeInput(true);
                  } else {
                    setShowCustomTypeInput(false);
                    setCompanyFormData({ ...companyFormData, business_type: e.target.value });
                  }
                }}
                className={`${fieldCls} font-bold cursor-pointer`}
              >
                {businessTypes.map((type) => (
                  <option key={type.slug} value={type.slug}>{type.label}</option>
                ))}
                <option value="ADD_NEW" className="font-bold text-blue-600">+ Add custom framework...</option>
              </select>
              <AnimatePresence>
                {showCustomTypeInput && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <input type="text" placeholder="e.g., Real Estate Agency" value={customTypeLabel} onChange={(e) => setCustomTypeLabel(e.target.value)} autoFocus className="mt-3 w-full h-11 rounded-lg border border-blue-300 bg-blue-50 px-3.5 text-[13px] font-bold text-blue-900 outline-none focus:border-blue-500 placeholder:font-medium" />
                    <p className="text-[12px] font-medium text-slate-400 mt-2">This will be permanently added to the global architecture list.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {companyFormData.business_type !== "parent" && (
              <>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Industry"><input type="text" value={companyFormData.area} onChange={(e) => setCompanyFormData({ ...companyFormData, area: e.target.value })} className={fieldCls} /></Field>
                  <Field label="Director"><input type="text" value={companyFormData.head_name} onChange={(e) => setCompanyFormData({ ...companyFormData, head_name: e.target.value })} className={fieldCls} /></Field>
                  <Field label="Phone"><input type="text" value={companyFormData.phone} onChange={(e) => setCompanyFormData({ ...companyFormData, phone: e.target.value })} className={fieldCls} /></Field>
                  <Field label="Website URL"><input type="url" value={companyFormData.website_url} onChange={(e) => setCompanyFormData({ ...companyFormData, website_url: e.target.value })} className={fieldCls} /></Field>
                </div>

                <label className="flex items-center justify-between gap-4 p-4 border border-slate-200 rounded-2xl cursor-pointer hover:bg-slate-50 transition">
                  <div>
                    <p className="text-[13px] font-bold text-slate-800">Financial access for head</p>
                    <p className="text-[12px] text-slate-500 mt-0.5">When on, the head can view invoices, customer finances, and ledgers.</p>
                  </div>
                  <div className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${companyFormData.allow_head_finance ? "bg-blue-600" : "bg-slate-300"}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${companyFormData.allow_head_finance ? "translate-x-6" : "translate-x-1"}`} />
                  </div>
                  <input type="checkbox" className="hidden" checked={companyFormData.allow_head_finance} onChange={(e) => setCompanyFormData({ ...companyFormData, allow_head_finance: e.target.checked })} />
                </label>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 px-5 sm:px-7 py-4 border-t border-slate-100 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {companyModalMode === "edit" && (
            <button onClick={handleDeleteCompany} disabled={saveStatus !== "idle"} className="h-11 px-4 rounded-xl border border-rose-200 text-rose-600 bg-white hover:bg-rose-50 text-[13px] font-bold flex items-center transition mr-auto">
              <Trash2 className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Delete company</span>
            </button>
          )}
          <div className="flex gap-3 ml-auto">
            <button type="button" onClick={() => setIsCompanyModalOpen(false)} className={`${outlineBtn} h-11 px-5 rounded-xl text-[13px]`}>Cancel</button>
            <button type="button" onClick={handleSaveCompany} disabled={saveStatus !== "idle"} className={`${gradientBtn} h-11 px-6 rounded-xl text-[13px] min-w-[130px]`}>
              {saveStatus === "compressing" && <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Compressing...</>}
              {saveStatus === "uploading" && <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Uploading...</>}
              {saveStatus === "saving" && <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>}
              {saveStatus === "idle" && "Save record"}
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
}