/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';

interface ChangelogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 md:p-6 font-sans select-none overflow-y-auto"
      dir="rtl"
      style={{ textAlign: 'right' }}
    >
      <div className="bg-[#1e1e1e] border-4 border-bauhaus-black w-full max-w-3xl shadow-2xl p-5 md:p-7 text-right max-h-[94vh] flex flex-col my-auto text-[#f5f5f4]">
        
        {/* Header */}
        <div className="flex justify-between items-start border-b-4 border-bauhaus-black pb-3 mb-4 flex-shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">📜</span>
              <h2 className="text-lg md:text-xl font-black text-yellow-400 uppercase tracking-tight">
                سجل التحديثات والإصدارات (Changelog & Release Notes)
              </h2>
            </div>
            <p className="text-xs text-[#a8a29e] font-semibold mt-0.5">
              توثيق رسمي لكافة التغييرات والمميزات المعتمدة للإصدار الحالي والمستقبلي
            </p>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="w-8 h-8 flex items-center justify-center border-2 border-black bg-[#181818] hover:bg-black text-yellow-400 font-black text-lg cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-4 overflow-y-auto flex-1 px-1 custom-scrollbar text-xs">

          {/* Release Protocol Card */}
          <div className="border-2 border-yellow-400/50 bg-[#242424] p-3 shadow-xs text-[#f5f5f4]">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-base">🔒</span>
              <h3 className="font-black text-xs text-yellow-400 uppercase">
                ميثاق وسياسة التحديثات الإلزامية (Release Protocol):
              </h3>
            </div>
            <ul className="list-disc list-inside space-y-1 text-[#e5e5e5] font-bold leading-relaxed text-[11px]">
              <li><strong>الاستئذان والمشاورة المسبقة:</strong> يُمنع تسجيل أي تعديلات أو رفع رقم إصدار جديد دون استئذان ومشاورة المستخدم والحصول على موافقته أولاً.</li>
              <li><strong>النسخ الاحتياطي اليومي:</strong> بعد انتهاء كل تحديث، يتم سؤال المستخدم أولاً عن رغبته في المزامنة مع Google Drive.</li>
              <li><strong>مزامنة GitHub:</strong> يتم استئذان المستخدم دائماً قبل دفع أي تحديثات (`git push`) إلى مستودع GitHub.</li>
            </ul>
          </div>

          {/* Version 2.3.0 Entry */}
          <div className="border-3 border-yellow-400 bg-[#262626] p-4 shadow-hard-sm text-[#f5f5f4]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-yellow-400/40 pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-yellow-400 text-black font-mono font-black text-xs border border-black rounded-xs">
                  v2.3.0
                </span>
                <span className="font-black text-sm text-yellow-400">
                  Gemini 3.8 Interactions TTS، كاتب السيناريو الذكي، ومرونة التحرير والصوت
                </span>
              </div>
              <span className="text-[10px] font-bold text-yellow-400/80 font-mono">2026-12-19</span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-xs leading-relaxed text-gray-200">
              <li><strong>محرك Gemini 3.8 Interactions TTS:</strong> عزل صارم للتوجيهات عبر <code className="text-yellow-400">speech_metadata</code> لإيقاف تسرب أو تكرار التعليمات مع استخراج WAV/PCM خام سريع.</li>
              <li><strong>تشغيل صوتي موثوق + Web Audio Fallback:</strong> شريط استماع مباشر داخل التطبيق مع بديل <code className="text-yellow-400">Web Audio API</code> للعمل بسلاسة داخل جميع المتصفحات.</li>
              <li><strong>كاتب السيناريو والإخراج الذكي الموحّد:</strong> إضافة <code className="text-yellow-400">AI Scriptwriter</code> في المعلق الفردي وتخصيص نمط يدوي وبروفايل المخرج مع قواعد منع الأفكار المستهلكة (<code className="text-yellow-400">Anti-Cliché</code>).</li>
              <li><strong>خانة عدد الأفكار + أسطر متعددة:</strong> القيمة الافتراضية <code className="text-yellow-400">1</code> (قابلة للتغيير من 1 إلى 5) مع دعم <code className="text-yellow-400">Enter</code> لكتابة التوصيات والملاحظات بأسطر متعددة في جميع الصناديق.</li>
              <li><strong>نسخ تعليمات النظام وزر <code className="text-yellow-400">Auto Instructions</code>:</strong> إتاحة نسخ تعليمات جميع البريسيتات وتحسين التعليمات اليدوية تلقائياً بالذكاء الاصطناعي.</li>
              <li><strong>تمدد تلقائي لمربع النص:</strong> إلغاء السكرول الداخلي لمربع النص الرئيسي وتفعيله ليتمدد ويتقلص تلقائياً مع المحتوى (<code className="text-yellow-400">Auto-Resize Vertically</code>).</li>
            </ul>
          </div>

          {/* Version 2.2.0 Entry */}
          <div className="border-3 border-emerald-400 bg-[#262626] p-4 shadow-hard-sm text-[#f5f5f4]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-emerald-400/40 pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-emerald-400 text-black font-mono font-black text-xs border border-black rounded-xs">
                  v2.2.0
                </span>
                <span className="font-black text-sm text-emerald-400">
                  الذكاء الإخراجي المتقدم، القوائم الملونة، Workspace، ودقة الوسوم بالمللي ثانية
                </span>
              </div>
              <span className="text-[10px] font-bold text-emerald-400/80 font-mono">2026-12-04</span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-xs leading-relaxed text-gray-200">
              <li><strong>كاتب الإخراج الذكي (AI Director):</strong> توليد 3 مقترحات إخراجية كاملة في بروفايل المخرج مع نسخ البرومبت وحفظه كبريسيت.</li>
              <li><strong>تنظيم البريسيتات في 4 قوائم منسدلة ملونة:</strong> بريسيت المخرج، بريسيت بودكاست، بريسيت المعلق الفردي، وبريسيت SYNERGY مع إيموجي موحد.</li>
              <li><strong>نظام Workspace وفواصل السحب:</strong> حفظ واستدعاء مقاسات البانل ومربعات النص في <code className="text-yellow-400">data/workspaces.json</code> مع ثبات كامل أثناء التنقل.</li>
              <li><strong>تجزئة الوسوم والوقفات الرقمية:</strong> تطبيق كل وسم إلقاء على جملته فقط مع إدراج صمت رقمي دقيق للوقفات عبر الأوضاع الثلاثة، ودعم الوسوم الحرة <code className="text-yellow-400">[]</code>.</li>
              <li><strong>تبسيط وتخفيف الواجهة:</strong> إزالة الوضع الكلاسيكي وتوحيد النمط الحديث وجعل شعار ZHR SYNERGY زر هوم.</li>
            </ul>
          </div>

          {/* Version 2.1.0 Entry */}
          <div className="border-3 border-yellow-400 bg-[#262626] p-4 shadow-hard-sm text-[#f5f5f4]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-yellow-400/40 pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-yellow-400 text-black font-mono font-black text-xs border border-black rounded-xs">
                  v2.1.0
                </span>
                <span className="font-black text-sm text-yellow-400">
                  تحديث الواجهة السينمائية ونمط جرافيت الحريري المات (Silk Graphite & Industrial Matte)
                </span>
              </div>
              <span className="text-[10px] font-bold text-yellow-400/80 font-mono">2026-11-23</span>
            </div>

            <div className="space-y-3 leading-relaxed">
              <div>
                <h4 className="font-black text-xs text-yellow-400 uppercase mb-1 flex items-center gap-1">
                  <span>🎨</span>
                  <span>المميزات والتحسينات البصرية الجديدة:</span>
                </h4>
                <ul className="list-disc list-inside space-y-1 text-[#e5e5e5] font-semibold pr-1">
                  <li><strong>نمط جرافيت الحريري المات (Silk Graphite):</strong> استبدال الخلفيات البيضاء الساطعة بأسطح كربونية دافئة (#1E1E1E / #262626) مريحة جداً للعين مع نصوص حجرية (#F5F5F4).</li>
                  <li><strong>شريط الإجراءات الموحد (Action Bar):</strong> توحيد الصناديق الأربعة بتصميم باوهاوس أصفر وأسود صلب مع ظلال هارد بارزة (معاينة التعليمات، محدد اللغة، تشكيل النص، والدراماتايز).</li>
                  <li><strong>قائمة اللغة التفاعلية (Language Dropdown):</strong> قائمة منسدلة حديثة مع بحث فوري، تصنيفات للغات العالم، واختيار مباشر يحدث المعطيات تلقائياً.</li>
                  <li><strong>محاذاة كروت البريسيتات مع ستايل Movie Trailer:</strong> بطاقات سينمائية بإطار أصفر دائري ونقطة مؤشر صفراء وأيقونة متطابقة بدقة.</li>
                  <li><strong>توحيد كافة النوافذ والاستوديوهات الفرعية:</strong> تطبيق النمط الداكن المريح على نافذة الإعدادات، سجل الاستهلاك، استوديو البودكاست الثنائي، وبروفايل المخرج.</li>
                  <li><strong>أرشفة خماسية مستقلة وقابلة للتراجع (v1.0.0, v1.0.1-beta, v2.0.0, v2.0.1, v2.1.0):</strong> عزل كل إصدار في مجلد منفصل تماماً في Google Drive وعبر وسوم Git Tags لضمان إمكانية الرجوع الفوري لأي إصدار سابق عند الحاجة.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Version 2.0.0 Entry */}
          <div className="border-3 border-bauhaus-black bg-[#262626] p-4 shadow-sm text-[#f5f5f4]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#383838] pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-yellow-400 text-black font-mono font-black text-xs border border-black rounded-xs">
                  v2.0.0
                </span>
                <span className="font-black text-sm text-yellow-400">
                  الإصدار الرئيسي المعتمد (Major Release v2.0 — Cinema Production Edition)
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#a8a29e] font-mono">2026-11-21</span>
            </div>

            <div className="space-y-3 leading-relaxed">
              <div>
                <h4 className="font-black text-xs text-yellow-400 uppercase mb-1 flex items-center gap-1">
                  <span>🌟</span>
                  <span>المميزات الكبرى المعتمدة:</span>
                </h4>
                <ul className="list-disc list-inside space-y-1 text-[#e5e5e5] font-semibold pr-1">
                  <li><strong>القضاء التام على الجليتش:</strong> خوارزمية ذكية متقدمة تقص ارتداد EOS Vocoder الشاذ وتنهي الصوت بهدوء غرفة طبيعي (15–44 amplitude).</li>
                  <li><strong>التوليد المتوازي السريع (300% تسريع):</strong> معالجة 4 مقاطع دفعة واحدة للمقاطع الطويلة والوقفات الدرامية.</li>
                  <li><strong>مشغل المقارنة المزدوج (A/B Comparison):</strong> حفظ الصوت السابق للمقارنة السمعية الفورية بنقرة واحدة وتنزيل أي من النسختين.</li>
                  <li><strong>مساعد التشكيل مع التراجع الذكي:</strong> تشكيل فصيح دقيق مع الحفاظ الصارم على وسوم الإلقاء وزر تراجع بنقرة واحدة.</li>
                  <li><strong>إصلاح وتحديث اختيار الأصوات:</strong> بطاقات تفاعلية فورية الاستجابة بالنقر المباشر وشارة توضيح الصوت النشط.</li>
                  <li><strong>جاهزية الاستضافة السحابية 24/7:</strong> دعم المنافذ الديناميكية <code>$PORT</code> وملفات <code>render.yaml</code> و <code>Dockerfile</code> لتشغيل الاستوديو على الإنترنت طوال الوقت من أي جوال أو لابتوب.</li>
                  <li><strong>أرشفة ثلاثية مستقلة:</strong> تثبيت v1.0.0 و v1.0.1-beta و v2.0.0 بشكل منفصل تماماً في GitHub وGoogle Drive.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Version 1.0.1-beta Entry */}
          <div className="border-3 border-bauhaus-black bg-[#262626] p-4 shadow-sm text-[#f5f5f4]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#383838] pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-black text-yellow-400 font-mono font-black text-xs border border-yellow-400 rounded-xs">
                  v1.0.1-beta
                </span>
                <span className="font-black text-sm text-yellow-400">
                  إصدار المعالجة الصوتية النقية ومنع الروبوتية والتزامن (Natural Voice & Anti-Glitch Release)
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#a8a29e] font-mono">2026-11-21</span>
            </div>

            <div className="space-y-3 leading-relaxed">
              <div>
                <h4 className="font-black text-xs text-yellow-400 uppercase mb-1 flex items-center gap-1">
                  <span>🛠️</span>
                  <span>الإصلاحات والتحسينات الجذرية:</span>
                </h4>
                <ul className="list-disc list-inside space-y-1 text-[#e5e5e5] font-semibold pr-1">
                  <li><strong>إلغاء تشوهات الروبوتية:</strong> إلغاء معالجة Pitch Shifting في FFmpeg وضبط الأساس على <code>pitch: 0</code> لمنع تشويه رنين الحنجرة البشري.</li>
                  <li><strong>تمرير صوتي مباشر 100% (Direct Pass-through):</strong> إرسال الصوت العصبي النقي 24kHz مباشرة من Gemini API دون أي معالجات مشوّهة عند استخدام الإعدادات القياسية.</li>
                  <li><strong>تنقية الأوامر التوجيهية:</strong> استبدال التوجيهات الحادة والمبالغ فيها بتوجيهات نبرة إنسانية رخيمة وطبيعية وسينمائية متوازنة.</li>
                  <li><strong>منع طقطقة الفواصل (De-Clicking):</strong> دمج مقاطع الصوت والوقفات بمايكرو-تلاشي انسيابي وصمت تنفسي طبيعي (65ms Organic Gap).</li>
                  <li><strong>التناغم الصوتي التكيفي:</strong> حماية الأصوات النسائية والخفيفة من فرض نبرات الباريتون العميقة تلقائياً.</li>
                  <li><strong>تطهير التخزين المؤقت للمتصفح:</strong> فحص تلقائي لـ localStorage وتصحيح قيم الـ pitch القديمة لمنع عودة الصوت الآلي.</li>
                  <li><strong>حفظ النسخة السابقة v1.0.0:</strong> توثيق وتثبيت الإصدار v1.0.0 بشكل مستقل ودائم في كل من GitHub وGoogle Drive.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Version 1.0.0 Entry */}
          <div className="border-3 border-bauhaus-black bg-[#262626] p-4 shadow-sm text-[#f5f5f4]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#383838] pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-black text-yellow-400 font-mono font-black text-xs border border-yellow-400 rounded-xs">
                  v1.0.0
                </span>
                <span className="font-black text-sm text-yellow-400">
                  الإصدار الأساسي المعتمد (Base Release v1.0)
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#a8a29e] font-mono">2026-11-19</span>
            </div>

            <div className="space-y-3 leading-relaxed">
              <div>
                <h4 className="font-black text-xs text-yellow-400 uppercase mb-1 flex items-center gap-1">
                  <span>🚀</span>
                  <span>أبرز المميزات المعتمدة في هذا الإصدار:</span>
                </h4>
                <ul className="list-disc list-inside space-y-1 text-[#e5e5e5] font-medium text-[11px]">
                  <li><strong>محرك صوتي متطور:</strong> اعتماد Gemini 2.5 Flash للتحليل الدرامي و Gemini 3.8 Flash Lite TTS للصوت عالي السرعة بأقل استهلاك.</li>
                  <li><strong>وسوم الإلقاء السريع:</strong> شريط وسوم تفاعلي + نافذة الدليل الشامل لكافة وسوم الوقفات والمشاعر والتنفس والبودكاست مع عزل إخراجي تام.</li>
                  <li><strong>نماذج تجريبية دائمة:</strong> نموذج وسوم الإلقاء السريع السينمائي + نموذج بودكاست ثنائي تفاعلي جاهزين للتجربة والمحاكاة.</li>
                  <li><strong>إدارة البريسيتات:</strong> تخصيص العناوين والوصف والألوان الستة والأيقونات الهندسية مع خيارات التحديث المباشر أو الحفظ كنسخة جديدة.</li>
                  <li><strong>مزامنة Google AI Studio:</strong> مطابقة شاشة الصرف `Monthly spend cap: $3.23 / $4.00`، زر ضبط يدوي، وزر تصفير العداد لبدء دورة جديدة.</li>
                  <li><strong>سجل هيستوري مع التصدير:</strong> تتبع كافة الطلبات التوليدية وتصديرها بنقرة واحدة إلى ملف CSV (Excel مع دعم العربية) و JSON.</li>
                  <li><strong>حفظ كـ Plugin ورفع GitHub:</strong> تم تغليف المشروع كـ Plugin رسمي ورفعه على مستودع GitHub.</li>
                </ul>
              </div>

              <div>
                <h4 className="font-black text-xs text-yellow-400 uppercase mb-1 flex items-center gap-1">
                  <span>🔧</span>
                  <span>المعالجات الهندسية والصوتية:</span>
                </h4>
                <ul className="list-disc list-inside space-y-1 text-[#a8a29e] font-medium text-[11px]">
                  <li><strong>القضاء على الـ Vocoder Glitch:</strong> إزالة طفرات التقطيع الرقمية في نهاية الصوت وتطبيق خفوت تدريجي (Cosine Fade-Out) وبطانة صمت رقمي.</li>
                  <li><strong>تصحيح احتساب التكلفة:</strong> مطابقة المعادلة مع تسعيرة Audio Output Tokens الرسمية ($20.00 / 1M توكن) ليتطابق العداد مع الفاتورة الحقيقية.</li>
                  <li><strong>توازن الواجهة (Bauhaus):</strong> تنظيم كامل لعناصر الترويسة وشريط الوسوم والمحرر باتجاه RTL محكم.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Roadmap Card */}
          <div className="border-2 border-[#383838] bg-[#222222] p-3 text-[#a8a29e]">
            <h4 className="font-black text-xs text-yellow-400 uppercase mb-1 flex items-center gap-1">
              <span>📅</span>
              <span>خطة الإصدارات والتطويرات القادمة (Roadmap):</span>
            </h4>
            <p className="text-[11px] font-medium leading-relaxed">
              الإصدارات القادمة (v1.1.0+) ستتضمن دعم قوالب البودكاست لأكثر من متحدثين، وتوليد الفيديو المباشر 9:16 مع كابشن عربي تلقائي، وسيتم استئذانك ومشاورتك دائماً قبل اعتماد أي تعديل!
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="pt-3 mt-3 border-t-4 border-bauhaus-black flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-bold text-[#a8a29e]">
            <span>النسخة الحالية:</span>
            <span className="px-2 py-0.5 bg-black text-yellow-400 font-mono font-black border border-yellow-400">v1.0.0</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs cursor-pointer transition-all border-2 border-black"
          >
            إغلاق السجل ✕
          </button>
        </div>

      </div>
    </div>
  );
};
