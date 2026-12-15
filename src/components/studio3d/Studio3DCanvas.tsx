import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { 
  Studio3DScene, 
  Studio3DBoxObject, 
  Studio3DButterflyObject, 
  Studio3DParticleObject, 
  Studio3DLightObject 
} from '../../types/studio3d';
import { 
  evaluateBoxLidAngle, 
  evaluateButterflies, 
  evaluateParticles 
} from '../../utils/studio3d/animationEngine';
import { 
  Maximize2, 
  RotateCcw, 
  Grid, 
  Sun, 
  Eye, 
  Camera, 
  Layers 
} from 'lucide-react';

interface Studio3DCanvasProps {
  lang: 'fa' | 'en';
  scene: Studio3DScene;
  currentFrame: number;
  isPlaying: boolean;
  onSeek: (frame: number) => void;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
}

export const Studio3DCanvas: React.FC<Studio3DCanvasProps> = ({
  lang,
  scene,
  currentFrame,
  isPlaying,
  onSeek,
  selectedObjectId,
  onSelectObject,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [showGrid, setShowGrid] = useState(true);
  const [bgMode, setBgMode] = useState<'transparent' | 'dark' | 'light'>('transparent');
  const [fps, setFps] = useState(60);

  // Three.js instances ref
  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    gridHelper: THREE.GridHelper;
    boxGroup: THREE.Group;
    lidMesh: THREE.Group;
    butterflyGroup: THREE.Group;
    particlesGroup: THREE.Group;
    innerLight: THREE.PointLight;
    dirLight: THREE.DirectionalLight;
    ambientLight: THREE.AmbientLight;
    isDragging: boolean;
    dragButton: number;
    prevMouseX: number;
    prevMouseY: number;
    spherical: { radius: number; theta: number; phi: number };
    target: THREE.Vector3;
    animationFrameId?: number;
    lastTime?: number;
  } | null>(null);

  const isFa = lang === 'fa';

  // Initialize Three.js WebGL Scene
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    const width = container.clientWidth || 512;
    const height = container.clientHeight || 512;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const threeScene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(45, width / height, 1, 2000);
    const spherical = { radius: 180, theta: 0.45, phi: 1.15 };
    const target = new THREE.Vector3(0, 5, 0);

    const updateCameraPos = () => {
      camera.position.x = target.x + spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
      camera.position.y = target.y + spherical.radius * Math.cos(spherical.phi);
      camera.position.z = target.z + spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
      camera.lookAt(target);
    };
    updateCameraPos();

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    threeScene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff6dd, 1.8);
    dirLight.position.set(70, 120, 90);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    threeScene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0x90c0ff, 0.7);
    fillLight.position.set(-80, 50, -60);
    threeScene.add(fillLight);

    const innerLight = new THREE.PointLight(0xfde047, 1.5, 200);
    innerLight.position.set(0, 0, 0);
    threeScene.add(innerLight);

    // Grid Helper
    const gridHelper = new THREE.GridHelper(200, 20, 0x38bdf8, 0x334155);
    gridHelper.position.y = -22;
    threeScene.add(gridHelper);

    // Groups for animated objects
    const boxGroup = new THREE.Group();
    const lidMesh = new THREE.Group();
    const butterflyGroup = new THREE.Group();
    const particlesGroup = new THREE.Group();

    threeScene.add(boxGroup);
    boxGroup.add(lidMesh);
    threeScene.add(butterflyGroup);
    threeScene.add(particlesGroup);

    threeRef.current = {
      renderer,
      scene: threeScene,
      camera,
      gridHelper,
      boxGroup,
      lidMesh,
      butterflyGroup,
      particlesGroup,
      innerLight,
      dirLight,
      ambientLight,
      isDragging: false,
      dragButton: 0,
      prevMouseX: 0,
      prevMouseY: 0,
      spherical,
      target,
    };

    // Render loop
    let frameCount = 0;
    let lastFpsUpdate = performance.now();

    const animate = (time: number) => {
      frameCount++;
      if (time - lastFpsUpdate > 500) {
        setFps(Math.round((frameCount * 1000) / (time - lastFpsUpdate)));
        frameCount = 0;
        lastFpsUpdate = time;
      }

      renderer.render(threeScene, camera);
      threeRef.current!.animationFrameId = requestAnimationFrame(animate);
    };

    threeRef.current.animationFrameId = requestAnimationFrame(animate);

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      if (!containerRef.current || !threeRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (w > 0 && h > 0) {
        threeRef.current.camera.aspect = w / h;
        threeRef.current.camera.updateProjectionMatrix();
        threeRef.current.renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (threeRef.current?.animationFrameId) {
        cancelAnimationFrame(threeRef.current.animationFrameId);
      }
      renderer.dispose();
    };
  }, []);

  // Update Grid visibility
  useEffect(() => {
    if (threeRef.current) {
      threeRef.current.gridHelper.visible = showGrid;
    }
  }, [showGrid]);

  // Rebuild / Update 3D Box Geometry when box parameters or scene objects change
  useEffect(() => {
    if (!threeRef.current) return;
    const { boxGroup, lidMesh } = threeRef.current;

    // Clear previous box children (except lidMesh)
    while (boxGroup.children.length > 0) {
      const child = boxGroup.children[0];
      if (child === lidMesh) {
        boxGroup.remove(lidMesh);
      } else {
        boxGroup.remove(child);
        if ((child as any).geometry) (child as any).geometry.dispose();
      }
    }
    while (lidMesh.children.length > 0) {
      const child = lidMesh.children[0];
      lidMesh.remove(child);
      if ((child as any).geometry) (child as any).geometry.dispose();
    }
    boxGroup.add(lidMesh);

    const boxObj = scene.objects.find((o) => o.type === 'box') as Studio3DBoxObject | undefined;
    if (!boxObj || !boxObj.visible) {
      boxGroup.visible = false;
      return;
    }
    boxGroup.visible = true;

    const w = (boxObj.width || 76) * 0.8;
    const h = (boxObj.height || 64) * 0.8;
    const d = (boxObj.depth || 76) * 0.8;
    const t = 2.5; // wall thickness

    boxGroup.position.set(boxObj.position.x, boxObj.position.y - 5, boxObj.position.z);
    boxGroup.rotation.set(boxObj.rotation.x, boxObj.rotation.y, boxObj.rotation.z);
    boxGroup.scale.set(boxObj.scale.x, boxObj.scale.y, boxObj.scale.z);

    // Box Material
    const boxMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(boxObj.color || '#F59E0B'),
      metalness: boxObj.metallic ?? 0.8,
      roughness: boxObj.roughness ?? 0.25,
      side: THREE.DoubleSide,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(boxObj.innerColor || '#78350F'),
      metalness: 0.3,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(boxObj.ribbonColor || '#DC2626'),
      metalness: 0.4,
      roughness: 0.3,
    });

    // 1. Bottom Floor
    const bottomGeo = new THREE.BoxGeometry(w, t, d);
    const bottomMesh = new THREE.Mesh(bottomGeo, innerMat);
    bottomMesh.position.y = -h / 2 + t / 2;
    bottomMesh.castShadow = true;
    bottomMesh.receiveShadow = true;
    boxGroup.add(bottomMesh);

    // 2. Back Wall
    const backGeo = new THREE.BoxGeometry(w, h, t);
    const backMesh = new THREE.Mesh(backGeo, boxMat);
    backMesh.position.set(0, 0, -d / 2 + t / 2);
    backMesh.castShadow = true;
    boxGroup.add(backMesh);

    // 3. Front Wall
    const frontGeo = new THREE.BoxGeometry(w, h, t);
    const frontMesh = new THREE.Mesh(frontGeo, boxMat);
    frontMesh.position.set(0, 0, d / 2 - t / 2);
    frontMesh.castShadow = true;
    boxGroup.add(frontMesh);

    // 4. Left Wall
    const leftGeo = new THREE.BoxGeometry(t, h, d - t * 2);
    const leftMesh = new THREE.Mesh(leftGeo, boxMat);
    leftMesh.position.set(-w / 2 + t / 2, 0, 0);
    leftMesh.castShadow = true;
    boxGroup.add(leftMesh);

    // 5. Right Wall
    const rightGeo = new THREE.BoxGeometry(t, h, d - t * 2);
    const rightMesh = new THREE.Mesh(rightGeo, boxMat);
    rightMesh.position.set(w / 2 - t / 2, 0, 0);
    rightMesh.castShadow = true;
    boxGroup.add(rightMesh);

    // 6. Front Ribbon Details
    if (boxObj.ribbonEnabled !== false) {
      const rw = w * 0.18;
      const vRibbonGeo = new THREE.BoxGeometry(rw, h + 0.5, t + 0.4);
      const vRibbonMesh = new THREE.Mesh(vRibbonGeo, ribbonMat);
      vRibbonMesh.position.set(0, 0, d / 2 - t / 2);
      boxGroup.add(vRibbonMesh);

      const hRibbonGeo = new THREE.BoxGeometry(w + 0.4, h * 0.22, t + 0.4);
      const hRibbonMesh = new THREE.Mesh(hRibbonGeo, ribbonMat);
      hRibbonMesh.position.set(0, 0, d / 2 - t / 2);
      boxGroup.add(hRibbonMesh);
    }

    // 7. Hinged Lid Assembly
    // Pivot at top back edge: (0, h/2, -d/2)
    lidMesh.position.set(0, h / 2, -d / 2);

    const lidTopGeo = new THREE.BoxGeometry(w * 1.04, t * 1.2, d * 1.04);
    const lidTopMesh = new THREE.Mesh(lidTopGeo, boxMat);
    // Center lid relative to hinge pivot
    lidTopMesh.position.set(0, t * 0.6, d / 2);
    lidTopMesh.castShadow = true;
    lidMesh.add(lidTopMesh);

    // Ribbon on Lid
    if (boxObj.ribbonEnabled !== false) {
      const lidRibbonGeo = new THREE.BoxGeometry(w * 0.2, t * 1.4, d * 1.05);
      const lidRibbonMesh = new THREE.Mesh(lidRibbonGeo, ribbonMat);
      lidRibbonMesh.position.set(0, t * 0.6, d / 2);
      lidMesh.add(lidRibbonMesh);

      // Bow knot on top of lid
      const knotGeo = new THREE.SphereGeometry(w * 0.1, 16, 16);
      const knotMesh = new THREE.Mesh(knotGeo, ribbonMat);
      knotMesh.position.set(0, t * 1.6, d / 2);
      lidMesh.add(knotMesh);
    }
  }, [scene.objects]);

  // Update animated frame states (Box Lid, Butterflies, Particles, Lights)
  useEffect(() => {
    if (!threeRef.current) return;
    const { 
      lidMesh, 
      butterflyGroup, 
      particlesGroup, 
      innerLight 
    } = threeRef.current;

    const boxObj = scene.objects.find((o) => o.type === 'box') as Studio3DBoxObject | undefined;
    const butterflyObj = scene.objects.find((o) => o.type === 'butterfly') as Studio3DButterflyObject | undefined;
    const particleObj = scene.objects.find((o) => o.type === 'particles') as Studio3DParticleObject | undefined;
    const lightObj = scene.objects.find((o) => o.type === 'light') as Studio3DLightObject | undefined;

    // 1. Animate Lid Opening Angle
    if (boxObj) {
      const angleDeg = evaluateBoxLidAngle(boxObj, currentFrame);
      const angleRad = (-angleDeg * Math.PI) / 180;
      lidMesh.rotation.x = angleRad;
    }

    // 2. Animate Inner Light
    if (innerLight) {
      const openFrame = boxObj?.openStartFrame ?? 30;
      const fullOpen = boxObj?.openEndFrame ?? 65;
      if (currentFrame < openFrame) {
        innerLight.intensity = 0.1;
      } else if (currentFrame <= fullOpen) {
        const prog = (currentFrame - openFrame) / (fullOpen - openFrame);
        innerLight.intensity = 0.2 + prog * 2.8;
      } else {
        const decayProg = (currentFrame - fullOpen) / (scene.duration - fullOpen);
        innerLight.intensity = Math.max(0.2, 3.0 * (1 - decayProg * 0.8));
      }
    }

    // 3. Animate Butterflies
    while (butterflyGroup.children.length > 0) {
      const child = butterflyGroup.children[0];
      butterflyGroup.remove(child);
      if ((child as any).geometry) (child as any).geometry.dispose();
    }

    if (butterflyObj && butterflyObj.visible) {
      const states = evaluateButterflies(butterflyObj, currentFrame);
      const wingColor = new THREE.Color(butterflyObj.wingColor || '#38BDF8');
      const wingSecColor = new THREE.Color(butterflyObj.wingSecondaryColor || '#C084FC');

      states.forEach((st) => {
        if (st.opacity <= 0.01) return;

        const bGroup = new THREE.Group();
        bGroup.position.set(st.position.x, st.position.y - 12, st.position.z);
        bGroup.rotation.set(st.rotation.x, st.rotation.y, st.rotation.z);
        bGroup.scale.setScalar(st.scale * 0.5);

        // Body
        const bodyGeo = new THREE.CapsuleGeometry(1.2, 8, 8, 8);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
        const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        bodyMesh.rotation.x = Math.PI / 2;
        bGroup.add(bodyMesh);

        // Wings with animated flapping
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0);
        wingShape.bezierCurveTo(-14, 14, -20, 6, -16, -4);
        wingShape.bezierCurveTo(-14, -12, -4, -10, 0, -2);

        const wingGeo = new THREE.ShapeGeometry(wingShape);
        const wingMat = new THREE.MeshStandardMaterial({
          color: wingColor,
          emissive: wingSecColor,
          emissiveIntensity: 0.35,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: st.opacity * 0.92,
        });

        // Left wing
        const leftWing = new THREE.Mesh(wingGeo, wingMat);
        leftWing.position.set(-0.6, 0, 0);
        leftWing.rotation.y = st.wingFlapAngle;
        bGroup.add(leftWing);

        // Right wing (mirrored)
        const rightWing = new THREE.Mesh(wingGeo, wingMat);
        rightWing.position.set(0.6, 0, 0);
        rightWing.scale.x = -1;
        rightWing.rotation.y = -st.wingFlapAngle;
        bGroup.add(rightWing);

        butterflyGroup.add(bGroup);
      });
    }

    // 4. Animate Particles
    while (particlesGroup.children.length > 0) {
      const child = particlesGroup.children[0];
      particlesGroup.remove(child);
      if ((child as any).geometry) (child as any).geometry.dispose();
    }

    if (particleObj && particleObj.visible) {
      const particleStates = evaluateParticles(particleObj, currentFrame);

      particleStates.forEach((part) => {
        if (part.opacity <= 0.05) return;

        const pGeo = new THREE.OctahedronGeometry(part.scale * 0.45);
        const pMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(part.color),
          emissive: new THREE.Color(part.color),
          emissiveIntensity: 0.6,
          transparent: true,
          opacity: part.opacity,
        });

        const pMesh = new THREE.Mesh(pGeo, pMat);
        pMesh.position.set(part.position.x, part.position.y - 12, part.position.z);
        pMesh.rotation.set(part.rotation, part.rotation * 1.5, 0);
        particlesGroup.add(pMesh);
      });
    }
  }, [scene, currentFrame]);

  // Mouse Orbit & Pan Drag Handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!threeRef.current) return;
    threeRef.current.isDragging = true;
    threeRef.current.dragButton = e.button;
    threeRef.current.prevMouseX = e.clientX;
    threeRef.current.prevMouseY = e.clientY;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!threeRef.current || !threeRef.current.isDragging) return;
    const { spherical, target, camera } = threeRef.current;
    const deltaX = e.clientX - threeRef.current.prevMouseX;
    const deltaY = e.clientY - threeRef.current.prevMouseY;
    threeRef.current.prevMouseX = e.clientX;
    threeRef.current.prevMouseY = e.clientY;

    if (threeRef.current.dragButton === 0 && !e.shiftKey) {
      // Orbit
      spherical.theta -= deltaX * 0.008;
      spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi - deltaY * 0.008));
    } else {
      // Pan
      target.x -= deltaX * 0.2;
      target.y += deltaY * 0.2;
    }

    camera.position.x = target.x + spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
    camera.position.y = target.y + spherical.radius * Math.cos(spherical.phi);
    camera.position.z = target.z + spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
    camera.lookAt(target);
  };

  const handleMouseUp = () => {
    if (threeRef.current) {
      threeRef.current.isDragging = false;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!threeRef.current) return;
    const { spherical, target, camera } = threeRef.current;
    spherical.radius = Math.max(40, Math.min(450, spherical.radius + e.deltaY * 0.18));

    camera.position.x = target.x + spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
    camera.position.y = target.y + spherical.radius * Math.cos(spherical.phi);
    camera.position.z = target.z + spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
    camera.lookAt(target);
  };

  const resetCamera = () => {
    if (!threeRef.current) return;
    const { spherical, target, camera } = threeRef.current;
    spherical.radius = 180;
    spherical.theta = 0.45;
    spherical.phi = 1.15;
    target.set(0, 5, 0);

    camera.position.x = target.x + spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
    camera.position.y = target.y + spherical.radius * Math.cos(spherical.phi);
    camera.position.z = target.z + spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
    camera.lookAt(target);
  };

  // Background style
  const bgClass = 
    bgMode === 'transparent'
      ? 'bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%),linear-gradient(-45deg,#1e293b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1e293b_75%),linear-gradient(-45deg,transparent_75%,#1e293b_75%)] bg-[size:20px_20px] bg-[#0f172a]'
      : bgMode === 'dark'
      ? 'bg-slate-950'
      : 'bg-slate-100';

  return (
    <div 
      ref={containerRef} 
      className={`relative w-full h-full select-none overflow-hidden ${bgClass}`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Three.js Canvas */}
      <canvas
        id="studio-3d-webgl-canvas"
        ref={canvasRef}
        className="w-full h-full cursor-grab active:cursor-grabbing block"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      />

      {/* Floating Canvas Controls */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-slate-900/85 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-slate-700/70 shadow-lg text-xs z-10">
        <button
          id="btn-reset-camera"
          onClick={resetCamera}
          className="p-1 text-slate-300 hover:text-cyan-400 hover:bg-slate-800 rounded transition"
          title={isFa ? 'بازنشانی زاویه دوربین' : 'Reset Camera Angle'}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          id="btn-toggle-grid"
          onClick={() => setShowGrid(!showGrid)}
          className={`p-1 rounded transition ${showGrid ? 'text-cyan-400 bg-cyan-950/50' : 'text-slate-400 hover:text-white'}`}
          title={isFa ? 'نمایش / پنهان خطوط راهنما' : 'Toggle 3D Grid'}
        >
          <Grid className="w-3.5 h-3.5" />
        </button>
        <div className="w-[1px] h-3.5 bg-slate-700 mx-0.5" />
        <button
          id="btn-toggle-bg"
          onClick={() => setBgMode(bgMode === 'transparent' ? 'dark' : bgMode === 'dark' ? 'light' : 'transparent')}
          className="px-1.5 py-0.5 text-[11px] font-mono text-slate-300 hover:text-white rounded bg-slate-800/80 transition"
          title={isFa ? 'تغییر پس‌زمینه (شفاف/تیره/روشن)' : 'Toggle Background Mode'}
        >
          {bgMode === 'transparent' ? '🏁 Alpha' : bgMode === 'dark' ? '⬛ Dark' : '⬜ Light'}
        </button>
      </div>

      {/* Canvas Meta Info Overlay */}
      <div className="absolute top-3 right-3 flex items-center gap-2 bg-slate-900/85 backdrop-blur-md px-2.5 py-1 rounded-lg border border-slate-700/70 text-[11px] font-mono text-slate-300 shadow-lg z-10">
        <span className="text-cyan-400 font-semibold">512×512</span>
        <span className="text-slate-500">|</span>
        <span className={`${fps >= 55 ? 'text-emerald-400' : 'text-amber-400'}`}>
          {fps} FPS
        </span>
        <span className="text-slate-500">|</span>
        <span>
          {isFa ? 'فریم:' : 'Frame:'} <strong className="text-white">{currentFrame}</strong>/{scene.duration}
        </span>
      </div>

      {/* Interaction Help Hint */}
      <div className="absolute bottom-2 left-3 text-[10px] text-slate-400 bg-slate-900/60 px-2 py-0.5 rounded backdrop-blur-sm pointer-events-none hidden sm:block">
        {isFa 
          ? 'چرخش: درگ چپ | جابجایی: درگ راست یا Shift | زوم: اسکرول' 
          : 'Rotate: Left drag | Pan: Right drag or Shift | Zoom: Wheel'}
      </div>
    </div>
  );
};
