/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { IntroStyle, VoiceSettings, EmotionSettings, UsageStats, PlatformStudioMode, HistoryEntry } from './types';
import { ALL_VOICES } from './voices';
import { StyleSelector } from './components/StyleSelector';
import { CostQuotaWidget } from './components/CostQuotaWidget';
import { SavePresetModal } from './components/SavePresetModal';
import { ExportPresetsModal } from './components/ExportPresetsModal';
import { SpendHistoryModal } from './components/SpendHistoryModal';
import { BauhausButton, getColorClass, DownloadIcon } from './components/BauhausComponents';
import { ConfigurationModal } from './components/ConfigurationModal';
import { AIStudioExportModal } from './components/AIStudioExportModal';
import { SystemPromptModal } from './components/SystemPromptModal';
import { DramatizeConfirmModal } from './components/DramatizeConfirmModal';
import { CommandTagsBar } from './components/CommandTagsBar';
import { DeliveryTagsGuideModal } from './components/DeliveryTagsGuideModal';
import { ChangelogModal } from './components/ChangelogModal';
import { MultiSpeakerStudio } from './components/MultiSpeakerStudio';
import { DirectorProfileStudio } from './components/DirectorProfileStudio';
import { DocumentationView } from './components/DocumentationView';
import { LanguageSelector } from './components/LanguageSelector';
import { StudioLockScreen } from './components/StudioLockScreen';
import { generateSpeech, createWavBlob, analyzeEmotion, analyzeDramaticDirection, convertAudioToMp3, tashkeelArabicScript, transcribeAudioToSrt, getStudioAuthToken, setStudioAuthToken } from './services/geminiService';
import { getCachedAudio, saveToCache, generateCacheKey, clearAllAudioCache } from './lib/audioCache';
import { 
  INTRO_STYLES, 
  CUSTOM_STYLE, 
  SUPPORTED_LANGUAGES,
  DEFAULT_VOICE_SETTINGS, 
  DEFAULT_EMOTION_SETTINGS,
  DEFAULT_MODEL_PRESETS,
  PRESET_STYLES,
  PRESET_TONES,
  PRESET_INTENSITIES,
  PRESET_CADENCES,
} from './constants';

const Footer: React.FC<{ className?: string }> = ({ className }) => (
  <div className={`p-4 border-t-4 border-bauhaus-black bg-white text-[9px] text-gray-500 font-bold uppercase tracking-wider flex justify-between items-center ${className}`}>
    <span>Synergy Cinema Voice-Over Studio — استوديو سينيرجي للأفلام</span>
    <span>ZHR Master Motion & Cinema Studio</span>
  </div>
);

// Helper to check if text contains Arabic characters
const isArabicText = (str: string) => /[\u0600-\u06FF\u0750-\u077F]/.test(str);

// Helper to convert country code to flag emoji
const getFlagEmoji = (countryCode: string) => {
  if (!countryCode || countryCode.length !== 2 || !/^[A-Z]+$/.test(countryCode.toUpperCase())) {
    return '🌐';
  }
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
};

// Animated Sound Wave Equalizer Bars
const EqualizerBars: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => (
  <div className="flex items-center gap-1 h-6 px-2 bg-bauhaus-black rounded-sm">
    <div className={`w-1 bg-bauhaus-yellow transition-all duration-150 ${isPlaying ? 'animate-bounce h-5' : 'h-2'}`} />
    <div className={`w-1 bg-white transition-all duration-200 delay-75 ${isPlaying ? 'animate-bounce h-4' : 'h-1.5'}`} />
    <div className={`w-1 bg-bauhaus-red transition-all duration-150 delay-150 ${isPlaying ? 'animate-bounce h-6' : 'h-3'}`} />
    <div className={`w-1 bg-bauhaus-blue transition-all duration-200 delay-100 ${isPlaying ? 'animate-bounce h-4' : 'h-2'}`} />
    <div className={`w-1 bg-white transition-all duration-150 delay-200 ${isPlaying ? 'animate-bounce h-5' : 'h-1.5'}`} />
  </div>
);

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [authRequired, setAuthRequired] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const checkAuthStatus = async () => {
      try {
        const token = getStudioAuthToken();
        const res = await fetch('/api/auth/status', {
          headers: token ? { 'x-studio-token': token } : {}
        });
        const data = await res.json();
        if (isMounted) {
          setAuthRequired(Boolean(data.authRequired));
          if (data.authRequired && !data.authenticated) {
            setIsAuthenticated(false);
          } else {
            setIsAuthenticated(true);
          }
        }
      } catch (err) {
        console.warn('Auth status check error:', err);
        if (isMounted) setIsAuthenticated(true);
      } finally {
        if (isMounted) setIsAuthChecking(false);
      }
    };
    checkAuthStatus();
    return () => { isMounted = false; };
  }, []);

  const handleLogout = async () => {
    if (window.confirm('هل تريد قفل الاستوديو والعودة لشاشة كلمة المرور؟')) {
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch {}
      setStudioAuthToken('');
      setIsAuthenticated(false);
    }
  };

  const [currentStyle, setCurrentStyle] = useState<IntroStyle>(INTRO_STYLES[0]);
  const [text, setText] = useState<string>(INTRO_STYLES[0].templateText);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [configInitialTab, setConfigInitialTab] = useState<'VOICE' | 'SETTINGS' | 'EMOTION' | 'API'>('VOICE');
  const [isAIStudioExportOpen, setIsAIStudioExportOpen] = useState(false);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<string>(INTRO_STYLES[0].defaultVoice);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => {
    try {
      const saved = localStorage.getItem('synergy_voice_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Cleanse and sanitize stale pitch/speed from earlier sessions to guarantee human warmth
        return {
          ...DEFAULT_VOICE_SETTINGS,
          ...parsed,
          pitch: 0, // Always enforce pitch 0 to prevent FFmpeg phase vocoder robotic artifacts
          speed: typeof parsed.speed === 'number' && parsed.speed >= 0.85 && parsed.speed <= 1.25 ? parsed.speed : 1.0,
        };
      }
      return DEFAULT_VOICE_SETTINGS;
    } catch {
      return DEFAULT_VOICE_SETTINGS;
    }
  });
  const [emotionSettings, setEmotionSettings] = useState<EmotionSettings>(() => {
    try {
      const saved = localStorage.getItem('synergy_emotion_settings');
      return saved ? JSON.parse(saved) : DEFAULT_EMOTION_SETTINGS;
    } catch {
      return DEFAULT_EMOTION_SETTINGS;
    }
  });
  const [isAnalyzingEmotion, setIsAnalyzingEmotion] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDramatizing, setIsDramatizing] = useState(false);
  const [isPlatformKeyActive, setIsPlatformKeyActive] = useState(false);
  const [apiHealth, setApiHealth] = useState<'CONNECTED' | 'DISCONNECTED' | 'CHECKING'>('CHECKING');
  const [apiHealthDetail, setApiHealthDetail] = useState<{
    isQuota?: boolean;
    isSpendCap?: boolean;
    error?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCooldown, setRetryCooldown] = useState<number>(0);
  const [downloadData, setDownloadData] = useState<{ url: string; filename: string; rawBase64?: string } | null>(null);
  const [isConvertingMp3, setIsConvertingMp3] = useState(false);
  const [isTranscribingSrt, setIsTranscribingSrt] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [selectedLanguageCode, setSelectedLanguageCode] = useState<string>(() => {
    return localStorage.getItem('synergy_selected_language') || 'ar-001';
  });

  const handleSelectLanguage = (code: string, name: string) => {
    setSelectedLanguageCode(code);
    localStorage.setItem('synergy_selected_language', code);
    setVoiceSettings((prev) => ({ ...prev, dialect: name }));
    setNotification(`🌐 تم ضبط لغة الصوت إلى: ${name}`);
    setTimeout(() => setNotification(null), 3000);
  };

  // Platform Studio Mode (Single Voiceover, Multi-Speaker Podcast, Director's Profile, Documentation)
  const [studioMode, setStudioMode] = useState<PlatformStudioMode>('SINGLE');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.8-flash-lite-tts');
  const [isQuickDiacritizing, setIsQuickDiacritizing] = useState(false);

  const handleSubStudioUsage = (tokens: number, cost: number, seconds: number) => {
    setUsageStats((prev) => {
      const costToAdd = cost || 0;
      const next: UsageStats = {
        ...prev,
        requestCount: prev.requestCount + 1,
        totalTokens: prev.totalTokens + tokens,
        totalSeconds: prev.totalSeconds + seconds,
        totalCostUSD: Number((prev.totalCostUSD + costToAdd).toFixed(6)),
      };
      localStorage.setItem('synergy_usage_stats', JSON.stringify(next));
      return next;
    });
  };

  // Smart Tashkeel Undo State
  const [preTashkeelText, setPreTashkeelText] = useState<string | null>(null);

  const handleQuickDiacritize = async () => {
    if (!text.trim()) return;
    setIsQuickDiacritizing(true);
    try {
      const apiKey = useCustomApiKey && customApiKey ? customApiKey : undefined;
      const diacritized = await tashkeelArabicScript(text, apiKey);
      if (diacritized) {
        setPreTashkeelText(text); // Preserve exact original text for 1-click Undo
        setText(diacritized);
        setNotification('✨ تم تشكيل النص العربي بنجاح لضمان نطق سينمائي سليم!');
        setTimeout(() => setNotification(null), 4000);
      }
    } catch (err: any) {
      setError(`فشل تشكيل النص: ${err.message || err}`);
    } finally {
      setIsQuickDiacritizing(false);
    }
  };

  const handleUndoTashkeel = () => {
    if (preTashkeelText !== null) {
      setText(preTashkeelText);
      setPreTashkeelText(null);
      setNotification('↩️ تم التراجع واستعادة النص الأصلي قبل التشكيل.');
      setTimeout(() => setNotification(null), 3000);
    }
  };

  // A/B Voice & Performance Comparison State
  const [previousAudio, setPreviousAudio] = useState<{
    url: string;
    filename: string;
    rawBase64: string;
    voiceName: string;
    duration: number;
  } | null>(null);
  const [activeAudioSlot, setActiveAudioSlot] = useState<'A' | 'B'>('A');
  const currentAudioVoiceRef = useRef<string>('');

  // Playback Progress State
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);

  // Textarea Ref for tag insertion
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Dramatic Director Performance Profile
  const [dramaticProfile, setDramaticProfile] = useState<{
    active: boolean;
    emotion: string;
    emotionalStyle: string;
    tone: string;
    intensity: number;
    speed: number;
    summary: string;
    directorNotes: string;
  } | null>(null);
  const [showDirectorDetails, setShowDirectorDetails] = useState(false);

  // Custom API Key State
  const [customApiKey, setCustomApiKey] = useState<string>(() => localStorage.getItem('synergy_custom_api_key') || '');
  const [useCustomApiKey, setUseCustomApiKey] = useState<boolean>(() => localStorage.getItem('synergy_use_custom_api_key') === 'true');

  // Custom Presets Management (Ensures Master Demo Models are always available)
  const [customPresets, setCustomPresets] = useState<IntroStyle[]>(() => {
    try {
      const saved = localStorage.getItem('synergy_custom_presets');
      const parsed: IntroStyle[] = saved ? JSON.parse(saved) : [];
      const existingIds = new Set(parsed.map(p => p.id));
      const missingDemos = DEFAULT_MODEL_PRESETS.filter(d => !existingIds.has(d.id));
      if (missingDemos.length > 0) {
        const combined = [...missingDemos, ...parsed];
        localStorage.setItem('synergy_custom_presets', JSON.stringify(combined));
        return combined;
      }
      return parsed.length > 0 ? parsed : DEFAULT_MODEL_PRESETS;
    } catch {
      return DEFAULT_MODEL_PRESETS;
    }
  });
  const [isSavePresetOpen, setIsSavePresetOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<IntroStyle | null>(null);
  const [isExportPresetsModalOpen, setIsExportPresetsModalOpen] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('synergy_theme') as 'dark' | 'light') || 'dark';
  });
  const [uiStyle, setUiStyle] = useState<'modern' | 'classic'>(() => {
    return (localStorage.getItem('synergy_ui_style') as 'modern' | 'classic') || 'modern';
  });
  const [isDramatizeConfirmOpen, setIsDramatizeConfirmOpen] = useState(false);
  const [isSpendHistoryOpen, setIsSpendHistoryOpen] = useState(false);
  const [isDeliveryGuideOpen, setIsDeliveryGuideOpen] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);

  // Generation Audit History
  const [generationHistory, setGenerationHistory] = useState<HistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem('synergy_generation_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Live Cost & Quota Meter State
  const [usageStats, setUsageStats] = useState<UsageStats>(() => {
    try {
      const saved = localStorage.getItem('synergy_usage_stats');
      return saved ? JSON.parse(saved) : {
        mode: 'FREE',
        totalTokens: 0,
        totalSeconds: 0,
        totalCostUSD: 0,
        requestCount: 0,
        budgetUSD: 4.0,
      };
    } catch {
      return {
        mode: 'FREE',
        totalTokens: 0,
        totalSeconds: 0,
        totalCostUSD: 0,
        requestCount: 0,
        budgetUSD: 4.0,
      };
    }
  });

  const [notification, setNotification] = useState<string | null>(null);

  // Auto-scroll state for languages
  const [isHoveringLang, setIsHoveringLang] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Custom State initialized from constants.ts to match description
  const [customStylePrompt, setCustomStylePrompt] = useState<string>(CUSTOM_STYLE.description);

  // Audio Element Ref for native playback
  const audioElemRef = useRef<HTMLAudioElement | null>(null);
  const generationIdRef = useRef(0);

  // Clear audio data on mount so user always generates fresh audio for their script
  useEffect(() => {
    setDownloadData(null);
  }, []);

  // Sync Theme Mode ('dark' | 'light') to DOM & storage
  useEffect(() => {
    localStorage.setItem('synergy_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Sync UI Style ('modern' | 'classic') to storage
  useEffect(() => {
    localStorage.setItem('synergy_ui_style', uiStyle);
  }, [uiStyle]);

  const openConfig = (tab: 'VOICE' | 'SETTINGS' | 'EMOTION' | 'API' = 'SETTINGS') => {
    setConfigInitialTab(tab);
    setIsConfigOpen(true);
  };

  // Clear download data when voice, voice settings, or emotions change to ensure regeneration
  useEffect(() => {
    setDownloadData(null);
  }, [selectedVoice, voiceSettings, emotionSettings]);

  // Save API key settings to localStorage
  useEffect(() => {
    localStorage.setItem('synergy_custom_api_key', customApiKey);
    localStorage.setItem('synergy_use_custom_api_key', useCustomApiKey.toString());
  }, [customApiKey, useCustomApiKey]);

  // Save Voice and Emotion settings to localStorage
  useEffect(() => {
    localStorage.setItem('synergy_voice_settings', JSON.stringify(voiceSettings));
  }, [voiceSettings]);

  useEffect(() => {
    localStorage.setItem('synergy_emotion_settings', JSON.stringify(emotionSettings));
  }, [emotionSettings]);

  // Seamless Voice Switching: Harmonizes tone, clears stale director notes, and keeps pitch at 0
  const handleVoiceChange = (newVoice: string) => {
    setSelectedVoice(newVoice);
    setDramaticProfile(null); // Clear previous voice's director blueprint
    setDownloadData(null);

    const voiceData = ALL_VOICES.find(v => v.name.toLowerCase() === newVoice.toLowerCase());
    setVoiceSettings(prev => {
      let nextTone = prev.tone;
      let nextStyle = prev.style;
      if (voiceData && voiceData.ssmlGender === 'FEMALE') {
        if (nextTone === 'deep' || nextTone === 'gravelly') {
          nextTone = 'warm';
        }
      }
      return {
        ...prev,
        pitch: 0, // Guarantees zero DSP pitch-shift artifacts regardless of previous state
        tone: nextTone,
        style: nextStyle,
      };
    });
  };

  // Update text and default voice when style changes
  const handleStyleChange = (style: IntroStyle) => {
    handleStop();
    setCurrentStyle(style);
    setText(style.templateText);
    setSelectedVoice(style.defaultVoice);
    setDramaticProfile(null);
    setError(null);
    
    if (style.customVoiceSettings) {
      setVoiceSettings(style.customVoiceSettings);
    } else {
      setVoiceSettings(DEFAULT_VOICE_SETTINGS);
    }

    if (style.customEmotionSettings) {
      setEmotionSettings(style.customEmotionSettings);
    } else {
      setEmotionSettings(DEFAULT_EMOTION_SETTINGS);
    }

    setDownloadData(null);
  };

  // Bidirectional Synchronization with Server / Cloud JSON Storage
  const syncPresetsWithServer = useCallback(async () => {
    try {
      setCloudSyncStatus('syncing');
      const res = await fetch('/api/presets');
      if (res.ok) {
        const data = await res.json();
        const serverPresets: IntroStyle[] = Array.isArray(data.presets) ? data.presets : [];

        // Read local storage presets
        const localSaved = localStorage.getItem('synergy_custom_presets');
        const localPresets: IntroStyle[] = localSaved ? JSON.parse(localSaved) : [];

        // Bidirectional merge: default models + server presets + local custom presets
        const combinedMap = new Map<string, IntroStyle>();
        DEFAULT_MODEL_PRESETS.forEach((p) => combinedMap.set(p.id, p));
        serverPresets.forEach((p) => combinedMap.set(p.id, p));

        const localOnlyPresets: IntroStyle[] = [];
        localPresets.forEach((p) => {
          if (!combinedMap.has(p.id)) {
            combinedMap.set(p.id, p);
            localOnlyPresets.push(p);
          }
        });

        const mergedList = Array.from(combinedMap.values());
        setCustomPresets(mergedList);
        localStorage.setItem('synergy_custom_presets', JSON.stringify(mergedList));

        // If client had local presets not yet on server, upload to server
        if (localOnlyPresets.length > 0) {
          await fetch('/api/presets/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ presets: localOnlyPresets }),
          });
        }
        setCloudSyncStatus('synced');
      } else {
        setCloudSyncStatus('error');
      }
    } catch (e) {
      console.warn('[Presets Cloud Sync]: Operating in offline mode', e);
      setCloudSyncStatus('error');
    }
  }, []);

  useEffect(() => {
    syncPresetsWithServer();
  }, [syncPresetsWithServer]);

  const handleSavePreset = async (savedPreset: IntroStyle, mode: 'create' | 'update' = 'create') => {
    let targetPreset = savedPreset;
    if (mode === 'update') {
      const updated = customPresets.map(p => p.id === savedPreset.id ? savedPreset : p);
      setCustomPresets(updated);
      localStorage.setItem('synergy_custom_presets', JSON.stringify(updated));
      if (currentStyle.id === savedPreset.id) {
        setCurrentStyle(savedPreset);
        setText(savedPreset.templateText);
        if (savedPreset.customVoiceSettings) {
          setVoiceSettings(savedPreset.customVoiceSettings);
        }
        if (savedPreset.customEmotionSettings) {
          setEmotionSettings(savedPreset.customEmotionSettings);
        }
      }
      setNotification(`✓ تم تحديث البريسيت "${savedPreset.name}" وحفظه سحابياً بنجاح!`);
    } else {
      const newPreset: IntroStyle = {
        ...savedPreset,
        id: savedPreset.id || `preset_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        isCustom: true,
      };
      targetPreset = newPreset;
      const updated = [newPreset, ...customPresets];
      setCustomPresets(updated);
      localStorage.setItem('synergy_custom_presets', JSON.stringify(updated));
      setCurrentStyle(newPreset);
      setText(newPreset.templateText);
      if (newPreset.customVoiceSettings) {
        setVoiceSettings(newPreset.customVoiceSettings);
      }
      if (newPreset.customEmotionSettings) {
        setEmotionSettings(newPreset.customEmotionSettings);
      }
      setNotification(`✓ تم حفظ البريسيت "${newPreset.name}" أونلاين وفي السحابة بنجاح!`);
    }
    setTimeout(() => setNotification(null), 3500);

    // Save permanently to server disk storage (Cloud Persistence)
    try {
      await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset: targetPreset, mode }),
      });
      setCloudSyncStatus('synced');
    } catch (err) {
      console.warn('Failed to persist preset to server:', err);
    }
  };

  const handleDeletePreset = async (id: string) => {
    if (window.confirm('هل أنت متأكد من حذف هذا البريسيت المخصص؟ سيتم حذفه من الجهاز والسحابة نهائياً.')) {
      const updated = customPresets.filter(p => p.id !== id);
      setCustomPresets(updated);
      localStorage.setItem('synergy_custom_presets', JSON.stringify(updated));
      if (currentStyle.id === id) {
        handleStyleChange(INTRO_STYLES[0]);
      }
      try {
        await fetch(`/api/presets/${encodeURIComponent(id)}`, { method: 'DELETE' });
        setCloudSyncStatus('synced');
        setNotification('✓ تم حذف البريسيت من السحابة بنجاح');
        setTimeout(() => setNotification(null), 3000);
      } catch (err) {
        console.warn('Failed to delete preset from server:', err);
      }
    }
  };

  // Open Interactive Export Modal (Export All or Selected Presets)
  const handleExportPresets = () => {
    if (customPresets.length === 0) {
      alert('لا توجد بريسيتات مخصصة محفوظة حالياً لتصديرها.');
      return;
    }
    setIsExportPresetsModalOpen(true);
  };

  // Direct 1-Click Export for a Single Preset
  const handleExportSinglePreset = (preset: IntroStyle) => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const cleanName = preset.name.replace(/[^a-zA-Z0-9\u0600-\u06FF_-]/g, '_').slice(0, 25);
    const filename = `synergy_preset_${cleanName}_${dateStr}.json`;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify([preset], null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setNotification(`✓ تم تصدير البريسيت "${preset.name}" كملف منفصل بنجاح!`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleImportPresets = (file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);
        if (!Array.isArray(parsed)) {
          throw new Error('الملف لا يحتوي على مصفوفة بريسيتات صالحة.');
        }
        const existingIds = new Set(customPresets.map(p => p.id));
        const newItems: IntroStyle[] = [];
        for (const item of parsed) {
          if (item && item.name) {
            const id = item.id && !existingIds.has(item.id) ? item.id : `preset-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
            newItems.push({
              ...item,
              id,
              isCustom: true,
            });
            existingIds.add(id);
          }
        }
        if (newItems.length === 0) {
          alert('لم يتم العثور على أي بريسيتات صالحة في الملف.');
          return;
        }
        const updated = [...newItems, ...customPresets];
        setCustomPresets(updated);
        localStorage.setItem('synergy_custom_presets', JSON.stringify(updated));
        setNotification(`تم استيراد ${newItems.length} بريسيت بنجاح!`);
        setTimeout(() => setNotification(null), 3500);

        // Sync imported presets to server cloud storage
        try {
          await fetch('/api/presets/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ presets: newItems }),
          });
          setCloudSyncStatus('synced');
        } catch (syncErr) {
          console.warn('Failed to sync imported presets to server:', syncErr);
        }
      } catch (err: any) {
        alert(`خطأ في استيراد ملف JSON: ${err.message || 'تنسيق غير صالح'}`);
      }
    };
    reader.readAsText(file);
  };

  const handleInsertTag = (tag: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setText((prev) => (prev ? `${prev} ${tag} ` : `${tag} `));
      setDownloadData(null);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = text;
    const newText = currentText.substring(0, start) + tag + ' ' + currentText.substring(end);
    setText(newText);
    setDownloadData(null);
    setTimeout(() => {
      textarea.focus();
      const newPos = start + tag.length + 1;
      textarea.setSelectionRange(newPos, newPos);
    }, 10);
  };

  const handleUpdateBudget = (newBudget: number) => {
    setUsageStats(prev => {
      const next = { ...prev, budgetUSD: newBudget };
      localStorage.setItem('synergy_usage_stats', JSON.stringify(next));
      return next;
    });
  };

  const handleUpdateSpend = (newSpend: number) => {
    setUsageStats(prev => {
      const next = { ...prev, totalCostUSD: newSpend };
      localStorage.setItem('synergy_usage_stats', JSON.stringify(next));
      return next;
    });
    setNotification(`✓ تم ضبط رقم المصروف إلى $${newSpend.toFixed(2)} بنجاح`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleResetUsageStats = () => {
    if (window.confirm("⚠️ هل أنت متأكد من تصفير عداد الاستهلاك إلى $0.00؟\n\nسيتم تصفير: المصروف، عدد الطلبات، التوكنز، وعدد الثواني لتبدأ دورة جديدة متزامنة مع الـ API.")) {
      const reset: UsageStats = {
        mode: usageStats.mode,
        totalTokens: 0,
        totalSeconds: 0,
        totalCostUSD: 0,
        requestCount: 0,
        budgetUSD: usageStats.budgetUSD || 4.0,
      };
      setUsageStats(reset);
      localStorage.setItem('synergy_usage_stats', JSON.stringify(reset));
      setNotification('✓ تم تصفير عداد الاستهلاك بنجاح لبدء دورة جديدة!');
      setTimeout(() => setNotification(null), 3500);
    }
  };

  const handleClearHistory = () => {
    setGenerationHistory([]);
    localStorage.removeItem('synergy_generation_history');
    setNotification('✓ تم مسح سجل التوليد والمتابعة بنجاح.');
    setTimeout(() => setNotification(null), 3500);
  };

  const handleCustomize = () => {
    handleStop();
    setCurrentStyle(CUSTOM_STYLE);
    setText(CUSTOM_STYLE.templateText);
    setDramaticProfile(null);
    setError(null);
    setDownloadData(null);
    if (!customStylePrompt) setCustomStylePrompt(CUSTOM_STYLE.description);
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioElemRef.current) {
      audioElemRef.current.pause();
      audioElemRef.current.currentTime = 0;
      audioElemRef.current = null;
    }
    setIsGenerating(false);
    setIsPlaying(false);
    setPlaybackProgress(0);
  };

  const switchAudioSlot = async (slot: 'A' | 'B') => {
    if (slot === activeAudioSlot) return;
    handleStop();
    setActiveAudioSlot(slot);

    const target = slot === 'A' ? downloadData : previousAudio;
    if (target?.url) {
      try {
        const audio = new Audio(target.url);
        audioElemRef.current = audio;

        audio.ontimeupdate = () => {
          if (audio.duration) {
            setPlaybackProgress((audio.currentTime / audio.duration) * 100);
            setAudioDuration(audio.duration);
          }
        };

        audio.onended = () => {
          setIsPlaying(false);
          setPlaybackProgress(0);
          audioElemRef.current = null;
        };

        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.warn("Failed to switch audio slot playback:", err);
      }
    }
  };

  const handleClearCacheAndRefresh = async () => {
    handleStop();
    await clearAllAudioCache();
    setDownloadData(null);
    setPlaybackProgress(0);
    setAudioDuration(0);
    await checkApiHealth();
    setNotification('✓ تم إفراغ الذاكرة المؤقتة (Audio Cache) وإعادة فحص الاتصال بنجاح.');
    setTimeout(() => setNotification(null), 3500);
  };

  const handleGoHome = () => {
    handleStop();
    const defaultStyle = INTRO_STYLES[0];
    setCurrentStyle(defaultStyle);
    setText(defaultStyle.templateText);
    setSelectedVoice(defaultStyle.defaultVoice);
    if (defaultStyle.customVoiceSettings) {
      setVoiceSettings(defaultStyle.customVoiceSettings);
    } else {
      setVoiceSettings(DEFAULT_VOICE_SETTINGS);
    }
    if (defaultStyle.customEmotionSettings) {
      setEmotionSettings(defaultStyle.customEmotionSettings);
    } else {
      setEmotionSettings(DEFAULT_EMOTION_SETTINGS);
    }
    setDramaticProfile(null);
    setError(null);
    setDownloadData(null);
    setStudioMode('SINGLE');
    setNotification('🏠 تم الرجوع للوضع الافتراضي الرئيسي (Home).');
    setTimeout(() => setNotification(null), 3500);
  };

  const handleResetAllDefaults = () => {
    if (window.confirm('هل تريد استعادة جميع الإعدادات للوضع الافتراضي؟\nسيتم تصفير السرعة والطبقة وإلغاء أي تعديلات مخصصة تجنباً لأي أصوات غير مرغوبة.')) {
      handleStop();
      setVoiceSettings(DEFAULT_VOICE_SETTINGS);
      setEmotionSettings(DEFAULT_EMOTION_SETTINGS);
      setDramaticProfile(null);
      localStorage.removeItem('synergy_voice_settings');
      localStorage.removeItem('synergy_emotion_settings');
      setDownloadData(null);
      setNotification('⏮️ تمت استعادة الضبط الافتراضي للإعدادات والصوت بنجاح.');
      setTimeout(() => setNotification(null), 3500);
    }
  };

  const getStylePrompt = () => {
    return currentStyle.id === 'custom' ? customStylePrompt : currentStyle.description;
  };

  /**
   * Core speech generation and playback pipeline.
   * STRICT REQUIREMENT: Preserves original script text 100% exactly as written!
   */
  const generateAndPlayAudio = async ({
    textToSpeak,
    voiceToUse,
    stylePrompt,
    vSettings,
    eSettings,
    allowPreloaded = true,
  }: {
    textToSpeak: string;
    voiceToUse: string;
    stylePrompt?: string;
    vSettings?: VoiceSettings;
    eSettings?: EmotionSettings;
    allowPreloaded?: boolean;
  }) => {
    if (!textToSpeak.trim()) return;

    handleStop();
    setIsGenerating(true);
    setError(null);
    setDownloadData(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const currentGenId = ++generationIdRef.current;

    try {
      const rawSettings = vSettings || voiceSettings;
      // Enforce pitch 0 always to eliminate robotic DSP phase vocoder artifacts
      const activeVoiceSettings: VoiceSettings = {
        ...rawSettings,
        pitch: 0,
      };

      // --- GEMINI 2.5 / 3.8 TTS GENERATION (SERVER PROXY) ---
      const activeStyleInstruction = stylePrompt || (dramaticProfile?.directorNotes ? `${getStylePrompt()}\n${dramaticProfile.directorNotes}` : getStylePrompt());
      const activeEmotionSettings = eSettings || emotionSettings;
      const apiKey = useCustomApiKey && customApiKey ? customApiKey : undefined;

      const cacheKey = await generateCacheKey(
        textToSpeak,
        voiceToUse,
        activeStyleInstruction,
        activeVoiceSettings,
        activeEmotionSettings
      );
      const cachedBlob = await getCachedAudio(cacheKey);

      let blob: Blob;
      let rawBase64Audio: string | undefined;

      if (cachedBlob) {
        blob = cachedBlob;
      } else {
        const result = await generateSpeech(
          textToSpeak, // 100% original text preserved verbatim
          voiceToUse,
          activeStyleInstruction,
          apiKey,
          activeVoiceSettings,
          activeEmotionSettings,
          currentStyle.id,
          selectedModel,
          controller.signal
        );

        if (currentGenId !== generationIdRef.current) {
          return;
        }

        // Update live API connectivity status
        if (result.fallback) {
          setApiHealth('DISCONNECTED');
        } else {
          setApiHealth('CONNECTED');
        }

        // Live Cost & Quota Meter Tracking
        setUsageStats((prev) => {
          // Calculate estimated dollar consumption for complete user transparency
          const costToAdd = result.costUSD || (result.tokensUsed ? (result.tokensUsed / 1_000_000) * 0.15 : 0);
          const next: UsageStats = {
            ...prev,
            requestCount: prev.requestCount + 1,
            totalTokens: prev.totalTokens + (result.tokensUsed || 0),
            totalSeconds: prev.totalSeconds + (result.durationSeconds || 0),
            totalCostUSD: Number((prev.totalCostUSD + costToAdd).toFixed(6)),
          };
          localStorage.setItem('synergy_usage_stats', JSON.stringify(next));

          if (next.totalCostUSD >= (next.budgetUSD || 4.0)) {
            setNotification(`⚠️ تنبيه الميزانية: لقد استهلكت سقف الميزانية التقديرية المحدد ($${(next.budgetUSD || 4.0).toFixed(2)})!`);
          }

          return next;
        });

        // Append to Generation History
        const calculatedCost = result.costUSD || (result.tokensUsed ? (result.tokensUsed / 1_000_000) * 0.15 : 0);
        const newHistoryEntry: HistoryEntry = {
          id: `gen_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          timestamp: new Date().toISOString(),
          styleName: currentStyle.name,
          voice: voiceToUse,
          textSnippet: textToSpeak.slice(0, 80).trim() + (textToSpeak.length > 80 ? '...' : ''),
          durationSeconds: Number((result.durationSeconds || 0).toFixed(2)),
          tokensUsed: result.tokensUsed || 0,
          costUSD: Number(calculatedCost.toFixed(6)),
          model: selectedModel || 'gemini-3.8-flash-lite-tts',
        };
        setGenerationHistory((prev) => {
          const next = [newHistoryEntry, ...prev.slice(0, 199)];
          localStorage.setItem('synergy_generation_history', JSON.stringify(next));
          return next;
        });

        rawBase64Audio = uint8ArrayToBase64(result.rawData);
        blob = createWavBlob(result.rawData);
        await saveToCache(cacheKey, blob);
      }

      if (currentGenId !== generationIdRef.current) {
        return;
      }

      // Preserve previous audio in Slot B for instant A/B comparison
      if (downloadData && downloadData.url && downloadData.rawBase64 !== rawBase64Audio) {
        setPreviousAudio({
          url: downloadData.url,
          filename: downloadData.filename,
          rawBase64: downloadData.rawBase64,
          voiceName: currentAudioVoiceRef.current || selectedVoice,
          duration: audioDuration,
        });
      }
      currentAudioVoiceRef.current = voiceToUse || selectedVoice;
      setActiveAudioSlot('A');

      const audioUrl = URL.createObjectURL(blob);
      setDownloadData({
        url: audioUrl,
        filename: `synergy-intro-${currentStyle.id}-${Date.now()}.wav`,
        rawBase64: rawBase64Audio,
      });

      // Play via HTML5 Audio
      const audio = new Audio(audioUrl);
      audioElemRef.current = audio;

      audio.ontimeupdate = () => {
        if (audio.duration) {
          setPlaybackProgress((audio.currentTime / audio.duration) * 100);
          setAudioDuration(audio.duration);
        }
      };

      audio.onended = () => {
        setIsPlaying(false);
        setPlaybackProgress(0);
        audioElemRef.current = null;
      };

      await audio.play();

      setIsGenerating(false);
      setIsPlaying(true);

    } catch (err: any) {
      if (err?.name === 'AbortError' || abortControllerRef.current?.signal.aborted) {
        console.log('[Generation Cancelled] Client aborted voice generation.');
        setIsGenerating(false);
        return;
      }
      if (currentGenId !== generationIdRef.current) {
        setIsGenerating(false);
        return;
      }
      console.error("Speech generation error:", err);
      let errorMessage = err instanceof Error ? err.message : String(err);
      
      if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED') || errorMessage.includes('QUOTA_EXCEEDED')) {
        errorMessage = "تم تجاوز الحد الأقصى للاستخدام (429): يرجى الانتظار دقيقة أو إضافة مفتاح API خاص بك في الإعدادات.";
        setRetryCooldown(30);
      } else if (errorMessage.includes('API key not valid')) {
        errorMessage = "مفتاح API غير صالح: يرجى التحقق من المفتاح في نافذة الإعدادات.";
      }
      
      setError(errorMessage);
      setIsGenerating(false);
      setIsPlaying(false);
    }
  };

  /**
   * Prompt confirmation before running Dramatize to save 70-80% of API tokens!
   */
  const handleDramatizeClick = () => {
    if (!text.trim()) return;
    setIsDramatizeConfirmOpen(true);
  };

  /**
   * DRAMATIZE THE VOICE-OVER PERFORMANCE WHILE PRESERVING ORIGINAL SCRIPT 100% VERBATIM.
   * STRICT REQUIREMENTS:
   * - Never changes, deletes, replaces, or reorders any words.
   * - Calibrates emotional delivery, breathing, cadence, and cinematic pauses.
   * - Shows visual director performance blueprint.
   * - Immediately synthesizes and plays dramatized audio.
   */
  const executeDramatize = async () => {
    if (!text.trim()) return;
    setIsDramatizing(true);
    setError(null);
    handleStop();

    try {
      const apiKey = useCustomApiKey ? customApiKey : undefined;
      
      // Analyze dramatic performance direction in harmony with the System Instructions Preview
      const direction = await analyzeDramaticDirection(text, getStylePrompt(), apiKey);

      const updatedEmotionSettings: EmotionSettings = {
        autoAnalyze: false,
        manualEmotion: direction.emotion,
        emotionalStyle: direction.emotionalStyle,
      };

      const updatedVoiceSettings: VoiceSettings = {
        ...voiceSettings,
        intensity: direction.intensity,
        speed: direction.speed,
        tone: direction.tone,
        style: direction.emotionalStyle,
      };

      setEmotionSettings(updatedEmotionSettings);
      setVoiceSettings(updatedVoiceSettings);

      const newProfile = {
        active: true,
        emotion: direction.emotion,
        emotionalStyle: direction.emotionalStyle,
        tone: direction.tone,
        intensity: direction.intensity,
        speed: direction.speed,
        summary: direction.analysisSummary,
        directorNotes: direction.directorNotes,
      };
      setDramaticProfile(newProfile);

      // Immediately synthesize and play dramatized audio with exact verbatim script
      await generateAndPlayAudio({
        textToSpeak: text, // 100% verbatim script
        voiceToUse: selectedVoice,
        stylePrompt: direction.directorNotes,
        vSettings: updatedVoiceSettings,
        eSettings: updatedEmotionSettings,
        allowPreloaded: false,
      });

    } catch (err: any) {
      console.error("Failed to dramatize voice performance:", err);
      setError("فشل توجيه الأداء الصوتي الدرامي. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsDramatizing(false);
    }
  };

  const handleAnalyzeEmotion = async () => {
    if (!text.trim()) return;
    setIsAnalyzingEmotion(true);
    try {
      const apiKey = useCustomApiKey ? customApiKey : undefined;
      const result = await analyzeEmotion(text, apiKey);
      if (result) {
        setEmotionSettings(prev => ({
          ...prev,
          manualEmotion: result.emotion,
          emotionalStyle: result.style as any
        }));
      }
    } catch (error) {
      console.error('Emotion analysis failed:', error);
    } finally {
      setIsAnalyzingEmotion(false);
    }
  };

  const handlePlay = async () => {
    if (isPlaying) {
      handleStop();
      return;
    }

    if (isGenerating) {
      setIsGenerating(false);
      generationIdRef.current += 1;
      return;
    }

    if (!text.trim()) {
      alert("يرجى إدخال نص التعليق الصوتي في مربع النص أولاً.");
      return;
    }

    // If audio was already generated for this exact current session, replay it cleanly
    const activeTarget = (activeAudioSlot === 'B' && previousAudio) ? previousAudio : downloadData;
    if (activeTarget?.url) {
      try {
        const audio = new Audio(activeTarget.url);
        audioElemRef.current = audio;

        audio.ontimeupdate = () => {
          if (audio.duration) {
            setPlaybackProgress((audio.currentTime / audio.duration) * 100);
            setAudioDuration(audio.duration);
          }
        };

        audio.onended = () => {
          setIsPlaying(false);
          setPlaybackProgress(0);
          audioElemRef.current = null;
        };

        await audio.play();
        setIsPlaying(true);
        return;
      } catch (e) {
        console.warn("Replay failed, regenerating audio:", e);
        if (activeAudioSlot === 'A') setDownloadData(null);
      }
    }

    // Always synthesize fresh audio for the exact text in the box
    await generateAndPlayAudio({
      textToSpeak: text,
      voiceToUse: selectedVoice,
      allowPreloaded: false,
    });
  };

  const handleDownload = async () => {
    const activeTarget = (activeAudioSlot === 'B' && previousAudio) ? previousAudio : downloadData;
    if (!activeTarget) return;

    try {
      let urlToDownload = activeTarget.url;
      let needsRevoke = false;

      if (urlToDownload.startsWith('http')) {
        const response = await fetch(urlToDownload);
        const blob = await response.blob();
        urlToDownload = URL.createObjectURL(blob);
        needsRevoke = true;
      }

      const a = document.createElement('a');
      a.href = urlToDownload;
      a.download = activeTarget.filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      if (needsRevoke) {
        setTimeout(() => URL.revokeObjectURL(urlToDownload), 100);
      }
    } catch (err) {
      console.error("Download failed, falling back to open:", err);
      const a = document.createElement('a');
      a.href = activeTarget.url;
      a.target = '_blank';
      a.click();
    }
  };

  const uint8ArrayToBase64 = (bytes: Uint8Array): string => {
    const chunkSize = 8192;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
    }
    return btoa(binary);
  };

  const handleDownloadMp3 = async () => {
    const activeTarget = (activeAudioSlot === 'B' && previousAudio) ? previousAudio : downloadData;
    if (!activeTarget) return;
    setIsConvertingMp3(true);
    try {
      let base64 = activeTarget.rawBase64;
      if (!base64) {
        const res = await fetch(activeTarget.url);
        const arrayBuf = await res.arrayBuffer();
        const uint8 = new Uint8Array(arrayBuf);
        base64 = uint8ArrayToBase64(uint8);
      }
      const mp3Blob = await convertAudioToMp3(base64);
      const mp3Url = URL.createObjectURL(mp3Blob);
      const mp3Filename = activeTarget.filename.replace(/\.wav$/i, '') + '.mp3';

      const a = document.createElement('a');
      a.href = mp3Url;
      a.download = mp3Filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(mp3Url), 100);
    } catch (err: any) {
      console.error('MP3 download error:', err);
      alert(`فشل تحميل MP3: ${err.message || String(err)}`);
    } finally {
      setIsConvertingMp3(false);
    }
  };

  const handleExportSrt = async (format: 'srt' | 'json' = 'srt') => {
    const activeTarget = (activeAudioSlot === 'B' && previousAudio) ? previousAudio : downloadData;
    if (!activeTarget) return;
    setIsTranscribingSrt(true);
    try {
      let base64 = activeTarget.rawBase64;
      if (!base64) {
        const res = await fetch(activeTarget.url);
        const arrayBuf = await res.arrayBuffer();
        const uint8 = new Uint8Array(arrayBuf);
        base64 = uint8ArrayToBase64(uint8);
      }
      const res = await transcribeAudioToSrt(base64, 'ar');
      if (!res.success) throw new Error(res.error || 'Whisper transcription failed');

      if (format === 'srt') {
        const blob = new Blob([res.srt], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${activeTarget.filename.replace(/\.wav$/i, '')}_subtitles.srt`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 100);
        setNotification('✓ تم استخراج وتصدير ملف الترجمة المتزامن (.srt) عبر Whisper بنجاح!');
      } else {
        const blob = new Blob([JSON.stringify(res.words, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${activeTarget.filename.replace(/\.wav$/i, '')}_word_timestamps.json`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 100);
        setNotification('✓ تم تصدير توقيت الكلمات بالمللي ثانية (.json) بنجاح لمشاريع الموشن جرافيك!');
      }
      setTimeout(() => setNotification(null), 3500);
    } catch (err: any) {
      console.error('SRT export error:', err);
      alert(`فشل تصدير الترجمة: ${err.message || String(err)}`);
    } finally {
      setIsTranscribingSrt(false);
    }
  };

  // Live check for Gemini API Health & connectivity status
  const checkApiHealth = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }
    try {
      const activeKey = useCustomApiKey && customApiKey ? customApiKey : undefined;
      const url = activeKey 
        ? `/api/gemini/health?apiKey=${encodeURIComponent(activeKey)}`
        : '/api/gemini/health';

      const res = await fetch(url);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.connected) {
        setApiHealth('CONNECTED');
        setIsPlatformKeyActive(true);
        setApiHealthDetail(null);
      } else {
        setApiHealth('DISCONNECTED');
        setIsPlatformKeyActive(false);
        const isSpendCap = !!data.isSpendCap || (typeof data.error === 'string' && (data.error.includes('spending cap') || data.error.includes('spend cap')));
        setApiHealthDetail({
          isQuota: !!data.isQuota,
          isSpendCap,
          error: data.error,
        });
      }
    } catch {
      setApiHealth('DISCONNECTED');
      setIsPlatformKeyActive(false);
      setApiHealthDetail({
        isQuota: false,
        isSpendCap: false,
        error: 'Network error or server unreachable',
      });
    }
  }, [useCustomApiKey, customApiKey]);

  useEffect(() => {
    checkApiHealth();
    const interval = setInterval(checkApiHealth, 60000);
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        checkApiHealth();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkApiHealth]);

  // Handle retry cooldown
  useEffect(() => {
    if (retryCooldown > 0) {
      const timer = setTimeout(() => setRetryCooldown(retryCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [retryCooldown]);

  // Cleanup object URLs
  useEffect(() => {
    return () => {
      if (downloadData && downloadData.url.startsWith('blob:')) {
        URL.revokeObjectURL(downloadData.url);
      }
    };
  }, [downloadData]);

  const activeVoiceData = ALL_VOICES.find(v => v.name === selectedVoice);
  const activeVoiceLabel = activeVoiceData ? activeVoiceData.name : selectedVoice;

  const promptText = getStylePrompt();
  const promptPreview = promptText.replace(/\n/g, ' ').slice(0, 50);
  const isCustomMode = currentStyle.id === 'custom';
  const isArabic = isArabicText(text);

  if (isAuthChecking) {
    return (
      <div dir="rtl" className="min-h-screen w-full bg-[#0B0F17] flex flex-col items-center justify-center p-4 text-white font-sans">
        <div className="w-12 h-12 border-4 border-yellow-400 border-t-transparent rounded-full animate-spin mb-4" />
        <span className="text-xs font-black text-gray-300">جاري التحقق من أمان الاستوديو...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <StudioLockScreen
        onAuthenticated={(token) => {
          setStudioAuthToken(token);
          setIsAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className={`flex flex-col font-sans h-screen w-full overflow-hidden transition-colors duration-200 ${
      theme === 'dark' 
        ? 'bg-[#0a0e17] text-slate-100 dark' 
        : 'bg-[#1e1e1e] text-[#f5f5f4]'
    }`}>
      {/* Modern Unified Studio Navbar */}
      {uiStyle === 'modern' ? (
        <header className={`flex-shrink-0 z-30 px-3 md:px-5 py-2 transition-colors border-b select-none backdrop-blur-md ${
          theme === 'dark' 
            ? 'bg-[#0b1120]/95 border-slate-800 text-slate-100' 
            : 'bg-[#1e1e1e]/95 border-[#2e2e2e] text-[#f5f5f4] shadow-sm'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Left: Brand & Studio Mode Tabs */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <img src="/logo.svg" alt="ZHR Synergy" className="w-7 h-7 object-contain drop-shadow" />
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-sm md:text-base tracking-tight uppercase">ZHR SYNERGY</span>
                  <span className="px-1.5 py-0.5 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black text-[10px] rounded shadow-xs">
                    CINEMA V.O
                  </span>
                  <span className="text-[10px] font-mono text-yellow-400 font-black">v2.1.0</span>
                </div>
              </div>

              {/* Studio Modes Switcher Pills */}
              <div className={`hidden lg:flex items-center gap-1 p-0.5 rounded-lg border ${
                theme === 'dark' ? 'bg-slate-900/60 border-slate-800' : 'bg-[#262626] border-[#333333]'
              }`} dir="rtl">
                <button
                  type="button"
                  onClick={() => setStudioMode('SINGLE')}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    studioMode === 'SINGLE'
                      ? 'bg-amber-400 text-slate-950 shadow-sm font-black'
                      : theme === 'dark'
                      ? 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      : 'text-[#a8a29e] hover:text-[#f5f5f4] hover:bg-[#333333]'
                  }`}
                >
                  <span>🎙️</span>
                  <span>المعلق الفردي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode('MULTI_SPEAKER')}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    studioMode === 'MULTI_SPEAKER'
                      ? 'bg-amber-400 text-slate-950 shadow-sm font-black'
                      : theme === 'dark'
                      ? 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      : 'text-[#a8a29e] hover:text-[#f5f5f4] hover:bg-[#333333]'
                  }`}
                >
                  <span>👥</span>
                  <span>بودكاست ثنائي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode('DIRECTOR_PROFILE')}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    studioMode === 'DIRECTOR_PROFILE'
                      ? 'bg-amber-400 text-slate-950 shadow-sm font-black'
                      : theme === 'dark'
                      ? 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      : 'text-[#a8a29e] hover:text-[#f5f5f4] hover:bg-[#333333]'
                  }`}
                >
                  <span>🎬</span>
                  <span>بروفايل المخرج</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode('DOCUMENTATION')}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    studioMode === 'DOCUMENTATION'
                      ? 'bg-amber-400 text-slate-950 shadow-sm font-black'
                      : theme === 'dark'
                      ? 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      : 'text-[#a8a29e] hover:text-[#f5f5f4] hover:bg-[#333333]'
                  }`}
                >
                  <span>📖</span>
                  <span>المرجع</span>
                </button>
              </div>
            </div>

            {/* Center: Model Selector & API Lamp */}
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                theme === 'dark' ? 'bg-slate-900/60 border-slate-700/80 text-slate-200' : 'bg-[#262626] border-[#3a3a3a] text-[#f5f5f4]'
              }`}>
                <span className="text-[10px] text-amber-500 font-bold uppercase">النموذج:</span>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="bg-transparent font-bold text-xs focus:outline-none cursor-pointer"
                >
                  <option value="gemini-3.8-flash-lite-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 3.8 Flash-Lite TTS ⚡ الأوفر الافتراضي</option>
                  <option value="gemini-3.8-flash-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 3.8 Flash TTS 🎙️ استوديو عالي الدقة</option>
                  <option value="gemini-2.5-flash-preview-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 2.5 Flash TTS ⚙️ متوازن</option>
                  <option value="gemini-2.5-pro-preview-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 2.5 Pro TTS 🎬 سينمائي ملحمي</option>
                </select>
              </div>

              {/* API Lamp Pill */}
              <button
                type="button"
                onClick={() => openConfig('API')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  apiHealth === 'CONNECTED'
                    ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300 hover:bg-emerald-900/60'
                    : 'bg-rose-950/60 border-rose-600/60 text-rose-300 hover:bg-rose-900/60'
                }`}
                title="اضغط لفتح إعدادات الـ API"
              >
                <span className={`w-2 h-2 rounded-full ${apiHealth === 'CONNECTED' ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-500 shadow-[0_0_8px_#f43f5e]'}`} />
                <span>{apiHealth === 'CONNECTED' ? 'متصل 🟢' : 'مفصول 🔴'}</span>
              </button>
            </div>

            {/* Right: Unified Single Cost Pill, Light/Dark Switcher, UI Style Switcher & Actions */}
            <div className="flex items-center gap-2">
              {/* Single Unified Cost Widget */}
              <div
                onClick={() => setIsSpendHistoryOpen(true)}
                className={`flex items-center gap-2 px-3 py-1 rounded-lg border text-xs font-mono transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-slate-900/80 border-amber-500/30 hover:border-amber-400/60 text-slate-200'
                    : 'bg-[#262626] border-amber-500/40 hover:border-amber-400 text-[#f5f5f4]'
                }`}
                title="اضغط لتعديل الميزانية وعرض سجل المصروفات"
              >
                <span className="text-amber-400 font-bold">💰 ${usageStats.totalCostUSD >= 1 ? usageStats.totalCostUSD.toFixed(2) : usageStats.totalCostUSD.toFixed(4)}</span>
                <span className="text-stone-400 text-[10px]">/ ${(usageStats.budgetUSD || 4.0).toFixed(2)}</span>
                <span className="text-stone-500">|</span>
                <span className="text-emerald-400 font-bold hidden sm:inline">🎯 {usageStats.requestCount} طلب</span>
              </div>

              {/* Theme Toggle (Dark / Silk Graphite) */}
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                    : 'bg-[#262626] border-[#3a3a3a] text-yellow-400 hover:bg-[#333333]'
                }`}
                title={theme === 'dark' ? 'التبديل إلى نمط جرافيت الحريري المات (Silk Graphite)' : 'التبديل إلى الوضع الداكن (Obsidian Dark)'}
              >
                <span>{theme === 'dark' ? '☕ جرافيت مات' : '🌙 داكن كحلي'}</span>
              </button>

              {/* UI Style Toggle (Modern / Classic) */}
              <button
                type="button"
                onClick={() => setUiStyle(uiStyle === 'modern' ? 'classic' : 'modern')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  uiStyle === 'modern'
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-400 hover:bg-amber-500/20'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
                title="التبديل بين النمط الكلاسيكي والنمط السينمائي الجديد"
              >
                <span>{uiStyle === 'modern' ? '🏛️ كلاسيك' : '✨ حديث'}</span>
              </button>

              {/* Quick Action Icons */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleGoHome}
                  className="p-1.5 rounded-lg border border-slate-700/60 hover:bg-slate-800 text-xs transition-colors cursor-pointer"
                  title="الرئيسية (Home)"
                >
                  🏠
                </button>
                <button
                  type="button"
                  onClick={handleClearCacheAndRefresh}
                  className="p-1.5 rounded-lg border border-slate-700/60 hover:bg-slate-800 text-xs transition-colors cursor-pointer"
                  title="مسح الكاش والتحديث"
                >
                  🔄
                </button>
                <button
                  type="button"
                  onClick={() => openConfig('SETTINGS')}
                  className="p-1.5 rounded-lg border border-slate-700/60 hover:bg-slate-800 text-xs transition-colors cursor-pointer"
                  title="الإعدادات (Configuration)"
                >
                  ⚙️
                </button>
                <button
                  type="button"
                  onClick={() => setIsAIStudioExportOpen(true)}
                  className="p-1.5 rounded-lg border border-blue-500/40 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 text-xs transition-colors cursor-pointer"
                  title="تصدير AI Studio"
                >
                  📦
                </button>
                {authRequired && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="p-1.5 rounded-lg border border-red-500/40 bg-red-600/20 hover:bg-red-600/40 text-red-400 text-xs transition-colors cursor-pointer"
                    title="قفل الاستوديو (Lock Studio)"
                  >
                    🔒
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>
      ) : (
        /* Classic Bauhaus Top Bar */
        <CostQuotaWidget
          stats={usageStats}
          onSwitchMode={(newMode) => {
            setUsageStats((prev) => {
              const next = { ...prev, mode: newMode };
              localStorage.setItem('synergy_usage_stats', JSON.stringify(next));
              return next;
            });
          }}
          onUpdateBudget={handleUpdateBudget}
          isPlatformKeyActive={isPlatformKeyActive || (useCustomApiKey && !!customApiKey)}
          apiConnected={apiHealth === 'CONNECTED'}
          isSpendCap={!!apiHealthDetail?.isSpendCap}
          onOpenApiConfig={() => openConfig('API')}
          onOpenHistory={() => setIsSpendHistoryOpen(true)}
          onResetStats={handleResetUsageStats}
        />
      )}

      {/* Spending Cap Warning Banner */}
      {apiHealth === 'DISCONNECTED' && apiHealthDetail?.isSpendCap && (
        <div className="bg-[#2d080e] border-b-2 border-red-500 text-white px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono select-none z-20" dir="rtl">
          <div className="flex items-center gap-2">
            <span className="text-base animate-bounce">⚠️</span>
            <span className="font-bold text-red-200">
              تنبيه سقف المصروفات الشهري (Monthly Spending Cap): لقد تم حظر مفتاح الـ API لأن مشروعك في Google AI Studio وصل لسقف الصرف الشهري ($0.00). يتم التوليد الآن عبر الاستوديو الاحتياطي 24kHz.
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href="https://ai.studio/spend"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-[11px] uppercase rounded shadow transition-all cursor-pointer border border-black"
            >
              رفع سقف المصروفات في قوقل ↗
            </a>
            <button
              type="button"
              onClick={() => openConfig('API')}
              className="px-3 py-1 bg-white hover:bg-gray-100 text-black font-black text-[11px] uppercase rounded shadow transition-all cursor-pointer border border-black"
            >
              تغيير مفتاح الـ API 🔑
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row flex-1 min-h-0 w-full overflow-hidden">
        <style>{`
          .no-scrollbar::-webkit-scrollbar {
            display: none;
          }
          .no-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
          .hover-scrollbar:hover::-webkit-scrollbar {
            display: block;
            width: 8px;
          }
          .hover-scrollbar:hover::-webkit-scrollbar-track {
             background: #F4F4F0;
          }
          .hover-scrollbar:hover::-webkit-scrollbar-thumb {
             background: #1A1A1A;
             border-radius: 4px;
          }
          .hover-scrollbar:hover {
            scrollbar-width: thin;
          }
        `}</style>
        
        {/* Sidebar - Style Selector */}
        <div className={`w-full md:w-1/4 md:min-w-[320px] lg:min-w-[340px] h-[180px] md:h-full flex-shrink-0 z-10 flex flex-col transition-colors duration-200 ${
          uiStyle === 'modern'
            ? theme === 'dark'
              ? 'bg-[#0f172a] border-b md:border-b-0 md:border-r border-slate-800'
              : 'bg-[#1a1a1a] border-b md:border-b-0 md:border-r border-[#2a2a2a]'
            : 'border-b-4 md:border-b-0 md:border-r-4 border-bauhaus-black bg-[#1e1e1e]'
        }`}>
          <div className="flex-1 min-h-0 relative">
            <StyleSelector 
              selectedStyle={currentStyle} 
              onSelect={handleStyleChange}
              onCustomize={handleCustomize}
              customPresets={customPresets}
              onDeletePreset={handleDeletePreset}
              onEditPreset={(preset) => {
                setEditingPreset(preset);
                setIsSavePresetOpen(true);
              }}
              onSaveCurrentAsPreset={() => {
                setEditingPreset(null);
                setIsSavePresetOpen(true);
              }}
              onExportPresets={handleExportPresets}
              onImportPresets={handleImportPresets}
              onExportSingle={handleExportSinglePreset}
              cloudSyncStatus={cloudSyncStatus}
              onSyncPresets={syncPresetsWithServer}
              uiStyle={uiStyle}
              theme={theme}
            />
          </div>
          <Footer className="hidden md:flex" />
        </div>

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col h-full relative min-w-0 overflow-hidden transition-colors duration-200 ${
        uiStyle === 'modern'
          ? theme === 'dark'
            ? 'bg-[#0b1120]'
            : 'bg-[#1e1e1e]'
          : 'bg-[#1e1e1e]'
      }`}>
        
        {/* Workspace Subbar / Header */}
        {uiStyle === 'modern' ? (
          <div className={`flex-shrink-0 px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs z-10 transition-colors select-none ${
            theme === 'dark' ? 'bg-[#0f172a] border-slate-800 text-slate-300' : 'bg-[#222222] border-[#2e2e2e] text-[#f5f5f4]'
          }`}>
            <div className="flex items-center gap-2.5">
              <span className="text-gray-400 font-bold text-[11px]">النمط الحالي:</span>
              <span className={`px-2.5 py-0.5 rounded-md font-black text-xs uppercase text-white shadow-xs ${getColorClass(currentStyle.color, true)}`}>
                {currentStyle.name}
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-gray-400 font-bold text-[11px]">صوت المعلق:</span>
              <button
                type="button"
                onClick={() => openConfig('VOICE')}
                className={`px-2.5 py-0.5 rounded-md font-black text-xs transition-all cursor-pointer flex items-center gap-1.5 border ${
                  theme === 'dark'
                    ? 'bg-slate-900 border-amber-500/40 text-amber-300 hover:border-amber-400 hover:bg-slate-800'
                    : 'bg-[#2a2a2a] border-amber-500/50 text-yellow-400 hover:bg-[#333333]'
                }`}
                title="اضغط لتغيير صوت المعلق وسرعته"
              >
                <span>🎙️</span>
                <span>{activeVoiceLabel}</span>
                <span className="text-[10px] opacity-75">✏️</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 hidden md:inline">
                🎬 التعليق الصوتي السينمائي للأفلام والبودكاست
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                theme === 'dark' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-yellow-400/15 border-yellow-400/40 text-yellow-400'
              }`}>
                100% Verbatim Script
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* Classic Bauhaus Header / Title Area */}
            <div className={`flex-shrink-0 border-b-4 border-bauhaus-black p-3 md:p-6 flex justify-between items-start z-10 transition-colors ${
              theme === 'dark' ? 'bg-[#0f0f0f] text-white' : 'bg-[#222222] text-[#f5f5f4]'
            }`}>
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <img src="/logo.svg" alt="ZHR Synergy V.O" className="w-8 h-8 md:w-9 md:h-9 object-contain drop-shadow" />
                  <h1 className="text-xl md:text-3xl lg:text-4xl font-black uppercase tracking-tighter">
                    Gemini Speech Studio <span className={`text-xs font-bold ${theme === 'dark' ? 'text-gray-400' : 'opacity-60'}`}>استوديو تحويل النص إلى كلام</span>
                  </h1>
                  <span className="text-[10px] font-bold bg-bauhaus-yellow text-black px-2 py-0.5 rounded-sm border border-black">
                    Google AI TTS
                  </span>
                </div>
                
                <div className="flex flex-wrap items-center gap-2 md:gap-3">
                  {/* Model Selector Dropdown */}
                  <div className={`flex items-center gap-1.5 border-2 border-bauhaus-black px-2.5 py-1 text-xs font-bold shadow-sm ${
                    theme === 'dark' ? 'bg-[#181818] text-white' : 'bg-[#262626] text-[#f5f5f4]'
                  }`}>
                    <span className="text-[10px] text-yellow-500 font-extrabold uppercase">النموذج:</span>
                    <select
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className={`bg-transparent font-black text-xs focus:outline-none cursor-pointer ${
                        theme === 'dark' ? 'text-white' : 'text-[#f5f5f4]'
                      }`}
                    >
                      <option value="gemini-3.8-flash-lite-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 3.8 Flash-Lite TTS (الأوفر والأسرع ⚡ الافتراضي)</option>
                      <option value="gemini-3.8-flash-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 3.8 Flash TTS (استوديو عالي الدقة 🎙️)</option>
                      <option value="gemini-2.5-flash-preview-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 2.5 Flash TTS (الجيل 2.5 المتوازن ⚙️)</option>
                      <option value="gemini-2.5-pro-preview-tts" className="bg-[#262626] text-[#f5f5f4]">Gemini 2.5 Pro TTS (تعبير سينمائي ملحمي 🎬)</option>
                    </select>
                  </div>

                  <span className={`px-2 py-0.5 text-[10px] md:text-xs font-bold uppercase text-white ${getColorClass(currentStyle.color, true)}`}>
                    {isCustomMode ? 'Custom Style / مخصص' : 'Current Style / النمط'}
                  </span>
                  <span className="font-bold uppercase tracking-wider text-xs md:text-sm">{currentStyle.name}</span>
                  
                  {/* API Status Button with Live Green/Red Lamp */}
                  <button 
                    onClick={() => openConfig('API')}
                    className={`flex items-center gap-2 px-2.5 py-1 border-2 border-bauhaus-black text-white text-[10px] md:text-xs font-bold uppercase transition-all shadow-sm hover:brightness-110 active:translate-y-0.5 cursor-pointer ${
                      apiHealth === 'CONNECTED' 
                        ? 'bg-[#0f2e1b] border-emerald-500' 
                        : apiHealth === 'DISCONNECTED'
                          ? 'bg-[#2e0f14] border-red-500'
                          : 'bg-bauhaus-black'
                    }`}
                  >
                    <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                      {apiHealth === 'CONNECTED' ? (
                        <>
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_8px_#34d399]"></span>
                        </>
                      ) : apiHealth === 'DISCONNECTED' ? (
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500 shadow-[0_0_8px_#ef4444]"></span>
                      ) : (
                        <span className="animate-pulse relative inline-flex rounded-full h-2 w-2 bg-yellow-400"></span>
                      )}
                    </span>
                    <span className="tracking-wide">
                      {apiHealth === 'CONNECTED' 
                        ? (useCustomApiKey && customApiKey ? 'API: CUSTOM (🟢 متصل)' : 'API: CONNECTED (🟢 متصل)')
                        : apiHealth === 'DISCONNECTED'
                          ? (apiHealthDetail?.isSpendCap 
                              ? 'API: 429 سقف الصرف مكتمل (اضغط لرفعه ↗)'
                              : 'API: 429 مفصول (🔴 اربط مفتاح)')
                          : 'API: جاري الفحص (🟡)'
                      }
                    </span>
                  </button>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleGoHome}
                      className={`flex items-center gap-1 px-2.5 py-1 border-2 border-bauhaus-black text-[10px] md:text-xs font-black uppercase transition-all shadow-sm active:translate-y-0.5 cursor-pointer ${
                        theme === 'dark' ? 'bg-[#181818] text-white hover:bg-yellow-400 hover:text-black' : 'bg-[#262626] text-[#f5f5f4] hover:bg-yellow-400 hover:text-black'
                      }`}
                    >
                      <span>🏠</span>
                      <span>الرئيسية</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearCacheAndRefresh}
                      className={`flex items-center gap-1 px-2.5 py-1 border-2 border-bauhaus-black text-[10px] md:text-xs font-black uppercase transition-all shadow-sm active:translate-y-0.5 cursor-pointer ${
                        theme === 'dark' ? 'bg-[#181818] text-white hover:bg-yellow-400 hover:text-black' : 'bg-[#262626] text-[#f5f5f4] hover:bg-yellow-400 hover:text-black'
                      }`}
                    >
                      <span>🔄</span>
                      <span>تحديث وكاش</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetAllDefaults}
                      className={`flex items-center gap-1 px-2.5 py-1 border-2 border-bauhaus-black text-[10px] md:text-xs font-black uppercase transition-all shadow-sm active:translate-y-0.5 cursor-pointer ${
                        theme === 'dark' ? 'bg-[#181818] text-white hover:bg-yellow-400 hover:text-black' : 'bg-[#262626] text-[#f5f5f4] hover:bg-yellow-400 hover:text-black'
                      }`}
                    >
                      <span>⏮️</span>
                      <span>استعادة الضبط</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openConfig('SETTINGS')}
                      className="flex items-center gap-1.5 px-3 py-1 border-2 border-bauhaus-black bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black text-[10px] md:text-xs font-black uppercase transition-all shadow-hard-sm active:translate-y-0.5 cursor-pointer"
                    >
                      <span>⚙️</span>
                      <span>Configuration</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAIStudioExportOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1 border-2 border-bauhaus-black bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black text-[10px] md:text-xs font-black uppercase transition-all shadow-hard-sm active:translate-y-0.5 cursor-pointer"
                    >
                      <span>📦</span>
                      <span>AI Studio</span>
                    </button>

                    {/* Mode Switches in Classic Header */}
                    <button
                      type="button"
                      onClick={() => setUiStyle('modern')}
                      className="flex items-center gap-1 px-2.5 py-1 border-2 border-bauhaus-black bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] md:text-xs font-black uppercase transition-all shadow-hard-sm active:translate-y-0.5 cursor-pointer"
                      title="التحويل إلى النمط السينمائي الحديث"
                    >
                      <span>✨</span>
                      <span>النمط الحديث</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                      className="flex items-center gap-1 px-2.5 py-1 border-2 border-bauhaus-black bg-slate-900 text-white hover:bg-slate-800 text-[10px] md:text-xs font-black uppercase transition-all shadow-hard-sm active:translate-y-0.5 cursor-pointer"
                      title={theme === 'dark' ? 'التبديل إلى نمط جرافيت الحريري المات (Silk Graphite)' : 'التبديل إلى الوضع الداكن (Obsidian Dark)'}
                    >
                      <span>{theme === 'dark' ? '☕ جرافيت مات' : '🌙 داكن كحلي'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                {/* Main Workspace Prominent Cost & Usage Meter */}
                <div 
                  className="flex flex-wrap items-center gap-2 px-3 py-1.5 bg-[#12161f] text-white border-2 border-bauhaus-black shadow-hard-sm"
                  dir="rtl"
                >
                  <div 
                    onClick={() => setIsSpendHistoryOpen(true)}
                    className="flex items-center gap-1.5 px-2 py-0.5 bg-black/60 border border-amber-500/40 rounded cursor-pointer hover:bg-black/90 transition-colors"
                  >
                    <span className="text-amber-400 font-black text-xs">💰 المصروف:</span>
                    <span className="font-mono font-black text-xs text-amber-300">
                      ${usageStats.totalCostUSD >= 1 ? usageStats.totalCostUSD.toFixed(2) : usageStats.totalCostUSD.toFixed(4)}
                    </span>
                    <span className="text-gray-400 text-[10px] font-mono">
                      / ${(usageStats.budgetUSD || 4.0).toFixed(2)}
                    </span>
                  </div>

                  <div 
                    onClick={() => setIsSpendHistoryOpen(true)}
                    className="flex items-center gap-2 text-xs font-mono cursor-pointer hover:opacity-90"
                  >
                    <span className="text-gray-200 text-xs font-bold font-mono">
                      🎯 {usageStats.requestCount} طلب
                    </span>
                    <span className="text-gray-600">|</span>
                    <span className="text-emerald-400 text-xs font-bold font-mono">
                      🪙 {usageStats.totalTokens.toLocaleString()} توكن
                    </span>
                  </div>

                  <div className="flex items-center gap-1 mr-1">
                    <button
                      type="button"
                      onClick={() => setIsSpendHistoryOpen(true)}
                      className="px-2 py-0.5 bg-bauhaus-yellow hover:bg-yellow-400 text-black border border-black font-black text-[10px] rounded cursor-pointer transition-all shadow-xs"
                    >
                      ✏️ ضبط
                    </button>
                    <button
                      type="button"
                      onClick={handleResetUsageStats}
                      className="px-2 py-0.5 bg-gray-700 hover:bg-red-600 text-white border border-gray-500 font-bold text-[10px] rounded cursor-pointer transition-all"
                    >
                      🔄 تصفير
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Studio Mode Selector (Classic Bauhaus) */}
            <div className={`flex border-b-4 border-bauhaus-black flex-shrink-0 z-10 ${theme === 'dark' ? 'bg-[#0e0e0e]' : 'bg-[#1a1a1a]'}`} dir="rtl">
              <button
                onClick={() => setStudioMode('SINGLE')}
                className={`flex-1 py-2.5 px-3 md:px-4 font-black text-xs md:text-sm uppercase tracking-wide transition-all border-l-2 border-bauhaus-black flex items-center justify-center gap-1.5 cursor-pointer ${
                  studioMode === 'SINGLE'
                    ? 'bg-bauhaus-yellow text-bauhaus-black border-b-4 border-b-bauhaus-black shadow-inner font-black'
                    : theme === 'dark'
                    ? 'bg-[#141414] text-gray-200 hover:bg-[#1f1f1f] hover:text-yellow-400'
                    : 'bg-[#242424] text-[#f5f5f4] hover:bg-[#2e2e2e] hover:text-yellow-400'
                }`}
              >
                <span>🎙️</span>
                <span>المعلق الفردي السينمائي</span>
              </button>

              <button
                onClick={() => setStudioMode('MULTI_SPEAKER')}
                className={`flex-1 py-2.5 px-3 md:px-4 font-black text-xs md:text-sm uppercase tracking-wide transition-all border-l-2 border-bauhaus-black flex items-center justify-center gap-1.5 cursor-pointer ${
                  studioMode === 'MULTI_SPEAKER'
                    ? 'bg-bauhaus-yellow text-bauhaus-black border-b-4 border-b-bauhaus-black shadow-inner font-black'
                    : theme === 'dark'
                    ? 'bg-[#141414] text-gray-200 hover:bg-[#1f1f1f] hover:text-yellow-400'
                    : 'bg-[#242424] text-[#f5f5f4] hover:bg-[#2e2e2e] hover:text-yellow-400'
                }`}
              >
                <span>👥</span>
                <span>بودكاست وحوار ثنائي</span>
              </button>

              <button
                onClick={() => setStudioMode('DIRECTOR_PROFILE')}
                className={`flex-1 py-2.5 px-3 md:px-4 font-black text-xs md:text-sm uppercase tracking-wide transition-all border-l-2 border-bauhaus-black flex items-center justify-center gap-1.5 cursor-pointer ${
                  studioMode === 'DIRECTOR_PROFILE'
                    ? 'bg-bauhaus-yellow text-bauhaus-black border-b-4 border-b-bauhaus-black shadow-inner font-black'
                    : theme === 'dark'
                    ? 'bg-[#141414] text-gray-200 hover:bg-[#1f1f1f] hover:text-yellow-400'
                    : 'bg-[#242424] text-[#f5f5f4] hover:bg-[#2e2e2e] hover:text-yellow-400'
                }`}
              >
                <span>🎬</span>
                <span>بروفايل المشهد والمخرج</span>
              </button>

              <button
                onClick={() => setStudioMode('DOCUMENTATION')}
                className={`flex-1 py-2.5 px-3 md:px-4 font-black text-xs md:text-sm uppercase tracking-wide transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  studioMode === 'DOCUMENTATION'
                    ? 'bg-bauhaus-yellow text-bauhaus-black border-b-4 border-b-bauhaus-black shadow-inner font-black'
                    : theme === 'dark'
                    ? 'bg-[#141414] text-gray-200 hover:bg-[#1f1f1f] hover:text-yellow-400'
                    : 'bg-[#242424] text-[#f5f5f4] hover:bg-[#2e2e2e] hover:text-yellow-400'
                }`}
              >
                <span>📖</span>
                <span>دليل ومرجع Gemini</span>
              </button>
            </div>
          </>
        )}

        {/* Notification Banner */}
        {notification && (
          <div className="bg-amber-100 border-b-2 border-amber-400 px-4 py-2 flex items-center justify-between text-xs text-amber-950 font-bold" dir="rtl">
            <div className="flex items-center gap-2">
              <span className="text-amber-600 text-sm">💡</span>
              <span>{notification}</span>
            </div>
            <button 
              onClick={() => setNotification(null)}
              className="text-amber-800 hover:text-black font-black text-sm px-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {studioMode === 'MULTI_SPEAKER' ? (
          <div className={`flex-1 relative overflow-y-auto ${theme === 'dark' ? 'bg-[#0a0a0a] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'}`}>
            <MultiSpeakerStudio apiKey={useCustomApiKey && customApiKey ? customApiKey : undefined} model={selectedModel} onUsageUpdate={handleSubStudioUsage} theme={theme} uiStyle={uiStyle} />
          </div>
        ) : studioMode === 'DIRECTOR_PROFILE' ? (
          <div className={`flex-1 relative overflow-y-auto ${theme === 'dark' ? 'bg-[#0a0a0a] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'}`}>
            <DirectorProfileStudio apiKey={useCustomApiKey && customApiKey ? customApiKey : undefined} model={selectedModel} onUsageUpdate={handleSubStudioUsage} theme={theme} uiStyle={uiStyle} />
          </div>
        ) : studioMode === 'DOCUMENTATION' ? (
          <div className={`flex-1 relative overflow-y-auto ${theme === 'dark' ? 'bg-[#0a0a0a] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'}`}>
            <DocumentationView theme={theme} uiStyle={uiStyle} />
          </div>
        ) : (
          <>
            {/* Text Input & Dramatic Control Area */}
            <div className={`flex-1 p-3 md:p-6 relative flex flex-col min-h-0 overflow-y-auto transition-colors ${
              uiStyle === 'modern' ? (theme === 'dark' ? 'bg-[#0b1120]' : 'bg-[#1e1e1e]') : 'bg-[#1e1e1e]'
            }`}>
              <div className="flex flex-col h-full">
            
            {/* Top Toolbar - DRAMATIZE Yellow/Black Style on all boxes */}
            <div className="flex flex-col md:flex-row justify-between md:items-center gap-x-3 gap-y-2 mb-2 md:mb-3 flex-shrink-0 z-30 relative select-none">
              
              {/* Box 1: Prompt Preview Bar - DRAMATIZE Style */}
              <button
                 onClick={() => setIsPromptOpen(true)}
                 className="flex-1 min-w-0 text-left px-3 py-2 md:px-4 md:py-2.5 border-3 md:border-4 border-bauhaus-black bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black shadow-hard hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_#1A1A1A] active:translate-y-0 active:shadow-none transition-all group flex items-center gap-2 cursor-pointer w-full md:w-auto"
                 title="System Instructions Preview — معاينة وتعديل تعليمات وتوجيهات النظام المعتمدة"
              >
                 <span className="text-[10px] md:text-xs font-black uppercase text-white bg-bauhaus-black px-2 py-0.5 rounded-xs flex-shrink-0 tracking-wider">
                    {isCustomMode ? 'تعديل / CONFIGURE' : 'SYSTEM INSTRUCTIONS'}
                 </span>
                 <span className="font-mono text-xs md:text-sm font-black text-bauhaus-black truncate flex-1">
                   {promptPreview}...
                 </span>
              </button>

              <div className="flex flex-wrap items-center gap-2 flex-shrink-0 self-end md:self-auto ml-auto md:ml-0">
                {/* Box 2: Interactive Language Dropdown - DRAMATIZE Style */}
                <LanguageSelector 
                  selectedLanguageCode={selectedLanguageCode} 
                  onSelectLanguage={handleSelectLanguage}
                  theme={theme}
                  uiStyle={uiStyle}
                />
              
                {/* Box 3: Quick Tashkeel Button & Undo - DRAMATIZE Style */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleQuickDiacritize}
                    disabled={isQuickDiacritizing || isGenerating || !text.trim()}
                    className="flex items-center gap-1.5 text-xs md:text-sm font-black uppercase bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black border-3 md:border-4 border-bauhaus-black shadow-hard hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_#1A1A1A] active:translate-y-0 active:shadow-none px-3 py-2 md:px-4 md:py-2.5 transition-all cursor-pointer disabled:opacity-50"
                    title="تشكيل النص العربي بالكامل لضمان نطق فصيح وسليم دون أخطاء نحوية"
                  >
                    <span className="text-base">{isQuickDiacritizing ? '⏳' : '✨'}</span>
                    <span className="hidden sm:inline font-black">{isQuickDiacritizing ? 'جاري التشكيل...' : 'تشكيل النص'}</span>
                  </button>
                  {preTashkeelText !== null && (
                    <button
                      type="button"
                      onClick={handleUndoTashkeel}
                      className="flex items-center gap-1 text-xs md:text-sm font-black uppercase bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black border-3 md:border-4 border-bauhaus-black shadow-hard hover:-translate-y-0.5 active:translate-y-0 px-2.5 py-2 md:py-2.5 transition-all cursor-pointer"
                      title="استعادة النص الأصلي قبل التشكيل"
                    >
                      <span>↩️</span>
                      <span>تراجع</span>
                    </button>
                  )}
                </div>

                {/* Box 4: PROMINENT DRAMATIZE PERFORMANCE BUTTON */}
                <button
                  onClick={handleDramatizeClick}
                  disabled={isDramatizing || isGenerating || !text.trim()}
                  className={`
                    flex items-center gap-2 text-xs md:text-sm font-black uppercase border-3 md:border-4 border-bauhaus-black px-3 py-2 md:px-5 md:py-2.5 transition-all cursor-pointer
                    focus:outline-none focus:ring-4 focus:ring-bauhaus-yellow
                    ${isDramatizing 
                      ? 'bg-bauhaus-yellow text-bauhaus-black cursor-wait shadow-none animate-pulse' 
                      : 'bg-bauhaus-yellow text-bauhaus-black shadow-hard hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_#1A1A1A] active:translate-y-0 active:shadow-none'
                    }
                  `}
                  title="تحويل الأداء الصوتي إلى إلقاء درامي سينمائي مع الحفاظ على النص الأصلي 100% كما كُتب"
                >
                  {isDramatizing ? (
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 bg-bauhaus-black rounded-full animate-ping" />
                      <span className="tracking-wider">جارٍ إخراج الأداء الصوتي...</span>
                    </div>
                  ) : (
                    <>
                      <span className="text-base md:text-lg">🎭</span>
                      <span className="tracking-tight">أداء درامي سينمائي | DRAMATIZE</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* VISUAL DIRECTOR'S BLUEPRINT CARD */}
            {dramaticProfile?.active && (
              <div className="flex-shrink-0 bg-[#242424] border-4 border-bauhaus-black p-3 md:p-4 mb-3 shadow-hard transition-all text-[#f5f5f4]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b-2 border-bauhaus-black pb-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="bg-bauhaus-red text-white text-[10px] md:text-xs font-black uppercase px-2 py-0.5 tracking-wider">
                      🎬 المخرج الصوتي السينمائي (ACTIVE DIRECTOR BLUEPRINT)
                    </span>
                    <span className="text-xs md:text-sm font-black text-yellow-400 uppercase">
                      {dramaticProfile.emotion}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase bg-bauhaus-green text-white px-2 py-0.5 border border-bauhaus-black">
                      ✓ النص الأصلي محفوظ 100% حرفياً
                    </span>
                    <button
                      onClick={() => setShowDirectorDetails(!showDirectorDetails)}
                      className="text-[10px] font-bold uppercase underline hover:text-yellow-400 cursor-pointer text-[#a8a29e]"
                    >
                      {showDirectorDetails ? 'إخفاء التفاصيل' : 'عرض توجيهات المخرج'}
                    </button>
                  </div>
                </div>

                {/* Director Controls Grid with Dropdowns and Manual Editing */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                  
                  {/* 1. STYLE / حالة الأداء */}
                  <div className="bg-[#1c1c1c] border-2 border-bauhaus-black p-2 flex flex-col justify-between shadow-sm">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] uppercase font-black text-[#a8a29e]">STYLE / حالة الأداء</span>
                      <span className="text-[9px] bg-yellow-400 text-black px-1.5 py-0.2 rounded font-mono uppercase font-black">
                        {dramaticProfile.emotionalStyle}
                      </span>
                    </div>

                    {/* Dropdown Preset Selector */}
                    <div className="space-y-1">
                      <select
                        className="w-full p-1.5 bg-[#141414] border-2 border-bauhaus-black font-black uppercase text-[11px] text-[#f5f5f4] focus:outline-none focus:ring-2 focus:ring-bauhaus-yellow cursor-pointer"
                        value={PRESET_STYLES.some(p => p.value.toLowerCase() === dramaticProfile.emotionalStyle.toLowerCase()) ? dramaticProfile.emotionalStyle.toLowerCase() : '__custom__'}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val !== '__custom__') {
                            setDramaticProfile(prev => prev ? ({ ...prev, emotionalStyle: val }) : null);
                            setEmotionSettings(prev => ({ ...prev, emotionalStyle: val }));
                            setVoiceSettings(prev => ({ ...prev, style: val }));
                            setDownloadData(null);
                          }
                        }}
                      >
                        <option disabled value="">-- اختر قالباً / Select Preset --</option>
                        {PRESET_STYLES.map(p => (
                          <option key={p.value} value={p.value} className="bg-[#181818] text-[#f5f5f4]">{p.label}</option>
                        ))}
                        <option value="__custom__" className="bg-[#181818] text-yellow-400">✎ مخصص / Custom Text</option>
                      </select>

                      {/* Manual Custom Input */}
                      <input
                        type="text"
                        placeholder="أو اكتب الأسلوب يدوياً..."
                        className="w-full px-2 py-1 bg-[#141414] border border-[#383838] font-bold text-xs uppercase text-[#f5f5f4] focus:border-yellow-400 focus:outline-none placeholder-[#78716c]"
                        value={dramaticProfile.emotionalStyle}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDramaticProfile(prev => prev ? ({ ...prev, emotionalStyle: val }) : null);
                          setEmotionSettings(prev => ({ ...prev, emotionalStyle: val }));
                          setVoiceSettings(prev => ({ ...prev, style: val }));
                          setDownloadData(null);
                        }}
                      />
                    </div>
                  </div>

                  {/* 2. TONE / نبرة الصوت */}
                  <div className="bg-[#1c1c1c] border-2 border-bauhaus-black p-2 flex flex-col justify-between shadow-sm">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] uppercase font-black text-[#a8a29e]">TONE / نبرة الصوت</span>
                      <span className="text-[9px] bg-yellow-400 text-black px-1.5 py-0.2 rounded font-mono uppercase font-black">
                        {dramaticProfile.tone}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <select
                        className="w-full p-1.5 bg-[#141414] border-2 border-bauhaus-black font-black uppercase text-[11px] text-[#f5f5f4] focus:outline-none focus:ring-2 focus:ring-bauhaus-yellow cursor-pointer"
                        value={PRESET_TONES.some(p => p.value.toLowerCase() === dramaticProfile.tone.toLowerCase()) ? dramaticProfile.tone.toLowerCase() : '__custom__'}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val !== '__custom__') {
                            setDramaticProfile(prev => prev ? ({ ...prev, tone: val }) : null);
                            setVoiceSettings(prev => ({ ...prev, tone: val }));
                            setDownloadData(null);
                          }
                        }}
                      >
                        <option disabled value="">-- اختر نبرة / Select Tone --</option>
                        {PRESET_TONES.map(p => (
                          <option key={p.value} value={p.value} className="bg-[#181818] text-[#f5f5f4]">{p.label}</option>
                        ))}
                        <option value="__custom__" className="bg-[#181818] text-yellow-400">✎ مخصص / Custom Tone</option>
                      </select>

                      <input
                        type="text"
                        placeholder="أو اكتب النبرة يدوياً..."
                        className="w-full px-2 py-1 bg-[#141414] border border-[#383838] font-bold text-xs uppercase text-[#f5f5f4] focus:border-yellow-400 focus:outline-none placeholder-[#78716c]"
                        value={dramaticProfile.tone}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDramaticProfile(prev => prev ? ({ ...prev, tone: val }) : null);
                          setVoiceSettings(prev => ({ ...prev, tone: val }));
                          setDownloadData(null);
                        }}
                      />
                    </div>
                  </div>

                  {/* 3. INTENSITY / قوة الأداء */}
                  <div className="bg-[#1c1c1c] border-2 border-bauhaus-black p-2 flex flex-col justify-between shadow-sm">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] uppercase font-black text-[#a8a29e]">INTENSITY / قوة الأداء</span>
                      <span className="text-[9px] bg-bauhaus-red text-white px-1.5 py-0.2 rounded font-mono font-bold">
                        {dramaticProfile.intensity}%
                      </span>
                    </div>

                    <div className="space-y-1">
                      <select
                        className="w-full p-1.5 bg-[#141414] border-2 border-bauhaus-black font-black uppercase text-[11px] text-[#f5f5f4] focus:outline-none focus:ring-2 focus:ring-bauhaus-yellow cursor-pointer"
                        value={dramaticProfile.intensity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setDramaticProfile(prev => prev ? ({ ...prev, intensity: val }) : null);
                          setVoiceSettings(prev => ({ ...prev, intensity: val }));
                          setDownloadData(null);
                        }}
                      >
                        {PRESET_INTENSITIES.map(p => (
                          <option key={p.value} value={p.value} className="bg-[#181818] text-[#f5f5f4]">{p.label}</option>
                        ))}
                      </select>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="range"
                          min="30"
                          max="100"
                          step="1"
                          className="flex-1 accent-bauhaus-red cursor-pointer h-2 bg-[#2e2e2e] border border-bauhaus-black rounded"
                          value={dramaticProfile.intensity}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setDramaticProfile(prev => prev ? ({ ...prev, intensity: val }) : null);
                            setVoiceSettings(prev => ({ ...prev, intensity: val }));
                            setDownloadData(null);
                          }}
                        />
                        <span className="font-mono font-bold text-xs w-9 text-right text-yellow-400">{dramaticProfile.intensity}%</span>
                      </div>
                    </div>
                  </div>

                  {/* 4. CADENCE / سرعة الإلقاء */}
                  <div className="bg-[#1c1c1c] border-2 border-bauhaus-black p-2 flex flex-col justify-between shadow-sm">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] uppercase font-black text-[#a8a29e]">CADENCE / سرعة الإلقاء</span>
                      <span className="text-[9px] bg-yellow-400 text-black px-1.5 py-0.2 rounded font-mono font-bold">
                        {dramaticProfile.speed}x
                      </span>
                    </div>

                    <div className="space-y-1">
                      <select
                        className="w-full p-1.5 bg-[#141414] border-2 border-bauhaus-black font-black uppercase text-[11px] text-[#f5f5f4] focus:outline-none focus:ring-2 focus:ring-bauhaus-yellow cursor-pointer"
                        value={dramaticProfile.speed}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setDramaticProfile(prev => prev ? ({ ...prev, speed: val }) : null);
                          setVoiceSettings(prev => ({ ...prev, speed: val }));
                          setDownloadData(null);
                        }}
                      >
                        {PRESET_CADENCES.map(p => (
                          <option key={p.value} value={p.value} className="bg-[#181818] text-[#f5f5f4]">{p.label}</option>
                        ))}
                      </select>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="range"
                          min="0.70"
                          max="1.30"
                          step="0.05"
                          className="flex-1 accent-yellow-400 cursor-pointer h-2 bg-[#2e2e2e] border border-bauhaus-black rounded"
                          value={dramaticProfile.speed}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setDramaticProfile(prev => prev ? ({ ...prev, speed: val }) : null);
                            setVoiceSettings(prev => ({ ...prev, speed: val }));
                            setDownloadData(null);
                          }}
                        />
                        <span className="font-mono font-bold text-xs w-9 text-right text-yellow-400">{dramaticProfile.speed}x</span>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Summary Arc & Apply Button */}
                <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#1c1c1c] border-2 border-yellow-400 p-2.5">
                  <p className="text-xs font-bold text-[#f5f5f4] flex-1">
                    <span className="text-yellow-400 font-black">الخطة الصوتية: </span>
                    {dramaticProfile.summary}
                  </p>
                  
                  {/* Re-generate audio with modified parameters button */}
                  <button
                    onClick={() => {
                      if (!dramaticProfile) return;
                      generateAndPlayAudio({
                        textToSpeak: text,
                        voiceToUse: selectedVoice,
                        stylePrompt: dramaticProfile.directorNotes,
                        vSettings: {
                          ...voiceSettings,
                          intensity: dramaticProfile.intensity,
                          speed: dramaticProfile.speed,
                          tone: dramaticProfile.tone,
                          style: dramaticProfile.emotionalStyle,
                        },
                        eSettings: {
                          ...emotionSettings,
                          emotionalStyle: dramaticProfile.emotionalStyle,
                        },
                        allowPreloaded: false,
                      });
                    }}
                    disabled={isGenerating || isDramatizing}
                    className="flex-shrink-0 px-3 py-1.5 bg-yellow-400 text-black font-black text-xs uppercase hover:bg-yellow-300 transition-all shadow-hard-sm cursor-pointer"
                  >
                    تطبيق وتشغيل بالتعديلات الجديدة ⚡
                  </button>
                </div>

                {/* Detailed Silent Director Notes */}
                {showDirectorDetails && (
                  <div className="mt-2 p-2 bg-[#181818] border-2 border-bauhaus-black text-xs font-mono text-[#f5f5f4]">
                    <div className="font-bold uppercase text-[10px] text-[#a8a29e] mb-1">
                      توجيهات التنفس والوقفات الصامتة (Silent Performance Metadata):
                    </div>
                    <textarea
                      rows={2}
                      className="w-full p-2 bg-[#121212] border border-[#383838] font-mono text-xs text-[#f5f5f4] focus:outline-none focus:border-yellow-400"
                      value={dramaticProfile.directorNotes}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDramaticProfile(prev => prev ? ({ ...prev, directorNotes: val }) : null);
                        setDownloadData(null);
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Quick Command Tags Bar */}
            <CommandTagsBar 
              onInsertTag={handleInsertTag} 
              disabled={isGenerating || isDramatizing}
              onOpenGuide={() => setIsDeliveryGuideOpen(true)}
              uiStyle={uiStyle}
              theme={theme}
            />

            {/* Prominent Live Script Cost & Stats Banner (Classic Mode Only) */}
            {uiStyle === 'classic' && (
              <div className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-2 border-bauhaus-black mb-2 text-xs font-bold shadow-sm ${
                theme === 'dark' ? 'bg-[#141414] border-yellow-400 text-white' : 'bg-[#222222] border-yellow-400 text-[#f5f5f4]'
              }`} dir="rtl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base">📊</span>
                  <span className={`font-black ${theme === 'dark' ? 'text-yellow-400' : 'text-yellow-400'}`}>عداد الاستهلاك المالي التقديري (الصفحة الأولى):</span>
                  <span className={`font-mono font-black px-2 py-0.5 border border-black shadow-xs ${
                    theme === 'dark' ? 'bg-black text-yellow-300' : 'bg-black text-yellow-300'
                  }`}>
                    💰 المصروف: ${usageStats.totalCostUSD >= 1 ? usageStats.totalCostUSD.toFixed(2) : usageStats.totalCostUSD.toFixed(4)} / ${(usageStats.budgetUSD || 4.0).toFixed(2)}
                  </span>
                  <span className={`font-mono px-1.5 py-0.5 border ${
                    theme === 'dark' ? 'bg-black text-gray-200 border-gray-700' : 'bg-black text-[#f5f5f4] border-gray-700'
                  }`}>
                    🎯 {usageStats.requestCount} طلب صوتي
                  </span>
                  <span className={`font-mono px-1.5 py-0.5 border ${
                    theme === 'dark' ? 'bg-black text-gray-200 border-gray-700' : 'bg-black text-[#f5f5f4] border-gray-700'
                  }`}>
                    ⏱️ {usageStats.totalSeconds.toFixed(1)} ثانية
                  </span>
                  <span className={`font-mono px-1.5 py-0.5 border ${
                    theme === 'dark' ? 'bg-black text-yellow-400 border-gray-700' : 'bg-black text-yellow-400 border-gray-700'
                  }`}>
                    🪙 {usageStats.totalTokens.toLocaleString()} توكن
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsSpendHistoryOpen(true)}
                    className="px-2 py-0.5 bg-bauhaus-yellow hover:bg-yellow-400 text-black border border-black font-black text-[11px] rounded cursor-pointer transition-all shadow-xs"
                    title="تعديل رقم المصروف بالدولار أو سقف الميزانية"
                  >
                    ✏️ ضبط الاستهلاك
                  </button>
                  <button
                    type="button"
                    onClick={handleResetUsageStats}
                    className="px-2 py-0.5 bg-[#262626] hover:bg-yellow-400 hover:text-black text-[#f5f5f4] border border-[#383838] font-bold text-[11px] rounded cursor-pointer transition-all"
                    title="تصفير العداد لبدء دورة جديدة"
                  >
                    🔄 تصفير
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSpendHistoryOpen(true)}
                    className="px-2 py-0.5 bg-bauhaus-yellow hover:bg-yellow-400 text-black border border-black font-bold text-[11px] rounded cursor-pointer transition-all shadow-xs"
                    title="عرض سجل الطلبات وتصدير CSV أو JSON"
                  >
                    📜 السجل والتصدير
                  </button>
                  <button
                    type="button"
                    onClick={() => openConfig('SETTINGS')}
                    className="px-2.5 py-0.5 bg-bauhaus-black text-white hover:bg-yellow-400 hover:text-black border border-black font-black text-[11px] uppercase transition-all shadow-xs cursor-pointer flex items-center gap-1"
                    title="فتح نافذة الإعدادات والتحكم (Configuration System)"
                  >
                    <span>⚙️</span>
                    <span>Configuration</span>
                  </button>
                </div>
              </div>
            )}

            {/* Script Textarea Editor */}
            <div className={`relative flex-1 min-h-[140px] transition-all mb-2 flex flex-col ${
              uiStyle === 'modern'
                ? theme === 'dark'
                  ? 'bg-[#0f172a] border border-slate-800 rounded-2xl shadow-xl overflow-hidden'
                  : 'bg-[#262626] border border-[#3a3a3a] rounded-2xl shadow-xl overflow-hidden'
                : theme === 'dark'
                ? 'shadow-hard bg-[#141414] border-4 border-bauhaus-black text-white'
                : 'shadow-hard bg-[#262626] border-4 border-bauhaus-black text-[#f5f5f4]'
            }`}>
              <div className={`flex justify-between items-center px-4 py-2 text-[10px] font-bold uppercase ${
                uiStyle === 'modern'
                  ? theme === 'dark'
                    ? 'border-b border-slate-800 bg-slate-900/60 text-slate-400'
                    : 'border-b border-[#333333] bg-[#202020] text-[#a8a29e]'
                  : theme === 'dark'
                  ? 'border-b-2 border-bauhaus-black bg-[#1c1c1c] text-yellow-400'
                  : 'border-b-2 border-bauhaus-black bg-[#202020] text-yellow-400'
              }`}>
                <span>Original Voice-Over Script / نص التعليق الصوتي الأصلي</span>
                <span>{isArabic ? 'اللغة العربية (RTL)' : 'LTR'}</span>
              </div>
              <textarea 
                ref={textareaRef}
                dir={isArabic ? 'rtl' : 'ltr'}
                className={`w-full flex-1 resize-none p-4 md:p-6 text-lg md:text-2xl font-bold bg-transparent outline-none leading-relaxed ${
                  theme === 'dark'
                    ? 'text-slate-100 placeholder-slate-600 focus:bg-slate-900/30'
                    : 'text-[#f5f5f4] placeholder-[#78716c] focus:bg-[#202020]/50'
                }`}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setDownloadData(null);
                }}
                placeholder="اكتب أو الصق نص التعليق الصوتي هنا..."
              />
              <div className={`flex justify-between items-center px-4 py-2 text-[10px] md:text-xs font-bold ${
                uiStyle === 'modern'
                  ? theme === 'dark'
                    ? 'bg-slate-900/60 border-t border-slate-800 text-slate-400'
                    : 'bg-[#202020] border-t border-[#333333] text-[#a8a29e]'
                  : 'bg-[#202020] border-t-2 border-bauhaus-black text-[#a8a29e]'
              }`}>
                <span className={theme === 'dark' ? 'text-slate-400' : 'text-[#a8a29e]'}>
                  {isArabic ? 'سيتم نطق هذا النص بالكامل 100% دون تغيير أي كلمة' : 'Script will be spoken 100% verbatim'}
                </span>
                <span className={
                  uiStyle === 'modern'
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded font-mono'
                    : 'bg-bauhaus-black text-yellow-400 px-2 py-0.5 border border-yellow-400'
                }>
                  {text.length} CHARS
                </span>
              </div>
            </div>
            
            {/* Error Message Alert */}
            {error && (
              <div className="flex-shrink-0 mt-2 p-3 bg-bauhaus-red text-white font-bold border-4 border-bauhaus-black flex flex-col sm:flex-row justify-between items-center gap-3">
                <div className="flex-1 text-xs md:text-sm">خطأ: {error}</div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <button 
                    onClick={() => openConfig('API')}
                    className="px-3 py-1 bg-bauhaus-yellow text-bauhaus-black border-2 border-bauhaus-black text-xs uppercase font-black"
                  >
                    مفتاح API
                  </button>
                  <button 
                    onClick={() => {
                      setError(null);
                      handlePlay();
                    }}
                    disabled={retryCooldown > 0}
                    className="px-3 py-1 bg-white text-bauhaus-black border-2 border-bauhaus-black text-xs uppercase font-black"
                  >
                    {retryCooldown > 0 ? `إعادة بعد ${retryCooldown}ث` : 'إعادة المحاولة'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Bar & Master Audio Controls */}
        <div className={`flex-shrink-0 z-20 transition-colors select-none ${
          uiStyle === 'modern'
            ? theme === 'dark'
              ? 'border-t border-slate-800 bg-[#0f172a]/95 backdrop-blur-md p-3 md:p-4 text-slate-200'
              : 'border-t border-[#2e2e2e] bg-[#1e1e1e]/95 backdrop-blur-md p-3 md:p-4 text-[#f5f5f4] shadow-lg'
            : 'border-t-4 border-bauhaus-black bg-[#1e1e1e] p-3 md:p-6 text-[#f5f5f4]'
        }`}>
          
          {/* A/B Audio Comparison Bar */}
          {previousAudio && (
            <div 
              className={`w-full mb-3 p-2 md:p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold select-none ${
                uiStyle === 'modern'
                  ? theme === 'dark'
                    ? 'bg-slate-900/90 border border-amber-500/30 rounded-xl'
                    : 'bg-[#262626] border border-amber-500/40 rounded-xl'
                  : 'bg-[#262626] border-2 border-bauhaus-black text-[#f5f5f4] shadow-xs'
              }`}
              dir="rtl"
            >
              <div className="flex items-center gap-2">
                <span className={
                  uiStyle === 'modern'
                    ? 'px-2 py-0.5 bg-amber-400 text-slate-950 font-black text-[10px] rounded'
                    : 'px-2 py-0.5 bg-bauhaus-black text-bauhaus-yellow font-mono text-[10px] uppercase border border-black rounded-xs'
                }>
                  🔀 مقارنة A / B
                </span>
                <span className="text-[11px]">
                  قارن فوراً بين التوليد الحالي والسابق بنقرة واحدة:
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => switchAudioSlot('A')}
                  className={`px-3 py-1 text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                    uiStyle === 'modern'
                      ? activeAudioSlot === 'A'
                        ? 'bg-blue-600 text-white rounded-lg shadow-sm'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg'
                      : activeAudioSlot === 'A'
                        ? 'bg-bauhaus-blue text-white shadow-hard-sm -translate-y-0.5 border-2 border-bauhaus-black'
                        : 'bg-[#262626] hover:bg-[#333333] text-[#f5f5f4] border-2 border-bauhaus-black'
                  }`}
                  title="استماع وتحديد النسخة الحالية A"
                >
                  <span>{activeAudioSlot === 'A' ? '▶' : '○'}</span>
                  <span>النسخة الحالية (A) • {currentAudioVoiceRef.current || selectedVoice}</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchAudioSlot('B')}
                  className={`px-3 py-1 text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                    uiStyle === 'modern'
                      ? activeAudioSlot === 'B'
                        ? 'bg-rose-600 text-white rounded-lg shadow-sm'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg'
                      : activeAudioSlot === 'B'
                        ? 'bg-bauhaus-red text-white shadow-hard-sm -translate-y-0.5 border-2 border-bauhaus-black'
                        : 'bg-[#262626] hover:bg-[#333333] text-[#f5f5f4] border-2 border-bauhaus-black'
                  }`}
                  title="استماع وتحديد النسخة السابقة B"
                >
                  <span>{activeAudioSlot === 'B' ? '▶' : '○'}</span>
                  <span>النسخة السابقة (B) • {previousAudio.voiceName}</span>
                </button>
              </div>
            </div>
          )}

          {/* Real-time Playback Progress Bar */}
          {isPlaying && (
            <div className="w-full mb-3 flex items-center gap-3">
              <span className="text-[10px] font-mono font-bold text-gray-400">PLAYING</span>
              <div className={`flex-1 h-2 relative overflow-hidden ${
                uiStyle === 'modern' ? 'bg-slate-800 rounded-full' : 'bg-gray-100 border-2 border-bauhaus-black'
              }`}>
                <div 
                  className={`h-full transition-all duration-100 ${
                    uiStyle === 'modern' ? 'bg-amber-400 rounded-full' : 'bg-bauhaus-red'
                  }`}
                  style={{ width: `${playbackProgress}%` }}
                />
              </div>
              <span className="text-[10px] font-mono font-bold">
                {Math.round(playbackProgress)}%
              </span>
            </div>
          )}

          <div className="flex items-center justify-between relative gap-2">
            
            {/* Left: Dual Download Audio Buttons */}
            <div className="flex-1 flex flex-wrap items-center justify-start min-w-0 gap-2 pr-2">
              {uiStyle === 'modern' ? (
                <>
                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={!downloadData}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs transition-all shadow-sm active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    title="تحميل الملف الصوتي الأصلي فائق الجودة بصيغة WAV Master"
                  >
                    <span>📥</span>
                    <span>WAV | Master</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMp3}
                    disabled={!downloadData || isConvertingMp3}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                      theme === 'dark' 
                        ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700' 
                        : 'bg-[#262626] border-[#3a3a3a] text-[#f5f5f4] hover:bg-[#333333]'
                    }`}
                    title="تحميل نسخة مضغوطة MP3"
                  >
                    <span>{isConvertingMp3 ? '⏳' : '📥'}</span>
                    <span>{isConvertingMp3 ? 'جارِ التحويل...' : 'MP3 | خفيف'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportSrt('srt')}
                    disabled={!downloadData || isTranscribingSrt}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-purple-600/40 bg-purple-900/30 hover:bg-purple-900/50 text-purple-300 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    title="توليد وتصدير ملف ترجمة متزامن بالمللي ثانية (.srt)"
                  >
                    <span>{isTranscribingSrt ? '⏳' : '📜'}</span>
                    <span>{isTranscribingSrt ? 'تفريغ...' : 'SRT | ترجمة'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportSrt('json')}
                    disabled={!downloadData || isTranscribingSrt}
                    className={`hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                        : 'bg-[#262626] border-[#3a3a3a] text-[#f5f5f4] hover:bg-[#333333]'
                    }`}
                    title="تصدير توقيت كل كلمة بدقة بالغة (.json) لمشاريع Remotion"
                  >
                    <span>⚡ Word JSON</span>
                  </button>
                </>
              ) : (
                <>
                  <BauhausButton 
                    onClick={handleDownload}
                    disabled={!downloadData}
                    variant="primary"
                    icon={<DownloadIcon className="w-4 h-4 md:w-5 md:h-5" />}
                    className="text-xs p-2 md:p-3 whitespace-nowrap focus:outline-none focus:ring-4 focus:ring-bauhaus-black"
                  >
                    <span>WAV | Master</span>
                  </BauhausButton>

                  <button
                    type="button"
                    onClick={handleDownloadMp3}
                    disabled={!downloadData || isConvertingMp3}
                    className={`
                      flex items-center gap-1.5 px-3 py-2 md:py-2.5 border-2 border-bauhaus-black font-bold uppercase text-xs transition-all shadow-hard-sm cursor-pointer
                      ${isConvertingMp3 ? 'bg-gray-300 text-gray-700 cursor-wait' : 'bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black active:translate-y-0.5'}
                      disabled:opacity-50 disabled:cursor-not-allowed
                    `}
                  >
                    <span>{isConvertingMp3 ? '⏳' : '📥'}</span>
                    <span>{isConvertingMp3 ? 'جارِ التحويل...' : 'MP3 | خفيف'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportSrt('srt')}
                    disabled={!downloadData || isTranscribingSrt}
                    className={`
                      flex items-center gap-1.5 px-3 py-2 md:py-2.5 border-2 border-bauhaus-black font-bold uppercase text-xs transition-all shadow-hard-sm cursor-pointer
                      ${isTranscribingSrt ? 'bg-gray-300 text-gray-700 cursor-wait' : 'bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black active:translate-y-0.5'}
                      disabled:opacity-50 disabled:cursor-not-allowed
                    `}
                  >
                    <span>{isTranscribingSrt ? '⏳' : '📜'}</span>
                    <span>{isTranscribingSrt ? 'تفريغ...' : 'SRT | ترجمة'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportSrt('json')}
                    disabled={!downloadData || isTranscribingSrt}
                    className={`
                      hidden lg:flex items-center gap-1.5 px-2.5 py-2 md:py-2.5 border-2 border-bauhaus-black font-bold uppercase text-xs transition-all shadow-hard-sm cursor-pointer
                      ${isTranscribingSrt ? 'bg-gray-300 text-gray-700 cursor-wait' : 'bg-white hover:bg-gray-100 text-black active:translate-y-0.5'}
                      disabled:opacity-50 disabled:cursor-not-allowed
                    `}
                  >
                    <span>⚡ Word JSON</span>
                  </button>
                </>
              )}
            </div>

            {/* Center: Play / Stop Action */}
            <div className="flex flex-col items-center justify-center flex-shrink-0 z-10 group">
              <button 
                onClick={handlePlay}
                disabled={isDramatizing}
                className={`
                  w-14 h-14 md:w-18 md:h-18 rounded-full flex items-center justify-center transition-all cursor-pointer
                  ${uiStyle === 'modern'
                    ? (isPlaying || isGenerating)
                      ? 'bg-slate-800 text-white shadow-lg border-2 border-slate-700 hover:bg-slate-700 active:scale-95'
                      : 'bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-300 text-slate-950 shadow-[0_0_25px_rgba(245,158,11,0.4)] hover:scale-105 active:scale-95 font-black'
                    : `border-4 border-bauhaus-black shadow-hard focus:outline-none focus:ring-4 focus:ring-bauhaus-yellow ${(isPlaying || isGenerating) ? 'bg-bauhaus-black text-white hover:bg-gray-800' : 'bg-bauhaus-yellow text-bauhaus-black hover:bg-yellow-400 hover:-translate-y-1'}`
                  }
                `}
                aria-label={isGenerating ? "جاري التوليد" : isPlaying ? "إيقاف الصوت" : "تشغيل الصوت"}
              >
                {isGenerating ? (
                   <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-white animate-pulse"></div>
                    <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-white animate-pulse delay-75"></div>
                    <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-white animate-pulse delay-150"></div>
                  </div>
                ) : isPlaying ? (
                  <div className="w-5 h-5 md:w-6 md:h-6 bg-current rounded-xs"></div>
                ) : (
                  <div className="w-0 h-0 border-t-[8px] md:border-t-[12px] border-t-transparent border-l-[14px] md:border-l-[20px] border-l-current border-b-[8px] md:border-b-[12px] border-b-transparent ml-1"></div>
                )}
              </button>
              
              <div className="mt-2 flex items-center gap-2">
                {isPlaying && <EqualizerBars isPlaying={isPlaying} />}
                <span className={`font-black uppercase tracking-wider text-[11px] md:text-xs whitespace-nowrap ${
                  uiStyle === 'modern' ? 'text-amber-400' : ''
                }`}>
                  {isGenerating ? 'جاري التوليد...' : isPlaying ? 'إيقاف | STOP' : 'تشغيل | PLAY'}
                </span>
              </div>
            </div>

            {/* Right: Active Voice Selector & Configuration System Button */}
            <div className="flex-1 flex flex-col items-end justify-center min-w-0 pl-2">
               <div className="text-[10px] font-bold uppercase text-gray-400 mb-1 whitespace-nowrap">
                 المعلق ونظام الإعدادات
               </div>
               <div className="flex items-center gap-2">
                 <button 
                   type="button"
                   onClick={() => openConfig('SETTINGS')}
                   className={`text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                     uiStyle === 'modern'
                       ? 'px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 active:scale-95'
                       : 'border-2 border-bauhaus-black bg-bauhaus-yellow hover:bg-yellow-400 text-bauhaus-black px-3 py-1.5 shadow-hard-sm'
                   }`}
                   title="فتح نافذة الإعدادات والتحكم"
                 >
                   <span>⚙️</span>
                   <span className="hidden sm:inline">الإعدادات</span>
                 </button>
                 <button 
                   type="button"
                   className={`
                     text-xs md:text-sm font-black transition-all max-w-full truncate cursor-pointer
                     ${uiStyle === 'modern'
                       ? 'px-3 py-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 active:scale-95'
                       : `border-2 px-2.5 py-1 text-right shadow-hard-sm ${currentStyle.id === 'custom' ? 'bg-bauhaus-yellow border-bauhaus-black text-bauhaus-black' : 'bg-bauhaus-black border-bauhaus-black text-white hover:bg-gray-800'}`
                     }
                   `}
                   onClick={() => openConfig('VOICE')}
                   title="انقر لتغيير صوت المعلق"
                 >
                   🎙️ {activeVoiceLabel}
                 </button>
               </div>
            </div>

          </div>
        </div>
        </>
        )}

        {/* Mobile Footer in Main Content */}
        <Footer className="md:hidden flex-shrink-0" />

      </div>

      {/* Configuration & Prompt Modals */}
      <ConfigurationModal 
        isOpen={isConfigOpen} 
        onClose={() => setIsConfigOpen(false)}
        selectedVoice={selectedVoice}
        onVoiceChange={handleVoiceChange}
        customApiKey={customApiKey}
        onCustomApiKeyChange={setCustomApiKey}
        useCustomApiKey={useCustomApiKey}
        onUseCustomApiKeyChange={setUseCustomApiKey}
        voiceSettings={voiceSettings}
        onVoiceSettingsChange={setVoiceSettings}
        emotionSettings={emotionSettings}
        onEmotionSettingsChange={setEmotionSettings}
        onAnalyzeEmotion={handleAnalyzeEmotion}
        isAnalyzingEmotion={isAnalyzingEmotion}
        initialTab={configInitialTab}
        isPlatformKeyActive={isPlatformKeyActive}
        apiHealth={apiHealth}
        onRecheckHealth={checkApiHealth}
        onOpenAIStudioExport={() => setIsAIStudioExportOpen(true)}
        defaultVoiceSettings={currentStyle.customVoiceSettings}
      />
      
      <AIStudioExportModal
        isOpen={isAIStudioExportOpen}
        onClose={() => setIsAIStudioExportOpen(false)}
        currentStyle={currentStyle}
      />
      
      <SystemPromptModal
        isOpen={isPromptOpen}
        onClose={() => setIsPromptOpen(false)}
        prompt={promptText}
        isEditable={isCustomMode}
        currentVoice={selectedVoice}
        onSave={(newPrompt, newVoice) => {
            setCustomStylePrompt(newPrompt);
            if (newVoice) handleVoiceChange(newVoice);
            setDownloadData(null);
        }}
      />

      <SavePresetModal
        isOpen={isSavePresetOpen}
        onClose={() => {
          setIsSavePresetOpen(false);
          setEditingPreset(null);
        }}
        onSave={handleSavePreset}
        presetToEdit={editingPreset}
        currentVoice={selectedVoice}
        currentText={text}
        voiceSettings={voiceSettings}
        emotionSettings={emotionSettings}
      />

      {/* Interactive Selective Export Presets Modal (Single, Multiple, or All) */}
      <ExportPresetsModal
        isOpen={isExportPresetsModalOpen}
        onClose={() => setIsExportPresetsModalOpen(false)}
        customPresets={customPresets}
        onExportSuccess={(count, filename) => {
          setNotification(`✓ تم تصدير ${count} بريسيت في ملف (${filename}) بنجاح!`);
          setTimeout(() => setNotification(null), 3500);
        }}
      />

      {/* Credit & Quota Saving Dramatize Confirmation Modal */}
      <DramatizeConfirmModal
        isOpen={isDramatizeConfirmOpen}
        onClose={() => setIsDramatizeConfirmOpen(false)}
        onConfirmDramatize={executeDramatize}
        onProceedDirect={() => {
          generateAndPlayAudio({
            textToSpeak: text,
            voiceToUse: selectedVoice,
            allowPreloaded: false,
          });
        }}
      />

      {/* Spend Management & Generation Audit History Modal */}
      <SpendHistoryModal
        isOpen={isSpendHistoryOpen}
        onClose={() => setIsSpendHistoryOpen(false)}
        stats={usageStats}
        history={generationHistory}
        onUpdateSpend={handleUpdateSpend}
        onUpdateBudget={handleUpdateBudget}
        onResetStats={handleResetUsageStats}
        onClearHistory={handleClearHistory}
        theme={theme}
        uiStyle={uiStyle}
      />

      {/* Delivery & Pacing Tags Reference Guide Modal */}
      <DeliveryTagsGuideModal
        isOpen={isDeliveryGuideOpen}
        onClose={() => setIsDeliveryGuideOpen(false)}
        onInsertTag={handleInsertTag}
        onInsertSnippet={(snippet) => {
          setText(snippet);
          setDownloadData(null);
          setNotification('✓ تم إدراج نموذج السكربت الكامل في المحرر بنجاح!');
          setTimeout(() => setNotification(null), 3500);
        }}
      />

      {/* Changelog & Version Release History Modal */}
      <ChangelogModal
        isOpen={isChangelogOpen}
        onClose={() => setIsChangelogOpen(false)}
      />
    </div>
  </div>
);
};

export default App;