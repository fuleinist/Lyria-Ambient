import React, { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import { AudioStreamer } from './services/audioStreamer';
import { analyzeImage, connectToMusic } from './services/gemini';
import { motion } from 'motion/react';
import { Play, Square, Music, Camera, Loader2 } from 'lucide-react';
import { PixelBackground } from './components/PixelBackground';

const STYLES = [
  "Jazz", "Soul", "R&B", "J-Pop", "Classical", "Chinese", "Japanese", "Folk", "Ambient", "Lo-Fi"
];

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentMood, setCurrentMood] = useState<string>("");
  const [selectedStyle, setSelectedStyle] = useState<string>("Ambient");
  const [bpm, setBpm] = useState<number>(90);
  const [temperature, setTemperature] = useState<number>(1.0);
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);

  const webcamRef = useRef<Webcam>(null);
  const audioStreamerRef = useRef<AudioStreamer | null>(null);
  const musicSessionRef = useRef<any>(null);
  const analysisIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const updateConfig = async (newBpm: number, newTemp: number) => {
    if (!musicSessionRef.current) return;
    try {
      await musicSessionRef.current.setMusicGenerationConfig({
        musicGenerationConfig: {
          bpm: newBpm,
          temperature: newTemp,
        },
      });
    } catch (err) {
      console.error("Failed to update config:", err);
    }
  };

  const handleBpmChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newBpm = parseInt(e.target.value);
    setBpm(newBpm);
    if (isPlaying) updateConfig(newBpm, temperature);
  };

  const handleTemperatureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTemp = parseFloat(e.target.value);
    setTemperature(newTemp);
    if (isPlaying) updateConfig(bpm, newTemp);
  };

  const handleStart = async () => {
    try {
      setIsInitializing(true);
      setError(null);

      // 1. Initialize Audio Streamer
      if (!audioStreamerRef.current) {
        audioStreamerRef.current = new AudioStreamer();
      }
      await audioStreamerRef.current.init();

      // 2. Connect to Music Session
      // We pass a callback to handle incoming audio chunks
      const session = await connectToMusic(
        (chunk) => {
          if (audioStreamerRef.current) {
            audioStreamerRef.current.processChunk(chunk);
          }
        },
        (err) => {
          setError(`Music Session Error: ${err.message || err}`);
          stopExperience();
        }
      );

      console.log({session })
      
      musicSessionRef.current = session;

      // 3. Set Initial Prompt
      const initialPrompt = `${selectedStyle} music with a calm atmosphere.`;
  
      await session.setWeightedPrompts({
        weightedPrompts: [{ text: initialPrompt, weight: 1.0 }]
      });

      // 4. Set Config
      await session.setMusicGenerationConfig({
        musicGenerationConfig: {
          bpm: bpm,
          temperature: temperature,
        },
      });

      // 5. Start Music Generation
      await session.play();

      // 6. Start Image Analysis Loop
      startAnalysisLoop();

      setIsPlaying(true);
    } catch (err: any) {
      console.error("Failed to start:", err);
      setError(err.message || "Failed to start experience");
    } finally {
      setIsInitializing(false);
    }
  };

  const stopExperience = () => {
    if (musicSessionRef.current) {
      // Try to stop session if method exists
      try {
        musicSessionRef.current.stop(); 
      } catch (e) {
        console.warn("Could not stop session:", e);
      }
      musicSessionRef.current = null;
    }

    if (audioStreamerRef.current) {
      audioStreamerRef.current.stop();
    }

    if (analysisIntervalRef.current) {
      clearInterval(analysisIntervalRef.current);
      analysisIntervalRef.current = null;
    }

    setIsPlaying(false);
  };

  const startAnalysisLoop = () => {
    // Analyze immediately
    analyzeCurrentFrame();

    // Then every 15 seconds
    analysisIntervalRef.current = setInterval(analyzeCurrentFrame, 15000);
  };

  const analyzeCurrentFrame = async () => {
    if (!webcamRef.current) return;
    
    const imageSrc = webcamRef.current.getScreenshot();
    if (!imageSrc) return;

    try {
      const mood = await analyzeImage(imageSrc);
      setCurrentMood(mood);
      updateMusicPrompt(mood, selectedStyle);
    } catch (err) {
      console.error("Analysis failed:", err);
    }
  };

  const updateMusicPrompt = async (mood: string, style: string) => {
    if (!musicSessionRef.current) return;

    const promptText = `${style} music with a ${mood} atmosphere.`;
    console.log("Updating prompt to:", promptText);

    try {
      await musicSessionRef.current.setWeightedPrompts({
        weightedPrompts: [{ text: promptText, weight: 1.0 }]
      });
    } catch (err) {
      console.error("Failed to update prompt:", err);
    }
  };

  // Update prompt when style changes manually
  useEffect(() => {
    if (isPlaying && currentMood) {
      updateMusicPrompt(currentMood, selectedStyle);
    }
  }, [selectedStyle]);

  return (
    <div className="min-h-screen bg-neutral-900 text-white font-sans selection:bg-indigo-500/30 relative overflow-hidden">
      <PixelBackground 
        mood={currentMood} 
        isPlaying={isPlaying} 
        audioStreamer={audioStreamerRef.current} 
        bpm={bpm}
      />
      
      <div className="relative z-10 max-w-4xl mx-auto p-6 flex flex-col gap-8">
        
        {/* Header */}
        <header className="flex items-center justify-between border-b border-white/10 pb-6">
          <div>
            <h1 className="text-3xl font-light tracking-tight">Lyria Ambient</h1>
            <p className="text-neutral-400 mt-1">The Living Ambient Synthesizer</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
            <div className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-700'}`} />
            {isPlaying ? 'LIVE' : 'OFFLINE'}
          </div>
        </header>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Left Column: Visuals */}
          <div className="space-y-6">
            <div className="relative aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl border border-white/10 group">
              {/* @ts-ignore */}
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                className="w-full h-full object-cover opacity-50 group-hover:opacity-80 transition-opacity duration-700"
              />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <Camera className="w-12 h-12 text-white/20"/>
              </div>
              
              {/* Overlay Mood */}
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                <p className="text-xs font-mono text-neutral-400 uppercase tracking-widest mb-1">Detected Mood</p>
                <p className="text-lg font-medium text-white">{currentMood + `Style: ${selectedStyle}`}</p>
              </div>
            </div>

            {/* Controls */}
            <div className="flex gap-4">
              {!isPlaying ? (
                <button
                  onClick={handleStart}
                  disabled={isInitializing}
                  className="flex-1 bg-white text-black h-14 rounded-xl font-medium hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isInitializing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                  Start Experience
                </button>
              ) : (
                <button
                  onClick={stopExperience}
                  className="flex-1 bg-red-500/10 text-red-500 border border-red-500/20 h-14 rounded-xl font-medium hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2"
                >
                  <Square className="w-5 h-5 fill-current" />
                  Stop
                </button>
              )}
            </div>
            
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                {error}
              </div>
            )}
          </div>

          {/* Right Column: Style Selection */}
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
                <Music className="w-5 h-5 text-indigo-400" />
                Select Style
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {STYLES.map((style) => (
                  <button
                    key={style}
                    onClick={() => setSelectedStyle(style)}
                    className={`
                      p-4 rounded-xl text-left transition-all duration-200 border
                      ${selectedStyle === style 
                        ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300 shadow-[0_0_20px_rgba(99,102,241,0.15)]' 
                        : 'bg-neutral-800/50 border-white/5 text-neutral-400 hover:bg-neutral-800 hover:border-white/10'}
                    `}
                  >
                    <span className="block text-sm font-medium">{style}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 bg-neutral-800/30 rounded-2xl border border-white/5">
              <h3 className="text-sm font-mono text-neutral-500 uppercase tracking-widest mb-4">Controls</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-neutral-400">BPM</span>
                    <span className="text-white font-mono">{bpm}</span>
                  </div>
                  <input
                    type="range"
                    min="60"
                    max="180"
                    step="1"
                    value={bpm}
                    onChange={handleBpmChange}
                    className="w-full h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-neutral-400">Temperature</span>
                    <span className="text-white font-mono">{temperature.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="2.0"
                    step="0.1"
                    value={temperature}
                    onChange={handleTemperatureChange}
                    className="w-full h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="p-6 bg-neutral-800/30 rounded-2xl border border-white/5">
              <h3 className="text-sm font-mono text-neutral-500 uppercase tracking-widest mb-4">System Status</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Camera Feed</span>
                  <span className="text-emerald-400">Active</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Vision Model</span>
                  <span className="text-indigo-400">Gemini 2.5 Flash</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Audio Engine</span>
                  <span className={isPlaying ? "text-emerald-400" : "text-neutral-600"}>
                    {isPlaying ? "Generating (Lyria)" : "Standby"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Update Interval</span>
                  <span className="text-neutral-200">15s</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
