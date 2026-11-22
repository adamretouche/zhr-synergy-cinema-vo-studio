import React from 'react';

interface CommandTagsBarProps {
  onInsertTag: (tag: string) => void;
  disabled?: boolean;
  onOpenGuide?: () => void;
  uiStyle?: 'modern' | 'classic';
  theme?: 'dark' | 'light';
}

const QUICK_COMMANDS = [
  { label: 'وقفة ثانية', tag: '[وقفة: ثانية]', icon: '⏱️', modernClass: 'border-amber-500/40 text-amber-600 dark:text-amber-400 dark:bg-amber-950/30 bg-amber-50 hover:bg-amber-100', classicClass: 'bg-bauhaus-yellow text-bauhaus-black hover:bg-yellow-400' },
  { label: 'نصف ثانية', tag: '[وقفة: نصف ثانية]', icon: '⏳', modernClass: 'border-amber-500/30 text-amber-700 dark:text-amber-300 dark:bg-amber-950/20 bg-amber-50/80 hover:bg-amber-100', classicClass: 'bg-amber-100 text-amber-900 border-amber-500 hover:bg-amber-200' },
  { label: 'بحماس', tag: '[بحماس]', icon: '🔥', modernClass: 'border-rose-500/40 text-rose-600 dark:text-rose-400 dark:bg-rose-950/30 bg-rose-50 hover:bg-rose-100', classicClass: 'bg-bauhaus-red text-white hover:bg-red-600' },
  { label: 'بهدوء', tag: '[بهدوء]', icon: '🌿', modernClass: 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400 dark:bg-emerald-950/30 bg-emerald-50 hover:bg-emerald-100', classicClass: 'bg-emerald-600 text-white hover:bg-emerald-700' },
  { label: 'بغموض', tag: '[بغموض وتشويق]', icon: '🔮', modernClass: 'border-purple-500/40 text-purple-600 dark:text-purple-400 dark:bg-purple-950/30 bg-purple-50 hover:bg-purple-100', classicClass: 'bg-purple-900 text-white hover:bg-purple-800' },
  { label: 'بجدية', tag: '[بجدية ورصانة]', icon: '⚖️', modernClass: 'border-blue-500/40 text-blue-600 dark:text-blue-400 dark:bg-blue-950/30 bg-blue-50 hover:bg-blue-100', classicClass: 'bg-bauhaus-blue text-white hover:bg-blue-700' },
  { label: 'بهمس', tag: '[بهمس]', icon: '🤫', modernClass: 'border-violet-500/40 text-violet-600 dark:text-violet-400 dark:bg-violet-950/30 bg-violet-50 hover:bg-violet-100', classicClass: 'bg-purple-600 text-white hover:bg-purple-700' },
  { label: 'توكيد قوي', tag: '[توكيد قوي]', icon: '🎯', modernClass: 'border-red-500/40 text-red-600 dark:text-red-400 dark:bg-red-950/30 bg-red-50 hover:bg-red-100', classicClass: 'bg-rose-700 text-white hover:bg-rose-800' },
  { label: 'نبرة ختامية', tag: '[نبرة ختامية]', icon: '🔚', modernClass: 'border-slate-500/40 text-slate-700 dark:text-slate-300 dark:bg-slate-800 bg-slate-100 hover:bg-slate-200', classicClass: 'bg-bauhaus-black text-white hover:bg-gray-800' },
  { label: 'المقدم', tag: '[المقدم: سعد]', icon: '🎙️', modernClass: 'border-indigo-500/40 text-indigo-600 dark:text-indigo-400 dark:bg-indigo-950/30 bg-indigo-50 hover:bg-indigo-100', classicClass: 'bg-indigo-600 text-white hover:bg-indigo-700' },
  { label: 'الضيف', tag: '[الضيف: منى]', icon: '👩‍💼', modernClass: 'border-teal-500/40 text-teal-600 dark:text-teal-400 dark:bg-teal-950/30 bg-teal-50 hover:bg-teal-100', classicClass: 'bg-teal-600 text-white hover:bg-teal-700' },
  { label: 'ضحكة خفيفة', tag: '[ضحكة خفيفة]', icon: '😄', modernClass: 'border-orange-500/40 text-orange-600 dark:text-orange-400 dark:bg-orange-950/30 bg-orange-50 hover:bg-orange-100', classicClass: 'bg-orange-500 text-white hover:bg-orange-600' },
];

export const CommandTagsBar: React.FC<CommandTagsBarProps> = ({ 
  onInsertTag, 
  disabled = false,
  onOpenGuide,
  uiStyle = 'modern',
}) => {
  if (uiStyle === 'modern') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-1.5 py-1.5 px-3 dark:bg-slate-900/60 bg-white/80 border dark:border-white/10 border-slate-200 rounded-xl mb-2 shadow-xs transition-colors" dir="rtl">
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          <div className="flex items-center gap-1 text-[11px] font-black uppercase text-amber-500 ml-1 flex-shrink-0">
            <span>⚡ وسوم الإلقاء:</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 flex-1">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd.tag}
                type="button"
                disabled={disabled}
                onClick={() => onInsertTag(cmd.tag)}
                className={`
                  flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer shadow-2xs
                  hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed
                  ${cmd.modernClass}
                `}
                title={`إدراج وسم ${cmd.tag} لتوجيه النبرة دون نطقه`}
              >
                <span className="text-[10px]">{cmd.icon}</span>
                <span>{cmd.label}</span>
              </button>
            ))}
          </div>
        </div>

        {onOpenGuide && (
          <button
            type="button"
            onClick={onOpenGuide}
            className="px-2.5 py-1 dark:bg-amber-500/20 dark:text-amber-300 bg-amber-100 text-amber-900 border border-amber-500/40 hover:bg-amber-500 hover:text-black font-black text-[10px] uppercase rounded-lg cursor-pointer transition-all flex items-center gap-1 flex-shrink-0 mr-1"
            title="فتح دليل الوسوم مع أمثلة سكريبتات جاهزة"
          >
            <span>📖</span>
            <span>دليل الوسوم</span>
          </button>
        )}
      </div>
    );
  }

  // Classic Bauhaus Mode
  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 py-1.5 px-2.5 bg-gray-100 border-2 border-bauhaus-black mb-2 shadow-xs" dir="rtl">
      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
        <div className="flex items-center gap-1 text-[11px] font-black uppercase text-bauhaus-black ml-1 flex-shrink-0">
          <span>⚡ وسوم الإلقاء السريع:</span>
        </div>

        <div className="flex flex-wrap items-center gap-1 flex-1">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd.tag}
              type="button"
              disabled={disabled}
              onClick={() => onInsertTag(cmd.tag)}
              className={`
                flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold uppercase border border-bauhaus-black transition-all shadow-xs
                active:translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer rounded-xs
                ${cmd.classicClass}
              `}
              title={`إدراج وسم ${cmd.tag} لتوجيه النبرة دون أن يُنطق بصوت عالٍ`}
            >
              <span className="text-[10px]">{cmd.icon}</span>
              <span>{cmd.label}</span>
            </button>
          ))}
        </div>
      </div>

      {onOpenGuide && (
        <button
          type="button"
          onClick={onOpenGuide}
          className="px-2.5 py-1 bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black border border-bauhaus-black font-black text-[10px] uppercase shadow-xs cursor-pointer transition-all flex items-center gap-1 flex-shrink-0 mr-1"
          title="فتح الدليل والمرجع الشامل لكافة وسوم الإلقاء مع أمثلة سكريبتات جاهزة"
        >
          <span>📖</span>
          <span>دليل ومرجع الوسوم (Guide)</span>
        </button>
      )}
    </div>
  );
};
