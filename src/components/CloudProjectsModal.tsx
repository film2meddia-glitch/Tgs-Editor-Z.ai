import React, { useState, useEffect } from 'react';
import { 
  Cloud, 
  Save, 
  FolderOpen, 
  Trash2, 
  Clock, 
  Layers, 
  CheckCircle, 
  RefreshCw, 
  X, 
  Sparkles, 
  FileText,
  AlertCircle,
  HardDrive
} from 'lucide-react';
import { CloudProject, saveProjectToCloud, fetchUserProjects, deleteProjectFromCloud } from '../services/firebaseProjects';
import { LottieAnimation } from '../types/tgs';

interface CloudProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  currentLottie: LottieAnimation;
  currentFileName: string;
  selectedLayerIndex: number | null;
  currentFrame: number;
  onLoadProject: (project: CloudProject) => void;
  showToast: (msg: string) => void;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
}

export const CloudProjectsModal: React.FC<CloudProjectsModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentLottie,
  currentFileName,
  selectedLayerIndex,
  currentFrame,
  onLoadProject,
  showToast,
  activeProjectId,
  setActiveProjectId,
}) => {
  const isFa = lang === 'fa';
  const [projects, setProjects] = useState<CloudProject[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [projectTitleInput, setProjectTitleInput] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'draft' | 'saved'>('all');

  useEffect(() => {
    if (isOpen) {
      loadProjects();
      setProjectTitleInput(currentFileName.replace(/\.(tgs|json)$/i, '') || (isFa ? 'پروژه استیکر من' : 'My Sticker Project'));
    }
  }, [isOpen]);

  const loadProjects = async () => {
    setIsLoading(true);
    try {
      const list = await fetchUserProjects();
      setProjects(list);
    } catch (err: any) {
      console.error('Failed to load cloud projects:', err);
      showToast(isFa ? 'خطا در بارگذاری پروژه‌های ابری' : 'Failed to load cloud projects');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveCurrentProject = async (status: 'draft' | 'saved' = 'saved') => {
    if (!projectTitleInput.trim()) {
      showToast(isFa ? 'لطفاً یک نام برای پروژه بنویسید' : 'Please provide a project title');
      return;
    }

    setIsSaving(true);
    try {
      const projectId = await saveProjectToCloud({
        id: activeProjectId || undefined,
        title: projectTitleInput.trim(),
        status,
        lottieData: currentLottie,
        fileName: currentFileName,
        selectedLayerIndex,
        currentFrame,
      });

      setActiveProjectId(projectId);
      showToast(isFa ? 'پروژه در دیتابیس ابری Firebase ذخیره شد!' : 'Project saved to Firebase Cloud!');
      await loadProjects();
    } catch (err: any) {
      console.error('Save error:', err);
      showToast(isFa ? 'خطا در ذخیره در دیتابیس Firebase' : 'Error saving to Firebase');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProject = async (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(isFa ? 'آیا از حذف این پروژه مطمئن هستید؟' : 'Are you sure you want to delete this project?')) {
      return;
    }

    try {
      await deleteProjectFromCloud(projectId);
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      showToast(isFa ? 'پروژه حذف شد' : 'Project deleted');
    } catch (err) {
      showToast(isFa ? 'خطا در حذف پروژه' : 'Failed to delete project');
    }
  };

  const handleSelectProject = (project: CloudProject) => {
    onLoadProject(project);
    setActiveProjectId(project.id);
    onClose();
    showToast(
      isFa 
        ? `پروژه "${project.title}" بارگذاری شد و ویرایش از سر گرفته شد!` 
        : `Loaded "${project.title}"! Resumed editing.`
    );
  };

  if (!isOpen) return null;

  const filteredProjects = projects.filter((p) => {
    if (filterTab === 'all') return true;
    return p.status === filterTab;
  });

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-lg shadow-orange-500/20">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>{isFa ? 'پروژه‌های ذخیره‌شده و در حال ویرایش (دیتابیس ابری)' : 'Cloud Projects & Auto-Save'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-mono">
                  Firebase Firestore
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? 'پروژه‌های خود را ذخیره کنید و هر زمان خواستید از همان نقطه‌ای که متوقف کردید ویرایش را ادامه دهید.'
                  : 'Save drafts and resume your sticker editing sessions right where you left off.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Save Current Session Box */}
        <div className="p-4 bg-gradient-to-r from-indigo-950/40 via-slate-900 to-slate-950 border-b border-slate-800">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-indigo-300 mb-1">
                {isFa ? '💾 نام این پروژه برای ذخیره‌سازی:' : '💾 Save Current Animation State:'}
              </label>
              <input
                type="text"
                value={projectTitleInput}
                onChange={(e) => setProjectTitleInput(e.target.value)}
                placeholder={isFa ? 'مثال: استیکر متحرک پرچم یا نشان تایید...' : 'e.g., Flag animation sticker...'}
                className="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 text-slate-100 text-xs px-3 py-2 rounded-xl focus:outline-hidden transition shadow-inner"
              />
            </div>

            <div className="flex items-center gap-2 pt-1 sm:pt-4">
              <button
                type="button"
                onClick={() => handleSaveCurrentProject('draft')}
                disabled={isSaving}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition cursor-pointer active:scale-95"
                title={isFa ? 'ذخیره به عنوان پیش‌نویس در حال کار' : 'Save as Work-in-Progress Draft'}
              >
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>{isFa ? 'ذخیره پیش‌نویس' : 'Save Draft'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveCurrentProject('saved')}
                disabled={isSaving}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-950 transition cursor-pointer active:scale-95"
              >
                {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isFa ? 'ذخیره در دیتابیس ابری' : 'Save Project'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter Tabs & Refresh */}
        <div className="px-4 py-2 bg-slate-950 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setFilterTab('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${filterTab === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {isFa ? `همه (${projects.length})` : `All (${projects.length})`}
            </button>
            <button
              onClick={() => setFilterTab('draft')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${filterTab === 'draft' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {isFa ? 'در حال ویرایش (پیش‌نویس)' : 'Drafts'}
            </button>
            <button
              onClick={() => setFilterTab('saved')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${filterTab === 'saved' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {isFa ? 'ذخیره‌شده‌ها' : 'Saved'}
            </button>
          </div>

          <button
            onClick={loadProjects}
            disabled={isLoading}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 p-1 rounded-md transition cursor-pointer"
            title={isFa ? 'به‌روزرسانی لیست' : 'Refresh'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isFa ? 'تازه‌سازی' : 'Refresh'}</span>
          </button>
        </div>

        {/* Project List */}
        <div className="p-4 overflow-y-auto flex-1 max-h-96">
          {isLoading ? (
            <div className="py-16 text-center text-slate-400">
              <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-amber-500" />
              <p className="text-xs">{isFa ? 'در حال اتصال به دیتابیس Firebase...' : 'Connecting to Firebase Firestore...'}</p>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="py-14 text-center border-2 border-dashed border-slate-800 rounded-2xl p-6">
              <FolderOpen className="w-10 h-10 mx-auto mb-2 text-slate-600" />
              <h3 className="text-sm font-bold text-slate-300 mb-1">
                {isFa ? 'هنوز پروژه‌ای در دیتابیس ذخیره نکرده‌اید' : 'No projects saved yet'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {isFa 
                  ? 'از کادر بالا نام پروژه فعلی را وارد کرده و روی "ذخیره در دیتابیس ابری" کلیک کنید تا همیشه در دسترس باشد.'
                  : 'Enter a name above and click "Save Project" to keep your drafts accessible anytime.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredProjects.map((project) => {
                const isActive = activeProjectId === project.id;
                const formattedDate = new Date(project.updatedAt).toLocaleDateString(
                  isFa ? 'fa-IR' : 'en-US',
                  { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
                );

                return (
                  <div
                    key={project.id}
                    onClick={() => handleSelectProject(project)}
                    className={`p-3.5 rounded-xl border transition-all text-left flex flex-col justify-between group cursor-pointer ${
                      isActive
                        ? 'bg-indigo-950/50 border-indigo-500 shadow-md shadow-indigo-950/40 ring-1 ring-indigo-500/60'
                        : 'bg-slate-950/80 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            project.status === 'draft' 
                              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' 
                              : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                          }`}>
                            {project.status === 'draft' ? <Clock className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-200 group-hover:text-white truncate">
                              {project.title}
                            </h4>
                            <p className="text-[10px] text-slate-500 truncate" dir="ltr">
                              {project.fileName}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={(e) => handleDeleteProject(project.id, e)}
                          className="text-slate-600 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-900 transition opacity-80 group-hover:opacity-100"
                          title={isFa ? 'حذف پروژه' : 'Delete Project'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-[10px] text-slate-400 mb-2">
                        <span className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded-md border border-slate-800">
                          <Layers className="w-3 h-3 text-cyan-400" />
                          <span>{project.layersCount || project.lottieData?.layers?.length || 0} {isFa ? 'لایه' : 'layers'}</span>
                        </span>

                        <span className={`px-2 py-0.5 rounded-md font-medium ${
                          project.status === 'draft' 
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-800/60' 
                            : 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                        }`}>
                          {project.status === 'draft' ? (isFa ? 'در حال ویرایش' : 'Draft') : (isFa ? 'تکمیل‌شده' : 'Saved')}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{formattedDate}</span>
                      </span>

                      <span className="text-indigo-400 font-bold group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                        <span>{isFa ? 'ادامه ویرایش' : 'Resume'}</span>
                        <span>←</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-slate-500" />
            <span>{isFa ? 'داده‌ها بر روی دیتابیس امن Firestore کاربر ذخیره می‌شوند' : 'Secured via Firestore Cloud Database'}</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer"
          >
            {isFa ? 'بستن' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
