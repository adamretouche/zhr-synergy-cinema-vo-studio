/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';

interface StudioLockScreenProps {
  onAuthenticated: (token: string) => void;
}

export const StudioLockScreen: React.FC<StudioLockScreenProps> = ({ onAuthenticated }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('يرجى إدخال كلمة المرور.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: password.trim() }),
      });

      const data = await resp.json();

      if (!resp.ok || !data.success) {
        setError(data.error || 'كلمة المرور غير صحيحة.');
        setIsShaking(true);
        setTimeout(() => setIsShaking(false), 500);
        return;
      }

      onAuthenticated(data.token);
    } catch (err: any) {
      setError(`خطأ في الاتصال بالخادم: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      dir="rtl" 
      className="min-h-screen w-full bg-[#0B0F17] text-[#f5f5f4] flex flex-col items-center justify-center p-4 selection:bg-yellow-400 selection:text-black font-sans relative overflow-hidden"
    >
      {/* Subtle Background Glow Elements */}
      <div className="absolute top-1/4 -right-20 w-96 h-96 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -left-20 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Lock Card */}
      <div 
        className={`w-full max-w-md bg-[#111827] border-4 border-[#1A1A1A] p-6 sm:p-8 shadow-hard rounded-2xl relative z-10 transition-transform ${
          isShaking ? 'animate-bounce' : ''
        }`}
      >
        {/* Studio Branding */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-yellow-400 border-3 border-black flex items-center justify-center shadow-hard-sm mb-3">
            <span className="text-3xl">🎙️</span>
          </div>

          <span className="bg-yellow-400 text-black px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border border-black mb-1.5 shadow-2xs">
            ZHR SYNERGY · CINEMA V.O · v{__APP_VERSION__}
          </span>

          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            استوديو سينيرجي السينمائي
          </h1>
          <p className="text-xs text-gray-400 font-bold mt-1">
            بوابة الدخول المحمية (Studio Gatekeeper)
          </p>
        </div>

        {/* Security Notice Banner */}
        <div className="bg-[#181818] border-2 border-yellow-500/30 rounded-xl p-3 mb-6 flex items-start gap-2.5">
          <span className="text-lg">🔒</span>
          <p className="text-xs text-gray-300 font-bold leading-relaxed">
            هذا الاستوديو محمي بنظام أمان مشفر لحماية مفاتيح الذكاء الاصطناعي وميزانية الاستهلاك السحابي. يرجى إدخال كلمة المرور للمتابعة.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-950/60 border-2 border-red-500 text-red-200 px-3.5 py-2.5 rounded-xl text-xs font-bold mb-4 flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-black text-gray-200 mb-1.5">
              كلمة مرور الاستوديو (Studio Password):
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أدخل كلمة المرور السرية..."
                autoFocus
                disabled={loading}
                className="w-full bg-[#181818] border-2 border-[#2c3038] text-white p-3 rounded-xl text-sm font-mono tracking-wider focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 transition-all pl-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-yellow-400 text-xs font-bold cursor-pointer transition-colors"
                title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                {showPassword ? '🙈 إخفاء' : '👁️ عرض'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-yellow-400 hover:bg-yellow-300 active:translate-y-0.5 text-black font-black py-3 px-4 rounded-xl border-2 border-black shadow-hard-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>جاري التحقق من الصلاحيات...</span>
              </>
            ) : (
              <>
                <span>🔐 دخول الاستوديو</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-5 text-center">
          <p className="text-[10px] text-gray-500 font-bold">
            جلسة الدخول تبقى صالحة لمدة 30 يوماً على هذا الجهاز تلقائياً.
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-8 text-center text-gray-600 text-[10px] font-bold">
        <span>Synergy Cinema Voice-Over Studio © 2026 • جميع الحقوق محفوظة</span>
      </footer>
    </div>
  );
};
