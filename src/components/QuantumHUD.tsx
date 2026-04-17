import { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GestureState } from '../hooks/useHandTracking';

const LANGUAGES = [
  "JavaScript", "Python", "C++", "Rust", "Go", "Java", "Swift", "Kotlin", 
  "TypeScript", "Ruby", "PHP", "C#", "Dart", "Lua", "R", "SQL", "Scala", "Haskell"
];
const INSTANCES_PER_LANG = 40; // 18 ngôn ngữ x 40 = 720 hạt lấp lánh (vừa đủ không bị rối mã)

interface Props {
  handsRef: React.MutableRefObject<GestureState[]>;
}

export const QuantumHUD = ({ handsRef }: Props) => {
  const { viewport } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  
  // Mảng Refs chứa InstancedMesh của từng ngôn ngữ
  const meshesRef = useRef<(THREE.InstancedMesh | null)[]>([]);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringsRef = useRef<THREE.Group>(null);
  const wireframeRef = useRef<THREE.Mesh>(null);
  
  // Trạng thái Lerp (Chống giật mượt mà khi di chuyển / chuyển tay)
  const currentPos = useRef(new THREE.Vector3(0, 0, -5));
  const targetPos = useRef(new THREE.Vector3(0, 0, -5));
  const currentScale = useRef(0);
  const targetScale = useRef(0);

  // 1. Sinh Textures Canvas (Nhanh chóng tạo ảnh text các ngôn ngữ)
  const languageTextures = useMemo(() => {
    return LANGUAGES.map(lang => {
        const canvas = document.createElement('canvas');
        canvas.width = 256; canvas.height = 64; 
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.clearRect(0, 0, 256, 64);
            ctx.font = 'bold 36px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            // Phát sáng viền xanh Cyber
            ctx.shadowColor = '#00f2ff';
            ctx.shadowBlur = 8;
            ctx.fillStyle = '#ffffff'; 
            ctx.fillText(lang, 128, 32);
        }
        return new THREE.CanvasTexture(canvas);
    });
  }, []);

  // 2. Dữ liệu Quỹ đạo hỗn loạn siêu việt (Sinh 1 lần)
  const languageClusters = useMemo(() => {
    return LANGUAGES.map(() => {
        const data = [];
        for (let i = 0; i < INSTANCES_PER_LANG; i++) {
            const radius = Math.pow(Math.random(), 2) * 3 + 0.5; // Tập trung xung quanh lõi
            const speed = (Math.random() - 0.5) * 2.0; // Tốc độ trôi lơ lửng chậm mượt 
            const phase = Math.random() * Math.PI * 2;
            const q = new THREE.Quaternion().setFromAxisAngle(
                new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).normalize(),
                Math.random() * Math.PI * 2
            );
            data.push({ radius, speed, phase, q });
        }
        return data;
    });
  }, []);

  // Biến Memory-Safe
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempV = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const hands = handsRef.current;
    
    // TÌM TAY NEO SẢN PHẨM: Ưu tiên tay đang dơ 1 ngón trỏ
    const anchorHand = hands.find(h => h.isPointing);
    let scaleHand = null;

    if (anchorHand) {
       // TAY CÒN LẠI DÙNG ĐỂ ZOOM
       scaleHand = hands.find(h => h !== anchorHand);
       
       // Calc X, Y 
       const px = (0.5 - anchorHand.indexTip.x) * viewport.width;
       const py = -(anchorHand.indexTip.y - 0.5) * viewport.height;
       
       // Calc Z-Depth: Tay gần Camera -> palmSize to -> z rút ngắn lại (gần 0)
       // Tay xa Camera -> palmSize nhỏ -> z âm sâu (-10)
       const pDepth = Math.max(anchorHand.palmSize, 0.02);
       const pz = -0.5 / pDepth; 
       
       targetPos.current.set(px, py, pz); 
       
       if (scaleHand) {
           const rawScale = scaleHand.pinchDistRatio * 1.5; 
           targetScale.current = THREE.MathUtils.clamp(rawScale, 0.4, 4.0);
       } else {
           targetScale.current = 0.5; 
       }
    } else {
       targetScale.current = 0;
    }

    // --- TRANSITION LERP PHYSICS ---
    currentPos.current.lerp(targetPos.current, 0.15); 
    currentScale.current = THREE.MathUtils.lerp(currentScale.current, targetScale.current, 0.15);

    if (groupRef.current) {
        groupRef.current.position.copy(currentPos.current);
        groupRef.current.scale.setScalar(currentScale.current);
    }

    const time = state.clock.getElapsedTime();

    // --- PARTICLE SWARM SYSTEM LỢI HẠI ---
    if (currentScale.current > 0.05) {
        for(let l = 0; l < LANGUAGES.length; l++) {
           const mesh = meshesRef.current[l];
           if (!mesh) continue;
           
           const cluster = languageClusters[l];
           for(let i=0; i < INSTANCES_PER_LANG; i++) {
              const p = cluster[i];
              const angle = time * p.speed + p.phase;
              
              tempV.set(Math.cos(angle) * p.radius, Math.sin(angle) * p.radius, 0);
              tempV.applyQuaternion(p.q);
              dummy.position.copy(tempV);
              
              // KHÁC BIỆT CHÍNH: Toàn bộ chữ luôn xoay mặt về góc nhìn Camera (dễ đọc)
              dummy.lookAt(state.camera.position);

              const s = 1.0 + Math.sin(time * 2 + p.phase) * 0.2; 
              dummy.scale.setScalar(s * 0.6); 
              dummy.updateMatrix();
              mesh.setMatrixAt(i, dummy.matrix);
           }
           mesh.instanceMatrix.needsUpdate = true;
        }
    }

    // --- AUTO ROTATE LÕI CHI TIẾT ---
    if (ringsRef.current) {
       ringsRef.current.rotation.x += 0.005;
       ringsRef.current.rotation.y += 0.01;
       ringsRef.current.rotation.z -= 0.002;
    }
    if (wireframeRef.current && coreRef.current) {
       wireframeRef.current.rotation.y -= 0.02;
       wireframeRef.current.rotation.x -= 0.01;
       coreRef.current.rotation.y += 0.005;
    }
  });

  return (
    <group ref={groupRef}>

      {/* SWARM PARTICLES TEXT (Lập trình ngôn ngữ) */}
      <group>
         {LANGUAGES.map((lang, idx) => (
             <instancedMesh key={lang} ref={(el) => { if (meshesRef.current) meshesRef.current[idx] = el; }} args={[undefined, undefined, INSTANCES_PER_LANG]}>
                 <planeGeometry args={[0.3, 0.075]} />
                 <meshBasicMaterial map={languageTextures[idx]} color="#00f2ff" transparent depthWrite={false} toneMapped={false} />
             </instancedMesh>
         ))}
      </group>

      {/* WHITE ORBITAL RINGS */}
      <group ref={ringsRef}>
         <mesh rotation={[Math.PI / 2, 0, 0]}>
             <torusGeometry args={[1.5, 0.005, 12, 64]} />
             <meshBasicMaterial color={new THREE.Color(1, 1, 1)} transparent opacity={0.6} toneMapped={false} depthWrite={false} />
         </mesh>
         <mesh rotation={[0, Math.PI / 3, 0]}>
             <torusGeometry args={[2.0, 0.005, 12, 64]} />
             <meshBasicMaterial color={new THREE.Color(1.5, 1.5, 1.5)} transparent opacity={0.5} toneMapped={false} depthWrite={false} />
         </mesh>
         <mesh rotation={[Math.PI / 4, Math.PI / 4, 0]}>
             <torusGeometry args={[2.8, 0.005, 12, 64]} />
             <meshBasicMaterial color={new THREE.Color(2, 2, 2)} transparent opacity={0.4} toneMapped={false} depthWrite={false} />
         </mesh>
      </group>

      {/* LÕI CHI TIẾT SẢN PHẨM (Wireframe Icosahedron & Glowing Sphere) */}
      <mesh ref={wireframeRef}>
        <icosahedronGeometry args={[0.22, 1]} />
        <meshBasicMaterial color="#00f2ff" wireframe transparent opacity={0.8} />
      </mesh>
      
      <mesh ref={coreRef}>
        <sphereGeometry args={[0.15, 32, 32]} />
        <meshBasicMaterial color={new THREE.Color(4, 4, 4)} transparent opacity={0.9} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
};
