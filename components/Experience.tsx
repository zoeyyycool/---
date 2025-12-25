import React, { Suspense, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Sparkles, Text, Billboard } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Particles } from './Particles';
import { PhotoGallery } from './PhotoGallery';
import { Snow } from './Snow';
import { useAppStore } from '../store';
import { ViewMode } from '../types';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: any;
      color: any;
      fog: any;
      ambientLight: any;
    }
  }
}

// Wrapper component to handle scene rotation animation
const RotatableScene: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { state } = useAppStore();
    const groupRef = useRef<THREE.Group>(null);
    
    useFrame(() => {
        if (groupRef.current) {
            // Smoothly interpolate rotation
            groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, state.sceneRotation.y, 0.1);
            groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, state.sceneRotation.x, 0.1);
        }
    });

    return <group ref={groupRef}>{children}</group>;
};

// New Component to handle Responsive Title Positioning
const ResponsiveTitle: React.FC = () => {
    const { state } = useAppStore();
    const { viewport } = useThree();

    // Logic: Place title closer to the top border.
    // viewport.height / 2 is the top edge.
    const isMobile = viewport.width < viewport.height;
    
    // On mobile, push it even higher (0.92) to maximize space for the tall tree.
    // On desktop, keep it at 0.85 so it doesn't look too crowded.
    const offsetFactor = isMobile ? 0.92 : 0.85;
    const yPos = (viewport.height / 2) * offsetFactor;

    if (state.mode !== ViewMode.TREE) return null;

    return (
        <Billboard position={[0, yPos, 0]}>
            <Text
                fontSize={Math.min(viewport.width * 0.12, 1.8)} // Responsive font size
                color="#ffd700"
                font="https://fonts.gstatic.com/s/mountainsofchristmas/v15/dVGBFPwd6G44IWDbQtPewylJhLDHyIrT3I5b5eVo.woff"
                anchorX="center"
                anchorY="middle"
                outlineWidth={0.05}
                outlineColor="#5d4037"
            >
                {state.title}
            </Text>
        </Billboard>
    );
};

export const Experience: React.FC = () => {
  const { state, dispatch } = useAppStore();

  const handleCanvasClick = () => {
     if (state.mode === ViewMode.SCATTER || state.mode === ViewMode.FOCUS) {
         dispatch({ type: 'SET_MODE', payload: ViewMode.TREE });
         dispatch({ type: 'FOCUS_PHOTO', payload: null });
     }
  };

  return (
    <div className="w-full h-full bg-gradient-to-b from-[#0f0c29] via-[#302b63] to-[#24243e]">
      <Canvas 
        shadows 
        camera={{ position: [0, 0, 25], fov: 60 }}
        onClick={handleCanvasClick}
      >
        <Suspense fallback={null}>
          <color attach="background" args={['#050505']} />
          <fog attach="fog" args={['#050505', 10, 60]} />
          
          <ambientLight intensity={0.5} />
          
          <Snow />
          
          {/* Responsive Title Component */}
          <ResponsiveTitle />

          {/* Apply Gesture Rotation to the main content (Tree + Photos) */}
          <RotatableScene>
              <Particles mode={state.mode} />
              <PhotoGallery />
          </RotatableScene>
          
          <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
          <Sparkles count={50} scale={15} size={3} speed={0.4} opacity={0.5} color="#fff" />

          <EffectComposer disableNormalPass>
            <Bloom 
                luminanceThreshold={1.2} 
                mipmapBlur 
                intensity={0.5} 
                radius={0.5} 
            />
          </EffectComposer>

          {!state.isWebcamEnabled && (
             <OrbitControls 
                enableZoom={state.mode === ViewMode.SCATTER} 
                enablePan={false} 
                // Only enable manual rotation in SCATTER mode. 
                // In TREE mode, the camera auto-rotates via PhotoGallery logic.
                // In FOCUS mode, the camera is locked to the photo.
                enableRotate={state.mode === ViewMode.SCATTER}
                autoRotate={state.mode === ViewMode.SCATTER && !state.focusedPhotoId}
                autoRotateSpeed={0.5}
                minDistance={5}
                maxDistance={50}
             />
          )}
        </Suspense>
      </Canvas>
    </div>
  );
};