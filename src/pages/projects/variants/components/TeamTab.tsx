import React from "react";
import { User } from "lucide-react";

export default function TeamTab({
  availableEmployees,
  formData,
  setFormData,
}: any) {
  return (
    <div className="max-w-5xl mx-auto w-full space-y-8">
       <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
          <label className="block text-lg font-bold text-slate-900 mb-6">Assign Team Members to Project</label>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {availableEmployees.length === 0 ? <p className="text-sm text-slate-500 italic col-span-full">No available employees to assign.</p> : null}
            {availableEmployees.map((emp: any) => {
              const isSelected = formData.assignee_ids.includes(emp.id);
              return (
                <button type="button" key={emp.id} onClick={() => { if (isSelected) setFormData({...formData, assignee_ids: formData.assignee_ids.filter((id: number) => id !== emp.id)}); else setFormData({...formData, assignee_ids: [...formData.assignee_ids, emp.id]}); }} className={`flex items-center gap-3 p-3 rounded-lg border text-sm font-semibold transition-all shadow-sm ${isSelected ? 'bg-blue-600 text-white border-transparent shadow-md' : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'}`}>
                   {emp.profile_image_url ? <img src={emp.profile_image_url} alt="" className="h-8 w-8 rounded-full object-cover shadow-sm bg-white" /> : <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400"><User className="h-4 w-4" /></div>} 
                   <span className="truncate">{emp.name}</span>
                </button>
              )
            })}
          </div>
       </div>
    </div>
  );
}