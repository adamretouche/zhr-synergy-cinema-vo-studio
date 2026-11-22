/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { SUPPORTED_LANGUAGES } from '../constants';

interface LanguageSelectorProps {
  selectedLanguageCode: string;
  onSelectLanguage: (code: string, name: string) => void;
  theme?: 'dark' | 'light';
  uiStyle?: 'modern' | 'classic';
}

// Helper to extract flag emoji from ISO country code
export const getFlagEmoji = (countryCode?: string): string => {
  if (!countryCode || countryCode.length < 2) return '🌐';
  const clean = countryCode.trim().toUpperCase();
  if (clean === '001' || clean === 'WORLD') return '🌐';
  const codePoints = clean
    .slice(0, 2)
    .split('')
    .map(char => 127397 + char.charCodeAt(0));
  try {
    return String.fromCodePoint(...codePoints);
  } catch {
    return '🌐';
  }
};

// Popular languages pinned at the top
const POPULAR_LANGUAGE_CODES = [
  'ar-001',
  'ar-EG',
  'en-US',
  'en-GB',
  'fr-FR',
  'de-DE',
  'es-ES',
  'tr-TR',
  'hi-IN',
  'cmn-CN',
  'ja-JP',
];

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  selectedLanguageCode,
  onSelectLanguage,
  theme = 'dark',
  uiStyle = 'modern',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const activeLang = useMemo(() => {
    return (
      SUPPORTED_LANGUAGES.find(l => l.code === selectedLanguageCode) || {
        name: 'Arabic (World)',
        code: 'ar-001',
      }
    );
  }, [selectedLanguageCode]);

  const countryPart = activeLang.code.includes('-')
    ? activeLang.code.split('-')[1]
    : '001';
  const activeFlag = getFlagEmoji(countryPart);

  // Filter languages by search query
  const filteredLanguages = useMemo(() => {
    if (!search.trim()) return SUPPORTED_LANGUAGES;
    const q = search.toLowerCase();
    return SUPPORTED_LANGUAGES.filter(
      l => l.name.toLowerCase().includes(q) || l.code.toLowerCase().includes(q)
    );
  }, [search]);

  // Separate popular vs others when not searching
  const { popularList, remainingList } = useMemo(() => {
    if (search.trim()) {
      return { popularList: filteredLanguages, remainingList: [] };
    }
    const pop = SUPPORTED_LANGUAGES.filter(l => POPULAR_LANGUAGE_CODES.includes(l.code));
    const rest = SUPPORTED_LANGUAGES.filter(l => !POPULAR_LANGUAGE_CODES.includes(l.code));
    return { popularList: pop, remainingList: rest };
  }, [search, filteredLanguages]);

  const handleSelect = (code: string, name: string) => {
    onSelectLanguage(code, name);
    setIsOpen(false);
    setSearch('');
  };

  const isDark = theme === 'dark';

  return (
    <div className="relative inline-block text-right select-none" ref={dropdownRef} dir="rtl">
      {/* Trigger Button - DRAMATIZE Style */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className="flex items-center gap-2 px-3 py-2 md:px-4 md:py-2.5 text-xs md:text-sm font-black uppercase border-3 md:border-4 border-bauhaus-black bg-bauhaus-yellow text-bauhaus-black shadow-hard hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_#1A1A1A] active:translate-y-0 active:shadow-none transition-all cursor-pointer select-none"
        title="اختر لغة الإلقاء والصوت (Language Selector)"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <span className="text-base leading-none">{activeFlag}</span>
        <span className="font-mono text-xs md:text-sm font-black max-w-[130px] sm:max-w-[170px] truncate">
          {activeLang.name}
        </span>
        <span className={`text-xs font-black transition-transform ${isOpen ? 'rotate-180' : ''}`}>
          ▼
        </span>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className={`
            absolute top-full mt-1.5 right-0 w-72 sm:w-80 max-h-[380px] flex flex-col z-50 shadow-2xl overflow-hidden
            ${uiStyle === 'modern' ? 'rounded-2xl border' : 'border-4 border-black'}
            ${
              isDark
                ? 'bg-[#0f0f0f] border-yellow-500/50 text-white shadow-[0_10px_30px_rgba(0,0,0,0.8)]'
                : 'bg-white border-black text-black shadow-hard'
            }
          `}
        >
          {/* Header & Search */}
          <div
            className={`p-2.5 border-b ${
              isDark ? 'bg-[#161616] border-white/10' : 'bg-yellow-400 border-black'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[11px] font-black uppercase ${isDark ? 'text-yellow-400' : 'text-black'}`}>
                🌐 اختر لغة الصوت (Voice Language)
              </span>
              <span className={`text-[10px] font-mono ${isDark ? 'text-gray-400' : 'text-black/80'}`}>
                {SUPPORTED_LANGUAGES.length} لغة
              </span>
            </div>
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="🔍 ابحث عن لغة أو دولة..."
                className={`
                  w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border outline-none transition-all
                  ${
                    isDark
                      ? 'bg-black border-white/20 text-white placeholder-gray-500 focus:border-yellow-400'
                      : 'bg-white border-black text-black placeholder-gray-500 focus:ring-2 focus:ring-black'
                  }
                `}
                autoFocus
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Languages List */}
          <div className="flex-1 overflow-y-auto p-1.5 space-y-1 custom-scrollbar max-h-[300px]">
            {popularList.length > 0 && !search && (
              <div className="px-2 py-1 text-[10px] font-black uppercase text-yellow-400 tracking-wider">
                ⭐ اللغات الأكثر استخداماً
              </div>
            )}

            {popularList.map(lang => {
              const country = lang.code.includes('-') ? lang.code.split('-')[1] : '001';
              const flag = getFlagEmoji(country);
              const isSelected = lang.code === selectedLanguageCode;

              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleSelect(lang.code, lang.name)}
                  className={`
                    w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all text-right cursor-pointer
                    ${
                      isSelected
                        ? isDark
                          ? 'bg-yellow-400 text-black font-black'
                          : 'bg-black text-white font-black'
                        : isDark
                        ? 'hover:bg-white/10 text-gray-200'
                        : 'hover:bg-yellow-100 text-black'
                    }
                  `}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base">{flag}</span>
                    <span className="truncate">{lang.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px]">
                    <span className={isSelected ? (isDark ? 'text-black' : 'text-yellow-400') : 'text-gray-400'}>
                      {lang.code}
                    </span>
                    {isSelected && <span>✓</span>}
                  </div>
                </button>
              );
            })}

            {remainingList.length > 0 && !search && (
              <>
                <div className="px-2 pt-2 pb-1 text-[10px] font-black uppercase text-gray-400 tracking-wider border-t border-white/5 mt-1">
                  🌐 بقية اللغات المدعومة ({remainingList.length})
                </div>
                {remainingList.map(lang => {
                  const country = lang.code.includes('-') ? lang.code.split('-')[1] : '001';
                  const flag = getFlagEmoji(country);
                  const isSelected = lang.code === selectedLanguageCode;

                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleSelect(lang.code, lang.name)}
                      className={`
                        w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all text-right cursor-pointer
                        ${
                          isSelected
                            ? isDark
                              ? 'bg-yellow-400 text-black font-black'
                              : 'bg-black text-white font-black'
                            : isDark
                            ? 'hover:bg-white/10 text-gray-200'
                            : 'hover:bg-yellow-100 text-black'
                        }
                      `}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base">{flag}</span>
                        <span className="truncate">{lang.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span className={isSelected ? (isDark ? 'text-black' : 'text-yellow-400') : 'text-gray-400'}>
                          {lang.code}
                        </span>
                        {isSelected && <span>✓</span>}
                      </div>
                    </button>
                  );
                })}
              </>
            )}

            {filteredLanguages.length === 0 && (
              <div className="p-4 text-center text-xs text-gray-400">
                لا توجد لغة مطابقة لـ "{search}"
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
