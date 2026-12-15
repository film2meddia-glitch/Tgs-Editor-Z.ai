import React, { useState, useEffect, useRef } from 'react';
import { 
  Box, 
  ArrowLeft, 
  ArrowRight, 
  Download, 
  Save, 
  FolderOpen, 
  RotateCcw, 
  RotateCw, 
  Sparkles, 
  Bot, 
  Globe, 
  Plus, 
  Layers, 
  Play, 
  Pause, 
  HelpCircle 
} from 'lucide-react';
import { 
  Studio3DScene, 
  Studio3DObject, 
  Studio3DObjectType, 
  Studio3DBoxObject, 
  Studio3DButterflyObject, 
  Studio3DParticleObject, 
  Studio3DLightObject,
  Studio3DProject 
} from '../../types/studio3d';
import { STUDIO_3D_TEMPLATES } from '../../utils/studio3d/templates';
import { Studio3DCanvas } from './Studio3DCanvas';
import { Studio3DSidebar } from './Studio3DSidebar';
import { Studio3DProperties } from './Studio3DProperties';
import { Studio3DTimeline } from './Studio3DTimeline';
import { Studio3DExportModal } from './Studio3DExportModal';

interface Studio3DViewProps {
  lang: 'fa' | 'en';
  setLang: (lang: 'fa' | 'en') => void;
  onBackTo2DEditor: () => void;
  onImportInto2DEditor: (lottieData: any) => void;
}

export const Studio3DView: React.FC<Studio3DViewProps> = ({
  lang,
  setLang,
  onBackTo2DEditor,
  onImportInto2DEditor,
}) => {
  const isFa = lang === 'fa';

  // Load default template (Magic Butterfly Box)
  const [scene, setScene] = useState<Studio3DScene>(() => {
    const defaultTemplate = STUDIO_3D_TEMPLATES[0];
    return JSON.parse(JSON.stringify(defaultTemplate.scene));
  });

  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(() => {
    return scene.objects[0]?.id || null;
  });

  const [currentFrame, setCurrentFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Undo / Redo History
  const historyRef = useRef<Studio3DScene[]>([JSON.parse(JSON.stringify(scene))]);
  const historyIndexRef = useRef<number>(0);

  const pushHistory = (newScene: Studio3DScene) => {
    const trimmed = historyRef.current.slice(0, historyIndexRef.current + 1);
    trimmed.push(JSON.parse(JSON.stringify(newScene)));
    if (trimmed.length > 30) trimmed.shift();
    historyRef.current = trimmed;
    historyIndexRef.current = trimmed.length - 1;
  };

  const handleUndo = () => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current--;
      setScene(JSON.parse(JSON.stringify(historyRef.current[historyIndexRef.current])));
    }
  };

  const handleRedo = () => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyIndexRef.current++;
      setScene(JSON.parse(JSON.stringify(historyRef.current[historyIndexRef.current])));
    }
  };

  // Animation Playback Tick
  useEffect(() => {
    if (!isPlaying) return;

    const interval = 1000 / (scene.fps || 60);
    const timer = setInterval(() => {
      setCurrentFrame((prev) => {
        const next = prev + 1;
        if (next > scene.duration) {
          return 0; // loop
        }
        return next;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [isPlaying, scene.fps, scene.duration]);

  // Object Actions
  const handleUpdateObject = (updated: Studio3DObject) => {
    const nextObjects = scene.objects.map((o) => (o.id === updated.id ? updated : o));
    const nextScene = { ...scene, objects: nextObjects };
    setScene(nextScene);
    pushHistory(nextScene);
  };

  const handleDeleteObject = (id: string) => {
    const nextObjects = scene.objects.filter((o) => o.id !== id);
    const nextScene = { ...scene, objects: nextObjects };
    setScene(nextScene);
    if (selectedObjectId === id) {
      setSelectedObjectId(nextObjects[0]?.id || null);
    }
    pushHistory(nextScene);
  };

  const handleDuplicateObject = (id: string) => {
    const obj = scene.objects.find((o) => o.id === id);
    if (!obj) return;
    const dup: Studio3DObject = {
      ...JSON.parse(JSON.stringify(obj)),
      id: `${obj.type}-${Date.now()}`,
      name: `${obj.name} (Copy)`,
      position: {
        ...obj.position,
        x: obj.position.x + 10,
        z: obj.position.z + 10,
      },
    };
    const nextScene = { ...scene, objects: [...scene.objects, dup] };
    setScene(nextScene);
    setSelectedObjectId(dup.id);
    pushHistory(nextScene);
  };

  const handleAddObject = (type: Studio3DObjectType) => {
    let newObj: Studio3DObject;
    const id = `${type}-${Date.now()}`;

    switch (type) {
      case 'box':
        newObj = {
          id,
          name: 'Gift Box',
          type: 'box',
          visible: true,
          locked: false,
          position: { x: 0, y: -20, z: 0 },
          rotation: { x: 0, y: 0.35, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          opacity: 1,
          color: '#F59E0B',
          innerColor: '#78350F',
          material: 'gold',
          metallic: 0.8,
          roughness: 0.25,
          width: 76,
          height: 64,
          depth: 76,
          lidAngle: 105,
          lidHinge: 'back',
          ribbonEnabled: true,
          ribbonColor: '#DC2626',
          wallThickness: 3,
          openStartFrame: 30,
          openEndFrame: 65,
          keyframes: [],
        } as Studio3DBoxObject;
        break;
      case 'butterfly':
        newObj = {
          id,
          name: 'Butterflies',
          type: 'butterfly',
          visible: true,
          locked: false,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          opacity: 1,
          color: '#38BDF8',
          material: 'neon',
          metallic: 0.5,
          roughness: 0.2,
          butterflyCount: 12,
          wingFlapSpeed: 16,
          flightSpeed: 1.2,
          flightDirection: { x: 0, y: 1, z: 0 },
          randomness: 0.45,
          startFrame: 65,
          endFrame: 165,
          startPosition: { x: 0, y: -15, z: 0 },
          endPosition: { x: 0, y: 180, z: 0 },
          lifetime: 95,
          wingColor: '#38BDF8',
          wingSecondaryColor: '#C084FC',
          wingSpan: 28,
          keyframes: [],
        } as Studio3DButterflyObject;
        break;
      case 'particles':
        newObj = {
          id,
          name: 'Sparkles',
          type: 'particles',
          visible: true,
          locked: false,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          opacity: 1,
          color: '#FDE047',
          material: 'neon',
          metallic: 0.9,
          roughness: 0.1,
          preset: 'sparkles',
          particleCount: 24,
          lifetime: 50,
          speed: 1.3,
          direction: { x: 0, y: 1, z: 0 },
          gravity: 0.1,
          spread: 50,
          size: 7,
          sizeVariation: 3,
          emissionRate: 15,
          colors: ['#FDE047', '#38BDF8', '#FFFFFF'],
          startFrame: 45,
          endFrame: 170,
          keyframes: [],
        } as Studio3DParticleObject;
        break;
      case 'light':
        newObj = {
          id,
          name: 'Glow Light',
          type: 'light',
          visible: true,
          locked: false,
          position: { x: 0, y: 10, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          opacity: 1,
          color: '#FDE047',
          material: 'neon',
          metallic: 0,
          roughness: 0,
          lightType: 'point',
          intensity: 1.5,
          glow: true,
          keyframes: [],
        } as Studio3DLightObject;
        break;
      default:
        return;
    }

    const nextScene = { ...scene, objects: [...scene.objects, newObj] };
    setScene(nextScene);
    setSelectedObjectId(id);
    pushHistory(nextScene);
  };

  const handleApplyTemplate = (templateScene: Studio3DScene) => {
    const cloned = JSON.parse(JSON.stringify(templateScene));
    setScene(cloned);
    setSelectedObjectId(cloned.objects[0]?.id || null);
    setCurrentFrame(0);
    pushHistory(cloned);
  };

  const handleApplyAiScene = (aiScene: Studio3DScene) => {
    const cloned = JSON.parse(JSON.stringify(aiScene));
    setScene(cloned);
    setSelectedObjectId(cloned.objects[0]?.id || null);
    setCurrentFrame(0);
    pushHistory(cloned);
  };

  // Project Save & Load
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProject = () => {
    const project: Studio3DProject = {
      version: '1.0.0',
      scene,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scene.name.toLowerCase().replace(/\s+/g, '-')}-3d-project.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleLoadProjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target?.result as string);
        if (parsed.scene && parsed.scene.objects) {
          setScene(parsed.scene);
          setSelectedObjectId(parsed.scene.objects[0]?.id || null);
          pushHistory(parsed.scene);
        }
      } catch (err) {
        alert(isFa ? 'فایل نامعتبر است' : 'Invalid project file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div id="studio-3d-root" className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col select-none overflow-hidden font-sans">
      
      {/* 1. TOP NAVIGATION & TOOLBAR */}
      <header id="studio-3d-header" className="h-12 bg-slate-900 border-b border-slate-800 px-3 flex items-center justify-between gap-3 shrink-0 z-30">
        
        {/* Left: Back button & Title */}
        <div className="flex items-center gap-2.5">
          <button
            id="btn-back-to-2d"
            onClick={onBackTo2DEditor}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-medium transition"
            title={isFa ? 'بازگشت به ویرایشگر ۲بعدی استیکر' : 'Back to 2D Sticker Studio'}
          >
            {isFa ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
            <span>{isFa ? 'ادیتور ۲بعدی' : '2D Studio'}</span>
          </button>

          <div className="w-[1px] h-4 bg-slate-800 mx-1" />

          {/* Studio Brand Icon & Title */}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-purple-500/20 font-bold text-sm">
              <Box className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-100 text-xs tracking-tight">
                  {isFa ? 'استودیو انیمیشن سه‌بعدی تلگرام' : '3D Animation Studio'}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  TGS 3D
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Middle: Undo, Redo & Project Actions */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleUndo}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
            title={isFa ? 'Undo (واگرد)' : 'Undo'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleRedo}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
            title={isFa ? 'Redo (انجام دوباره)' : 'Redo'}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-4 bg-slate-800 mx-1" />

          <button
            onClick={handleSaveProject}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition"
            title={isFa ? 'ذخیره پروژه سه‌بعدی (.JSON)' : 'Save 3D Project'}
          >
            <Save className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">{isFa ? 'ذخیره' : 'Save'}</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleLoadProjectFile}
            accept=".json"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition"
            title={isFa ? 'بارگذاری پروژه سه‌بعدی' : 'Open 3D Project'}
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{isFa ? 'پروژه' : 'Open'}</span>
          </button>
        </div>

        {/* Right: Language Switcher & Export */}
        <div className="flex items-center gap-2">
          {/* Language Toggle */}
          <button
            onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}
            className="flex items-center gap-1 px-2 py-1 text-xs font-mono text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition"
            title={isFa ? 'تغییر زبان به انگلیسی' : 'Switch to Persian'}
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            <span>{lang === 'fa' ? 'EN' : 'فا'}</span>
          </button>

          {/* Main Export Button */}
          <button
            id="btn-open-3d-export"
            onClick={() => setIsExportModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold text-xs shadow-md shadow-cyan-600/30 transition"
          >
            <Download className="w-4 h-4" />
            <span>{isFa ? 'خروجی TGS تلگرام' : 'Export TGS'}</span>
          </button>
        </div>
      </header>

      {/* 2. MAIN 3-PANEL WORKSPACE */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Sidebar (Hierarchy, Add Object, Templates, AI) */}
        <Studio3DSidebar
          lang={lang}
          scene={scene}
          selectedObjectId={selectedObjectId}
          onSelectObject={setSelectedObjectId}
          onAddObject={handleAddObject}
          onUpdateObject={handleUpdateObject}
          onDeleteObject={handleDeleteObject}
          onApplyTemplate={handleApplyTemplate}
          onApplyAiScene={handleApplyAiScene}
        />

        {/* Center WebGL 3D Canvas */}
        <div className="flex-1 flex flex-col relative overflow-hidden">
          <Studio3DCanvas
            lang={lang}
            scene={scene}
            currentFrame={currentFrame}
            isPlaying={isPlaying}
            onSeek={setCurrentFrame}
            selectedObjectId={selectedObjectId}
            onSelectObject={setSelectedObjectId}
          />
        </div>

        {/* Right Properties Panel */}
        <Studio3DProperties
          lang={lang}
          scene={scene}
          selectedObjectId={selectedObjectId}
          onUpdateObject={handleUpdateObject}
          onDeleteObject={handleDeleteObject}
          onDuplicateObject={handleDuplicateObject}
        />
      </div>

      {/* 3. BOTTOM TIMELINE & SCRUBBER */}
      <Studio3DTimeline
        lang={lang}
        scene={scene}
        currentFrame={currentFrame}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying(!isPlaying)}
        onSeek={setCurrentFrame}
        onChangeDuration={(dur) => {
          const next = { ...scene, duration: dur };
          setScene(next);
          pushHistory(next);
        }}
        onChangeFps={(fps) => {
          const next = { ...scene, fps };
          setScene(next);
          pushHistory(next);
        }}
        selectedObjectId={selectedObjectId}
      />

      {/* 4. EXPORT & TGS COMPATIBILITY MODAL */}
      {isExportModalOpen && (
        <Studio3DExportModal
          lang={lang}
          scene={scene}
          onClose={() => setIsExportModalOpen(false)}
          onImportIntoEditor={(lottie) => {
            onImportInto2DEditor(lottie);
            setIsExportModalOpen(false);
            onBackTo2DEditor();
          }}
        />
      )}
    </div>
  );
};
