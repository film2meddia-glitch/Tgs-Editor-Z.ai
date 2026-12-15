import React, { useState } from 'react';
import { 
  Layers, 
  Sparkles, 
  Bot, 
  Plus, 
  Box, 
  Sun, 
  Eye, 
  EyeOff, 
  Lock, 
  Unlock, 
  Trash2, 
  Copy, 
  FolderOpen, 
  Save, 
  RotateCcw, 
  Send,
  Zap,
  Check
} from 'lucide-react';
import { 
  Studio3DScene, 
  Studio3DObject, 
  Studio3DObjectType,
  Studio3DBoxObject,
  Studio3DButterflyObject,
  Studio3DParticleObject,
  Studio3DLightObject 
} from '../../types/studio3d';
import { STUDIO_3D_TEMPLATES } from '../../utils/studio3d/templates';
import { generateSceneFromPrompt } from '../../utils/studio3d/aiGenerator';

interface Studio3DSidebarProps {
  lang: 'fa' | 'en';
  scene: Studio3DScene;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  onAddObject: (type: Studio3DObjectType) => void;
  onUpdateObject: (updated: Studio3DObject) => void;
  onDeleteObject: (id: string) => void;
  onApplyTemplate: (templateScene: Studio3DScene) => void;
  onApplyAiScene: (aiScene: Studio3DScene) => void;
}

export const Studio3DSidebar: React.FC<Studio3DSidebarProps> = ({
  lang,
  scene,
  selectedObjectId,
  onSelectObject,
  onAddObject,
  onUpdateObject,
  onDeleteObject,
  onApplyTemplate,
  onApplyAiScene,
}) => {
  const [activeTab, setActiveTab] = useState<'objects' | 'templates' | 'ai'>('objects');
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);

  const isFa = lang === 'fa';

  const handleRunAi = () => {
    if (!aiPrompt.trim()) return;
    setIsGenerating(true);
    setTimeout(() => {
      const generated = generateSceneFromPrompt(aiPrompt);
      onApplyAiScene(generated);
      setIsGenerating(false);
    }, 400);
  };

  const samplePrompts = isFa ? [
    'یک جعبه طلایی متالیک با روبان قرمز و ۱۲ پروانه آبی درخشان',
    'جعبه مخملی صورتی با قلب‌های معلق عاشقانه و نور ملایم',
    'جعبه کادو جشن با انفجار کاغذهای رنگی و ستاره‌ها',
    'جعبه بلورین یخی با رقص دانه‌های برف زمستانی',
    'مکعب سیاه سایبرپانک با صاعقه و جرقه‌های نئونی آبی',
  ] : [
    'Golden metallic gift box with 12 glowing blue butterflies',
    'Pink velvet box with floating romantic hearts',
    'Celebration party gift box bursting with colorful confetti',
    'Frosted crystal ice box with dancing winter snowflakes',
    'Cyberpunk obsidian cube with glowing cyan lightning',
  ];

  const getObjectIcon = (type: Studio3DObjectType) => {
    switch (type) {
      case 'box':
        return <Box className="w-3.5 h-3.5 text-amber-400" />;
      case 'butterfly':
        return <span className="text-xs">🦋</span>;
      case 'particles':
        return <Sparkles className="w-3.5 h-3.5 text-yellow-400" />;
      case 'light':
        return <Sun className="w-3.5 h-3.5 text-yellow-300" />;
      default:
        return <Layers className="w-3.5 h-3.5 text-cyan-400" />;
    }
  };

  return (
    <div id="studio3d-left-sidebar" className="w-72 bg-slate-900 border-r border-slate-800 flex flex-col h-full text-xs text-slate-200 shrink-0 select-none">
      {/* Navigation Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 p-1.5 gap-1 shrink-0">
        <button
          onClick={() => setActiveTab('objects')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md font-medium transition ${
            activeTab === 'objects'
              ? 'bg-slate-800 text-cyan-400 shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-850'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{isFa ? 'اشیاء' : 'Objects'}</span>
        </button>

        <button
          onClick={() => setActiveTab('templates')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md font-medium transition ${
            activeTab === 'templates'
              ? 'bg-slate-800 text-amber-400 shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-850'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isFa ? 'قالب‌ها' : 'Presets'}</span>
        </button>

        <button
          onClick={() => setActiveTab('ai')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md font-medium transition ${
            activeTab === 'ai'
              ? 'bg-slate-800 text-purple-400 shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-850'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>{isFa ? 'هوش مصنوعی' : 'AI Studio'}</span>
        </button>
      </div>

      {/* TAB CONTENT */}
      <div className="flex-1 overflow-y-auto p-2.5">
        
        {/* 1. OBJECTS HIERARCHY */}
        {activeTab === 'objects' && (
          <div className="flex flex-col gap-2">
            {/* Add Object Button & Dropdown */}
            <div className="relative">
              <button
                id="btn-add-3d-object"
                onClick={() => setShowAddMenu(!showAddMenu)}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 font-medium transition shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{isFa ? 'افزودن شیء سه‌بعدی جدید' : 'Add 3D Object'}</span>
              </button>

              {showAddMenu && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-slate-950 border border-slate-800 rounded-lg shadow-xl p-1.5 z-30 flex flex-col gap-1">
                  <button
                    onClick={() => {
                      onAddObject('box');
                      setShowAddMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 text-left transition"
                  >
                    <Box className="w-4 h-4 text-amber-400" />
                    <span>{isFa ? '🎁 جعبه کادو (Gift Box)' : '🎁 3D Gift Box'}</span>
                  </button>
                  <button
                    onClick={() => {
                      onAddObject('butterfly');
                      setShowAddMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 text-left transition"
                  >
                    <span className="text-base">🦋</span>
                    <span>{isFa ? '🦋 دسته پروانه‌ها (Butterflies)' : '🦋 Flying Butterflies'}</span>
                  </button>
                  <button
                    onClick={() => {
                      onAddObject('particles');
                      setShowAddMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 text-left transition"
                  >
                    <Sparkles className="w-4 h-4 text-yellow-400" />
                    <span>{isFa ? '✨ ذرات نور و جرقه (Particles)' : '✨ Particles & Sparkles'}</span>
                  </button>
                  <button
                    onClick={() => {
                      onAddObject('light');
                      setShowAddMenu(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 text-left transition"
                  >
                    <Sun className="w-4 h-4 text-yellow-300" />
                    <span>{isFa ? '💡 نور و درخشش (Glow Light)' : '💡 Point Light / Glow'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Objects List */}
            <div className="flex flex-col gap-1 mt-1">
              <span className="text-[10px] uppercase font-mono text-slate-500 px-1">
                {isFa ? 'لایه‌های سه‌بعدی صحنه' : 'Scene Hierarchy'} ({scene.objects.length})
              </span>

              {scene.objects.map((obj) => {
                const isSelected = obj.id === selectedObjectId;
                return (
                  <div
                    key={obj.id}
                    onClick={() => onSelectObject(obj.id)}
                    className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border transition ${
                      isSelected
                        ? 'bg-slate-800 border-cyan-500/60 shadow-sm'
                        : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-800/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {getObjectIcon(obj.type)}
                      <span className={`truncate font-medium ${isSelected ? 'text-cyan-300' : 'text-slate-300'}`}>
                        {obj.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {/* Visibility toggle */}
                      <button
                        onClick={() => onUpdateObject({ ...obj, visible: !obj.visible })}
                        className="p-1 text-slate-400 hover:text-white rounded"
                        title={obj.visible ? (isFa ? 'پنهان کردن' : 'Hide') : (isFa ? 'نمایش' : 'Show')}
                      >
                        {obj.visible ? <Eye className="w-3.5 h-3.5 text-slate-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-600" />}
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => onDeleteObject(obj.id)}
                        className="p-1 text-slate-400 hover:text-rose-400 rounded"
                        title={isFa ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. TEMPLATES LIBRARY */}
        {activeTab === 'templates' && (
          <div className="flex flex-col gap-2.5">
            <div className="text-[11px] text-slate-400 bg-slate-950/50 p-2 rounded border border-slate-800">
              {isFa 
                ? 'قالب‌های سه‌بعدی آماده و انیمیت‌شده تلگرام. با یک کلیک بارگذاری کنید:' 
                : 'Ready-made 3D animated Telegram sticker templates. Click to apply:'}
            </div>

            <div className="flex flex-col gap-2">
              {STUDIO_3D_TEMPLATES.map((tmpl) => (
                <div
                  key={tmpl.id}
                  onClick={() => onApplyTemplate(tmpl.scene)}
                  className="p-2.5 bg-slate-950/70 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 rounded-lg cursor-pointer transition group flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl group-hover:scale-110 transition-transform">{tmpl.icon}</span>
                    <span className="font-semibold text-slate-200 group-hover:text-amber-300">
                      {isFa ? tmpl.nameFa : tmpl.nameEn}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {isFa ? tmpl.descFa : tmpl.descEn}
                  </p>
                  <div className="flex items-center gap-1 mt-0.5">
                    {tmpl.tags.map((tag) => (
                      <span key={tag} className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. AI GENERATOR */}
        {activeTab === 'ai' && (
          <div className="flex flex-col gap-3">
            <div className="p-2.5 rounded-lg bg-gradient-to-br from-purple-950/40 to-slate-900 border border-purple-800/40">
              <span className="font-semibold text-purple-300 flex items-center gap-1.5 text-xs mb-1">
                <Bot className="w-4 h-4 text-purple-400" />
                <span>{isFa ? 'تولید هوشمند صحنه با دستور متنی' : 'AI Prompt Generator'}</span>
              </span>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isFa
                  ? 'انیمیشن دلخواه خود را بنویسید؛ هوش مصنوعی ساختار سه‌بعدی، جعبه، پروانه‌ها و افکت‌های نوری را خودکار تنظیم می‌کند.'
                  : 'Type what you want; AI will configure 3D box, butterflies, particles, lighting, and timeline.'}
              </p>
            </div>

            {/* Prompt Textarea */}
            <div className="flex flex-col gap-1.5">
              <textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={isFa ? 'مثال: یک جعبه طلایی بساز که باز شود و ۱۵ پروانه آبی از آن بیرون بیایند...' : 'E.g. A gold gift box opening with 15 blue glowing butterflies...'}
                className="w-full h-24 bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-purple-500 resize-none leading-relaxed"
              />

              <button
                id="btn-run-ai-generator"
                disabled={isGenerating || !aiPrompt.trim()}
                onClick={handleRunAi}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-semibold shadow-md shadow-purple-600/30 transition"
              >
                {isGenerating ? (
                  <>
                    <Zap className="w-4 h-4 animate-spin text-purple-200" />
                    <span>{isFa ? 'در حال طراحی صحنه...' : 'Generating Scene...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-purple-200" />
                    <span>{isFa ? 'تولید انیمیشن سه‌بعدی' : 'Generate 3D Animation'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Sample Prompts */}
            <div className="flex flex-col gap-1.5 mt-2">
              <span className="text-[10px] uppercase font-mono text-slate-500">
                {isFa ? 'نمونه دستورات آماده:' : 'Sample Prompts:'}
              </span>
              {samplePrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => setAiPrompt(p)}
                  className="text-left text-[11px] p-2 rounded bg-slate-950/50 hover:bg-slate-800 border border-slate-800/80 text-slate-300 hover:text-purple-300 transition"
                >
                  "{p}"
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
