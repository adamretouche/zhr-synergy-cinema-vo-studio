/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState, useRef, useMemo } from 'react';
import { ALL_VOICES } from '../voices';
import { IntroStyle } from '../types';
import { autoImproveInstructions } from '../services/geminiService';

interface SystemPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  prompt: string;
  isEditable?: boolean;
  onSave?: (newPrompt: string, newVoice?: string) => void;
  currentVoice?: string;
  currentStyleName?: string;
  allPresets?: IntroStyle[];
  sampleScript?: string;
  apiKey?: string;
}

const getPresetSystemInstruction = (preset: IntroStyle): string => {
  if (preset.presetGroup === 'director' && preset.directorData) {
    const dd = preset.directorData;
    const smile = dd.vocalSmile ? '* The Vocal Smile: Warm, bright, infectious energy.\n' : '';
    const res = dd.chestResonance ? '* Sub-bass Gravitas: Deep chest resonance and thunderous presence.\n' : '';
    return `# AUDIO PROFILE: ${dd.characterName}
## THE SCENE: ${dd.sceneTitle}
${dd.sceneDescription}

### DIRECTOR'S NOTES
Style: ${dd.style}
${smile}${res}Dynamics: ${dd.dynamics}
Pace: ${dd.pace}
Accent/Timbre: ${dd.accent}`.trim();
  }
  if (preset.presetGroup === 'podcast' && preset.podcastData) {
    const pd = preset.podcastData;
    return `${preset.description || ''}\nالمتحدث 1: ${pd.speaker1.name} (${pd.speaker1.voice}) — ${pd.speaker1.personality}\nالمتحدث 2: ${pd.speaker2.name} (${pd.speaker2.voice}) — ${pd.speaker2.personality}`.trim();
  }
  return (preset.systemInstruction || preset.description || '').trim();
};

const getPresetGroupBadge = (preset: IntroStyle): string => {
  if (preset.presetGroup === 'director') return '🎬 بروفايل المخرج';
  if (preset.presetGroup === 'podcast') return '🎙️ بودكاست';
  if (preset.isCustom) return '🎤 بريسيت المعلق الفردي';
  return '⚡ بريسيت SYNERGY';
};

export const SystemPromptModal: React.FC<SystemPromptModalProps> = ({
  isOpen,
  onClose,
  prompt,
  isEditable = false,
  onSave,
  currentVoice,
  currentStyleName,
  allPresets = [],
  sampleScript = '',
  apiKey,
}) => {
  const [localPrompt, setLocalPrompt] = useState(prompt);
  const [localVoice, setLocalVoice] = useState(currentVoice || (ALL_VOICES[0] ? ALL_VOICES[0].name : ''));
  const [activeView, setActiveView] = useState<'CURRENT' | 'ALL_PRESETS'>('CURRENT');
  const [presetSearch, setPresetSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isAutoImproving, setIsAutoImproving] = useState(false);
  const [preAutoPrompt, setPreAutoPrompt] = useState<string | null>(null);
  const [autoError, setAutoError] = useState<string | null>(null);

  // Sync local state when modal opens or props change
  useEffect(() => {
    setLocalPrompt(prompt);
    if (currentVoice) {
      setLocalVoice(currentVoice);
    }
  }, [prompt, currentVoice]);

  useEffect(() => {
    if (isOpen) {
      setActiveView('CURRENT');
      setAutoError(null);
      setPreAutoPrompt(null);
    }
  }, [isOpen]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Focus Trap and Management
  useEffect(() => {
    if (!isOpen) return;

    const modalElement = document.getElementById('system-prompt-modal');
    const previousActiveElement = document.activeElement as HTMLElement;

    if (modalElement) {
      const textarea = modalElement.querySelector('textarea');
      if (isEditable && textarea && activeView === 'CURRENT') {
        textarea.focus();
      } else if (!modalElement.contains(document.activeElement)) {
        const focusableElements = modalElement.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length > 0) {
          (focusableElements[0] as HTMLElement).focus();
        } else {
          modalElement.focus();
        }
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!modalElement) return;
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const focusableElements = modalElement.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) {
          e.preventDefault();
          return;
        }
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;
        if (e.shiftKey) {
          if (document.activeElement === firstElement || document.activeElement === modalElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousActiveElement?.focus();
    };
  }, [isOpen, isEditable, activeView]);

  const copyTextToClipboard = async (textToCopy: string, id: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const ta = document.createElement('textarea');
        ta.value = textToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // ignore
    }
  };

  const handleAutoInstructions = async () => {
    if (isAutoImproving) return;
    setIsAutoImproving(true);
    setAutoError(null);
    try {
      const improved = await autoImproveInstructions(localPrompt, localVoice, sampleScript, apiKey);
      if (improved) {
        setPreAutoPrompt(localPrompt);
        setLocalPrompt(improved);
      }
    } catch (err: any) {
      setAutoError(err?.message || 'فشل تحسين التعليمات تلقائياً.');
    } finally {
      setIsAutoImproving(false);
    }
  };

  const handleUndoAutoInstructions = () => {
    if (preAutoPrompt !== null) {
      setLocalPrompt(preAutoPrompt);
      setPreAutoPrompt(null);
      setAutoError(null);
    }
  };

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return allPresets.filter((p) => {
      const inst = getPresetSystemInstruction(p);
      if (!inst) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.defaultVoice.toLowerCase().includes(q) ||
        inst.toLowerCase().includes(q)
      );
    });
  }, [allPresets, presetSearch]);

  const handleCopyAllPresets = () => {
    const combined = filteredPresets
      .map((p) => {
        const inst = getPresetSystemInstruction(p);
        return `=== ${p.name} (الصوت: ${p.defaultVoice} | ${getPresetGroupBadge(p)}) ===\n${inst}`;
      })
      .join('\n\n----------------------------------------\n\n');
    copyTextToClipboard(combined, '__ALL__');
  };

  const handleSave = () => {
    if (onSave) {
      onSave(localPrompt, localVoice);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-modal-title"
      dir="rtl"
    >
      <div
        id="system-prompt-modal"
        tabIndex={-1}
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-[#1e1e1e] border-4 border-bauhaus-black shadow-2xl outline-none text-[#f5f5f4]"
      >
        {/* Header */}
        <div className="bg-yellow-400 border-b-4 border-bauhaus-black p-4 md:p-5 flex flex-wrap justify-between items-center gap-3 flex-shrink-0 text-black">
          <div className="flex flex-col gap-0.5">
            <h2 id="prompt-modal-title" className="text-lg md:text-2xl font-black uppercase flex items-center gap-2.5">
              <span>⚙️</span>
              <span>
                {isEditable
                  ? 'تعديل تعليمات النظام (System Instructions)'
                  : `معاينة ونسخ تعليمات النظام (${currentStyleName || 'SYSTEM INSTRUCTIONS'})`}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center bg-[#181818] border-3 border-black text-yellow-400 hover:bg-black hover:text-white transition-colors text-xl font-black cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Sub-Tabs Bar: Current vs All Presets Library */}
        <div className="bg-[#161616] border-b-2 border-[#333333] px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('CURRENT')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer border ${
                activeView === 'CURRENT'
                  ? 'bg-yellow-400 text-black border-yellow-400 shadow-sm'
                  : 'bg-[#242424] text-[#d6d3d1] border-[#383838] hover:border-yellow-400 hover:text-yellow-400'
              }`}
            >
              📄 {isEditable ? 'النمط اليدوي الحالي' : 'التعليمات الحالية'}
            </button>

            {allPresets.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveView('ALL_PRESETS')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                  activeView === 'ALL_PRESETS'
                    ? 'bg-yellow-400 text-black border-yellow-400 shadow-sm'
                    : 'bg-[#242424] text-[#d6d3d1] border-[#383838] hover:border-yellow-400 hover:text-yellow-400'
                }`}
              >
                <span>📚</span>
                <span>تعليمات جميع البريسيتات للنسخ ({allPresets.length})</span>
              </button>
            )}
          </div>

          {activeView === 'ALL_PRESETS' && filteredPresets.length > 0 && (
            <button
              type="button"
              onClick={handleCopyAllPresets}
              className="px-3.5 py-1.5 rounded-lg text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/50 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <span>{copiedId === '__ALL__' ? '✓' : '📋'}</span>
              <span>{copiedId === '__ALL__' ? 'تم نسخ جميع التعليمات!' : 'نسخ تعليمات جميع البريسيتات'}</span>
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-0 flex-1 overflow-y-auto custom-scrollbar bg-[#1e1e1e] flex flex-col min-h-0 text-[#f5f5f4]">
          {activeView === 'ALL_PRESETS' ? (
            <div className="p-4 md:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <input
                  type="text"
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  placeholder="🔍 ابحث باسم البريسيت أو الصوت أو نص التوجيه..."
                  className="flex-1 px-3 py-2 bg-[#141414] border-2 border-amber-400/50 focus:border-yellow-400 rounded-lg text-xs font-bold text-[#f5f5f4] outline-none"
                />
                <span className="text-xs font-bold text-[#a8a29e] self-center">
                  عدد النتائج: {filteredPresets.length}
                </span>
              </div>

              <div className="space-y-3">
                {filteredPresets.map((p) => {
                  const inst = getPresetSystemInstruction(p);
                  const isCopied = copiedId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="bg-[#161616] border-2 border-[#333333] hover:border-yellow-400/50 rounded-xl p-3.5 md:p-4 space-y-2.5 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2c2c2c] pb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-sm text-yellow-400">{p.name}</span>
                          <span className="px-2 py-0.5 rounded bg-[#262626] border border-[#3a3a3a] text-[10px] font-bold text-[#d6d3d1]">
                            {getPresetGroupBadge(p)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300">
                            🎙️ {p.defaultVoice}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyTextToClipboard(inst, p.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                            isCopied
                              ? 'bg-emerald-600 text-white border-emerald-400'
                              : 'bg-yellow-400 hover:bg-yellow-300 text-black border-black'
                          }`}
                        >
                          <span>{isCopied ? '✓' : '📋'}</span>
                          <span>{isCopied ? 'تم النسخ!' : 'نسخ'}</span>
                        </button>
                      </div>
                      <pre
                        dir="auto"
                        className="select-text whitespace-pre-wrap font-mono text-xs leading-relaxed p-3 bg-[#111111] border border-[#2c2c2c] text-[#f5f5f4] rounded-lg selection:bg-yellow-400 selection:text-black"
                      >
                        {inst}
                      </pre>
                    </div>
                  );
                })}
                {filteredPresets.length === 0 && (
                  <div className="py-10 text-center text-sm font-bold text-[#a8a29e]">
                    لا توجد بريسيتات مطابقة لبحثك.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 md:p-8 flex-1 flex flex-col gap-5">
              {/* Voice Selector (Editable Mode Only) */}
              {isEditable && (
                <div className="bg-[#262626] border-3 border-bauhaus-black p-4 md:p-5 rounded-lg text-[#f5f5f4]">
                  <label className="block text-sm font-black uppercase mb-2 text-yellow-400">
                    الصوت المعتمد للنمط (Voice Persona)
                  </label>
                  <div className="relative">
                    <select
                      value={localVoice}
                      onChange={(e) => setLocalVoice(e.target.value)}
                      className="w-full appearance-none p-3 border-2 border-bauhaus-black font-bold text-sm bg-[#181818] text-[#f5f5f4] focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                    >
                      {ALL_VOICES.map((v) => (
                        <option key={v.name} value={v.name} className="bg-[#181818] text-[#f5f5f4]">
                          {v.name} — {v.style} ({v.ssmlGender === 'FEMALE' ? 'أنثى' : 'ذكر'})
                        </option>
                      ))}
                    </select>
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none font-bold text-xs text-yellow-400">
                      ▼
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-[#a8a29e] font-bold">
                    اختر الصوت الذي ينسجم بصورة مثالية مع شخصية هذا النمط السينمائي.
                  </p>
                </div>
              )}

              <div className="flex-1 flex flex-col">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-black uppercase text-yellow-400">
                    {isEditable ? 'نص تعليمات وتوجيهات النظام:' : 'نص التعليمات الفعلي المرسل إلى النموذج:'}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {isEditable && (
                      <>
                        <button
                          type="button"
                          onClick={handleAutoInstructions}
                          disabled={isAutoImproving}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-black border-2 border-cyan-400/80 bg-cyan-950/60 hover:bg-cyan-400 hover:text-black text-cyan-200 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-50 disabled:cursor-wait"
                          title="يحلل ما كتبته أو عبرت عنه في المربع ويحسّنه بشكل احترافي ليتماشى مع النظام"
                        >
                          <span className={isAutoImproving ? 'animate-spin' : ''}>
                            {isAutoImproving ? '⏳' : '✨'}
                          </span>
                          <span>{isAutoImproving ? 'جاري التحسين...' : 'Auto Instructions'}</span>
                        </button>

                        {preAutoPrompt !== null && (
                          <button
                            type="button"
                            onClick={handleUndoAutoInstructions}
                            className="px-3 py-1.5 rounded-lg text-xs font-black border border-amber-400/60 bg-[#262626] hover:bg-yellow-400 hover:text-black text-amber-300 transition-all cursor-pointer flex items-center gap-1"
                            title="استعادة النص الأصلي قبل التحسين"
                          >
                            <span>↩️</span>
                            <span>تراجع</span>
                          </button>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => copyTextToClipboard(isEditable ? localPrompt : prompt, '__CURRENT__')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer border-2 flex items-center gap-1.5 ${
                        copiedId === '__CURRENT__'
                          ? 'bg-emerald-600 text-white border-emerald-400'
                          : 'bg-yellow-400 hover:bg-yellow-300 text-black border-black'
                      }`}
                      title="نسخ تعليمات النظام كاملة"
                    >
                      <span>{copiedId === '__CURRENT__' ? '✓' : '📋'}</span>
                      <span>{copiedId === '__CURRENT__' ? 'تم النسخ!' : 'نسخ التعليمات'}</span>
                    </button>
                  </div>
                </div>

                {autoError && (
                  <div className="mb-2.5 p-2.5 rounded-lg bg-red-950/70 border border-red-500 text-xs font-bold text-red-200">
                    ⚠️ {autoError}
                  </div>
                )}

                {isEditable ? (
                  <div className="flex-1 flex flex-col">
                    <textarea
                      dir="auto"
                      value={localPrompt}
                      onChange={(e) => setLocalPrompt(e.target.value)}
                      className="select-text w-full flex-1 min-h-[300px] p-4 bg-[#141414] border-3 border-bauhaus-black font-mono text-sm leading-relaxed text-[#f5f5f4] focus:outline-none focus:ring-2 focus:ring-yellow-400 resize-none"
                      placeholder="اكتب فكرتك أو وصف الصوت والأسلوب الذي تريده هنا (مثلاً: صوت أنثوي عربي ناعم لإعلان عطر، أو صوت شاب حماسي لإعلان سيارة)، ثم اضغط Auto Instructions لتحويله إلى توجيهات احترافية متوافقة مع النظام..."
                    />
                    <p className="mt-2 text-xs text-[#a8a29e] font-bold">
                      تحدد التعليمات شخصية المعلق، النبرة، سرعة الإلقاء، الوقفات، والتوجيه الدرامي. يمكنك كتابة وصف بسيط ثم الضغط على <span className="text-cyan-300">Auto Instructions</span> لصياغته باحترافية.
                    </p>
                  </div>
                ) : (
                  <pre
                    dir="auto"
                    className="select-text whitespace-pre-wrap font-mono text-xs md:text-sm leading-relaxed p-4 bg-[#141414] border-2 border-[#383838] text-yellow-400 rounded-sm selection:bg-yellow-400 selection:text-black"
                  >
                    {prompt}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer for Editable Mode */}
        {isEditable && activeView === 'CURRENT' && (
          <div className="p-4 border-t-4 border-bauhaus-black bg-[#181818] flex justify-end gap-4 flex-shrink-0 text-[#f5f5f4]">
            <button
              type="button"
              onClick={onClose}
              className="font-bold uppercase text-sm px-6 py-2.5 text-[#a8a29e] hover:text-white cursor-pointer"
            >
              إلغاء / Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-6 py-2.5 font-black text-sm uppercase rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black border-2 border-black transition-all cursor-pointer shadow-hard-sm"
            >
              💾 حفظ التعليمات المحدثة
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
