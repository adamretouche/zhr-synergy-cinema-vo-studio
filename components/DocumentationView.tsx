/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { ALL_VOICES } from '../voices';

interface DocumentationViewProps {
  theme?: 'dark' | 'light';
  uiStyle?: 'modern' | 'classic';
}

export const DocumentationView: React.FC<DocumentationViewProps> = ({
  theme = 'dark',
  uiStyle = 'modern',
}) => {
  const isDark = theme === 'dark';
  return (
    <div dir="rtl" className={`w-full text-right font-sans p-4 md:p-6 space-y-6 transition-colors ${isDark ? 'bg-[#0d0d0d] text-white' : 'bg-[#1e1e1e] text-[#f5f5f4]'}`}>
      {/* Header */}
      <div className="bg-bauhaus-yellow text-bauhaus-black p-6 border-4 border-bauhaus-black shadow-hard">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <span className="bg-bauhaus-black text-white px-3 py-1 text-xs font-black uppercase tracking-wider">
            دليل ومرجع Gemini Text-to-Speech الرسمي
          </span>
          <a
            href="https://aistudio.google.com/docs/speech-generation"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs bg-[#181818] text-yellow-400 hover:bg-black font-black px-3 py-1 border-2 border-bauhaus-black transition-all cursor-pointer shadow-2xs"
          >
            ↗ وثائق Google AI Studio الرسمية
          </a>
        </div>
        <h2 className="text-2xl md:text-3xl font-black mt-1 text-bauhaus-black">
          دليل التوليد الصوتي العصبي عبر نماذج Google Gemini
        </h2>
        <p className="text-sm text-black/80 mt-2 max-w-3xl leading-relaxed font-bold">
          مرجع شامل مبني على شروحات فيديو <span className="underline font-black">Prompt Engineering</span> والكراسة الرسمية لشركة Google لتوليد تعليق صوتي سينمائي وبودكاست متعدد الأصوات بأعلى دقة ممكنة.
        </p>
      </div>

      {/* Core Workflow Steps Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Step 1 */}
        <div className={`border-3 border-bauhaus-black p-4 shadow-sm flex flex-col justify-between ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
          <div>
            <div className="w-8 h-8 rounded-full bg-yellow-400 text-black border-2 border-bauhaus-black flex items-center justify-center font-black text-sm mb-2">
              1
            </div>
            <h3 className="font-black text-sm mb-1 text-yellow-400">إعداد العميل والمفتاح</h3>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#a8a29e]'}`}>
              تحتاج إلى مفتاح <code className="font-bold text-yellow-400">Gemini API</code> (يُفضل المدفوع لتجنب حدود الاستخدام اليومية) ومكتبة <code className="font-bold">@google/genai &gt;= 1.16</code>.
            </p>
          </div>
          <span className={`text-[10px] font-bold mt-2 pt-2 border-t ${isDark ? 'text-gray-500 border-gray-800' : 'text-gray-500 border-gray-700'}`}>فيديو: [2:48 - 3:10]</span>
        </div>

        {/* Step 2 */}
        <div className={`border-3 border-bauhaus-black p-4 shadow-sm flex flex-col justify-between ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
          <div>
            <div className="w-8 h-8 rounded-full bg-yellow-400 text-black border-2 border-bauhaus-black flex items-center justify-center font-black text-sm mb-2">
              2
            </div>
            <h3 className="font-black text-sm mb-1 text-yellow-400">اختيار النموذج الذكي</h3>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#a8a29e]'}`}>
              <strong>Gemini 3.8 Flash-Lite (الافتراضي ⚡):</strong> الأوفر في التكلفة والأسرع استجابة.<br />
              <strong>Gemini 3.8 Flash 🎙️:</strong> استوديو الجيل الأحدث عالي الدقة.<br />
              <strong>Gemini 2.5 Flash / Pro 🎬:</strong> نماذج الجيل السابق للشروحات والمشاهد الدرامية.
            </p>
          </div>
          <span className={`text-[10px] font-bold mt-2 pt-2 border-t ${isDark ? 'text-gray-500 border-gray-800' : 'text-gray-500 border-gray-700'}`}>فيديو: [3:13 - 3:22]</span>
        </div>

        {/* Step 3 */}
        <div className={`border-3 border-bauhaus-black p-4 shadow-sm flex flex-col justify-between ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
          <div>
            <div className="w-8 h-8 rounded-full bg-yellow-400 text-black border-2 border-bauhaus-black flex items-center justify-center font-black text-sm mb-2">
              3
            </div>
            <h3 className="font-black text-sm mb-1 text-yellow-400">فصل التعليمات عن المحتوى</h3>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#a8a29e]'}`}>
              <strong>التعليمات:</strong> تصف التأثيرات (النبرة، السرعة، العواطف، الوقفات).<br />
              <strong>المحتوى:</strong> النص الصافي المراد قراءته حرفياً دون تحريف.
            </p>
          </div>
          <span className={`text-[10px] font-bold mt-2 pt-2 border-t ${isDark ? 'text-gray-500 border-gray-800' : 'text-gray-500 border-gray-700'}`}>فيديو: [4:28 - 4:46]</span>
        </div>

        {/* Step 4 */}
        <div className={`border-3 border-bauhaus-black p-4 shadow-sm flex flex-col justify-between ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
          <div>
            <div className="w-8 h-8 rounded-full bg-yellow-400 text-black border-2 border-bauhaus-black flex items-center justify-center font-black text-sm mb-2">
              4
            </div>
            <h3 className="font-black text-sm mb-1 text-yellow-400">Audio Modality & PCM</h3>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#a8a29e]'}`}>
              يُرسل الطلب بـ <code className="font-bold text-yellow-400">response_modalities: ['AUDIO']</code> ويُرجع صوتاً خاماً 24kHz Linear PCM يتحول تلقائياً إلى WAV و MP3.
            </p>
          </div>
          <span className={`text-[10px] font-bold mt-2 pt-2 border-t ${isDark ? 'text-gray-500 border-gray-800' : 'text-gray-500 border-gray-700'}`}>فيديو: [4:11 - 4:15]</span>
        </div>
      </div>

      {/* Audio Profile & Scene Architecture Section */}
      <div className={`border-4 border-bauhaus-black p-6 shadow-hard ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
        <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-bauhaus-black">
          <span className="text-xl">🎬</span>
          <h3 className="text-lg font-black text-yellow-400">
            معمارية بروفايل المخرج والمشهد (Audio Profile, Scene Description & Director's Notes)
          </h3>
          <span className="text-xs bg-yellow-400 text-black border border-black px-2 py-0.5 font-bold mr-auto">
            توصية الفيديو [11:00 - 11:23]
          </span>
        </div>
        <p className={`text-xs leading-relaxed mb-4 ${isDark ? 'text-gray-300' : 'text-[#a8a29e]'}`}>
          للحصول على جودة سينمائية استثنائية ونطق واقعي، ينصح مهندسو جوجل بعدم الاكتفاء بنص خام، بل تأطير الطلب في سياق درامي ومكاني متكامل:
        </p>

        <div className="bg-[#141414] text-yellow-400 font-mono text-xs p-4 rounded-sm border-2 border-bauhaus-black overflow-x-auto space-y-1">
          <p className="text-cyan-400 font-bold"># AUDIO PROFILE: [اسم المعلق / الشخصية]</p>
          <p className="text-emerald-400 font-bold">## THE SCENE: [وصف المكان والبيئة والإضاءة والحالة المزاجية للاستوديو]</p>
          <p className="text-purple-400 font-bold">### DIRECTOR'S NOTES</p>
          <p className="text-gray-300 mr-4">* Style: [الأسلوب ونبرة الصوت + الابتسامة الصوتية The Vocal Smile]</p>
          <p className="text-gray-300 mr-4">* Dynamics: [إسقاط الصوت وحروف العلة، رنين الصدر التريلري Sub-Bass]</p>
          <p className="text-gray-300 mr-4">* Pace: [سرعة الإلقاء وتدفق الكلام وإيقاع الوقفات]</p>
          <p className="text-gray-300 mr-4">* Accent: [اللهجة، الفصحى السينمائية ومخارج الحروف]</p>
          <p className="text-pink-400 font-bold mt-2">#### TRANSCRIPT:</p>
          <p className="text-white mr-4">[النص الفعلي المراد قراءته بدقة واحتراف]</p>
        </div>
      </div>

      {/* The 30 Voices Catalog */}
      <div className={`border-4 border-bauhaus-black p-6 shadow-hard ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
        <div className="flex items-center justify-between mb-4 pb-2 border-b-2 border-bauhaus-black">
          <div>
            <h3 className="text-lg font-black text-yellow-400 flex items-center gap-2">
              <span>🎙️</span>
              دليل أصوات Gemini الـ 30 الرسمية
            </h3>
            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-[#a8a29e]'}`}>
              قائمة الأصوات المدعومة رسمياً في Google Gemini API مع تصنيف النبرة والنوع
            </p>
          </div>
          <span className="text-xs font-bold bg-yellow-400 text-black px-2.5 py-1">
            30 صوتاً متاحاً
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
          {ALL_VOICES.map((v) => (
            <div
              key={v.name}
              className="p-2.5 border-2 border-bauhaus-black text-xs font-bold transition-all hover:-translate-y-0.5 bg-[#181818] text-[#f5f5f4]"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-black text-yellow-400">{v.name}</span>
                <span className="text-[9px] px-1 py-0.2 rounded font-extrabold bg-[#2a2a2a] text-[#f5f5f4] border border-[#383838]">
                  {v.ssmlGender === 'FEMALE' ? 'أنثى 👩' : 'ذكر 👨'}
                </span>
              </div>
              <span className="text-[11px] text-[#a8a29e] font-mono block">
                {v.style}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Multi-Speaker Best Practices */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`border-3 border-bauhaus-black p-5 shadow-sm space-y-2 ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
          <h4 className="font-black text-sm text-yellow-400 flex items-center gap-1.5">
            <span>👥</span>
            قواعد الحوار المتعدد (Multi-Speaker)
          </h4>
          <ul className={`text-xs space-y-2 list-disc list-inside leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#a8a29e]'}`}>
            <li>يجب مطابقة اسم كل متحدث في <code className="bg-[#181818] text-yellow-400 px-1 font-bold">speaker_voice_configs</code> مع الاسم الذي يبدأ به السطر في النص.</li>
            <li>ابدأ كل جملة باسم الشخصية متبوعاً بنقطتين: <code className="bg-[#181818] text-yellow-400 px-1 font-bold">سارة: مرحباً</code> و <code className="bg-[#181818] text-yellow-400 px-1 font-bold">خالد: أهلاً</code>.</li>
            <li>لا تضع توجيهات إخراجية بين أقواس داخل أسطر الحوار حتى لا يقرأها النموذج صوتياً.</li>
            <li>وجه مشاعر كل شخصية في البرومبت التمهيدي: (Make سارة enthusiastic, and خالد calm).</li>
          </ul>
        </div>

        <div className={`border-3 border-bauhaus-black p-5 shadow-sm space-y-2 ${isDark ? 'bg-[#161616] text-white' : 'bg-[#262626] text-[#f5f5f4]'}`}>
          <h4 className="font-black text-sm text-yellow-400 flex items-center gap-1.5">
            <span>🌐</span>
            دعم اللغات والتشكيل العربي
          </h4>
          <ul className={`text-xs space-y-2 list-disc list-inside leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#a8a29e]'}`}>
            <li>يدعم النظام حتى <strong>24 لغة مختلفة</strong> بما فيها اللغة العربية الفصحى.</li>
            <li><strong>التشكيل العربي (Tashkeel):</strong> استخدم زر التشكيل الفوري لضبط الحركات الإعرابية (الفتحة، الضمة، الكسرة، التنوين) لضمان نطق فصيح ومخارج حروف صحيحة بنسبة 100%.</li>
            <li>إذا أردت الانتقال إلى لغة أخرى (كالفرنسية أو الإنجليزية)، يكفي كتابة: <code className="bg-[#181818] text-yellow-400 px-1 font-bold">Read this in French:</code> متبوعاً بالنص.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
