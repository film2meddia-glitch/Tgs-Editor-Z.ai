import React, { useState, useEffect } from 'react';
import {
  Layers,
  Folder,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Plus,
  Square,
  Circle,
  Star,
  PaintBucket,
  PenTool,
  Move,
  Scissors,
  Sparkles,
  ExternalLink,
  Edit3,
  Check,
  X,
  Palette
} from 'lucide-react';
import { LottieLayer, LottieAnimation } from '../types/tgs';
import { rgbToHex, hexToRgb, detectGradientStopCount, getLayerSplittableInfo } from '../utils/tgsConverter';

const QUICK_COLORS = [
  '#24A1DE', '#0088CC', '#F59E0B', '#EF4444',
  '#10B981', '#8B5CF6', '#EC4899', '#F97316',
  '#0F172A', '#FFFFFF', '#000000', '#64748B'
];

interface VectorShapesInspectorProps {
  layer: LottieLayer;
  lottieData: LottieAnimation;
  lang: 'fa' | 'en';
  onUpdateLayerShapes: (layerIndex: number, newShapes: any[]) => void;
  onPromoteShapeToLayer?: (layerIndex: number, shapePath: number[]) => void;
  onSplitShapeLayer?: (layerIndex: number) => void;
}

interface ShapeItemNode {
  item: any;
  path: number[];
  depth: number;
  type: string;
  typeNameFa: string;
  typeNameEn: string;
  isGroup: boolean;
  children?: ShapeItemNode[];
}

interface GroupSubEntry {
  item: any;
  path: number[];
}

// Helpers to get and set properties by key
function getPropValue(prop: any, defaultVal: any = 0) {
  if (prop === undefined || prop === null) return defaultVal;
  if (prop.k !== undefined) {
    if (typeof prop.k === 'number' || typeof prop.k === 'string' || typeof prop.k === 'boolean') return prop.k;
    if (Array.isArray(prop.k)) {
      if (prop.k.length > 0 && typeof prop.k[0] === 'number') return prop.k;
      if (prop.k.length > 0 && prop.k[0]?.s !== undefined) return prop.k[0].s;
    }
  }
  return prop;
}

function getColorHexFromProp(prop: any, defaultHex = '#24A1DE'): string {
  if (!prop) return defaultHex;
  const k = prop.k !== undefined ? prop.k : prop;
  let raw: number[] | null = null;
  if (Array.isArray(k)) {
    if (typeof k[0] === 'number') {
      raw = k;
    } else if (k[0] && typeof k[0] === 'object' && Array.isArray(k[0].s)) {
      raw = k[0].s;
    }
  }
  if (raw && raw.length >= 3) {
    const r = raw[0] <= 1.0 ? raw[0] : raw[0] / 255;
    const g = raw[1] <= 1.0 ? raw[1] : raw[1] / 255;
    const b = raw[2] <= 1.0 ? raw[2] : raw[2] / 255;
    return rgbToHex(r, g, b);
  }
  return defaultHex;
}

function setColorInProp(prop: any, hex: string) {
  const [r, g, b] = hexToRgb(hex);
  if (!prop) {
    return { a: 0, k: [r, g, b, 1] };
  }
  const clone = JSON.parse(JSON.stringify(prop));
  if (clone.k !== undefined) {
    if (Array.isArray(clone.k)) {
      if (typeof clone.k[0] === 'number') {
        clone.k = [r, g, b, clone.k[3] !== undefined ? clone.k[3] : 1];
      } else if (clone.k[0] && typeof clone.k[0] === 'object') {
        clone.k.forEach((kf: any) => {
          if (Array.isArray(kf.s)) {
            kf.s = [r, g, b, kf.s[3] !== undefined ? kf.s[3] : 1];
          }
          if (Array.isArray(kf.e)) {
            kf.e = [r, g, b, kf.e[3] !== undefined ? kf.e[3] : 1];
          }
        });
      }
    } else {
      clone.k = [r, g, b, 1];
    }
  } else {
    clone.k = [r, g, b, 1];
  }
  return clone;
}

function setScalarInProp(prop: any, val: number) {
  if (!prop) return { a: 0, k: val };
  const clone = JSON.parse(JSON.stringify(prop));
  if (clone.k !== undefined) {
    if (typeof clone.k === 'number') {
      clone.k = val;
    } else if (Array.isArray(clone.k)) {
      if (typeof clone.k[0] === 'number') {
        clone.k[0] = val;
      } else if (clone.k[0] && typeof clone.k[0] === 'object') {
        clone.k.forEach((kf: any) => {
          if (typeof kf.s === 'number') kf.s = val;
          else if (Array.isArray(kf.s)) kf.s[0] = val;
          if (typeof kf.e === 'number') kf.e = val;
          else if (Array.isArray(kf.e)) kf.e[0] = val;
        });
      }
    }
  } else {
    clone.k = val;
  }
  return clone;
}

function setVec2InProp(prop: any, x: number, y: number) {
  if (!prop) return { a: 0, k: [x, y] };
  const clone = JSON.parse(JSON.stringify(prop));
  if (clone.k !== undefined) {
    if (Array.isArray(clone.k)) {
      if (typeof clone.k[0] === 'number') {
        clone.k[0] = x;
        clone.k[1] = y;
      } else if (clone.k[0] && typeof clone.k[0] === 'object') {
        clone.k.forEach((kf: any) => {
          if (Array.isArray(kf.s)) {
            kf.s[0] = x;
            kf.s[1] = y;
          }
          if (Array.isArray(kf.e)) {
            kf.e[0] = x;
            kf.e[1] = y;
          }
        });
      }
    }
  } else {
    clone.k = [x, y];
  }
  return clone;
}

function extractGradientStops(item: any): { index: number; offset: number; hex: string }[] {
  if (!item || !item.g || !item.g.k) return [];
  const rawK = item.g.k.k !== undefined ? item.g.k.k : item.g.k;
  let arr: number[] | null = null;
  if (Array.isArray(rawK)) {
    if (typeof rawK[0] === 'number') {
      arr = rawK;
    } else if (rawK[0] && typeof rawK[0] === 'object' && Array.isArray(rawK[0].s)) {
      arr = rawK[0].s;
    }
  }
  if (!arr || arr.length < 4) return [];
  const p = item.g.p || detectGradientStopCount(arr);
  const stops: { index: number; offset: number; hex: string }[] = [];
  for (let i = 0; i < p && i * 4 + 3 < arr.length; i++) {
    const offset = typeof arr[i * 4] === 'number' ? arr[i * 4] : i / Math.max(1, p - 1);
    const r = arr[i * 4 + 1];
    const g = arr[i * 4 + 2];
    const b = arr[i * 4 + 3];
    if (typeof r === 'number' && typeof g === 'number' && typeof b === 'number') {
      stops.push({
        index: i,
        offset,
        hex: rgbToHex(r <= 1 ? r : r / 255, g <= 1 ? g : g / 255, b <= 1 ? b : b / 255),
      });
    }
  }
  return stops;
}

function setGradientStopColorInItem(item: any, stopIdx: number, hex: string): any {
  const clone = JSON.parse(JSON.stringify(item));
  if (!clone?.g?.k) return clone;
  const [r, g, b] = hexToRgb(hex);
  const applyToArr = (arr: any[]) => {
    if (!Array.isArray(arr) || stopIdx * 4 + 3 >= arr.length) return;
    arr[stopIdx * 4 + 1] = r;
    arr[stopIdx * 4 + 2] = g;
    arr[stopIdx * 4 + 3] = b;
  };
  const target = clone.g.k.k !== undefined ? clone.g.k : clone.g;
  if (Array.isArray(target.k)) {
    if (typeof target.k[0] === 'number') {
      applyToArr(target.k);
    } else {
      target.k.forEach((kf: any) => {
        if (Array.isArray(kf?.s)) applyToArr(kf.s);
        if (Array.isArray(kf?.e)) applyToArr(kf.e);
      });
    }
  }
  return clone;
}

function collectGroupEntries(groupItem: any, basePath: number[]) {
  const fills: GroupSubEntry[] = [];
  const strokes: GroupSubEntry[] = [];
  const gradients: GroupSubEntry[] = [];
  let transform: GroupSubEntry | null = null;

  const walk = (items: any[], currentPath: number[], isRootLevel: boolean) => {
    if (!Array.isArray(items)) return;
    items.forEach((child, idx) => {
      if (!child || typeof child !== 'object') return;
      const p = [...currentPath, idx];
      if (child.ty === 'fl') fills.push({ item: child, path: p });
      else if (child.ty === 'st') strokes.push({ item: child, path: p });
      else if (child.ty === 'gf' || child.ty === 'gs') gradients.push({ item: child, path: p });
      else if (child.ty === 'tr' && isRootLevel && !transform) transform = { item: child, path: p };
      else if (child.ty === 'gr' && Array.isArray(child.it)) walk(child.it, p, false);
    });
  };

  if (Array.isArray(groupItem?.it)) {
    walk(groupItem.it, basePath, true);
  }

  return { fills, strokes, gradients, transform: transform as GroupSubEntry | null };
}

function getGroupPreviewSwatches(item: any): string[] {
  const colors: string[] = [];
  const addHex = (hex: string) => {
    const clean = hex.toUpperCase();
    if (!colors.includes(clean) && colors.length < 4) colors.push(clean);
  };
  const walk = (node: any) => {
    if (!node || typeof node !== 'object' || colors.length >= 4) return;
    if ((node.ty === 'fl' || node.ty === 'st') && node.c) {
      addHex(getColorHexFromProp(node.c));
    } else if (node.ty === 'gf' || node.ty === 'gs') {
      extractGradientStops(node).forEach((s) => addHex(s.hex));
    } else if (Array.isArray(node.it)) {
      node.it.forEach(walk);
    }
  };
  walk(item);
  return colors;
}

function getShapeTypeInfo(item: any) {
  const ty = item?.ty;
  switch (ty) {
    case 'gr':
      return { type: 'gr', typeNameFa: 'گروه وکتور (زیرلایه)', typeNameEn: 'Vector Group', isGroup: true };
    case 'sh':
      return { type: 'sh', typeNameFa: 'مسیر وکتور (Path)', typeNameEn: 'Vector Path', isGroup: false };
    case 'rc':
      return { type: 'rc', typeNameFa: 'مستطیل (Rectangle)', typeNameEn: 'Rectangle', isGroup: false };
    case 'el':
      return { type: 'el', typeNameFa: 'بیضی/دایره (Ellipse)', typeNameEn: 'Ellipse', isGroup: false };
    case 'sr':
      return { type: 'sr', typeNameFa: 'ستاره/چندضلعی (PolyStar)', typeNameEn: 'PolyStar', isGroup: false };
    case 'fl':
      return { type: 'fl', typeNameFa: 'رنگ پرکردن (Fill)', typeNameEn: 'Fill Color', isGroup: false };
    case 'st':
      return { type: 'st', typeNameFa: 'حاشیه و خط (Stroke)', typeNameEn: 'Stroke Line', isGroup: false };
    case 'gf':
      return { type: 'gf', typeNameFa: 'گرادیانت پرکردن (Grad Fill)', typeNameEn: 'Gradient Fill', isGroup: false };
    case 'gs':
      return { type: 'gs', typeNameFa: 'گرادیانت خط (Grad Stroke)', typeNameEn: 'Gradient Stroke', isGroup: false };
    case 'tr':
      return { type: 'tr', typeNameFa: 'ترنسفرم داخلی (Transform)', typeNameEn: 'Transform', isGroup: false };
    case 'tm':
      return { type: 'tm', typeNameFa: 'برش مسیر (Trim Paths)', typeNameEn: 'Trim Paths', isGroup: false };
    case 'rd':
      return { type: 'rd', typeNameFa: 'گرد کردن گوشه (Round Corners)', typeNameEn: 'Round Corners', isGroup: false };
    default:
      return { type: ty || 'item', typeNameFa: `المان ${ty || 'نامشخص'}`, typeNameEn: `Item ${ty || 'Unknown'}`, isGroup: false };
  }
}

export const VectorShapesInspector: React.FC<VectorShapesInspectorProps> = ({
  layer,
  lottieData,
  lang,
  onUpdateLayerShapes,
  onPromoteShapeToLayer,
  onSplitShapeLayer,
}) => {
  const isFa = lang === 'fa';
  const shapes = Array.isArray(layer.shapes) ? layer.shapes : [];

  const [selectedPath, setSelectedPath] = useState<number[] | null>(shapes.length > 0 ? [0] : null);
  const [collapsedPaths, setCollapsedPaths] = useState<Record<string, boolean>>({});
  const [editingNamePath, setEditingNamePath] = useState<string | null>(null);
  const [tempName, setTempName] = useState<string>('');
  const [showAddMenu, setShowAddMenu] = useState<boolean>(false);

  // Reset selectedPath cleanly whenever the active layer switches
  useEffect(() => {
    const nextShapes = Array.isArray(layer.shapes) ? layer.shapes : [];
    setSelectedPath(nextShapes.length > 0 ? [0] : null);
    setEditingNamePath(null);
    setShowAddMenu(false);
  }, [layer.ind]);

  // Toggle Collapse
  const toggleCollapse = (pathKey: string) => {
    setCollapsedPaths((prev) => ({ ...prev, [pathKey]: !prev[pathKey] }));
  };

  // Helper to find an item by its path array
  const getItemByPath = (path: number[], currentShapes: any[] = shapes): any => {
    let curr: any = currentShapes;
    for (let i = 0; i < path.length; i++) {
      const idx = path[i];
      if (Array.isArray(curr)) {
        curr = curr[idx];
      } else if (curr && curr.it && Array.isArray(curr.it)) {
        curr = curr.it[idx];
      } else {
        return null;
      }
    }
    return curr;
  };

  // Helper to mutate shapes tree
  const updateItemByPath = (path: number[], updater: (item: any) => any) => {
    const cloneShapes = JSON.parse(JSON.stringify(shapes));

    if (path.length === 1) {
      cloneShapes[path[0]] = updater(cloneShapes[path[0]]);
      onUpdateLayerShapes(layer.ind, cloneShapes);
      return;
    }

    let targetArray: any = cloneShapes;
    for (let i = 0; i < path.length - 1; i++) {
      const idx = path[i];
      if (Array.isArray(targetArray)) {
        targetArray = targetArray[idx]?.it;
      } else if (targetArray && targetArray.it) {
        targetArray = targetArray.it[idx]?.it;
      }
    }

    const lastIdx = path[path.length - 1];
    if (Array.isArray(targetArray) && targetArray[lastIdx] !== undefined) {
      targetArray[lastIdx] = updater(targetArray[lastIdx]);
      onUpdateLayerShapes(layer.ind, cloneShapes);
    }
  };

  // Helper to batch-recolor every fill/gradient (and optionally stroke) inside a group node cleanly
  const recolorGroupByPath = (path: number[], hex: string, includeStrokes = false) => {
    updateItemByPath(path, (groupItem) => {
      const clone = JSON.parse(JSON.stringify(groupItem));
      const walkRecolor = (node: any) => {
        if (!node || typeof node !== 'object') return;
        if (node.ty === 'fl') {
          node.c = setColorInProp(node.c, hex);
        } else if (includeStrokes && node.ty === 'st') {
          node.c = setColorInProp(node.c, hex);
        } else if (node.ty === 'gf' || (includeStrokes && node.ty === 'gs')) {
          const stops = extractGradientStops(node);
          let updatedGrad = node;
          stops.forEach((st) => {
            updatedGrad = setGradientStopColorInItem(updatedGrad, st.index, hex);
          });
          Object.assign(node, updatedGrad);
        } else if (Array.isArray(node.it)) {
          node.it.forEach(walkRecolor);
        }
      };
      walkRecolor(clone);
      return clone;
    });
  };

  // Delete item by path
  const deleteItemByPath = (path: number[]) => {
    const cloneShapes = JSON.parse(JSON.stringify(shapes));
    if (path.length === 1) {
      cloneShapes.splice(path[0], 1);
      onUpdateLayerShapes(layer.ind, cloneShapes);
      setSelectedPath(cloneShapes.length > 0 ? [0] : null);
      return;
    }

    let targetArray: any = cloneShapes;
    for (let i = 0; i < path.length - 1; i++) {
      const idx = path[i];
      if (Array.isArray(targetArray)) {
        targetArray = targetArray[idx]?.it;
      } else if (targetArray && targetArray.it) {
        targetArray = targetArray.it[idx]?.it;
      }
    }

    const lastIdx = path[path.length - 1];
    if (Array.isArray(targetArray)) {
      targetArray.splice(lastIdx, 1);
      onUpdateLayerShapes(layer.ind, cloneShapes);
      const parentPath = path.slice(0, -1);
      setSelectedPath(parentPath.length > 0 ? parentPath : (cloneShapes.length > 0 ? [0] : null));
    }
  };

  // Duplicate item by path
  const duplicateItemByPath = (path: number[]) => {
    const cloneShapes = JSON.parse(JSON.stringify(shapes));
    if (path.length === 1) {
      const copy = JSON.parse(JSON.stringify(cloneShapes[path[0]]));
      if (copy.nm) copy.nm = `${copy.nm} (کپی)`;
      cloneShapes.splice(path[0] + 1, 0, copy);
      onUpdateLayerShapes(layer.ind, cloneShapes);
      setSelectedPath([path[0] + 1]);
      return;
    }

    let targetArray: any = cloneShapes;
    for (let i = 0; i < path.length - 1; i++) {
      const idx = path[i];
      if (Array.isArray(targetArray)) {
        targetArray = targetArray[idx]?.it;
      } else if (targetArray && targetArray.it) {
        targetArray = targetArray.it[idx]?.it;
      }
    }

    const lastIdx = path[path.length - 1];
    if (Array.isArray(targetArray)) {
      const copy = JSON.parse(JSON.stringify(targetArray[lastIdx]));
      if (copy.nm) copy.nm = `${copy.nm} (کپی)`;
      targetArray.splice(lastIdx + 1, 0, copy);
      onUpdateLayerShapes(layer.ind, cloneShapes);
      const newPath = [...path.slice(0, -1), lastIdx + 1];
      setSelectedPath(newPath);
    }
  };

  // Move item up / down
  const moveItem = (path: number[], direction: 'up' | 'down') => {
    const cloneShapes = JSON.parse(JSON.stringify(shapes));
    const targetIdx = path[path.length - 1];
    const newIdx = direction === 'up' ? targetIdx - 1 : targetIdx + 1;

    let targetArray: any = cloneShapes;
    if (path.length > 1) {
      for (let i = 0; i < path.length - 1; i++) {
        const idx = path[i];
        if (Array.isArray(targetArray)) {
          targetArray = targetArray[idx]?.it;
        } else if (targetArray && targetArray.it) {
          targetArray = targetArray.it[idx]?.it;
        }
      }
    }

    if (!Array.isArray(targetArray) || newIdx < 0 || newIdx >= targetArray.length) return;

    const [moved] = targetArray.splice(targetIdx, 1);
    targetArray.splice(newIdx, 0, moved);
    onUpdateLayerShapes(layer.ind, cloneShapes);
    setSelectedPath([...path.slice(0, -1), newIdx]);
  };

  // Add new shape element into current selection (or root)
  const addNewShapeElement = (type: 'rect' | 'circle' | 'star' | 'fill' | 'stroke' | 'group') => {
    const cloneShapes = JSON.parse(JSON.stringify(shapes));
    let newItem: any;

    if (type === 'group') {
      newItem = {
        ty: 'gr',
        nm: isFa ? `گروه وکتور ${cloneShapes.length + 1}` : `Vector Group ${cloneShapes.length + 1}`,
        np: 3,
        it: [
          {
            ty: 'rc',
            nm: isFa ? 'مستطیل ۱' : 'Rectangle 1',
            d: 1,
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [120, 120] },
            r: { a: 0, k: 12 },
          },
          {
            ty: 'fl',
            nm: isFa ? 'پرکردن ۱' : 'Fill 1',
            c: { a: 0, k: [0.14, 0.63, 0.87, 1] },
            o: { a: 0, k: 100 },
            r: 1,
          },
          {
            ty: 'tr',
            nm: isFa ? 'ترنسفرم' : 'Transform',
            p: { a: 0, k: [256, 256] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          }
        ]
      };
    } else if (type === 'rect') {
      newItem = {
        ty: 'rc',
        nm: isFa ? `مستطیل جدید` : `New Rectangle`,
        d: 1,
        p: { a: 0, k: [0, 0] },
        s: { a: 0, k: [100, 100] },
        r: { a: 0, k: 8 },
      };
    } else if (type === 'circle') {
      newItem = {
        ty: 'el',
        nm: isFa ? `دایره جدید` : `New Circle`,
        d: 1,
        p: { a: 0, k: [0, 0] },
        s: { a: 0, k: [100, 100] },
      };
    } else if (type === 'star') {
      newItem = {
        ty: 'sr',
        nm: isFa ? `ستاره جدید` : `New Star`,
        sy: 1,
        d: 1,
        pt: { a: 0, k: 5 },
        p: { a: 0, k: [0, 0] },
        r: { a: 0, k: 0 },
        ir: { a: 0, k: 30 },
        is: { a: 0, k: 0 },
        or: { a: 0, k: 70 },
        os: { a: 0, k: 0 },
      };
    } else if (type === 'fill') {
      newItem = {
        ty: 'fl',
        nm: isFa ? `رنگ پرکردن جدید` : `New Fill`,
        c: { a: 0, k: [0.14, 0.63, 0.87, 1] },
        o: { a: 0, k: 100 },
        r: 1,
      };
    } else if (type === 'stroke') {
      newItem = {
        ty: 'st',
        nm: isFa ? `خط دور جدید` : `New Stroke`,
        c: { a: 0, k: [1, 1, 1, 1] },
        o: { a: 0, k: 100 },
        w: { a: 0, k: 4 },
        lc: 2,
        lj: 2,
      };
    }

    // Insert into selected group or append to root
    const selectedItem = selectedPath ? getItemByPath(selectedPath, cloneShapes) : null;
    if (selectedItem && selectedItem.ty === 'gr' && Array.isArray(selectedItem.it)) {
      selectedItem.it.push(newItem);
      onUpdateLayerShapes(layer.ind, cloneShapes);
      setSelectedPath([...selectedPath!, selectedItem.it.length - 1]);
    } else {
      cloneShapes.push(newItem);
      onUpdateLayerShapes(layer.ind, cloneShapes);
      setSelectedPath([cloneShapes.length - 1]);
    }
    setShowAddMenu(false);
  };

  // Build recursive tree nodes
  const buildNodes = (items: any[], parentPath: number[] = [], depth: number = 0): ShapeItemNode[] => {
    return items.map((item, idx) => {
      const currentPath = [...parentPath, idx];
      const typeInfo = getShapeTypeInfo(item);
      const isGroup = typeInfo.isGroup && Array.isArray(item.it);
      return {
        item,
        path: currentPath,
        depth,
        type: typeInfo.type,
        typeNameFa: typeInfo.typeNameFa,
        typeNameEn: typeInfo.typeNameEn,
        isGroup,
        children: isGroup ? buildNodes(item.it, currentPath, depth + 1) : undefined,
      };
    });
  };

  const treeNodes = buildNodes(shapes);
  const resolvedSelectedPath = selectedPath && getItemByPath(selectedPath) ? selectedPath : (shapes.length > 0 ? [0] : null);
  const selectedItem = resolvedSelectedPath ? getItemByPath(resolvedSelectedPath) : null;
  const selectedTypeInfo = selectedItem ? getShapeTypeInfo(selectedItem) : null;

  const hasAnyGroups = shapes.some((s) => s?.ty === 'gr');
  const setAllGroupsCollapsed = (collapse: boolean) => {
    const next: Record<string, boolean> = {};
    const collect = (nodes: ShapeItemNode[]) => {
      nodes.forEach((n) => {
        if (n.isGroup) {
          next[n.path.join('-')] = collapse;
          if (n.children) collect(n.children);
        }
      });
    };
    collect(treeNodes);
    setCollapsedPaths(next);
  };

  // Render icon for item
  const renderItemIcon = (type: string, item: any) => {
    switch (type) {
      case 'gr':
        return <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
      case 'sh':
        return <PenTool className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
      case 'rc':
        return <Square className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
      case 'el':
        return <Circle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      case 'sr':
        return <Star className="w-3.5 h-3.5 text-yellow-400 shrink-0" />;
      case 'fl': {
        const hex = getColorHexFromProp(item.c);
        return (
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0 inline-block shadow-xs"
            style={{ backgroundColor: hex }}
            title={hex}
          />
        );
      }
      case 'st': {
        const hex = getColorHexFromProp(item.c);
        return (
          <span
            className="w-3.5 h-3.5 rounded-full border-2 shrink-0 inline-block"
            style={{ borderColor: hex, backgroundColor: 'transparent' }}
            title={`Stroke: ${hex}`}
          />
        );
      }
      case 'gf':
      case 'gs': {
        const stops = extractGradientStops(item);
        const bg = stops.length >= 2
          ? `linear-gradient(135deg, ${stops.map((s) => s.hex).join(', ')})`
          : undefined;
        return bg ? (
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0 inline-block shadow-xs"
            style={{ background: bg }}
            title="Gradient"
          />
        ) : (
          <Sparkles className="w-3.5 h-3.5 text-pink-400 shrink-0" />
        );
      }
      case 'tr':
        return <Move className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
      case 'tm':
        return <Scissors className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
      default:
        return <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    }
  };

  // Render tree item recursively
  const renderTreeItem = (node: ShapeItemNode) => {
    const pathKey = node.path.join('-');
    const isSelected = resolvedSelectedPath ? resolvedSelectedPath.join('-') === pathKey : false;
    const isCollapsed = collapsedPaths[pathKey];
    const isHidden = Boolean(node.item.hd);
    const groupColors = node.isGroup ? getGroupPreviewSwatches(node.item) : [];

    return (
      <div key={`node-${pathKey}`} className="flex flex-col">
        <div
          onClick={() => setSelectedPath(node.path)}
          className={`group flex items-center justify-between px-2 py-1.5 rounded-xl border text-xs transition cursor-pointer gap-1.5 ${
            isSelected
              ? 'bg-cyan-950/90 border-cyan-400 shadow-md text-cyan-100 ring-1 ring-cyan-500/40'
              : isHidden
              ? 'bg-slate-900/35 border-slate-800/70 text-slate-500 hover:bg-slate-800/60'
              : 'bg-slate-900/60 hover:bg-slate-800/80 border-slate-800 text-slate-300'
          }`}
          style={{ marginRight: isFa ? `${node.depth * 12}px` : 0, marginLeft: !isFa ? `${node.depth * 12}px` : 0 }}
        >
          {/* Left: Expand toggle, Icon, Name, Color preview dots */}
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {node.isGroup ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(pathKey);
                }}
                className="p-0.5 rounded text-slate-400 hover:text-white shrink-0"
              >
                {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            ) : (
              <span className="w-3.5 inline-block shrink-0" />
            )}

            {renderItemIcon(node.type, node.item)}

            {editingNamePath === pathKey ? (
              <div className="flex items-center gap-1 flex-1" onClick={(e) => e.stopPropagation()}>
                <input
                  type="text"
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      updateItemByPath(node.path, (item) => ({ ...item, nm: tempName }));
                      setEditingNamePath(null);
                    } else if (e.key === 'Escape') {
                      setEditingNamePath(null);
                    }
                  }}
                  className="bg-slate-950 border border-cyan-500 rounded px-1 py-0.5 text-xs text-white flex-1 focus:outline-none min-w-0"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => {
                    updateItemByPath(node.path, (item) => ({ ...item, nm: tempName }));
                    setEditingNamePath(null);
                  }}
                  className="p-0.5 text-emerald-400 hover:text-white"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingNamePath(null)}
                  className="p-0.5 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <span className="font-semibold truncate">
                  {node.item.nm || (isFa ? node.typeNameFa : node.typeNameEn)}
                </span>
                {groupColors.length > 0 && (
                  <span className="flex items-center gap-0.5 shrink-0">
                    {groupColors.map((hex, cIdx) => (
                      <span
                        key={`${pathKey}-dot-${cIdx}`}
                        className="w-2.5 h-2.5 rounded-full border border-white/40 inline-block"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </span>
                )}
                {node.isGroup && (
                  <span className="text-[10px] px-1 bg-amber-950/70 text-amber-300 rounded font-mono border border-amber-800/40 shrink-0">
                    {node.item.it?.length || 0}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right: Quick actions (Move Up/Down, Duplicate, Eye, Rename, Delete) */}
          <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => moveItem(node.path, 'up')}
              className="p-1 text-slate-500 hover:text-cyan-300 transition hidden sm:inline-flex"
              title={isFa ? 'انتقال به بالاتر' : 'Move Up'}
            >
              <ChevronUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => moveItem(node.path, 'down')}
              className="p-1 text-slate-500 hover:text-cyan-300 transition hidden sm:inline-flex"
              title={isFa ? 'انتقال به پایین‌تر' : 'Move Down'}
            >
              <ChevronDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => duplicateItemByPath(node.path)}
              className="p-1 text-slate-500 hover:text-cyan-300 transition"
              title={isFa ? 'تکثیر این المان' : 'Duplicate'}
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                updateItemByPath(node.path, (item) => ({ ...item, hd: !item.hd }));
              }}
              className={`p-1 rounded transition ${
                isHidden ? 'text-amber-400 bg-amber-950/60' : 'text-slate-500 hover:text-slate-200'
              }`}
              title={isFa ? (isHidden ? 'نمایش این المان' : 'مخفی کردن این المان') : 'Toggle Visibility'}
            >
              {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            </button>

            {editingNamePath !== pathKey && (
              <button
                type="button"
                onClick={() => {
                  setEditingNamePath(pathKey);
                  setTempName(node.item.nm || (isFa ? node.typeNameFa : node.typeNameEn));
                }}
                className="p-1 text-slate-500 hover:text-cyan-300 transition"
                title={isFa ? 'ویرایش نام' : 'Rename'}
              >
                <Edit3 className="w-3 h-3" />
              </button>
            )}

            <button
              type="button"
              onClick={() => deleteItemByPath(node.path)}
              className="p-1 text-slate-500 hover:text-rose-400 transition"
              title={isFa ? 'حذف این المان' : 'Delete'}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Children if group is expanded */}
        {node.isGroup && !isCollapsed && node.children && (
          <div className="flex flex-col gap-1 mt-1 pr-1 border-r border-slate-800/80">
            {node.children.map((child) => renderTreeItem(child))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3 animate-in fade-in duration-150 pb-6">
      {/* Top Banner & Layer Info */}
      <div className="bg-slate-950/80 p-3 rounded-2xl border border-cyan-500/40 flex items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-400">
            <Layers className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-black text-slate-100 truncate">
              {isFa ? 'مدیریت لایه‌ها و اجزای داخل این وکتور' : 'Sub-Layers of this Vector'}
            </span>
            <span className="text-[10px] text-cyan-400 font-mono truncate">
              #{layer.ind} - {layer.nm || `Layer ${layer.ind}`} ({shapes.length} {isFa ? 'بخش اصلی' : 'shapes'})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onSplitShapeLayer && (shapes.length > 1 || getLayerSplittableInfo(layer, lottieData).isCompoundShape) && (
            <button
              type="button"
              onClick={() => onSplitShapeLayer(layer.ind)}
              className="px-2 py-1 bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-500/40 rounded-lg text-[10px] font-bold transition flex items-center gap-1"
              title={isFa ? 'تفکیک تمام بخش‌های وکتور به لایه‌های مستقل بوم' : 'Split all parts into separate layers'}
            >
              <Scissors className="w-3 h-3 text-indigo-400" />
              <span>{isFa ? 'تفکیک به لایه‌ها' : 'Split to Layers'}</span>
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddMenu(!showAddMenu)}
              className="px-2.5 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black rounded-lg text-xs transition flex items-center gap-1 shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'افزودن المان' : 'Add Shape'}</span>
            </button>

            {showAddMenu && (
              <div
                className="absolute left-0 mt-1 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1 z-50 flex flex-col gap-0.5"
                dir={isFa ? 'rtl' : 'ltr'}
              >
                <button
                  type="button"
                  onClick={() => addNewShapeElement('group')}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition"
                >
                  <Folder className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isFa ? '📁 گروه وکتور جدید (Group)' : 'Vector Group'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => addNewShapeElement('rect')}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition"
                >
                  <Square className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{isFa ? '⬛ مستطیل جدید (Rectangle)' : 'Rectangle'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => addNewShapeElement('circle')}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition"
                >
                  <Circle className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isFa ? '⚪ دایره/بیضی جدید (Ellipse)' : 'Ellipse'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => addNewShapeElement('star')}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition"
                >
                  <Star className="w-3.5 h-3.5 text-yellow-400" />
                  <span>{isFa ? '⭐ ستاره/چندضلعی (PolyStar)' : 'PolyStar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => addNewShapeElement('fill')}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition"
                >
                  <PaintBucket className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isFa ? '🎨 رنگ پرکردن (Fill)' : 'Fill Color'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => addNewShapeElement('stroke')}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition"
                >
                  <PenTool className="w-3.5 h-3.5 text-pink-400" />
                  <span>{isFa ? '✒️ خط دور (Stroke)' : 'Stroke Line'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Column: Tree list + Inspector */}
      <div className="flex flex-col gap-3">
        {/* TREE OF VECTOR SUB-LAYERS */}
        <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
          <div className="flex justify-between items-center text-xs pb-1 border-b border-slate-800/80 gap-2">
            <span className="text-slate-300 font-bold flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isFa ? 'درخت زیرلایه‌ها و اشکال وکتور:' : 'Vector Shapes Tree:'}</span>
            </span>
            {hasAnyGroups ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAllGroupsCollapsed(false)}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition cursor-pointer"
                >
                  {isFa ? 'باز کردن همه' : 'Expand'}
                </button>
                <button
                  type="button"
                  onClick={() => setAllGroupsCollapsed(true)}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition cursor-pointer"
                >
                  {isFa ? 'بستن همه' : 'Collapse'}
                </button>
              </div>
            ) : (
              <span className="text-[10px] text-slate-500 font-mono">
                {isFa ? 'روی هر المان کلیک کنید' : 'Click item to edit'}
              </span>
            )}
          </div>

          {treeNodes.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-900/40 rounded-xl border border-slate-800">
              {isFa ? 'هیچ المان شکلی در این لایه وجود ندارد. دکمه افزودن المان را بزنید!' : 'No shapes found in this layer.'}
            </div>
          ) : (
            <div className="flex flex-col gap-1 max-h-64 overflow-y-auto pr-1">
              {treeNodes.map((node) => renderTreeItem(node))}
            </div>
          )}
        </div>

        {/* SELECTED SUB-SHAPE INSPECTOR PANEL */}
        {selectedItem && resolvedSelectedPath && (
          <div className="bg-slate-950/80 p-3 rounded-2xl border border-cyan-500/50 flex flex-col gap-3 shadow-xl">
            {/* Header with Title & Quick Controls (Move, Duplicate, Delete, Promote) */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {renderItemIcon(selectedTypeInfo?.type || '', selectedItem)}
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-black text-slate-100 truncate">
                    {selectedItem.nm || (isFa ? selectedTypeInfo?.typeNameFa : selectedTypeInfo?.typeNameEn)}
                  </span>
                  <span className="text-[10px] text-cyan-400 font-mono">
                    {isFa ? selectedTypeInfo?.typeNameFa : selectedTypeInfo?.typeNameEn}
                  </span>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex items-center gap-1 shrink-0">
                {resolvedSelectedPath.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedPath(resolvedSelectedPath.slice(0, -1))}
                    className="px-1.5 py-1 bg-amber-950/70 hover:bg-amber-900 text-amber-300 border border-amber-600/40 rounded-lg text-[10px] font-bold transition cursor-pointer"
                    title={isFa ? 'بازگشت به گروه والد' : 'Up to parent group'}
                  >
                    {isFa ? 'والد' : 'Up'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => moveItem(resolvedSelectedPath, 'up')}
                  className="p-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-lg transition"
                  title={isFa ? 'انتقال به بالاتر' : 'Move Up'}
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(resolvedSelectedPath, 'down')}
                  className="p-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-lg transition"
                  title={isFa ? 'انتقال به پایین‌تر' : 'Move Down'}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateItemByPath(resolvedSelectedPath)}
                  className="p-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-lg transition"
                  title={isFa ? 'تکثیر این المان' : 'Duplicate'}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {onPromoteShapeToLayer && (
                  <button
                    type="button"
                    onClick={() => onPromoteShapeToLayer(layer.ind, resolvedSelectedPath)}
                    className="p-1 bg-indigo-950 hover:bg-indigo-900 text-indigo-300 border border-indigo-600/50 rounded-lg transition"
                    title={isFa ? 'مستقل کردن به عنوان یک لایه جداگانه در بوم' : 'Extract to separate layer'}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteItemByPath(resolvedSelectedPath)}
                  className="p-1 bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-600/50 rounded-lg transition"
                  title={isFa ? 'حذف این المان' : 'Delete'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Name Input */}
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">{isFa ? 'نام المان وکتور:' : 'Element Name:'}</label>
              <input
                type="text"
                value={selectedItem.nm || ''}
                onChange={(e) => updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, nm: e.target.value }))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {/* TYPE-SPECIFIC CONTROLS */}

            {/* 0. GROUP SUB-LAYER UNIFIED & PER-COLOR MANAGEMENT (gr) */}
            {selectedItem.ty === 'gr' && (() => {
              const entries = collectGroupEntries(selectedItem, resolvedSelectedPath);
              const firstColorHex = entries.fills[0]
                ? getColorHexFromProp(entries.fills[0].item.c)
                : entries.gradients[0]
                ? (extractGradientStops(entries.gradients[0].item)[0]?.hex || '#24A1DE')
                : entries.strokes[0]
                ? getColorHexFromProp(entries.strokes[0].item.c)
                : '#24A1DE';

              return (
                <div className="space-y-3">
                  {/* Master Quick Color for this Group Sub-layer */}
                  {(entries.fills.length > 0 || entries.gradients.length > 0 || entries.strokes.length > 0) && (
                    <div className="space-y-2 bg-slate-900/75 p-2.5 rounded-xl border border-amber-500/35">
                      <div className="flex items-center justify-between text-xs font-bold text-amber-200">
                        <span className="flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-amber-400" />
                          <span>{isFa ? 'تغییر رنگ سریع این زیرلایه (گروه):' : 'Quick Sub-Layer Recolor:'}</span>
                        </span>
                        <span className="font-mono text-cyan-400">{firstColorHex}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                          <input
                            type="color"
                            value={firstColorHex}
                            onChange={(e) =>
                              recolorGroupByPath(
                                resolvedSelectedPath,
                                e.target.value,
                                entries.fills.length === 0 && entries.gradients.length === 0
                              )
                            }
                            className="absolute -top-2 -left-2 w-12 h-12 cursor-pointer bg-transparent border-0"
                          />
                        </div>
                        <input
                          type="text"
                          dir="ltr"
                          value={firstColorHex}
                          onChange={(e) => {
                            if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value)) {
                              recolorGroupByPath(
                                resolvedSelectedPath,
                                e.target.value,
                                entries.fills.length === 0 && entries.gradients.length === 0
                              );
                            }
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 w-24 uppercase text-center"
                        />
                        <div className="flex items-center gap-1 flex-wrap">
                          {QUICK_COLORS.slice(0, 8).map((hex) => (
                            <button
                              key={`gr-master-${hex}`}
                              type="button"
                              onClick={() =>
                                recolorGroupByPath(
                                  resolvedSelectedPath,
                                  hex,
                                  entries.fills.length === 0 && entries.gradients.length === 0
                                )
                              }
                              style={{ backgroundColor: hex }}
                              className="w-5 h-5 rounded-md border border-slate-700 hover:scale-110 transition cursor-pointer"
                              title={hex}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Individual Fill Controls inside this Group */}
                  {entries.fills.map((entry, fIdx) => {
                    const hex = getColorHexFromProp(entry.item.c);
                    const opVal = Number(getPropValue(entry.item.o, 100));
                    return (
                      <div key={`gr-fl-${entry.path.join('-')}`} className="space-y-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                          <span className="truncate">{entry.item.nm || (isFa ? `رنگ داخل گروه #${fIdx + 1}` : `Fill #${fIdx + 1}`)}</span>
                          <span className="font-mono text-cyan-400">{hex}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="relative w-7 h-7 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                            <input
                              type="color"
                              value={hex}
                              onChange={(e) => {
                                const newC = setColorInProp(entry.item.c, e.target.value);
                                updateItemByPath(entry.path, (it) => ({ ...it, c: newC }));
                              }}
                              className="absolute -top-2 -left-2 w-11 h-11 cursor-pointer bg-transparent border-0"
                            />
                          </div>
                          <input
                            type="text"
                            dir="ltr"
                            value={hex}
                            onChange={(e) => {
                              if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value)) {
                                const newC = setColorInProp(entry.item.c, e.target.value);
                                updateItemByPath(entry.path, (it) => ({ ...it, c: newC }));
                              }
                            }}
                            className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 w-24 uppercase text-center"
                          />
                          <div className="flex-1 flex items-center gap-1.5" dir="ltr">
                            <span className="text-[10px] text-slate-400 font-mono">{opVal}%</span>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={opVal}
                              onChange={(e) => {
                                const newO = setScalarInProp(entry.item.o, Number(e.target.value));
                                updateItemByPath(entry.path, (it) => ({ ...it, o: newO }));
                              }}
                              className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Individual Gradient Controls inside this Group */}
                  {entries.gradients.map((entry, gIdx) => {
                    const stops = extractGradientStops(entry.item);
                    const gradBg = stops.length >= 2 ? `linear-gradient(90deg, ${stops.map((s) => `${s.hex} ${Math.round(s.offset * 100)}%`).join(', ')})` : undefined;
                    return (
                      <div key={`gr-grad-${entry.path.join('-')}`} className="space-y-2 bg-slate-900/60 p-2.5 rounded-xl border border-pink-500/30">
                        <div className="flex items-center justify-between text-xs font-bold text-pink-200">
                          <span className="truncate">{entry.item.nm || (isFa ? `گرادیانت #${gIdx + 1}` : `Gradient #${gIdx + 1}`)}</span>
                          <span className="text-[10px] font-mono text-pink-400">{stops.length} {isFa ? 'رنگ' : 'stops'}</span>
                        </div>
                        {gradBg && <div className="h-3 w-full rounded-md border border-slate-700" style={{ background: gradBg }} />}
                        <div className="flex flex-wrap gap-2">
                          {stops.map((st) => (
                            <label key={`gr-stop-${entry.path.join('-')}-${st.index}`} className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 cursor-pointer">
                              <input
                                type="color"
                                value={st.hex}
                                onChange={(e) =>
                                  updateItemByPath(entry.path, (it) => setGradientStopColorInItem(it, st.index, e.target.value))
                                }
                                className="w-5 h-5 rounded border-0 cursor-pointer bg-transparent"
                              />
                              <span className="text-[10px] font-mono text-slate-300 uppercase">{st.hex}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {/* Individual Stroke Controls inside this Group */}
                  {entries.strokes.map((entry, sIdx) => {
                    const hex = getColorHexFromProp(entry.item.c);
                    const widthVal = Number(getPropValue(entry.item.w, 2));
                    return (
                      <div key={`gr-st-${entry.path.join('-')}`} className="space-y-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                          <span className="truncate">{entry.item.nm || (isFa ? `خط دور #${sIdx + 1}` : `Stroke #${sIdx + 1}`)}</span>
                          <span className="font-mono text-cyan-400">{hex} • {widthVal}px</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="relative w-7 h-7 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                            <input
                              type="color"
                              value={hex}
                              onChange={(e) => {
                                const newC = setColorInProp(entry.item.c, e.target.value);
                                updateItemByPath(entry.path, (it) => ({ ...it, c: newC }));
                              }}
                              className="absolute -top-2 -left-2 w-11 h-11 cursor-pointer bg-transparent border-0"
                            />
                          </div>
                          <div className="flex-1 flex items-center gap-2" dir="ltr">
                            <span className="text-[10px] text-slate-400">W</span>
                            <input
                              type="range"
                              min="0"
                              max="30"
                              step="0.5"
                              value={widthVal}
                              onChange={(e) => {
                                const newW = setScalarInProp(entry.item.w, Number(e.target.value));
                                updateItemByPath(entry.path, (it) => ({ ...it, w: newW }));
                              }}
                              className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Direct Group Transform Controls (tr) */}
                  {entries.transform && (() => {
                    const trEntry = entries.transform;
                    const tr = trEntry.item;
                    const pos = Array.isArray(getPropValue(tr.p)) ? getPropValue(tr.p) : [0, 0];
                    const scale = Array.isArray(getPropValue(tr.s)) ? getPropValue(tr.s) : [100, 100];
                    const rot = Number(getPropValue(tr.r, 0));
                    const opac = Number(getPropValue(tr.o, 100));

                    return (
                      <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                          <Move className="w-3.5 h-3.5 text-cyan-400" />
                          <span>{isFa ? 'موقعیت، اندازه، چرخش و شفافیت گروه' : 'Group Position, Scale, Rotation & Opacity'}</span>
                        </span>

                        <div className="grid grid-cols-2 gap-2" dir="ltr">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Pos X</label>
                            <input
                              type="number"
                              value={Math.round(pos[0] * 100) / 100}
                              onChange={(e) => {
                                const newP = setVec2InProp(tr.p, Number(e.target.value), pos[1]);
                                updateItemByPath(trEntry.path, (it) => ({ ...it, p: newP }));
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Pos Y</label>
                            <input
                              type="number"
                              value={Math.round(pos[1] * 100) / 100}
                              onChange={(e) => {
                                const newP = setVec2InProp(tr.p, pos[0], Number(e.target.value));
                                updateItemByPath(trEntry.path, (it) => ({ ...it, p: newP }));
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2" dir="ltr">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Scale X (%)</label>
                            <input
                              type="number"
                              value={Math.round(scale[0] * 100) / 100}
                              onChange={(e) => {
                                const newS = setVec2InProp(tr.s, Number(e.target.value), scale[1]);
                                updateItemByPath(trEntry.path, (it) => ({ ...it, s: newS }));
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Scale Y (%)</label>
                            <input
                              type="number"
                              value={Math.round(scale[1] * 100) / 100}
                              onChange={(e) => {
                                const newS = setVec2InProp(tr.s, scale[0], Number(e.target.value));
                                updateItemByPath(trEntry.path, (it) => ({ ...it, s: newS }));
                              }}
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-300">
                            <span>{isFa ? 'زاویه چرخش:' : 'Rotation:'}</span>
                            <span className="font-mono text-cyan-400">{rot}°</span>
                          </div>
                          <input
                            type="range"
                            min="-180"
                            max="180"
                            value={rot}
                            onChange={(e) => {
                              const newR = setScalarInProp(tr.r, Number(e.target.value));
                              updateItemByPath(trEntry.path, (it) => ({ ...it, r: newR }));
                            }}
                            className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-300">
                            <span>{isFa ? 'شفافیت این گروه:' : 'Group Opacity:'}</span>
                            <span className="font-mono text-cyan-400">{opac}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={opac}
                            onChange={(e) => {
                              const newO = setScalarInProp(tr.o, Number(e.target.value));
                              updateItemByPath(trEntry.path, (it) => ({ ...it, o: newO }));
                            }}
                            className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

            {/* 1. FILL PROPERTIES */}
            {selectedItem.ty === 'fl' && (
              <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <div className="flex justify-between items-center text-xs font-bold text-slate-200">
                  <span>{isFa ? 'رنگ پرکردن (Fill Color)' : 'Fill Color'}</span>
                  <span className="font-mono text-cyan-400">{getColorHexFromProp(selectedItem.c)}</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                    <input
                      type="color"
                      value={getColorHexFromProp(selectedItem.c)}
                      onChange={(e) => {
                        const newProp = setColorInProp(selectedItem.c, e.target.value);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, c: newProp }));
                      }}
                      className="absolute -top-2 -left-2 w-12 h-12 cursor-pointer bg-transparent border-0"
                    />
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    value={getColorHexFromProp(selectedItem.c)}
                    onChange={(e) => {
                      const newProp = setColorInProp(selectedItem.c, e.target.value);
                      updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, c: newProp }));
                    }}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 w-24 uppercase text-center"
                  />
                </div>

                {/* Quick Swatches */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {QUICK_COLORS.map((hex) => (
                    <button
                      key={`sub-fl-${hex}`}
                      type="button"
                      onClick={() => {
                        const newProp = setColorInProp(selectedItem.c, hex);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, c: newProp }));
                      }}
                      style={{ backgroundColor: hex }}
                      className="w-5 h-5 rounded-md border border-slate-700 hover:scale-110 active:scale-95 transition"
                      title={hex}
                    />
                  ))}
                </div>

                {/* Opacity */}
                <div className="pt-2 border-t border-slate-800 space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>{isFa ? 'شفافیت رنگ (Opacity):' : 'Opacity:'}</span>
                    <span className="font-mono text-cyan-400">{Number(getPropValue(selectedItem.o, 100))}%</span>
                  </div>
                  <div className="flex items-center gap-2" dir="ltr">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={Number(getPropValue(selectedItem.o, 100))}
                      onChange={(e) => {
                        const newO = setScalarInProp(selectedItem.o, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, o: newO }));
                      }}
                      className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={Number(getPropValue(selectedItem.o, 100))}
                      onChange={(e) => {
                        const newO = setScalarInProp(selectedItem.o, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, o: newO }));
                      }}
                      className="w-14 bg-slate-900 border border-slate-700 rounded-lg px-1.5 py-0.5 text-xs font-mono text-slate-200 text-center"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 1B. GRADIENT FILL / STROKE PROPERTIES (gf / gs) */}
            {(selectedItem.ty === 'gf' || selectedItem.ty === 'gs') && (() => {
              const stops = extractGradientStops(selectedItem);
              const gradBg = stops.length >= 2
                ? `linear-gradient(90deg, ${stops.map((s) => `${s.hex} ${Math.round(s.offset * 100)}%`).join(', ')})`
                : undefined;
              const opacVal = Number(getPropValue(selectedItem.o, 100));

              return (
                <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-pink-500/35">
                  <div className="flex justify-between items-center text-xs font-bold text-pink-200">
                    <span>{selectedItem.ty === 'gs' ? (isFa ? 'گرادیانت خط دور' : 'Gradient Stroke') : (isFa ? 'گرادیانت پرکردن' : 'Gradient Fill')}</span>
                    <span className="font-mono text-pink-400">{stops.length} {isFa ? 'نقطه رنگ' : 'stops'}</span>
                  </div>

                  {gradBg && <div className="h-4 w-full rounded-lg border border-slate-700 shadow-inner" style={{ background: gradBg }} />}

                  <div className="space-y-1.5">
                    {stops.map((st) => (
                      <div key={`gf-stop-${st.index}`} className="flex items-center justify-between gap-2 bg-slate-950/70 p-1.5 rounded-lg border border-slate-800">
                        <span className="text-[11px] text-slate-300 font-semibold">
                          {isFa ? `رنگ #${st.index + 1}` : `Stop #${st.index + 1}`}
                        </span>
                        <div className="flex items-center gap-2" dir="ltr">
                          <input
                            type="color"
                            value={st.hex}
                            onChange={(e) =>
                              updateItemByPath(resolvedSelectedPath, (it) => setGradientStopColorInItem(it, st.index, e.target.value))
                            }
                            className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                          />
                          <input
                            type="text"
                            value={st.hex}
                            onChange={(e) => {
                              if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value)) {
                                updateItemByPath(resolvedSelectedPath, (it) => setGradientStopColorInItem(it, st.index, e.target.value));
                              }
                            }}
                            className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-xs font-mono text-slate-200 w-20 uppercase text-center"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Opacity */}
                  <div className="pt-2 border-t border-slate-800 space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-300">
                      <span>{isFa ? 'شفافیت گرادیانت:' : 'Opacity:'}</span>
                      <span className="font-mono text-cyan-400">{opacVal}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={opacVal}
                      onChange={(e) => {
                        const newO = setScalarInProp(selectedItem.o, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, o: newO }));
                      }}
                      className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                    />
                  </div>
                </div>
              );
            })()}

            {/* 2. STROKE PROPERTIES */}
            {selectedItem.ty === 'st' && (
              <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <div className="flex justify-between items-center text-xs font-bold text-slate-200">
                  <span>{isFa ? 'رنگ و ضخامت خط (Stroke)' : 'Stroke Color & Width'}</span>
                  <span className="font-mono text-cyan-400">{getColorHexFromProp(selectedItem.c)}</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                    <input
                      type="color"
                      value={getColorHexFromProp(selectedItem.c)}
                      onChange={(e) => {
                        const newProp = setColorInProp(selectedItem.c, e.target.value);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, c: newProp }));
                      }}
                      className="absolute -top-2 -left-2 w-12 h-12 cursor-pointer bg-transparent border-0"
                    />
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    value={getColorHexFromProp(selectedItem.c)}
                    onChange={(e) => {
                      const newProp = setColorInProp(selectedItem.c, e.target.value);
                      updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, c: newProp }));
                    }}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 w-24 uppercase text-center"
                  />
                </div>

                {/* Stroke Width */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>{isFa ? 'ضخامت خط (Stroke Width):' : 'Width:'}</span>
                    <span className="font-mono text-cyan-400">{Number(getPropValue(selectedItem.w, 4))}px</span>
                  </div>
                  <div className="flex items-center gap-2" dir="ltr">
                    <input
                      type="range"
                      min="0.5"
                      max="40"
                      step="0.5"
                      value={Number(getPropValue(selectedItem.w, 4))}
                      onChange={(e) => {
                        const newW = setScalarInProp(selectedItem.w, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, w: newW }));
                      }}
                      className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={Number(getPropValue(selectedItem.w, 4))}
                      onChange={(e) => {
                        const newW = setScalarInProp(selectedItem.w, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, w: newW }));
                      }}
                      className="w-14 bg-slate-900 border border-slate-700 rounded-lg px-1.5 py-0.5 text-xs font-mono text-slate-200 text-center"
                    />
                  </div>
                </div>

                {/* Line Cap & Line Join */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">{isFa ? 'انتهای خط (Line Cap):' : 'Cap:'}</label>
                    <select
                      value={selectedItem.lc || 2}
                      onChange={(e) => updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, lc: Number(e.target.value) }))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200"
                    >
                      <option value={1}>{isFa ? 'صاف (Butt)' : 'Butt'}</option>
                      <option value={2}>{isFa ? 'گرد (Round)' : 'Round'}</option>
                      <option value={3}>{isFa ? 'مربع (Square)' : 'Square'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">{isFa ? 'اتصال خط (Line Join):' : 'Join:'}</label>
                    <select
                      value={selectedItem.lj || 2}
                      onChange={(e) => updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, lj: Number(e.target.value) }))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200"
                    >
                      <option value={1}>{isFa ? 'تیز (Miter)' : 'Miter'}</option>
                      <option value={2}>{isFa ? 'گرد (Round)' : 'Round'}</option>
                      <option value={3}>{isFa ? 'مورب (Bevel)' : 'Bevel'}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* 3. RECTANGLE PROPERTIES */}
            {selectedItem.ty === 'rc' && (
              <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <span className="text-xs font-bold text-slate-200 block">{isFa ? 'مشخصات مستطیل (Rectangle)' : 'Rectangle Geometry'}</span>

                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Width (عرض)</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s)[0] : 100}
                      onChange={(e) => {
                        const currS = Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s) : [100, 100];
                        const newS = setVec2InProp(selectedItem.s, Number(e.target.value), currS[1]);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, s: newS }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Height (ارتفاع)</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s)[1] : 100}
                      onChange={(e) => {
                        const currS = Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s) : [100, 100];
                        const newS = setVec2InProp(selectedItem.s, currS[0], Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, s: newS }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>

                {/* Roundness */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>{isFa ? 'گردی گوشه‌ها (Roundness):' : 'Corner Radius:'}</span>
                    <span className="font-mono text-cyan-400">{Number(getPropValue(selectedItem.r, 0))}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Number(getPropValue(selectedItem.r, 0))}
                    onChange={(e) => {
                      const newR = setScalarInProp(selectedItem.r, Number(e.target.value));
                      updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, r: newR }));
                    }}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                  />
                </div>
              </div>
            )}

            {/* 4. ELLIPSE PROPERTIES */}
            {selectedItem.ty === 'el' && (
              <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <span className="text-xs font-bold text-slate-200 block">{isFa ? 'مشخصات دایره/بیضی (Ellipse)' : 'Ellipse Geometry'}</span>

                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Radius X / Width</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s)[0] : 100}
                      onChange={(e) => {
                        const currS = Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s) : [100, 100];
                        const newS = setVec2InProp(selectedItem.s, Number(e.target.value), currS[1]);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, s: newS }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Radius Y / Height</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s)[1] : 100}
                      onChange={(e) => {
                        const currS = Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s) : [100, 100];
                        const newS = setVec2InProp(selectedItem.s, currS[0], Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, s: newS }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 5. POLYSTAR / STAR PROPERTIES */}
            {selectedItem.ty === 'sr' && (
              <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <span className="text-xs font-bold text-slate-200 block">{isFa ? 'مشخصات ستاره/چندضلعی' : 'Star / PolyStar'}</span>

                <div className="grid grid-cols-3 gap-2" dir="ltr">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Points (تعداد پر)</label>
                    <input
                      type="number"
                      min="3"
                      max="30"
                      value={Number(getPropValue(selectedItem.pt, 5))}
                      onChange={(e) => {
                        const newPt = setScalarInProp(selectedItem.pt, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, pt: newPt }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Outer Radius</label>
                    <input
                      type="number"
                      value={Number(getPropValue(selectedItem.or, 60))}
                      onChange={(e) => {
                        const newOr = setScalarInProp(selectedItem.or, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, or: newOr }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Inner Radius</label>
                    <input
                      type="number"
                      value={Number(getPropValue(selectedItem.ir, 25))}
                      onChange={(e) => {
                        const newIr = setScalarInProp(selectedItem.ir, Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, ir: newIr }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 5B. VECTOR PATH INFO & QUICK GEOMETRY NUDGE (sh) */}
            {selectedItem.ty === 'sh' && (() => {
              const pathShape = getPropValue(selectedItem.ks, null);
              const vertexCount = Array.isArray(pathShape?.v) ? pathShape.v.length : 0;
              const isClosed = Boolean(pathShape?.c);
              const shiftPath = (dx: number, dy: number, scaleFactor = 1) => {
                updateItemByPath(resolvedSelectedPath, (item) => {
                  const clone = JSON.parse(JSON.stringify(item));
                  const transformShapeObj = (sObj: any) => {
                    if (!sObj || !Array.isArray(sObj.v)) return;
                    let cx = 0;
                    let cy = 0;
                    if (scaleFactor !== 1 && sObj.v.length > 0) {
                      sObj.v.forEach((pt: number[]) => {
                        cx += pt[0] || 0;
                        cy += pt[1] || 0;
                      });
                      cx /= sObj.v.length;
                      cy /= sObj.v.length;
                    }
                    sObj.v = sObj.v.map((pt: number[]) => [
                      (scaleFactor !== 1 ? cx + (pt[0] - cx) * scaleFactor : pt[0]) + dx,
                      (scaleFactor !== 1 ? cy + (pt[1] - cy) * scaleFactor : pt[1]) + dy,
                    ]);
                    if (scaleFactor !== 1) {
                      if (Array.isArray(sObj.i)) {
                        sObj.i = sObj.i.map((pt: number[]) => [pt[0] * scaleFactor, pt[1] * scaleFactor]);
                      }
                      if (Array.isArray(sObj.o)) {
                        sObj.o = sObj.o.map((pt: number[]) => [pt[0] * scaleFactor, pt[1] * scaleFactor]);
                      }
                    }
                  };
                  if (clone.ks?.k) {
                    if (Array.isArray(clone.ks.k)) {
                      clone.ks.k.forEach((kf: any) => {
                        if (Array.isArray(kf?.s)) kf.s.forEach(transformShapeObj);
                        else if (kf?.s) transformShapeObj(kf.s);
                        if (Array.isArray(kf?.e)) kf.e.forEach(transformShapeObj);
                        else if (kf?.e) transformShapeObj(kf.e);
                      });
                    } else {
                      transformShapeObj(clone.ks.k);
                    }
                  }
                  return clone;
                });
              };

              return (
                <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                    <span>{isFa ? 'مسیر وکتور (Path)' : 'Vector Path'}</span>
                    <span className="font-mono text-cyan-400">
                      {vertexCount} {isFa ? 'نقطه' : 'pts'} • {isClosed ? (isFa ? 'بسته' : 'Closed') : (isFa ? 'باز' : 'Open')}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-[10px]" dir="ltr">
                    <button type="button" onClick={() => shiftPath(-5, 0)} className="py-1 bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg cursor-pointer">← X-5</button>
                    <button type="button" onClick={() => shiftPath(5, 0)} className="py-1 bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg cursor-pointer">X+5 →</button>
                    <button type="button" onClick={() => shiftPath(0, -5)} className="py-1 bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg cursor-pointer">↑ Y-5</button>
                    <button type="button" onClick={() => shiftPath(0, 5)} className="py-1 bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg cursor-pointer">↓ Y+5</button>
                    <button type="button" onClick={() => shiftPath(0, 0, 0.9)} className="col-span-2 py-1 bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded-lg cursor-pointer">
                      {isFa ? 'کوچک کردن ۱۰٪' : 'Scale 90%'}
                    </button>
                    <button type="button" onClick={() => shiftPath(0, 0, 1.1)} className="col-span-2 py-1 bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded-lg cursor-pointer">
                      {isFa ? 'بزرگ کردن ۱۰٪' : 'Scale 110%'}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* 6. TRANSFORM PROPERTIES (tr) */}
            {selectedItem.ty === 'tr' && (
              <div className="space-y-2.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <span className="text-xs font-bold text-slate-200 block">{isFa ? 'ترنسفرم داخلی گروه' : 'Internal Group Transform'}</span>

                {/* Position */}
                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Pos X</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.p)) ? getPropValue(selectedItem.p)[0] : 0}
                      onChange={(e) => {
                        const currP = Array.isArray(getPropValue(selectedItem.p)) ? getPropValue(selectedItem.p) : [0, 0];
                        const newP = setVec2InProp(selectedItem.p, Number(e.target.value), currP[1]);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, p: newP }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Pos Y</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.p)) ? getPropValue(selectedItem.p)[1] : 0}
                      onChange={(e) => {
                        const currP = Array.isArray(getPropValue(selectedItem.p)) ? getPropValue(selectedItem.p) : [0, 0];
                        const newP = setVec2InProp(selectedItem.p, currP[0], Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, p: newP }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>

                {/* Scale X / Y */}
                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Scale X (%)</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s)[0] : 100}
                      onChange={(e) => {
                        const currS = Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s) : [100, 100];
                        const newS = setVec2InProp(selectedItem.s, Number(e.target.value), currS[1]);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, s: newS }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Scale Y (%)</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s)[1] : 100}
                      onChange={(e) => {
                        const currS = Array.isArray(getPropValue(selectedItem.s)) ? getPropValue(selectedItem.s) : [100, 100];
                        const newS = setVec2InProp(selectedItem.s, currS[0], Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, s: newS }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>

                {/* Anchor X / Y */}
                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Anchor X</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.a)) ? getPropValue(selectedItem.a)[0] : 0}
                      onChange={(e) => {
                        const currA = Array.isArray(getPropValue(selectedItem.a)) ? getPropValue(selectedItem.a) : [0, 0];
                        const newA = setVec2InProp(selectedItem.a, Number(e.target.value), currA[1]);
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, a: newA }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Anchor Y</label>
                    <input
                      type="number"
                      value={Array.isArray(getPropValue(selectedItem.a)) ? getPropValue(selectedItem.a)[1] : 0}
                      onChange={(e) => {
                        const currA = Array.isArray(getPropValue(selectedItem.a)) ? getPropValue(selectedItem.a) : [0, 0];
                        const newA = setVec2InProp(selectedItem.a, currA[0], Number(e.target.value));
                        updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, a: newA }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>

                {/* Rotation */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>{isFa ? 'زاویه چرخش (Rotation):' : 'Rotation:'}</span>
                    <span className="font-mono text-cyan-400">{Number(getPropValue(selectedItem.r, 0))}°</span>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    value={Number(getPropValue(selectedItem.r, 0))}
                    onChange={(e) => {
                      const newR = setScalarInProp(selectedItem.r, Number(e.target.value));
                      updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, r: newR }));
                    }}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                  />
                </div>

                {/* Opacity */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>{isFa ? 'شفافیت (Opacity):' : 'Opacity:'}</span>
                    <span className="font-mono text-cyan-400">{Number(getPropValue(selectedItem.o, 100))}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Number(getPropValue(selectedItem.o, 100))}
                    onChange={(e) => {
                      const newO = setScalarInProp(selectedItem.o, Number(e.target.value));
                      updateItemByPath(resolvedSelectedPath, (item) => ({ ...item, o: newO }));
                    }}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
