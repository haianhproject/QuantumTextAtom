import { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { HandData } from '../hooks/useHandTracking';

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*".split("");
const PARTICLE_COUNT = 300; // Tăng số lượng do nhỏ li ti

interface AtomParticlesProps {
  handsRef: React.MutableRefObject<HandData[]>;
}

export const AtomParticles = ({ handsRef }: AtomParticlesProps) => {
  const { viewport } = useThree();
  const particleRefs = useRef<THREE.Mesh[]>([]);
  const coresRef = useRef<THREE.Group[]>([]);

  // Dữ liệu quỹ đạo của các chữ li ti
  const particlesData = useMemo(() => {
    return Array.from({ length: PARTICLE_COUNT }).map(() => {
      const axis = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      ).normalize();
      
      return {
        letter: LETTERS[Math.floor(Math.random() * LETTERS.length)],
        radius: Math.random() * 2.0 + 1.2, 
        speed: (Math.random() - 0.5) * 4, 
        axis: axis, 
        tilt: Math.random() * Math.PI,    
        baseAngle: Math.random() * Math.PI * 2,
        
        fistOffset: new THREE.Vector3(
          (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 0.3
        )
      };
    });
  }, []);

  // Cấu trúc 4 đường băng quỹ đạo trắng cho nguyên tử
  const ringsData = useMemo(() => [
    { radius: 1.5, rotX: 1, rotY: 0.5, rotZ: 0 },
    { radius: 2.0, rotX: -0.5, rotY: 1, rotZ: 0.8 },
    { radius: 2.5, rotX: 0.5, rotY: -1, rotZ: -0.5 },
    { radius: 3.0, rotX: 0, rotY: 1.5, rotZ: 1 },
  ], []);

  const scratchVector = useMemo(() => new THREE.Vector3(), []);
  const defaultPos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const hands = handsRef.current;
    const visibleHands = hands.length;

    // ----- CẬP NHẬT CHỮ LI TI (PARTICLES) -----
    particleRefs.current.forEach((ref, index) => {
      if (!ref) return;
      const data = particlesData[index];
      const handIndex = visibleHands > 0 ? index % visibleHands : -1;

      if (handIndex !== -1 && hands[handIndex]) {
        const hand = hands[handIndex];
        const hx = (0.5 - hand.position.x) * viewport.width;
        const hy = -(hand.position.y - 0.5) * viewport.height;
        const hz = -hand.position.z * 10; 
        const openness = hand.openness;
        
        if (openness < 0.2) {
          scratchVector.set(hx, hy, hz).add(data.fistOffset);
        } else {
          const angle = data.baseAngle + time * data.speed;
          scratchVector.set(
            Math.cos(angle) * data.radius * openness,
            Math.sin(angle) * data.radius * openness,
            0
          );
          scratchVector.applyAxisAngle(data.axis, data.tilt);
          scratchVector.add(new THREE.Vector3(hx, hy, hz));
        }
        ref.position.lerp(scratchVector, 0.1);
      } else {
        defaultPos.set(
          Math.cos(data.baseAngle + time * data.speed * 0.1) * data.radius * 1.2,
          Math.sin(data.baseAngle + time * data.speed * 0.1) * data.radius * 1.2,
          Math.sin(time * 0.5 + data.baseAngle) * 2
        );
        ref.position.lerp(defaultPos, 0.02);
      }

      if (ref.rotation) {
        ref.rotation.z = Math.sin(time * 0.5 + data.baseAngle) * 0.5;
        ref.rotation.x = Math.sin(time * 0.2 + index) * 0.2;
      }
    });

    // ----- CẬP NHẬT LÕI & ĐƯỜNG BĂNG QUỸ ĐẠO (RINGS) -----
    // Vẽ/Cập nhật tối đa 2 lõi tương ứng 2 tay (để mượt thì hỗ trợ tối đa 2 tay)
    [0, 1].forEach((i) => {
      const coreGroup = coresRef.current[i];
      if (!coreGroup) return;

      if (i < visibleHands && hands[i]) {
        coreGroup.visible = true;
        const h = hands[i];
        const hx = (0.5 - h.position.x) * viewport.width;
        const hy = -(h.position.y - 0.5) * viewport.height;
        const hz = -h.position.z * 10;
        
        coreGroup.position.lerp(new THREE.Vector3(hx, hy, hz), 0.15);
        
        const targetScale = h.openness < 0.2 ? 0.01 : h.openness;
        coreGroup.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);
      } else if (i === 0 && visibleHands === 0) {
        coreGroup.visible = true;
        coreGroup.position.lerp(new THREE.Vector3(0, 0, 0), 0.02);
        coreGroup.scale.lerp(new THREE.Vector3(1, 1, 1), 0.02);
      } else {
        coreGroup.visible = false;
      }

      // Xoay các đường băng liên tục
      coreGroup.children.forEach((child, childIdx) => {
        // Bỏ qua mesh đầu tiên vì nó là lõi trung tâm (hoặc xoay luôn cũng k sao)
        child.rotation.x += 0.005 + childIdx * 0.002;
        child.rotation.y += 0.005 + childIdx * 0.002;
      });
    });
  });

  return (
    <group>
      {/* 1. LAYER CHỮ LI TI */}
      {particlesData.map((data, i) => (
        <Text
          key={`text-${i}`}
          ref={(el) => { if (el) particleRefs.current[i] = el as THREE.Mesh; }}
          // --- THAY ĐỔI: Chữ rất nhỏ (li ti)
          fontSize={0.08}
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          {/* --- THAY ĐỔI: Chữ có màu trắng toát */}
          <meshBasicMaterial color={new THREE.Color(2, 2, 2)} toneMapped={false} transparent opacity={0.9} />
          {data.letter}
        </Text>
      ))}

      {/* 2. LAYER LÕI SÁNG & QUỸ ĐẠO (Tối đa 2 cái cho 2 tay) */}
      {[0, 1].map((index) => (
        <group key={`core-group-${index}`} ref={(el) => { if (el) coresRef.current[index] = el; }}>
          {/* Lõi tâm (Vùng toả sáng trắng trung tâm) */}
          <mesh>
            <sphereGeometry args={[0.3, 32, 32]} />
            <meshBasicMaterial color={new THREE.Color(5, 5, 5)} toneMapped={false} />
          </mesh>
          
          {/* Các đường băng quỹ đạo (Rings) chạy xung quanh */}
          {ringsData.map((ring, rIdx) => (
            <mesh key={`ring-${rIdx}`} rotation={[ring.rotX, ring.rotY, ring.rotZ]}>
              <torusGeometry args={[ring.radius, 0.015, 16, 100]} />
              <meshBasicMaterial color={new THREE.Color(1.5, 1.5, 1.5)} transparent opacity={0.4} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};
