import React from 'react';

interface DramatizeConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmDramatize: () => void;
  onProceedDirect: () => void;
}

export const DramatizeConfirmModal: React.FC<DramatizeConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirmDramatize,
  onProceedDirect,
}) => {
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      dir="rtl"
    >
      <div 
        className="w-full max-w-lg bg-[#1E1E1E] text-[#F5F5F4] border-4 border-yellow-400 shadow-hard p-6 md:p-8 relative"
        role="dialog"
        aria-modal="true"
      >
        {/* Header Badge */}
        <div className="flex items-center justify-between mb-4 pb-3 border-b-2 border-[#383838]">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 bg-yellow-400 text-black font-black text-xs uppercase border-2 border-black">
              ⚠️ تنبيه توفير الرصيد | Credit Saving
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center border-2 border-yellow-400/40 bg-[#262626] text-yellow-400 hover:bg-yellow-400 hover:text-black font-black text-base cursor-pointer transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <h3 className="text-lg md:text-xl font-black uppercase text-yellow-400 mb-3">
          تشغيل الأداء الدرامي السينمائي (Dramatize)
        </h3>

        <div className="bg-[#262626] border-2 border-[#383838] p-4 text-xs font-bold text-[#F5F5F4] mb-5 leading-relaxed space-y-2">
          <p className="text-stone-300">
            تتضمن ميزة <strong className="text-yellow-400">الدراماتايز (Dramatize)</strong> إجراء تحليل ذكاء اصطناعي إضافي معمق للنص لاستخراج مؤشرات التعبير الصوتي والنَفَس والوقفات، مما <strong className="text-amber-400">يستهلك كريديت وتوكنات إضافية</strong> من الـ API.
          </p>
          <p className="text-emerald-300 bg-[#16291C] p-2.5 border border-emerald-500/40 rounded-xs">
            💡 <strong className="text-emerald-200">آلية التوفير القصوى (توفير 70% إلى 80%):</strong><br />
            إذا كان النص جاهزاً وتريد قراءته بنقاء سينمائي بالنمط والصوت المختار دون استهلاك توكنات تحليل درامي، يمكنك اختيار <strong className="text-yellow-400">توليد مباشر وتوفير الرصيد</strong> فوراً.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onProceedDirect();
            }}
            className="flex-1 px-4 py-3 bg-[#1A3822] hover:bg-[#234E30] text-emerald-300 hover:text-emerald-200 font-black text-xs md:text-sm uppercase border-2 border-emerald-500 shadow-hard-sm active:translate-y-1 transition-all cursor-pointer text-center"
          >
            🛡️ توليد مباشر (توفير 80%)
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirmDramatize();
            }}
            className="flex-1 px-4 py-3 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs md:text-sm uppercase border-2 border-black shadow-hard-sm active:translate-y-1 transition-all cursor-pointer text-center"
          >
            🎭 موافق، تابع الأداء الدرامي
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full mt-4 py-2 text-[11px] font-bold text-stone-400 hover:text-yellow-400 text-center uppercase cursor-pointer transition-colors"
        >
          إلغاء الأمر والرجوع
        </button>
      </div>
    </div>
  );
};
