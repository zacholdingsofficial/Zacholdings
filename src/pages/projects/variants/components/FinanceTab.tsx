import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, ChevronDown, Edit2, Trash2, Plus } from "lucide-react";

export default function FinanceTab({
  formData,
  selectedProject,
  invoices,
  grossMargin,
  marginPercent,
  totalCosts,
  totalAllocations,
  totalOpEx,
  hasAllocationChanges,
  handleSaveAllocations,
  isSaving,
  allocationsForm,
  setAllocationsForm,
  getAvatar,
  paymentForm,
  setPaymentForm,
  salaryPayments,
  handleRecordProjectPayment,
  expandedFinanceEmpId,
  setExpandedFinanceEmpId,
  editingPaymentId,
  setEditingPaymentId,
  editPaymentForm,
  setEditPaymentForm,
  handleUpdateProjectPayment,
  handleDeleteProjectPayment
}: any) {

  // Calculate the real-time max limits for the selected employee to power the input guardrails
  let selectedEmpRemaining = 0;
  let selectedEmpMaxAllowed = 0;
  if (paymentForm.employee_id) {
    const empId = parseInt(paymentForm.employee_id);
    const alloc = allocationsForm[empId] || { allocated: 0, incentive: 0 };
    selectedEmpMaxAllowed = Number(alloc.allocated) + Number(alloc.incentive);
    
    const existingPayments = salaryPayments.filter((sp: any) => sp.project_id?.toString() === selectedProject?.id?.toString() && sp.employee_id?.toString() === empId.toString());
    const alreadyPaid = existingPayments.reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0);
    
    selectedEmpRemaining = Math.max(0, selectedEmpMaxAllowed - alreadyPaid);
  }

  // Determine if the form is fully valid to trigger the button animation
  const isPaymentReady = paymentForm.employee_id && paymentForm.amount > 0;

  return (
    <div className="w-full flex flex-col h-full gap-8 max-w-5xl mx-auto">
      {formData.milestones?.completed?.client_approved && invoices.filter((i:any) => i.project_id === selectedProject?.id && i.status === 'Paid').length > 0 && (
         <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 flex items-center gap-4 shadow-sm animate-in fade-in slide-in-from-top-4">
            <div className="h-10 w-10 bg-blue-600 text-white rounded-full flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-blue-900">Milestone Reached: Client Approved</h4>
              <p className="text-xs font-medium text-blue-700 mt-1">The client has approved this project and invoices are cleared. You can disburse the final payment tranches to your team below.</p>
            </div>
         </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-center">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Project Expected Value</h4>
            <p className="text-4xl font-black text-slate-900 tracking-tight">₹{(formData.expected_amount || 0).toLocaleString()}</p>
         </div>
         
         <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-end mb-4">
              <div>
                 <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Profit Margin & Burn</h4>
                 <div className="flex items-center gap-3 mt-2">
                   <span className={`text-2xl font-black ${grossMargin < 0 ? 'text-red-600' : 'text-green-600'}`}>₹{grossMargin.toLocaleString()}</span>
                   <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider border ${grossMargin < 0 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'}`}>{marginPercent}% Margin</span>
                 </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Total Costs (Team + OpEx)</p>
                <p className="text-lg font-bold text-slate-800">₹{totalCosts.toLocaleString()}</p>
              </div>
            </div>
            
            <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex border border-slate-200">
              <div className="h-full bg-blue-600 transition-all" style={{ width: `${formData.expected_amount > 0 ? Math.min((totalAllocations / formData.expected_amount) * 100, 100) : 0}%` }} title="Team Allocations"></div>
              <div className="h-full bg-slate-600 transition-all" style={{ width: `${formData.expected_amount > 0 ? Math.min((totalOpEx / formData.expected_amount) * 100, 100) : 0}%` }} title="Operational Expenses"></div>
            </div>
            <div className="flex gap-4 mt-3 text-[10px] font-bold uppercase tracking-widest text-slate-600">
              <div className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-blue-600"></div> Team (₹{totalAllocations.toLocaleString()})</div>
              <div className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-slate-600"></div> OpEx (₹{totalOpEx.toLocaleString()})</div>
            </div>
         </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
         <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-5 border-b border-slate-100">
            <div>
               <h4 className="text-xl font-bold text-slate-900">Resource Allocation</h4>
               <p className="text-sm text-slate-500 mt-1 font-medium">Set fixed budgets and performance incentives for assigned members.</p>
            </div>
            <button type="button" onClick={handleSaveAllocations} disabled={isSaving || !hasAllocationChanges} className="bg-blue-600 text-white px-6 py-3 rounded-lg text-sm font-semibold disabled:opacity-50 transition-all shadow-md hover:bg-blue-700 w-full sm:w-auto">
               {isSaving ? 'Saving...' : 'Save Allocations'}
            </button>
         </div>
         
         {(formData.assignee_ids || []).length === 0 ? (
            <p className="text-sm text-slate-500 italic text-center py-8 border border-dashed border-slate-300 rounded-xl bg-slate-50">Assign team members in the "Team" tab to establish their budgets.</p>
         ) : (
            <div className="space-y-5">
               {(formData.assignee_ids || []).map((empId: number) => {
                  const emp = getAvatar(empId);
                  const alloc = allocationsForm[empId] || { allocated: 0, incentive: 0 };
                  const total = Number(alloc.allocated) + Number(alloc.incentive);
                  return (
                     <div key={empId} className="flex flex-col md:flex-row md:items-center gap-6 p-5 bg-slate-50 border border-slate-200 rounded-xl shadow-sm">
                        <div className="flex items-center gap-4 w-full md:w-1/3 shrink-0">
                           <div className="h-12 w-12 rounded-full bg-white flex items-center justify-center text-sm font-bold text-slate-600 overflow-hidden ring-1 ring-slate-200 shadow-sm">
                              {emp?.profile_image_url ? <img src={emp.profile_image_url} alt="" className="h-full w-full object-cover"/> : (emp?.name || 'U').charAt(0)}
                           </div>
                           <div>
                              <span className="text-sm font-bold text-slate-900 block truncate">{emp?.name || 'Unknown'}</span>
                              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mt-1">Assigned Resource</span>
                           </div>
                        </div>
                        <div className="flex flex-col sm:flex-row flex-1 items-center gap-5">
                           <div className="flex-1 w-full">
                              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">Base Package</label>
                              <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">₹</span>
                                <input type="number" value={alloc.allocated || ''} onChange={(e) => setAllocationsForm({...allocationsForm, [empId]: { ...alloc, allocated: parseFloat(e.target.value) || 0 }})} className="block w-full h-11 pl-8 pr-3 rounded-lg border-slate-300 text-sm font-semibold text-slate-900 outline-none focus:border-blue-600 border bg-white shadow-sm transition-all" placeholder="0" />
                              </div>
                           </div>
                           <div className="flex-1 w-full">
                              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">Incentive</label>
                              <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">₹</span>
                                <input type="number" value={alloc.incentive || ''} onChange={(e) => setAllocationsForm({...allocationsForm, [empId]: { ...alloc, incentive: parseFloat(e.target.value) || 0 }})} className="block w-full h-11 pl-8 pr-3 rounded-lg border-slate-300 text-sm font-semibold text-slate-900 outline-none focus:border-blue-600 border bg-white shadow-sm transition-all" placeholder="0" />
                              </div>
                           </div>
                           <div className="w-full sm:w-32 sm:text-right pt-4 shrink-0 sm:border-l sm:border-slate-200 sm:pl-5">
                              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Max Cap</label>
                              <span className="text-base font-black text-slate-900">₹{total.toLocaleString()}</span>
                           </div>
                        </div>
                     </div>
                  );
               })}
            </div>
         )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
         <div className="mb-6 pb-5 border-b border-slate-100">
            <h4 className="text-xl font-bold text-slate-900">Disburse Payment</h4>
            <p className="text-sm text-slate-500 mt-1 font-medium">Record outgoing payments against a user's allocation cap.</p>
         </div>
         
         <div className="flex flex-col md:flex-row gap-5 items-start mb-10 bg-slate-50 p-6 rounded-xl border border-slate-200">
            <div className="flex-1 w-full">
               <label className="text-sm font-semibold text-slate-700 block mb-2 whitespace-nowrap">Select Employee</label>
               <select 
                  value={paymentForm.employee_id} 
                  onChange={(e) => {
                    const selectedEmpId = e.target.value;
                    let currentAmount = paymentForm.amount;
                    
                    if (selectedEmpId) {
                      const empId = parseInt(selectedEmpId);
                      const alloc = allocationsForm[empId] || { allocated: 0, incentive: 0 };
                      const maxAllowed = Number(alloc.allocated) + Number(alloc.incentive);
                      const existingPayments = salaryPayments.filter((sp: any) => sp.project_id?.toString() === selectedProject?.id?.toString() && sp.employee_id?.toString() === empId.toString());
                      const alreadyPaid = existingPayments.reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0);
                      const remaining = Math.max(0, maxAllowed - alreadyPaid);
                      
                      if (currentAmount > remaining) currentAmount = remaining;
                    }
                    setPaymentForm({...paymentForm, employee_id: selectedEmpId, amount: currentAmount});
                  }} 
                  className="block w-full h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-900 outline-none bg-white shadow-sm focus:border-blue-600 transition-all"
               >
                  <option value="">-- Choose Member --</option>
                  {(formData.assignee_ids || []).map((id: number) => <option key={id} value={id}>{getAvatar(id)?.name || 'Unknown'}</option>)}
               </select>
            </div>
            
            <div className="w-full md:w-40 shrink-0">
               <label className="text-sm font-semibold text-slate-700 block mb-2 whitespace-nowrap">Amount (₹)</label>
               <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">₹</span>
                  <input 
                    type="number" 
                    value={paymentForm.amount === '' ? '' : paymentForm.amount} 
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                         setPaymentForm({...paymentForm, amount: ''});
                         return;
                      }
                      
                      let numVal = parseFloat(val);
                      if (isNaN(numVal) || numVal < 0) numVal = 0;
                      
                      if (paymentForm.employee_id && numVal > selectedEmpRemaining) {
                         numVal = selectedEmpRemaining;
                      }
                      
                      setPaymentForm({...paymentForm, amount: numVal});
                    }} 
                    disabled={!paymentForm.employee_id || selectedEmpMaxAllowed === 0 || selectedEmpRemaining === 0}
                    className="block w-full h-11 rounded-lg border border-slate-300 pl-8 pr-3 text-sm font-medium text-slate-900 outline-none bg-white shadow-sm focus:border-blue-600 transition-all disabled:opacity-50 disabled:bg-slate-100 disabled:cursor-not-allowed" 
                    placeholder="0" 
                 />
                 
                 {/* Warning Messages are absolute so they don't break the flex alignment */}
                 {paymentForm.employee_id && selectedEmpMaxAllowed === 0 && (
                   <p className="absolute left-0 top-full mt-1.5 text-[9px] text-red-500 font-bold uppercase tracking-wider leading-tight whitespace-nowrap">No allocation set</p>
                 )}
                 {paymentForm.employee_id && selectedEmpMaxAllowed > 0 && selectedEmpRemaining === 0 && (
                   <p className="absolute left-0 top-full mt-1.5 text-[9px] text-emerald-600 font-bold uppercase tracking-wider leading-tight whitespace-nowrap">Allocation paid</p>
                 )}
               </div>
            </div>
            
            <div className="w-full md:w-40 shrink-0">
               <label className="text-sm font-semibold text-slate-700 block mb-2 whitespace-nowrap">Tranche Type</label>
               <select value={paymentForm.payment_type} onChange={(e) => setPaymentForm({...paymentForm, payment_type: e.target.value})} className="block w-full h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-900 outline-none bg-white shadow-sm focus:border-blue-600 transition-all">
                  <option value="Advance">Advance</option>
                  <option value="Standard">Standard</option>
                  <option value="Final">Final</option>
               </select>
            </div>
            
            {/* The Invisible Slot that preserves layout space permanently and perfectly aligns with the inputs using an invisible label */}
            <div className="w-full md:w-12 shrink-0">
               <label className="text-sm block mb-2 invisible">Add</label>
               <div className="relative h-11 w-full">
                  <AnimatePresence>
                     {isPaymentReady && (
                        <motion.div
                           initial={{ opacity: 0, x: 20 }}
                           animate={{ opacity: 1, x: 0 }}
                           exit={{ opacity: 0, x: 20 }}
                           transition={{ duration: 0.2, ease: "easeOut" }}
                           className="absolute inset-0"
                        >
                           <button 
                              type="button" 
                              onClick={handleRecordProjectPayment} 
                              disabled={isSaving} 
                              title="Record Payment"
                              className="w-full h-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center justify-center transition-colors shadow-md disabled:opacity-50"
                           >
                              <Plus className="h-5 w-5" />
                           </button>
                        </motion.div>
                     )}
                  </AnimatePresence>
               </div>
            </div>
         </div>

         <div>
            <h4 className="text-lg font-bold text-slate-900 mb-5">Payment Ledger</h4>
            <div className="space-y-4">
               {(formData.assignee_ids || []).map((empId: number) => {
                  const emp = getAvatar(empId);
                  const empPayments = salaryPayments.filter((sp: any) => sp.project_id?.toString() === selectedProject?.id?.toString() && sp.employee_id?.toString() === empId.toString());
                  const totalPaid = empPayments.reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0);
                  
                  const alloc = allocationsForm[empId] || { allocated: 0, incentive: 0 };
                  const totalAlloc = Number(alloc.allocated) + Number(alloc.incentive);
                  
                  const isExpanded = expandedFinanceEmpId === empId;

                  if (empPayments.length === 0) return null;

                  return (
                     <div key={empId} className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <button type="button" onClick={() => setExpandedFinanceEmpId(isExpanded ? null : empId)} className="w-full flex items-center justify-between p-5 bg-white hover:bg-slate-50 transition-colors">
                           <div className="flex items-center gap-4">
                              <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600 ring-1 ring-slate-200 overflow-hidden shadow-sm">
                                {emp?.profile_image_url ? <img src={emp.profile_image_url} alt="" className="h-full w-full object-cover"/> : (emp?.name || 'U').charAt(0)}
                              </div>
                              <div className="text-left">
                                 <span className="text-sm font-bold text-slate-900 block">{emp?.name || 'Unknown'}</span>
                                 <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1 block">{empPayments.length} Transactions</span>
                              </div>
                           </div>
                           <div className="flex flex-col items-end mr-4">
                              <span className="text-sm font-black text-slate-900">₹{totalPaid.toLocaleString()} Paid</span>
                              <span className={`text-xs font-bold uppercase tracking-wider mt-1 ${totalPaid > totalAlloc ? 'text-red-500' : 'text-slate-500'}`}>of ₹{totalAlloc.toLocaleString()} Cap</span>
                           </div>
                           <ChevronDown className={`h-5 w-5 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                        <AnimatePresence>
                           {isExpanded && (
                              <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden bg-slate-50 border-t border-slate-200">
                                 <div className="p-5 space-y-3">
                                    {empPayments.map((p: any) => {
                                       const isEditingPayment = editingPaymentId === p.id;
                                       
                                       return isEditingPayment ? (
                                          <div key={p.id} className="flex flex-col sm:flex-row gap-3 text-sm p-4 bg-white border border-blue-200 rounded-lg shadow-sm">
                                             <input 
                                                type="number" 
                                                value={editPaymentForm.amount === '' ? '' : editPaymentForm.amount} 
                                                onChange={(e) => {
                                                  const val = e.target.value;
                                                  if (val === '') {
                                                     setEditPaymentForm({...editPaymentForm, amount: ''});
                                                     return;
                                                  }
                                                  
                                                  let numVal = parseFloat(val);
                                                  if (isNaN(numVal) || numVal < 0) numVal = 0;
                                                  
                                                  const existingPaymentsOther = salaryPayments.filter((sp: any) => sp.project_id?.toString() === selectedProject?.id?.toString() && sp.employee_id?.toString() === empId.toString() && sp.id !== p.id);
                                                  const alreadyPaidOther = existingPaymentsOther.reduce((sum: number, pay: any) => sum + parseFloat(pay.amount), 0);
                                                  const remainingForEdit = Math.max(0, totalAlloc - alreadyPaidOther);
                                                  
                                                  if (numVal > remainingForEdit) {
                                                     numVal = remainingForEdit;
                                                  }
                                                  
                                                  setEditPaymentForm({...editPaymentForm, amount: numVal});
                                                }} 
                                                className="w-full sm:w-40 h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 transition-all" 
                                                placeholder="Amount" 
                                             />
                                             <select value={editPaymentForm.payment_type} onChange={(e) => setEditPaymentForm({...editPaymentForm, payment_type: e.target.value})} className="w-full sm:w-40 h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 transition-all">
                                                <option value="Advance">Advance</option>
                                                <option value="Standard">Standard</option>
                                                <option value="Final">Final</option>
                                             </select>
                                             <div className="flex items-center gap-2 sm:ml-auto">
                                                <button type="button" onClick={() => setEditingPaymentId(null)} className="h-10 px-4 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-600 border border-slate-300 bg-white hover:bg-slate-50 transition-colors shadow-sm">Cancel</button>
                                                <button type="button" onClick={() => handleUpdateProjectPayment(p.id, empId)} disabled={isSaving || !editPaymentForm.amount} className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 shadow-md">Save</button>
                                             </div>
                                          </div>
                                       ) : (
                                          <div key={p.id} className="flex items-center justify-between text-sm p-4 bg-white border border-slate-200 rounded-lg shadow-sm group hover:border-slate-300 transition-all">
                                             <div className="flex items-center gap-4">
                                                <span className="font-semibold text-slate-900">{new Date(p.payment_date).toLocaleDateString()}</span>
                                                <span className="text-xs px-3 py-1 bg-slate-100 text-slate-700 font-bold uppercase tracking-wider rounded-md">{p.payment_type}</span>
                                             </div>
                                             <div className="flex items-center gap-2">
                                                <span className="font-bold text-slate-900 mr-3">₹{parseFloat(p.amount).toLocaleString()}</span>
                                                <button type="button" onClick={() => { setEditingPaymentId(p.id); setEditPaymentForm({ amount: parseFloat(p.amount), payment_type: p.payment_type }); }} className="text-slate-400 hover:text-blue-600 transition-colors p-2 opacity-0 group-hover:opacity-100"><Edit2 className="h-4 w-4" /></button>
                                                <button type="button" onClick={() => handleDeleteProjectPayment(p.id)} className="text-slate-400 hover:text-red-600 transition-colors p-2 opacity-0 group-hover:opacity-100"><Trash2 className="h-4 w-4" /></button>
                                             </div>
                                          </div>
                                       );
                                    })}
                                 </div>
                              </motion.div>
                           )}
                        </AnimatePresence>
                     </div>
                  );
               })}
            </div>
         </div>
      </div>
    </div>
  );
}