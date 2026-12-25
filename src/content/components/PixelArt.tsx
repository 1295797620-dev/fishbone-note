import React from 'react';

interface PixelSvgProps {
  className?: string;
}

/**
 * 16-bit Pixel Anime Fish Head (facing right) with big sparkling anime eyes & pink blush
 */
export const PixelFishHead: React.FC<PixelSvgProps> = ({ className = 'h-12 w-14' }) => (
  <svg
    viewBox="0 0 22 18"
    className={className}
    shapeRendering="crispEdges"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* Top dorsal fin / ahoge */}
    <rect x="4" y="0" width="4" height="1" fill="#231942" />
    <rect x="3" y="1" width="1" height="1" fill="#231942" />
    <rect x="4" y="1" width="4" height="1" fill="#fde047" />
    <rect x="8" y="1" width="1" height="1" fill="#231942" />

    {/* Outer Pixel Outline (#231942) */}
    <rect x="2" y="2" width="11" height="1" fill="#231942" />
    <rect x="1" y="3" width="1" height="1" fill="#231942" />
    <rect x="13" y="3" width="3" height="1" fill="#231942" />
    <rect x="0" y="4" width="1" height="10" fill="#231942" />
    <rect x="16" y="4" width="2" height="1" fill="#231942" />
    <rect x="18" y="5" width="1" height="1" fill="#231942" />
    <rect x="19" y="6" width="1" height="2" fill="#231942" />
    <rect x="20" y="8" width="1" height="3" fill="#231942" />
    <rect x="19" y="11" width="1" height="1" fill="#231942" />
    <rect x="18" y="12" width="1" height="1" fill="#231942" />
    <rect x="16" y="13" width="2" height="1" fill="#231942" />
    <rect x="1" y="14" width="1" height="1" fill="#231942" />
    <rect x="13" y="14" width="3" height="1" fill="#231942" />
    <rect x="2" y="15" width="11" height="1" fill="#231942" />

    {/* Head Fill: Sky Cyan + Top Highlight + Cream Belly */}
    <rect x="2" y="3" width="11" height="1" fill="#bae6fd" />
    <rect x="1" y="4" width="15" height="2" fill="#7dd3fc" />
    <rect x="1" y="6" width="18" height="4" fill="#38bdf8" />
    <rect x="1" y="10" width="19" height="2" fill="#38bdf8" />
    <rect x="1" y="12" width="17" height="1" fill="#e0f2fe" />
    <rect x="1" y="13" width="15" height="1" fill="#fffdf5" />
    <rect x="2" y="14" width="11" height="1" fill="#fffdf5" />

    {/* Gill Pixel Curve (left edge) */}
    <rect x="3" y="5" width="1" height="2" fill="#0284c7" />
    <rect x="4" y="7" width="1" height="4" fill="#0284c7" />
    <rect x="3" y="11" width="1" height="2" fill="#0284c7" />

    {/* Cute Scale Sparkles */}
    <rect x="6" y="4" width="2" height="1" fill="#ffffff" />
    <rect x="9" y="4" width="1" height="1" fill="#ffffff" />

    {/* Anime Big Sparkling Eye */}
    <rect x="11" y="6" width="4" height="4" fill="#231942" />
    <rect x="12" y="6" width="1" height="1" fill="#ffffff" />
    <rect x="13" y="7" width="1" height="1" fill="#ffffff" />
    <rect x="11" y="9" width="2" height="1" fill="#67e8f9" />

    {/* Kawaii Pink Blush */}
    <rect x="9" y="10" width="3" height="2" fill="#fb7185" />
    <rect x="10" y="10" width="1" height="1" fill="#fda4af" />

    {/* Smiling Mouth */}
    <rect x="16" y="11" width="2" height="1" fill="#231942" />
    <rect x="18" y="10" width="2" height="1" fill="#231942" />

    {/* Tiny Bottom Fin */}
    <rect x="5" y="16" width="4" height="1" fill="#fde047" />
    <rect x="4" y="16" width="1" height="1" fill="#231942" />
    <rect x="9" y="16" width="1" height="1" fill="#231942" />
    <rect x="5" y="17" width="4" height="1" fill="#231942" />
  </svg>
);

/**
 * 16-bit Pixel Anime Fish Tail (left end of spine)
 */
export const PixelFishTail: React.FC<PixelSvgProps> = ({ className = 'h-9 w-7' }) => (
  <svg
    viewBox="0 0 14 18"
    className={className}
    shapeRendering="crispEdges"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* Outline */}
    <rect x="1" y="1" width="4" height="1" fill="#231942" />
    <rect x="0" y="2" width="1" height="4" fill="#231942" />
    <rect x="5" y="2" width="2" height="1" fill="#231942" />
    <rect x="7" y="3" width="2" height="1" fill="#231942" />
    <rect x="9" y="4" width="2" height="1" fill="#231942" />
    <rect x="11" y="5" width="2" height="1" fill="#231942" />
    <rect x="13" y="6" width="1" height="6" fill="#231942" />
    <rect x="1" y="6" width="2" height="1" fill="#231942" />
    <rect x="3" y="7" width="1" height="4" fill="#231942" />
    <rect x="1" y="11" width="2" height="1" fill="#231942" />
    <rect x="0" y="12" width="1" height="4" fill="#231942" />
    <rect x="1" y="16" width="4" height="1" fill="#231942" />
    <rect x="5" y="15" width="2" height="1" fill="#231942" />
    <rect x="7" y="14" width="2" height="1" fill="#231942" />
    <rect x="9" y="13" width="2" height="1" fill="#231942" />
    <rect x="11" y="12" width="2" height="1" fill="#231942" />

    {/* Fill */}
    <rect x="1" y="2" width="4" height="4" fill="#7dd3fc" />
    <rect x="5" y="3" width="2" height="4" fill="#38bdf8" />
    <rect x="7" y="4" width="2" height="10" fill="#38bdf8" />
    <rect x="9" y="5" width="2" height="8" fill="#0ea5e9" />
    <rect x="11" y="6" width="2" height="6" fill="#0ea5e9" />
    <rect x="4" y="7" width="3" height="4" fill="#38bdf8" />
    <rect x="5" y="11" width="2" height="4" fill="#38bdf8" />
    <rect x="1" y="12" width="4" height="4" fill="#7dd3fc" />

    {/* Pixel Highlight */}
    <rect x="2" y="3" width="2" height="1" fill="#fde047" />
    <rect x="2" y="14" width="2" height="1" fill="#fde047" />
  </svg>
);

/**
 * Stepped Pixel Rib Connector between Stage Branch and Spine
 */
export const PixelRibConnector: React.FC<{
  direction: 'top' | 'bottom';
  isActive: boolean;
}> = ({ direction, isActive }) => {
  const fill = isActive ? '#fb7185' : '#38bdf8';
  const outline = '#231942';

  if (direction === 'top') {
    // Slants down-right toward spine
    return (
      <svg
        width="26"
        height="14"
        viewBox="0 0 13 7"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="0" width="4" height="2" fill={outline} />
        <rect x="3" y="0" width="2" height="2" fill={fill} />
        <rect x="4" y="2" width="4" height="2" fill={outline} />
        <rect x="5" y="2" width="2" height="2" fill={fill} />
        <rect x="6" y="4" width="4" height="3" fill={outline} />
        <rect x="7" y="4" width="2" height="3" fill={fill} />
      </svg>
    );
  }

  // Slants down-left away from spine
  return (
    <svg
      width="26"
      height="14"
      viewBox="0 0 13 7"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="6" y="0" width="4" height="3" fill={outline} />
      <rect x="7" y="0" width="2" height="3" fill={fill} />
      <rect x="4" y="3" width="4" height="2" fill={outline} />
      <rect x="5" y="3" width="2" height="2" fill={fill} />
      <rect x="2" y="5" width="4" height="2" fill={outline} />
      <rect x="3" y="5" width="2" height="2" fill={fill} />
    </svg>
  );
};

/**
 * Pixel Star Icon (for AI Summary / Toast)
 */
export const PixelStarIcon: React.FC<PixelSvgProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 11 11"
    className={className}
    shapeRendering="crispEdges"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="5" y="0" width="1" height="2" fill="#231942" />
    <rect x="4" y="2" width="3" height="2" fill="#fde047" />
    <rect x="0" y="4" width="11" height="2" fill="#fde047" />
    <rect x="2" y="6" width="7" height="2" fill="#facc15" />
    <rect x="2" y="8" width="2" height="2" fill="#facc15" />
    <rect x="7" y="8" width="2" height="2" fill="#facc15" />
    <rect x="5" y="1" width="1" height="3" fill="#fef08a" />
    <rect x="4" y="4" width="3" height="2" fill="#ffffff" />
  </svg>
);

/**
 * Pixel Collapse Icon (chevrons pointing inward / shrink)
 */
export const PixelCollapseIcon: React.FC<PixelSvgProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 10 10"
    className={className}
    shapeRendering="crispEdges"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="1" y="4" width="8" height="2" fill="currentColor" />
    <rect x="4" y="2" width="2" height="1" fill="currentColor" opacity="0.45" />
    <rect x="4" y="7" width="2" height="1" fill="currentColor" opacity="0.45" />
  </svg>
);

/**
 * Pixel Plus Icon
 */
export const PixelPlusIcon: React.FC<PixelSvgProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 10 10"
    className={className}
    shapeRendering="crispEdges"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="4" y="1" width="2" height="8" fill="currentColor" />
    <rect x="1" y="4" width="8" height="2" fill="currentColor" />
  </svg>
);
