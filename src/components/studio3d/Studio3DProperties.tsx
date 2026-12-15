import React from 'react';
import { 
  Sliders, 
  Palette, 
  Box, 
  Sparkles, 
  Sun, 
  Move, 
  Rotate3d, 
  Maximize, 
  Eye, 
  Lock, 
  Trash2, 
  Copy, 
  Flame 
} from 'lucide-react';
import { 
  Studio3DScene, 
  Studio3DObject, 
  Studio3DBoxObject, 
  Studio3DButterflyObject, 
  Studio3DParticleObject, 
  Studio3DLightObject,
  MaterialType,
  ParticlePresetType 
} from '../../types/studio3d';

interface Studio3DPropertiesProps {
  lang: 'fa' | 'en';
  scene: Studio3DScene;
  selectedObjectId: string | null;
  onUpdateObject: (updated: Studio3DObject) => void;
  onDeleteObject: (id: string) => void;
  onDuplicateObject: (id: string) => void;
}

export const Studio3DProperties: React.FC<Studio3DPropertiesProps> = ({
  lang,
  scene,
  selectedObjectId,
  onUpdateObject,
  onDeleteObject,
  onDuplicateObject,
}) => {
  const isFa = lang === 'fa';
  const selectedObject = scene.objects.find((o) => o.id === selectedObjectId);

  if (!selectedObject) {
    return (
      <div className="w-72 bg-slate-900 border-l border-slate-800 p-4 flex flex-col items-center justify-center text-center text-slate-500 text-xs">
        <Sliders className="w-8 h-8 text-slate-600 mb-2" />
        <p className="font-medium text-slate-400">
          {isFa ? 'هیچ شیئی انتخاب نشده است' : 'No object selected'}
        </p>
        <p className="mt-1 text-slate-500 text-[11px]">
          {isFa ? 'برای تنظیم پارامترها، یک شیء را از لیست سمت چپ انتخاب کنید' : 'Select an object from the left panel to edit properties'}
        </p>
      </div>
    );
  }

  const updateField = (key: string, val: any) => {
    onUpdateObject({
      ...selectedObject,
      [key]: val,
    } as any);
  };

  const updateNested = (parent: 'position' | 'rotation' | 'scale', axis: 'x' | 'y' | 'z', val: number) => {
    onUpdateObject({
      ...selectedObject,
      [parent]: {
        ...selectedObject[parent],
        [axis]: val,
      },
    } as any);
  };

  return (
    <div id="studio3d-properties-panel" className="w-72 bg-slate-900 border-l border-slate-800 flex flex-col h-full text-xs text-slate-200 overflow-y-auto">
      {/* Header */}
      <div className="p-3 border-b border-slate-800 flex items-center justify-between bg-slate-950/50 shrink-0">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-slate-100">{selectedObject.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onDuplicateObject(selectedObject.id)}
            className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition"
            title={isFa ? 'کپی شیء' : 'Duplicate'}
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDeleteObject(selectedObject.id)}
            className="p-1 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded transition"
            title={isFa ? 'حذف شیء' : 'Delete'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3 flex flex-col gap-4">
        {/* Name input */}
        <div>
          <label className="text-[11px] text-slate-400 block mb-1">
            {isFa ? 'نام شیء' : 'Object Name'}
          </label>
          <input
            type="text"
            value={selectedObject.name}
            onChange={(e) => updateField('name', e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-slate-100 text-xs focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* 1. BOX SPECIFIC PROPERTIES */}
        {selectedObject.type === 'box' && (() => {
          const box = selectedObject as Studio3DBoxObject;
          return (
            <div className="flex flex-col gap-3 p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="font-semibold text-amber-400 flex items-center gap-1.5 text-[11px]">
                <Box className="w-3.5 h-3.5" />
                <span>{isFa ? 'ویژگی‌های جعبه سه‌بعدی' : '3D Box Settings'}</span>
              </span>

              {/* Lid Angle Slider */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300">{isFa ? 'زاویه باز شدن در' : 'Lid Open Angle'}</span>
                  <span className="text-amber-400 font-mono font-semibold">{box.lidAngle}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="135"
                  value={box.lidAngle ?? 105}
                  onChange={(e) => updateField('lidAngle', Number(e.target.value))}
                  className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Open Timing Frames */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">
                    {isFa ? 'شروع باز شدن' : 'Open Start Frame'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={scene.duration}
                    value={box.openStartFrame ?? 30}
                    onChange={(e) => updateField('openStartFrame', Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">
                    {isFa ? 'پایان باز شدن' : 'Open End Frame'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={scene.duration}
                    value={box.openEndFrame ?? 65}
                    onChange={(e) => updateField('openEndFrame', Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200"
                  />
                </div>
              </div>

              {/* Colors */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    {isFa ? 'رنگ بدنه جعبه' : 'Outer Box Color'}
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded border border-slate-700">
                    <input
                      type="color"
                      value={box.color || '#F59E0B'}
                      onChange={(e) => updateField('color', e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[10px] text-slate-300">{box.color}</span>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    {isFa ? 'رنگ داخل جعبه' : 'Inner Box Color'}
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded border border-slate-700">
                    <input
                      type="color"
                      value={box.innerColor || '#78350F'}
                      onChange={(e) => updateField('innerColor', e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[10px] text-slate-300">{box.innerColor}</span>
                  </div>
                </div>
              </div>

              {/* Ribbon Controls */}
              <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
                  <input
                    type="checkbox"
                    checked={box.ribbonEnabled !== false}
                    onChange={(e) => updateField('ribbonEnabled', e.target.checked)}
                    className="accent-cyan-500 rounded"
                  />
                  <span>{isFa ? 'روبان کادو (Ribbon)' : 'Gift Ribbon'}</span>
                </label>
                {box.ribbonEnabled !== false && (
                  <input
                    type="color"
                    value={box.ribbonColor || '#DC2626'}
                    onChange={(e) => updateField('ribbonColor', e.target.value)}
                    className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                  />
                )}
              </div>
            </div>
          );
        })()}

        {/* 2. BUTTERFLY SPECIFIC PROPERTIES */}
        {selectedObject.type === 'butterfly' && (() => {
          const butterfly = selectedObject as Studio3DButterflyObject;
          return (
            <div className="flex flex-col gap-3 p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="font-semibold text-sky-400 flex items-center gap-1.5 text-[11px]">
                <span>🦋</span>
                <span>{isFa ? 'تنظیمات پروانه‌های متحرک' : 'Butterflies Flight'}</span>
              </span>

              {/* Butterfly Count */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300">{isFa ? 'تعداد پروانه‌ها' : 'Butterfly Count'}</span>
                  <span className="text-sky-400 font-mono font-semibold">{butterfly.butterflyCount || 12}</span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="24"
                  value={butterfly.butterflyCount || 12}
                  onChange={(e) => updateField('butterflyCount', Number(e.target.value))}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Wing Flap Speed */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300">{isFa ? 'سرعت بال زدن' : 'Flap Speed'}</span>
                  <span className="text-sky-400 font-mono font-semibold">{butterfly.wingFlapSpeed || 16} Hz</span>
                </div>
                <input
                  type="range"
                  min="8"
                  max="30"
                  value={butterfly.wingFlapSpeed || 16}
                  onChange={(e) => updateField('wingFlapSpeed', Number(e.target.value))}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Randomness */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300">{isFa ? 'پراکندگی مسیر پرواز' : 'Flight Chaos / Spread'}</span>
                  <span className="text-sky-400 font-mono font-semibold">{Math.round((butterfly.randomness || 0.45) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={butterfly.randomness || 0.45}
                  onChange={(e) => updateField('randomness', Number(e.target.value))}
                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Colors */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    {isFa ? 'رنگ بال اصلی' : 'Primary Wing'}
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded border border-slate-700">
                    <input
                      type="color"
                      value={butterfly.wingColor || '#38BDF8'}
                      onChange={(e) => updateField('wingColor', e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[10px] text-slate-300">{butterfly.wingColor}</span>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    {isFa ? 'رنگ بال ثانویه' : 'Secondary Wing'}
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded border border-slate-700">
                    <input
                      type="color"
                      value={butterfly.wingSecondaryColor || '#C084FC'}
                      onChange={(e) => updateField('wingSecondaryColor', e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[10px] text-slate-300">{butterfly.wingSecondaryColor}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 3. PARTICLES SPECIFIC PROPERTIES */}
        {selectedObject.type === 'particles' && (() => {
          const particles = selectedObject as Studio3DParticleObject;
          return (
            <div className="flex flex-col gap-3 p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="font-semibold text-yellow-400 flex items-center gap-1.5 text-[11px]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isFa ? 'تنظیمات ذرات و افکت‌ها' : 'Particle Systems'}</span>
              </span>

              {/* Preset Selector */}
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">
                  {isFa ? 'نوع افکت ذرات' : 'Effect Preset'}
                </label>
                <select
                  value={particles.preset || 'sparkles'}
                  onChange={(e) => updateField('preset', e.target.value as ParticlePresetType)}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs focus:outline-none focus:border-yellow-500"
                >
                  <option value="sparkles">✨ Sparkles (جرقه‌های درخشان)</option>
                  <option value="confetti">🎊 Confetti (کاغذ رنگی جشن)</option>
                  <option value="hearts">💖 Floating Hearts (قلب‌های شناور)</option>
                  <option value="snow">❄️ Snow (دانه‌های برف زمستانی)</option>
                  <option value="stars">⭐ Magic Stars (ستاره‌های جادویی)</option>
                  <option value="dust">💨 Magic Dust (غبار نورانی)</option>
                </select>
              </div>

              {/* Particle Count */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300">{isFa ? 'تعداد ذرات' : 'Particle Count'}</span>
                  <span className="text-yellow-400 font-mono font-semibold">{particles.particleCount || 24}</span>
                </div>
                <input
                  type="range"
                  min="8"
                  max="48"
                  value={particles.particleCount || 24}
                  onChange={(e) => updateField('particleCount', Number(e.target.value))}
                  className="w-full accent-yellow-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Speed & Spread */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">
                    {isFa ? 'سرعت پرتاب' : 'Speed'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={particles.speed || 1.3}
                    onChange={(e) => updateField('speed', Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">
                    {isFa ? 'میزان پخش' : 'Spread'}
                  </label>
                  <input
                    type="number"
                    value={particles.spread || 50}
                    onChange={(e) => updateField('spread', Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200"
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {/* 4. LIGHT SPECIFIC PROPERTIES */}
        {selectedObject.type === 'light' && (() => {
          const light = selectedObject as Studio3DLightObject;
          return (
            <div className="flex flex-col gap-3 p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="font-semibold text-yellow-300 flex items-center gap-1.5 text-[11px]">
                <Sun className="w-3.5 h-3.5" />
                <span>{isFa ? 'تنظیمات نورپردازی' : 'Lighting Settings'}</span>
              </span>

              {/* Light Intensity */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300">{isFa ? 'شدت تابش نور' : 'Intensity'}</span>
                  <span className="text-yellow-400 font-mono font-semibold">{light.intensity || 1.5}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="4"
                  step="0.1"
                  value={light.intensity || 1.5}
                  onChange={(e) => updateField('intensity', Number(e.target.value))}
                  className="w-full accent-yellow-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Light Color */}
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">
                  {isFa ? 'رنگ نور' : 'Light Color'}
                </label>
                <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded border border-slate-700">
                  <input
                    type="color"
                    value={light.color || '#FDE047'}
                    onChange={(e) => updateField('color', e.target.value)}
                    className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <span className="font-mono text-[10px] text-slate-300">{light.color}</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 5. MATERIAL SETTINGS */}
        <div className="flex flex-col gap-2 p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
          <span className="font-semibold text-slate-300 flex items-center gap-1.5 text-[11px]">
            <Palette className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isFa ? 'جنس متریال و بافت' : 'Material Properties'}</span>
          </span>

          <div>
            <label className="text-[10px] text-slate-400 block mb-1">
              {isFa ? 'نوع جنس' : 'Material Preset'}
            </label>
            <select
              value={selectedObject.material || 'gold'}
              onChange={(e) => updateField('material', e.target.value as MaterialType)}
              className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
            >
              <option value="gold">🥇 Gold (طلای براق)</option>
              <option value="metal">⚙️ Metal (فلز نقره‌ای)</option>
              <option value="glossy">✨ Glossy (براق جلاخورده)</option>
              <option value="matte">📦 Matte (مات مخملی)</option>
              <option value="neon">⚡ Neon Glow (نئونی درخشان)</option>
              <option value="glass">💎 Glass (شیشه‌ای شفاف)</option>
              <option value="plastic">🎨 Plastic (پلاستیک رنگی)</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-400">{isFa ? 'خاصیت فلزی (Metallic)' : 'Metallic'}</span>
              <span className="text-cyan-400 font-mono text-[10px]">
                {Math.round((selectedObject.metallic ?? 0.8) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={selectedObject.metallic ?? 0.8}
              onChange={(e) => updateField('metallic', Number(e.target.value))}
              className="w-full accent-cyan-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-400">{isFa ? 'زبری (Roughness)' : 'Roughness'}</span>
              <span className="text-cyan-400 font-mono text-[10px]">
                {Math.round((selectedObject.roughness ?? 0.25) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={selectedObject.roughness ?? 0.25}
              onChange={(e) => updateField('roughness', Number(e.target.value))}
              className="w-full accent-cyan-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* 6. GENERAL TRANSFORM (Position, Rotation, Scale) */}
        <div className="flex flex-col gap-2.5 p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
          <span className="font-semibold text-slate-300 flex items-center gap-1.5 text-[11px]">
            <Move className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isFa ? 'موقعیت و ابعاد (Transform)' : 'Transform'}</span>
          </span>

          {/* Position */}
          <div>
            <span className="text-[10px] text-slate-400 block mb-1">Position (X, Y, Z)</span>
            <div className="grid grid-cols-3 gap-1">
              {(['x', 'y', 'z'] as const).map((axis) => (
                <div key={axis} className="flex items-center bg-slate-800 rounded px-1.5 py-0.5 border border-slate-700">
                  <span className="text-[10px] text-slate-500 uppercase mr-1">{axis}:</span>
                  <input
                    type="number"
                    value={Math.round(selectedObject.position[axis])}
                    onChange={(e) => updateNested('position', axis, Number(e.target.value))}
                    className="w-full bg-transparent text-xs font-mono text-slate-200 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Scale */}
          <div>
            <span className="text-[10px] text-slate-400 block mb-1">Scale (X, Y, Z)</span>
            <div className="grid grid-cols-3 gap-1">
              {(['x', 'y', 'z'] as const).map((axis) => (
                <div key={axis} className="flex items-center bg-slate-800 rounded px-1.5 py-0.5 border border-slate-700">
                  <span className="text-[10px] text-slate-500 uppercase mr-1">{axis}:</span>
                  <input
                    type="number"
                    step="0.1"
                    value={Number(selectedObject.scale[axis].toFixed(2))}
                    onChange={(e) => updateNested('scale', axis, Number(e.target.value))}
                    className="w-full bg-transparent text-xs font-mono text-slate-200 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
