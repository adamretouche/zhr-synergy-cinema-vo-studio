/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ALL_VOICES } from '../voices';
import { VoiceSettings, EmotionSettings } from '../types';

interface ConfigurationModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedVoice: string;
  onVoiceChange: (voiceName: string) => void;
  customApiKey: string;
  onCustomApiKeyChange: (key: string) => void;
  useCustomApiKey: boolean;
  onUseCustomApiKeyChange: (use: boolean) => void;
  voiceSettings: VoiceSettings;
  onVoiceSettingsChange: (settings: VoiceSettings) => void;
  emotionSettings: EmotionSettings;
  onEmotionSettingsChange: (settings: EmotionSettings) => void;
  onAnalyzeEmotion: () => void;
  isAnalyzingEmotion: boolean;
  initialTab?: 'VOICE' | 'SETTINGS' | 'EMOTION' | 'API';
  isPlatformKeyActive: boolean;
  apiHealth?: 'CONNECTED' | 'DISCONNECTED' | 'CHECKING';
  onRecheckHealth?: () => void;
  onOpenAIStudioExport?: () => void;
  defaultVoiceSettings?: VoiceSettings;
  theme?: 'dark' | 'light';
  uiStyle?: 'modern' | 'classic';
}

export const ConfigurationModal: React.FC<ConfigurationModalProps> = ({
  isOpen,
  onClose,
  selectedVoice,
  onVoiceChange,
  customApiKey,
  onCustomApiKeyChange,
  useCustomApiKey,
  onUseCustomApiKeyChange,
  voiceSettings,
  onVoiceSettingsChange,
  emotionSettings,
  onEmotionSettingsChange,
  onAnalyzeEmotion,
  isAnalyzingEmotion,
  initialTab = 'VOICE',
  isPlatformKeyActive,
  apiHealth = 'CHECKING',
  onRecheckHealth,
  onOpenAIStudioExport,
  defaultVoiceSettings,
  theme = 'dark',
  uiStyle = 'modern',
}) => {
  const [activeTab, setActiveTab] = useState<'VOICE' | 'SETTINGS' | 'EMOTION' | 'API'>(initialTab);
  const [filterGender, setFilterGender] = useState('ALL');
  const [tempApiKey, setTempApiKey] = useState(customApiKey);
  const [showKey, setShowKey] = useState(false);

  // Local state for pending changes
  const [localVoice, setLocalVoice] = useState(selectedVoice);
  const [localVoiceSettings, setLocalVoiceSettings] = useState(voiceSettings);
  const [localEmotionSettings, setLocalEmotionSettings] = useState(emotionSettings);
  const [previewPlayingVoice, setPreviewPlayingVoice] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const playVoicePreview = (voiceName: string) => {
    if (previewPlayingVoice === voiceName) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      setPreviewPlayingVoice(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }

    const audio = new Audio(`/api/voices/preview/${encodeURIComponent(voiceName)}`);
    previewAudioRef.current = audio;
    setPreviewPlayingVoice(voiceName);

    audio.onended = () => {
      setPreviewPlayingVoice(null);
      previewAudioRef.current = null;
    };
    audio.onerror = () => {
      setPreviewPlayingVoice(null);
      previewAudioRef.current = null;
    };
    audio.play().catch(() => {
      setPreviewPlayingVoice(null);
      previewAudioRef.current = null;
    });
  };

  useEffect(() => {
    if (!isOpen && previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
      setPreviewPlayingVoice(null);
    }
  }, [isOpen]);

  const prevIsOpenRef = useRef(false);

  // Initialize local state strictly when modal transitions from closed to open
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setLocalVoice(selectedVoice);
      setLocalVoiceSettings(voiceSettings);
      setLocalEmotionSettings(emotionSettings);
      setTempApiKey(customApiKey);
      setActiveTab(initialTab);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, selectedVoice, voiceSettings, emotionSettings, customApiKey, initialTab]);

  const hasChanges = useMemo(() => {
    return (
      localVoice !== selectedVoice ||
      JSON.stringify(localVoiceSettings) !== JSON.stringify(voiceSettings) ||
      JSON.stringify(localEmotionSettings) !== JSON.stringify(emotionSettings) ||
      tempApiKey !== customApiKey
    );
  }, [
    localVoice,
    selectedVoice,
    localVoiceSettings,
    voiceSettings,
    localEmotionSettings,
    emotionSettings,
    tempApiKey,
    customApiKey,
  ]);

  const handleSelectVoice = (voiceName: string) => {
    setLocalVoice(voiceName);
    // Instant apply so clicking a voice immediately selects and activates it
    onVoiceChange(voiceName);
    const vData = ALL_VOICES.find(v => v.name.toLowerCase() === voiceName.toLowerCase());
    setLocalVoiceSettings(prev => {
      let nextTone = prev.tone;
      if (vData && vData.ssmlGender === 'FEMALE') {
        if (nextTone === 'deep' || nextTone === 'gravelly') {
          nextTone = 'warm';
        }
      }
      return { ...prev, pitch: 0, tone: nextTone };
    });
  };

  const handleApply = () => {
    if (localVoice !== selectedVoice) onVoiceChange(localVoice);
    onVoiceSettingsChange(localVoiceSettings);
    onEmotionSettingsChange(localEmotionSettings);
    if (tempApiKey !== customApiKey) onCustomApiKeyChange(tempApiKey);
  };

  const [isSavingKey, setIsSavingKey] = useState(false);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);

  const handleSaveApiKey = async () => {
    if (!tempApiKey || !tempApiKey.trim()) {
      alert('يرجى إدخال مفتاح Gemini API أولاً.');
      return;
    }
    const cleanKey = tempApiKey.trim();
    setIsSavingKey(true);
    setSaveStatusMessage(null);
    try {
      const res = await fetch('/api/gemini/set-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: cleanKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        onCustomApiKeyChange(cleanKey);
        onUseCustomApiKeyChange(true);
        localStorage.setItem('synergy_custom_api_key', cleanKey);
        localStorage.setItem('synergy_use_custom_api_key', 'true');
        setSaveStatusMessage('✅ تم التحقق من مفتاح الـ API وتفعيله بنجاح! اللمبة الآن خضراء 🟢');
        if (onRecheckHealth) onRecheckHealth();
      } else {
        alert(`❌ فشل تفعيل المفتاح: ${data.error || 'يرجى التأكد من صلاحية المفتاح والاتصال.'}`);
      }
    } catch (err: any) {
      alert(`❌ خطأ في الاتصال بالخادم: ${err.message}`);
    } finally {
      setIsSavingKey(false);
    }
  };

  const updateVoiceSetting = (key: keyof VoiceSettings, value: any) => {
    setLocalVoiceSettings({ ...localVoiceSettings, [key]: value });
  };

  const updateEmotionSetting = (key: keyof EmotionSettings, value: any) => {
    setLocalEmotionSettings({ ...localEmotionSettings, [key]: value });
  };

  // Filter voices
  const filteredVoices = useMemo(() => {
    return ALL_VOICES.filter(voice => {
      const matchGender = filterGender === 'ALL' || voice.ssmlGender === filterGender;
      return matchGender;
    });
  }, [filterGender]);

  // Keyboard Event Trap
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDark = theme === 'dark';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="config-modal-title"
    >
      <div
        id="config-modal"
        className={`
          relative w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl transition-all
          ${uiStyle === 'modern' ? 'rounded-2xl border' : 'border-4 border-black'}
          ${
            isDark
              ? 'bg-[#0a0a0a] border-yellow-500/40 text-white shadow-[0_20px_60px_rgba(0,0,0,0.9)]'
              : 'bg-white border-black text-black shadow-hard'
          }
        `}
      >
        {/* Header */}
        <div
          className={`p-3.5 sm:p-4 flex justify-between items-center flex-shrink-0 border-b ${
            isDark
              ? 'bg-[#121212] border-yellow-500/30 text-yellow-400'
              : 'bg-yellow-400 border-black text-black'
          }`}
        >
          <div className="flex items-center gap-3">
            <h2 id="config-modal-title" className="text-base sm:text-xl font-black uppercase flex items-center gap-2">
              <span className="text-xl sm:text-2xl" aria-hidden="true">⚙️</span>
              <span>Configuration System / نظام الإعدادات والتحكم</span>
            </h2>
            {hasChanges && (
              <button
                onClick={handleApply}
                className={`px-3 py-1 font-black uppercase text-xs rounded transition-all cursor-pointer ${
                  isDark
                    ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                    : 'bg-black text-yellow-400 hover:bg-gray-800'
                }`}
              >
                حفظ التغييرات ✓
              </button>
            )}
          </div>
          <button
            onClick={onClose}
            className={`
              w-9 h-9 flex items-center justify-center font-black text-lg transition-colors cursor-pointer
              ${uiStyle === 'modern' ? 'rounded-xl' : 'border-2'}
              ${
                isDark
                  ? 'bg-[#1e1e1e] border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                  : 'bg-white border-black text-black hover:bg-black hover:text-white'
              }
            `}
            aria-label="Close configuration"
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs Bar */}
        <div
          className={`flex justify-between items-center border-b flex-shrink-0 overflow-x-auto no-scrollbar ${
            isDark ? 'bg-[#111111] border-white/10' : 'bg-gray-100 border-black'
          }`}
        >
          <div className="flex">
            {[
              { id: 'VOICE', label: 'المعلق الصوتي (Speaker)', icon: '🎙️' },
              { id: 'SETTINGS', label: 'لوحة التحكم بالنبرة (Voice Controls)', icon: '🎛️' },
              { id: 'EMOTION', label: 'المشاعر والتعبير (Emotion)', icon: '🎭' },
              { id: 'API', label: 'مفتاح الـ API (API Key)', icon: '🔑' },
            ].map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`
                    px-4 sm:px-6 py-2.5 sm:py-3 font-black text-xs sm:text-sm uppercase transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5
                    ${
                      isActive
                        ? isDark
                          ? 'bg-yellow-400 text-black border-b-2 border-yellow-400 shadow-sm'
                          : 'bg-black text-white border-b-4 border-yellow-400'
                        : isDark
                        ? 'text-gray-300 hover:text-yellow-400 hover:bg-white/5'
                        : 'text-black hover:bg-yellow-100'
                    }
                  `}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {onOpenAIStudioExport && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAIStudioExport();
              }}
              className={`mx-3 px-3 py-1.5 text-xs font-black uppercase rounded-lg cursor-pointer flex items-center gap-1.5 transition-all ${
                isDark
                  ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 hover:bg-yellow-400 hover:text-black'
                  : 'bg-black text-yellow-400 hover:bg-gray-800'
              }`}
              title="تصدير لتطبيق Google AI Studio والنسخ الاحتياطي"
            >
              <span>📦</span>
              <span className="hidden sm:inline">AI Studio Export</span>
            </button>
          )}
        </div>

        {/* Tab Content Body */}
        <div
          className={`p-4 sm:p-6 md:p-8 flex-1 overflow-y-auto min-h-0 custom-scrollbar ${
            isDark ? 'bg-[#0a0a0a] text-white' : 'bg-[#fafafa] text-black'
          }`}
        >
          {/* TAB 1: SPEAKER VOICE SELECTION */}
          {activeTab === 'VOICE' && (
            <div className="flex flex-col h-full" dir="rtl">
              <div className="mb-4 sm:mb-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                  <div>
                    <h3 className={`text-lg sm:text-xl font-black uppercase ${isDark ? 'text-yellow-400' : 'text-black'}`}>
                      اختر صوت المعلق (Select Speaker Voice)
                    </h3>
                    <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      انقر على أي صوت لتحديده وتفعيله فورياً
                    </p>
                  </div>
                  <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                    <div className="flex items-center gap-2">
                      <label htmlFor="gender-filter" className={`text-xs font-bold ${isDark ? 'text-gray-300' : 'text-black'}`}>
                        التصفية:
                      </label>
                      <select
                        id="gender-filter"
                        className={`
                          py-1.5 px-3 text-xs font-bold rounded-lg border outline-none cursor-pointer
                          ${
                            isDark
                              ? 'bg-[#161616] border-white/20 text-white focus:border-yellow-400'
                              : 'bg-white border-black text-black focus:ring-2 focus:ring-black'
                          }
                        `}
                        value={filterGender}
                        onChange={e => setFilterGender(e.target.value)}
                      >
                        <option value="ALL" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                          كافة الأصوات (All Genders)
                        </option>
                        <option value="MALE" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                          رجال (Male)
                        </option>
                        <option value="FEMALE" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                          نساء (Female)
                        </option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-bold ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>الصوت النشط:</span>
                      <span className={`px-2.5 py-0.5 font-mono font-black text-xs rounded border ${
                        isDark ? 'bg-yellow-400 text-black border-yellow-400' : 'bg-black text-yellow-400 border-black'
                      }`}>
                        {localVoice} 🎙️
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Grid of Voices */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3" role="radiogroup">
                {filteredVoices.map(voice => {
                  const isSelected = localVoice.toLowerCase() === voice.name.toLowerCase();
                  return (
                    <div
                      key={voice.name}
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={0}
                      onClick={() => handleSelectVoice(voice.name)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectVoice(voice.name);
                        }
                      }}
                      className={`
                        flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none
                        ${
                          isSelected
                            ? isDark
                              ? 'bg-yellow-400/15 border-yellow-400 ring-2 ring-yellow-400/50 shadow-md'
                              : 'bg-yellow-100 border-black ring-2 ring-black shadow-md'
                            : isDark
                            ? 'bg-[#121212] border-white/10 hover:border-yellow-500/50 hover:bg-[#181818]'
                            : 'bg-white border-gray-300 hover:border-black hover:bg-yellow-50'
                        }
                      `}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-5 h-5 flex-shrink-0 rounded-full flex items-center justify-center font-black text-[10px] border transition-colors ${
                            isSelected
                              ? 'bg-yellow-400 text-black border-yellow-400'
                              : isDark
                              ? 'border-gray-500 bg-black text-transparent'
                              : 'border-black bg-white text-transparent'
                          }`}
                        >
                          {isSelected ? '✓' : ''}
                        </div>
                        <div className="flex flex-col min-w-0 text-right">
                          <div className="flex items-center gap-1.5">
                            <span className={`font-black text-xs sm:text-sm truncate ${
                              isSelected
                                ? isDark
                                  ? 'text-yellow-400'
                                  : 'text-black'
                                : isDark
                                ? 'text-white'
                                : 'text-black'
                            }`}>
                              {voice.name}
                            </span>
                            {isSelected && (
                              <span className={`px-1.5 py-0.2 font-black text-[9px] rounded uppercase ${
                                isDark ? 'bg-yellow-400 text-black' : 'bg-black text-yellow-400'
                              }`}>
                                نشط ✓
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] uppercase font-bold mt-0.5 ${
                            isSelected ? (isDark ? 'text-yellow-300' : 'text-gray-900') : (isDark ? 'text-gray-400' : 'text-gray-600')
                          }`}>
                            {voice.ssmlGender === 'FEMALE' ? 'أنثى 👩' : 'رجل 👨'} • {voice.style}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={e => {
                            e.preventDefault();
                            e.stopPropagation();
                            playVoicePreview(voice.name);
                          }}
                          className={`px-2.5 py-1 text-[10px] font-black rounded-lg border transition-all flex items-center gap-1 cursor-pointer active:scale-95 ${
                            previewPlayingVoice === voice.name
                              ? 'bg-red-600 text-white border-red-600 animate-pulse'
                              : isDark
                              ? 'bg-[#1e1e1e] text-yellow-400 border-white/20 hover:bg-yellow-400 hover:text-black hover:border-yellow-400'
                              : 'bg-white text-black border-black hover:bg-yellow-400'
                          }`}
                          title="استماع فوري مجاني لنبرة هذا الصوت"
                        >
                          <span>{previewPlayingVoice === voice.name ? '⏹' : '▶'}</span>
                          <span>{previewPlayingVoice === voice.name ? 'إيقاف' : 'معاينة'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: VOICE CONTROLS & TUNING */}
          {activeTab === 'SETTINGS' && (
            <div className="space-y-6" dir="rtl">
              <div
                className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl border ${
                  isDark
                    ? 'bg-[#121212] border-yellow-500/30 text-white'
                    : 'bg-white border-black text-black'
                }`}
              >
                <div>
                  <h3 className={`text-base sm:text-lg font-black uppercase flex items-center gap-2 ${isDark ? 'text-yellow-400' : 'text-black'}`}>
                    <span>🎛️</span>
                    <span>Voice Controls & Tuning / لوحة التحكم بالصوت</span>
                  </h3>
                  <p className={`text-xs font-bold mt-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                    التحكم بسرعة الإلقاء، طبقة الصوت، والنبرة التعبيرية
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const fallback = defaultVoiceSettings || {
                      pitch: 0,
                      speed: 1.0,
                      intensity: 50,
                      style: 'natural',
                      tone: 'warm',
                      purpose: 'cinematic narration',
                      dialect: 'General American',
                    };
                    setLocalVoiceSettings({ ...fallback });
                  }}
                  className={`px-3.5 py-2 font-black text-xs uppercase rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                    isDark
                      ? 'bg-[#1a1a1a] border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                      : 'bg-white border-black text-black hover:bg-yellow-400'
                  }`}
                  title="استعادة كافة الإعدادات إلى القيم الافتراضية"
                >
                  <span>↺</span>
                  <span>استعادة الافتراضي (Reset)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                {/* Tone & Speed Adjustments */}
                <div
                  className={`p-4 rounded-xl border space-y-5 ${
                    isDark ? 'bg-[#121212] border-white/10 text-white' : 'bg-white border-black text-black'
                  }`}
                >
                  <h4 className={`text-sm font-black uppercase tracking-wider pb-1 border-b ${
                    isDark ? 'text-yellow-400 border-white/10' : 'text-black border-black'
                  }`}>
                    ضبط النبرة والسرعة (Tone & Speed)
                  </h4>

                  {/* Pitch Slider */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs sm:text-sm font-bold uppercase flex items-center gap-1.5">
                        <span>Pitch / طبقة الصوت</span>
                        <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>(الافتراضي: 0)</span>
                      </label>
                      <span className={`text-xs font-mono font-black px-2 py-0.5 rounded ${
                        isDark ? 'bg-yellow-400 text-black' : 'bg-black text-white'
                      }`}>
                        {localVoiceSettings.pitch}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-20"
                      max="20"
                      step="1"
                      className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-yellow-400 bg-gray-700"
                      value={localVoiceSettings.pitch}
                      onChange={e => updateVoiceSetting('pitch', parseInt(e.target.value))}
                    />
                  </div>

                  {/* Speed Slider */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs sm:text-sm font-bold uppercase flex items-center gap-1.5">
                        <span>Speaking Speed / سرعة الإلقاء</span>
                        <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>(الافتراضي: 1.00x)</span>
                      </label>
                      <span className={`text-xs font-mono font-black px-2 py-0.5 rounded ${
                        isDark ? 'bg-yellow-400 text-black' : 'bg-black text-white'
                      }`}>
                        {localVoiceSettings.speed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2.0"
                      step="0.05"
                      className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-yellow-400 bg-gray-700"
                      value={localVoiceSettings.speed}
                      onChange={e => updateVoiceSetting('speed', parseFloat(e.target.value))}
                    />
                    <div className={`flex justify-between text-[10px] font-bold uppercase mt-1 ${
                      isDark ? 'text-gray-400' : 'text-gray-600'
                    }`}>
                      <span>0.5x (بطيء جداً)</span>
                      <span>1.0x (طبيعي)</span>
                      <span>2.0x (سريع جداً)</span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {[
                        { val: 0.70, label: '0.70x (بطيء درامي)' },
                        { val: 0.85, label: '0.85x (تأني ملحمي)' },
                        { val: 1.00, label: '1.00x (طبيعي)' },
                        { val: 1.15, label: '1.15x (حماسي)' },
                        { val: 1.30, label: '1.30x (إعلان خاطف)' },
                      ].map(p => {
                        const isCurrent = Math.abs(localVoiceSettings.speed - p.val) < 0.02;
                        return (
                          <button
                            key={p.val}
                            type="button"
                            onClick={() => updateVoiceSetting('speed', p.val)}
                            className={`px-2 py-0.5 text-[10px] font-bold rounded border transition-all cursor-pointer ${
                              isCurrent
                                ? isDark
                                  ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                                  : 'bg-black text-white border-black font-black'
                                : isDark
                                ? 'bg-[#181818] border-white/20 text-gray-200 hover:border-yellow-400'
                                : 'bg-white border-gray-400 text-black hover:bg-yellow-100'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Intensity Slider */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs sm:text-sm font-bold uppercase flex items-center gap-1.5">
                        <span>Intensity / الشدة والحماس</span>
                        <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>(الافتراضي: 50%)</span>
                      </label>
                      <span className={`text-xs font-mono font-black px-2 py-0.5 rounded ${
                        isDark ? 'bg-yellow-400 text-black' : 'bg-black text-white'
                      }`}>
                        {localVoiceSettings.intensity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-yellow-400 bg-gray-700"
                      value={localVoiceSettings.intensity}
                      onChange={e => updateVoiceSetting('intensity', parseInt(e.target.value))}
                    />
                  </div>

                  {/* Overall Voice Style */}
                  <div>
                    <label className="block text-xs sm:text-sm font-bold uppercase mb-2 flex items-center justify-between">
                      <span>Overall Voice Style / النمط العام</span>
                      <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>(الافتراضي: Natural)</span>
                    </label>
                    <select
                      className={`
                        w-full p-2.5 sm:p-3 rounded-lg border font-bold text-xs sm:text-sm outline-none cursor-pointer
                        ${
                          isDark
                            ? 'bg-[#161616] border-white/20 text-white focus:border-yellow-400'
                            : 'bg-white border-black text-black focus:ring-2 focus:ring-black'
                        }
                      `}
                      value={localVoiceSettings.style}
                      onChange={e => updateVoiceSetting('style', e.target.value)}
                    >
                      <option value="natural" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Natural (طبيعي بشري)
                      </option>
                      <option value="cinematic" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Cinematic (سينمائي ملحمي)
                      </option>
                      <option value="dramatic" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Dramatic (درامي معبّر)
                      </option>
                      <option value="documentary" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Documentary (وثائقي رزين)
                      </option>
                      <option value="newscast" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Newscast (إخباري واضح)
                      </option>
                    </select>
                  </div>
                </div>

                {/* Tone & Purpose Characteristics */}
                <div
                  className={`p-4 rounded-xl border space-y-5 ${
                    isDark ? 'bg-[#121212] border-white/10 text-white' : 'bg-white border-black text-black'
                  }`}
                >
                  <h4 className={`text-sm font-black uppercase tracking-wider pb-1 border-b ${
                    isDark ? 'text-yellow-400 border-white/10' : 'text-black border-black'
                  }`}>
                    خصائص الأداء والهدف (Tone & Purpose)
                  </h4>

                  {/* Voice Tone */}
                  <div>
                    <label className="block text-xs sm:text-sm font-bold uppercase mb-2 flex items-center justify-between">
                      <span>Voice Tone / نبرة الصوت</span>
                      <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>(الافتراضي: Warm)</span>
                    </label>
                    <select
                      className={`
                        w-full p-2.5 sm:p-3 rounded-lg border font-bold text-xs sm:text-sm outline-none cursor-pointer
                        ${
                          isDark
                            ? 'bg-[#161616] border-white/20 text-white focus:border-yellow-400'
                            : 'bg-white border-black text-black focus:ring-2 focus:ring-black'
                        }
                      `}
                      value={localVoiceSettings.tone}
                      onChange={e => updateVoiceSetting('tone', e.target.value)}
                    >
                      <option value="warm" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Warm (دافئ وإنساني)
                      </option>
                      <option value="deep" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Deep (رخيم وعميق)
                      </option>
                      <option value="sharp" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Sharp (حاسم وحاد)
                      </option>
                      <option value="youthful" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Youthful (شبابي حيوي)
                      </option>
                      <option value="mature" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Mature (ناضج ووقور)
                      </option>
                      <option value="authoritative" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Authoritative (سلطوي وموثوق)
                      </option>
                    </select>
                  </div>

                  {/* Dialect / Accent */}
                  <div>
                    <label className="block text-xs sm:text-sm font-bold uppercase mb-2">
                      Dialect / Accent / اللهجة واللكنة
                    </label>
                    <input
                      type="text"
                      className={`
                        w-full p-2.5 sm:p-3 rounded-lg border font-bold text-xs sm:text-sm outline-none
                        ${
                          isDark
                            ? 'bg-[#161616] border-white/20 text-white placeholder-gray-500 focus:border-yellow-400'
                            : 'bg-white border-black text-black placeholder-gray-400 focus:ring-2 focus:ring-black'
                        }
                      `}
                      placeholder="e.g., Modern Standard Arabic, Egyptian, British..."
                      value={localVoiceSettings.dialect}
                      onChange={e => updateVoiceSetting('dialect', e.target.value)}
                    />
                  </div>

                  {/* Final Purpose */}
                  <div>
                    <label className="block text-xs sm:text-sm font-bold uppercase mb-2">
                      Final Purpose / الغرض الإخراجي
                    </label>
                    <select
                      className={`
                        w-full p-2.5 sm:p-3 rounded-lg border font-bold text-xs sm:text-sm outline-none cursor-pointer
                        ${
                          isDark
                            ? 'bg-[#161616] border-white/20 text-white focus:border-yellow-400'
                            : 'bg-white border-black text-black focus:ring-2 focus:ring-black'
                        }
                      `}
                      value={localVoiceSettings.purpose}
                      onChange={e => updateVoiceSetting('purpose', e.target.value)}
                    >
                      <option value="storytelling" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Storytelling (رواية وسرد)
                      </option>
                      <option value="advertisement" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Advertisement (إعلانات تجارية)
                      </option>
                      <option value="social media" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Social Media Content (ريلز وسوشيال)
                      </option>
                      <option value="cinematic narration" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Cinematic Narration (تعليق سينمائي فخم)
                      </option>
                      <option value="podcast" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Podcast (بودكاست وحوار)
                      </option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EMOTION & EXPRESSION */}
          {activeTab === 'EMOTION' && (
            <div className="space-y-6" dir="rtl">
              <div
                className={`p-5 rounded-xl border space-y-5 ${
                  isDark ? 'bg-[#121212] border-yellow-500/30 text-white' : 'bg-white border-black text-black'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <h3 className={`text-base sm:text-lg font-black uppercase ${isDark ? 'text-yellow-400' : 'text-black'}`}>
                      🎭 Emotion & Expression System / نظام المشاعر والتعبير
                    </h3>
                    <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      تطبيق المشاعر الذكية لتوجيه الأداء الصوتي بشكل إنساني واقعي
                    </p>
                  </div>
                  <button
                    onClick={onAnalyzeEmotion}
                    disabled={isAnalyzingEmotion}
                    className={`px-4 py-2 font-black uppercase text-xs rounded-lg transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                      isDark
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-black text-yellow-400 hover:bg-gray-800'
                    }`}
                  >
                    <span>{isAnalyzingEmotion ? '⏳' : '✨'}</span>
                    <span>{isAnalyzingEmotion ? 'جاري التحليل...' : 'تحليل المشاعر تلقائياً'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs sm:text-sm font-bold uppercase mb-2">
                      Detected / Manual Emotion / المشاعر المحددة
                    </label>
                    <input
                      type="text"
                      className={`
                        w-full p-2.5 sm:p-3 rounded-lg border font-bold text-xs sm:text-sm outline-none
                        ${
                          isDark
                            ? 'bg-[#161616] border-white/20 text-white placeholder-gray-500 focus:border-yellow-400'
                            : 'bg-white border-black text-black placeholder-gray-400 focus:ring-2 focus:ring-black'
                        }
                      `}
                      placeholder="e.g., Excited, Somber, Urgent, حماسي، فخور..."
                      value={localEmotionSettings.manualEmotion || ''}
                      onChange={e => updateEmotionSetting('manualEmotion', e.target.value)}
                    />
                    <p className={`text-[10px] mt-1.5 font-bold ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      يمكنك كتابة المشاعر يدوياً لتوجيه نبرة الذكاء الاصطناعي بدقة.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold uppercase mb-2">
                      Emotional Style / النمط التعبيري
                    </label>
                    <select
                      className={`
                        w-full p-2.5 sm:p-3 rounded-lg border font-bold text-xs sm:text-sm outline-none cursor-pointer
                        ${
                          isDark
                            ? 'bg-[#161616] border-white/20 text-white focus:border-yellow-400'
                            : 'bg-white border-black text-black focus:ring-2 focus:ring-black'
                        }
                      `}
                      value={localEmotionSettings.emotionalStyle}
                      onChange={e => updateEmotionSetting('emotionalStyle', e.target.value)}
                    >
                      <option value="natural" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Natural (طبيعي متزن)
                      </option>
                      <option value="cinematic" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Cinematic (سينمائي فخم)
                      </option>
                      <option value="dramatic" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Dramatic (درامي مؤثر)
                      </option>
                      <option value="calm" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Calm (هادئ ومطمئن)
                      </option>
                      <option value="intense" className={isDark ? 'bg-black text-white' : 'bg-white text-black'}>
                        Intense (قوي ومشتعل)
                      </option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: API KEY INTEGRATION */}
          {activeTab === 'API' && (
            <div className="space-y-6" dir="rtl">
              <div
                className={`p-5 rounded-xl border space-y-5 ${
                  isDark ? 'bg-[#121212] border-yellow-500/30 text-white' : 'bg-white border-black text-black'
                }`}
              >
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <h3 className={`text-base sm:text-lg font-black uppercase ${isDark ? 'text-yellow-400' : 'text-black'}`}>
                    🔑 Gemini API Key Integration / مفتاح Google Gemini
                  </h3>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold uppercase ${isDark ? 'text-gray-300' : 'text-black'}`}>
                      {useCustomApiKey ? 'المفتاح الخاص نشط' : 'المفتاح الافتراضي نشط'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUseCustomApiKeyChange(!useCustomApiKey)}
                      className={`w-12 h-6 rounded-full relative transition-colors cursor-pointer border ${
                        useCustomApiKey
                          ? 'bg-yellow-400 border-yellow-400'
                          : isDark
                          ? 'bg-gray-800 border-gray-600'
                          : 'bg-gray-300 border-gray-400'
                      }`}
                    >
                      <div
                        className={`absolute top-0.5 w-4 h-4 rounded-full transition-all ${
                          useCustomApiKey
                            ? 'right-6 bg-black'
                            : 'right-1 bg-white'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Connection Status Card */}
                <div
                  className={`p-4 rounded-xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3 ${
                    apiHealth === 'CONNECTED'
                      ? isDark
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : apiHealth === 'DISCONNECTED'
                      ? isDark
                        ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                        : 'bg-rose-50 border-rose-500 text-rose-900'
                      : isDark
                      ? 'bg-yellow-950/30 border-yellow-500/40 text-yellow-300'
                      : 'bg-yellow-50 border-yellow-500 text-yellow-900'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">
                      {apiHealth === 'CONNECTED' ? '🟢' : apiHealth === 'DISCONNECTED' ? '🔴' : '🟡'}
                    </span>
                    <div>
                      <div className="font-black text-xs uppercase tracking-wider">
                        حالة الاتصال: {apiHealth === 'CONNECTED' ? 'متصل بنجاح (CONNECTED)' : apiHealth === 'DISCONNECTED' ? 'مفصول / غير مربوط (DISCONNECTED)' : 'جاري الفحص...'}
                      </div>
                      <div className="text-[11px] font-bold mt-0.5 opacity-80">
                        {apiHealth === 'CONNECTED'
                          ? 'تم ربط Gemini Cloud API بنجاح، يمكنك توليد الأصوات السينمائية مباشرة.'
                          : 'تأكد من إدخال مفتاح صالح ورفع سقف المصروفات الشهري (Spend Cap) في Google AI Studio.'}
                      </div>
                    </div>
                  </div>

                  {onRecheckHealth && (
                    <button
                      type="button"
                      onClick={onRecheckHealth}
                      className={`px-3 py-1.5 text-[10px] font-black uppercase rounded-lg border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                        isDark
                          ? 'bg-black border-yellow-500/40 text-yellow-400 hover:bg-yellow-400 hover:text-black'
                          : 'bg-white border-black text-black hover:bg-black hover:text-white'
                      }`}
                    >
                      🔄 إعادة فحص الاتصال
                    </button>
                  )}
                </div>

                {/* API Key Input Box */}
                <div className="space-y-3">
                  <label htmlFor="api-key-input" className={`block text-xs font-bold uppercase ${isDark ? 'text-gray-300' : 'text-black'}`}>
                    Gemini API Key (يبدأ بـ AIza...)
                  </label>
                  <div className="relative">
                    <input
                      id="api-key-input"
                      type={showKey ? 'text' : 'password'}
                      className={`
                        w-full p-3 font-mono text-sm rounded-lg border outline-none
                        ${
                          isDark
                            ? 'bg-[#161616] border-white/20 text-white placeholder-gray-500 focus:border-yellow-400'
                            : 'bg-white border-black text-black placeholder-gray-400 focus:ring-2 focus:ring-black'
                        }
                      `}
                      placeholder="AIzaSy..."
                      value={tempApiKey}
                      onChange={e => setTempApiKey(e.target.value)}
                      autoComplete="off"
                      spellCheck="false"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      className={`absolute left-3 top-1/2 -translate-y-1/2 px-2 py-0.5 text-[10px] font-bold rounded border cursor-pointer ${
                        isDark ? 'bg-black border-white/20 text-gray-300' : 'bg-gray-100 border-black text-black'
                      }`}
                    >
                      {showKey ? 'إخفاء' : 'إظهار'}
                    </button>
                  </div>

                  {saveStatusMessage && (
                    <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 text-xs font-bold rounded-lg">
                      {saveStatusMessage}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <div className="text-[11px] font-bold">
                      ليس لديك مفتاح؟{' '}
                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-yellow-400 underline hover:text-yellow-300"
                      >
                        أنشئ مفتاحاً مجانياً من Google AI Studio ↗
                      </a>
                    </div>

                    <div className="flex gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setTempApiKey('');
                          onCustomApiKeyChange('');
                          localStorage.removeItem('synergy_custom_api_key');
                          setSaveStatusMessage(null);
                        }}
                        className={`px-4 py-2 font-bold text-xs rounded-lg border transition-all cursor-pointer ${
                          isDark ? 'bg-[#1e1e1e] border-white/20 text-gray-300 hover:text-white' : 'bg-white border-black text-black hover:bg-gray-100'
                        }`}
                      >
                        مسح
                      </button>
                      <button
                        type="button"
                        disabled={isSavingKey}
                        onClick={handleSaveApiKey}
                        className={`px-5 py-2 font-black text-xs uppercase rounded-lg border transition-all cursor-pointer shadow-sm active:scale-95 ${
                          isDark
                            ? 'bg-yellow-400 border-yellow-400 text-black hover:bg-yellow-300'
                            : 'bg-black border-black text-yellow-400 hover:bg-gray-800'
                        }`}
                      >
                        {isSavingKey ? 'جاري الفحص والتفعيل...' : '💾 حفظ وتفعيل المفتاح الآن'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          className={`p-3.5 sm:p-4 border-t flex flex-col sm:flex-row justify-between items-center gap-3 flex-shrink-0 ${
            isDark ? 'bg-[#121212] border-yellow-500/20 text-white' : 'bg-white border-black text-black'
          }`}
          dir="rtl"
        >
          <div className="text-xs font-bold">
            {hasChanges ? (
              <span className="text-yellow-400">⚠️ توجد تعديلات معلقة لم تُحفظ بعد</span>
            ) : (
              <span className="text-emerald-400">✓ كافة الإعدادات محدثة وجاهزة</span>
            )}
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 text-xs sm:text-sm font-bold uppercase transition-colors cursor-pointer ${
                isDark ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-black'
              }`}
            >
              إلغاء / Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                handleApply();
                onClose();
              }}
              className={`px-6 py-2.5 font-black text-xs sm:text-sm uppercase rounded-lg shadow-sm transition-all cursor-pointer active:scale-95 ${
                isDark
                  ? 'bg-yellow-400 hover:bg-yellow-300 text-black'
                  : 'bg-black hover:bg-gray-800 text-yellow-400'
              }`}
            >
              💾 حفظ وتطبيق الإعدادات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
