import React, { useMemo } from 'react';
import { LottieLayer, LottieAnimation } from '../types/tgs';
import { getLayerPreviewInfo, LayerPreviewInfo } from '../utils/lottieShapePreview';
import { Type, Image as ImageIcon, Box, Layers, BadgeCheck, Crosshair } from 'lucide-react';

interface LayerThumbnailProps {
  layer: LottieLayer;
  animation?: LottieAnimation;
  size?: number | string; // e.g. 44, 52 or '100%'
  className?: string;
  showBadge?: boolean;
  viewMode?: 'contained' | 'canvas'; // 'contained' zooms to fit full shape, 'canvas' shows 512x512 canvas placement
}

export const LayerThumbnail: React.FC<LayerThumbnailProps> = ({
  layer,
  animation,
  size = 48,
  className = '',
  showBadge = true,
  viewMode = 'contained',
}) => {
  const previewInfo: LayerPreviewInfo = useMemo(() => {
    return getLayerPreviewInfo(layer, animation);
  }, [layer, animation]);

  const isTelegramBadge = layer.nm?.includes('Verified') || layer.nm?.includes('تیک آبی');

  // Compute viewBox dynamically based on layer bounding box or fallback to 512x512
  const svgViewBox = useMemo(() => {
    if (
      viewMode === 'contained' &&
      previewInfo.bbox &&
      Number.isFinite(previewInfo.bbox.minX) &&
      Number.isFinite(previewInfo.bbox.maxX) &&
      previewInfo.bbox.maxX > previewInfo.bbox.minX &&
      previewInfo.bbox.maxY > previewInfo.bbox.minY
    ) {
      const { minX, minY, maxX, maxY } = previewInfo.bbox;
      const rawW = maxX - minX;
      const rawH = maxY - minY;

      if (rawW > 0.05 && rawH > 0.05) {
        // Equalize aspect ratio and add 18% padding for perfect centering & no clipped strokes
        const maxDim = Math.max(rawW, rawH);
        const pad = Math.max(maxDim * 0.18, 6);
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        const side = maxDim + pad * 2;
        const vx = centerX - side / 2;
        const vy = centerY - side / 2;
        return `${vx.toFixed(1)} ${vy.toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}`;
      }
    }

    // Default sticker canvas dimensions
    const w = animation?.w || 512;
    const h = animation?.h || 512;
    return `0 0 ${w} ${h}`;
  }, [previewInfo.bbox, animation, viewMode]);

  const styleObj: React.CSSProperties = typeof size === 'number'
    ? {
        width: `${size}px`,
        height: `${size}px`,
        minWidth: `${size}px`,
        minHeight: `${size}px`,
      }
    : {
        width: size,
        height: size,
      };

  return (
    <div
      className={`relative rounded-xl overflow-hidden shrink-0 border border-slate-700/80 bg-slate-950 flex items-center justify-center select-none shadow-xs group/thumb transition-all duration-150 ${className}`}
      style={styleObj}
    >
      {/* Transparency Checkerboard Background */}
      <div className="absolute inset-0 checkerboard opacity-40 pointer-events-none" />

      {/* Layer Content Render */}
      {previewInfo.type === 'image' && previewInfo.imageUrl ? (
        <img
          src={previewInfo.imageUrl}
          alt={layer.nm || `Layer ${layer.ind}`}
          className="w-full h-full object-contain relative z-10 p-1"
          referrerPolicy="no-referrer"
        />
      ) : previewInfo.type === 'image' ? (
        <div className="relative z-10 flex flex-col items-center justify-center text-cyan-400">
          <ImageIcon className="w-5 h-5" />
        </div>
      ) : isTelegramBadge ? (
        <div className="relative z-10 flex items-center justify-center">
          <BadgeCheck className="w-6 h-6 text-cyan-400 drop-shadow-md" />
        </div>
      ) : previewInfo.type === 'text' ? (
        <div 
          className="relative z-10 w-full h-full flex flex-col items-center justify-center p-1 text-center font-bold overflow-hidden"
          style={{
            color: previewInfo.fontColor || '#FFFFFF',
            textShadow: '0 1px 3px rgba(0,0,0,0.9)',
          }}
        >
          <span className="text-[11px] leading-tight font-black break-words max-w-full px-0.5">
            {previewInfo.text || 'T'}
          </span>
        </div>
      ) : previewInfo.type === 'solid' ? (
        <div
          className="w-full h-full relative z-10 border border-white/20"
          style={{ backgroundColor: previewInfo.fillColor || '#0088CC' }}
        />
      ) : previewInfo.type === 'shape' && previewInfo.svgPaths && previewInfo.svgPaths.length > 0 ? (
        <svg
          viewBox={svgViewBox}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full relative z-10 overflow-visible p-1"
          xmlns="http://www.w3.org/2000/svg"
        >
          {previewInfo.hasImageTexture && previewInfo.textureImageUrl && (
            <defs>
              <pattern
                id={`thumb-pat-${layer.ind}`}
                patternUnits="userSpaceOnUse"
                width="512"
                height="512"
              >
                <image
                  href={previewInfo.textureImageUrl}
                  x="0"
                  y="0"
                  width="512"
                  height="512"
                  preserveAspectRatio="xMidYMid slice"
                />
              </pattern>
            </defs>
          )}
          {previewInfo.svgPaths.map((shape, sIdx) => (
            <path
              key={`thumb-path-${sIdx}`}
              d={shape.d}
              fill={
                previewInfo.hasImageTexture && previewInfo.textureImageUrl
                  ? `url(#thumb-pat-${layer.ind})`
                  : shape.fill || '#24A1DE'
              }
              stroke={shape.stroke || 'none'}
              strokeWidth={shape.strokeWidth || 0}
              transform={shape.transform || undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </svg>
      ) : previewInfo.type === 'precomp' ? (
        <div className="relative z-10 flex items-center justify-center text-purple-400">
          <Box className="w-5 h-5" />
        </div>
      ) : previewInfo.type === 'null' ? (
        <div className="relative z-10 flex flex-col items-center justify-center text-slate-400">
          <Crosshair className="w-5 h-5 text-slate-400 stroke-1" />
        </div>
      ) : (
        <div className="relative z-10 flex items-center justify-center text-slate-400">
          <Layers className="w-5 h-5" />
        </div>
      )}

      {/* Layer Type / Number Badge in bottom corner */}
      {showBadge && (
        <div className="absolute bottom-0.5 end-0.5 z-20 px-1 py-0.2 bg-slate-900/90 backdrop-blur-xs text-slate-300 font-mono text-[9px] font-bold rounded-md border border-slate-700/60 leading-none pointer-events-none">
          {layer.ind}
        </div>
      )}

      {/* Color Accent Indicator Strip */}
      {previewInfo.primaryColor && (
        <div
          className="absolute top-0 inset-x-0 h-1 z-20"
          style={{ backgroundColor: previewInfo.primaryColor }}
        />
      )}
    </div>
  );
};


