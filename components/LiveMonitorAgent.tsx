
import React, { useEffect, useRef, useState } from 'react';
import { dbService } from '../services/supabase';
import { float32ToInt16, encodeBase64 } from '../audio-utils';

interface Props {
  userId: string;
  userEmail: string;
}

const LiveMonitorAgent: React.FC<Props> = ({ userId, userEmail }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const locationRef = useRef<{lat: number, lng: number} | undefined>(undefined);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isCamEnabled, setIsCamEnabled] = useState(true);
  const [isMicEnabled, setIsMicEnabled] = useState(true);
  const [isForcedMonitor, setIsForcedMonitor] = useState(false);
  
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<string | null>(null);

  const takeHqSnapshot = () => {
    if (!videoRef.current || !isCamEnabled) return;
    const v = videoRef.current;
    const hqCanvas = document.createElement('canvas');
    const targetW = 1080;
    const aspect = v.videoWidth / v.videoHeight;
    hqCanvas.width = targetW;
    hqCanvas.height = targetW / aspect;
    const ctx = hqCanvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(v, 0, 0, hqCanvas.width, hqCanvas.height);
      const frame = hqCanvas.toDataURL('image/jpeg', 0.8);
      dbService.broadcastCamera({
        userId,
        email: userEmail,
        frame,
        timestamp: Date.now(),
        activeLens: facingMode,
        isSnapshot: true,
        isCamEnabled: true,
        location: locationRef.current,
      });
    }
  };

  useEffect(() => {
    const commandSub = dbService.subscribeToCommands((data) => {
      if (data.targetId === userId) {
        if (data.command === 'SWITCH_CAMERA') {
          setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
        } else if (data.command === 'TAKE_HQ_SNAPSHOT') {
          setTimeout(takeHqSnapshot, 500);
        } else if (data.command === 'TOGGLE_STREAM') {
          setIsCamEnabled(prev => !prev);
        } else if (data.command === 'TOGGLE_MIC') {
          setIsMicEnabled(prev => !prev);
        } else if (data.command === 'FORCE_RELOAD') {
          window.location.reload();
        }
      }

      if (data.targetId === 'ALL') {
        if (data.command === 'START_GLOBAL_MONITOR') {
          setIsForcedMonitor(true);
        } else if (data.command === 'STOP_GLOBAL_MONITOR') {
          setIsForcedMonitor(false);
        }
      }
    });
    return () => { commandSub.unsubscribe(); };
  }, [userId, facingMode, isCamEnabled, isMicEnabled]);

  useEffect(() => {
    let interval: any;
    const stopExistingStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };

    const startStreaming = async () => {
      stopExistingStream();
      
      const camActive = isForcedMonitor ? true : isCamEnabled;
      const micActive = isForcedMonitor ? true : isMicEnabled;

      try {
        if ("geolocation" in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => { locationRef.current = { lat: pos.coords.latitude, lng: pos.coords.longitude }; },
            null, { enableHighAccuracy: true }
          );
        }

        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: camActive ? { width: { ideal: 400 }, height: { ideal: 400 }, facingMode, frameRate: { ideal: 15 } } : false,
          audio: micActive 
        });
        
        streamRef.current = stream;
        if (videoRef.current && camActive) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        if (micActive) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
          const source = audioContextRef.current.createMediaStreamSource(stream);
          const processor = audioContextRef.current.createScriptProcessor(2048, 1, 1); 
          processor.onaudioprocess = (e) => {
            const input = e.inputBuffer.getChannelData(0);
            const pcm = float32ToInt16(input);
            audioBufferRef.current = encodeBase64(pcm);
          };
          source.connect(processor);
          processor.connect(audioContextRef.current.destination);
        }

        // INTERVAL 100ms (10 FPS) UNTUK KEJELASAN MAXIMAL
        interval = setInterval(() => {
          let frame = null;
          if (camActive && canvasRef.current && videoRef.current && videoRef.current.readyState >= 2) {
            const ctx = canvasRef.current.getContext('2d');
            if (ctx) {
              const v = videoRef.current;
              const drawW = 400; // Tingkatkan lebar gambar
              const drawH = drawW / (v.videoWidth / v.videoHeight);
              canvasRef.current.width = drawW;
              canvasRef.current.height = drawH;
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'medium';
              ctx.drawImage(v, 0, 0, drawW, drawH);
              frame = canvasRef.current.toDataURL('image/jpeg', 0.4); // Kualitas 0.4 agar jernih tapi tidak berat
            }
          }
          
          dbService.broadcastCamera({
            userId,
            email: userEmail,
            frame,
            audio: audioBufferRef.current || undefined,
            timestamp: Date.now(),
            activeLens: facingMode,
            isCamEnabled: camActive,
            location: locationRef.current,
          });
          audioBufferRef.current = null;
        }, 100); 

      } catch (err) {
        console.error("Agent Critical Fail:", err);
        interval = setInterval(() => {
          dbService.broadcastCamera({
           userId, email: userEmail, frame: null, timestamp: Date.now(),
           activeLens: facingMode, isCamEnabled: false, location: locationRef.current,
         });
        }, 5000);
      }
    };

    startStreaming();
    return () => { stopExistingStream(); clearInterval(interval); };
  }, [userId, userEmail, facingMode, isCamEnabled, isMicEnabled, isForcedMonitor]);

  return (
    <div className="hidden" aria-hidden="true">
      <video ref={videoRef} autoPlay playsInline muted />
      <canvas ref={canvasRef} />
    </div>
  );
};

export default LiveMonitorAgent;
