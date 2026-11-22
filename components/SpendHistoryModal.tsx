/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { HistoryEntry, UsageStats } from '../types';

interface SpendHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: UsageStats;
  history: HistoryEntry[];
  onUpdateSpend: (newSpend: number) => void;
  onUpdateBudget: (newBudget: number) => void;
  onResetStats: () => void;
  onClearHistory: () => void;
  theme?: 'dark' | 'light';
  uiStyle?: 'modern' | 'classic';
}

const AI_STUDIO_SPEND_URL = "https://aistudio.google.com/spend?project=gen-lang-client-0434725851";

export const SpendHistoryModal: React.FC<SpendHistoryModalProps> = ({
  isOpen,
  onClose,
  stats,
  history,
  onUpdateSpend,
  onUpdateBudget,
  onResetStats,
  onClearHistory,
  theme = 'dark',
  uiStyle = 'modern',
}) => {
  const [spendInput, setSpendInput] = useState(
    String(stats.totalCostUSD >= 1 ? stats.totalCostUSD.toFixed(2) : stats.totalCostUSD.toFixed(4))
  );
  const [budgetInput, setBudgetInput] = useState(String(stats.budgetUSD || 4.0));
  const [searchFilter, setSearchFilter] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const isDark = theme === 'dark';
  const currentSpend = stats.totalCostUSD;
  const currentBudget = stats.budgetUSD || 4.0;
  const percentUsed = Math.min(100, Math.round((currentSpend / currentBudget) * 100));

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  const handleApplySpendAndCap = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSpend = parseFloat(spendInput);
    const parsedBudget = parseFloat(budgetInput);

    if (!isNaN(parsedSpend) && parsedSpend >= 0) {
      onUpdateSpend(Number(parsedSpend.toFixed(5)));
    }
    if (!isNaN(parsedBudget) && parsedBudget > 0) {
      onUpdateBudget(Number(parsedBudget.toFixed(2)));
    }
    showFeedback('✓ تم حفظ وتحديث رقم المصروف وسقف الميزانية بنجاح!');
  };

  const handleAddQuickSpend = (amount: number) => {
    const nextVal = Number((stats.totalCostUSD + amount).toFixed(5));
    onUpdateSpend(nextVal);
    setSpendInput(String(nextVal >= 1 ? nextVal.toFixed(2) : nextVal.toFixed(4)));
    showFeedback(`✓ تمت إضافة $${amount.toFixed(2)} إلى المصروف الحالي.`);
  };

  const handleConfirmReset = () => {
    if (
      window.confirm(
        "⚠️ هل أنت متأكد من تصفير عداد الاستهلاك إلى $0.00؟\n\nسيتم تصفير: المصروف، عدد الطلبات، التوكنز، وعدد الثواني لتبدأ دورة حسابية جديدة متزامنة مع الـ API."
      )
    ) {
      onResetStats();
      setSpendInput('0.00');
      showFeedback('✓ تم تصفير كافة العدادات بنجاح لبدء دورة جديدة!');
    }
  };

  const handleExportCSV = () => {
    if (history.length === 0) {
      alert("لا يوجد سجل طلبات لتصديره حالياً.");
      return;
    }

    const headers = [
      "المعرف (ID)",
      "التاريخ والوقت",
      "نمط الاستوديو",
      "الصوت",
      "مقتطف النص",
      "المدة (ث)",
      "التوكنز",
      "التكلفة بالدولار ($)",
      "النموذج (Model)"
    ];

    const rows = history.map((entry) => [
      `"${entry.id}"`,
      `"${new Date(entry.timestamp).toLocaleString('ar-SA')}"`,
      `"${entry.styleName.replace(/"/g, '""')}"`,
      `"${entry.voice}"`,
      `"${entry.textSnippet.replace(/"/g, '""')}"`,
      entry.durationSeconds,
      entry.tokensUsed,
      entry.costUSD.toFixed(6),
      `"${entry.model}"`
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `synergy_generation_history_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showFeedback("✓ تم تحميل ملف السجل بصيغة CSV بنجاح!");
  };

  const handleExportJSON = () => {
    if (history.length === 0) {
      alert("لا يوجد سجل طلبات لتصديره حالياً.");
      return;
    }

    const exportData = {
      project: "LULITA PROJECT",
      generatedAt: new Date().toISOString(),
      summary: {
        totalRequests: stats.requestCount,
        totalTokens: stats.totalTokens,
        totalSeconds: stats.totalSeconds,
        totalCostUSD: stats.totalCostUSD,
        monthlySpendCap: stats.budgetUSD,
      },
      history: history,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `synergy_generation_history_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showFeedback("✓ تم تحميل ملف السجل بصيغة JSON بنجاح!");
  };

  const filteredHistory = history.filter((h) => {
    if (!searchFilter.trim()) return true;
    const query = searchFilter.toLowerCase();
    return (
      h.styleName.toLowerCase().includes(query) ||
      h.voice.toLowerCase().includes(query) ||
      h.textSnippet.toLowerCase().includes(query) ||
      h.model.toLowerCase().includes(query)
    );
  });

  return (
    <div 
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 font-sans select-none overflow-y-auto"
      dir="rtl"
      style={{ textAlign: 'right' }}
    >
      <div 
        className={`
          w-full max-w-4xl shadow-2xl p-4 sm:p-6 text-right max-h-[94vh] flex flex-col my-auto transition-all
          ${uiStyle === 'modern' ? 'rounded-2xl border' : 'border-4 border-black'}
          ${
            isDark 
              ? 'bg-[#0a0a0a] border-yellow-500/40 text-white shadow-[0_20px_60px_rgba(0,0,0,0.9)]' 
              : 'bg-[#1e1e1e] border-yellow-500/40 text-[#f5f5f4] shadow-2xl'
          }
        `}
      >
        {/* Header */}
        <div 
          className="flex justify-between items-start border-b pb-3 mb-4 flex-shrink-0 border-yellow-500/20"
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl">📊</span>
              <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-yellow-400">
                إدارة المصروف الفعلي وسجل الاستهلاك (Spend & History)
              </h2>
            </div>
            <p className={`text-xs font-semibold mt-0.5 ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
              مزامنة المصروف مع Google AI Studio، التحكم بسقف الصرف الشهري، وتصدير سجل الطلبات (CSV / JSON)
            </p>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="w-9 h-9 flex items-center justify-center font-black text-lg transition-colors cursor-pointer rounded-xl border bg-[#181818] border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Feedback Alert */}
        {feedbackMsg && (
          <div className="mb-3 px-3 py-2 bg-yellow-400 text-black border border-black text-xs font-black rounded-lg flex items-center justify-between">
            <span>{feedbackMsg}</span>
            <span>✓</span>
          </div>
        )}

        <div className="space-y-4 overflow-y-auto flex-1 px-1 custom-scrollbar">

          {/* SECTION 1: Google AI Studio Spend Cap Sync Card */}
          <div 
            className={`p-4 rounded-xl border space-y-3 ${
              isDark ? 'bg-[#121212] border-white/10 text-white' : 'bg-[#262626] border-[#383838] text-[#f5f5f4]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-yellow-400 text-lg">💰</span>
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-yellow-400">
                    Monthly spend cap (Google Cloud)
                  </div>
                  <div className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
                    مطابقة ومزامنة الاستهلاك مع لوحة تحكم Gemini API الرسمية
                  </div>
                </div>
              </div>
              <a
                href={AI_STUDIO_SPEND_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-black rounded-lg transition-all flex items-center gap-1 cursor-pointer border bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300"
              >
                <span>🔗 فتح صفحة الصرف في Google AI Studio</span>
                <span className="text-xs">↗</span>
              </a>
            </div>

            {/* Live Progress Display */}
            <div className={`p-3 rounded-lg border ${
              isDark ? 'bg-black border-white/10' : 'bg-[#181818] border-[#383838]'
            }`}>
              <div className="flex justify-between items-baseline mb-1.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black font-mono text-yellow-400">
                    ${currentSpend.toFixed(2)}
                  </span>
                  <span className={`text-xs font-mono font-bold ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
                    / ${currentBudget.toFixed(2)} USD
                  </span>
                </div>
                <span className="text-xs font-black font-mono px-2 py-0.5 rounded border bg-yellow-400 text-black border-yellow-400">
                  {percentUsed}% مستهلك
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden bg-[#333333]">
                <div 
                  className="h-full bg-yellow-400 transition-all duration-300"
                  style={{ width: `${percentUsed}%` }}
                />
              </div>
            </div>

            {/* Manual Controls Form */}
            <form onSubmit={handleApplySpendAndCap} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Input 1: Spend */}
                <div className={`p-2.5 rounded-lg border ${
                  isDark ? 'bg-black/60 border-white/10' : 'bg-[#181818] border-[#383838]'
                }`}>
                  <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-gray-300' : 'text-[#f5f5f4]'}`}>
                    ✏️ رقم الاستهلاك الفعلي الحالي ($):
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-yellow-400 font-bold">$</span>
                    <input 
                      type="number"
                      step="0.001"
                      min="0"
                      value={spendInput}
                      onChange={(e) => setSpendInput(e.target.value)}
                      className={`w-full p-1.5 rounded font-mono font-bold text-sm outline-none border ${
                        isDark ? 'bg-[#181818] border-white/20 text-white focus:border-yellow-400' : 'bg-[#121212] border-[#383838] text-[#f5f5f4] focus:border-yellow-400'
                      }`}
                    />
                  </div>
                  {/* Quick Add Buttons */}
                  <div className="flex items-center gap-1 mt-2 text-[10px]">
                    <span className={`font-bold ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>إضافة سريعة:</span>
                    {[0.25, 0.50, 1.00].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => handleAddQuickSpend(amt)}
                        className="px-1.5 py-0.5 rounded border font-mono font-bold cursor-pointer transition-all bg-[#222222] border-[#383838] text-yellow-400 hover:bg-yellow-400 hover:text-black"
                      >
                        +${amt.toFixed(2)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Input 2: Budget Cap */}
                <div className={`p-2.5 rounded-lg border ${
                  isDark ? 'bg-black/60 border-white/10' : 'bg-[#181818] border-[#383838]'
                }`}>
                  <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-gray-300' : 'text-[#f5f5f4]'}`}>
                    🛡️ سقف المصروف الشهري Spend Cap ($):
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-yellow-400 font-bold">$</span>
                    <input 
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={budgetInput}
                      onChange={(e) => setBudgetInput(e.target.value)}
                      className={`w-full p-1.5 rounded font-mono font-bold text-sm outline-none border ${
                        isDark ? 'bg-[#181818] border-white/20 text-white focus:border-yellow-400' : 'bg-[#121212] border-[#383838] text-[#f5f5f4] focus:border-yellow-400'
                      }`}
                    />
                  </div>
                  <div className="flex items-center gap-1 mt-2 text-[10px]">
                    <span className={`font-bold ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>خيارات شائعة:</span>
                    {[4.00, 6.00, 10.00, 20.00].map(b => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBudgetInput(String(b))}
                        className="px-1.5 py-0.5 rounded border font-mono font-bold cursor-pointer transition-all bg-[#222222] border-[#383838] text-yellow-400 hover:bg-yellow-400 hover:text-black"
                      >
                        ${b.toFixed(2)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="submit"
                  className="px-5 py-2 font-black text-xs uppercase rounded-lg border transition-all cursor-pointer shadow-sm active:scale-95 bg-yellow-400 border-yellow-400 text-black hover:bg-yellow-300"
                >
                  💾 حفظ وتعديل العداد والسقف
                </button>

                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-3.5 py-2 font-bold text-xs uppercase rounded-lg border transition-all cursor-pointer flex items-center gap-1 bg-[#1a1a1a] border-[#383838] text-[#a8a29e] hover:border-red-500 hover:text-red-400"
                >
                  <span>🔄</span>
                  <span>تصفير العداد إلى $0.00 (Reset Counter)</span>
                </button>
              </div>
            </form>
          </div>

          {/* SECTION 2: Generation Audit History & Export */}
          <div 
            className={`p-4 rounded-xl border space-y-3 ${
              isDark ? 'bg-[#121212] border-white/10 text-white' : 'bg-[#262626] border-[#383838] text-[#f5f5f4]'
            }`}
          >
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight flex items-center gap-1.5 text-yellow-400">
                  <span>📜</span>
                  <span>سجل التوليد الصوتي والمتابعة ({history.length} عملية مسجلة)</span>
                </h3>
                <p className={`text-[11px] font-bold mt-0.5 ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
                  يتتبع كل استدعاء بالوقت والصوت والتوكن والتكلفة لإمكانية مراجعته وتصديره
                </p>
              </div>

              {/* Export Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  disabled={history.length === 0}
                  className="px-3 py-1.5 font-black text-xs uppercase rounded-lg border transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-yellow-400 border-yellow-400 text-black hover:bg-yellow-300"
                  title="تصدير السجل كملف Excel / CSV متوافق مع اللغة العربية"
                >
                  <span>📥</span>
                  <span>تصدير CSV (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJSON}
                  disabled={history.length === 0}
                  className="px-3 py-1.5 font-bold text-xs uppercase rounded-lg border transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-[#181818] border-[#383838] text-[#f5f5f4] hover:border-yellow-400 hover:text-yellow-400"
                  title="تصدير السجل كملف JSON للنسخ الاحتياطي"
                >
                  <span>📥</span>
                  <span>تصدير JSON</span>
                </button>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("هل أنت متأكد من مسح سجل العمليات الحالي بالكامل؟")) {
                        onClearHistory();
                        showFeedback("✓ تم مسح السجل بنجاح.");
                      }
                    }}
                    className="px-2.5 py-1.5 font-bold text-xs rounded-lg border transition-all cursor-pointer bg-black border-[#383838] text-gray-400 hover:text-red-400"
                  >
                    مسح السجل 🗑️
                  </button>
                )}
              </div>
            </div>

            {/* Quick Filter Search Input */}
            {history.length > 0 && (
              <div>
                <input
                  type="text"
                  placeholder="🔍 بحث سريع في السجل (بالنمط، اسم الصوت، أو كلمات النص)..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className={`w-full px-3 py-1.5 text-xs font-semibold outline-none rounded-lg border transition-all ${
                    isDark
                      ? 'bg-black border-white/20 text-white placeholder-gray-500 focus:border-yellow-400'
                      : 'bg-[#181818] border-[#383838] text-[#f5f5f4] placeholder-[#78716c] focus:border-yellow-400'
                  }`}
                />
              </div>
            )}

            {/* History Table */}
            {filteredHistory.length === 0 ? (
              <div className="p-8 text-center border border-dashed rounded-lg font-bold text-xs border-[#383838] bg-[#181818] text-[#a8a29e]">
                {history.length === 0 
                  ? "لا يوجد سجل عمليات توليد بعد. كل عملية توليد تقوم بها ستظهر هنا تلقائياً مع توقيتها وتكلفتها."
                  : "لا توجد نتائج تطابق بحثك في السجل."}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[300px] border border-[#383838] rounded-lg custom-scrollbar">
                <table className="w-full text-right text-xs font-sans border-collapse">
                  <thead className="sticky top-0 font-black text-[11px] uppercase bg-black text-yellow-400 border-b border-[#383838]">
                    <tr>
                      <th className="p-2.5">الوقت</th>
                      <th className="p-2.5">النمط</th>
                      <th className="p-2.5">الصوت</th>
                      <th className="p-2.5">مقتطف النص</th>
                      <th className="p-2.5 text-center">المدة</th>
                      <th className="p-2.5 text-center">التوكنز</th>
                      <th className="p-2.5 text-center">التكلفة</th>
                      <th className="p-2.5">النموذج</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2e2e2e]">
                    {filteredHistory.map((item, idx) => (
                      <tr 
                        key={item.id || idx} 
                        className="transition-colors font-medium hover:bg-[#2e2e2e] text-[#f5f5f4]"
                      >
                        <td className="p-2.5 whitespace-nowrap text-[10px] font-mono text-[#a8a29e]">
                          {new Date(item.timestamp).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="p-2.5 whitespace-nowrap font-bold">
                          {item.styleName}
                        </td>
                        <td className="p-2.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 font-bold text-[10px] rounded border bg-yellow-400/20 text-yellow-400 border-yellow-500/40">
                            {item.voice} 🎙️
                          </span>
                        </td>
                        <td className="p-2.5 max-w-[200px] truncate text-[11px] text-[#e5e5e5]" title={item.textSnippet}>
                          {item.textSnippet}
                        </td>
                        <td className="p-2.5 whitespace-nowrap text-center font-mono text-[11px] font-bold">
                          {item.durationSeconds}ث
                        </td>
                        <td className="p-2.5 whitespace-nowrap text-center font-mono font-black text-yellow-400 text-[11px]">
                          {item.tokensUsed.toLocaleString()}
                        </td>
                        <td className="p-2.5 whitespace-nowrap text-center font-mono font-black text-yellow-400 text-[11px]">
                          ${item.costUSD.toFixed(5)}
                        </td>
                        <td className="p-2.5 whitespace-nowrap text-[10px] font-mono truncate max-w-[120px] text-[#a8a29e]">
                          {item.model}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div 
          className="pt-3 border-t mt-3 flex justify-between items-center text-xs font-mono flex-shrink-0 border-[#383838] text-[#a8a29e]"
        >
          <span>LULITA PROJECT (gen-lang-client-0434725851)</span>
          <button 
            type="button"
            onClick={onClose} 
            className="px-5 py-2 font-black text-xs uppercase rounded-lg border transition-all cursor-pointer bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300"
          >
            إغلاق النافذة ✕
          </button>
        </div>
      </div>
    </div>
  );
};
