import React, { useRef, useEffect, useState } from 'react';
import { Camera as CameraIcon, AlertTriangle } from 'lucide-react';

interface CameraProps {
  onFrameCapture: (base64Image: string) => void;
  isActive: boolean;
}

export interface CameraHandle {
  capture: () => void;
}

export const CameraWithRef = React.forwardRef<CameraHandle, CameraProps>(({ onFrameCapture, isActive }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [error, setError] = useState<string | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
  
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          streamRef.current = stream;
        }
        setError(null);
      } catch (err) {
        console.error("Camera access denied:", err);
        setError("Camera access denied. Please allow camera permissions.");
      }
    };
  
    const stopCamera = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  
    useEffect(() => {
      if (isActive) {
        startCamera();
      } else {
        stopCamera();
      }
      return () => stopCamera();
    }, [isActive]);
  
    React.useImperativeHandle(ref, () => ({
      capture: () => {
        if (videoRef.current && canvasRef.current && streamRef.current && !error) {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');
  
          if (context && video.videoWidth > 0 && video.videoHeight > 0) {
            // OPTIMIZATION: Resize image to reduce payload size and latency
            const MAX_WIDTH = 512;
            const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
            
            canvas.width = video.videoWidth * scale;
            canvas.height = video.videoHeight * scale;
            
            // Draw scaled image
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            
            // Export with slightly reduced quality for speed
            const base64Image = canvas.toDataURL('image/jpeg', 0.6).split(',')[1];
            onFrameCapture(base64Image);
          }
        }
      }
    }), [onFrameCapture, error]);
  
    return (
      <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
        {error ? (
          <div className="text-center p-6 text-red-400 bg-red-900/20 rounded-xl border border-red-500/30">
            <AlertTriangle className="w-12 h-12 mx-auto mb-4" />
            <p className="font-medium">{error}</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
              style={{ transform: 'scaleX(1)' }} 
            />
            {/* Visual placeholder when camera is initializing but no stream yet */}
            {isActive && !streamRef.current && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900 z-10 animate-pulse">
                <CameraIcon className="w-12 h-12 text-gray-700" />
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </>
        )}
      </div>
    );
});