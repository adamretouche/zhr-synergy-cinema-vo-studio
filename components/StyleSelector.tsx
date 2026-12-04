/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useMemo } from 'react';
import { INTRO_STYLES } from '../constants';
import { IntroStyle } from '../types';

export type PresetGroupId = 'director' | 'podcast' | 'single' | 'synergy';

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
  theme?: 'dark' | 'light';
}

interface StyleButtonProps {
  style: IntroStyle;
  isSelected: boolean;
  onClick: () => void;
  onDelete?: (e: React.MouseEvent) => void;
  onEdit?: (e: React.MouseEvent) => void;
  onExportSingle?: (e: React.MouseEvent) => void;
  theme?: 'dark' | 'light';
  group: GroupConfig;
}

const StyleButton: React.FC<StyleButtonProps> = ({
  style,
  isSelected,
  onClick,
  onDelete,
  onEdit,
  onExportSingle,
  theme = 'dark',
  group,
}) => {
  const isDark = theme === 'dark';

  return (
    <div
      onClick={onClick}
      className={`
        group relative flex items-center justify-between p-2.5 rounded-xl transition-all cursor-pointer border mb-1.5 select-none
        ${
          isSelected
            ? `${isDark ? 'bg-[#141414]' : 'bg-[#2a2a2a]'} border-2 ${group.itemAccent} shadow-md`
            : isDark
            ? 'bg-[#0d0d0d] border-white/10 hover:border-yellow-400/60 hover:bg-[#141414]'
            : 'bg-[#222222] border-[#383838] hover:border-yellow-400/70 hover:bg-[#282828] shadow-xs'
        }
      `}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div
          className={`
            w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center border text-base transition-all
            ${isSelected ? group.iconBoxActive : group.iconBox}
          `}
        >
          <span>{group.icon}</span>
        </div>

        <div className="min-w-0 flex-1 text-right">
          <div
            className={`font-bold text-xs truncate ${
              isSelected ? group.activeTitle : 'text-white'
            }`}
          >
            {style.name}
          </div>
          <div className="text-[10px] truncate mt-0.5 text-gray-400">
            🎙️ {style.defaultVoice || 'Charon'}
          </div>
        </div>
      </div>

      {/* Action Pills for Custom Presets */}
      {style.isCustom && (
        <div
          className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-1"
          onClick={(e) => e.stopPropagation()}
        >
          {onExportSingle && (
            <button
              type="button"
              onClick={onExportSingle}
              className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white text-[10px] cursor-pointer"
              title="تصدير البريسيت"
            >
              📤
            </button>
          )}
          {onEdit && style.presetGroup !== 'director' && style.presetGroup !== 'podcast' && (
            <button
              type="button"
              onClick={onEdit}
              className="p-1 rounded hover:bg-white/10 text-yellow-400 text-[10px] cursor-pointer"
              title="تعديل البريسيت"
            >
              ✏️
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="p-1 rounded hover:bg-red-500/20 text-red-400 text-[10px] cursor-pointer"
              title="حذف البريسيت"
            >
              🗑️
            </button>
          )}
        </div>
      )}

      <span className={`w-2 h-2 rounded-full flex-shrink-0 mr-1 ${group.dotColor}`} />
    </div>
  );
};

interface GroupConfig {
  id: PresetGroupId;
  title: string;
  icon: string;
  subtitle: string;
  headerStyle: string;
  badgeStyle: string;
  panelBorder: string;
  itemAccent: string;
  iconBox: string;
  iconBoxActive: string;
  activeTitle: string;
  dotColor: string;
}

const PRESET_GROUPS: GroupConfig[] = [
  {
    id: 'director',
    title: 'بريسيت المخرج',
    icon: '🎬',
    subtitle: 'بروفايل المخرج وتوجيه المشهد',
    headerStyle: 'bg-purple-950/40 border-purple-500/60 text-purple-200 hover:border-purple-400',
    badgeStyle: 'bg-purple-500/25 text-purple-200 border border-purple-400/40',
    panelBorder: 'border-purple-500/40 bg-purple-950/15',
    itemAccent: 'border-purple-400',
    iconBox: 'bg-purple-500/15 border-purple-500/45 text-purple-200',
    iconBoxActive: 'bg-purple-500/35 border-purple-300 shadow-sm',
    activeTitle: 'text-purple-300',
    dotColor: 'bg-purple-400',
  },
  {
    id: 'podcast',
    title: 'بريسيت بودكاست',
    icon: '🎙️',
    subtitle: 'الحوار الثنائي والبودكاست المتعدد',
    headerStyle: 'bg-emerald-950/40 border-emerald-500/60 text-emerald-200 hover:border-emerald-400',
    badgeStyle: 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40',
    panelBorder: 'border-emerald-500/40 bg-emerald-950/15',
    itemAccent: 'border-emerald-400',
    iconBox: 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200',
    iconBoxActive: 'bg-emerald-500/35 border-emerald-300 shadow-sm',
    activeTitle: 'text-emerald-300',
    dotColor: 'bg-emerald-400',
  },
  {
    id: 'single',
    title: 'بريسيت المعلق الفردي',
    icon: '🎤',
    subtitle: 'بريسيتاتك المحفوظة للمعلق الفردي',
    headerStyle: 'bg-amber-950/40 border-amber-400/60 text-amber-200 hover:border-amber-300',
    badgeStyle: 'bg-amber-400/25 text-amber-200 border border-amber-400/40',
    panelBorder: 'border-amber-400/40 bg-amber-950/15',
    itemAccent: 'border-amber-400',
    iconBox: 'bg-amber-400/15 border-amber-400/45 text-amber-200',
    iconBoxActive: 'bg-amber-400/35 border-amber-300 shadow-sm',
    activeTitle: 'text-amber-300',
    dotColor: 'bg-amber-400',
  },
  {
    id: 'synergy',
    title: 'بريسيت SYNERGY',
    icon: '⚡',
    subtitle: 'القوالب الأساسية الجاهزة للنظام',
    headerStyle: 'bg-sky-950/40 border-sky-400/60 text-sky-200 hover:border-sky-300',
    badgeStyle: 'bg-sky-400/25 text-sky-200 border border-sky-400/40',
    panelBorder: 'border-sky-400/40 bg-sky-950/15',
    itemAccent: 'border-sky-400',
    iconBox: 'bg-sky-400/15 border-sky-400/45 text-sky-200',
    iconBoxActive: 'bg-sky-400/35 border-sky-300 shadow-sm',
    activeTitle: 'text-sky-300',
    dotColor: 'bg-sky-400',
  },
];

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
  theme = 'dark',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  // All preset dropdown groups start collapsed; they only open when clicked
  const [openGroups, setOpenGroups] = useState<Record<PresetGroupId, boolean>>({
    director: false,
    podcast: false,
    single: false,
    synergy: false,
  });

  const isDark = theme === 'dark';

  const toggleGroup = (id: PresetGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const groupedPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery = (p: IntroStyle) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.description && p.description.toLowerCase().includes(q));

    const director = customPresets.filter((p) => p.presetGroup === 'director' && matchesQuery(p));
    const podcast = customPresets.filter((p) => p.presetGroup === 'podcast' && matchesQuery(p));
    const single = customPresets.filter(
      (p) => p.presetGroup !== 'director' && p.presetGroup !== 'podcast' && matchesQuery(p)
    );
    const synergy = INTRO_STYLES.filter(matchesQuery);

    return { director, podcast, single, synergy };
  }, [customPresets, searchQuery]);

  return (
    <div
      className={`flex flex-col h-full transition-colors select-none text-right ${
        isDark ? 'bg-[#0a0a0a] text-white' : 'bg-[#1a1a1a] text-[#f5f5f4]'
      }`}
      dir="rtl"
    >
      {/* Top Actions: Save Preset & Search & Sync */}
      <div
        className={`p-3 border-b space-y-2.5 flex-shrink-0 ${
          isDark ? 'bg-[#0e0e0e] border-white/10' : 'bg-[#202020] border-[#2e2e2e]'
        }`}
      >
        {onSaveCurrentAsPreset && (
          <button
            type="button"
            onClick={onSaveCurrentAsPreset}
            className="w-full py-2 px-3 font-black text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black"
          >
            <span>💾</span>
            <span>+ حفظ كـ بريسيت المعلق الفردي</span>
          </button>
        )}

        {selectedStyle.isCustom &&
          selectedStyle.presetGroup !== 'director' &&
          selectedStyle.presetGroup !== 'podcast' &&
          onEditPreset && (
            <button
              type="button"
              onClick={() => onEditPreset(selectedStyle)}
              className={`w-full py-1.5 px-3 font-black text-[11px] uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 rounded-xl border ${
                isDark
                  ? 'bg-[#181818] border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                  : 'bg-[#262626] border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black'
              }`}
            >
              <span>✏️</span>
              <span className="truncate">تعديل البريسيت ({selectedStyle.name})</span>
            </button>
          )}

        {/* Search Input Box with editable yellow highlight border */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 بحث في البريسيتات..."
            className={`w-full py-1.5 px-3 text-xs font-bold outline-none transition-all rounded-lg border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 ${
              isDark
                ? 'bg-[#161616] text-white placeholder-gray-500'
                : 'bg-[#262626] text-[#f5f5f4] placeholder-[#78716c]'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* Export / Import / Sync Action Pills */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExportPresets}
            className={`flex-1 py-1.5 px-2 text-[11px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1 rounded-lg border ${
              isDark
                ? 'bg-[#161616] border-white/15 text-white hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
                : 'bg-[#262626] border-[#383838] text-[#f5f5f4] hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
            }`}
            title="تصدير البريسيتات كـ JSON"
          >
            <span>📤</span>
            <span>تصدير</span>
          </button>

          <label
            className={`flex-1 py-1.5 px-2 text-[11px] font-bold text-center transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1 rounded-lg border ${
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
              title={`مزامنة سحابية (${cloudSyncStatus})`}
              className={`p-1.5 text-xs transition-all cursor-pointer flex-shrink-0 rounded-lg border ${
                isDark
                  ? 'bg-[#161616] border-white/15 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                  : 'bg-[#262626] border-[#383838] text-yellow-400 hover:bg-yellow-400 hover:text-black'
              }`}
            >
              {cloudSyncStatus === 'syncing' ? '⏳' : '🔄'}
            </button>
          )}
        </div>
      </div>

      {/* 4 Color-Coded Collapsible Preset Dropdown Lists */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 custom-scrollbar">
        {PRESET_GROUPS.map((group) => {
          const items = groupedPresets[group.id];
          const isSearching = searchQuery.trim().length > 0;
          const isOpen = isSearching ? items.length > 0 : openGroups[group.id];

          return (
            <div key={group.id} className="rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border-2 transition-all cursor-pointer select-none ${group.headerStyle}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base flex-shrink-0">{group.icon}</span>
                  <div className="text-right min-w-0">
                    <div className="text-xs font-black truncate">{group.title}</div>
                    <div className="text-[10px] opacity-75 truncate">{group.subtitle}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full ${group.badgeStyle}`}>
                    {items.length}
                  </span>
                  <span className={`text-xs transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
                    ▾
                  </span>
                </div>
              </button>

              {isOpen && (
                <div className={`mt-1.5 p-2 rounded-xl border ${group.panelBorder}`}>
                  {items.length > 0 ? (
                    items.map((preset) => (
                      <StyleButton
                        key={preset.id}
                        style={preset}
                        isSelected={selectedStyle.id === preset.id}
                        onClick={() => onSelect(preset)}
                        onEdit={() => onEditPreset && onEditPreset(preset)}
                        onDelete={() => onDeletePreset && onDeletePreset(preset.id)}
                        onExportSingle={() => onExportSingle && onExportSingle(preset)}
                        theme={theme}
                        group={group}
                      />
                    ))
                  ) : (
                    <div className="py-3 px-2 text-center text-[11px] text-gray-400 font-bold">
                      لا توجد بريسيتات محفوظة في {group.title} بعد
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Custom Blank Style Button */}
        <div
          onClick={onCustomize}
          className={`
            p-3 transition-all cursor-pointer flex items-center gap-2.5 rounded-xl border border-dashed
            ${
              selectedStyle.id === 'custom'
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
            <div className="text-[10px] text-gray-400">إنشاء توجيه صوتي حر من الصفر</div>
          </div>
        </div>
      </div>
    </div>
  );
};
