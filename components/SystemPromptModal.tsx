/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useEffect, useState, useRef } from 'react';
import { BauhausButton } from './BauhausComponents';
import { ALL_VOICES } from '../voices';

interface SystemPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  prompt: string;
  isEditable?: boolean;
  onSave?: (newPrompt: string, newVoice?: string) => void;
  currentVoice?: string;
}

export const SystemPromptModal: React.FC<SystemPromptModalProps> = ({
  isOpen,
  onClose,
  prompt,
  isEditable = false,
  onSave,
  currentVoice
}) => {
  const [localPrompt, setLocalPrompt] = useState(prompt);
  const [localVoice, setLocalVoice] = useState(currentVoice || (ALL_VOICES[0] ? ALL_VOICES[0].name : ''));

  // Sync local state when props change
  useEffect(() => {
    setLocalPrompt(prompt);
    if (currentVoice) {
        setLocalVoice(currentVoice);
    }
  }, [prompt, currentVoice]);

  // Use a ref for onClose to avoid re-triggering the effect when the parent re-renders (e.g. flag cycling)
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Focus Trap and Management
  useEffect(() => {
    if (!isOpen) return;

    const modalElement = document.getElementById('system-prompt-modal');
    // Capture the element that had focus before the modal opened
    const previousActiveElement = document.activeElement as HTMLElement;

    // Set Initial Focus
    if (modalElement) {
        // Prioritize textarea in editable mode
        const textarea = modalElement.querySelector('textarea');
        if (isEditable && textarea) {
            textarea.focus();
        } 
        // If focus is not already inside the modal (e.g. via autoFocus or manual set above), force it.
        else if (!modalElement.contains(document.activeElement)) {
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
                // Shift + Tab
                if (document.activeElement === firstElement || document.activeElement === modalElement) {
                    e.preventDefault();
                    lastElement.focus();
                }
            } else {
                // Tab
                if (document.activeElement === lastElement) {
                    e.preventDefault();
                    firstElement.focus();
                }
            }
        }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        // Restore focus when modal closes
        previousActiveElement?.focus();
    };
    // Exclude onClose from dependencies to prevent re-running on parent re-renders
  }, [isOpen, isEditable]);

  const handleSave = () => {
    if (onSave) {
      onSave(localPrompt, localVoice);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-modal-title"
      dir="rtl"
    >
      <div 
        id="system-prompt-modal"
        tabIndex={-1}
        className="relative w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#1e1e1e] border-4 border-bauhaus-black shadow-2xl outline-none text-[#f5f5f4]"
      >
        
        {/* Header */}
        <div className="bg-yellow-400 border-b-4 border-bauhaus-black p-4 md:p-6 flex justify-between items-center flex-shrink-0 text-black">
          <h2 id="prompt-modal-title" className="text-xl md:text-2xl font-black uppercase flex items-center gap-3">
             <span>⚙️</span>
             <span>{isEditable ? 'تعديل تعليمات النظام (System Instructions)' : 'معاينة تعليمات النظام (System Instructions Preview)'}</span>
          </h2>
          <button 
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center bg-[#181818] border-3 border-black text-yellow-400 hover:bg-black hover:text-white transition-colors text-xl font-black cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-0 flex-1 overflow-y-auto custom-scrollbar bg-[#1e1e1e] flex flex-col min-h-0 text-[#f5f5f4]">
          <div className="p-4 md:p-8 flex-1 flex flex-col gap-6">
            
            {/* Voice Selector (Editable Mode Only) */}
            {isEditable && (
              <div className="bg-[#262626] border-3 border-bauhaus-black p-4 md:p-6 rounded-lg text-[#f5f5f4]">
                 <label className="block text-sm font-black uppercase mb-2 text-yellow-400">الصوت المعتمد للنمط (Voice Persona)</label>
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
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none font-bold text-xs text-yellow-400">▼</div>
                 </div>
                 <p className="mt-2 text-xs text-[#a8a29e] font-bold">اختر الصوت الذي ينسجم بصورة مثالية مع شخصية هذا النمط السينمائي.</p>
              </div>
            )}

            <div className="flex-1 flex flex-col">
                <div className="mb-2 flex items-center justify-between">
                     <span className="text-sm font-black uppercase text-yellow-400">
                        {isEditable ? 'نص تعليمات وتوجيهات النظام:' : 'نص التعليمات الفعلي المرسل إلى النموذج:'}
                     </span>
                </div>
                
                {isEditable ? (
                    <div className="flex-1 flex flex-col">
                        <textarea 
                            value={localPrompt}
                            onChange={(e) => setLocalPrompt(e.target.value)}
                            className="w-full flex-1 min-h-[300px] p-4 bg-[#141414] border-3 border-bauhaus-black font-mono text-sm leading-relaxed text-[#f5f5f4] focus:outline-none focus:ring-2 focus:ring-yellow-400 resize-none"
                            placeholder="اكتب تعليمات النظام وتوجيهات المخرج الصوتي هنا..."
                        />
                        <p className="mt-2 text-xs text-[#a8a29e] font-bold">
                            تحدد التعليمات شخصية المعلق، النبرة، سرعة الإلقاء، الوقفات، والتوجيه الدرامي.
                        </p>
                    </div>
                ) : (
                    <pre className="whitespace-pre-wrap font-mono text-xs md:text-sm leading-relaxed p-4 bg-[#141414] border-2 border-[#383838] text-yellow-400 rounded-sm selection:bg-yellow-400 selection:text-black">
                        {prompt}
                    </pre>
                )}
            </div>
          </div>
        </div>

        {/* Footer for Editable Mode */}
        {isEditable && (
            <div className="p-4 border-t-4 border-bauhaus-black bg-[#181818] flex justify-end gap-4 flex-shrink-0 text-[#f5f5f4]">
                <button 
                    onClick={onClose}
                    className="font-bold uppercase text-sm px-6 py-2.5 text-[#a8a29e] hover:text-white cursor-pointer"
                >
                    إلغاء / Cancel
                </button>
                <button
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