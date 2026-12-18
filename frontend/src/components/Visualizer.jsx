import React, { useEffect, useRef } from 'react';

const Visualizer = ({ isListening, stream, mode }) => {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI displays
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    // Web Audio API Setup
    if (isListening && stream) {
      try {
        // Only initialize AudioContext once or if closed
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        const audioCtx = audioCtxRef.current;
        
        // Resume context if suspended (common browser security constraint)
        if (audioCtx.state === 'suspended') {
          audioCtx.resume();
        }

        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyserRef.current = analyser;

        // Disconnect previous source if any
        if (sourceRef.current) {
          sourceRef.current.disconnect();
        }

        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);
        sourceRef.current = source;

      } catch (err) {
        console.error("Failed to initialize Web Audio visualizer:", err);
      }
    } else {
      // Disconnect and clean up if stopped
      if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
      }
      analyserRef.current = null;
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        // Keep context, just suspend it
        audioCtxRef.current.suspend();
      }
    }

    // Animation Loop
    let phase = 0;
    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);

      ctx.clearRect(0, 0, width, height);

      const analyser = analyserRef.current;
      
      if (isListening && analyser) {
        // Active mode: draw actual real-time audio wave
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        // Draw frequency bars or waveform
        // Let's do a glowing, centered wave
        analyser.getByteTimeDomainData(dataArray);

        ctx.lineWidth = 3;
        const gradient = ctx.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, '#818cf8'); // Indigo
        gradient.addColorStop(0.5, '#a78bfa'); // Violet
        gradient.addColorStop(1, '#f43f5e'); // Rose
        ctx.strokeStyle = gradient;
        ctx.shadowBlur = 15;
        ctx.shadowColor = 'rgba(129, 140, 248, 0.5)';

        ctx.beginPath();
        const sliceWidth = width / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0; // Normalized -1.0 to 1.0
          const y = (v * height) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }

          x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.stroke();
        ctx.shadowBlur = 0; // reset
      } else {
        // Idle mode or mobile SpeechRecognition mode (no concurrent getUserMedia stream)
        ctx.lineWidth = isListening ? 3 : 2;
        if (isListening) {
          ctx.shadowBlur = 12;
          ctx.shadowColor = 'rgba(129, 140, 248, 0.45)';
        }

        // Draw multiple offset waves for a rich, layered fluid effect
        for (let w = 0; w < 3; w++) {
          ctx.beginPath();
          const amplitude = isListening ? (26 - w * 6) : (15 - w * 4);
          const frequency = (isListening ? 0.018 : 0.01) + w * 0.005;

          ctx.strokeStyle = isListening
            ? (w === 1 ? 'rgba(167, 139, 250, 0.85)' : w === 2 ? 'rgba(244, 63, 94, 0.65)' : 'rgba(129, 140, 248, 0.75)')
            : (w === 1 ? 'rgba(167, 139, 250, 0.35)' : w === 2 ? 'rgba(244, 63, 94, 0.15)' : 'rgba(129, 140, 248, 0.15)');

          for (let x = 0; x < width; x++) {
            const y = height / 2 + Math.sin(x * frequency + phase + w * 1.5) * amplitude;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;

        phase += isListening ? 0.065 : 0.02;
      }
    };

    draw();

    // Clean up function
    return () => {
      cancelAnimationFrame(animationRef.current);
      if (sourceRef.current) {
        try { sourceRef.current.disconnect(); } catch (_) {}
        sourceRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [isListening, stream, mode]);

  return (
    <div className={`visualizer-container ${isListening ? 'recording' : ''}`}>
      <canvas ref={canvasRef} className="visualizer-canvas" />
    </div>
  );
};

export default Visualizer;
