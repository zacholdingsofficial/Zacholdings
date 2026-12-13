import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "../../supabase";
import { CheckCircle2, Loader2, Building2, UserCircle, ShieldCheck, Download, AlertTriangle } from "lucide-react";

// --- INLINE SIGNATURE PAD COMPONENT ---
function SignaturePad({ onChange, initialValue }: { onChange: (dataUrl: string | null) => void, initialValue: string | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && initialValue) {
      const ctx = canvas.getContext('2d');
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
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoordinates(canvas, e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setIsDrawing(true);
  };

  const draw = (e: any) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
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
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      onChange(null);
    }
  };

  return (
    <div className="space-y-3 w-full">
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
        <p className="text-[11px] text-slate-400">Draw your signature inside the box</p>
        <button type="button" onClick={clear} className="text-[12px] font-bold text-rose-500 hover:text-rose-700 transition-colors">Clear</button>
      </div>
    </div>
  );
}

export default function SignAgreementPage() {
  const { id } = useParams();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [agreement, setAgreement] = useState<any>(null);
  
  const [clientSignatureData, setClientSignatureData] = useState<string | null>(null);
  const [isAgreed, setIsAgreed] = useState(false);
  const [isSigning, setIsSigning] = useState(false);

  const documentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchAgreement = async () => {
      if (!id) return;
      try {
        const { data, error: fetchError } = await supabase
          .from('client_agreements')
          .select('*, companies(*), customers(*)')
          .eq('id', id)
          .single();

        if (fetchError) throw fetchError;
        if (!data) throw new Error("Agreement not found.");
        
        setAgreement(data);
      } catch (err: any) {
        setError("This agreement link is invalid, expired, or does not exist.");
      } finally {
        setLoading(false);
      }
    };

    fetchAgreement();
  }, [id]);

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientSignatureData || !isAgreed) return;
    setIsSigning(true);

    try {
      const { error: updateError } = await supabase
        .from('client_agreements')
        .update({
          status: 'signed',
          client_signature: clientSignatureData,
          signed_at: new Date().toISOString()
        })
        .eq('id', id);

      if (updateError) throw updateError;
      
      setAgreement({
        ...agreement,
        status: 'signed',
        client_signature: clientSignatureData,
        signed_at: new Date().toISOString()
      });
    } catch (err: any) {
      alert("Failed to sign: " + err.message);
    } finally {
      setIsSigning(false);
    }
  };

  const downloadPDF = () => {
    if (!documentRef.current) return;
    const printWindow = window.open('', '', 'width=800,height=900');
    if (!printWindow) return alert("Please allow pop-ups to download the PDF.");
    
    printWindow.document.write(`
      <html>
        <head>
          <title>${agreement.title}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; line-height: 1.6; padding: 40px; max-width: 800px; margin: 0 auto; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
            h1 { font-size: 24px; text-align: center; margin-bottom: 20px; text-transform: uppercase; letter-spacing: 1px; }
            .clause { margin-bottom: 20px; }
            .clause h3 { font-size: 15px; margin: 0 0 5px 0; }
            .clause p { font-size: 14px; margin: 0; text-align: justify; }
            
            /* Print Layout Fixes */
            .print-header-layout { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #f1f5f9; padding-bottom: 2rem; margin-bottom: 2rem; }
            .print-logo-box { height: 64px; width: 128px; display: flex; align-items: center; }
            .print-logo-left { justify-content: flex-start; }
            .print-logo-center { justify-content: center; }
            .print-logo-right { justify-content: flex-end; }
            .print-img-left { height: 100%; width: 100%; object-fit: contain; object-position: left; }
            .print-img-center { height: 100%; width: 100%; object-fit: contain; object-position: center; }
            .print-img-right { height: 100%; width: 100%; object-fit: contain; object-position: right; }

            /* Signature Blocks layout fixes for print rendering */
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
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#F8F9FC] flex flex-col items-center justify-center p-4">
        <Loader2 className="h-10 w-10 text-blue-900 animate-spin mb-4" />
        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Loading Secure Document...</p>
      </div>
    );
  }

  if (error || !agreement) {
    return (
      <div className="min-h-[100dvh] bg-[#F8F9FC] flex items-center justify-center p-4">
        <div className="bg-white p-8 sm:p-10 rounded-[2rem] border border-slate-200 shadow-xl max-w-md w-full text-center">
          <AlertTriangle className="h-12 w-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Document Unavailable</h2>
          <p className="text-sm text-slate-500 leading-relaxed">{error}</p>
        </div>
      </div>
    );
  }

  const payload = JSON.parse(agreement.content || '{}');
  const headerData = payload.header || { showMaster: false, showCompany: false, showClient: false };
  const clausesData = payload.clauses || [];
  const companySig = payload.companySignature;
  const isSigned = agreement.status === 'signed';

  // Calculate which logos actually have images to render
  const hasClientLogo = !!agreement.customers?.profile_image_url;
  const hasSubLogo = !!agreement.companies?.logo_url;
  const showClientSection = headerData.showClient && hasClientLogo;
  const showSubSection = headerData.showCompany && hasSubLogo;

  return (
    <div className="min-h-[100dvh] bg-slate-100/80 font-sans py-10 px-4 sm:px-6">
      
      {/* Top Bar for Client UI */}
      <div className="max-w-[850px] mx-auto mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-white rounded-xl shadow-sm border border-slate-200 flex items-center justify-center text-blue-900">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 leading-tight">Secure Document Portal</h2>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Zac Holdings Legal Engine</p>
          </div>
        </div>

        {isSigned && (
          <button onClick={downloadPDF} className="bg-white border border-slate-200 text-slate-700 hover:text-blue-700 hover:border-blue-200 shadow-sm px-4 py-2 rounded-xl text-[13px] font-bold flex items-center gap-2 transition-colors">
            <Download className="h-4 w-4" /> Download Executed PDF
          </button>
        )}
      </div>

      <div className="max-w-[850px] mx-auto flex flex-col lg:flex-row gap-6 items-start">
        
        {/* EXACT DOCUMENT PREVIEW */}
        <div className="flex-1 w-full bg-white shadow-xl shadow-slate-200/40 rounded-sm border border-slate-200 p-8 sm:p-14 min-h-[1000px] flex flex-col">
          <div ref={documentRef}>
            
            {/* Header Logos */}
            <div className="print-header-layout flex items-center justify-between border-b-2 border-slate-100 pb-8 mb-8 shrink-0">
              {headerData.showMaster && (
                <div className="print-logo-box print-logo-left h-16 w-32 flex items-center justify-start">
                  <img src="/logo.png" className="print-img-left h-full w-full object-contain object-left" alt="Master Logo" />
                </div>
              )}
              {showSubSection && (
                <div className={`print-logo-box ${!showClientSection ? 'print-logo-right justify-end' : 'print-logo-center justify-center'} h-16 w-32 flex items-center`}>
                  <img src={agreement.companies.logo_url} className={`print-img-${!showClientSection ? 'right object-right' : 'center object-center'} h-full w-full object-contain`} alt="Company" />
                </div>
              )}
              {showClientSection && (
                <div className="print-logo-box print-logo-right h-16 w-32 flex items-center justify-end">
                  <img src={agreement.customers.profile_image_url} className="print-img-right h-full w-full object-contain object-right" alt="Client" />
                </div>
              )}
            </div>

            {/* Title & Preamble */}
            <h1 className="text-2xl font-bold text-center text-slate-900 mb-6 uppercase tracking-wide shrink-0">
              {agreement.title.split(' - ')[0]}
            </h1>

            <div className="text-[14px] text-slate-700 leading-relaxed mb-8 text-justify shrink-0">
              This Agreement is entered into on <strong>{new Date(agreement.created_at).toLocaleDateString()}</strong>, by and between <strong>{agreement.companies?.name || 'Company'}</strong> ("Company") and <strong>{agreement.customers?.name || 'Client'}</strong> ("Client").
            </div>

            {/* Clauses */}
            <div className="space-y-6 flex-1">
              {clausesData.map((clause: any) => (
                <div key={clause.id} className="clause">
                  <h3 className="text-[15px] font-bold text-slate-900 mb-1">{clause.title}</h3>
                  <p className="text-[14px] text-slate-700 leading-relaxed text-justify">{clause.text}</p>
                </div>
              ))}
            </div>

            {/* SIGNATURE BLOCKS */}
            <div className="print-sig-block mt-20 flex justify-between items-end pb-4 shrink-0">
              <div className="print-sig-col flex flex-col items-center">
                {companySig ? (
                  <img src={companySig} className="print-sig-img h-16 w-32 object-contain mb-2" alt="Company Sig" />
                ) : (
                  <div className="print-sig-space h-16 mb-2"></div>
                )}
                <div className="print-sig-line border-t border-slate-400 w-40 sm:w-56 pt-2 text-[12px] text-slate-500 font-medium text-center whitespace-nowrap">
                  <strong>For {agreement.companies?.name || 'Company'}</strong><br/>
                  Authorized Representative
                </div>
              </div>
              
              <div className="print-sig-col flex flex-col items-center">
                {isSigned && agreement.client_signature ? (
                  <img src={agreement.client_signature} className="print-sig-img h-16 w-32 object-contain mb-2" alt="Client Sig" />
                ) : (
                  <div className="print-sig-space h-16 mb-2"></div>
                )}
                <div className="print-sig-line border-t border-slate-400 w-40 sm:w-56 pt-2 text-[12px] text-slate-500 font-medium text-center whitespace-nowrap">
                  <strong>For {agreement.customers?.name || 'Client'}</strong><br/>
                  Authorized Signature
                </div>
                {isSigned && (
                  <div className="timestamp text-[10px] text-slate-400 mt-2">
                    Digitally Signed: {new Date(agreement.signed_at).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
            
          </div>
        </div>

        {/* SIGNATURE PANEL (Sticky on Desktop) */}
        <div className="w-full lg:w-[400px] shrink-0 sticky top-10">
          {isSigned ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-[2rem] p-8 text-center shadow-lg shadow-emerald-900/5">
              <div className="h-16 w-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold text-emerald-900 mb-2">Agreement Executed</h3>
              <p className="text-[13px] text-emerald-700 mb-6 leading-relaxed">This document has been legally signed and locked. A copy has been saved to your respective records.</p>
              
              <div className="bg-white rounded-xl p-4 text-center border border-emerald-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Signed By</p>
                <img src={agreement.client_signature} className="h-12 object-contain mx-auto mb-3" alt="Client Sig" />
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Timestamp</p>
                <p className="text-sm font-medium text-slate-700">{new Date(agreement.signed_at).toLocaleString()}</p>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-[2rem] p-8 shadow-xl shadow-slate-200/50">
              <h3 className="text-lg font-bold text-slate-900 mb-2">Digital Signature</h3>
              <p className="text-[13px] text-slate-500 mb-6 leading-relaxed">Please review the document carefully. Drawing your signature below acts as a legally binding electronic signature.</p>
              
              <form onSubmit={handleSign} className="space-y-5">
                
                <SignaturePad onChange={setClientSignatureData} initialValue={clientSignatureData} />

                <label className="flex items-start gap-3 cursor-pointer group">
                  <div className="relative mt-0.5 shrink-0">
                    <input 
                      type="checkbox" 
                      required 
                      checked={isAgreed} 
                      onChange={e => setIsAgreed(e.target.checked)} 
                      className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer transition-all" 
                    />
                  </div>
                  <span className="text-[12px] text-slate-600 leading-relaxed group-hover:text-slate-900 transition-colors select-none">
                    I agree to be legally bound by this document and consent to electronic signatures.
                  </span>
                </label>

                <button 
                  type="submit" 
                  disabled={!clientSignatureData || !isAgreed || isSigning} 
                  className="w-full h-14 bg-slate-900 text-white rounded-xl font-bold text-[14px] flex items-center justify-center shadow-lg hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all mt-4"
                >
                  {isSigning ? <Loader2 className="h-5 w-5 animate-spin" /> : "Sign & Accept Document"}
                </button>
              </form>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}