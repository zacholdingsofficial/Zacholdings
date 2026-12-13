import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabase";
import { useAuthStore } from "../../store/authStore";
import { CheckCircle, ArrowLeft, ShieldCheck, FileText } from "lucide-react";
import { motion, useMotionValue, useSpring, useMotionTemplate } from "framer-motion";

const NOISE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='0.4'/></svg>`;
const NOISE_BG = `data:image/svg+xml,${encodeURIComponent(NOISE_SVG)}`;

const NODE_ANGLES = [15, 80, 140, 205, 265, 330];
const NODE_RADII = [150, 195, 120, 178, 145, 200];
const NODE_SIZES = [5, 4, 6, 4.5, 5, 4];
const NODE_FLOAT_DURATIONS = [5.5, 6.5, 4.8, 6, 5.2, 7];
const NODE_FLOAT_DELAYS = [0, 0.6, 1.1, 0.3, 1.6, 0.9];
const NODE_FLOAT_AMPLITUDES = [7, 5, 8, 6, 7, 5];
const NODES = NODE_ANGLES.map((angle, i) => {
  const rad = (angle * Math.PI) / 180;
  const radius = NODE_RADII[i];
  return {
    x: radius * Math.cos(rad),
    y: radius * Math.sin(rad),
    size: NODE_SIZES[i],
    floatDuration: NODE_FLOAT_DURATIONS[i],
    floatDelay: NODE_FLOAT_DELAYS[i],
    floatAmp: NODE_FLOAT_AMPLITUDES[i],
  };
});

export default function AcceptTermsPage() {
  const navigate = useNavigate();
  const { user, role, signOut } = useAuthStore(); // Added role extraction
  const [isAccepting, setIsAccepting] = useState(false);
  const [error, setError] = useState("");
  const [isChecked, setIsChecked] = useState(false);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Check if leadership
  const isLeadership = role === 'admin' || role === 'head';

  const glowX = useMotionValue(72);
  const glowY = useMotionValue(18);
  const springGlowX = useSpring(glowX, { stiffness: 60, damping: 22 });
  const springGlowY = useSpring(glowY, { stiffness: 60, damping: 22 });
  const spotlightBackground = useMotionTemplate`radial-gradient(560px circle at ${springGlowX}% ${springGlowY}%, rgba(212,175,55,0.08), transparent 62%)`;

  useEffect(() => {
    if (window.matchMedia) {
      setReduceMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  }, []);

  const handlePanelMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    glowX.set(((e.clientX - rect.left) / rect.width) * 100);
    glowY.set(((e.clientY - rect.top) / rect.height) * 100);
  };

  const handleAccept = async () => {
    if (!user?.email || !isChecked) return;
    setIsAccepting(true);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from('employees')
        .update({ terms_accepted_at: new Date().toISOString() })
        .eq('email', user.email);

      if (updateError) throw updateError;
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Failed to accept terms.");
      setIsAccepting(false);
    }
  };

  const handleCancel = async () => {
    await signOut();
    navigate("/login");
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 10) {
      setHasScrolledToBottom(true);
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700;9..144,800&family=Inter:wght@400;500;600;700&display=swap');
        .font-display { font-family: 'Fraunces', Georgia, serif; font-optical-sizing: auto; }
        .font-sans { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
      `}</style>

      <div className="h-[100dvh] w-full flex flex-col md:flex-row font-sans bg-[#F9F9FB] overflow-hidden relative">
        
        {/* LEFT: BRAND PANEL */}
        <div
          onMouseMove={handlePanelMouseMove}
          className="hidden md:flex w-full md:w-1/2 relative flex-col justify-center overflow-hidden px-6 md:px-8 md:pl-24 md:pr-14 lg:pl-32 h-[38dvh] md:h-full shrink-0"
          style={{ background: "linear-gradient(160deg, #FFFFFF 0%, #FAFAFA 55%, #F0F2F5 100%)" }}
        >
          <motion.div
            className="absolute w-[280px] md:w-[440px] h-[280px] md:h-[440px] rounded-full pointer-events-none"
            style={{
              top: "-12%",
              left: "-8%",
              background: "radial-gradient(circle, rgba(212,175,55,0.08), transparent 70%)",
              filter: "blur(70px)",
            }}
            animate={reduceMotion ? undefined : { x: [0, 44, -18, 0], y: [0, -28, 22, 0] }}
            transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute w-[240px] md:w-[380px] h-[240px] md:h-[380px] rounded-full pointer-events-none"
            style={{
              bottom: "-14%",
              right: "2%",
              background: "radial-gradient(circle, rgba(229,193,88,0.06), transparent 70%)",
              filter: "blur(80px)",
            }}
            animate={reduceMotion ? undefined : { x: [0, -30, 26, 0], y: [0, 24, -16, 0] }}
            transition={{ duration: 32, repeat: Infinity, ease: "easeInOut", delay: 3 }}
          />

          <motion.div className="absolute inset-0 pointer-events-none" style={{ background: spotlightBackground }} />

          <div
            className="absolute inset-0 pointer-events-none opacity-[0.03]"
            style={{
              backgroundImage: "linear-gradient(rgba(0,0,0,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.5) 1px, transparent 1px)",
              backgroundSize: "46px 46px",
            }}
          />

          <div
            className="absolute inset-0 pointer-events-none opacity-[0.02] mix-blend-overlay"
            style={{ backgroundImage: `url("${NOISE_BG}")` }}
          />

          <div className="absolute left-5 md:left-7 top-0 bottom-0 w-px bg-black/[0.04] pointer-events-none hidden md:block">
            {Array.from({ length: 40 }).map((_, i) => (
              <span key={i} className="absolute left-0 w-2 h-px bg-black/[0.08]" style={{ top: `${i * 40}px` }} />
            ))}
          </div>

          <motion.svg
            className="absolute -right-12 -bottom-16 md:-right-4 md:-bottom-36 w-[280px] h-[280px] md:w-[560px] md:h-[560px] pointer-events-none opacity-60 md:opacity-100"
            viewBox="0 0 520 520"
            fill="none"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          >
            <circle cx="260" cy="260" r="120" stroke="#D4AF37" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="2 7" />
            <circle cx="260" cy="260" r="160" stroke="#D4AF37" strokeOpacity="0.2" strokeWidth="1" strokeDasharray="2 7" />

            <motion.circle
              cx="260" cy="260" r="204"
              stroke="#D4AF37" strokeWidth="1" strokeOpacity="0.4"
              initial={reduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1], delay: 0.35 }}
            />

            {NODES.map((n, i) => {
              const cx = 260 + n.x;
              const cy = 260 + n.y;
              const lineDelay = 0.7 + i * 0.1;
              return (
                <g key={i}>
                  <motion.line
                    x1="260" y1="260" x2={cx} y2={cy}
                    stroke="#D4AF37" strokeOpacity="0.5" strokeWidth="1"
                    initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.6, delay: lineDelay, ease: [0.65, 0, 0.35, 1] }}
                  />
                  <motion.g
                    initial={reduceMotion ? false : { opacity: 0 }}
                    animate={
                      reduceMotion
                        ? { opacity: 1, y: 0 }
                        : { opacity: 1, y: [0, -n.floatAmp, 0] }
                    }
                    transition={{
                      opacity: { duration: 0.5, delay: lineDelay + 0.2 },
                      y: reduceMotion
                        ? { duration: 0 }
                        : { duration: n.floatDuration, repeat: Infinity, ease: "easeInOut", delay: n.floatDelay + 1 },
                    }}
                  >
                    <circle cx={cx} cy={cy} r={n.size} fill="#D4AF37" />
                    <circle cx={cx} cy={cy} r={n.size + 3} stroke="#D4AF37" strokeOpacity="0.4" strokeWidth="1" />
                  </motion.g>
                </g>
              );
            })}

            {!reduceMotion && [0, 1].map((i) => (
              <motion.circle
                key={i}
                cx="260" cy="260" r="9"
                stroke="#D4AF37" strokeWidth="1"
                initial={{ opacity: 0.5, scale: 0.7 }}
                animate={{ opacity: [0.5, 0], scale: [0.7, 2.6] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeOut", delay: 1.5 + i * 1.6 }}
              />
            ))}
            <circle cx="260" cy="260" r="7" fill="#996515" />
            <circle cx="260" cy="260" r="7" fill="#D4AF37" fillOpacity="0.5" />
          </motion.svg>

          <div className="relative z-10 flex-1 flex flex-col justify-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="max-w-md w-full"
            >
              <div className="mb-2 md:mb-8 relative">
                <img 
                  src="/logo.png" 
                  alt="Zac Holdings Logo" 
                  className="h-9 md:h-16 w-auto max-w-[140px] md:max-w-[200px] object-contain" 
                />
              </div>

              <h1 className="font-display text-[26px] md:text-[3.4rem] leading-[1.1] md:leading-[1.06] text-[#10192B] font-normal tracking-tight mb-2 md:mb-6">
                Welcome to<br className="hidden md:block" /> Zac Holdings
              </h1>

              <div className="w-12 md:w-14 h-px bg-[#D4AF37] mb-3 md:mb-6" />

              <p className="text-[12px] md:text-[15.5px] text-[#171C26]/60 font-normal leading-relaxed max-w-[280px] md:max-w-xs">
                To proceed to your dashboard, please review and accept the enterprise usage agreements.
              </p>
            </motion.div>
          </div>

          <div className="relative z-10 hidden md:flex items-center justify-between pt-6 mt-auto">
            <p className="text-[11.5px] text-[#171C26]/40 font-medium">&copy; {new Date().getFullYear()} Zac Holdings Pvt Ltd</p>
          </div>
        </div>

        {/* RIGHT: TERMS & CONDITIONS CARD */}
        <div className="w-full md:w-1/2 flex flex-col items-center justify-start md:justify-center bg-[#F9F9FB] px-5 pt-8 pb-4 md:p-10 h-full relative z-10">
          <div className="bg-white rounded-[1.5rem] md:rounded-[2rem] shadow-[0_20px_60px_-20px_rgba(0,0,0,0.08)] border border-black/[0.04] w-full max-w-[600px] p-6 sm:p-8 flex flex-col max-h-[90dvh]">
            
            <div className="flex items-center gap-4 mb-5 shrink-0">
              <div className="h-10 w-10 sm:h-12 sm:w-12 bg-black/[0.03] rounded-full flex items-center justify-center text-[#171C26]/70 shadow-sm shrink-0">
                {isLeadership ? <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.75} /> : <FileText className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.75} />}
              </div>
              <div>
                <h2 className="text-[20px] sm:text-[24px] font-display text-[#10192B] tracking-tight leading-none">
                  {isLeadership ? "Executive Access Agreement" : "Terms & Conditions"}
                </h2>
                <p className="text-[12px] sm:text-[13px] text-slate-500 mt-1">Please review the agreement below.</p>
              </div>
            </div>

            {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg font-medium shrink-0">{error}</div>}

            <div 
              onScroll={handleScroll}
              className="bg-[#F7F7F8] border border-black/10 rounded-xl p-5 sm:p-6 overflow-y-auto mb-5 text-[13px] sm:text-[13.5px] text-[#171C26] space-y-5 leading-relaxed flex-1 custom-scrollbar"
            >
              {isLeadership ? (
                <>
                  <p><strong>1. Executive Fiduciary Duty:</strong> As a Director or Administrator within the Zac Holdings enterprise system, you agree to maintain the highest standard of confidentiality regarding all high-level proprietary information, financial analytics, and strategic assets.</p>
                  <p><strong>2. Multi-Subsidiary Access:</strong> Your leadership credentials may grant you visibility across multiple subsidiary workspaces. You must ensure that operational integrity is maintained and data is not improperly cross-pollinated between discrete corporate entities.</p>
                  <p><strong>3. Document & Contract Authority:</strong> You are authorized to generate, review, and legally execute digital agreements on behalf of Zac Holdings and its subsidiaries. You agree to exercise this authority responsibly and in accordance with corporate legal guidelines.</p>
                  <p><strong>4. Intellectual Property:</strong> All system architectures, codebases, legal templates, and corporate assets generated or stored within this platform remain the exclusive intellectual property of Zac Holdings.</p>
                  <p><strong>5. Auditing & Compliance:</strong> Zac Holdings actively monitors administrative actions, document generation, and workspace modifications. We reserve the right to audit these logs to ensure strict compliance with our corporate governance standards.</p>
                </>
              ) : (
                <>
                  <p><strong>1. Confidentiality & Non-Disclosure:</strong> As an authorized operator of the Zac Holdings enterprise system, you agree to maintain strict confidentiality regarding all proprietary information, financial data, client records, and internal communications. This information must not be shared, duplicated, or transmitted outside the organization without explicit administrative authorization.</p>
                  <p><strong>2. Authorized System Use:</strong> Access to this platform is provided solely for legitimate business operations related to your specific role within Zac Holdings and its subsidiaries. Any unauthorized attempt to access restricted modules, manipulate data, or bypass security protocols is strictly prohibited.</p>
                  <p><strong>3. Data Integrity & Accountability:</strong> You are strictly responsible for all actions performed under your account credentials. You must ensure that all data entry, project updates, and financial inputs are accurate and truthful. Sharing your login credentials with any third party or unauthorized personnel is a violation of security policy.</p>
                  <p><strong>4. Intellectual Property:</strong> All designs, architectural renders, codebases, templates, and corporate assets generated or stored within this system remain the exclusive intellectual property of Zac Holdings. You may not claim ownership of or repurpose these assets for personal or external commercial use.</p>
                  <p><strong>5. Termination of Access:</strong> Zac Holdings reserves the right to monitor system usage and may suspend or revoke access privileges at any time, with or without prior notice, if a breach of these terms or any suspicious activity is detected.</p>
                </>
              )}
            </div>

            <div className="flex items-start gap-3 mb-5 shrink-0">
              <div className="relative mt-1 shrink-0">
                <input 
                  type="checkbox" 
                  id="accept-checkbox"
                  checked={isChecked}
                  disabled={!hasScrolledToBottom}
                  onChange={(e) => setIsChecked(e.target.checked)}
                  className="h-5 w-5 rounded border-black/20 text-[#D4AF37] focus:ring-[#D4AF37] cursor-pointer accent-[#D4AF37] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                />
              </div>
              <label 
                htmlFor="accept-checkbox" 
                className={`text-[12.5px] sm:text-[13.5px] cursor-pointer select-none leading-relaxed transition-colors duration-300 ${!hasScrolledToBottom ? "text-slate-400" : "text-slate-700 font-medium"}`}
              >
                I have read, understood, and agree to abide by the Zac Holdings Corporate Terms and Conditions stated above. I acknowledge that my actions within this system are logged and monitored for compliance.
              </label>
            </div>

            <div className="flex flex-col gap-3 shrink-0">
              <button 
                onClick={handleAccept} 
                disabled={!isChecked || isAccepting}
                className={`w-full h-[48px] sm:h-[56px] font-bold rounded-xl md:rounded-2xl flex items-center justify-center text-[14px] sm:text-[14.5px] transition-all duration-300 ${
                  !isChecked 
                    ? "bg-slate-100 text-slate-400 cursor-not-allowed shadow-none border border-slate-200" 
                    : "bg-gradient-to-br from-[#D4AF37] to-[#996515] hover:from-[#E5C158] hover:to-[#B8860B] text-[#0A0A0A] shadow-[0_15px_30px_-12px_rgba(212,175,55,0.3)] border-none"
                }`}
              >
                {isAccepting ? "Authorizing..." : <><CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 mr-2" /> I Accept the Terms & Conditions</>}
              </button>

              <button 
                onClick={handleCancel}
                className="w-full h-11 flex items-center justify-center gap-2 text-[13px] font-medium text-slate-400 hover:text-[#10192B] transition-colors rounded-xl"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Cancel & Return to Login
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}