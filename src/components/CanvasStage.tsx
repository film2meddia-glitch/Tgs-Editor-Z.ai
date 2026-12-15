import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import lottie from 'lottie-web';
import { 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Eye, 
  Grid, 
  Sun, 
  Moon, 
  Move,
  RotateCcw,
  RotateCw,
  Sparkles,
  Info,
  Maximize,
  Minimize2,
  Layers,
  Focus,
  EyeOff,
  Palette,
  Pipette,
  Image as ImageIcon,
  Type,
  Trash2,
  Copy,
  ArrowLeftRight,
  Target,
  Plus,
  Minus,
  Check,
  X,
  FlipHorizontal,
  Hand,
  Lock,
  Unlock,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass
} from 'lucide-react';
import { LottieAnimation, LottieLayer } from '../types/tgs';
import { sanitizeLottieForPlayer, rgbToHex, hexToRgb, getLayerTransformValues, getLayerWorldTransform, findLayerInLottie } from '../utils/tgsConverter';
import { getLayerPreviewInfo } from '../utils/lottieShapePreview';

const TELEGRAM_PRESET_COLORS = [
  '#0088CC', '#2AABEE', '#229ED9', '#54A9EB',
  '#28C76F', '#FF9F43', '#EA5455', '#7367F0',
  '#FFD700', '#FFFFFF', '#0F172A', '#E2E8F0'
];

interface CanvasStageProps {
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  currentFrame: number;
  isPlaying: boolean;
  onFrameChange: (frame: number) => void;
  selectedLayerIndex: number | null;
  onSelectLayer: (index: number | null) => void;
  lockedLayerIndices?: number[];
  onToggleLayerLock?: (layerInd: number) => void;
  onUpdateLayerTransform?: (
    layerInd: number,
    updates: {
      posX?: number;
      posY?: number;
      scaleX?: number;
      scaleY?: number;
      rotation?: number;
      opacity?: number;
    }
  ) => void;
  onUpdateLayerColor?: (layerInd: number, fillHex?: string, strokeHex?: string, strokeWidth?: number) => void;
  onUpdateLayerText?: (
    layerInd: number,
    updates: {
      text?: string;
      fontSize?: number;
      fontFamily?: string;
      fontColorHex?: string;
      strokeColorHex?: string;
      strokeWidth?: number;
      tracking?: number;
      justification?: number;
    }
  ) => void;
  onDeleteLayer?: (layerInd: number) => void;
  onDuplicateLayer?: (layerInd: number) => void;
  onToggleLayerVisibility?: (layerInd: number) => void;
  onOpenReplaceLayer?: (layerInd: number) => void;
  onOpenImageColorPicker?: (layerInd: number) => void;
  onFixScatteredSticker?: () => void;
  isLayerPanelOpen?: boolean;
  onToggleLayerPanel?: () => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  lang,
  lottieData,
  currentFrame,
  isPlaying,
  onFrameChange,
  selectedLayerIndex,
  onSelectLayer,
  lockedLayerIndices = [],
  onToggleLayerLock,
  onUpdateLayerTransform,
  onUpdateLayerColor,
  onUpdateLayerText,
  onDeleteLayer,
  onDuplicateLayer,
  onToggleLayerVisibility,
  onOpenReplaceLayer,
  onOpenImageColorPicker,
  onFixScatteredSticker,
  isLayerPanelOpen,
  onToggleLayerPanel,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageBackdropRef = useRef<HTMLDivElement>(null);
  const lottieAnimRef = useRef<any>(null);

  const [activeTool, setActiveTool] = useState<'select' | 'pan'>('select');
  const [zoom, setZoom] = useState<number>(0.75);
  const [bgStyle, setBgStyle] = useState<'checkerboard' | 'dark' | 'light' | 'telegram'>('checkerboard');
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [isSoloMode, setIsSoloMode] = useState<boolean>(false);
  const [isDraggingCanvas, setIsDraggingCanvas] = useState<boolean>(false);
  const [canvasOffset, setCanvasOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Interactive Layer Drag & Transform States
  const [isDraggingLayer, setIsDraggingLayer] = useState<boolean>(false);
  const [isTransformingLayer, setIsTransformingLayer] = useState<'scale' | 'rotate' | null>(null);
  const [activeCorner, setActiveCorner] = useState<string | null>(null);
  const [layerDragStart, setLayerDragStart] = useState<{ 
    mouseX: number; 
    mouseY: number; 
    initialPosX: number; 
    initialPosY: number; 
    initialScaleX: number; 
    initialScaleY: number; 
    initialRot: number;
    initialDistance: number;
  }>({
    mouseX: 0,
    mouseY: 0,
    initialPosX: 256,
    initialPosY: 256,
    initialScaleX: 100,
    initialScaleY: 100,
    initialRot: 0,
    initialDistance: 100,
  });

  // Touch Pinch Zoom State
  const [touchPinchDist, setTouchPinchDist] = useState<number | null>(null);
  const [touchPinchInitialZoom, setTouchPinchInitialZoom] = useState<number>(0.75);

  // Floating Quick Edit HUD Popovers
  const [showColorPopover, setShowColorPopover] = useState<boolean>(false);
  const [showTextPopover, setShowTextPopover] = useState<boolean>(false);
  const [showNudgePad, setShowNudgePad] = useState<boolean>(false);
  const [nudgeStep, setNudgeStep] = useState<number>(5);
  const [inlineTextValue, setInlineTextValue] = useState<string>('');

  const isFa = lang === 'fa';

  const selectedLayerEntry = useMemo(() => {
    if (selectedLayerIndex == null) return null;
    return findLayerInLottie(lottieData, selectedLayerIndex);
  }, [lottieData, selectedLayerIndex]);

  const selectedLayer = selectedLayerEntry?.layer || null;
  const selectedLayerPool = selectedLayerEntry?.layerList || lottieData?.layers || [];

  const isSelectedLayerLocked = useMemo(() => {
    if (!selectedLayer) return false;
    return lockedLayerIndices.includes(selectedLayer.ind) || Boolean(selectedLayer.locked);
  }, [selectedLayer, lockedLayerIndices]);

  // Extract layer transform properties safely
  const layerTransform = useMemo(() => {
    return getLayerTransformValues(selectedLayer);
  }, [selectedLayer]);

  // Absolute world transform for canvas gizmo alignment and anti-scatter
  const worldTransform = useMemo(() => {
    return getLayerWorldTransform(selectedLayer, selectedLayerPool);
  }, [selectedLayer, selectedLayerPool]);

  // Exact visual bounding box for the selected layer on the 512x512 canvas
  const gizmoBox = useMemo(() => {
    const defaultW = Math.max(40, 120 * (Math.abs(worldTransform.worldScaleX) / 100));
    const defaultH = Math.max(40, 120 * (Math.abs(worldTransform.worldScaleY) / 100));
    if (!selectedLayer) {
      return {
        centerX: worldTransform.worldX,
        centerY: worldTransform.worldY,
        width: defaultW,
        height: defaultH,
        rotation: worldTransform.worldRotation,
      };
    }

    try {
      const preview = getLayerPreviewInfo(selectedLayer, lottieData);
      const bbox = preview?.bbox;
      if (
        bbox &&
        Number.isFinite(bbox.minX) &&
        Number.isFinite(bbox.maxX) &&
        Number.isFinite(bbox.minY) &&
        Number.isFinite(bbox.maxY) &&
        bbox.maxX >= bbox.minX &&
        bbox.maxY >= bbox.minY
      ) {
        const rawW = bbox.maxX - bbox.minX;
        const rawH = bbox.maxY - bbox.minY;
        const cx = (bbox.minX + bbox.maxX) / 2;
        const cy = (bbox.minY + bbox.maxY) / 2;
        return {
          centerX: Math.round(cx * 10) / 10,
          centerY: Math.round(cy * 10) / 10,
          width: Math.max(36, Math.min(512, Math.round(rawW + 18))),
          height: Math.max(36, Math.min(512, Math.round(rawH + 18))),
          rotation: 0,
        };
      }
    } catch {
      // Fallback to worldTransform
    }

    return {
      centerX: worldTransform.worldX,
      centerY: worldTransform.worldY,
      width: defaultW,
      height: defaultH,
      rotation: worldTransform.worldRotation,
    };
  }, [selectedLayer, lottieData, worldTransform]);

  // Sync inline text when layer changes
  useEffect(() => {
    if (selectedLayer && selectedLayer.ty === 5) {
      const currentText = selectedLayer.t?.d?.k?.[0]?.s?.t || '';
      setInlineTextValue((prev) => (prev === currentText ? prev : currentText));
    } else {
      setShowTextPopover((prev) => (prev ? false : prev));
    }
  }, [selectedLayerIndex, selectedLayer?.t?.d?.k?.[0]?.s?.t, selectedLayer?.ty]);

  // Automatically calculate ideal Fit Zoom on mount and window resize
  const fitToScreen = () => {
    if (!stageBackdropRef.current) return;
    const { clientWidth, clientHeight } = stageBackdropRef.current;
    if (clientWidth > 0 && clientHeight > 0) {
      const padX = clientWidth < 500 ? 20 : 48;
      const padY = clientHeight < 500 ? 24 : 48;
      const scaleX = (clientWidth - padX) / 512;
      const scaleY = (clientHeight - padY) / 512;
      const bestZoom = Math.min(Math.max(0.15, Math.min(scaleX, scaleY)), 1.5);
      const roundedZoom = Number(bestZoom.toFixed(2));
      setZoom((prev) => (prev === roundedZoom ? prev : roundedZoom));
      setCanvasOffset((prev) => (prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }));
    }
  };

  useEffect(() => {
    fitToScreen();
    
    if (!stageBackdropRef.current) return;
    const ro = new ResizeObserver(() => {
      fitToScreen();
    });
    ro.observe(stageBackdropRef.current);

    return () => {
      ro.disconnect();
    };
  }, [isLayerPanelOpen]);

  // Keyboard arrow keys for precision nudging
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedLayer || isSelectedLayerLocked || !onUpdateLayerTransform) return;
      // Don't intercept if typing in an input or textarea
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      const step = e.shiftKey ? 10 : (e.altKey ? 1 : 5);
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        onUpdateLayerTransform(selectedLayer.ind, { posY: layerTransform.posY - step });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onUpdateLayerTransform(selectedLayer.ind, { posY: layerTransform.posY + step });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onUpdateLayerTransform(selectedLayer.ind, { posX: layerTransform.posX - step });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onUpdateLayerTransform(selectedLayer.ind, { posX: layerTransform.posX + step });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedLayer, isSelectedLayerLocked, layerTransform, onUpdateLayerTransform]);

  // Compute active data to render based on Solo Mode
  const activeRenderData = useMemo(() => {
    if (!lottieData) return null;
    if (!isSoloMode || selectedLayerIndex == null) {
      return lottieData;
    }
    const cloned: LottieAnimation = JSON.parse(JSON.stringify(lottieData));
    if (!Array.isArray(cloned.layers)) return cloned;

    const isSelectedInRoot = cloned.layers.some((l) => l.ind === selectedLayerIndex);

    cloned.layers = cloned.layers.map((l) => {
      if (l.ind === selectedLayerIndex) {
        if (l.td === 1 || l.hd) {
          const soloTarget = { ...l };
          delete soloTarget.td;
          delete soloTarget.hd;
          return soloTarget;
        }
        return l;
      }
      // If a sublayer in a precomposition is selected, keep its parent precomp visible
      if (!isSelectedInRoot && l.ty === 0) {
        return l;
      }
      const hiddenLayer: LottieLayer = {
        ...l,
        hd: true,
      };
      if (hiddenLayer.ks) {
        hiddenLayer.ks = {
          ...hiddenLayer.ks,
          o: { a: 0, k: 0 },
        };
      }
      return hiddenLayer;
    });

    // Handle soloing inside assets/precompositions if selected inside precomp
    if (!isSelectedInRoot && Array.isArray(cloned.assets)) {
      cloned.assets = cloned.assets.map((a: any) => {
        if (Array.isArray(a.layers) && a.layers.some((child: any) => child.ind === selectedLayerIndex)) {
          return {
            ...a,
            layers: a.layers.map((child: any) => {
              if (child.ind === selectedLayerIndex) {
                return child;
              }
              return {
                ...child,
                hd: true,
                ks: {
                  ...(child.ks || {}),
                  o: { a: 0, k: 0 }
                }
              };
            })
          };
        }
        return a;
      });
    }

    return cloned;
  }, [lottieData, isSoloMode, selectedLayerIndex]);

  // Initialize or re-render Lottie instance
  useEffect(() => {
    if (!containerRef.current) return;
    if (!activeRenderData) return;

    if (lottieAnimRef.current) {
      try {
        lottieAnimRef.current.destroy();
      } catch (e) {
        // Safe ignore
      }
      lottieAnimRef.current = null;
    }

    // Clean any residual SVG elements or broken mask fragments from previous animations
    containerRef.current.innerHTML = '';

    try {
      const animData = sanitizeLottieForPlayer(activeRenderData);
      if (!animData || !Array.isArray(animData.layers) || animData.layers.length === 0) {
        return;
      }

      const anim = lottie.loadAnimation({
        container: containerRef.current,
        renderer: 'svg',
        loop: true,
        autoplay: false,
        animationData: animData,
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
          progressiveLoad: false,
          hideOnTransparent: false,
        },
      });

      lottieAnimRef.current = anim;

      const animStart = Number.isFinite(animData.ip) ? animData.ip : 0;
      const animEnd = Number.isFinite(animData.op) ? animData.op : 60;
      const safeInitialFrame =
        Number.isFinite(currentFrame) && currentFrame >= animStart && currentFrame <= animEnd
          ? currentFrame
          : animStart;

      try {
        anim.goToAndStop(safeInitialFrame, true);
        if (isPlaying) {
          anim.play();
        }
      } catch (e) {
        // Safe ignore
      }

      const onDOMLoaded = () => {
        try {
          if (isPlaying) {
            anim.goToAndPlay(safeInitialFrame, true);
          } else {
            anim.goToAndStop(safeInitialFrame, true);
          }
        } catch {
          // Safe ignore
        }
      };

      const onDataFailed = () => {
        console.warn('Lottie animation data_failed in CanvasStage');
      };

      const onLottieError = (e: any) => {
        console.error('Lottie player error in CanvasStage:', e?.nativeError || e);
      };

      const onEnterFrame = (e: any) => {
        if (isPlaying && typeof e?.currentTime === 'number' && Number.isFinite(e.currentTime)) {
          onFrameChange(Math.round(e.currentTime));
        }
      };

      anim.addEventListener('DOMLoaded', onDOMLoaded);
      anim.addEventListener('data_failed', onDataFailed);
      anim.addEventListener('error', onLottieError);
      anim.addEventListener('enterFrame', onEnterFrame);

      return () => {
        try {
          anim.removeEventListener('DOMLoaded', onDOMLoaded);
          anim.removeEventListener('data_failed', onDataFailed);
          anim.removeEventListener('error', onLottieError);
          anim.removeEventListener('enterFrame', onEnterFrame);
          anim.destroy();
        } catch (e) {
          // Safe ignore
        }
        if (lottieAnimRef.current === anim) {
          lottieAnimRef.current = null;
        }
      };
    } catch (err) {
      console.error('Failed to load lottie-web in canvas stage:', err);
    }
  }, [activeRenderData]);

  // Handle Play / Pause sync
  useEffect(() => {
    if (!lottieAnimRef.current) return;

    try {
      if (isPlaying) {
        lottieAnimRef.current.play();
      } else {
        lottieAnimRef.current.pause();
        const animStart = Number.isFinite(activeRenderData?.ip) ? activeRenderData.ip : 0;
        const safeFrame = Number.isFinite(currentFrame) && currentFrame >= animStart ? currentFrame : animStart;
        lottieAnimRef.current.goToAndStop(safeFrame, true);
      }
    } catch (e) {
      // Safe ignore
    }
  }, [isPlaying, activeRenderData?.ip, currentFrame]);

  // Handle manual frame change when paused
  useEffect(() => {
    if (!isPlaying && lottieAnimRef.current) {
      try {
        const animStart = Number.isFinite(activeRenderData?.ip) ? activeRenderData.ip : 0;
        const safeFrame = Number.isFinite(currentFrame) && currentFrame >= animStart ? currentFrame : animStart;
        lottieAnimRef.current.goToAndStop(safeFrame, true);
      } catch (e) {
        // Safe ignore
      }
    }
  }, [currentFrame, isPlaying, activeRenderData?.ip]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((prev) => Math.min(2.5, Math.max(0.25, +(prev + delta).toFixed(2))));
    }
  };

  // Canvas Stage Mouse Down (Pan vs Layer Drag)
  const handleStageMouseDown = (e: React.MouseEvent) => {
    if (activeTool === 'pan' || e.button === 1 || (e.shiftKey && e.button === 0)) {
      setIsDraggingCanvas(true);
      setDragStart({ x: e.clientX - canvasOffset.x, y: e.clientY - canvasOffset.y });
    }
  };

  // Canvas Stage Touch Start (Pan / Pinch zoom / Layer Drag)
  const handleStageTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // Pinch to Zoom centered
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      setTouchPinchDist(dist);
      setTouchPinchInitialZoom(zoom);
      setIsDraggingCanvas(false);
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      // Only drag whole canvas if Pan tool is explicitly active
      if (activeTool === 'pan') {
        setIsDraggingCanvas(true);
        setDragStart({ x: touch.clientX - canvasOffset.x, y: touch.clientY - canvasOffset.y });
      }
    }
  };

  // Start Layer Move Dragging (Mouse)
  const handleLayerGizmoMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.button !== 0 || !selectedLayer || isSelectedLayerLocked) return;

    setIsDraggingLayer(true);
    setLayerDragStart({
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialPosX: layerTransform.posX,
      initialPosY: layerTransform.posY,
      initialScaleX: layerTransform.scaleX,
      initialScaleY: layerTransform.scaleY,
      initialRot: layerTransform.rotation,
      initialDistance: 100,
    });
  };

  // Start Layer Move Dragging (Touch / Finger)
  const handleLayerGizmoTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!selectedLayer || isSelectedLayerLocked || e.touches.length !== 1) return;

    const touch = e.touches[0];
    setIsDraggingLayer(true);
    setLayerDragStart({
      mouseX: touch.clientX,
      mouseY: touch.clientY,
      initialPosX: layerTransform.posX,
      initialPosY: layerTransform.posY,
      initialScaleX: layerTransform.scaleX,
      initialScaleY: layerTransform.scaleY,
      initialRot: layerTransform.rotation,
      initialDistance: 100,
    });
  };

  // Start Layer Resize / Scale Dragging (Mouse)
  const handleScaleHandleMouseDown = (e: React.MouseEvent, corner: string) => {
    e.stopPropagation();
    if (e.button !== 0 || !selectedLayer || isSelectedLayerLocked) return;

    setIsTransformingLayer('scale');
    setActiveCorner(corner);

    const rect = containerRef.current?.getBoundingClientRect();
    const centerScreenX = (rect?.left || 0) + (gizmoBox.centerX * zoom);
    const centerScreenY = (rect?.top || 0) + (gizmoBox.centerY * zoom);
    const dist = Math.hypot(e.clientX - centerScreenX, e.clientY - centerScreenY);

    setLayerDragStart({
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialPosX: layerTransform.posX,
      initialPosY: layerTransform.posY,
      initialScaleX: layerTransform.scaleX,
      initialScaleY: layerTransform.scaleY,
      initialRot: layerTransform.rotation,
      initialDistance: Math.max(10, dist),
    });
  };

  // Start Layer Resize / Scale Dragging (Touch)
  const handleScaleHandleTouchStart = (e: React.TouchEvent, corner: string) => {
    e.stopPropagation();
    if (!selectedLayer || isSelectedLayerLocked || e.touches.length !== 1) return;

    const touch = e.touches[0];
    setIsTransformingLayer('scale');
    setActiveCorner(corner);

    const rect = containerRef.current?.getBoundingClientRect();
    const centerScreenX = (rect?.left || 0) + (gizmoBox.centerX * zoom);
    const centerScreenY = (rect?.top || 0) + (gizmoBox.centerY * zoom);
    const dist = Math.hypot(touch.clientX - centerScreenX, touch.clientY - centerScreenY);

    setLayerDragStart({
      mouseX: touch.clientX,
      mouseY: touch.clientY,
      initialPosX: layerTransform.posX,
      initialPosY: layerTransform.posY,
      initialScaleX: layerTransform.scaleX,
      initialScaleY: layerTransform.scaleY,
      initialRot: layerTransform.rotation,
      initialDistance: Math.max(10, dist),
    });
  };

  // Start Layer Rotate Dragging (Mouse)
  const handleRotateHandleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.button !== 0 || !selectedLayer || isSelectedLayerLocked) return;

    setIsTransformingLayer('rotate');
    setLayerDragStart({
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialPosX: layerTransform.posX,
      initialPosY: layerTransform.posY,
      initialScaleX: layerTransform.scaleX,
      initialScaleY: layerTransform.scaleY,
      initialRot: layerTransform.rotation,
      initialDistance: 100,
    });
  };

  // Start Layer Rotate Dragging (Touch)
  const handleRotateHandleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!selectedLayer || isSelectedLayerLocked || e.touches.length !== 1) return;

    const touch = e.touches[0];
    setIsTransformingLayer('rotate');
    setLayerDragStart({
      mouseX: touch.clientX,
      mouseY: touch.clientY,
      initialPosX: layerTransform.posX,
      initialPosY: layerTransform.posY,
      initialScaleX: layerTransform.scaleX,
      initialScaleY: layerTransform.scaleY,
      initialRot: layerTransform.rotation,
      initialDistance: 100,
    });
  };

  // Global Mouse Move for Canvas / Layer Dragging
  const handleGlobalMouseMove = (e: React.MouseEvent) => {
    if (isDraggingCanvas) {
      setCanvasOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
      return;
    }

    if (isDraggingLayer && selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      const deltaX = (e.clientX - layerDragStart.mouseX) / zoom;
      const deltaY = (e.clientY - layerDragStart.mouseY) / zoom;

      if (selectedLayer.parent != null && Array.isArray(selectedLayerPool)) {
        const parentLayer = selectedLayerPool.find((l) => l.ind === selectedLayer.parent);
        if (parentLayer) {
          const parentWorld = getLayerWorldTransform(parentLayer, selectedLayerPool);
          const rad = -(parentWorld.worldRotation * Math.PI) / 180;
          const pSx = Math.max(0.01, parentWorld.worldScaleX / 100);
          const pSy = Math.max(0.01, parentWorld.worldScaleY / 100);
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const localDx = (deltaX * cos - deltaY * sin) / pSx;
          const localDy = (deltaX * sin + deltaY * cos) / pSy;
          onUpdateLayerTransform(selectedLayer.ind, {
            posX: Math.round(layerDragStart.initialPosX + localDx),
            posY: Math.round(layerDragStart.initialPosY + localDy),
          });
          return;
        }
      }

      const newX = Math.round(layerDragStart.initialPosX + deltaX);
      const newY = Math.round(layerDragStart.initialPosY + deltaY);
      onUpdateLayerTransform(selectedLayer.ind, { posX: newX, posY: newY });
      return;
    }

    if (isTransformingLayer === 'scale' && selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      const rect = containerRef.current?.getBoundingClientRect();
      const centerScreenX = (rect?.left || 0) + (gizmoBox.centerX * zoom);
      const centerScreenY = (rect?.top || 0) + (gizmoBox.centerY * zoom);
      const currentDist = Math.hypot(e.clientX - centerScreenX, e.clientY - centerScreenY);
      
      const ratio = currentDist / layerDragStart.initialDistance;
      const newScaleX = Math.max(5, Math.min(600, Math.round(layerDragStart.initialScaleX * ratio)));
      const newScaleY = Math.max(5, Math.min(600, Math.round(layerDragStart.initialScaleY * ratio)));
      onUpdateLayerTransform(selectedLayer.ind, { scaleX: newScaleX, scaleY: newScaleY });
      return;
    }

    if (isTransformingLayer === 'rotate' && selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      const deltaX = e.clientX - layerDragStart.mouseX;
      const newRot = Math.round((layerDragStart.initialRot + deltaX) % 360);
      onUpdateLayerTransform(selectedLayer.ind, { rotation: newRot });
      return;
    }
  };

  // Global Touch Move for Canvas / Layer Dragging
  const handleGlobalTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchPinchDist !== null) {
      const currentDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const scaleFactor = currentDist / touchPinchDist;
      const nextZoom = Math.min(2.5, Math.max(0.25, +(touchPinchInitialZoom * scaleFactor).toFixed(2)));
      setZoom(nextZoom);
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];

      if (isDraggingCanvas) {
        setCanvasOffset({
          x: touch.clientX - dragStart.x,
          y: touch.clientY - dragStart.y,
        });
        return;
      }

      if (isDraggingLayer && selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
        const deltaX = (touch.clientX - layerDragStart.mouseX) / zoom;
        const deltaY = (touch.clientY - layerDragStart.mouseY) / zoom;

        if (selectedLayer.parent != null && Array.isArray(selectedLayerPool)) {
          const parentLayer = selectedLayerPool.find((l) => l.ind === selectedLayer.parent);
          if (parentLayer) {
            const parentWorld = getLayerWorldTransform(parentLayer, selectedLayerPool);
            const rad = -(parentWorld.worldRotation * Math.PI) / 180;
            const pSx = Math.max(0.01, parentWorld.worldScaleX / 100);
            const pSy = Math.max(0.01, parentWorld.worldScaleY / 100);
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            const localDx = (deltaX * cos - deltaY * sin) / pSx;
            const localDy = (deltaX * sin + deltaY * cos) / pSy;
            onUpdateLayerTransform(selectedLayer.ind, {
              posX: Math.round(layerDragStart.initialPosX + localDx),
              posY: Math.round(layerDragStart.initialPosY + localDy),
            });
            return;
          }
        }

        const newX = Math.round(layerDragStart.initialPosX + deltaX);
        const newY = Math.round(layerDragStart.initialPosY + deltaY);
        onUpdateLayerTransform(selectedLayer.ind, { posX: newX, posY: newY });
        return;
      }

      if (isTransformingLayer === 'scale' && selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
        const rect = containerRef.current?.getBoundingClientRect();
        const centerScreenX = (rect?.left || 0) + (gizmoBox.centerX * zoom);
        const centerScreenY = (rect?.top || 0) + (gizmoBox.centerY * zoom);
        const currentDist = Math.hypot(touch.clientX - centerScreenX, touch.clientY - centerScreenY);
        
        const ratio = currentDist / layerDragStart.initialDistance;
        const newScaleX = Math.max(5, Math.min(600, Math.round(layerDragStart.initialScaleX * ratio)));
        const newScaleY = Math.max(5, Math.min(600, Math.round(layerDragStart.initialScaleY * ratio)));
        onUpdateLayerTransform(selectedLayer.ind, { scaleX: newScaleX, scaleY: newScaleY });
        return;
      }

      if (isTransformingLayer === 'rotate' && selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
        const deltaX = touch.clientX - layerDragStart.mouseX;
        const newRot = Math.round((layerDragStart.initialRot + deltaX) % 360);
        onUpdateLayerTransform(selectedLayer.ind, { rotation: newRot });
        return;
      }
    }
  };

  const handleGlobalMouseUp = () => {
    setIsDraggingCanvas(false);
    setIsDraggingLayer(false);
    setIsTransformingLayer(null);
    setActiveCorner(null);
  };

  const handleGlobalTouchEnd = () => {
    setIsDraggingCanvas(false);
    setIsDraggingLayer(false);
    setIsTransformingLayer(null);
    setActiveCorner(null);
    setTouchPinchDist(null);
  };

  // Quick Action Helpers
  const handleQuickCenter = () => {
    if (selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      onUpdateLayerTransform(selectedLayer.ind, { posX: 256, posY: 256 });
    }
  };

  const handleSetExactScale = (scalePercent: number) => {
    if (selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      onUpdateLayerTransform(selectedLayer.ind, { scaleX: scalePercent, scaleY: scalePercent });
    }
  };

  const handleQuickScale = (direction: 'up' | 'down') => {
    if (selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      const delta = direction === 'up' ? 15 : -15;
      const newScaleX = Math.max(5, layerTransform.scaleX + delta);
      const newScaleY = Math.max(5, layerTransform.scaleY + delta);
      onUpdateLayerTransform(selectedLayer.ind, { scaleX: newScaleX, scaleY: newScaleY });
    }
  };

  const handleNudge = (dx: number, dy: number) => {
    if (selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      onUpdateLayerTransform(selectedLayer.ind, { 
        posX: layerTransform.posX + dx, 
        posY: layerTransform.posY + dy 
      });
    }
  };

  const handleQuickRotate = (deg: number) => {
    if (selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      const newRot = (layerTransform.rotation + deg) % 360;
      onUpdateLayerTransform(selectedLayer.ind, { rotation: newRot });
    }
  };

  const handleQuickFlipX = () => {
    if (selectedLayer && !isSelectedLayerLocked && onUpdateLayerTransform) {
      onUpdateLayerTransform(selectedLayer.ind, { scaleX: -layerTransform.scaleX });
    }
  };

  const handleApplyInlineText = () => {
    if (selectedLayer && onUpdateLayerText && inlineTextValue.trim() !== '') {
      onUpdateLayerText(selectedLayer.ind, { text: inlineTextValue });
      setShowTextPopover(false);
    }
  };

  // SVG Layer Direct Click / Touch Selection Handler
  useEffect(() => {
    if (!containerRef.current) return;
    const svgEl = containerRef.current.querySelector('svg');
    if (!svgEl) return;

    const lottieLayers = lottieData.layers;

    // Direct click/selection on layers using lottie-layer-ind- class or direct children
    const layerGroups = svgEl.querySelectorAll<SVGGElement>('[class*="lottie-layer-ind-"]');
    if (layerGroups.length > 0) {
      layerGroups.forEach((g) => {
        const match = g.getAttribute('class')?.match(/lottie-layer-ind-(\d+)/);
        if (!match) return;
        const ind = parseInt(match[1], 10);
        const correspondingLayer = lottieLayers.find((l) => l.ind === ind);
        if (correspondingLayer) {
          const isLocked = lockedLayerIndices.includes(correspondingLayer.ind) || Boolean(correspondingLayer.locked);
          g.style.cursor = activeTool === 'select' ? (isLocked ? 'not-allowed' : 'pointer') : 'default';

          const handleLayerSelectInteraction = (e: MouseEvent | TouchEvent) => {
            if (activeTool === 'select') {
              e.stopPropagation();
              onSelectLayer(correspondingLayer.ind);
            }
          };

          g.onclick = handleLayerSelectInteraction as any;
          g.ontouchstart = handleLayerSelectInteraction as any;
        }
      });
    }
  }, [selectedLayerIndex, lottieData.layers, activeTool, lockedLayerIndices, onSelectLayer]);

  // Compute gizmo dimensions based on exact visual bounding box of the selected layer
  const gizmoWidth = gizmoBox.width;
  const gizmoHeight = gizmoBox.height;

  return (
    <div 
      id="canvas-stage-wrapper"
      className="relative flex-1 bg-slate-950 flex flex-col items-center justify-center overflow-hidden select-none min-h-0 min-w-0 touch-none"
      onWheel={handleWheel}
      onMouseDown={handleStageMouseDown}
      onMouseMove={handleGlobalMouseMove}
      onMouseUp={handleGlobalMouseUp}
      onTouchStart={handleStageTouchStart}
      onTouchMove={handleGlobalTouchMove}
      onTouchEnd={handleGlobalTouchEnd}
      onTouchCancel={handleGlobalTouchEnd}
    >
      {/* Top Floating Master Canvas Toolbar */}
      <div className="absolute top-3 start-3 z-20 flex items-center gap-1.5 bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-xl p-1 shadow-2xl max-w-[calc(100%-24px)] overflow-x-auto">
        
        {/* Tool Mode: Move vs Pan */}
        <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
          <button
            onClick={() => {
              setActiveTool('select');
              setCanvasOffset({ x: 0, y: 0 });
            }}
            className={`p-1.5 rounded-md transition ${activeTool === 'select' ? 'bg-cyan-500 text-slate-950 shadow font-bold' : 'text-slate-400 hover:text-white'}`}
            title={isFa ? 'ابزار انتخاب لایه‌ها (کادر ثابت در مرکز)' : 'Select Layer Mode (Fixed in Center)'}
          >
            <Move className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setActiveTool('pan')}
            className={`p-1.5 rounded-md transition ${activeTool === 'pan' ? 'bg-cyan-500 text-slate-950 shadow font-bold' : 'text-slate-400 hover:text-white'}`}
            title={isFa ? 'ابزار دست / حرکت بوم (H)' : 'Pan Canvas (H)'}
          >
            <Hand className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-[1px] h-3.5 bg-slate-800 mx-0.5 shrink-0" />

        {/* Zoom Controls */}
        <button
          id="btn-zoom-out"
          onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.15).toFixed(2)))}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition shrink-0"
          title={isFa ? 'کوچک‌نمایی' : 'Zoom Out'}
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={fitToScreen}
          className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold transition shrink-0"
          title={isFa ? 'تنظیم خودکار با ابعاد صفحه' : 'Fit to Screen'}
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          id="btn-zoom-in"
          onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition shrink-0"
          title={isFa ? 'بزرگ‌نمایی' : 'Zoom In'}
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <button
          id="btn-zoom-reset"
          onClick={fitToScreen}
          className="flex items-center gap-1 px-2 py-1 text-[11px] text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded-lg transition shrink-0"
          title={isFa ? 'تنظیم در کادر (Fit)' : 'Fit in View'}
        >
          <Maximize2 className="w-3 h-3 text-cyan-400" />
          <span className="hidden sm:inline">{isFa ? 'تناسب' : 'Fit'}</span>
        </button>

        <div className="w-[1px] h-3.5 bg-slate-800 mx-0.5 shrink-0" />

        {/* Background Style Switcher */}
        <div className="flex items-center gap-0.5 bg-slate-950 p-0.5 rounded-lg border border-slate-800 shrink-0">
          <button
            onClick={() => setBgStyle('checkerboard')}
            className={`p-1 rounded ${bgStyle === 'checkerboard' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'}`}
            title={isFa ? 'پس‌زمینه شطرنجی شفاف (Transparent)' : 'Transparent Checkerboard'}
          >
            <Grid className="w-3 h-3" />
          </button>
          <button
            onClick={() => setBgStyle('dark')}
            className={`p-1 rounded ${bgStyle === 'dark' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'}`}
            title={isFa ? 'پس‌زمینه تاریک (Dark)' : 'Dark Canvas'}
          >
            <Moon className="w-3 h-3" />
          </button>
          <button
            onClick={() => setBgStyle('telegram')}
            className={`p-1 rounded ${bgStyle === 'telegram' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'}`}
            title={isFa ? 'پس‌زمینه چت تلگرام (Telegram Blue)' : 'Telegram Chat Background'}
          >
            <div className="w-3 h-3 rounded-full bg-[#182533] border border-[#2B5278]" />
          </button>
          <button
            onClick={() => setBgStyle('light')}
            className={`p-1 rounded ${bgStyle === 'light' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'}`}
            title={isFa ? 'پس‌زمینه روشن (Light)' : 'Light Canvas'}
          >
            <Sun className="w-3 h-3" />
          </button>
        </div>

        <div className="w-[1px] h-3.5 bg-slate-800 mx-0.5 shrink-0" />

        {/* 512x512 Safe Guides Toggle */}
        <button
          onClick={() => setShowGuides(!showGuides)}
          className={`px-2 py-1 text-[11px] font-medium rounded-lg border transition shrink-0 ${
            showGuides 
              ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30' 
              : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-white'
          }`}
          title={isFa ? 'خطوط راهنمای ابعاد استاندارد ۵۱۲×۵۱۲ تلگرام' : 'Toggle 512x512 Safe Guidelines'}
        >
          {isFa ? 'خطوط ۵۱۲' : '512 px'}
        </button>

        {/* Quick Anti-Scatter & Center Repair */}
        {onFixScatteredSticker && (
          <button
            id="btn-canvas-anti-scatter"
            onClick={onFixScatteredSticker}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-purple-200 bg-purple-950/70 hover:bg-purple-900 border border-purple-500/50 hover:border-purple-400 rounded-lg transition shrink-0 shadow-sm cursor-pointer active:scale-95"
            title={isFa ? 'مرمت و جمع‌آوری فوری تمام قطعات، اجزا و اشکال پراکنده شده استیکر' : 'Instantly fix and assemble scattered sticker geometry'}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
            <span>{isFa ? '🪄 ضدپراکندگی' : 'Fix Scatter'}</span>
          </button>
        )}

        {/* Solo Layer Focus Mode */}
        {selectedLayer && (
          <button
            id="btn-toggle-solo"
            onClick={() => setIsSoloMode(!isSoloMode)}
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition shrink-0 ${
              isSoloMode 
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 ring-1 ring-amber-500/30' 
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:text-white hover:bg-slate-700'
            }`}
            title={isFa ? 'نمایش انحصاری فقط این لایه (Solo Mode)' : 'Focus / Solo Selected Layer Only'}
          >
            <Focus className="w-3 h-3 text-amber-400" />
            <span className="font-mono">{isFa ? 'فقط این لایه' : 'Solo'}</span>
          </button>
        )}

        {/* Lock/Unlock Toggle directly in top toolbar */}
        {selectedLayer && onToggleLayerLock && (
          <button
            onClick={() => onToggleLayerLock(selectedLayer.ind)}
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg border transition shrink-0 ${
              isSelectedLayerLocked
                ? 'bg-amber-500/25 text-amber-300 border-amber-500/60 ring-1 ring-amber-500/40 shadow-sm'
                : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-white'
            }`}
            title={isFa ? (isSelectedLayerLocked ? 'باز کردن قفل لایه' : 'قفل کردن لایه برای عدم جابجایی ناخواسته') : 'Toggle Layer Lock'}
          >
            {isSelectedLayerLocked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
            <span className="hidden sm:inline">{isSelectedLayerLocked ? (isFa ? 'قفل است' : 'Locked') : (isFa ? 'قفل کردن' : 'Lock')}</span>
          </button>
        )}

        {/* Nudge D-Pad Toggle */}
        {selectedLayer && (
          <button
            onClick={() => setShowNudgePad(!showNudgePad)}
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition shrink-0 ${
              showNudgePad 
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50' 
                : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-white'
            }`}
            title={isFa ? 'کنترلر جهت‌نما برای جابجایی دقیق با لمس و دکمه' : 'Toggle Precision Nudge D-Pad'}
          >
            <Compass className="w-3 h-3 text-cyan-400" />
            <span className="hidden sm:inline">{isFa ? 'جهت‌نما' : 'Nudge'}</span>
          </button>
        )}

        {onToggleLayerPanel && (
          <>
            <div className="w-[1px] h-3.5 bg-slate-800 mx-0.5 shrink-0 lg:hidden" />
            <button
              onClick={onToggleLayerPanel}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition shrink-0 lg:hidden ${
                isLayerPanelOpen 
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' 
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>{isFa ? 'پنل لایه‌ها' : 'Layers'}</span>
            </button>
          </>
        )}
      </div>

      {/* Main Canvas Viewport Area */}
      <div
        id="stage-backdrop"
        ref={stageBackdropRef}
        className="w-full h-full flex items-center justify-center relative overflow-hidden"
        style={{ cursor: activeTool === 'pan' ? (isDraggingCanvas ? 'grabbing' : 'grab') : 'default' }}
      >
        {/* Scaled & Offset 512x512 Canvas Artboard */}
        <div
          className="relative transition-transform duration-75"
          style={{
            transform: `translate(${canvasOffset.x}px, ${canvasOffset.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <div
            id="lottie-canvas-artboard"
            className={`w-[512px] h-[512px] rounded-2xl shadow-2xl relative overflow-visible border-2 transition-colors ${
              bgStyle === 'checkerboard'
                ? 'bg-checkerboard border-cyan-500/30'
                : bgStyle === 'dark'
                ? 'bg-slate-900 border-slate-700'
                : bgStyle === 'telegram'
                ? 'bg-[#182533] border-[#2B5278]'
                : 'bg-slate-100 border-slate-300'
            }`}
          >
            {/* Lottie SVG Render Container */}
            <div
              ref={containerRef}
              className="w-[512px] h-[512px]"
            />

            {/* Telegram 512x512 Safe Zone Boundary Guides */}
            {showGuides && (
              <div className="absolute inset-0 pointer-events-none border border-cyan-500/20 rounded-2xl flex flex-col justify-between p-3">
                <div className="flex justify-between items-center text-[10px] font-mono text-cyan-400/60">
                  <span>0, 0</span>
                  <span>512 × 512 (Telegram Sticker)</span>
                  <span>512, 0</span>
                </div>
                <div className="w-full h-full relative flex items-center justify-center">
                  <div className="w-[1px] h-full bg-cyan-500/10 absolute top-0 left-1/2 -translate-x-1/2" />
                  <div className="w-full h-[1px] bg-cyan-500/10 absolute top-1/2 left-0 -translate-y-1/2" />
                  <div className="w-2.5 h-2.5 rounded-full border border-cyan-500/40" />
                </div>
                <div className="flex justify-between items-center text-[10px] font-mono text-cyan-400/60">
                  <span>0, 512</span>
                  <span>Center: (256, 256)</span>
                  <span>512, 512</span>
                </div>
              </div>
            )}

            {/* ON-CANVAS DIRECT LAYER TRANSFORM GIZMO & HANDLES */}
            {selectedLayer && activeTool === 'select' && (
              <div
                className="absolute pointer-events-auto"
                style={{
                  left: `${gizmoBox.centerX}px`,
                  top: `${gizmoBox.centerY}px`,
                  width: `${gizmoWidth}px`,
                  height: `${gizmoHeight}px`,
                  transform: `translate(-50%, -50%) rotate(${gizmoBox.rotation}deg)`,
                  transformOrigin: 'center center',
                }}
              >
                {/* Bounding Box Frame */}
                <div 
                  onMouseDown={handleLayerGizmoMouseDown}
                  onTouchStart={handleLayerGizmoTouchStart}
                  className={`w-full h-full border-2 border-dashed ${
                    isSelectedLayerLocked
                      ? 'border-amber-500/80 bg-amber-500/10 cursor-not-allowed'
                      : isDraggingLayer
                      ? 'border-cyan-300 bg-cyan-500/20 cursor-move'
                      : 'border-cyan-400 bg-cyan-500/10 cursor-move'
                  } rounded-lg flex items-center justify-center relative shadow-lg group`}
                  title={
                    isSelectedLayerLocked
                      ? (isFa ? '🔒 لایه قفل است و جابجا نمی‌شود. برای حرکت دادن، قفل را باز کنید' : '🔒 Layer is locked. Unlock to move')
                      : (isFa ? 'برای جابجایی لایه با دست یا ماوس بکشید (Drag to Move)' : 'Drag to Move Layer with Hand/Mouse')
                  }
                >
                  {/* Center Pivot Point or Lock Status Icon */}
                  {isSelectedLayerLocked ? (
                    <div className="flex items-center gap-1 bg-amber-950/90 border border-amber-500 text-amber-300 px-2 py-0.5 rounded-md shadow-md">
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-[10px] font-bold">{isFa ? 'قفل شده' : 'Locked'}</span>
                    </div>
                  ) : (
                    <div className="w-3 h-3 rounded-full bg-cyan-400 border border-white shadow-sm flex items-center justify-center pointer-events-none">
                      <div className="w-1 h-1 rounded-full bg-slate-950" />
                    </div>
                  )}

                  {/* Corner Resize Handles (Only when UNLOCKED) */}
                  {!isSelectedLayerLocked && (
                    <>
                      <div 
                        onMouseDown={(e) => handleScaleHandleMouseDown(e, 'nw')}
                        onTouchStart={(e) => handleScaleHandleTouchStart(e, 'nw')}
                        className="absolute -top-2.5 -left-2.5 w-5 h-5 bg-white border-2 border-cyan-500 rounded-sm cursor-nwse-resize shadow hover:scale-125 transition-transform touch-none"
                        title={isFa ? 'تغییر اندازه' : 'Resize'}
                      />
                      <div 
                        onMouseDown={(e) => handleScaleHandleMouseDown(e, 'ne')}
                        onTouchStart={(e) => handleScaleHandleTouchStart(e, 'ne')}
                        className="absolute -top-2.5 -right-2.5 w-5 h-5 bg-white border-2 border-cyan-500 rounded-sm cursor-nesw-resize shadow hover:scale-125 transition-transform touch-none"
                        title={isFa ? 'تغییر اندازه' : 'Resize'}
                      />
                      <div 
                        onMouseDown={(e) => handleScaleHandleMouseDown(e, 'sw')}
                        onTouchStart={(e) => handleScaleHandleTouchStart(e, 'sw')}
                        className="absolute -bottom-2.5 -left-2.5 w-5 h-5 bg-white border-2 border-cyan-500 rounded-sm cursor-nesw-resize shadow hover:scale-125 transition-transform touch-none"
                        title={isFa ? 'تغییر اندازه' : 'Resize'}
                      />
                      <div 
                        onMouseDown={(e) => handleScaleHandleMouseDown(e, 'se')}
                        onTouchStart={(e) => handleScaleHandleTouchStart(e, 'se')}
                        className="absolute -bottom-2.5 -right-2.5 w-5 h-5 bg-white border-2 border-cyan-500 rounded-sm cursor-nwse-resize shadow hover:scale-125 transition-transform touch-none"
                        title={isFa ? 'تغییر اندازه' : 'Resize'}
                      />

                      {/* Rotation Handle (Top Center) */}
                      <div className="absolute -top-8 left-1/2 -translate-x-1/2 flex flex-col items-center touch-none">
                        <div 
                          onMouseDown={handleRotateHandleMouseDown}
                          onTouchStart={handleRotateHandleTouchStart}
                          className="w-5 h-5 rounded-full bg-amber-400 border-2 border-slate-950 cursor-grab active:cursor-grabbing shadow hover:scale-125 transition-transform flex items-center justify-center"
                          title={isFa ? 'برای چرخش بکشید (Drag to Rotate)' : 'Drag to Rotate'}
                        >
                          <RotateCw className="w-3 h-3 text-slate-950" />
                        </div>
                        <div className="w-[1px] h-3 bg-amber-400" />
                      </div>
                    </>
                  )}

                  {/* Quick Unlock Button on Locked Gizmo */}
                  {isSelectedLayerLocked && onToggleLayerLock && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLayerLock(selectedLayer.ind);
                      }}
                      className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-[10px] flex items-center gap-1 shadow-lg pointer-events-auto whitespace-nowrap active:scale-95 transition"
                    >
                      <Unlock className="w-3 h-3" />
                      <span>{isFa ? 'باز کردن قفل' : 'Unlock'}</span>
                    </button>
                  )}

                  {/* Live Coordinates Tooltip */}
                  <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-slate-950/90 text-cyan-300 text-[10px] font-mono px-2 py-0.5 rounded border border-cyan-500/40 pointer-events-none shadow">
                    X: {layerTransform.posX} | Y: {layerTransform.posY} | {Math.round(layerTransform.scaleX)}%
                  </div>
                </div>
              </div>
            )}

            {/* Active Selected Layer Top Badge */}
            {selectedLayer && (
              <div className="absolute top-2 end-2 pointer-events-none z-10">
                <div className={`flex items-center gap-1.5 ${isSelectedLayerLocked ? 'bg-amber-950/90 border-amber-400/80' : 'bg-slate-950/90 border-cyan-400/60'} border px-2.5 py-1 rounded-lg backdrop-blur-md shadow-lg`}>
                  {isSelectedLayerLocked ? (
                    <Lock className="w-3 h-3 text-amber-400" />
                  ) : (
                    <div className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                  )}
                  <span className={`text-[10px] font-bold ${isSelectedLayerLocked ? 'text-amber-300' : 'text-cyan-300'} font-mono`}>
                    {selectedLayer.nm || `Layer #${selectedLayer.ind}`}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FLOATING PRECISION NUDGE D-PAD CONTROLLER */}
      {showNudgePad && selectedLayer && (
        <div className="absolute top-16 end-3 z-30 bg-slate-900/95 backdrop-blur-md border border-cyan-500/50 p-2.5 rounded-2xl shadow-2xl flex flex-col items-center gap-2 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between w-full text-[11px] font-bold text-slate-300 border-b border-slate-800 pb-1">
            <span className="flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isFa ? 'جابجایی دقیق با دست' : 'Precision Nudge'}</span>
            </span>
            <button 
              onClick={() => setShowNudgePad(false)} 
              className="text-slate-400 hover:text-white p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Step Selector: 1px, 5px, 20px */}
          <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px] font-mono">
            {[1, 5, 20, 50].map((step) => (
              <button
                key={`nudge-step-${step}`}
                onClick={() => setNudgeStep(step)}
                className={`px-2 py-0.5 rounded transition ${nudgeStep === step ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {step}px
              </button>
            ))}
          </div>

          {/* Cross Direction D-Pad Buttons */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950/80 rounded-xl border border-slate-800/80">
            <div />
            <button
              onClick={() => handleNudge(0, -nudgeStep)}
              disabled={isSelectedLayerLocked}
              className="p-2.5 bg-slate-800 hover:bg-cyan-600 text-slate-100 hover:text-slate-950 rounded-lg flex items-center justify-center transition active:scale-95 disabled:opacity-30 shadow"
              title={isFa ? `بالا (${nudgeStep}px)` : `Up (${nudgeStep}px)`}
            >
              <ChevronUp className="w-4 h-4 font-bold" />
            </button>
            <div />

            <button
              onClick={() => handleNudge(-nudgeStep, 0)}
              disabled={isSelectedLayerLocked}
              className="p-2.5 bg-slate-800 hover:bg-cyan-600 text-slate-100 hover:text-slate-950 rounded-lg flex items-center justify-center transition active:scale-95 disabled:opacity-30 shadow"
              title={isFa ? `چپ (${nudgeStep}px)` : `Left (${nudgeStep}px)`}
            >
              <ChevronLeft className="w-4 h-4 font-bold" />
            </button>

            <button
              onClick={handleQuickCenter}
              disabled={isSelectedLayerLocked}
              className="p-2 bg-slate-800 hover:bg-amber-500 text-amber-400 hover:text-slate-950 rounded-lg flex items-center justify-center transition active:scale-95 disabled:opacity-30 text-[10px] font-bold"
              title={isFa ? 'مرکز (۲۵۶, ۲۵۶)' : 'Center'}
            >
              <Target className="w-4 h-4" />
            </button>

            <button
              onClick={() => handleNudge(nudgeStep, 0)}
              disabled={isSelectedLayerLocked}
              className="p-2.5 bg-slate-800 hover:bg-cyan-600 text-slate-100 hover:text-slate-950 rounded-lg flex items-center justify-center transition active:scale-95 disabled:opacity-30 shadow"
              title={isFa ? `راست (${nudgeStep}px)` : `Right (${nudgeStep}px)`}
            >
              <ChevronRight className="w-4 h-4 font-bold" />
            </button>

            <div />
            <button
              onClick={() => handleNudge(0, nudgeStep)}
              disabled={isSelectedLayerLocked}
              className="p-2.5 bg-slate-800 hover:bg-cyan-600 text-slate-100 hover:text-slate-950 rounded-lg flex items-center justify-center transition active:scale-95 disabled:opacity-30 shadow"
              title={isFa ? `پایین (${nudgeStep}px)` : `Down (${nudgeStep}px)`}
            >
              <ChevronDown className="w-4 h-4 font-bold" />
            </button>
            <div />
          </div>

          <div className="text-[10px] font-mono text-cyan-300 text-center">
            X: {layerTransform.posX} | Y: {layerTransform.posY}
          </div>
        </div>
      )}

      {/* FLOATING ON-CANVAS QUICK-EDIT ACTION BAR (HUD) */}
      {selectedLayer && (
        <div className="absolute bottom-14 z-30 flex flex-col items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          
          {/* Quick Inline Text Popover */}
          {showTextPopover && selectedLayer.ty === 5 && (
            <div className="bg-slate-900 border border-cyan-500/50 p-2.5 rounded-xl shadow-2xl flex items-center gap-2 backdrop-blur-md">
              <input
                type="text"
                value={inlineTextValue}
                onChange={(e) => setInlineTextValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApplyInlineText()}
                placeholder={isFa ? 'متن جدید را وارد کنید...' : 'Enter new text...'}
                className="bg-slate-950 border border-slate-700 text-slate-100 px-3 py-1.5 rounded-lg text-xs font-medium w-48 focus:outline-none focus:border-cyan-400"
                autoFocus
              />
              <button
                type="button"
                onClick={handleApplyInlineText}
                className="px-2.5 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg text-xs font-bold transition"
              >
                {isFa ? 'اعمال' : 'Apply'}
              </button>
              <button
                type="button"
                onClick={() => setShowTextPopover(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Quick Color Swatches Popover */}
          {showColorPopover && onUpdateLayerColor && (
            <div className="bg-slate-900 border border-cyan-500/50 p-2.5 rounded-xl shadow-2xl flex flex-col gap-2 backdrop-blur-md">
              <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
                <span>{isFa ? 'رنگ سریع لایه:' : 'Quick Recolor:'}</span>
                <button onClick={() => setShowColorPopover(false)} className="text-slate-400 hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="flex gap-1.5 flex-wrap max-w-xs">
                {TELEGRAM_PRESET_COLORS.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => {
                      if (selectedLayer.ty === 5 && onUpdateLayerText) {
                        onUpdateLayerText(selectedLayer.ind, { fontColorHex: hex });
                      } else {
                        onUpdateLayerColor(selectedLayer.ind, hex);
                      }
                    }}
                    style={{ backgroundColor: hex }}
                    className="w-5 h-5 rounded-md border border-slate-700 hover:scale-125 transition-transform"
                    title={hex}
                  />
                ))}
              </div>

              {onOpenImageColorPicker && (
                <button
                  type="button"
                  onClick={() => {
                    setShowColorPopover(false);
                    onOpenImageColorPicker(selectedLayer.ind);
                  }}
                  className="w-full py-1.5 px-2 bg-gradient-to-r from-cyan-950 to-indigo-950 hover:from-cyan-900 hover:to-indigo-900 text-cyan-300 border border-cyan-500/40 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-xs"
                >
                  <Pipette className="w-3.5 h-3.5 text-cyan-400" />
                  <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
                  <span>{isFa ? 'انتخاب رنگ از گالری / عکس 🖼️' : 'Pick from Image / Gallery 🖼️'}</span>
                </button>
              )}
            </div>
          )}

          {/* Main Floating Tool HUD */}
          <div className="flex items-center gap-1.5 bg-slate-900/95 backdrop-blur-md border border-cyan-500/40 rounded-2xl p-1.5 shadow-2xl max-w-[calc(100vw-32px)] overflow-x-auto">
            
            {/* Lock / Unlock Toggle Button */}
            {onToggleLayerLock && (
              <button
                onClick={() => onToggleLayerLock(selectedLayer.ind)}
                className={`p-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
                  isSelectedLayerLocked 
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-lg ring-1 ring-amber-400' 
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
                title={isFa ? (isSelectedLayerLocked ? 'باز کردن قفل این لایه' : 'قفل کردن لایه برای جلوگیری از جابجایی با دست یا ماوس') : 'Lock / Unlock Layer'}
              >
                {isSelectedLayerLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isSelectedLayerLocked ? (isFa ? 'قفل شده' : 'Locked') : (isFa ? 'قفل' : 'Lock')}</span>
              </button>
            )}

            {/* Quick Text Edit Button (if text layer) */}
            {selectedLayer.ty === 5 && (
              <button
                onClick={() => {
                  setShowTextPopover(!showTextPopover);
                  setShowColorPopover(false);
                }}
                className={`p-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${showTextPopover ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-slate-800 text-cyan-300 hover:bg-slate-700'}`}
                title={isFa ? 'ویرایش مستقیم متن' : 'Edit Text'}
              >
                <Type className="w-3.5 h-3.5" />
                <span>{isFa ? 'ویرایش متن' : 'Edit Text'}</span>
              </button>
            )}

            {/* Quick Recolor Button */}
            {onUpdateLayerColor && (
              <button
                onClick={() => {
                  setShowColorPopover(!showColorPopover);
                  setShowTextPopover(false);
                }}
                className={`p-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${showColorPopover ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
                title={isFa ? 'تغییر سریع رنگ' : 'Recolor'}
              >
                <Palette className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden sm:inline">{isFa ? 'رنگ' : 'Color'}</span>
              </button>
            )}

            <div className="w-[1px] h-4 bg-slate-800 mx-0.5 shrink-0" />

            {/* Center to Canvas (256, 256) */}
            <button
              id="btn-quick-center"
              onClick={handleQuickCenter}
              disabled={isSelectedLayerLocked}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition disabled:opacity-30 shrink-0"
              title={isFa ? 'مرکز قرار دادن روی بوم (X:256, Y:256)' : 'Center Layer (256, 256)'}
            >
              <Target className="w-3.5 h-3.5 text-amber-400" />
            </button>

            {/* Quick Scale Group */}
            <div className={`flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800 gap-0.5 shrink-0 ${isSelectedLayerLocked ? 'opacity-40 pointer-events-none' : ''}`}>
              <button
                id="btn-quick-scale-down"
                onClick={() => handleQuickScale('down')}
                disabled={isSelectedLayerLocked}
                className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition"
                title={isFa ? 'کوچک کردن لایه (-15%)' : 'Scale Down (-15%)'}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              
              <span className="text-[11px] font-mono text-cyan-300 px-1.5 min-w-[38px] text-center font-bold" dir="ltr">
                {Math.round(layerTransform.scaleX)}%
              </span>

              <button
                id="btn-quick-scale-up"
                onClick={() => handleQuickScale('up')}
                disabled={isSelectedLayerLocked}
                className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition"
                title={isFa ? 'بزرگ کردن لایه (+15%)' : 'Scale Up (+15%)'}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Presets Menu */}
            <div className={`hidden sm:flex items-center gap-0.5 bg-slate-950 p-0.5 rounded-xl border border-slate-800 text-[10px] font-mono shrink-0 ${isSelectedLayerLocked ? 'opacity-40 pointer-events-none' : ''}`}>
              <button
                onClick={() => handleSetExactScale(50)}
                disabled={isSelectedLayerLocked}
                className="px-1.5 py-1 hover:bg-slate-800 text-slate-400 hover:text-cyan-300 rounded transition"
                title="50%"
              >
                50%
              </button>
              <button
                onClick={() => handleSetExactScale(100)}
                disabled={isSelectedLayerLocked}
                className="px-1.5 py-1 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 rounded transition font-bold"
                title="100%"
              >
                100%
              </button>
              <button
                onClick={() => handleSetExactScale(150)}
                disabled={isSelectedLayerLocked}
                className="px-1.5 py-1 hover:bg-slate-800 text-slate-400 hover:text-cyan-300 rounded transition"
                title="150%"
              >
                150%
              </button>
            </div>

            {/* Rotate 90 deg */}
            <button
              id="btn-quick-rotate"
              onClick={() => handleQuickRotate(90)}
              disabled={isSelectedLayerLocked}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition disabled:opacity-30 shrink-0"
              title={isFa ? 'چرخش ۹۰ درجه' : 'Rotate 90°'}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            {/* Flip Horizontal */}
            <button
              id="btn-quick-flip"
              onClick={handleQuickFlipX}
              disabled={isSelectedLayerLocked}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition disabled:opacity-30 shrink-0"
              title={isFa ? 'قرینه / معکوس افقی (Flip X)' : 'Flip Horizontal'}
            >
              <FlipHorizontal className="w-3.5 h-3.5" />
            </button>

            <div className="w-[1px] h-4 bg-slate-800 mx-0.5 shrink-0" />

            {/* Replace Layer Content */}
            {onOpenReplaceLayer && (
              <button
                id="btn-quick-replace"
                onClick={() => onOpenReplaceLayer(selectedLayer.ind)}
                className="flex items-center gap-1 py-1.5 px-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold transition active:scale-95 shadow-sm shrink-0"
                title={isFa ? 'جایگزینی محتوای این لایه با SVG، عکس، شکل یا متن' : 'Replace Layer Content with SVG, Image, Shape, or Text'}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isFa ? 'جایگزینی' : 'Replace'}</span>
              </button>
            )}

            {/* Duplicate */}
            {onDuplicateLayer && (
              <button
                id="btn-quick-duplicate"
                onClick={() => onDuplicateLayer(selectedLayer.ind)}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition shrink-0"
                title={isFa ? 'تکثیر لایه (Duplicate)' : 'Duplicate'}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Visibility */}
            {onToggleLayerVisibility && (
              <button
                onClick={() => onToggleLayerVisibility(selectedLayer.ind)}
                className={`p-2 rounded-xl transition shrink-0 ${selectedLayer.hd ? 'bg-amber-950/60 text-amber-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}
                title={isFa ? (selectedLayer.hd ? 'نمایش لایه' : 'مخفی کردن لایه') : 'Toggle Visibility'}
              >
                {selectedLayer.hd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            )}

            {/* Delete */}
            {onDeleteLayer && (
              <button
                onClick={() => onDeleteLayer(selectedLayer.ind)}
                className="p-2 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40 rounded-xl transition shrink-0"
                title={isFa ? 'حذف این لایه' : 'Delete Layer'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

          </div>
        </div>
      )}

      {/* Bottom Canvas Info Status Bar */}
      <div className="absolute bottom-2 start-3 z-10 flex items-center gap-3 text-xs text-slate-400 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 shadow max-w-[calc(100%-24px)] overflow-x-auto">
        <span>
          {isFa ? 'فریم کنونی:' : 'Frame:'} <strong className="text-cyan-300 font-mono">{currentFrame}</strong> / {lottieData.op || 60}
        </span>
        <span className="text-slate-700">•</span>
        <span className="hidden sm:inline">
          {isFa ? 'تعداد لایه‌ها:' : 'Layers:'} <strong className="text-slate-100 font-mono">{lottieData.layers.length}</strong>
        </span>
        {selectedLayer && (
          <>
            <span className="text-slate-700">•</span>
            <span className={`${isSelectedLayerLocked ? 'text-amber-300' : 'text-cyan-300'} font-mono font-medium flex items-center gap-1`}>
              {isSelectedLayerLocked && <Lock className="w-3 h-3 text-amber-400" />}
              <span>{isFa ? 'لایه فعال:' : 'Active:'} {selectedLayer.nm}</span>
            </span>
            <span className="text-slate-700">•</span>
            <span className="text-slate-300 font-mono text-[11px]">
              (X: {layerTransform.posX}, Y: {layerTransform.posY})
            </span>
          </>
        )}
      </div>
    </div>
  );
};
