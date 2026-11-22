/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { INTRO_STYLES } from '../constants';
import { getIcon, getColorClass } from './BauhausComponents';
import { IntroStyle } from '../types';

export interface PresetCategory {
  id: 'all' | 'custom' | 'cinematic' | 'podcast' | 'documentary' | 'social';
  label: string;
  icon: string;
}

export const PRESET_CATEGORIES: PresetCategory[] = [
  { id: 'all', label: 'الكل (جميع البريسيتات)', icon: '📁' },
  { id: 'custom', label: '⭐ بريسيتاتي المحفوظة', icon: '⭐' },
  { id: 'cinematic', label: '🎬 سينمائي وإعلانات', icon: '🎬' },
  { id: 'podcast', label: '🎙️ بودكاست ومقابلات', icon: '🎙️' },
  { id: 'documentary', label: '📜 وثائقي وشروحات', icon: '📜' },
  { id: 'social', label: '⚡ سوشيال ميديا وموشن', icon: '⚡' },
];

interface StyleSelectorProps {
  selectedStyle: IntroStyle;
  onSelect: (style: IntroStyle) => void;
  onCustomize: () => void;
  customPresets?: IntroStyle[];
  onDeletePreset?: (id: string) => void;
  onEditPreset?: (preset: IntroStyle) => void;
  onSaveCurrentAsPreset?: () => void;
  onExportPresets?: () => void;
  onImportPresets?: (file: File) => void;
  onExportSingle?: (preset: IntroStyle) => void;
  cloudSyncStatus?: 'idle' | 'syncing' | 'synced' | 'error';
  onSyncPresets?: () => void;
  uiStyle?: 'modern' | 'classic';
  theme?: 'dark' | 'light';
}

interface StyleButtonProps {
  style: IntroStyle;
  isSelected: boolean;
  onClick: () => void;
  effectiveAvatarSrc?: string;
  onDelete?: (e: React.MouseEvent) => void;
  onEdit?: (e: React.MouseEvent) => void;
  onExportSingle?: (e: React.MouseEvent) => void;
  uiStyle?: 'modern' | 'classic';
  theme?: 'dark' | 'light';
}

const StyleButton: React.FC<StyleButtonProps> = ({ 
  style, 
  isSelected, 
  onClick, 
  effectiveAvatarSrc,
  onDelete,
  onEdit, 
  onExportSingle,
  uiStyle = 'modern',
  theme = 'dark',
}) => {
  const [imgError, setImgError] = useState(false);
  const isDark = theme === 'dark';

  if (uiStyle === 'modern') {
    return (
      <div
        onClick={onClick}
        className={`
          group relative flex items-center justify-between p-3 rounded-xl transition-all cursor-pointer border mb-1.5 select-none
          ${isSelected 
            ? isDark
              ? 'bg-[#121212] border-2 border-yellow-400 ring-1 ring-yellow-400/50 shadow-md' 
              : 'bg-[#2a2a2a] border-2 border-yellow-400 ring-1 ring-yellow-400/40 shadow-sm'
            : isDark
            ? 'bg-[#0d0d0d] border border-white/10 hover:border-yellow-500/50 hover:bg-[#141414]'
            : 'bg-[#222222] border border-[#383838] hover:border-yellow-400 hover:bg-[#282828] shadow-xs'
          }
        `}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className={`
            w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center border overflow-hidden transition-all
            ${isSelected 
              ? 'bg-yellow-400 text-black border-yellow-400 font-black' 
              : isDark
              ? 'bg-[#1e1e1e] text-white border-white/10'
              : 'bg-[#181818] text-[#f5f5f4] border-[#383838]'
            }
          `}>
            {effectiveAvatarSrc && !imgError ? (
              <img 
                src={effectiveAvatarSrc} 
                alt={style.name} 
                className="w-full h-full object-cover"
                onError={() => setImgError(true)}
              />
            ) : (
              getIcon(style.icon, "w-4 h-4")
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className={`font-black text-xs truncate ${
                isSelected 
                  ? 'text-yellow-400' 
                  : isDark ? 'text-white' : 'text-[#f5f5f4]'
              }`}>
                {style.name}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              {style.defaultVoice && (
                <span className={`text-[10px] font-mono font-bold ${
                  isSelected
                    ? 'text-yellow-200/90'
                    : isDark ? 'text-gray-400' : 'text-[#a8a29e]'
                }`}>
                  🎙️ {style.defaultVoice}
                </span>
              )}
              {style.isCustom && (
                <span className={`text-[9px] font-black px-1.5 py-0.2 rounded ${
                  isDark ? 'bg-yellow-400/20 text-yellow-400 border border-yellow-500/30' : 'bg-yellow-400/20 text-yellow-400 border border-yellow-500/40'
                }`}>
                  مخصص
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons & Indicator */}
        <div className="flex items-center gap-1 flex-shrink-0 mr-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
          {style.isCustom && onExportSingle && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onExportSingle(e);
              }}
              title="تصدير هذا البريسيت بمفرده (JSON)"
              className={`w-6 h-6 flex items-center justify-center rounded-lg text-xs transition-colors cursor-pointer border ${
                isDark
                  ? 'bg-yellow-400/10 border-yellow-500/30 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                  : 'bg-[#1e1e1e] border-[#383838] text-yellow-400 hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
              }`}
            >
              📤
            </button>
          )}
          {style.isCustom && onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(e);
              }}
              title="تعديل هذا البريسيت"
              className={`w-6 h-6 flex items-center justify-center rounded-lg text-xs transition-colors cursor-pointer border ${
                isDark
                  ? 'bg-yellow-400/10 border-yellow-500/30 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                  : 'bg-[#1e1e1e] border-[#383838] text-yellow-400 hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
              }`}
            >
              ✏️
            </button>
          )}
          {style.isCustom && onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(e);
              }}
              title="حذف هذا البريسيت"
              className={`w-6 h-6 flex items-center justify-center rounded-lg text-xs transition-colors cursor-pointer border ${
                isDark
                  ? 'bg-yellow-400/10 border-yellow-500/30 text-yellow-400 hover:bg-black hover:text-yellow-400'
                  : 'bg-[#1e1e1e] border-[#383838] text-yellow-400 hover:bg-black hover:text-yellow-400 hover:border-yellow-400'
              }`}
            >
              ✕
            </button>
          )}
          {isSelected && (
            <div className="w-2.5 h-2.5 rounded-full mr-1 bg-yellow-400 ring-2 ring-yellow-400/40 animate-pulse"></div>
          )}
        </div>
      </div>
    );
  }

  // Classic Bauhaus Mode (With Full Light & Dark Support)
  return (
    <div
      onClick={onClick}
      className={`
        group relative flex items-center justify-between p-3.5 text-right border-b-2 transition-all cursor-pointer select-none
        ${isSelected 
          ? 'bg-yellow-400 text-black border-yellow-400 font-black'
          : isDark
          ? 'bg-[#121212] border-white/10 text-white hover:bg-[#1a1a1a]'
          : 'bg-[#222222] border-[#383838] text-[#f5f5f4] hover:bg-[#2a2a2a] hover:text-yellow-400'
        }
      `}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className={`
          w-9 h-9 flex-shrink-0 flex items-center justify-center border-2 overflow-hidden
          ${isSelected 
            ? 'bg-black text-yellow-400 border-black'
            : isDark
            ? 'bg-black text-white border-white/20'
            : 'bg-[#181818] text-[#f5f5f4] border-[#383838]'
          }
        `}>
          {effectiveAvatarSrc && !imgError ? (
            <img 
              src={effectiveAvatarSrc} 
              alt={style.name} 
              className="w-full h-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            getIcon(style.icon, "w-4 h-4")
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-black text-xs truncate">{style.name}</span>
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            {style.defaultVoice && (
              <span className={`text-[10px] font-mono ${
                isSelected 
                  ? isDark ? 'text-black/80' : 'text-yellow-300' 
                  : isDark ? 'text-gray-400' : 'text-gray-600'
              }`}>
                🎙️ {style.defaultVoice}
              </span>
            )}
            {style.isCustom && (
              <span className={`text-[9px] font-black px-1.5 py-0.2 rounded border ${
                isSelected 
                  ? 'bg-black text-yellow-400 border-black' 
                  : 'bg-yellow-400 text-black border-black'
              }`}>
                مخصص
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 mr-1 flex-shrink-0">
        {style.isCustom && onExportSingle && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onExportSingle(e);
            }}
            title="تصدير"
            className="w-6 h-6 flex items-center justify-center bg-white text-black border border-black text-xs hover:bg-yellow-300 cursor-pointer"
          >
            📤
          </button>
        )}
        {style.isCustom && onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(e);
            }}
            title="تعديل"
            className="w-6 h-6 flex items-center justify-center bg-white text-black border border-black text-xs hover:bg-yellow-300 cursor-pointer"
          >
            ✏️
          </button>
        )}
        {style.isCustom && onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(e);
            }}
            title="حذف"
            className="w-6 h-6 flex items-center justify-center bg-white text-black border border-black text-xs hover:bg-black hover:text-yellow-400 cursor-pointer"
          >
            ✕
          </button>
        )}
        {isSelected && (
          <div className={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-black' : 'bg-yellow-400'}`}></div>
        )}
      </div>
    </div>
  );
};

export const StyleSelector: React.FC<StyleSelectorProps> = ({ 
  selectedStyle, 
  onSelect, 
  onCustomize,
  customPresets = [],
  onDeletePreset,
  onEditPreset,
  onSaveCurrentAsPreset,
  onExportPresets,
  onImportPresets,
  onExportSingle,
  cloudSyncStatus = 'idle',
  onSyncPresets,
  uiStyle = 'modern',
  theme = 'dark',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PresetCategory['id']>('all');
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);

  const isDark = theme === 'dark';

  // Close category dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target as Node)) {
        setIsCategoryDropdownOpen(false);
      }
    };
    if (isCategoryDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isCategoryDropdownOpen]);

  // Map category to style IDs
  const matchCategory = (styleId: string, isCustom?: boolean): boolean => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'custom') return Boolean(isCustom);
    if (selectedCategory === 'cinematic') {
      return ['arabic_trailer', 'trailer', 'drama_actor', 'perfume'].includes(styleId);
    }
    if (selectedCategory === 'podcast') {
      return ['podcast_host'].includes(styleId);
    }
    if (selectedCategory === 'documentary') {
      return ['documentary', 'tech_review', 'audiobook', 'meditation'].includes(styleId);
    }
    if (selectedCategory === 'social') {
      return ['radio_dj', 'sports', 'scifi_ai'].includes(styleId);
    }
    return true;
  };

  const filteredCustomPresets = useMemo(() => {
    return customPresets.filter(p => {
      const matchesSearch = !searchQuery || 
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCat = matchCategory(p.id, true);
      return matchesSearch && matchesCat;
    });
  }, [customPresets, searchQuery, selectedCategory]);

  const filteredStandardPresets = useMemo(() => {
    return INTRO_STYLES.filter(p => {
      const matchesSearch = !searchQuery || 
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCat = matchCategory(p.id, false);
      return matchesSearch && matchesCat;
    });
  }, [searchQuery, selectedCategory]);

  const currentCategoryObj = useMemo(() => {
    return PRESET_CATEGORIES.find(c => c.id === selectedCategory) || PRESET_CATEGORIES[0];
  }, [selectedCategory]);

  const handleCategorySelect = (categoryId: PresetCategory['id']) => {
    setSelectedCategory(categoryId);
    // Requirement 1: It should open when clicked and automatically close after a selection is made.
    setIsCategoryDropdownOpen(false);
  };

  return (
    <div 
      className={`flex flex-col h-full transition-colors select-none text-right ${
        isDark ? 'bg-[#0a0a0a] text-white' : 'bg-[#1a1a1a] text-[#f5f5f4]'
      }`} 
      dir="rtl"
    >
      {/* Top Actions: Save Preset & Search & Category Selector */}
      <div 
        className={`p-3 border-b space-y-2.5 flex-shrink-0 ${
          uiStyle === 'modern'
            ? isDark
              ? 'bg-[#0e0e0e] border-white/10'
              : 'bg-[#202020] border-[#2e2e2e]'
            : isDark
            ? 'bg-[#121212] border-yellow-500/30'
            : 'bg-[#222222] border-yellow-500/30'
        }`}
      >
        {onSaveCurrentAsPreset && (
          <button
            type="button"
            onClick={onSaveCurrentAsPreset}
            className={`w-full py-2 px-3 font-black text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm ${
              uiStyle === 'modern' ? 'rounded-xl' : 'rounded-xs border-2 border-black'
            } bg-yellow-400 hover:bg-yellow-300 text-black`}
          >
            <span>💾</span>
            <span>+ حفظ كـ بريسيت مخصص</span>
          </button>
        )}

        {/* Quick Edit Current Preset button */}
        {selectedStyle.isCustom && onEditPreset && (
          <button
            type="button"
            onClick={() => onEditPreset(selectedStyle)}
            className={`w-full py-1.5 px-3 font-black text-[11px] uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
              uiStyle === 'modern' ? 'rounded-xl border' : 'border-2 border-black'
            } ${
              isDark
                ? 'bg-[#181818] border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                : 'bg-[#262626] border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black'
            }`}
          >
            <span>✏️</span>
            <span className="truncate">تعديل البريسيت ({selectedStyle.name})</span>
          </button>
        )}

        {/* Search Input Box */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 بحث في البريسيتات..."
            className={`w-full py-1.5 px-3 text-xs font-bold outline-none transition-all ${
              uiStyle === 'modern' ? 'rounded-lg border' : 'border-2 border-black'
            } ${
              isDark
                ? 'bg-[#161616] border-white/15 text-white placeholder-gray-500 focus:border-yellow-400'
                : 'bg-[#262626] border-[#383838] text-[#f5f5f4] placeholder-[#78716c] focus:border-yellow-400'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {/* REQUIREMENT 1: PRESET CATEGORY MODERN DROPDOWN SELECTOR */}
        <div className="relative" ref={categoryDropdownRef}>
          <button
            type="button"
            onClick={() => setIsCategoryDropdownOpen(prev => !prev)}
            className={`
              w-full py-1.5 px-2.5 text-xs font-bold transition-all flex items-center justify-between cursor-pointer shadow-2xs
              ${uiStyle === 'modern' ? 'rounded-lg border' : 'border-2 border-black'}
              ${
                isDark
                  ? 'bg-[#161616] border-white/20 text-yellow-400 hover:border-yellow-400'
                  : 'bg-[#262626] border-[#3a3a3a] text-yellow-400 hover:border-yellow-400'
              }
            `}
            title="اختر تصنيف البريسيتات لتصفية القائمة"
            aria-haspopup="true"
            aria-expanded={isCategoryDropdownOpen}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm">{currentCategoryObj.icon}</span>
              <span className="font-black truncate text-[11px]">
                {currentCategoryObj.label}
              </span>
            </div>
            <span className={`text-[10px] transition-transform ${isCategoryDropdownOpen ? 'rotate-180 text-yellow-400' : 'text-gray-400'}`}>
              ▾
            </span>
          </button>

          {/* Dropdown Menu */}
          {isCategoryDropdownOpen && (
            <div
              className={`
                absolute top-full mt-1.5 right-0 left-0 z-40 shadow-xl overflow-hidden py-1 transition-all
                ${uiStyle === 'modern' ? 'rounded-xl border' : 'border-2 border-black'}
                ${
                  isDark
                    ? 'bg-[#141414] border-yellow-500/40 text-white shadow-2xl'
                    : 'bg-[#262626] border-yellow-500/40 text-[#f5f5f4] shadow-2xl'
                }
              `}
            >
              {PRESET_CATEGORIES.map(category => {
                const isCatSelected = selectedCategory === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleCategorySelect(category.id)}
                    className={`
                      w-full flex items-center justify-between px-3 py-2 text-xs font-bold transition-all text-right cursor-pointer
                      ${
                        isCatSelected
                          ? 'bg-yellow-400 text-black font-black'
                          : isDark
                          ? 'hover:bg-white/10 text-gray-200'
                          : 'hover:bg-[#333333] text-[#f5f5f4]'
                      }
                    `}
                  >
                    <div className="flex items-center gap-2">
                      <span>{category.icon}</span>
                      <span>{category.label}</span>
                    </div>
                    {isCatSelected && <span>✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Export / Import / Sync Action Pills */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExportPresets}
            className={`flex-1 py-1.5 px-2 text-[11px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1 ${
              uiStyle === 'modern' ? 'rounded-lg border' : 'border border-black'
            } ${
              isDark
                ? 'bg-[#161616] border-white/15 text-white hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
                : 'bg-[#262626] border-[#383838] text-[#f5f5f4] hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
            }`}
            title="تصدير بريسيت محدد، أو عدة بريسيتات معينة، أو الكل كـ JSON"
          >
            <span>📤</span>
            <span>تصدير</span>
          </button>

          <label
            className={`flex-1 py-1.5 px-2 text-[11px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1 ${
              uiStyle === 'modern' ? 'rounded-lg border' : 'border border-black'
            } ${
              isDark
                ? 'bg-[#161616] border-white/15 text-white hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
                : 'bg-[#262626] border-[#383838] text-[#f5f5f4] hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
            }`}
            title="استيراد بريسيتات من ملف JSON"
          >
            <span>📥</span>
            <span>استيراد</span>
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && onImportPresets) {
                  onImportPresets(file);
                  e.target.value = '';
                }
              }}
            />
          </label>

          {onSyncPresets && (
            <button
              type="button"
              onClick={onSyncPresets}
              title="تحديث المزامنة السحابية أونلاين"
              className={`p-1.5 text-xs transition-all cursor-pointer flex-shrink-0 ${
                uiStyle === 'modern' ? 'rounded-lg border' : 'border border-black'
              } ${
                isDark
                  ? 'bg-[#161616] border-white/15 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                  : 'bg-[#262626] border-[#383838] text-yellow-400 hover:bg-yellow-400 hover:text-black'
              }`}
            >
              🔄
            </button>
          )}
        </div>
      </div>

      {/* Presets List Scrollable Area */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-2.5 space-y-3 custom-scrollbar">
        {/* Custom Presets Section */}
        {filteredCustomPresets.length > 0 && (
          <div>
            <div className="flex items-center justify-between px-2 py-1 mb-1 text-[11px] font-bold">
              <span className="flex items-center gap-1.5">
                <span className="text-yellow-400 font-black">⭐ بريسيتاتي المحفوظة</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-yellow-400/20 text-yellow-400">
                  {filteredCustomPresets.length}
                </span>
              </span>
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded font-black ${
                  cloudSyncStatus === 'synced'
                    ? 'bg-yellow-400/20 text-yellow-400 border border-yellow-500/40'
                    : cloudSyncStatus === 'syncing'
                    ? 'bg-yellow-400 text-black animate-pulse'
                    : isDark ? 'bg-gray-800 text-gray-300' : 'bg-[#262626] text-gray-300'
                }`}
              >
                {cloudSyncStatus === 'syncing' ? '⏳ مزامنة...' : '☁️ سحابي'}
              </span>
            </div>
            <div className="space-y-1">
              {filteredCustomPresets.map((preset) => (
                <StyleButton
                  key={preset.id}
                  style={preset}
                  isSelected={selectedStyle.id === preset.id}
                  onClick={() => onSelect(preset)}
                  onEdit={() => onEditPreset && onEditPreset(preset)}
                  onDelete={() => onDeletePreset && onDeletePreset(preset.id)}
                  onExportSingle={() => onExportSingle && onExportSingle(preset)}
                  uiStyle={uiStyle}
                  theme={theme}
                />
              ))}
            </div>
          </div>
        )}

        {/* Standard Preset Styles */}
        {filteredStandardPresets.length > 0 && (
          <div>
            <div className="px-2 py-1 mb-1 text-[11px] font-bold flex items-center justify-between">
              <span className="text-yellow-400 font-black">
                🎬 الأنماط السينمائية الأساسية
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-yellow-400/20 text-yellow-400">
                {filteredStandardPresets.length}
              </span>
            </div>
            <div className="space-y-1">
              {filteredStandardPresets.map((style) => (
                <StyleButton
                  key={style.id}
                  style={style}
                  isSelected={selectedStyle.id === style.id}
                  onClick={() => onSelect(style)}
                  uiStyle={uiStyle}
                  theme={theme}
                />
              ))}
            </div>
          </div>
        )}

        {filteredCustomPresets.length === 0 && filteredStandardPresets.length === 0 && (
          <div className="p-6 text-center text-xs text-gray-400 font-bold">
            لا توجد بريسيتات مطابقة لهذا التصنيف أو البحث
          </div>
        )}

        {/* Custom Blank Style Button */}
        <div
          onClick={onCustomize}
          className={`
            p-3 transition-all cursor-pointer flex items-center gap-2.5 ${
              uiStyle === 'modern' ? 'rounded-xl border border-dashed' : 'border-2 border-dashed'
            }
            ${selectedStyle.id === 'custom'
              ? 'bg-yellow-400/15 border-yellow-400 text-yellow-400'
              : isDark
              ? 'bg-[#121212] border-white/15 hover:border-yellow-400 text-gray-300 hover:text-white'
              : 'bg-[#222222] border-[#383838] hover:border-yellow-400 text-[#f5f5f4]'
            }
          `}
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black bg-yellow-400 text-black">
            +
          </div>
          <div>
            <div className="font-black text-xs text-yellow-400">تخصيص نمط يدوي / Custom</div>
            <div className="text-[10px] text-gray-400">
              إنشاء توجيه صوتي حر من الصفر
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
