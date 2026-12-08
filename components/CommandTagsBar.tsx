/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';

interface CommandTagsBarProps {
  onInsertTag: (tag: string) => void;
  disabled?: boolean;
  onOpenGuide?: () => void;
  onAutoTag?: () => void;
  isAutoTagging?: boolean;
  uiStyle?: 'modern' | 'classic';
  theme?: 'dark' | 'light';
  allowCustomTag?: boolean;
}

interface CommandTag {
  label: string;
  tag: string;
  icon: string;
  isAccent?: boolean;
}

const QUICK_COMMANDS: CommandTag[] = [
  { label: 'وقفة ثانية', tag: '[وقفة: ثانية]', icon: '⏱️', isAccent: true },
  { label: 'نصف ثانية', tag: '[وقفة: نصف ثانية]', icon: '⏳', isAccent: true },
  { label: 'بحماس', tag: '[بحماس]', icon: '🔥' },
  { label: 'بهدوء', tag: '[بهدوء]', icon: '🌿' },
  { label: 'بغموض', tag: '[بغموض وتشويق]', icon: '🔮' },
  { label: 'بجدية', tag: '[بجدية ورصانة]', icon: '⚖️' },
  { label: 'بهمس', tag: '[بهمس]', icon: '🤫' },
  { label: 'توكيد قوي', tag: '[توكيد قوي]', icon: '🎯', isAccent: true },
  { label: 'نبرة ختامية', tag: '[نبرة ختامية]', icon: '🔚' },
  { label: 'المقدم', tag: '[المقدم: سعد]', icon: '🎙️' },
  { label: 'الضيف', tag: '[الضيف: منى]', icon: '👩‍💼' },
  { label: 'ضحكة خفيفة', tag: '[ضحكة خفيفة]', icon: '😄' },
];

export const CommandTagsBar: React.FC<CommandTagsBarProps> = ({ 
  onInsertTag, 
  disabled = false,
  onOpenGuide,
  onAutoTag,
  isAutoTagging = false,
  uiStyle = 'modern',
  theme = 'dark',
  allowCustomTag = true,
}) => {
  const isDark = theme === 'dark';

  if (uiStyle === 'modern') {
    return (
      <div 
        className={`flex flex-wrap items-center justify-between gap-1.5 py-1.5 px-3 mb-2 rounded-xl border transition-all shadow-2xs select-none ${
          isDark 
            ? 'bg-[#0e0e0e] border-yellow-500/20 text-white' 
            : 'bg-[#222222] border-[#383838] text-[#f5f5f4] shadow-xs'
        }`} 
        dir="rtl"
      >
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          <div className="flex items-center gap-1 text-[11px] font-black uppercase ml-1 flex-shrink-0">
            <span className="text-yellow-400">⚡ وسوم الإلقاء:</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 flex-1">
            {QUICK_COMMANDS.map((cmd) => {
              const tagStyle = cmd.isAccent
                ? isDark
                  ? 'border-yellow-500/50 bg-yellow-950/30 text-yellow-400 hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
                  : 'border-yellow-400/60 bg-yellow-400/20 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                : isDark
                ? 'border-white/15 bg-[#161616] text-white hover:border-yellow-400 hover:bg-yellow-400 hover:text-black'
                : 'border-[#383838] bg-[#1a1a1a] text-[#f5f5f4] hover:border-yellow-400 hover:bg-yellow-400 hover:text-black';

              return (
                <button
                  key={cmd.tag}
                  type="button"
                  disabled={disabled}
                  onClick={() => onInsertTag(cmd.tag)}
                  className={`
                    flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer shadow-2xs
                    active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed
                    ${tagStyle}
                  `}
                  title={`إدراج وسم ${cmd.tag} لتوجيه النبرة دون نطقه`}
                >
                  <span className="text-[10px]">{cmd.icon}</span>
                  <span>{cmd.label}</span>
                </button>
              );
            })}
            {allowCustomTag && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onInsertTag('[]')}
                className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-black rounded-lg border border-dashed border-emerald-400/70 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-400 hover:text-black hover:border-emerald-400 transition-all cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50"
                title="إدراج قوسين فارغين لكتابة توجيه إلقاء حر خاص بك"
              >
                <span className="text-[10px]">✏️</span>
                <span>[ وسم حر ]</span>
              </button>
            )}
            {onAutoTag && (
              <button
                type="button"
                disabled={disabled || isAutoTagging}
                onClick={onAutoTag}
                className="flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-black rounded-lg border border-cyan-400/70 bg-cyan-950/40 text-cyan-300 hover:bg-cyan-400 hover:text-black hover:border-cyan-400 transition-all cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                title="تحليل النص تلقائياً وإضافة وسوم الإلقاء والوقفات المناسبة"
              >
                <span className={`text-[10px] ${isAutoTagging ? 'animate-spin' : ''}`}>{isAutoTagging ? '⏳' : '✨'}</span>
                <span>{isAutoTagging ? 'جاري التحليل...' : 'AUTO TAG'}</span>
              </button>
            )}
          </div>
        </div>

        {onOpenGuide && (
          <button
            type="button"
            onClick={onOpenGuide}
            className={`px-2.5 py-1 font-black text-[10px] uppercase rounded-lg border transition-all flex items-center gap-1 flex-shrink-0 mr-1 cursor-pointer active:scale-95 ${
              isDark
                ? 'bg-yellow-400/10 text-yellow-400 border-yellow-500/40 hover:bg-yellow-400 hover:text-black'
                : 'bg-yellow-400 text-black border-yellow-500 hover:bg-yellow-300'
            }`}
            title="فتح دليل الوسوم مع أمثلة سكريبتات جاهزة"
          >
            <span>📖</span>
            <span>دليل الوسوم</span>
          </button>
        )}
      </div>
    );
  }

  // Classic Bauhaus Mode (With Full Light & Dark Theme Support)
  return (
    <div 
      className={`flex flex-wrap items-center justify-between gap-1.5 py-1.5 px-2.5 mb-2 border-2 transition-colors select-none ${
        isDark
          ? 'bg-[#0e0e0e] border-yellow-500/40 text-white'
          : 'bg-[#222222] border-bauhaus-black text-[#f5f5f4]'
      }`} 
      dir="rtl"
    >
      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
        <div className="flex items-center gap-1 text-[11px] font-black uppercase ml-1 flex-shrink-0">
          <span className="text-yellow-400">⚡ وسوم الإلقاء السريع:</span>
        </div>

        <div className="flex flex-wrap items-center gap-1 flex-1">
          {QUICK_COMMANDS.map((cmd) => {
            const classicTagStyle = cmd.isAccent
              ? isDark
                ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                : 'bg-bauhaus-yellow text-black border-black font-black hover:bg-yellow-300'
              : isDark
              ? 'bg-[#181818] text-white border-white/20 hover:border-yellow-400 hover:text-yellow-400'
              : 'bg-[#1a1a1a] text-[#f5f5f4] border-[#383838] hover:bg-yellow-400 hover:text-black hover:border-yellow-400';

            return (
              <button
                key={cmd.tag}
                type="button"
                disabled={disabled}
                onClick={() => onInsertTag(cmd.tag)}
                className={`
                  flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold uppercase border transition-all shadow-xs
                  active:translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer rounded-xs
                  ${classicTagStyle}
                `}
                title={`إدراج وسم ${cmd.tag} لتوجيه النبرة دون أن يُنطق`}
              >
                <span className="text-[10px]">{cmd.icon}</span>
                <span>{cmd.label}</span>
              </button>
            );
          })}
          {allowCustomTag && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onInsertTag('[]')}
              className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-black border border-dashed border-emerald-400 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-400 hover:text-black transition-all shadow-xs active:translate-y-0.5 disabled:opacity-50 cursor-pointer rounded-xs"
              title="إدراج قوسين فارغين لكتابة توجيه إلقاء حر خاص بك"
            >
              <span className="text-[10px]">✏️</span>
              <span>[ وسم حر ]</span>
            </button>
          )}
        </div>
      </div>

      {onOpenGuide && (
        <button
          type="button"
          onClick={onOpenGuide}
          className={`px-2.5 py-1 border font-black text-[10px] uppercase shadow-xs cursor-pointer transition-all flex items-center gap-1 flex-shrink-0 mr-1 ${
            isDark
              ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
              : 'bg-bauhaus-yellow hover:bg-yellow-400 text-black border-black'
          }`}
          title="فتح الدليل والمرجع الشامل لكافة وسوم الإلقاء"
        >
          <span>📖</span>
          <span>دليل الوسوم (Guide)</span>
        </button>
      )}
    </div>
  );
};
