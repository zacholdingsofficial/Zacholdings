import React from "react";
import { Plus, X, ExternalLink, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function DetailsTab({
  isUserView,
  isAdminView,
  isGlobalAdmin,
  formData,
  setFormData,
  customerType,
  setCustomerType,
  customers,
  availableCustomers,
  newCustomer,
  setNewCustomer,
  companies,
  showFinance,
  selectedProject,
  invoices,
  handleGenerateInvoice,
  isSaving,
  showDescription,
  setShowDescription,
  showResourceForm,
  setShowResourceForm,
  newResource,
  setNewResource,
  RESOURCE_TYPES,
  setCustomAlert
}: any) {
  return (
    <div className="max-w-4xl w-full mx-auto space-y-8">
      {isUserView ? (
         <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 space-y-8 shadow-sm">
           <div>
             <h2 className="text-2xl font-bold text-slate-900">{formData.name}</h2>
             <p className="text-sm text-slate-600 mt-3 leading-relaxed">{formData.description || 'No detailed description provided for this project.'}</p>
           </div>

           <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 border-t border-slate-200">
             <div>
               <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Client</p>
               <p className="text-sm font-medium text-slate-900">{customerType === 'existing' ? customers.find((c: any) => c.id?.toString() === formData.customer_id?.toString())?.name : 'Internal Node'}</p>
             </div>
             <div>
               <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Due Date</p>
               <p className="text-sm font-medium text-slate-900">{formData.due_date ? new Date(formData.due_date).toLocaleDateString() : 'TBD'}</p>
             </div>
             <div>
               <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Priority</p>
               <div className="flex items-center gap-1.5">
                 <div className={`h-2.5 w-2.5 rounded-full ${formData.priority === 'High' ? 'bg-red-500' : formData.priority === 'Medium' ? 'bg-amber-500' : 'bg-slate-400'}`} />
                 <p className="text-sm font-medium text-slate-900">{formData.priority}</p>
               </div>
             </div>
           </div>

           <div className="pt-6 border-t border-slate-200">
              <h4 className="text-sm font-bold text-slate-900 mb-4">Resource Hub</h4>
              {(formData.resource_links || []).length === 0 ? (
                 <p className="text-sm text-slate-500 italic">No resources added.</p>
              ) : (
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                   {(formData.resource_links || []).map((link: any) => {
                      const rType = RESOURCE_TYPES.find((r: any) => r.id === link.type) || RESOURCE_TYPES[4];
                      return (
                        <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-4 p-4 rounded-xl border transition-all hover:shadow-md ${rType.bg}`}>
                           <div className={`h-10 w-10 bg-white rounded-lg flex items-center justify-center shadow-sm ${rType.color}`}>
                              <rType.icon className="h-5 w-5" />
                           </div>
                           <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">{link.title}</p>
                              <p className={`text-xs font-medium uppercase tracking-wider mt-0.5 ${rType.color}`}>{rType.label}</p>
                           </div>
                           <ExternalLink className="h-4 w-4 text-slate-400 shrink-0" />
                        </a>
                      )
                   })}
                 </div>
              )}
           </div>
         </div>
      ) : (
        <>
         <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
           <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-5">
             <div>
                <h4 className="text-base font-bold text-slate-900">Client Integration</h4>
                <p className="text-sm text-slate-500 mt-0.5">Link project to a customer or internal node.</p>
             </div>
             <div className="flex bg-slate-50 rounded-lg p-1 w-full sm:w-auto border border-slate-200">
               <button type="button" onClick={() => setCustomerType('existing')} className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${customerType === 'existing' ? 'bg-white text-blue-700 shadow-sm border border-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>Existing</button>
               <button type="button" onClick={() => setCustomerType('new')} className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${customerType === 'new' ? 'bg-white text-blue-700 shadow-sm border border-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>New</button>
               <button type="button" onClick={() => setCustomerType('in_house')} className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${customerType === 'in_house' ? 'bg-white text-blue-700 shadow-sm border border-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>In-House</button>
             </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <div>
               <label className="block text-sm font-semibold text-slate-700 mb-2">Owning Subsidiary <span className="text-red-500">*</span></label>
               <select value={formData.company_id} onChange={(e) => setFormData({...formData, company_id: e.target.value, customer_id: "", internal_company_id: "", assignee_ids: []})} disabled={!isGlobalAdmin} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 disabled:text-slate-500 bg-white transition-all">
                 <option value="" disabled>Select Company...</option>
                 {companies.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
               </select>
             </div>

             <div>
               {customerType === 'existing' && (
                 <><label className="block text-sm font-semibold text-slate-700 mb-2">Customer / Client <span className="text-red-500">*</span></label>
                 <select value={formData.customer_id} onChange={(e) => setFormData({...formData, customer_id: e.target.value, internal_company_id: ""})} disabled={!formData.company_id} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 disabled:text-slate-500 bg-white transition-all">
                   <option value="">-- Select Client --</option>
                   {availableCustomers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                 </select></>
               )}
               {customerType === 'new' && (
                 <><label className="block text-sm font-semibold text-slate-700 mb-2">New Client <span className="text-red-500">*</span></label>
                 <div className="grid grid-cols-2 gap-3">
                   <input type="text" placeholder="Client Name *" value={newCustomer.name} onChange={e => setNewCustomer({...newCustomer, name: e.target.value})} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 bg-white transition-all" />
                   <input type="text" placeholder="Phone (Optional)" value={newCustomer.phone} onChange={e => setNewCustomer({...newCustomer, phone: e.target.value})} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 bg-white transition-all" />
                 </div></>
               )}
               {customerType === 'in_house' && (
                 <><label className="block text-sm font-semibold text-slate-700 mb-2">Internal Target <span className="text-red-500">*</span></label>
                 <select value={formData.internal_company_id} onChange={(e) => setFormData({...formData, internal_company_id: e.target.value, customer_id: ""})} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 disabled:text-slate-500 bg-blue-50 text-blue-900 transition-all">
                   <option value="">-- Select Subsidiary --</option>
                   {companies.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                 </select></>
               )}
             </div>
           </div>
         </div>

         <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
           <div className="flex flex-col xl:flex-row gap-6 mb-6">
             <div className="flex-1">
               <label className="block text-sm font-semibold text-slate-700 mb-2">Project Name <span className="text-red-500">*</span></label>
               <input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="block w-full h-11 rounded-lg border-slate-200 border px-4 text-sm font-medium focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 bg-white transition-all" />
             </div>
             
             {showFinance && !isUserView && (
               <div className="w-full xl:w-[420px] shrink-0">
                 <label className="block text-sm font-semibold text-slate-700 mb-2">Expected Value (₹)</label>
                 <div className="flex gap-3 items-center">
                   <div className="relative flex-1">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-medium">₹</span>
                      <input type="number" value={formData.expected_amount} onChange={(e) => setFormData({...formData, expected_amount: parseFloat(e.target.value) || 0})} className="block w-full h-11 rounded-lg border-slate-200 border pl-8 pr-4 text-sm font-bold focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-100 bg-slate-50 transition-all" />
                   </div>
                   
                   {/* BULLETPROOF CHECK: Button only shows if it's an existing project AND no invoice has this project's ID */}
                   {selectedProject && Array.isArray(invoices) && !invoices.some((inv: any) => String(inv.project_id) === String(selectedProject.id)) && (
                     <button type="button" onClick={handleGenerateInvoice} disabled={isSaving} className="shrink-0 px-5 h-11 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold transition-all shadow-md flex items-center justify-center">
                         Approve Invoice
                     </button>
                   )}
                 </div>
               </div>
             )}
           </div>

           <div className="mb-6">
             {!showDescription && !formData.description ? (
               <button type="button" onClick={() => setShowDescription(true)} className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors">
                 <Plus className="h-4 w-4" /> Add Project Description
               </button>
             ) : (
               <div className="animate-in fade-in slide-in-from-top-2">
                 <div className="flex items-center justify-between mb-2">
                   <label className="block text-sm font-semibold text-slate-700">Description</label>
                   <button type="button" onClick={() => { setShowDescription(false); setFormData({...formData, description: ""}); }} className="text-slate-400 hover:text-red-500 transition-colors" title="Remove Description">
                     <X className="h-4 w-4" />
                   </button>
                 </div>
                 <textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} className="block w-full h-24 rounded-lg border-slate-200 border p-3 text-sm focus:border-blue-500 outline-none shadow-sm resize-none disabled:bg-slate-50 bg-white transition-all" placeholder="Briefly describe the project goals or scope..." />
               </div>
             )}
           </div>

           <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2">
             <div><label className="block text-sm font-semibold text-slate-700 mb-2">Priority</label><select value={formData.priority} onChange={(e) => setFormData({...formData, priority: e.target.value})} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 bg-white"><option value="Low">Low</option><option value="Medium">Medium</option><option value="High">High</option></select></div>
             <div><label className="block text-sm font-semibold text-slate-700 mb-2">Approval Date</label><input type="date" value={formData.approval_date} onChange={(e) => setFormData({...formData, approval_date: e.target.value})} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 bg-white" /></div>
             <div><label className="block text-sm font-semibold text-slate-700 mb-2">Due Date</label><input type="date" value={formData.due_date} onChange={(e) => setFormData({...formData, due_date: e.target.value})} className="block w-full h-11 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none shadow-sm disabled:bg-slate-50 bg-white" /></div>
           </div>
         </div>

         <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 shadow-sm">
           <div className="flex items-center justify-between mb-5">
             <div>
               <h4 className="text-base font-bold text-slate-900">Resource Hub</h4>
               <p className="text-sm text-slate-500 mt-0.5">Attach Drive folders, GitHub repos, Figma files, and links.</p>
             </div>
             <button type="button" onClick={() => setShowResourceForm(!showResourceForm)} className="h-9 px-4 bg-white border border-slate-200 text-slate-700 hover:text-blue-600 hover:border-blue-200 rounded-lg text-xs font-bold uppercase tracking-wider shadow-sm transition-colors flex items-center gap-2">
               {showResourceForm ? 'Cancel' : <><Plus className="h-4 w-4"/> Add Link</>}
             </button>
           </div>

           <AnimatePresence>
             {showResourceForm && (
               <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden mb-5">
                 <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <select value={newResource.type} onChange={(e) => setNewResource({...newResource, type: e.target.value})} className="h-10 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none w-full md:w-40">
                       {RESOURCE_TYPES.map((r: any) => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                    <input type="text" placeholder="Title (e.g., Marketing Assets)" value={newResource.title} onChange={e => setNewResource({...newResource, title: e.target.value})} className="flex-1 h-10 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none" />
                    <input type="url" placeholder="https://..." value={newResource.url} onChange={e => setNewResource({...newResource, url: e.target.value})} className="flex-1 h-10 rounded-lg border-slate-200 border px-3 text-sm focus:border-blue-500 outline-none" />
                    <button type="button" onClick={() => {
                      if(!newResource.title || !newResource.url) return setCustomAlert({title: "Missing Info", message: "Title and URL are required.", type: 'error'});
                      setFormData({...formData, resource_links: [...(formData.resource_links || []), { ...newResource, id: crypto.randomUUID() }]});
                      setNewResource({ title: "", url: "", type: "website" });
                      setShowResourceForm(false);
                    }} className="h-10 px-5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-sm w-full md:w-auto transition-colors">Add</button>
                 </div>
               </motion.div>
             )}
           </AnimatePresence>

           <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
             {(formData.resource_links || []).length === 0 && !showResourceForm && (
               <div className="col-span-full py-6 text-center text-slate-500 text-sm italic border border-dashed border-slate-300 rounded-xl bg-white">No external resources added.</div>
             )}
             {(formData.resource_links || []).map((link: any) => {
               const rType = RESOURCE_TYPES.find((r: any) => r.id === link.type) || RESOURCE_TYPES[4];
               return (
                 <div key={link.id} className={`flex items-center gap-3 p-3 rounded-xl border relative group ${rType.bg}`}>
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className={`h-10 w-10 bg-white rounded-lg flex items-center justify-center shadow-sm hover:scale-105 transition-transform ${rType.color}`}>
                       <rType.icon className="h-5 w-5" />
                    </a>
                    <div className="flex-1 min-w-0 pr-6">
                       <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-slate-900 truncate hover:underline block">{link.title}</a>
                       <p className={`text-[10px] font-bold uppercase tracking-widest mt-0.5 ${rType.color}`}>{rType.label}</p>
                    </div>
                    <button type="button" onClick={() => setFormData({...formData, resource_links: formData.resource_links.filter((l: any) => l.id !== link.id)})} className="absolute top-2 right-2 p-1.5 text-slate-400 hover:text-red-500 bg-white rounded-md shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                      <Trash2 className="h-3 w-3" />
                    </button>
                 </div>
               )
             })}
           </div>
         </div>
        </>
      )}
    </div>
  );
}