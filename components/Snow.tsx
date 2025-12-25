import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      instancedMesh: any;
      sphereGeometry: any;
      meshBasicMaterial: any;
    }
  }
}

export const Snow: React.FC = () => {
  const count = 1500;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Initialize random positions and speeds for snow
  const particles = useMemo(() => {
    const temp = [];
    for (let i = 0; i < count; i++) {
      temp.push({
        x: (Math.random() - 0.5) * 60,
        y: Math.random() * 50 - 20,
        z: (Math.random() - 0.5) * 60,
        // Slower speed: 0.005 to 0.025 (Previously faster)
        speed: Math.random() * 0.02 + 0.005,
        wobbleSpeed: Math.random() * 2,
        wobbleAmp: Math.random() * 0.2,
        scale: Math.random() * 0.08 + 0.02
      });
    }
    return temp;
  }, []);

  useFrame((state) => {
    if (!mesh.current) return;
    
    const time = state.clock.elapsedTime;
    
    particles.forEach((p, i) => {
      // Fall down
      p.y -= p.speed;
      
      // Reset if below a certain point
      if (p.y < -20) {
        p.y = 30;
        p.x = (Math.random() - 0.5) * 60;
        p.z = (Math.random() - 0.5) * 60;
      }

      // Wobble movement
      const x = p.x + Math.sin(time * p.wobbleSpeed + i) * p.wobbleAmp;
      const z = p.z + Math.cos(time * p.wobbleSpeed + i) * p.wobbleAmp;
      
      dummy.position.set(x, p.y, z);
      dummy.scale.set(p.scale, p.scale, p.scale);
      dummy.updateMatrix();
      
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
    </instancedMesh>
  );
};