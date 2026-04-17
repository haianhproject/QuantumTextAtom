import { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export interface GestureState {
  isPointing: boolean;
  indexTip: { x: number; y: number; z: number };
  pinchDistRatio: number; // Tỉ lệ khoảng cách ngón cái - ngón trỏ để thu phóng
  palmSize: number; // Để tính toán độ gần / xa (Z-Depth)
}

export function useHandTracking() {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const handsRef = useRef<GestureState[]>([]);
  const isReady = useRef(false);

  useEffect(() => {
    let landmarker: HandLandmarker | null = null;
    let animationFrameId: number;

    const init = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 2
        });
        isReady.current = true;
      } catch (err) {
        console.error("Failed to initialize MediaPipe", err);
      }
    };
    init();

    let lastVideoTime = -1;

    const detect = () => {
      if (isReady.current && videoElement && videoElement.readyState >= 2 && landmarker) {
        if (videoElement.currentTime !== lastVideoTime) {
          lastVideoTime = videoElement.currentTime;
          const results = landmarker.detectForVideo(videoElement, performance.now());

          if (results.landmarks) {
            handsRef.current = results.landmarks.map(landmarks => {
              const getDist = (p1: any, p2: any) => Math.hypot(p1.x - p2.x, p1.y - p2.y, p1.z - p2.z);
              
              const wrist = landmarks[0];
              const thumbTip = landmarks[4];
              const indexTip = landmarks[8];
              const midTip = landmarks[12];
              const ringTip = landmarks[16];
              const pinkyTip = landmarks[20];
              const palmCenter = landmarks[9];

              // Chiều dài thực tế của bàn tay trên khung hình (Dùng để tính Z-Depth)
              // Càng xa camera -> palmSize càng nhỏ
              const palmSize = getDist(wrist, palmCenter) || 0.1;

              // Chiều dài từ cổ tay đến các đầu ngón
              const dIndex = getDist(wrist, indexTip);
              const dMid = getDist(wrist, midTip);
              const dRing = getDist(wrist, ringTip);
              const dPinky = getDist(wrist, pinkyTip);

              // Nhận diện DƠ 1 NGÓN TRỎ mạnh mẽ hơn (ngón trỏ dài hơn các ngón kia đáng kể)
              const isPointing = dIndex > dMid * 1.3 && dIndex > dRing * 1.3 && dIndex > dPinky * 1.3;

              // Tính khoảng cách ngón Cái và ngón Trỏ để phục vụ tính năng Zoom
              const thumbIndexDist = getDist(thumbTip, indexTip);
              const pinchDistRatio = thumbIndexDist / palmSize; // Chuẩn hóa bỏ qua việc xa gần

              return {
                isPointing,
                indexTip: { x: indexTip.x, y: indexTip.y, z: indexTip.z },
                pinchDistRatio,
                palmSize
              };
            });
          } else {
            handsRef.current = [];
          }
        }
      }
      animationFrameId = requestAnimationFrame(detect);
    };
    detect();

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (landmarker) landmarker.close();
    };
  }, [videoElement]);

  return { handsRef, setVideoElement };
}
