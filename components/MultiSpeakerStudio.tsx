/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useRef, useEffect } from 'react';
import { IntroStyle } from '../types';
import { ALL_VOICES } from '../voices';
import {
  generateMultiSpeakerSpeech,
  generateDialogueScript,
  tashkeelArabicScript,
  createWavBlob,
  convertAudioToMp3,
} from '../services/geminiService';
import { BauhausButton, DownloadIcon } from './BauhausComponents';
import { CommandTagsBar } from './CommandTagsBar';
import { DeliveryTagsGuideModal } from './DeliveryTagsGuideModal';
import { ToneSpeedControls, ToneSpeedValues } from './ToneSpeedControls';
import { normalizeBracketTags, insertTagAtCursor } from '../lib/scriptTags';
import { unlockWebAudio } from '../lib/webAudioPlayer';
import { WorkspaceLayout, DEFAULT_WORKSPACE_LAYOUT, clamp } from '../lib/workspaceLayout';

interface MultiSpeakerStudioProps {
  apiKey?: string;
  model?: string;
  onUsageUpdate?: (tokens: number, cost: number, seconds: number) => void;
  theme?: 'dark' | 'light';
  onSaveToGlobalPresets?: (preset: IntroStyle) => Promise<void> | void;
  externalPreset?: IntroStyle | null;
  workspaceLayout?: WorkspaceLayout;
  onUpdateWorkspaceLayout?: (partial: Partial<WorkspaceLayout>) => void;
}

const PRESET_DIALOGUES = [
  {
    title: '🎙️ بودكاست الذكاء الاصطناعي',
    topic: 'هل سيستبدل الذكاء الاصطناعي كتاب السيناريو والمخرجين في السينما؟',
    speaker1: { name: 'سارة', voice: 'sulafat', personality: 'متحمسة وفضولية جداً' },
    speaker2: { name: 'طارق', voice: 'charon', personality: 'واقعي، متشكك، وعميق النبرة' },
    script: `سارة: طارق، هل تعتقد أن الأفلام القادمة ستُكتب وتُخرج بالكامل بواسطة الذكاء الاصطناعي؟
طارق: مستحيل يا سارة. الذكاء الاصطناعي يعالج الأنماط، لكنه لا يملك الروح الإنسانية ولا يعيش التجربة.
سارة: ولكن انظر إلى قدرته على كتابة حبكات معقدة وتوليد أصوات سينمائية في ثوانٍ معدودة!
طارق: كتابة الحبكة شيء، واللمسة الشعورية التي تبكي المشاهدين في صالات السينما شيء آخر تماماً.
سارة: ربما... ولكن المستقبل يتحرك بسرعة خارقة لا تنتظر المشككين!`,
  },
  {
    title: '⚔️ مناظرة سينمائية حماسية',
    topic: 'من هو أعظم فيلم خيال علمي في تاريخ السينما؟',
    speaker1: { name: 'فارس', voice: 'algenib', personality: 'متحمس وصارم بصوت عميق وجهوري' },
    speaker2: { name: 'منى', voice: 'leda', personality: 'سريعة البديهة ونبرتها واثقة وحادة' },
    script: `فارس: لا جدال في أن فيلم "بين النجوم" إنترستيلار هو قمة السينما العلمية والفلسفية!
منى: على رسلك يا فارس! نسيت فيلم "المصفوفة" الذي أعاد صياغة فهمنا للواقع والبشرية بأكملها؟
فارس: المصفوفة مجرد حركة وأكشن تقني! بينما إنترستيلار يمس أوتار القلب والفيزياء النظرية!
منى: بل المصفوفة ثورة فكرية لم تتكرر حتى يومنا هذا!`,
  },
  {
    title: '🎭 سكتش كوميدي: المشكلة في الكود',
    topic: 'مبرمج مبتدئ يطلب مساعدة مهندس خبير',
    speaker1: { name: 'باسل', voice: 'puck', personality: 'متوتر ومستعجل بنبرة هزلية' },
    speaker2: { name: 'المهندس', voice: 'enceladus', personality: 'هادئ ومصدوم وساخر' },
    script: `باسل: مهندسنا الغالي! السيرفر طاح والعملاء يشتكون!
المهندس: ماذا فعلت في الكود قبل خمس دقائق بالضبط؟
باسل: لا شيء خطير! فقط قمت بتعديل بسيط وحذفت قاعدة البيانات الاحتياطية بالخطأ!
المهندس: فقط؟! كدت أن تعلن إفلاس الشركة وتقول لي تعديل بسيط؟
باسل: المهم الآن... هل لديك فنجان قهوة إضافي ريثما نحل الكارثة؟`,
  },
];

export const MultiSpeakerStudio: React.FC<MultiSpeakerStudioProps> = ({
  apiKey,
  model,
  onUsageUpdate,
  theme = 'dark',
  onSaveToGlobalPresets,
  externalPreset,
  workspaceLayout,
  onUpdateWorkspaceLayout,
}) => {
  const isDark = theme === 'dark';
  const [speaker1, setSpeaker1] = useState(PRESET_DIALOGUES[0].speaker1);
  const [speaker2, setSpeaker2] = useState(PRESET_DIALOGUES[0].speaker2);

  const [script, setScript] = useState<string>(PRESET_DIALOGUES[0].script);
  const [customPodcastPresets, setCustomPodcastPresets] = useState<Array<{
    id: string;
    title: string;
    topic: string;
    speaker1: typeof PRESET_DIALOGUES[0]['speaker1'];
    speaker2: typeof PRESET_DIALOGUES[0]['speaker2'];
    script: string;
  }>>(() => {
    try {
      const saved = localStorage.getItem('synergy_custom_podcast_presets_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isSavingPodcastPreset, setIsSavingPodcastPreset] = useState(false);
  const [newPodcastPresetName, setNewPodcastPresetName] = useState('');
  const [topicPrompt, setTopicPrompt] = useState<string>('');
  const [dialogueCount, setDialogueCount] = useState<number>(1);
  const [dialogueOptions, setDialogueOptions] = useState<string[]>([]);
  const [activeDialogueIdx, setActiveDialogueIdx] = useState<number>(0);
  const [prevDialogueScript, setPrevDialogueScript] = useState<string | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isDiacritizing, setIsDiacritizing] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [toneSpeed, setToneSpeed] = useState<ToneSpeedValues>({
    pitch: 0,
    speed: 1.0,
    intensity: 50,
    voiceStyle: 'natural',
  });
  const [isTrailerBass, setIsTrailerBass] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [rawAudioBase64, setRawAudioBase64] = useState<string | null>(null);
  const [isConvertingMp3, setIsConvertingMp3] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDeliveryGuideOpen, setIsDeliveryGuideOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [panelWidthPct, setPanelWidthPct] = useState<number>(
    workspaceLayout?.podcastPanelWidthPct ?? DEFAULT_WORKSPACE_LAYOUT.podcastPanelWidthPct
  );
  const [textareaHeight, setTextareaHeight] = useState<number>(
    workspaceLayout?.podcastTextareaHeight ?? DEFAULT_WORKSPACE_LAYOUT.podcastTextareaHeight
  );
  const latestPctRef = useRef(panelWidthPct);
  const onUpdateLayoutRef = useRef(onUpdateWorkspaceLayout);
  onUpdateLayoutRef.current = onUpdateWorkspaceLayout;
  const isResizingPanelRef = useRef(false);

  useEffect(() => {
    if (workspaceLayout) {
      setPanelWidthPct(workspaceLayout.podcastPanelWidthPct);
      latestPctRef.current = workspaceLayout.podcastPanelWidthPct;
      setTextareaHeight(workspaceLayout.podcastTextareaHeight);
    }
  }, [workspaceLayout?.podcastPanelWidthPct, workspaceLayout?.podcastTextareaHeight]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isResizingPanelRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((rect.right - e.clientX) / rect.width) * 100;
      const clamped = Math.round(clamp(pct, 25, 58) * 10) / 10;
      latestPctRef.current = clamped;
      setPanelWidthPct(clamped);
    };
    const onUp = () => {
      if (isResizingPanelRef.current) {
        isResizingPanelRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        onUpdateLayoutRef.current?.({ podcastPanelWidthPct: latestPctRef.current });
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const syncTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    const h = Math.round(el.getBoundingClientRect().height);
    if (h >= 180 && h !== textareaHeight) {
      const clampedH = clamp(h, 180, 900);
      setTextareaHeight(clampedH);
      onUpdateLayoutRef.current?.({ podcastTextareaHeight: clampedH });
    }
  };

  useEffect(() => {
    if (externalPreset?.podcastData) {
      const pd = externalPreset.podcastData;
      setSpeaker1(pd.speaker1);
      setSpeaker2(pd.speaker2);
      setScript(pd.script);
      setTopicPrompt(pd.topic || '');
      setStatusNote(`🎙️ تم تحميل بريسيت البودكاست "${externalPreset.name}"`);
      setTimeout(() => setStatusNote(null), 3000);
    }
  }, [externalPreset]);

  const handleInsertTag = (tag: string) => {
    const textarea = textareaRef.current;
    const { nextText, cursorPos } = insertTagAtCursor(script, tag, textarea);
    setScript(nextText);
    if (textarea) {
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(cursorPos, cursorPos);
      }, 10);
    }
  };

  const handleApplyPreset = (p: typeof PRESET_DIALOGUES[0]) => {
    setSpeaker1(p.speaker1);
    setSpeaker2(p.speaker2);
    setScript(p.script);
    setStatusNote(`تم تطبيق قالب "${p.title}"`);
    setTimeout(() => setStatusNote(null), 3000);
  };

  const handleGenerateScriptWithAI = async () => {
    if (!topicPrompt.trim()) {
      setError('يرجى كتابة فكرة أو موضوع الحوار أولاً.');
      return;
    }
    unlockWebAudio();
    const safeCount = Math.max(1, Math.min(5, Math.floor(dialogueCount || 1)));
    setDialogueCount(safeCount);
    setIsGeneratingScript(true);
    setError(null);
    try {
      const result = await generateDialogueScript(
        topicPrompt,
        'podcast',
        speaker1.name,
        speaker2.name,
        apiKey,
        safeCount
      );
      setDialogueOptions(result.dialogues);
      setActiveDialogueIdx(0);
      if (result.dialogue) {
        if (script && script !== result.dialogue) {
          setPrevDialogueScript(script);
        }
        setScript(result.dialogue);
        setStatusNote(
          safeCount > 1
            ? `تم توليد ${result.dialogues.length} حوارات مبتكرة! اختر الحوار المفضل لديك.`
            : 'تم توليد الحوار بالذكاء الاصطناعي بنجاح!'
        );
        setTimeout(() => setStatusNote(null), 3500);
      }
    } catch (err: any) {
      setError(`فشل توليد الحوار: ${err.message || err}`);
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleDiacritize = async () => {
    if (!script.trim()) return;
    setIsDiacritizing(true);
    setError(null);
    try {
      const diacritized = await tashkeelArabicScript(script, apiKey);
      if (diacritized) {
        setScript(diacritized);
        setStatusNote('تم ضبط التشكيل الحركي والإعرابي بنجاح!');
        setTimeout(() => setStatusNote(null), 3500);
      }
    } catch (err: any) {
      setError(`فشل التشكيل: ${err.message || err}`);
    } finally {
      setIsDiacritizing(false);
    }
  };

  const handleGenerateAudio = async () => {
    if (!script.trim()) {
      alert('يرجى إدخال سكريبت الحوار أولاً.');
      return;
    }
    setIsSynthesizing(true);
    setError(null);
    setAudioUrl(null);
    setRawAudioBase64(null);

    const normalizedScript = normalizeBracketTags(script);
    if (normalizedScript !== script) {
      setScript(normalizedScript);
    }

    try {
      const speakersPayload = [
        { name: speaker1.name, voice: speaker1.voice, personality: speaker1.personality },
        { name: speaker2.name, voice: speaker2.voice, personality: speaker2.personality },
      ];

      const styleSummary = `Style: ${toneSpeed.voiceStyle}, Intensity: ${toneSpeed.intensity}%${
        isTrailerBass ? ', Deep Sub-Bass Trailer Chest Resonance' : ''
      }. Natural engaging dialogue with pristine dynamic contrast.`;

      const result = await generateMultiSpeakerSpeech(
        normalizedScript,
        speakersPayload,
        styleSummary,
        toneSpeed.speed,
        toneSpeed.pitch,
        apiKey,
        model
      );

      const blob = createWavBlob(result.rawData);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      // Convert Uint8Array to base64
      let binary = '';
      for (let i = 0; i < result.rawData.byteLength; i++) {
        binary += String.fromCharCode(result.rawData[i]);
      }
      setRawAudioBase64(btoa(binary));

      if (onUsageUpdate) {
        onUsageUpdate(result.tokensUsed || 0, result.costUSD || 0, result.durationSeconds || 0);
      }

      setStatusNote(`تم توليد صوت الحوار الثنائي بنجاح (${result.durationSeconds?.toFixed(1)} ثانية)!`);
      setTimeout(() => setStatusNote(null), 4000);
    } catch (err: any) {
      console.error('Multi-speaker synthesis failed:', err);
      setError(`فشل توليد الصوت: ${err.message || err}`);
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleDownloadMp3 = async () => {
    if (!rawAudioBase64) return;
    setIsConvertingMp3(true);
    try {
      const mp3Blob = await convertAudioToMp3(rawAudioBase64, 24000);
      const url = URL.createObjectURL(mp3Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `synergy-podcast-${Date.now()}.mp3`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`خطأ في تصدير MP3: ${err.message}`);
    } finally {
      setIsConvertingMp3(false);
    }
  };

  return (
    <div dir="rtl" className={`w-full text-right font-sans transition-colors ${isDark ? 'bg-[#0d0d0d] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'}`}>
      {/* Header Banner */}
      <div className="bg-bauhaus-yellow p-4 border-b-4 border-bauhaus-black flex flex-wrap items-center justify-between gap-3 text-bauhaus-black">
        <div>
          <span className="bg-bauhaus-black text-white px-2 py-0.5 text-xs font-black uppercase tracking-wider ml-2">
            Multi-Speaker Podcast & Dialogue Studio
          </span>
          <h2 className="text-xl font-black text-bauhaus-black mt-1">
            استوديو الحوار الثنائي والبودكاست المتعدد
          </h2>
          <p className="text-xs text-black/80 font-bold">
            توليد محادثات وبودكاست ومناظرات حية بصوتين مختلفين بتناغم عصبي طبيعي فائق الدقة عبر Gemini 3.8 TTS
          </p>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-black text-black ml-1">قوالب جاهزة:</span>
          {PRESET_DIALOGUES.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleApplyPreset(p)}
              className="text-xs font-black bg-[#181818] hover:bg-yellow-400 hover:text-black text-yellow-400 border-2 border-bauhaus-black px-2.5 py-1 transition-all shadow-sm active:translate-y-0.5 cursor-pointer"
            >
              {p.title}
            </button>
          ))}
          {customPodcastPresets.map((p) => (
            <div key={p.id} className="inline-flex items-center border-2 border-bauhaus-black bg-[#181818] shadow-sm">
              <button
                onClick={() => handleApplyPreset(p)}
                className="text-xs font-black hover:bg-yellow-400 hover:text-black text-emerald-400 px-2.5 py-1 transition-all cursor-pointer"
              >
                🎙️ {p.title}
              </button>
              <button
                onClick={() => {
                  const updated = customPodcastPresets.filter((item) => item.id !== p.id);
                  setCustomPodcastPresets(updated);
                  localStorage.setItem('synergy_custom_podcast_presets_v1', JSON.stringify(updated));
                }}
                title="حذف القالب"
                className="text-xs font-black text-red-400 hover:bg-red-600 hover:text-white px-1.5 py-1 border-r border-bauhaus-black cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}
          {!isSavingPodcastPreset ? (
            <button
              onClick={() => {
                setNewPodcastPresetName('');
                setIsSavingPodcastPreset(true);
              }}
              className="text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white border-2 border-bauhaus-black px-2.5 py-1 transition-all shadow-sm cursor-pointer"
            >
              💾 حفظ كبريسيت بودكاست
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 bg-[#181818] border-2 border-bauhaus-black p-1">
              <input
                type="text"
                value={newPodcastPresetName}
                onChange={(e) => setNewPodcastPresetName(e.target.value)}
                placeholder="اسم البريسيت..."
                className="bg-[#262626] text-white text-xs px-2 py-0.5 border border-gray-600 focus:outline-none focus:border-yellow-400 w-36"
              />
              <button
                onClick={() => {
                  const title = newPodcastPresetName.trim();
                  if (!title) return;
                  const newPreset = {
                    id: `podcast_${Date.now()}`,
                    title,
                    topic: topicPrompt || title,
                    speaker1: { ...speaker1 },
                    speaker2: { ...speaker2 },
                    script,
                  };
                  const updated = [...customPodcastPresets, newPreset];
                  setCustomPodcastPresets(updated);
                  localStorage.setItem('synergy_custom_podcast_presets_v1', JSON.stringify(updated));
                  if (onSaveToGlobalPresets) {
                    onSaveToGlobalPresets({
                      id: newPreset.id,
                      name: title,
                      description: `حوار بودكاست ثنائي: ${speaker1.name} & ${speaker2.name}`,
                      defaultVoice: speaker1.voice,
                      templateText: script,
                      color: 'green',
                      icon: 'rect',
                      isCustom: true,
                      presetGroup: 'podcast',
                      podcastData: {
                        topic: newPreset.topic,
                        speaker1: newPreset.speaker1,
                        speaker2: newPreset.speaker2,
                        script,
                      },
                    });
                  }
                  setIsSavingPodcastPreset(false);
                  setStatusNote(`✅ تم حفظ "${title}" في قائمة بريسيت بودكاست بنجاح!`);
                }}
                className="bg-yellow-400 text-black text-xs font-black px-2 py-0.5 cursor-pointer"
              >
                حفظ
              </button>
              <button
                onClick={() => setIsSavingPodcastPreset(false)}
                className="text-gray-400 hover:text-white text-xs font-black px-1.5 py-0.5 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          )}
        </div>
      </div>

      {statusNote && (
        <div className="bg-yellow-400 border-b-2 border-black text-black px-4 py-2 text-xs font-black animate-pulse">
          {statusNote}
        </div>
      )}

      {error && (
        <div className="bg-black border-b-2 border-yellow-400 text-white px-4 py-2 text-xs font-bold flex justify-between items-center">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)} className="text-yellow-400 underline font-black cursor-pointer">إغلاق</button>
        </div>
      )}

      {/* Main Resizable Split: Controls Panel on right (RTL), Script on left */}
      <div
        ref={containerRef}
        className="flex flex-col lg:flex-row border-b-4 border-bauhaus-black min-w-0"
      >
        {/* Right Panel in RTL: Speaker 1 & Speaker 2 Config + Tone & Speed */}
        <div
          style={{ ['--panel-w' as any]: `${panelWidthPct}%` }}
          className={`w-full lg:w-[var(--panel-w)] min-w-0 shrink-0 p-3.5 border-b-4 lg:border-b-0 border-bauhaus-black flex flex-col gap-3 ${
            isDark ? 'bg-[#121212]' : 'bg-[#222222]'
          }`}
        >
          {/* Speaker 1 Card */}
          <div className={`border-3 border-bauhaus-black p-3.5 shadow-sm ${isDark ? 'bg-[#181818] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
            <div className="flex items-center justify-between mb-2 pb-2 border-b-2 border-bauhaus-black">
              <span className="font-black text-sm flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-yellow-400 border border-black inline-block" />
                المتحدث الأول (Speaker 1)
              </span>
              <span className="text-[10px] bg-yellow-400 text-black px-2 py-0.5 font-black border border-black">
                الصوت: {speaker1.voice}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-[#f5f5f4]">اسم الشخصية في النص:</label>
                <input
                  type="text"
                  value={speaker1.name}
                  onChange={(e) => setSpeaker1({ ...speaker1, name: e.target.value })}
                  className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 font-bold focus:outline-none bg-[#181818] text-[#f5f5f4]"
                  placeholder="سارة"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-[#f5f5f4]">الصوت المعتمد (من أصوات جيميني الـ 30):</label>
                <select
                  value={speaker1.voice}
                  onChange={(e) => setSpeaker1({ ...speaker1, voice: e.target.value })}
                  className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 font-bold focus:outline-none cursor-pointer bg-[#181818] text-[#f5f5f4]"
                >
                  {ALL_VOICES.map((v) => (
                    <option key={v.name} value={v.name.toLowerCase()} className="text-[#f5f5f4] bg-[#181818]">
                      {v.name} ({v.ssmlGender === 'FEMALE' ? 'أنثى' : 'ذكر'} - {v.style})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[#f5f5f4]">طبيعة الشخصية والنبرة (Personality):</label>
                <input
                  type="text"
                  value={speaker1.personality}
                  onChange={(e) => setSpeaker1({ ...speaker1, personality: e.target.value })}
                  className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
                  placeholder="متحمسة وفضولية ذات طاقة عالية"
                />
              </div>
            </div>
          </div>

          {/* Speaker 2 Card */}
          <div className={`border-3 border-bauhaus-black p-3.5 shadow-sm ${isDark ? 'bg-[#181818] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
            <div className="flex items-center justify-between mb-2 pb-2 border-b-2 border-bauhaus-black">
              <span className="font-black text-sm flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-black border border-yellow-400 inline-block" />
                المتحدث الثاني (Speaker 2)
              </span>
              <span className="text-[10px] bg-black text-yellow-400 px-2 py-0.5 font-black border border-yellow-400">
                الصوت: {speaker2.voice}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-[#f5f5f4]">اسم الشخصية في النص:</label>
                <input
                  type="text"
                  value={speaker2.name}
                  onChange={(e) => setSpeaker2({ ...speaker2, name: e.target.value })}
                  className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 font-bold focus:outline-none bg-[#181818] text-[#f5f5f4]"
                  placeholder="خالد"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-[#f5f5f4]">الصوت المعتمد (من أصوات جيميني الـ 30):</label>
                <select
                  value={speaker2.voice}
                  onChange={(e) => setSpeaker2({ ...speaker2, voice: e.target.value })}
                  className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 font-bold focus:outline-none cursor-pointer bg-[#181818] text-[#f5f5f4]"
                >
                  {ALL_VOICES.map((v) => (
                    <option key={v.name} value={v.name.toLowerCase()} className="text-[#f5f5f4] bg-[#181818]">
                      {v.name} ({v.ssmlGender === 'FEMALE' ? 'أنثى' : 'ذكر'} - {v.style})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[#f5f5f4]">طبيعة الشخصية والنبرة (Personality):</label>
                <input
                  type="text"
                  value={speaker2.personality}
                  onChange={(e) => setSpeaker2({ ...speaker2, personality: e.target.value })}
                  className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
                  placeholder="هادئ، عميق النبرة، ورزين"
                />
              </div>
            </div>
          </div>

          {/* Tone & Speed + Sub-Bass DSP Tuning */}
          <ToneSpeedControls
            values={toneSpeed}
            onChange={setToneSpeed}
            isDark={isDark}
            defaultIntensity={50}
            defaultStyle="Natural"
          />

          <div className={`border-2 border-bauhaus-black p-3 ${isDark ? 'bg-[#181818] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={isTrailerBass}
                onChange={(e) => setIsTrailerBass(e.target.checked)}
                className="w-4 h-4 accent-yellow-400"
              />
              <span>تفعيل رنين الصدر العميق (Sub-Bass Cinematic Presence)</span>
            </label>
          </div>
        </div>

        {/* Draggable Vertical Splitter Handle (Desktop) */}
        <div
          onMouseDown={() => {
            isResizingPanelRef.current = true;
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
          }}
          title="اسحب يميناً أو يساراً لتغيير عرض البانل"
          className="hidden lg:flex w-2 shrink-0 cursor-col-resize items-center justify-center bg-bauhaus-black hover:bg-yellow-400/80 transition-colors group"
        >
          <div className="w-0.5 h-10 bg-yellow-400/60 group-hover:bg-black rounded-full" />
        </div>

        {/* Left Panel in RTL: Script Editor & AI Writer */}
        <div className={`flex-1 min-w-0 p-3.5 flex flex-col gap-3 ${
          isDark ? 'bg-[#0f0f0f] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'
        }`}>
          <div className="flex flex-col min-w-0">
            {/* AI Scriptwriter Bar */}
            <div className={`border-2 border-bauhaus-black p-3 mb-3 ${isDark ? 'bg-[#1a1a1a]' : 'bg-[#262626]'}`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-black text-xs flex items-center gap-1 text-yellow-400">
                  ✨ كاتب السيناريو الذكي (AI Scriptwriter):
                </span>
                <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
                  يدعم الأسطر المتعددة والتوصيات والملاحظات — Enter لسطر جديد، Ctrl+Enter للتوليد
                </span>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap gap-2 items-end">
                <textarea
                  rows={1}
                  value={topicPrompt}
                  onChange={(e) => {
                    setTopicPrompt(e.target.value);
                    const el = e.currentTarget;
                    el.style.height = 'auto';
                    el.style.height = `${Math.max(el.scrollHeight, 44)}px`;
                  }}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isGeneratingScript) {
                      e.preventDefault();
                      void handleGenerateScriptWithAI();
                    }
                  }}
                  placeholder="اكتب فكرة الحوار، ثم اضغط Enter لسطر جديد لإضافة توصياتك وملاحظاتك (الأسلوب، النبرة، اللهجة، المدة، تفاصيل إلزامية)..."
                  className="flex-1 min-w-[180px] min-h-[44px] max-h-[260px] resize-y overflow-hidden border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-2 text-xs leading-relaxed focus:outline-none bg-[#181818] text-[#f5f5f4] placeholder-[#78716c]"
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
                    value={dialogueCount}
                    disabled={isGeneratingScript}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isNaN(v)) return;
                      setDialogueCount(Math.max(1, Math.min(5, Math.floor(v))));
                    }}
                    className="w-11 text-center font-mono font-black text-xs text-yellow-400 bg-transparent outline-none"
                  />
                </label>
                <button
                  onClick={handleGenerateScriptWithAI}
                  disabled={isGeneratingScript}
                  className="h-[44px] bg-yellow-400 text-black px-3 py-2 text-xs font-black border-2 border-bauhaus-black hover:bg-yellow-300 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer shadow-hard-sm shrink-0"
                >
                  {isGeneratingScript ? 'جاري الكتابة...' : 'توليد الحوار'}
                </button>
              </div>
              {(dialogueOptions.length > 1 || prevDialogueScript !== null) && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {dialogueOptions.length > 1 && (
                      <>
                        <span className="text-[10px] font-bold text-[#a8a29e] ml-1">اختر الفكرة:</span>
                        {dialogueOptions.map((opt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setActiveDialogueIdx(idx);
                              setScript(opt);
                            }}
                            className={`px-2.5 py-1 rounded text-[11px] font-black border transition-all cursor-pointer ${
                              activeDialogueIdx === idx
                                ? 'bg-yellow-400 text-black border-yellow-300'
                                : 'bg-[#262626] text-slate-200 border-[#444] hover:border-yellow-400/70'
                            }`}
                          >
                            حوار {idx + 1}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                  {prevDialogueScript !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setScript(prevDialogueScript);
                        setPrevDialogueScript(null);
                      }}
                      className="px-2.5 py-1 rounded text-[11px] font-black border border-slate-600 bg-slate-800/80 text-slate-200 hover:border-yellow-400 hover:text-yellow-300 transition-all cursor-pointer"
                      title="استرجاع الحوار السابق قبل التوليد"
                    >
                      ↩️ تراجع عن الاستبدال
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Quick Insertion Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <span className={`text-xs font-bold ${isDark ? 'text-gray-300' : 'text-[#f5f5f4]'}`}>إضافة سطر:</span>
                <button
                  type="button"
                  onClick={() => setScript((prev) => `${prev.trim()}\n${speaker1.name}: `)}
                  className="text-xs font-black bg-yellow-400 text-black hover:bg-yellow-300 border border-bauhaus-black px-2 py-0.5 cursor-pointer shadow-2xs"
                >
                  +{speaker1.name}
                </button>
                <button
                  type="button"
                  onClick={() => setScript((prev) => `${prev.trim()}\n${speaker2.name}: `)}
                  className="text-xs font-black border border-bauhaus-black px-2 py-0.5 cursor-pointer shadow-2xs bg-[#222] text-yellow-400 hover:bg-[#333]"
                >
                  +{speaker2.name}
                </button>
              </div>

              <button
                type="button"
                onClick={handleDiacritize}
                disabled={isDiacritizing}
                className="text-xs font-black bg-yellow-400 text-black hover:bg-yellow-300 border border-bauhaus-black px-2.5 py-1 transition-colors disabled:opacity-50 flex items-center gap-1 cursor-pointer shadow-2xs"
                title="إضافة التشكيل الحركي العربي لضمان نطق سليم بلا أخطاء"
              >
                <span>{isDiacritizing ? '⏳ جاري الضبط...' : '✨ تشكيل النص العربي (تَشْكِيل)'}</span>
              </button>
            </div>

            {/* Quick Command Tags Bar for Delivery Guidance */}
            <CommandTagsBar
              onInsertTag={handleInsertTag}
              disabled={isSynthesizing || isGeneratingScript}
              onOpenGuide={() => setIsDeliveryGuideOpen(true)}
              theme={theme}
              allowCustomTag={true}
            />

            {/* Script Textarea - persisted height across tab switches */}
            <textarea
              ref={textareaRef}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              onMouseUp={syncTextareaHeight}
              onBlur={() => {
                syncTextareaHeight();
                const normalized = normalizeBracketTags(script);
                if (normalized !== script) setScript(normalized);
              }}
              style={{ height: `${textareaHeight}px` }}
              className="w-full min-h-[180px] max-h-[85vh] border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-3 font-mono text-sm leading-relaxed focus:outline-none resize-y bg-[#181818] text-[#f5f5f4]"
              placeholder={`اكتب الحوار هنا بهذا الشكل بالضبط:\n${speaker1.name}: سطر المتحدث الأول...\n${speaker2.name}: رد المتحدث الثاني...`}
            />

            <p className={`text-[11px] mt-1.5 flex-shrink-0 ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
              💡 شرط أساسي في Gemini Multi-Speaker: يجب أن يبدأ كل سطر باسم المتحدث متبوعاً بنقطتين (<code className="font-bold text-yellow-400">{speaker1.name}:</code> و <code className="font-bold text-yellow-400">{speaker2.name}:</code>) ليعرف النموذج أي صوت يخص كل جملة.
            </p>
          </div>

          {/* Action Bar */}
          <div className="pt-3 border-t-2 border-bauhaus-black flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
            <BauhausButton
              onClick={handleGenerateAudio}
              disabled={isSynthesizing}
              variant="primary"
              className="px-6 font-black text-sm flex items-center gap-2"
            >
              {isSynthesizing ? (
                <>
                  <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin inline-block" />
                  جاري التوليد عبر Gemini TTS...
                </>
              ) : (
                '🎙️ توليد الحوار الصوتي الكامل'
              )}
            </BauhausButton>

            {/* Audio Player and Exports if Audio Available */}
            {audioUrl && (
              <div className={`flex items-center gap-2 p-2 border-2 border-bauhaus-black ${isDark ? 'bg-[#1a1a1a]' : 'bg-[#262626]'}`}>
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  controls
                  preload="auto"
                  className="h-8 max-w-[200px]"
                  onError={(e) => {
                    console.warn('MultiSpeaker audio error:', e.currentTarget.error?.code, e.currentTarget.error?.message);
                  }}
                />

                <a
                  href={audioUrl}
                  download={`synergy-podcast-${Date.now()}.wav`}
                  className="bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-bauhaus-black px-2.5 py-1 text-xs font-black flex items-center gap-1"
                >
                  <DownloadIcon className="w-3.5 h-3.5" />
                  WAV
                </a>

                <button
                  onClick={handleDownloadMp3}
                  disabled={isConvertingMp3}
                  className="bg-bauhaus-black hover:bg-gray-800 text-white border-2 border-bauhaus-black px-2.5 py-1 text-xs font-black flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                >
                  <DownloadIcon className="w-3.5 h-3.5" />
                  {isConvertingMp3 ? 'تحويل...' : 'MP3'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delivery Tags Guide Modal */}
      <DeliveryTagsGuideModal
        isOpen={isDeliveryGuideOpen}
        onClose={() => setIsDeliveryGuideOpen(false)}
        onInsertTag={handleInsertTag}
      />
    </div>
  );
};
