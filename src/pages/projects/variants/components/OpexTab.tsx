import React from "react";
import { 
  Briefcase, 
  Trash2, 
  Plus, 
  Receipt, 
  Calendar,
  Pencil
} from "lucide-react";

export default function OpexTab({
  totalOpEx,
  newExpense,
  setNewExpense,
  handleAddExpense,
  isSaving,
  selectedProject,
  projectExpenses,
  handleDeleteExpense
}: any) {
  
  // Check if form is filled to trigger the button animation
  const isFormValid = newExpense.description?.trim().length > 0 && newExpense.amount > 0;

  // Helper to handle editing since we don't have an explicit edit prop
  const handleEdit = (expense: any) => {
    setNewExpense({
      category: expense.category,
      description: expense.description,
      amount: parseFloat(expense.amount)
    });
    handleDeleteExpense(expense.id);
  };

  return (
    // Added overflow-y-auto and custom scrollbar styling to prevent it from getting cut off in modals
    <div className="w-full h-full flex flex-col gap-6 max-w-5xl mx-auto pb-8 overflow-y-auto pr-2 custom-scrollbar">
      
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Operational Expenses</h2>
          <p className="text-sm text-slate-500 mt-1 font-medium">Track non-team project costs (software, travel, materials).</p>
        </div>
        <div className="bg-slate-50 border border-slate-200 px-6 py-4 rounded-xl shadow-sm min-w-[220px] flex flex-col items-end justify-center">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Total OpEx</p>
          <p className="text-3xl font-black text-slate-900 tracking-tight">₹{totalOpEx.toLocaleString()}</p>
        </div>
      </div>

      {/* Add Expense Form Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 shrink-0">
        <div className="flex items-center gap-2 mb-5">
          <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md">
            <Plus className="w-4 h-4 stroke-[3]" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Add New Expense</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">Category</label>
            <select 
              value={newExpense.category} 
              onChange={e => setNewExpense({...newExpense, category: e.target.value})} 
              className="block w-full h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50 transition-colors hover:bg-white"
            >
              <option value="Software & Tools">Software & Tools</option>
              <option value="Travel & Logistics">Travel & Logistics</option>
              <option value="Materials & Assets">Materials & Assets</option>
              <option value="Consulting/External">Consulting/External</option>
              <option value="Other">Other</option>
            </select>
          </div>
          
          <div className="md:col-span-6">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">Description</label>
            <input 
              type="text" 
              placeholder="E.g., Vercel Hosting..." 
              value={newExpense.description} 
              onChange={e => setNewExpense({...newExpense, description: e.target.value})} 
              className="block w-full h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50 transition-colors hover:bg-white placeholder:text-slate-400" 
            />
          </div>
          
          <div className="md:col-span-3">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">Amount (₹)</label>
            <div className="relative flex items-center">
              <input 
                type="number" 
                placeholder="0" 
                value={newExpense.amount || ''} 
                onChange={e => setNewExpense({...newExpense, amount: parseFloat(e.target.value) || 0})} 
                className="block w-full h-11 rounded-lg border border-slate-300 pl-4 pr-14 text-sm font-bold focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50 transition-colors hover:bg-white" 
              />
              
              {/* Fade-in Button inside the input container */}
              <div 
                className={`absolute right-1 transition-all duration-300 ease-out transform ${
                  isFormValid 
                    ? "opacity-100 translate-x-0 pointer-events-auto" 
                    : "opacity-0 translate-x-4 pointer-events-none"
                }`}
              >
                <button 
                  type="button" 
                  onClick={handleAddExpense} 
                  disabled={isSaving || !selectedProject || !isFormValid} 
                  className="h-9 w-10 bg-blue-600 hover:bg-blue-700 text-white rounded-md flex items-center justify-center transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
                  title="Add Expense"
                >
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Expense Ledger Card */}
      {projectExpenses && projectExpenses.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col shrink-0 mb-4">
          <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center sticky top-0">
            <div className="flex items-center gap-2 text-slate-800">
              <Receipt className="w-5 h-5 text-slate-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider">Expense Ledger</h3>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-200/50 px-2.5 py-1 rounded-md">
              {projectExpenses.length} {projectExpenses.length === 1 ? 'Record' : 'Records'}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {projectExpenses.map((expense: any) => (
              <div 
                key={expense.id} 
                className="p-5 hover:bg-slate-50/80 transition-colors group flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start sm:items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-500 transition-colors">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{expense.description}</h4>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="inline-flex items-center text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                        {expense.category}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="inline-flex items-center text-xs font-medium text-slate-500 gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {expense.expense_date ? new Date(expense.expense_date).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto mt-2 sm:mt-0 pl-16 sm:pl-0">
                  <span className="text-lg font-bold text-slate-900 mr-2">
                    ₹{parseFloat(expense.amount).toLocaleString()}
                  </span>
                  
                  {/* Action Buttons - Always Visible Now */}
                  <div className="flex items-center gap-1">
                    <button 
                      type="button" 
                      onClick={() => handleEdit(expense)} 
                      className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-blue-500"
                      title="Edit Expense"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button 
                      type="button" 
                      onClick={() => handleDeleteExpense(expense.id)} 
                      className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-2 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-rose-500"
                      title="Delete Expense"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      
    </div>
  );
}