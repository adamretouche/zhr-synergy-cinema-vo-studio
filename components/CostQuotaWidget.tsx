/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { UsageStats } from '../types';

interface CostQuotaWidgetProps {
  stats: UsageStats;
  onSwitchMode: (newMode: 'FREE' | 'PAID') => void;
  onUpdateBudget: (newBudget: number) => void;
  isPlatformKeyActive: boolean;
  apiConnected?: boolean;
  isSpendCap?: boolean;
  onOpenApiConfig?: () => void;
  onOpenHistory?: () => void;
  onResetStats?: () => void;
  theme?: 'dark' | 'light';
  uiStyle?: 'modern' | 'classic';
}

const AI_STUDIO_SPEND_URL = "https://aistudio.google.com/spend?project=gen-lang-client-0434725851";

export const CostQuotaWidget: React.FC<CostQuotaWidgetProps> = ({
  stats,
  onSwitchMode,
  onUpdateBudget,
  isPlatformKeyActive,
  apiConnected = false,
  isSpendCap = false,
  onOpenApiConfig,
  onOpenHistory,
  onResetStats,
  theme = 'dark',
  uiStyle = 'classic',
}) => {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [tempBudget, setTempBudget] = useState(String(stats.budgetUSD || 4.0));

  const isDark = theme === 'dark';
  const budget = stats.budgetUSD || 4.0;
  const percentUsed = Math.min(100, Math.round((stats.totalCostUSD / budget) * 100));

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs font-mono select-none transition-colors border-b-2 ${
        isDark
          ? 'bg-[#0a0a0a] text-white border-yellow-500/30'
          : 'bg-white text-black border-black'
      }`}
    >
      {/* Left: Tier Indicator & Mode Switch & Direct AI Studio Spend Link */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Tier Indicator */}
        <div
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded border ${
            isDark ? 'bg-[#141414] border-white/20 text-white' : 'bg-gray-100 border-black text-black'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${stats.mode === 'FREE' ? 'bg-yellow-400' : 'bg-yellow-400'}`} />
          <span className="font-bold text-[10px] tracking-wide">
            {stats.mode === 'FREE' ? 'FREE TIER' : 'PAID TIER'}
          </span>
        </div>

        {/* Mode Switch Button */}
        <button
          onClick={() => {
            const nextMode = stats.mode === 'FREE' ? 'PAID' : 'FREE';
            if (nextMode === 'PAID') {
              if (window.confirm("⚠️ تنبيه: هل ترغب في تفعيل وضع الاحتساب المدفوع؟\n\nيتم احتساب التكلفة بأقل تسعيرة رسمية عبر نموذج Gemini 2.5 Flash TTS.")) {
                onSwitchMode('PAID');
              }
            } else {
              onSwitchMode('FREE');
            }
          }}
          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors cursor-pointer border ${
            isDark
              ? 'bg-[#181818] border-white/10 hover:border-yellow-400 text-gray-200'
              : 'bg-white border-black hover:bg-yellow-100 text-black'
          }`}
          title="التبديل بين المسار المجاني والمدفوع"
        >
          {stats.mode === 'FREE' ? 'تبديل للمدفوع ⇄' : 'تبديل للمجاني ⇄'}
        </button>

        {/* AI Studio Spend Link */}
        <a
          href={AI_STUDIO_SPEND_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={`px-2 py-0.5 rounded text-[10px] font-black uppercase flex items-center gap-1 cursor-pointer transition-all border ${
            isDark
              ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
              : 'bg-black text-yellow-400 border-black hover:bg-gray-800'
          }`}
          title="فتح صفحة سقف المصروفات والصرف الفعلي في Google AI Studio"
        >
          <span>🔗 AI Studio Spend</span>
          <span>↗</span>
        </a>

        {isSpendCap ? (
          <div className="flex items-center gap-1.5">
            <a
              href={AI_STUDIO_SPEND_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-red-600 hover:bg-red-500 text-white flex items-center gap-1 shadow-sm transition-all border border-red-400 animate-pulse cursor-pointer"
              title="اضغط لفتح صفحة سقف المصروفات في Google AI Studio ورفعه فورياً"
            >
              <span>⚠️</span>
              <span>سقف الصرف مكتمل ($) — ارفعه من هنا ↗</span>
            </a>
          </div>
        ) : apiConnected ? (
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 border ${
              isDark
                ? 'bg-yellow-400/10 border-yellow-500/40 text-yellow-400'
                : 'bg-yellow-50 border-black text-black'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
            ✓ متصل بـ Gemini Cloud API
          </span>
        ) : (
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 border ${
              isDark
                ? 'bg-[#181818] border-white/20 text-gray-300'
                : 'bg-gray-100 border-black text-black'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
            ⚡ نمط الاستوديو الاحتياطي (24kHz مجاني)
          </span>
        )}
      </div>

      {/* Right: Metrics & Budget Meter */}
      <div className="flex flex-wrap items-center gap-3 text-[11px]">
        {/* Requests Count */}
        <div className="flex items-center gap-1">
          <span className={isDark ? 'text-gray-400 font-semibold' : 'text-gray-600 font-semibold'}>طلبات:</span>
          <span className={`font-bold ${isDark ? 'text-white' : 'text-black'}`}>{stats.requestCount}</span>
        </div>

        {/* Audio Duration */}
        <div className="flex items-center gap-1">
          <span className={isDark ? 'text-gray-400 font-semibold' : 'text-gray-600 font-semibold'}>صوت:</span>
          <span className={`font-bold ${isDark ? 'text-white' : 'text-black'}`}>{stats.totalSeconds.toFixed(1)} ث</span>
        </div>

        {/* Tokens Count */}
        <div className="flex items-center gap-1">
          <span className={isDark ? 'text-gray-400 font-semibold' : 'text-gray-600 font-semibold'}>توكن:</span>
          <span className={`font-bold ${isDark ? 'text-yellow-400' : 'text-black'}`}>{stats.totalTokens.toLocaleString()}</span>
        </div>

        {/* Spend / Budget Pill */}
        <div
          onClick={onOpenHistory}
          className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded border cursor-pointer transition-all ${
            isDark
              ? 'bg-[#141414] border-yellow-500/40 text-white hover:border-yellow-400'
              : 'bg-yellow-50 border-black text-black hover:bg-yellow-100'
          }`}
          title="اضغط لعرض وتصدير سجل الطلبات الكامل"
        >
          <span className="font-bold text-yellow-400">💰</span>
          <span className="font-bold font-mono">
            ${stats.totalCostUSD >= 1 ? stats.totalCostUSD.toFixed(2) : stats.totalCostUSD.toFixed(4)}
          </span>
          <span className={isDark ? 'text-gray-500' : 'text-gray-600'}>/</span>
          <span className="font-bold text-yellow-400">${budget.toFixed(2)}</span>
          <span className={`text-[10px] px-1 rounded font-bold ${
            percentUsed >= 90 ? 'bg-red-600 text-white' : isDark ? 'bg-black text-yellow-400' : 'bg-black text-white'
          }`}>
            {percentUsed}%
          </span>
        </div>

        {/* Action Buttons: Adjust / Reset / History */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenHistory}
            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer ${
              isDark
                ? 'bg-yellow-400 border-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-yellow-400 border-black text-black hover:bg-yellow-300'
            }`}
            title="تعديل الميزانية وسقف المصروفات"
          >
            ✏️ ضبط
          </button>
          {onResetStats && (
            <button
              type="button"
              onClick={onResetStats}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                isDark
                  ? 'bg-[#181818] border-white/20 text-gray-300 hover:text-white hover:bg-red-950'
                  : 'bg-white border-black text-black hover:bg-red-100'
              }`}
              title="تصفير العداد"
            >
              🔄
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
