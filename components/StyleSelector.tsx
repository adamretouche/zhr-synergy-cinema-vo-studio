/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState } from 'react';
import { INTRO_STYLES } from '../constants';
import { getIcon, getColorClass } from './BauhausComponents';
import { IntroStyle } from '../types';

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
}) => {
  const [imgError, setImgError] = useState(false);

  if (uiStyle === 'modern') {
    return (
      <div
        onClick={onClick}
        className={`
          group relative flex items-center justify-between p-3 rounded-xl transition-all cursor-pointer border mb-1.5
          ${isSelected 
            ? 'dark:bg-amber-500/10 bg-amber-50/80 dark:border-amber-500/60 border-amber-500/80 shadow-sm ring-1 ring-amber-500/50' 
            : 'dark:bg-slate-800/40 bg-white/60 dark:border-white/5 border-slate-200/80 dark:hover:bg-slate-800/80 hover:bg-slate-100/80'
          }
        `}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className={`
            w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center border overflow-hidden transition-all
            ${isSelected 
              ? 'dark:bg-amber-500 dark:text-black bg-amber-400 text-black border-amber-500 font-bold' 
              : 'dark:bg-slate-900 dark:text-slate-200 bg-slate-100 text-slate-700 dark:border-white/10 border-slate-200'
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
              <span className={`font-bold text-xs truncate ${isSelected ? 'dark:text-amber-300 text-amber-950' : 'dark:text-slate-200 text-slate-800'}`}>
                {style.name}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              {style.defaultVoice && (
                <span className="text-[10px] font-mono dark:text-slate-400 text-slate-500">
                  🎙️ {style.defaultVoice}
                </span>
              )}
              {style.isCustom && (
                <span className="text-[9px] font-bold px-1 rounded dark:bg-amber-500/20 dark:text-amber-300 bg-amber-100 text-amber-800 border dark:border-amber-500/30 border-amber-300">
                  مخصص
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 flex-shrink-0 mr-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
          {style.isCustom && onExportSingle && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onExportSingle(e);
              }}
              title="تصدير هذا البريسيت بمفرده (JSON)"
              className="w-6 h-6 flex items-center justify-center rounded-lg bg-blue-500/20 hover:bg-blue-600 hover:text-white text-blue-400 text-xs transition-colors cursor-pointer"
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
              className="w-6 h-6 flex items-center justify-center rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-black text-amber-400 text-xs transition-colors cursor-pointer"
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
              className="w-6 h-6 flex items-center justify-center rounded-lg bg-red-500/20 hover:bg-red-600 hover:text-white text-red-400 text-xs transition-colors cursor-pointer"
            >
              ✕
            </button>
          )}
          {isSelected && (
            <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse mr-0.5"></div>
          )}
        </div>
      </div>
    );
  }

  // Classic Mode
  return (
    <div
      onClick={onClick}
      className={`
        group relative flex items-center justify-between p-4 text-left border-b-4 border-bauhaus-black transition-all cursor-pointer
        ${isSelected ? 'bg-bauhaus-black text-white' : 'hover:bg-gray-100 text-bauhaus-black'}
      `}
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div className={`
          w-10 h-10 flex-shrink-0 flex items-center justify-center border-4 border-current overflow-hidden
          ${isSelected ? 'bg-white text-black' : getColorClass(style.color, false)}
        `}>
          {effectiveAvatarSrc && !imgError ? (
            <img 
              src={effectiveAvatarSrc} 
              alt={style.name} 
              className="w-full h-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            getIcon(style.icon, "w-5 h-5")
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-bold uppercase text-sm leading-tight mb-0.5 truncate">{style.name}</div>
          {style.isCustom && (
            <span className="text-[9px] font-bold tracking-wider px-1.5 py-0.5 bg-bauhaus-yellow text-black rounded-sm uppercase">
              ⭐ مخصص (PRESET)
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {style.isCustom && onExportSingle && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onExportSingle(e);
            }}
            title="تصدير هذا البريسيت بمفرده كملف منفصل (JSON)"
            className="w-6 h-6 flex items-center justify-center rounded-sm bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs border border-bauhaus-black shadow-xs transition-colors cursor-pointer"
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
            title="تعديل هذا البريسيت (العنوان، الوصف، أو نمط اللون)"
            className="w-6 h-6 flex items-center justify-center rounded-sm bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black font-bold text-xs border border-bauhaus-black shadow-xs transition-colors cursor-pointer"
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
            className="w-6 h-6 flex items-center justify-center rounded-sm bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            ✕
          </button>
        )}
        {isSelected && (
          <div className="w-3 h-3 bg-white rounded-full animate-pulse flex-shrink-0"></div>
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
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCustomPresets = customPresets.filter(p => 
    !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredStandardPresets = INTRO_STYLES.filter(p => 
    !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (uiStyle === 'modern') {
    return (
      <div className="flex flex-col h-full dark:bg-[#0c1017] bg-slate-50 transition-colors select-none text-right" dir="rtl">
        {/* Modern Top Actions */}
        <div className="p-3 border-b dark:border-white/10 border-slate-200 dark:bg-slate-900/50 bg-white/70 backdrop-blur-xs space-y-2">
          {onSaveCurrentAsPreset && (
            <button
              onClick={onSaveCurrentAsPreset}
              className="w-full py-2 px-3 dark:bg-gradient-to-r dark:from-amber-500 dark:to-yellow-500 bg-amber-500 hover:brightness-110 text-black font-black text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
            >
              <span>💾</span>
              <span>+ حفظ كـ بريسيت مخصص</span>
            </button>
          )}

          {/* Search Box */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 بحث في البريسيتات..."
              className="w-full py-1.5 px-3 rounded-lg text-xs dark:bg-slate-800/80 bg-slate-100 border dark:border-white/10 border-slate-200 dark:text-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          {/* Export / Import / Sync Pills */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onExportPresets}
              className="flex-1 py-1.5 px-2 dark:bg-slate-800/80 bg-white hover:bg-amber-500 hover:text-black border dark:border-white/10 border-slate-200 rounded-lg text-[11px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1 dark:text-slate-200 text-slate-700"
              title="تصدير بريسيت محدد، أو عدة بريسيتات معينة، أو الكل كـ JSON"
            >
              <span>📤</span>
              <span>تصدير</span>
            </button>

            <label
              className="flex-1 py-1.5 px-2 dark:bg-slate-800/80 bg-white hover:bg-slate-700 hover:text-white border dark:border-white/10 border-slate-200 rounded-lg text-[11px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1 dark:text-slate-200 text-slate-700"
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
                className="p-1.5 dark:bg-slate-800/80 bg-white hover:bg-amber-500 hover:text-black border dark:border-white/10 border-slate-200 rounded-lg text-xs transition-all cursor-pointer flex-shrink-0"
              >
                🔄
              </button>
            )}
          </div>
        </div>

        {/* Presets List Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-3 custom-scrollbar">
          {/* Custom Presets Section */}
          {filteredCustomPresets.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 py-1 mb-1 text-[11px] font-bold text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span>⭐ بريسيتاتي المحفوظة</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full dark:bg-slate-800 bg-slate-200 text-amber-500 font-mono">
                    {filteredCustomPresets.length}
                  </span>
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                    cloudSyncStatus === 'synced'
                      ? 'dark:bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                      : cloudSyncStatus === 'syncing'
                      ? 'dark:bg-amber-950/60 text-amber-400 border border-amber-800/40 animate-pulse'
                      : 'dark:bg-slate-800 text-slate-400'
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
                    uiStyle="modern"
                  />
                ))}
              </div>
            </div>
          )}

          {/* Standard Styles Section */}
          <div>
            <div className="px-2 py-1 mb-1 text-[11px] font-bold text-slate-400 flex items-center justify-between">
              <span>🎬 الأنماط السينمائية الأساسية</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full dark:bg-slate-800 bg-slate-200 font-mono">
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
                  uiStyle="modern"
                />
              ))}
            </div>
          </div>

          {/* Blank Custom Style */}
          <div
            onClick={onCustomize}
            className={`
              p-3 rounded-xl border border-dashed transition-all cursor-pointer flex items-center gap-2.5
              ${selectedStyle.id === 'custom'
                ? 'dark:bg-amber-500/10 dark:border-amber-500 border-amber-500 shadow-sm'
                : 'dark:bg-slate-900/30 dark:border-white/10 border-slate-300 dark:hover:border-amber-500/50 hover:bg-slate-100/60'
              }
            `}
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center dark:bg-slate-800 bg-slate-200 text-amber-500 font-bold">
              +
            </div>
            <div>
              <div className="font-bold text-xs dark:text-white text-slate-800">تخصيص نمط يدوي / Custom</div>
              <div className="text-[10px] text-slate-400">إنشاء توجيه صوتي حر من الصفر</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Classic Bauhaus Layout
  return (
    <div className="flex flex-col h-full bg-bauhaus-white">
      {/* Top Action: Save Current As Preset & Export/Import */}
      {onSaveCurrentAsPreset && (
        <div className="p-2.5 border-b-4 border-bauhaus-black bg-yellow-50">
          <button
            onClick={onSaveCurrentAsPreset}
            className="w-full py-2 px-3 bg-bauhaus-yellow hover:bg-yellow-400 border-2 border-bauhaus-black font-black text-xs uppercase tracking-wide flex items-center justify-center gap-1.5 shadow-hard-sm cursor-pointer transition-all"
          >
            <span>💾</span>
            <span>+ حفظ كـ بريسيت مخصص</span>
          </button>

          {/* Quick Edit Current Preset Button if currently selected style is a custom preset */}
          {selectedStyle.isCustom && onEditPreset && (
            <button
              type="button"
              onClick={() => onEditPreset(selectedStyle)}
              className="w-full mt-1.5 py-1.5 px-3 bg-white hover:bg-yellow-100 border-2 border-bauhaus-black font-black text-[11px] uppercase tracking-wide flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all text-bauhaus-black"
              title="تعديل بيانات البريسيت المختار حالياً"
            >
              <span>✏️</span>
              <span className="truncate">تعديل البريسيت المختار ({selectedStyle.name})</span>
            </button>
          )}

          {/* Export / Import Presets Actions */}
          <div className="flex gap-1.5 mt-2">
            <button
              type="button"
              onClick={onExportPresets}
              className="flex-1 py-1 px-2 bg-white hover:bg-yellow-100 border border-bauhaus-black text-[10px] font-bold uppercase tracking-tight flex items-center justify-center gap-1 cursor-pointer transition-all shadow-sm"
              title="تصدير بريسيت محدد، أو عدة بريسيتات معينة، أو الكل كـ JSON"
            >
              <span>📤</span>
              <span>تصدير JSON</span>
            </button>
            <label
              className="flex-1 py-1 px-2 bg-white hover:bg-gray-100 border border-bauhaus-black text-[10px] font-bold uppercase tracking-tight flex items-center justify-center gap-1 cursor-pointer transition-all text-center shadow-sm"
              title="استيراد بريسيتات من ملف JSON"
            >
              <span>📥</span>
              <span>استيراد JSON</span>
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
          </div>
        </div>
      )}

      {/* Styles List */}
      <div className="flex-1 overflow-y-auto bg-bauhaus-white custom-scrollbar">
        {/* Custom Presets Section */}
        {customPresets.length > 0 && (
          <div className="border-b-4 border-bauhaus-black bg-gray-50">
            <div className="px-3 py-1.5 bg-bauhaus-black text-white text-[10px] font-black uppercase tracking-wider flex justify-between items-center">
              <div className="flex items-center gap-1.5">
                <span>بريسيتاتي المحفوظة ({customPresets.length})</span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-xs font-bold flex items-center gap-0.5 ${
                    cloudSyncStatus === 'synced'
                      ? 'bg-green-700 text-white'
                      : cloudSyncStatus === 'syncing'
                      ? 'bg-amber-600 text-white animate-pulse'
                      : 'bg-gray-600 text-white'
                  }`}
                >
                  {cloudSyncStatus === 'syncing' ? '⏳ جاري المزامنة' : '☁️ سحابي'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {onSyncPresets && (
                  <button
                    onClick={onSyncPresets}
                    title="تحديث ومزامنة البريسيتات مع السحابة أونلاين"
                    className="hover:scale-110 active:rotate-180 transition-transform cursor-pointer text-xs"
                  >
                    🔄
                  </button>
                )}
                <span className="text-bauhaus-yellow">⭐ CUSTOM</span>
              </div>
            </div>
            {customPresets.map((preset) => (
              <StyleButton
                key={preset.id}
                style={preset}
                isSelected={selectedStyle.id === preset.id}
                onClick={() => onSelect(preset)}
                onEdit={() => onEditPreset && onEditPreset(preset)}
                onDelete={() => onDeletePreset && onDeletePreset(preset.id)}
                onExportSingle={() => onExportSingle && onExportSingle(preset)}
                uiStyle="classic"
              />
            ))}
          </div>
        )}

        {/* Standard Preset Styles */}
        {INTRO_STYLES.map((style) => (
          <StyleButton
            key={style.id}
            style={style}
            isSelected={selectedStyle.id === style.id}
            onClick={() => onSelect(style)}
            uiStyle="classic"
          />
        ))}

        {/* Custom Blank Style Button */}
        <div 
          onClick={onCustomize}
          className={`
            group relative flex items-center justify-between p-4 text-left border-b-4 border-bauhaus-black transition-all cursor-pointer
            ${selectedStyle.id === 'custom' ? 'bg-bauhaus-black text-white' : 'hover:bg-gray-100 text-bauhaus-black'}
          `}
        >
          <div className="flex items-center gap-3.5">
            <div className={`
              w-10 h-10 flex-shrink-0 flex items-center justify-center border-4 border-current
              ${selectedStyle.id === 'custom' ? 'bg-white text-black' : getColorClass('white', false)}
            `}>
              {getIcon('plus', "w-5 h-5")}
            </div>
            <div>
              <div className="font-bold uppercase text-sm leading-tight mb-0.5">Custom / مخصص</div>
              <div className="text-[10px] opacity-70">إنشاء نمط صوت جديد</div>
            </div>
          </div>
          {selectedStyle.id === 'custom' && (
            <div className="w-3 h-3 bg-white rounded-full animate-pulse flex-shrink-0"></div>
          )}
        </div>
      </div>
    </div>
  );
};
