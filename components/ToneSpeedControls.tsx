/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';

export interface ToneSpeedValues {
  pitch: number;
  speed: number;
  intensity: number;
  voiceStyle: string;
}

interface ToneSpeedControlsProps {
  values: ToneSpeedValues;
  onChange: (updated: ToneSpeedValues) => void;
  isDark?: boolean;
  defaultIntensity?: number;
  defaultStyle?: string;
}

const SPEED_PRESETS = [
  { val: 0.70, label: '0.70x (بطيء درامي)' },
  { val: 0.85, label: '0.85x (تأني ملحمي)' },
  { val: 1.00, label: '1.00x (طبيعي)' },
  { val: 1.15, label: '1.15x (حماسي)' },
  { val: 1.30, label: '1.30x (إعلان خاطف)' },
];

/**
 * Shared Tone & Speed control panel matching ConfigurationModal styling.
 */
export const ToneSpeedControls: React.FC<ToneSpeedControlsProps> = ({
  values,
  onChange,
  isDark = true,
  defaultIntensity = 50,
  defaultStyle = 'Natural',
}) => {
  const update = <K extends keyof ToneSpeedValues>(key: K, val: ToneSpeedValues[K]) => {
    onChange({ ...values, [key]: val });
  };

  return (
    <div
      className={`border-2 border-bauhaus-black p-3 space-y-3 ${
        isDark ? 'bg-[#181818] text-white' : 'bg-[#262626] text-[#f5f5f4]'
      }`}
    >
      <h4 className="text-xs font-black uppercase tracking-wider pb-1.5 border-b text-yellow-400 border-[#383838]">
        🎛️ ضبط النبرة والسرعة (Tone &amp; Speed)
      </h4>

      {/* Pitch Slider */}
      <div>
        <div className="flex flex-wrap justify-between items-center gap-1 mb-1.5">
          <label className="text-xs font-bold flex items-center gap-1.5">
            <span>Pitch / طبقة الصوت</span>
            <span className="text-[10px] text-gray-400">(الافتراضي: 0)</span>
          </label>
          <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-yellow-400 text-black">
            {values.pitch}
          </span>
        </div>
        <input
          type="range"
          min="-20"
          max="20"
          step="1"
          className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-yellow-400 bg-[#101010]"
          value={values.pitch}
          onChange={(e) => update('pitch', parseInt(e.target.value, 10))}
        />
      </div>

      {/* Speaking Speed Slider + Quick Presets */}
      <div>
        <div className="flex flex-wrap justify-between items-center gap-1 mb-1.5">
          <label className="text-xs font-bold flex items-center gap-1.5">
            <span>Speaking Speed / سرعة الإلقاء</span>
            <span className="text-[10px] text-gray-400">(الافتراضي: 1.00x)</span>
          </label>
          <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-yellow-400 text-black">
            {values.speed.toFixed(2)}x
          </span>
        </div>
        <input
          type="range"
          min="0.5"
          max="2.0"
          step="0.05"
          className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-yellow-400 bg-[#101010]"
          value={values.speed}
          onChange={(e) => update('speed', parseFloat(e.target.value))}
        />
        <div className="flex justify-between text-[10px] font-bold mt-1 text-gray-400">
          <span>0.5x (بطيء جداً)</span>
          <span>1.0x (طبيعي)</span>
          <span>2.0x (سريع جداً)</span>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-2">
          {SPEED_PRESETS.map((p) => {
            const isCurrent = Math.abs(values.speed - p.val) < 0.02;
            return (
              <button
                key={p.val}
                type="button"
                onClick={() => update('speed', p.val)}
                className={`px-2 py-0.5 text-[10px] font-bold rounded border transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                    : 'bg-[#121212] border-white/20 text-gray-200 hover:border-yellow-400'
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
        <div className="flex flex-wrap justify-between items-center gap-1 mb-1.5">
          <label className="text-xs font-bold flex items-center gap-1.5">
            <span>Intensity / الشدة والحماس</span>
            <span className="text-[10px] text-gray-400">(الافتراضي: {defaultIntensity}%)</span>
          </label>
          <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-yellow-400 text-black">
            {values.intensity}%
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-yellow-400 bg-[#101010]"
          value={values.intensity}
          onChange={(e) => update('intensity', parseInt(e.target.value, 10))}
        />
      </div>

      {/* Overall Voice Style */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
          <label className="text-xs font-bold">Overall Voice Style / النمط العام</label>
          <span className="text-[10px] text-gray-400">(الافتراضي: {defaultStyle})</span>
        </div>
        <select
          className="w-full p-2 rounded border-2 border-amber-400/55 hover:border-yellow-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/35 font-bold text-xs outline-none cursor-pointer bg-[#121212] text-white"
          value={values.voiceStyle}
          onChange={(e) => update('voiceStyle', e.target.value)}
        >
          <option value="natural" className="bg-[#181818] text-[#f5f5f4]">
            Natural (طبيعي بشري)
          </option>
          <option value="cinematic" className="bg-[#181818] text-[#f5f5f4]">
            Cinematic (سينمائي ملحمي)
          </option>
          <option value="dramatic" className="bg-[#181818] text-[#f5f5f4]">
            Dramatic (درامي معبّر)
          </option>
          <option value="documentary" className="bg-[#181818] text-[#f5f5f4]">
            Documentary (وثائقي رزين)
          </option>
          <option value="newscast" className="bg-[#181818] text-[#f5f5f4]">
            Newscast (إخباري واضح)
          </option>
        </select>
      </div>
    </div>
  );
};
