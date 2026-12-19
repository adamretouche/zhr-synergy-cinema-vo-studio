import React, { useState, useRef, useEffect, useCallback } from 'react';
import { generateSoloScript } from '../services/geminiService';

interface ScriptwriterBarProps {
  onScriptGenerated: (script: string) => void;
  currentScript?: string;
  mode: 'solo' | 'director';
  styleHint?: string;
  dialectHint?: string;
  apiKey?: string;
  disabled?: boolean;
  theme?: 'dark' | 'light';
  placeholder?: string;
}

export const ScriptwriterBar: React.FC<ScriptwriterBarProps> = ({
  onScriptGenerated,
  currentScript = '',
  mode,
  styleHint,
  dialectHint,
  apiKey,
  disabled = false,
  theme = 'dark',
  placeholder = 'اكتب الفكرة، ثم اضغط Enter لسطر جديد لإضافة توصياتك وملاحظاتك (الجمهور، النبرة، اللهجة، المدة، كلمات إلزامية أو ممنوعة)...',
}) => {
  const [idea, setIdea] = useState('');
  const [count, setCount] = useState<number>(1);
  const [options, setOptions] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [prevScript, setPrevScript] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const autoResize = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 44)}px`;
  }, []);

  useEffect(() => {
    autoResize();
  }, [idea, autoResize]);

  const handleGenerate = async () => {
    const trimmed = idea.trim();
    if (!trimmed) {
      setLocalError('يرجى كتابة فكرة السيناريو أولاً.');
      return;
    }

    const safeCount = Math.max(1, Math.min(5, Math.floor(count || 1)));
    setCount(safeCount);
    setIsGenerating(true);
    setLocalError(null);
    try {
      const result = await generateSoloScript(trimmed, {
        styleHint,
        dialectHint,
        mode,
        count: safeCount,
        apiKey,
      });
      setOptions(result.scripts);
      setActiveIdx(0);
      if (result.script) {
        if (currentScript && currentScript !== result.script) {
          setPrevScript(currentScript);
        }
        onScriptGenerated(result.script);
      }
    } catch (err: any) {
      setLocalError(err?.message || 'تعذر توليد السيناريو، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      dir="rtl"
      className={`border-2 border-bauhaus-black rounded-xl p-3 mb-2.5 shadow-sm ${
        theme === 'dark' ? 'bg-[#1a1a1a]' : 'bg-[#262626]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <span className="font-black text-xs flex items-center gap-1 text-yellow-400">
          ✨ كاتب السيناريو الذكي (AI Scriptwriter):
        </span>
        <span className="text-[10px] text-[#a8a29e]">
          {mode === 'director'
            ? 'يدعم الأسطر المتعددة والتوصيات والملاحظات — Enter لسطر جديد، Ctrl+Enter للتوليد'
            : 'يدعم الأسطر المتعددة والتوصيات والملاحظات — Enter لسطر جديد، Ctrl+Enter للتوليد'}
        </span>
      </div>
      <div className="flex flex-wrap sm:flex-nowrap gap-2 items-end">
        <textarea
          ref={inputRef}
          rows={1}
          value={idea}
          onChange={(e) => {
            setIdea(e.target.value);
            if (localError) setLocalError(null);
            requestAnimationFrame(autoResize);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !disabled && !isGenerating) {
              e.preventDefault();
              void handleGenerate();
            }
          }}
          disabled={disabled || isGenerating}
          placeholder={placeholder}
          className="flex-1 min-w-[180px] min-h-[44px] max-h-[260px] resize-y overflow-hidden border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-2 text-xs leading-relaxed focus:outline-none bg-[#181818] text-[#f5f5f4] placeholder-[#78716c] disabled:opacity-60"
        />
        <label
          title="عدد الأفكار المطلوب توليدها (من 1 إلى 5)"
          className="flex items-center gap-1.5 px-2 h-[44px] bg-[#181818] border-2 border-amber-400/55 rounded text-[11px] font-bold text-[#a8a29e] shrink-0"
        >
          <span>العدد</span>
          <input
            type="number"
            min={1}
            max={5}
            step={1}
            value={count}
            disabled={disabled || isGenerating}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isNaN(v)) return;
              setCount(Math.max(1, Math.min(5, Math.floor(v))));
            }}
            className="w-11 text-center font-mono font-black text-xs text-yellow-400 bg-transparent outline-none"
          />
        </label>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={disabled || isGenerating}
          className="h-[44px] bg-yellow-400 text-black px-3.5 py-2 text-xs font-black border-2 border-bauhaus-black rounded hover:bg-yellow-300 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer shadow-hard-sm shrink-0"
        >
          {isGenerating ? 'جاري الكتابة...' : 'توليد السيناريو'}
        </button>
      </div>

      {(options.length > 1 || prevScript !== null) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {options.length > 1 && (
              <>
                <span className="text-[10px] font-bold text-[#a8a29e] ml-1">اختر الفكرة:</span>
                {options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveIdx(idx);
                      onScriptGenerated(opt);
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-black border transition-all cursor-pointer ${
                      activeIdx === idx
                        ? 'bg-yellow-400 text-black border-yellow-300'
                        : 'bg-[#262626] text-slate-200 border-[#444] hover:border-yellow-400/70'
                    }`}
                  >
                    فكرة {idx + 1}
                  </button>
                ))}
              </>
            )}
          </div>
          {prevScript !== null && (
            <button
              type="button"
              onClick={() => {
                onScriptGenerated(prevScript);
                setPrevScript(null);
              }}
              className="px-2.5 py-1 rounded text-[11px] font-black border border-slate-600 bg-slate-800/80 text-slate-200 hover:border-yellow-400 hover:text-yellow-300 transition-all cursor-pointer"
              title="استرجاع النص السابق قبل التوليد"
            >
              ↩️ تراجع عن الاستبدال
            </button>
          )}
        </div>
      )}

      {localError && (
        <div className="mt-1.5 text-[11px] font-bold text-red-400">
          {localError}
        </div>
      )}
    </div>
  );
};
