import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { QuantumHUD } from './components/QuantumHUD';
import { useHandTracking } from './hooks/useHandTracking';

export default function App() {
  const { handsRef, setVideoElement } = useHandTracking();

  useEffect(() => {
    const startWebcam = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        const video = document.createElement('video');
        video.srcObject = stream;
        video.playsInline = true;
        // Styles: Fullscreen absolute behind Canvas
        video.style.position = 'absolute';
        video.style.top = '0';
        video.style.left = '0';
        video.style.width = '100vw';
        video.style.height = '100vh';
        video.style.objectFit = 'cover';
        video.style.zIndex = '-1';
        video.style.transform = 'scaleX(-1)'; // Lật gương
        // Cập nhật để nhìn thấy tay rõ ràng, không làm tối quá gắt nữa
        video.style.filter = 'brightness(0.9) contrast(1.1)'; 
        
        video.onloadedmetadata = () => {
          video.play();
        };
        document.body.appendChild(video);
        setVideoElement(video);
      } catch (err) {
        console.error('Camera Access Denied:', err);
      }
    };
    
    startWebcam();
  }, [setVideoElement]);

  return (
    <div className="w-full h-screen overflow-hidden bg-black font-sans relative">
      
      {/* 
        NO UI. NO CSS DOM OVERLAYS. 
        Mọi tương tác dựa hoàn toàn trên 3D Gesture Matrix. 
      */}

      {/* R3F WebGL Canvas */}
      <Canvas 
        className="w-full h-full cursor-none z-[1] relative"
        gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }} 
        camera={{ position: [0, 0, 5], fov: 60 }}
      >
        <ambientLight intensity={0.5} />
        
        {/* Core Logic Hạt và Quỹ đạo 3D */}
        <QuantumHUD handsRef={handsRef} />
        
        {/* Hậu kỳ: Neon Bloom trắng lóa */}
        <EffectComposer>
          <Bloom 
            luminanceThreshold={0.2} 
            luminanceSmoothing={0.9} 
            intensity={2.5} 
            mipmapBlur={true} 
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
