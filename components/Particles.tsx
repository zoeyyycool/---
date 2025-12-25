import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ViewMode } from '../types';
import { useAppStore } from '../store';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: any;
      instancedMesh: any;
      sphereGeometry: any;
      meshBasicMaterial: any;
      pointLight: any;
    }
  }
}

declare global {
  namespace JSX {
    interface IntrinsicElements {}
  }
}

interface ParticlesProps {
  mode: ViewMode;
}

// Increased count for a lush tree
const COUNT = 8000;

interface ParticleData {
    x: number;
    y: number;
    z: number;
    color: THREE.Color;
    baseIntensity: number;
    twinkleSpeed: number;
    twinklePhase: number;
    size: number;
}

export const Particles: React.FC<ParticlesProps> = ({ mode }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const { dispatch } = useAppStore();
  const { viewport } = useThree();
  
  // Create dummy object for instanced mesh updates
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  
  // Calculate Target Positions
  // We add viewport.aspect to the dependency array to regenerate tree when orientation changes significantly
  const { treeData, scatterData } = useMemo(() => {
    const tData: ParticleData[] = [];
    const scData: ParticleData[] = [];
    
    // Color Palette
    const greenPalette = ['#2e7d32', '#43a047', '#66bb6a', '#a5d6a7', '#1b5e20', '#004d40'];
    const ornamentPalette = ['#ff0055', '#ffea00', '#00e5ff', '#ff00ff', '#ffffff', '#ff5722', '#1de9b6'];
    const trunkColor = new THREE.Color('#5d4037'); // Lighter/Richer brown for visibility
    const starColor = new THREE.Color('#ffff00');
    const goldColor = new THREE.Color('#ffc107');

    const isMobile = viewport.width < viewport.height;

    // Tree Dimensions
    // Shifted up (from 5.5 to 7.5) to align better with the higher title
    const treeTopY = 7.5; 
    
    // Mobile Adjustments:
    // Shifted foliage and trunk up by ~2 units to move the whole tree up visually
    // foliageBottomY: -12 (Mobile) / -8 (Desktop)
    // trunkBottomY: -38 (Mobile) / -23 (Desktop)
    const foliageBottomY = isMobile ? -12 : -8; 
    const trunkBottomY = isMobile ? -38 : -23; 
    
    const maxRadius = 11; 

    for (let i = 0; i < COUNT; i++) {
      // --- Tree Generation Logic ---
      let x, y, z;
      let color;
      let baseIntensity = 1.0;
      let twinkleSpeed = Math.random() * 2 + 1;
      let twinklePhase = Math.random() * Math.PI * 2;
      let size = 0.1;
      
      if (i < 200) {
        // 1. STAR (Top)
        const r = Math.random() * 1.2; 
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        x = r * Math.sin(phi) * Math.cos(theta);
        y = treeTopY + 0.5 + r * Math.sin(phi) * Math.sin(theta); 
        z = r * Math.cos(phi);
        
        color = starColor.clone();
        baseIntensity = 6.0;
        twinkleSpeed = 4;
        size = 0.12 + Math.random() * 0.1;
      } else if (i < 1500) {
        // 2. TRUNK (Bottom)
        // Cylinder shape distribution
        const r = Math.random() * Math.random() * 3.5; 
        const theta = Math.random() * Math.PI * 2;
        
        // Linear distribution from foliage bottom down to screen bottom
        // Overlap slightly with foliage
        const overlap = 3;
        y = trunkBottomY + Math.random() * (foliageBottomY - trunkBottomY + overlap); 
        
        x = r * Math.cos(theta);
        z = r * Math.sin(theta);
        color = trunkColor;
        baseIntensity = 0.6; 
        size = 0.09 + Math.random() * 0.07;
      } else {
        // 3. FOLIAGE & ORNAMENTS
        const height = treeTopY - foliageBottomY;
        const normalizedY = Math.random(); // 0 to 1
        
        y = foliageBottomY + normalizedY * height; 
        
        const currentMaxRadius = maxRadius * (1 - normalizedY);
        const radiusFn = Math.sqrt(Math.random()) * currentMaxRadius; 
        const angle = i * 0.1 + y * 4; 
        
        x = radiusFn * Math.cos(angle);
        z = radiusFn * Math.sin(angle);

        // Garland Spiral
        const spiralPhase = (y * 2.0 + angle * 0.5) % (Math.PI * 2);
        const isGarland = Math.abs(spiralPhase - Math.PI) < 0.4 && radiusFn > currentMaxRadius * 0.8;

        if (isGarland) {
             color = goldColor.clone();
             x *= 1.02;
             z *= 1.02;
             baseIntensity = 2.5;
             size = 0.09 + Math.random() * 0.05;
        } else if (Math.random() < 0.12 && radiusFn > currentMaxRadius * 0.6) {
             // Ornaments
             const cHex = ornamentPalette[Math.floor(Math.random() * ornamentPalette.length)];
             color = new THREE.Color(cHex);
             baseIntensity = 3.0;
             size = 0.12 + Math.random() * 0.05;
        } else {
             // Foliage
             const cHex = greenPalette[Math.floor(Math.random() * greenPalette.length)];
             color = new THREE.Color(cHex);
             
             if (radiusFn < currentMaxRadius * 0.6) {
                 color.multiplyScalar(0.7); 
                 baseIntensity = 0.6;
             } else {
                 baseIntensity = 1.0;
             }
             size = 0.06 + Math.random() * 0.08;
        }
      }
      
      tData.push({ x, y, z, color, baseIntensity, twinkleSpeed, twinklePhase, size });

      // --- Scatter Generation Logic ---
      
      // LOGIC CHANGE: Massive expansion to solve "too dense" issue.
      const isHighlight = baseIntensity > 1.5;
      
      // Highlights (Stars) pushed way back: 150 to 450 units
      // Normal particles (Dust): 80 to 300 units
      const rMin = isHighlight ? 150 : 80;
      const rMax = isHighlight ? 450 : 300; 

      const distS = rMin + Math.random() * (rMax - rMin);
      
      const thetaS = Math.random() * Math.PI * 2;
      const phiS = Math.acos(2 * Math.random() - 1);

      const xS = distS * Math.sin(phiS) * Math.cos(thetaS);
      const yS = distS * Math.sin(phiS) * Math.sin(thetaS);
      const zS = distS * Math.cos(phiS);

      scData.push({ 
          x: xS, y: yS, z: zS, 
          color, 
          baseIntensity: isHighlight ? 1.5 : 1.0, 
          twinkleSpeed, 
          twinklePhase,
          size: 0.06
      });
    }
    return { treeData: tData, scatterData: scData };
  }, [viewport.width, viewport.height]);

  // Current positions ref to interpolate
  const currentPositions = useRef(treeData.map(d => new THREE.Vector3(d.x, d.y, d.z)));
  
  // Initialize mesh buffers once
  useLayoutEffect(() => {
    if (mesh.current) {
        mesh.current.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
        
        const tempDummy = new THREE.Object3D();
        for (let i = 0; i < COUNT; i++) {
            const d = treeData[i];
            tempDummy.position.set(d.x, d.y, d.z);
            tempDummy.scale.set(d.size, d.size, d.size); 
            tempDummy.updateMatrix();
            mesh.current.setMatrixAt(i, tempDummy.matrix);
            
            tempColor.copy(d.color).multiplyScalar(d.baseIntensity);
            mesh.current.setColorAt(i, tempColor);
        }
        mesh.current.instanceMatrix.needsUpdate = true;
        if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    }
  }, [treeData]);

  useFrame((state) => {
    if (!mesh.current) return;
    
    // Ensure attribute exists
    if (!mesh.current.instanceColor) {
         mesh.current.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
    }

    const time = state.clock.getElapsedTime();
    const isGathered = mode === ViewMode.TREE; 
    const targetData = isGathered ? treeData : scatterData;

    for (let i = 0; i < COUNT; i++) {
      const target = targetData[i];
      
      // Interpolate Position
      // Very slow transition speed for peaceful feeling
      const speed = isGathered ? 0.05 : 0.02;
      currentPositions.current[i].x = THREE.MathUtils.lerp(currentPositions.current[i].x, target.x, speed);
      currentPositions.current[i].y = THREE.MathUtils.lerp(currentPositions.current[i].y, target.y, speed);
      currentPositions.current[i].z = THREE.MathUtils.lerp(currentPositions.current[i].z, target.z, speed);

      // Noise & Scale
      let noiseX = 0, noiseY = 0, noiseZ = 0;
      let currentScale = target.size;

      if (isGathered) {
          if (i < 200) { // Star
             const blink = Math.sin(time * 5 + i) > 0.5 ? 1.5 : 0.8;
             currentScale = target.size * blink; 
          } else if (target.baseIntensity > 2.0) { // Ornaments/Garland
             currentScale = target.size;
             noiseX = Math.sin(time * 2 + target.y) * 0.05;
          } else {
             // Foliage & Trunk
             noiseX = Math.sin(time + target.y * 0.5) * 0.05;
          }
      } else {
          // Scatter mode - Peaceful Deep Space
          const isHighlight = target.baseIntensity > 1.5;

          // MOVEMENT FIX: "Slightly faster than snow"
          // Snow is linear ~0.02 units/frame.
          // Sine wave speed: A full sine wave takes 2*PI radians.
          // 0.15 multiplier means a cycle takes ~40 seconds. 
          // Amplitude of 4.0 means it covers 8 units in 20 seconds.
          // Average speed ~0.4 units/sec. This creates a gentle "drift" without buzzing.
          
          const slowTime = time * 0.15; 
          
          // Use very low spatial frequency (i * 0.0001) so neighbors move almost identically (liquid feel)
          // instead of independently (noisy/chaotic feel)
          noiseX = Math.sin(slowTime + i * 0.0001) * 4.0; 
          noiseY = Math.cos(slowTime * 0.9 + i * 0.0002) * 4.0;
          noiseZ = Math.sin(slowTime * 0.7 + i * 0.00015) * 4.0;
          
          // Make distant stars slightly smaller
          currentScale = isHighlight ? 0.1 : 0.05;
      }
      
      dummy.position.set(
        currentPositions.current[i].x + noiseX,
        currentPositions.current[i].y + noiseY, 
        currentPositions.current[i].z + noiseZ
      );
      dummy.scale.set(currentScale, currentScale, currentScale);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);

      // Color Animation (Twinkle)
      let dynamicIntensity = target.baseIntensity;
      
      if (target.baseIntensity > 1.5) {
          if (isGathered) {
              // Tree Mode: Active twinkling
              const wave = Math.sin(time * (target.twinkleSpeed * 0.5) + target.twinklePhase);
              dynamicIntensity *= (0.8 + wave * 0.4); 
          } else {
              // Scatter Mode: STABILIZED
              // Very subtle breathing (+/- 5%) to eliminate "flashing"
              const maxInt = target.baseIntensity > 2.0 ? 2.0 : target.baseIntensity;
              const wave = Math.sin(time * 0.5 + target.twinklePhase); 
              dynamicIntensity = maxInt * 0.8 * (0.95 + wave * 0.05);
          }
      }
      
      tempColor.copy(target.color).multiplyScalar(dynamicIntensity);
      mesh.current.setColorAt(i, tempColor);
    }
    
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;

    // Moving light
    if (lightRef.current) {
        lightRef.current.position.y = Math.sin(time * 0.2) * 15; // Slower light movement
        lightRef.current.position.x = Math.cos(time * 0.2) * 15;
        lightRef.current.position.z = Math.sin(time * 0.1) * 15;
    }
  });

  const handleClick = (e: any) => {
    e.stopPropagation();
    if (mode === ViewMode.TREE) {
      dispatch({ type: 'SET_MODE', payload: ViewMode.SCATTER });
    } else if (mode === ViewMode.SCATTER) {
      // Allow clicking on particles to restore tree in scatter mode
      dispatch({ type: 'SET_MODE', payload: ViewMode.TREE });
      dispatch({ type: 'FOCUS_PHOTO', payload: null });
    }
  };

  return (
    <group>
        <instancedMesh 
            ref={mesh} 
            args={[undefined, undefined, COUNT]} 
            frustumCulled={false}
            onClick={handleClick}
            onPointerOver={() => document.body.style.cursor = 'pointer'}
            onPointerOut={() => document.body.style.cursor = 'auto'}
        >
          <sphereGeometry args={[1, 6, 6]} />
          {/* toneMapped={false} ensures colors go above 1.0 for bloom, but we lowered intensities so it is subtle */}
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
        <pointLight ref={lightRef} distance={40} intensity={2} color="#ffaa00" />
    </group>
  );
};