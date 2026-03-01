import React, { useRef, useEffect } from 'react';
import { AudioStreamer } from '../services/audioStreamer';

interface PixelBackgroundProps {
  mood: string;
  isPlaying: boolean;
  audioStreamer: AudioStreamer | null;
  bpm: number;
}

const PALETTES: Record<string, string[]> = {
  warm: ['#2b0f0f', '#591c1c', '#8c2e2e', '#bf4040', '#f25252', '#ff8080', '#ffb3b3', '#ffe6e6'],
  cold: ['#0f1a2b', '#1c2e59', '#2e458c', '#405cbf', '#5273f2', '#8099ff', '#b3c2ff', '#e6ebff'],
  nature: ['#0f2b15', '#1c5926', '#2e8c3d', '#40bf55', '#52f26d', '#80ff95', '#b3ffc0', '#e6ffe8'],
  dark: ['#000000', '#1a1a1a', '#333333', '#4d4d4d', '#666666', '#808080', '#999999', '#b3b3b3'],
  energetic: ['#2b0f26', '#591c4d', '#8c2e78', '#bf40a3', '#f252ce', '#ff80e2', '#ffb3ef', '#ffe6fa'],
  
  // New Object-Specific Palettes
  ocean: ['#001a33', '#003366', '#004d99', '#0066cc', '#0080ff', '#3399ff', '#66b3ff', '#99ccff'], // Deep blues
  sunset: ['#2b0f1a', '#591c33', '#8c2e4d', '#bf4066', '#f25280', '#ff8099', '#ffb3cc', '#ffe6f0'], // Pink/Purples
  coffee: ['#1a1109', '#332211', '#4d331a', '#664422', '#80552b', '#996633', '#b3804d', '#cc9966'], // Browns
  urban: ['#1a1a1a', '#2b2b33', '#3d3d4d', '#4e4e66', '#606080', '#717199', '#8383b3', '#9494cc'], // Blue-Greys
  sky: ['#002244', '#004488', '#0066cc', '#3399ff', '#66ccff', '#99e6ff', '#ccf2ff', '#e6f9ff'], // Sky blues
  forest: ['#0a1a0a', '#142b14', '#1f3d1f', '#294d29', '#336633', '#4d804d', '#669966', '#80b380'], // Deep Greens
  
  default: ['#1a0f2b', '#2e1c59', '#452e8c', '#5c40bf', '#7352f2', '#9980ff', '#c2b3ff', '#ebe6ff'],
};

const getPalette = (mood: string): string[] => {
  const lowerMood = mood.toLowerCase();
  
  // Object/Scene Detection (Priority)
  if (lowerMood.includes('ocean') || lowerMood.includes('sea') || lowerMood.includes('water') || lowerMood.includes('beach')) return PALETTES.ocean;
  if (lowerMood.includes('coffee') || lowerMood.includes('cafe') || lowerMood.includes('brown') || lowerMood.includes('wood')) return PALETTES.coffee;
  if (lowerMood.includes('forest') || lowerMood.includes('tree') || lowerMood.includes('plant') || lowerMood.includes('jungle')) return PALETTES.forest;
  if (lowerMood.includes('sky') || lowerMood.includes('cloud') || lowerMood.includes('air')) return PALETTES.sky;
  if (lowerMood.includes('city') || lowerMood.includes('urban') || lowerMood.includes('street') || lowerMood.includes('building') || lowerMood.includes('office')) return PALETTES.urban;
  if (lowerMood.includes('sunset') || lowerMood.includes('sunrise') || lowerMood.includes('dusk')) return PALETTES.sunset;

  // Mood Fallbacks
  if (lowerMood.includes('warm') || lowerMood.includes('fire') || lowerMood.includes('orange') || lowerMood.includes('red')) return PALETTES.warm;
  if (lowerMood.includes('cold') || lowerMood.includes('blue') || lowerMood.includes('ice') || lowerMood.includes('calm')) return PALETTES.cold;
  if (lowerMood.includes('green') || lowerMood.includes('nature')) return PALETTES.nature;
  if (lowerMood.includes('dark') || lowerMood.includes('night') || lowerMood.includes('black')) return PALETTES.dark;
  if (lowerMood.includes('energetic') || lowerMood.includes('party') || lowerMood.includes('happy') || lowerMood.includes('pink')) return PALETTES.energetic;
  
  return PALETTES.default;
};

export const PixelBackground: React.FC<PixelBackgroundProps> = ({ mood, isPlaying, audioStreamer, bpm }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Low resolution for pixel art look
    const width = 64;
    const height = 64;
    canvas.width = width;
    canvas.height = height;

    let time = 0;
    const particles: { x: number; y: number; speed: number; colorIndex: number }[] = [];

    // Initialize particles
    for (let i = 0; i < 50; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 0.1 + Math.random() * 0.2,
        colorIndex: Math.floor(Math.random() * 8),
      });
    }

    let smoothedBass = 0;
    let smoothedHigh = 0;

    const easeInOutCubic = (x: number): number => {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    };

    const render = () => {
      const palette = getPalette(mood);
      
      // Get audio data
      let targetBass = 0;
      let targetHigh = 0;
      
      if (isPlaying && audioStreamer) {
        const data = audioStreamer.getAudioData();
        if (data.length > 0) {
          // With fftSize=64, we have 32 bins. 
          // Bin 0 is roughly 0-700Hz (Bass)
          // Bins 1-31 are Mids/Highs
          
          targetBass = data[0] / 255;
          
          // Average the rest for "activity"
          let highSum = 0;
          for (let i = 1; i < data.length; i++) {
            highSum += data[i];
          }
          targetHigh = (highSum / (data.length - 1)) / 255;
        }
      }

      // Smooth out the levels dramatically using LERP
      smoothedBass += (targetBass - smoothedBass) * 0.1;
      smoothedHigh += (targetHigh - smoothedHigh) * 0.1;

      // Apply ease-in-out to the smoothed value for visual coherence
      const pulse = easeInOutCubic(smoothedBass); 
      const activity = easeInOutCubic(smoothedHigh);

      // Clear with base color
      ctx.fillStyle = palette[0];
      ctx.fillRect(0, 0, width, height);

      // Apply "Shake" on strong beats
      ctx.save();
      if (pulse > 0.5) {
        const shake = (pulse - 0.5) * 4;
        const dx = (Math.random() - 0.5) * shake;
        const dy = (Math.random() - 0.5) * shake;
        ctx.translate(dx, dy);
      }

      // Draw dynamic background pattern
      for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
          // Plasma effect
          // Speed up time with bass
          const v = Math.sin(x * 0.08 + time) + 
                   Math.cos(y * 0.08 + time) + 
                   Math.sin((x + y) * 0.04 + time);
          
          // Modulate with audio
          // Bass drives the color intensity shifts significantly
          const audioMod = (pulse * 3) + (activity * 1);
          
          // Calculate palette index
          // We want the pattern to "flash" with the beat
          const normalizedV = (v + 3) / 6; // 0 to 1 approx
          const index = Math.floor(normalizedV * (palette.length - 1) + audioMod);
          
          const clampedIndex = Math.max(0, Math.min(palette.length - 1, index));
          
          if (clampedIndex > 0) {
             ctx.fillStyle = palette[clampedIndex];
             ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      ctx.restore();

      const BPM_SCORE = 240

      // Draw particles
      particles.forEach(p => {
        // Move faster with music and bpm
        const bpmFactor = bpm / BPM_SCORE;
        
        // Highs make particles jitter/scatter
        const jitter = activity * 0.5;
        const jitterX = (Math.random() - 0.5) * jitter;
        
        // Bass makes them shoot up faster
        const speed = (p.speed * bpmFactor * 0.01); 
        
        p.y -= speed;
        p.x += jitterX;

        // Wrap around
        if (p.y < 0) {
          p.y = height;
          p.x = Math.random() * width;
        }
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        
        // Color based on palette + pulse
        // On beat, particles get brighter
        const colorOffset = Math.floor(pulse * 2);
        const colorIdx = (p.colorIndex + colorOffset) % palette.length;
        
        ctx.fillStyle = palette[colorIdx];
        ctx.fillRect(Math.floor(p.x), Math.floor(p.y), 1, 1);
      });

      // Time progression
      const bpmFactor = bpm / BPM_SCORE;
      // Time moves faster on the beat
      time += (0.01 * bpmFactor);
      
      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [mood, isPlaying, audioStreamer, bpm]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};
