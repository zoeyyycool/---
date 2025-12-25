import React, { useRef, Suspense } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useAppStore } from '../store';
import { ViewMode, Photo } from '../types';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      mesh: any;
      planeGeometry: any;
      meshBasicMaterial: any;
      group: any;
    }
  }
}

const MAX_SIZE = 3.5; // Slightly larger max size since we don't have a frame padding now

// Component for the Photo Texture
// Uses useTexture which suspends until loaded, ensuring we don't render blank planes
const PhotoContent: React.FC<{ url: string; opacity: number; onClick: (e: any) => void }> = ({ url, opacity, onClick }) => {
    const texture = useTexture(url);
    // Ensure correct color space
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 16;

    // Calculate aspect ratio to preserve original dimensions
    const { width, height } = texture.image;
    const aspect = width / height;
    
    let renderWidth = MAX_SIZE;
    let renderHeight = MAX_SIZE / aspect;

    // Constrain dimensions so it fits within a reasonable bounding box
    // Logic: Ensure the largest dimension does not exceed MAX_SIZE
    if (renderWidth > MAX_SIZE) {
        renderWidth = MAX_SIZE;
        renderHeight = MAX_SIZE / aspect;
    }
    if (renderHeight > MAX_SIZE) {
        renderHeight = MAX_SIZE;
        renderWidth = MAX_SIZE * aspect;
    }
    
    return (
        <mesh 
            onClick={onClick}
            onPointerOver={() => document.body.style.cursor = 'pointer'}
            onPointerOut={() => document.body.style.cursor = 'auto'}
        >
            <planeGeometry args={[renderWidth, renderHeight]} />
            <meshBasicMaterial 
                map={texture} 
                transparent 
                opacity={opacity} 
                side={THREE.DoubleSide} // Visible from both sides
                toneMapped={false} // Keep colors vibrant
            />
        </mesh>
    );
};

// Minimal Loading Placeholder (Text floating in space)
const LoadingPlaceholder: React.FC<{ opacity: number }> = ({ opacity }) => {
    return (
        <group>
             <Text 
                fontSize={0.2} 
                color="#888888" 
                anchorX="center" 
                anchorY="middle"
                fillOpacity={opacity}
             >
                Loading...
             </Text>
        </group>
    );
};

// Wrapper handles animation and Suspense
const PhotoItemWrapper: React.FC<{ photo: Photo; mode: ViewMode; focusedId: string | null; onClick: (e: any, id: string) => void }> = ({ 
    photo, mode, focusedId, onClick 
}) => {
    const groupRef = useRef<THREE.Group>(null);
    const isFocused = focusedId === photo.id;

    useFrame((_, delta) => {
        if (!groupRef.current) return;

        // --- SCALE LOGIC ---
        let targetScale = 1.0;
        
        if (mode === ViewMode.TREE) {
            targetScale = 0.25;
        } else if (mode === ViewMode.SCATTER) {
            targetScale = 1.0;
        } else if (mode === ViewMode.FOCUS) {
            targetScale = 1.0;
        }

        const currentScale = groupRef.current.scale.x;
        const newScale = THREE.MathUtils.lerp(currentScale, targetScale, delta * 3);
        groupRef.current.scale.set(newScale, newScale, newScale);

        // --- POSITION LOGIC ---
        let targetX, targetY, targetZ;
        if (mode === ViewMode.TREE) {
            [targetX, targetY, targetZ] = photo.position;
        } else {
            [targetX, targetY, targetZ] = photo.scatterPosition;
        }

        const moveSpeed = 3.0;
        groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, delta * moveSpeed);
        groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, delta * moveSpeed);
        groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, delta * moveSpeed);
    });

    // Opacity Logic
    let opacity = 1;
    if (mode === ViewMode.FOCUS) {
        opacity = isFocused ? 1 : 0;
    } 

    return (
        <group 
            ref={groupRef}
            name={`photo-${photo.id}`}
            position={photo.position} 
            rotation={photo.rotation}
        >
             <Suspense fallback={<LoadingPlaceholder opacity={opacity} />}>
                <PhotoContent 
                    url={photo.url} 
                    opacity={opacity} 
                    onClick={(e) => onClick(e, photo.id)}
                />
             </Suspense>
        </group>
    );
};

export const PhotoGallery: React.FC = () => {
  const { state, dispatch } = useAppStore();
  const groupRef = useRef<THREE.Group>(null);
  const { viewport } = useThree();

  const handlePhotoClick = (e: any, id: string) => {
    e.stopPropagation();
    // In TREE mode, clicking a photo now Focuses it directly
    if (state.mode === ViewMode.TREE) {
        dispatch({ type: 'FOCUS_PHOTO', payload: id });
    } else if (state.mode === ViewMode.SCATTER) {
        dispatch({ type: 'FOCUS_PHOTO', payload: id });
    } else if (state.mode === ViewMode.FOCUS && state.focusedPhotoId === id) {
        // Unfocus
        dispatch({ type: 'FOCUS_PHOTO', payload: null });
        dispatch({ type: 'SET_MODE', payload: ViewMode.SCATTER });
    }
  };

  useFrame((state3d) => {
      // If in focus mode, move camera to look at the photo
      if (state.mode === ViewMode.FOCUS && state.focusedPhotoId) {
          // Find the actual object in the scene to get World Transforms
          const photoObject = state3d.scene.getObjectByName(`photo-${state.focusedPhotoId}`);
          
          if (photoObject) {
              const targetWorldPos = new THREE.Vector3();
              photoObject.getWorldPosition(targetWorldPos);

              const targetWorldQuat = new THREE.Quaternion();
              photoObject.getWorldQuaternion(targetWorldQuat);

              // Calculate the normal vector (assuming image faces +Z in local space)
              const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(targetWorldQuat);
              const upVector = new THREE.Vector3(0, 1, 0).applyQuaternion(targetWorldQuat);

              // Position camera in front of the image
              // Moved slightly closer (3.0) since there is no frame buffer needed
              const offsetDistance = 3.0; 
              const camTarget = targetWorldPos.clone().add(normal.multiplyScalar(offsetDistance));
              
              state3d.camera.position.lerp(camTarget, 0.1);
              state3d.camera.up.lerp(upVector, 0.1);
              state3d.camera.lookAt(targetWorldPos);
          }
      } else {
          // Reset Camera UP vector
          state3d.camera.up.lerp(new THREE.Vector3(0, 1, 0), 0.1);

          if (state.mode === ViewMode.TREE) {
              // Responsive Tree View with Auto-Rotation
              const aspect = viewport.aspect;
              let targetZ = 25; 
              
              if (aspect < 0.6) targetZ = 45; 
              else if (aspect < 1.0) targetZ = 35; 
              else if (aspect < 1.5) targetZ = 30; 

              const time = state3d.clock.elapsedTime;
              const rotationSpeed = 0.2; 
              
              const x = Math.sin(time * rotationSpeed) * targetZ;
              const z = Math.cos(time * rotationSpeed) * targetZ;

              state3d.camera.position.lerp(new THREE.Vector3(x, 1, z), 0.05);
              state3d.camera.lookAt(0, 1, 0);

          } else if (state.mode === ViewMode.SCATTER) {
              // Scatter View
              const baseX = Math.sin(state3d.clock.elapsedTime * 0.2) * 20;
              const baseZ = Math.cos(state3d.clock.elapsedTime * 0.2) * 20;
              
              const handX = state.cameraRotation.x * 10;
              const handY = state.cameraRotation.y * 10;

              const target = new THREE.Vector3(baseX + handY, handX, baseZ);
              state3d.camera.position.lerp(target, 0.05);
              state3d.camera.lookAt(0, 0, 0);
          }
      }
  });

  return (
    <group ref={groupRef}>
      {state.photos.map((photo) => (
          <PhotoItemWrapper 
            key={photo.id}
            photo={photo}
            mode={state.mode}
            focusedId={state.focusedPhotoId}
            onClick={handlePhotoClick}
          />
      ))}
    </group>
  );
};