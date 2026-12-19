/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useRef, useEffect } from 'react';
import { IntroStyle } from '../types';
import { ALL_VOICES } from '../voices';
import {
  generateSpeech,
  createWavBlob,
  convertAudioToMp3,
  tashkeelArabicScript,
  generateDirectorProposals,
  DirectorProposal,
} from '../services/geminiService';
import { BauhausButton, DownloadIcon } from './BauhausComponents';
import { CommandTagsBar } from './CommandTagsBar';
import { ScriptwriterBar } from './ScriptwriterBar';
import { DeliveryTagsGuideModal } from './DeliveryTagsGuideModal';
import { ToneSpeedControls, ToneSpeedValues } from './ToneSpeedControls';
import { normalizeBracketTags, insertTagAtCursor } from '../lib/scriptTags';
import { unlockWebAudio } from '../lib/webAudioPlayer';
import { WorkspaceLayout, DEFAULT_WORKSPACE_LAYOUT, clamp } from '../lib/workspaceLayout';

interface DirectorProfileStudioProps {
  apiKey?: string;
  model?: string;
  onUsageUpdate?: (tokens: number, cost: number, seconds: number) => void;
  theme?: 'dark' | 'light';
  onSaveToGlobalPresets?: (preset: IntroStyle) => Promise<void> | void;
  externalPreset?: IntroStyle | null;
  workspaceLayout?: WorkspaceLayout;
  onUpdateWorkspaceLayout?: (partial: Partial<WorkspaceLayout>) => void;
}

const PRESET_PROFILES = [
  {
    title: '🎬 هوليوود: تريلر سينمائي فخم (Voice of God)',
    characterName: 'ماركوس - المعلق السينمائي',
    voice: 'charon',
    sceneTitle: 'استوديو التسجيل في لوس أنجلوس',
    sceneDescription: 'غرفة عازلة للصوت في ظلمة تامة، فقط شاشة عرض عملاقة تضيء وجه المعلق وهو يقف أمام ميكروفون نيومان الكلاسيكي ذي الغشاء العريض.',
    vocalSmile: false,
    chestResonance: true,
    style: 'هيبة سينمائية ساحقة، نبرة جهورية ذات وقفات مدروسة، حروف ساكنة قاطعة كالرعد، وعمق هائل في طبقة الصدر.',
    dynamics: 'إسقاط صوتي عميق دون صراخ، تفخيم في مخارج الحروف، ونبرة تبث الرهبة والترقب في كل كلمة.',
    pace: 'إيقاع بطيء ومدروس (Slow & Deliberate) مع وقفات ملحمية بين الجمل.',
    accent: 'فصحى سينمائية رصينة خالية من التكلف مع فخامة خليجية ملكية.',
    transcript: 'في عَالَمٍ يَتَسَارَعُ فِيهِ كُلُّ شَيْء... وَتَتَلَاشَى فِيهِ الحُدُود... بَطَلٌ وَاحِد... سَيُعِيدُ كِتَابَةَ التَّارِيخ. قَرِيباً فِي صَالَاتِ السِّينِمَا.',
  },
  {
    title: '☀️ البث المباشر: صباح الطاقة والحيوية (The Morning Hype)',
    characterName: 'جاز ر. (Jaz R.) - مذيع الراديو الحيوي',
    voice: 'puck',
    sceneTitle: 'استوديو لندن الزجاجي المطل على أفق المدينة',
    sceneDescription: 'أضواء الاستوديو الحمراء مشتعلة، المذيع يقف على أطراف أصابعه متحمساً، يرقص على إيقاع الموسيقى السريعة ويداه تتحركان بخفة على أجهزة المكسر.',
    vocalSmile: true,
    chestResonance: false,
    style: 'ابتسامة صوتية ساطعة (Vocal Smile)، الحنك الرخو مرفوع لتظل النبرة مشرقة وجذابة ومعدية بالطاقة الإيجابية.',
    dynamics: 'إسقاط صوتي عالي وحيوي مع مد حروف العلة في كلمات الحماس وضرب الحروف الساكنة بإيقاع خاطف.',
    pace: 'إيقاع سريع ومتدفق بلا فترات صمت ميتة، يلاحق النبضات الموسيقية بحيوية خارقة.',
    accent: 'نبرة حيوية عصرية فصيحة شبابية تمتلئ بالبهجة.',
    transcript: 'نَعَم! طَاقَةٌ هَائِلَةٌ فِي الاسْتُودْيُو الآن! إِذَا كُنْتَ فِي طَرِيقِكَ لِلعَمَلِ أَوْ تَشْرَبُ قَهْوَتَكَ الصَّبَاحِيَّة... ارْفَع الصَّوْتَ وَاسْتَعِد، الْيَوْمَ يَوْمُكَ وَالإِنْجَازُ يَنْتَظِرُك!',
  },
  {
    title: '🌿 وثائقي الطبيعة: هدوء وتأمل بأسلوب Vox',
    characterName: 'ديفيد - راوي الوثائقيات',
    voice: 'sadaltager',
    sceneTitle: 'كابينة التعليق الهادئة في منتصف الليل',
    sceneDescription: 'كوب شاي دافئ، إضاءة خافتة، شاشة تعرض لقطات ماكرو عالية الدقة لتفتح بتلات الزهور وحركة قطرات الندى.',
    vocalSmile: false,
    chestResonance: false,
    style: 'همس دافئ، نبرة معرفية رصينة ومريحة للأعصاب، حميمية صوتية وكأن الراوي يهمس بسر في أذنك.',
    dynamics: 'تحكم فائق في التنفس، نبرة ناعمة ودافئة تبرز تفاصيل المشهد الطبيعي.',
    pace: 'إيقاع هادئ ومنساب مع فواصل تأملية واسعة.',
    accent: 'عربية فصحى ناصعة ومخارج حروف واضحة كالنقاء.',
    transcript: 'فِي سُكُونِ الغَابَةِ العَمِيقَة... حَيْثُ لَا شَيْءَ يَعْلُو فَوْقَ صَوْتِ الرِّيَاح... تَبْدَأُ الحَيَاةُ دَوْرَتَهَا الخَفِيَّةَ مَعَ أَوَّلِ خَيْطٍ مِنَ الفَجْر.',
  },
];

export const DirectorProfileStudio: React.FC<DirectorProfileStudioProps> = ({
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
  const [profile, setProfile] = useState(PRESET_PROFILES[0]);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isDiacritizing, setIsDiacritizing] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [rawAudioBase64, setRawAudioBase64] = useState<string | null>(null);
  const [isConvertingMp3, setIsConvertingMp3] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDeliveryGuideOpen, setIsDeliveryGuideOpen] = useState(false);
  const [toneSpeed, setToneSpeed] = useState<ToneSpeedValues>({
    pitch: 0,
    speed: 1.0,
    intensity: 85,
    voiceStyle: 'cinematic',
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [panelWidthPct, setPanelWidthPct] = useState<number>(
    workspaceLayout?.directorPanelWidthPct ?? DEFAULT_WORKSPACE_LAYOUT.directorPanelWidthPct
  );
  const [textareaHeight, setTextareaHeight] = useState<number>(
    workspaceLayout?.directorTextareaHeight ?? DEFAULT_WORKSPACE_LAYOUT.directorTextareaHeight
  );
  const latestPctRef = useRef(panelWidthPct);
  const onUpdateLayoutRef = useRef(onUpdateWorkspaceLayout);
  onUpdateLayoutRef.current = onUpdateWorkspaceLayout;
  const isResizingPanelRef = useRef(false);

  useEffect(() => {
    if (workspaceLayout) {
      setPanelWidthPct(workspaceLayout.directorPanelWidthPct);
      latestPctRef.current = workspaceLayout.directorPanelWidthPct;
      setTextareaHeight(workspaceLayout.directorTextareaHeight);
    }
  }, [workspaceLayout?.directorPanelWidthPct, workspaceLayout?.directorTextareaHeight]);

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
        onUpdateLayoutRef.current?.({ directorPanelWidthPct: latestPctRef.current });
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
    if (h >= 160 && h !== textareaHeight) {
      const clampedH = clamp(h, 160, 900);
      setTextareaHeight(clampedH);
      onUpdateLayoutRef.current?.({ directorTextareaHeight: clampedH });
    }
  };

  useEffect(() => {
    if (externalPreset?.directorData) {
      const dd = externalPreset.directorData;
      setProfile({
        title: externalPreset.name,
        voice: dd.voice || 'charon',
        characterName: dd.characterName || '',
        sceneTitle: dd.sceneTitle || '',
        sceneDescription: dd.sceneDescription || '',
        vocalSmile: Boolean(dd.vocalSmile),
        chestResonance: Boolean(dd.chestResonance),
        style: dd.style || '',
        dynamics: dd.dynamics || '',
        pace: dd.pace || '',
        accent: dd.accent || '',
        transcript: dd.transcript || '',
      });
      setStatusNote(`🎬 تم تحميل بريسيت المخرج "${externalPreset.name}"`);
      setTimeout(() => setStatusNote(null), 3000);
    }
  }, [externalPreset]);

  const handleInsertTag = (tag: string) => {
    const el = textareaRef.current;
    const { nextText, cursorPos } = insertTagAtCursor(profile.transcript, tag, el);
    setProfile((prev) => ({ ...prev, transcript: nextText }));
    if (el) {
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(cursorPos, cursorPos);
      }, 10);
    }
  };

  const handleApplyPreset = (p: typeof PRESET_PROFILES[0]) => {
    setProfile(p);
    setStatusNote(`تم تطبيق بروفايل "${p.title}"`);
    setTimeout(() => setStatusNote(null), 3000);
  };

  const handleDiacritize = async () => {
    if (!profile.transcript.trim()) return;
    setIsDiacritizing(true);
    setError(null);
    try {
      const diacritized = await tashkeelArabicScript(profile.transcript, apiKey);
      if (diacritized) {
        setProfile({ ...profile, transcript: diacritized });
        setStatusNote('تم تشكيل النص بنجاح!');
        setTimeout(() => setStatusNote(null), 3000);
      }
    } catch (err: any) {
      setError(`فشل التشكيل: ${err.message || err}`);
    } finally {
      setIsDiacritizing(false);
    }
  };

  const [directorIdea, setDirectorIdea] = useState('');
  const [directorCount, setDirectorCount] = useState<number>(1);
  const [prevDirectorProfile, setPrevDirectorProfile] = useState<typeof profile | null>(null);
  const [isGeneratingDirector, setIsGeneratingDirector] = useState(false);
  const [directorProposals, setDirectorProposals] = useState<DirectorProposal[]>([]);
  const [selectedProposalIdx, setSelectedProposalIdx] = useState<number | null>(null);
  const [isSavingDirectorPreset, setIsSavingDirectorPreset] = useState(false);
  const [newDirectorPresetName, setNewDirectorPresetName] = useState('');
  const [customDirectorPresets, setCustomDirectorPresets] = useState<Array<{
    id: string;
    title: string;
    voice: string;
    characterName: string;
    sceneTitle: string;
    sceneDescription: string;
    vocalSmile: boolean;
    chestResonance: boolean;
    style: string;
    dynamics: string;
    pace: string;
    accent: string;
    transcript: string;
  }>>(() => {
    try {
      const saved = localStorage.getItem('synergy_custom_director_presets_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleGenerateDirectorProposals = async () => {
    if (!directorIdea.trim()) {
      setError('يرجى كتابة فكرة المشهد أو أسلوب المخرج أولاً.');
      return;
    }
    const safeCount = Math.max(1, Math.min(5, Math.floor(directorCount || 1)));
    setDirectorCount(safeCount);
    setIsGeneratingDirector(true);
    setError(null);
    setStatusNote(
      safeCount === 1
        ? '✨ جاري استشارة كاتب الإخراج الذكي لتوليد مقترح إخراجي...'
        : `✨ جاري استشارة كاتب الإخراج الذكي لتوليد ${safeCount} مقترحات...`
    );
    try {
      const proposals = await generateDirectorProposals(directorIdea, apiKey, safeCount);
      setDirectorProposals(proposals);
      if (proposals.length > 0) {
        setPrevDirectorProfile({ ...profile });
        setSelectedProposalIdx(0);
        const p = proposals[0];
        setProfile({
          title: p.title || profile.title,
          voice: p.voice || 'charon',
          characterName: p.characterName || '',
          sceneTitle: p.sceneTitle || '',
          sceneDescription: p.sceneDescription || '',
          vocalSmile: Boolean(p.vocalSmile),
          chestResonance: Boolean(p.chestResonance),
          style: p.style || '',
          dynamics: p.dynamics || '',
          pace: p.pace || '',
          accent: p.accent || '',
          transcript: p.transcript || profile.transcript,
        });
        setStatusNote(
          proposals.length === 1
            ? '✅ تم توليد مقترح إخراجي مبتكر وتطبيقه بنجاح!'
            : `✅ تم توليد ${proposals.length} مقترحات إخراجية! اختر المقترح المناسب للمعاينة أو التوليد.`
        );
      } else {
        setStatusNote('⚠️ لم يتم إرجاع مقترحات، حاول صياغة الفكرة بشكل أوضح.');
      }
    } catch (err: any) {
      setError(err.message || 'فشل توليد المقترحات الإخراجية.');
      setStatusNote(null);
    } finally {
      setIsGeneratingDirector(false);
    }
  };

  // Compile engineered prompt mimicking Google's Audio Profile paradigm
  const compileProfilePrompt = () => {
    const smileDirective = profile.vocalSmile
      ? '* The Vocal Smile: Hear the warm grin in the audio. Soft palate raised, bright, infectious energy.'
      : '';
    const resonanceDirective = profile.chestResonance
      ? '* Sub-bass Gravitas: Deep chest resonance, measured weight, thunderous presence.'
      : '';

    return `# AUDIO PROFILE: ${profile.characterName}
## THE SCENE: ${profile.sceneTitle}
${profile.sceneDescription}

### DIRECTOR'S NOTES
Style: ${profile.style}
${smileDirective}
${resonanceDirective}
Dynamics: ${profile.dynamics}
Pace: ${profile.pace}
Accent/Timbre: ${profile.accent}
Engine Tuning: Style=${toneSpeed.voiceStyle}, Speed=${toneSpeed.speed.toFixed(2)}x, Pitch=${toneSpeed.pitch}, Intensity=${toneSpeed.intensity}%

Say the following transcript verbatim:`;
  };

  const handleGenerate = async () => {
    unlockWebAudio();
    if (!profile.transcript.trim()) {
      alert('يرجى إدخال النص أولاً.');
      return;
    }
    setIsSynthesizing(true);
    setError(null);
    setAudioUrl(null);
    setRawAudioBase64(null);

    const normalizedTranscript = normalizeBracketTags(profile.transcript);
    if (normalizedTranscript !== profile.transcript) {
      setProfile((prev) => ({ ...prev, transcript: normalizedTranscript }));
    }

    try {
      const compiledInstruction = compileProfilePrompt();

      const result = await generateSpeech(
        normalizedTranscript,
        profile.voice,
        compiledInstruction,
        apiKey,
        {
          pitch: toneSpeed.pitch + (profile.chestResonance ? -4 : 0),
          speed: toneSpeed.speed,
          intensity: toneSpeed.intensity,
          style: toneSpeed.voiceStyle,
          tone: profile.chestResonance ? 'deep' : 'warm',
          dialect: 'standard_arabic',
          purpose: 'cinematic',
        },
        undefined,
        undefined,
        model
      );

      const blob = createWavBlob(result.rawData);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      let binary = '';
      for (let i = 0; i < result.rawData.byteLength; i++) {
        binary += String.fromCharCode(result.rawData[i]);
      }
      setRawAudioBase64(btoa(binary));

      if (onUsageUpdate) {
        onUsageUpdate(result.tokensUsed || 0, result.costUSD || 0, result.durationSeconds || 0);
      }

      setStatusNote(`تم توليد أداء المخرج الصوتي بنجاح (${result.durationSeconds?.toFixed(1)} ثانية)!`);
      setTimeout(() => setStatusNote(null), 4000);
    } catch (err: any) {
      console.error('Director profile generation failed:', err);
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
      a.download = `synergy-director-profile-${Date.now()}.mp3`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`خطأ في تصدير MP3: ${err.message}`);
    } finally {
      setIsConvertingMp3(false);
    }
  };

  return (
    <div dir="rtl" className={`w-full min-w-0 overflow-x-hidden text-right font-sans transition-colors ${isDark ? 'bg-[#0d0d0d] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'}`}>
      {/* Header Banner */}
      <div className="bg-bauhaus-yellow text-bauhaus-black p-4 border-b-4 border-bauhaus-black flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="bg-bauhaus-black text-white px-2 py-0.5 text-xs font-black uppercase tracking-wider ml-2">
            Hollywood Audio Profile & Scene Architecture
          </span>
          <h2 className="text-xl font-black text-bauhaus-black mt-1">
            استوديو بروفايل المخرج وتوجيه المشهد السينمائي
          </h2>
          <p className="text-xs text-black/80 font-bold">
            الهيكلية المتقدمة المعتمدة في كراسة جوجل الرسمية (Scene, Director's Notes, Dynamics, Vocal Smile, Cadence)
          </p>
        </div>

        {/* Quick Profiles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-black text-black ml-1">بروفايلات جاهزة:</span>
          {PRESET_PROFILES.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleApplyPreset(p)}
              className="text-xs font-black bg-[#181818] text-yellow-400 hover:bg-yellow-400 hover:text-black border-2 border-bauhaus-black px-2.5 py-1 transition-all shadow-sm active:translate-y-0.5 cursor-pointer"
            >
              {p.title.split(':')[0]}
            </button>
          ))}
          {customDirectorPresets.map((p) => (
            <div key={p.id} className="inline-flex items-center border-2 border-bauhaus-black bg-[#181818] shadow-sm">
              <button
                onClick={() => handleApplyPreset(p)}
                className="text-xs font-black hover:bg-yellow-400 hover:text-black text-emerald-400 px-2.5 py-1 transition-all cursor-pointer"
              >
                🎬 {p.title}
              </button>
              <button
                onClick={() => {
                  const updated = customDirectorPresets.filter((item) => item.id !== p.id);
                  setCustomDirectorPresets(updated);
                  localStorage.setItem('synergy_custom_director_presets_v1', JSON.stringify(updated));
                }}
                title="حذف البروفايل"
                className="text-xs font-black text-red-400 hover:bg-red-600 hover:text-white px-1.5 py-1 border-r border-bauhaus-black cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}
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

      {/* Main Resizable Split: Directives Panel on right (RTL), Script on left */}
      <div
        ref={containerRef}
        className="flex flex-col lg:flex-row border-b-4 border-bauhaus-black min-w-0"
      >
        {/* Right Panel in RTL: Scene & Notes Directives */}
        <div
          style={{ ['--dir-panel-w' as any]: `${panelWidthPct}%` }}
          className={`w-full lg:w-[var(--dir-panel-w)] min-w-0 shrink-0 p-3.5 border-b-4 lg:border-b-0 border-bauhaus-black flex flex-col gap-3 ${
            isDark ? 'bg-[#121212]' : 'bg-[#222222]'
          }`}
        >
          <div className={`border-2 border-bauhaus-black p-3 space-y-2 ${isDark ? 'bg-[#181818] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
            <span className="font-black text-xs block pb-1 border-b text-yellow-400 border-[#383838]">
              🎭 هوية المعلق والمشهد (Audio Profile &amp; Scene):
            </span>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">اسم الشخصية:</label>
              <input
                type="text"
                value={profile.characterName}
                onChange={(e) => setProfile({ ...profile, characterName: e.target.value })}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs font-bold focus:outline-none bg-[#181818] text-[#f5f5f4]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">الصوت المعتمد (Gemini Voice):</label>
              <select
                value={profile.voice}
                onChange={(e) => setProfile({ ...profile, voice: e.target.value })}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs font-bold focus:outline-none cursor-pointer bg-[#181818] text-[#f5f5f4]"
              >
                {ALL_VOICES.map((v) => (
                  <option key={v.name} value={v.name.toLowerCase()} className="text-[#f5f5f4] bg-[#181818]">
                    {v.name} ({v.ssmlGender === 'FEMALE' ? 'أنثى' : 'ذكر'} - {v.style})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">عنوان المشهد (Scene Title):</label>
              <input
                type="text"
                value={profile.sceneTitle}
                onChange={(e) => setProfile({ ...profile, sceneTitle: e.target.value })}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">بيئة ومكان المشهد (The Scene):</label>
              <textarea
                value={profile.sceneDescription}
                onChange={(e) => setProfile({ ...profile, sceneDescription: e.target.value })}
                rows={2}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
              />
            </div>
          </div>

          {/* Director's Notes Tuning */}
          <div className={`border-2 border-bauhaus-black p-3 space-y-2.5 ${isDark ? 'bg-[#181818] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
            <span className="font-black text-xs block pb-1 border-b text-yellow-400 border-[#383838]">
              🎬 ملاحظات المخرج الصوتي (Director's Directives):
            </span>

            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.vocalSmile}
                  onChange={(e) => setProfile({ ...profile, vocalSmile: e.target.checked })}
                  className="w-4 h-4 accent-yellow-400 shrink-0"
                />
                <span>ابتسامة الصوت (Vocal Smile)</span>
              </label>

              <label className="flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.chestResonance}
                  onChange={(e) => setProfile({ ...profile, chestResonance: e.target.checked })}
                  className="w-4 h-4 accent-yellow-400 shrink-0"
                />
                <span>رنين الصدر (Sub-Bass)</span>
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">أسلوب الإلقاء (Style):</label>
              <input
                type="text"
                value={profile.style}
                onChange={(e) => setProfile({ ...profile, style: e.target.value })}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">الديناميكية الصوتية (Dynamics):</label>
              <input
                type="text"
                value={profile.dynamics}
                onChange={(e) => setProfile({ ...profile, dynamics: e.target.value })}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">السرعة والإيقاع (Pace &amp; Cadence):</label>
              <input
                type="text"
                value={profile.pace}
                onChange={(e) => setProfile({ ...profile, pace: e.target.value })}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-0.5 text-[#f5f5f4]">اللهجة ومخارج الحروف (Accent):</label>
              <input
                type="text"
                value={profile.accent}
                onChange={(e) => setProfile({ ...profile, accent: e.target.value })}
                className="w-full border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-1.5 text-xs focus:outline-none bg-[#181818] text-[#f5f5f4]"
              />
            </div>
          </div>

          <ToneSpeedControls
            values={toneSpeed}
            onChange={setToneSpeed}
            isDark={isDark}
            defaultIntensity={85}
            defaultStyle="Cinematic"
          />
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

        {/* Left Panel in RTL: Transcript & Engineered Prompt Preview */}
        <div className={`flex-1 min-w-0 p-3.5 flex flex-col gap-3 ${isDark ? 'bg-[#0f0f0f] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'}`}>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-2">
              <span className="font-black text-xs text-yellow-400">
                📜 سكريبت التعليق (Transcript):
              </span>
              <button
                type="button"
                onClick={handleDiacritize}
                disabled={isDiacritizing}
                className="text-xs font-black bg-yellow-400 text-black hover:bg-yellow-300 border border-bauhaus-black px-2 py-0.5 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
              >
                {isDiacritizing ? '⏳ جاري الضبط...' : '✨ تشكيل النص العربي'}
              </button>
            </div>

            {/* AI Scriptwriter Bar */}
            <ScriptwriterBar
              mode="director"
              currentScript={profile.transcript}
              styleHint={profile.style || profile.sceneDescription}
              dialectHint={profile.accent}
              apiKey={apiKey}
              disabled={isSynthesizing || isDiacritizing}
              theme={theme === 'light' ? 'light' : 'dark'}
              placeholder="اكتب فكرة السكريبت (مثال: مقدمة وثائقية مشوقة عن أعماق المحيط)..."
              onScriptGenerated={(generated) => {
                setProfile((prev) => ({ ...prev, transcript: generated }));
                setAudioUrl(null);
                requestAnimationFrame(syncTextareaHeight);
              }}
            />

            {/* Quick Command Tags Bar for Delivery Guidance */}
            <CommandTagsBar
              onInsertTag={handleInsertTag}
              disabled={isSynthesizing}
              onOpenGuide={() => setIsDeliveryGuideOpen(true)}
              theme={theme}
            />

            <textarea
              ref={textareaRef}
              value={profile.transcript}
              onChange={(e) => setProfile({ ...profile, transcript: e.target.value })}
              onMouseUp={syncTextareaHeight}
              onBlur={() => {
                syncTextareaHeight();
                const normalized = normalizeBracketTags(profile.transcript);
                if (normalized !== profile.transcript) {
                  setProfile((prev) => ({ ...prev, transcript: normalized }));
                }
              }}
              style={{ height: `${textareaHeight}px` }}
              className="w-full min-h-[160px] max-h-[80vh] border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-3 font-mono text-sm leading-relaxed focus:outline-none resize-y mb-3 bg-[#181818] text-[#f5f5f4]"
            />

            {/* AI Director Bar */}
            <div className={`border-2 border-bauhaus-black p-3 mb-3 ${isDark ? 'bg-[#1a1a1a]' : 'bg-[#262626]'}`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-black text-xs flex items-center gap-1 text-yellow-400">
                  ✨ كاتب الإخراج الذكي (AI Director):
                </span>
                <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
                  يدعم الأسطر المتعددة والتوصيات — Enter لسطر جديد، Ctrl+Enter للتوليد
                </span>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap gap-2 items-end">
                <textarea
                  rows={1}
                  value={directorIdea}
                  onChange={(e) => {
                    setDirectorIdea(e.target.value);
                    const el = e.currentTarget;
                    el.style.height = 'auto';
                    el.style.height = `${Math.max(el.scrollHeight, 44)}px`;
                  }}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isGeneratingDirector) {
                      e.preventDefault();
                      void handleGenerateDirectorProposals();
                    }
                  }}
                  placeholder="اكتب فكرة المشهد أو أسلوب مخرج عالمي، ثم اضغط Enter لإضافة ملاحظاتك وتوصياتك..."
                  className="flex-1 min-w-[180px] min-h-[44px] max-h-[260px] resize-y overflow-hidden border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 rounded p-2 text-xs leading-relaxed focus:outline-none bg-[#181818] text-[#f5f5f4] placeholder-[#78716c]"
                />
                <label
                  title="عدد المقترحات الإخراجية المطلوب توليدها (من 1 إلى 5)"
                  className="flex items-center gap-1.5 px-2 h-[44px] bg-[#181818] border-2 border-amber-400/55 rounded text-[11px] font-bold text-[#a8a29e] shrink-0"
                >
                  <span>العدد</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    step={1}
                    value={directorCount}
                    disabled={isGeneratingDirector}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isNaN(v)) return;
                      setDirectorCount(Math.max(1, Math.min(5, Math.floor(v))));
                    }}
                    className="w-11 text-center font-mono font-black text-xs text-yellow-400 bg-transparent outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleGenerateDirectorProposals}
                  disabled={isGeneratingDirector}
                  className="h-[44px] bg-yellow-400 text-black px-3 py-2 text-xs font-black border-2 border-bauhaus-black hover:bg-yellow-300 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer shadow-hard-sm shrink-0"
                >
                  {isGeneratingDirector
                    ? 'جاري التحليل...'
                    : directorCount === 1
                    ? 'توليد مقترح'
                    : `توليد ${directorCount} مقترحات`}
                </button>
              </div>
              {prevDirectorProfile && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setProfile(prevDirectorProfile);
                      setPrevDirectorProfile(null);
                    }}
                    className="px-2.5 py-1 rounded text-[11px] font-black border border-slate-600 bg-slate-800/80 text-slate-200 hover:border-yellow-400 hover:text-yellow-300 transition-all cursor-pointer"
                    title="استرجاع البروفايل والسكريبت السابق قبل التوليد"
                  >
                    ↩️ تراجع عن الاستبدال
                  </button>
                </div>
              )}

              {directorProposals.length > 0 && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2">
                  {directorProposals.map((prop, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        setSelectedProposalIdx(idx);
                        setProfile({
                          title: prop.title || profile.title,
                          voice: prop.voice || 'charon',
                          characterName: prop.characterName || '',
                          sceneTitle: prop.sceneTitle || '',
                          sceneDescription: prop.sceneDescription || '',
                          vocalSmile: Boolean(prop.vocalSmile),
                          chestResonance: Boolean(prop.chestResonance),
                          style: prop.style || '',
                          dynamics: prop.dynamics || '',
                          pace: prop.pace || '',
                          accent: prop.accent || '',
                          transcript: prop.transcript || profile.transcript,
                        });
                      }}
                      className={`p-2 border-2 cursor-pointer transition-all text-right ${
                        selectedProposalIdx === idx
                          ? 'border-yellow-400 bg-[#2a2410]'
                          : 'border-bauhaus-black bg-[#141414] hover:border-yellow-400/60'
                      }`}
                    >
                      <div className="text-xs font-black text-yellow-400 mb-1">
                        مقترح {idx + 1}: {prop.title}
                      </div>
                      <div className="text-[10px] text-gray-300 line-clamp-2">{prop.style}</div>
                      <div className="text-[10px] text-emerald-400 mt-1 font-bold">
                        🎙️ {prop.voice} · {prop.vocalSmile ? 'ابتسامة صوتية' : 'جدي'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Engineered Prompt Preview */}
            <div className={`border-2 border-bauhaus-black p-2.5 ${isDark ? 'bg-[#181818]' : 'bg-[#262626]'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span className={`text-[10px] font-bold ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
                  🔍 معاينة برومبت المخرج الصوتي الهندسي المرسل لـ Gemini API:
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(compileProfilePrompt());
                      setStatusNote('📋 تم نسخ برومبت المخرج الصوتي بنجاح!');
                    }}
                    className="text-[10px] font-black bg-[#262626] hover:bg-yellow-400 hover:text-black text-yellow-400 border border-bauhaus-black px-2 py-1 whitespace-nowrap cursor-pointer"
                  >
                    📋 نسخ البرومبت
                  </button>
                  {!isSavingDirectorPreset ? (
                    <button
                      type="button"
                      onClick={() => {
                        setNewDirectorPresetName('');
                        setIsSavingDirectorPreset(true);
                      }}
                      className="text-[10px] font-black bg-emerald-600 hover:bg-emerald-500 text-white border border-bauhaus-black px-2 py-1 whitespace-nowrap cursor-pointer"
                    >
                      💾 حفظ كبريسيت
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1 bg-[#121212] border border-emerald-500 p-0.5 rounded">
                      <input
                        type="text"
                        value={newDirectorPresetName}
                        onChange={(e) => setNewDirectorPresetName(e.target.value)}
                        placeholder="اسم البروفايل..."
                        className="bg-[#1e1e1e] text-white text-[10px] px-2 py-0.5 border border-amber-400/60 rounded focus:outline-none focus:border-yellow-400 w-28"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const title = newDirectorPresetName.trim();
                          if (!title) return;
                          const newPreset = {
                            id: `dir_${Date.now()}`,
                            title,
                            ...profile,
                          };
                          const updated = [...customDirectorPresets, newPreset];
                          setCustomDirectorPresets(updated);
                          localStorage.setItem('synergy_custom_director_presets_v1', JSON.stringify(updated));
                          if (onSaveToGlobalPresets) {
                            onSaveToGlobalPresets({
                              id: newPreset.id,
                              name: title,
                              description: profile.style || profile.sceneTitle,
                              defaultVoice: profile.voice,
                              templateText: profile.transcript,
                              color: 'blue',
                              icon: 'circle',
                              isCustom: true,
                              presetGroup: 'director',
                              directorData: {
                                voice: profile.voice,
                                characterName: profile.characterName,
                                sceneTitle: profile.sceneTitle,
                                sceneDescription: profile.sceneDescription,
                                vocalSmile: profile.vocalSmile,
                                chestResonance: profile.chestResonance,
                                style: profile.style,
                                dynamics: profile.dynamics,
                                pace: profile.pace,
                                accent: profile.accent,
                                transcript: profile.transcript,
                              },
                            });
                          }
                          setIsSavingDirectorPreset(false);
                          setStatusNote(`✅ تم حفظ "${title}" في قائمة بريسيت المخرج!`);
                        }}
                        className="bg-yellow-400 text-black text-[10px] font-black px-1.5 py-0.5 rounded cursor-pointer"
                      >
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSavingDirectorPreset(false)}
                        className="text-gray-400 hover:text-white text-[10px] font-black px-1 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <pre className="text-[10px] font-mono overflow-x-auto max-h-44 p-2 border whitespace-pre-wrap break-words bg-[#141414] text-yellow-400 border-[#383838]">
                {compileProfilePrompt()}
              </pre>
            </div>
          </div>

          {/* Action Bar */}
          <div className="pt-3 border-t-2 border-bauhaus-black flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
            <BauhausButton
              onClick={handleGenerate}
              disabled={isSynthesizing}
              variant="primary"
              className="px-6 font-black text-sm flex items-center gap-2"
            >
              {isSynthesizing ? (
                <>
                  <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin inline-block" />
                  جاري تسجيل الأداء الصوتي للمشهد...
                </>
              ) : (
                '🎬 تسجيل أداء المخرج الصوتي'
              )}
            </BauhausButton>

            {audioUrl && (
              <div className={`flex items-center gap-2 p-2 border-2 border-bauhaus-black ${isDark ? 'bg-[#1a1a1a]' : 'bg-[#262626]'}`}>
                <audio
                  src={audioUrl}
                  controls
                  preload="auto"
                  className="h-8 max-w-[200px]"
                  onError={(e) => {
                    console.warn('DirectorProfile audio error:', e.currentTarget.error?.code, e.currentTarget.error?.message);
                  }}
                />
                <a
                  href={audioUrl}
                  download={`synergy-director-${Date.now()}.wav`}
                  className="bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-bauhaus-black px-2.5 py-1 text-xs font-black flex items-center gap-1 cursor-pointer"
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
                  {isConvertingMp3 ? '...' : 'MP3'}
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
