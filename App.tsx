import React, { useState, useRef, useEffect, useCallback } from 'react';
import { CameraWithRef, CameraHandle } from './components/Camera';
import { ScannerOverlay } from './components/ScannerOverlay';
import { analyzeImageFrame, resetGeminiClients } from './services/geminiService';
import { AnalysisResponse } from './types';
import { Play, Power, ScanEye, Aperture } from 'lucide-react';

// Reduced interval for lower latency feel (now that image is resized)
const ANALYSIS_INTERVAL_MS = 1000; 

const App: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastAnalysisData, setLastAnalysisData] = useState<AnalysisResponse | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  const [appError, setAppError] = useState<string | null>(null);
  const cameraRef = useRef<CameraHandle>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const savedKey = window.localStorage.getItem('GEMINI_API_KEY');
    if (savedKey) {
      setApiKey(savedKey);
      setApiKeyInput(savedKey);
    }
  }, []);

  const handleApiKeyInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setApiKeyInput(event.target.value);
    if (apiKeyError) {
      setApiKeyError(null);
    }
  };

  const persistApiKey = (value: string) => {
    if (typeof window === 'undefined') {
      return;
    }

    if (!value) {
      window.localStorage.removeItem('GEMINI_API_KEY');
      return;
    }

    window.localStorage.setItem('GEMINI_API_KEY', value);
  };

  const handleSaveApiKey = () => {
    const trimmed = apiKeyInput.trim();

    if (!trimmed) {
      setApiKey('');
      setApiKeyError('Enter your Gemini API key to enable scanning.');
      persistApiKey('');
      return;
    }

    setApiKey(trimmed);
    setApiKeyError(null);
    resetGeminiClients();
    persistApiKey(trimmed);
    if (appError && /api key/i.test(appError)) {
      setAppError(null);
    }
  };

  const handleClearApiKey = () => {
    setApiKeyInput('');
    setApiKey('');
    setApiKeyError(null);
    setAppError(null);
    resetGeminiClients();
    persistApiKey('');
    setIsActive(false);
    setLastAnalysisData(null);
    setLastUpdated(null);
  };

  const handleFrameCapture = useCallback(async (base64Image: string) => {
    if (isAnalyzing || !apiKey) return;

    setIsAnalyzing(true);
    try {
      const result = await analyzeImageFrame(base64Image, apiKey);
      setLastAnalysisData(result);
      setLastUpdated(Date.now());
      setAppError(null);
      setApiKeyError(null);
    } catch (error) {
      console.error("Analysis failed:", error);
      const message = error instanceof Error ? error.message : "Unable to analyze the current frame.";
      setAppError(message);
      if (/api key/i.test(message)) {
        setApiKeyError(message);
      }
      setIsActive(false);
      setLastAnalysisData(null);
    } finally {
      setIsAnalyzing(false);
    }
  }, [apiKey, isAnalyzing]);

  // Orchestrate the analysis loop
  useEffect(() => {
    if (isActive) {
      // Immediate first capture
      if (!isAnalyzing && cameraRef.current) {
         // Small delay to let camera warm up
         setTimeout(() => cameraRef.current?.capture(), 500);
      }

      intervalRef.current = window.setInterval(() => {
        if (!isAnalyzing && cameraRef.current) {
          cameraRef.current.capture();
        }
      }, ANALYSIS_INTERVAL_MS);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isActive, isAnalyzing]);

  const toggleScanner = () => {
    if (!isActive) {
      if (!apiKey.trim()) {
        const message = "Enter your Gemini API key to start scanning.";
        setApiKeyError(message);
        setAppError(message);
        return;
      }
      setAppError(null);
      setApiKeyError(null);
    } else {
      setAppError(null);
    }

    setIsActive(!isActive);
    if (!isActive) {
      setLastAnalysisData(null);
    }
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden flex flex-col font-sans select-none">
      <div className="absolute top-4 left-0 right-0 flex justify-center px-4 z-50 pointer-events-none">
        <div className="w-full max-w-3xl rounded-2xl border border-cyan-500/20 bg-black/70 backdrop-blur-xl px-5 py-4 shadow-[0_0_25px_rgba(34,211,238,0.15)] pointer-events-auto">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <label htmlFor="gemini-api-key" className="text-[10px] font-mono uppercase tracking-[0.35em] text-cyan-400/80 block mb-1">
                Gemini API Key
              </label>
              <input
                id="gemini-api-key"
                type="password"
                placeholder="Paste your Gemini API key"
                value={apiKeyInput}
                onChange={handleApiKeyInputChange}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleSaveApiKey();
                  }
                }}
                className="w-full rounded-lg border border-cyan-500/30 bg-black/60 px-3 py-2 text-sm text-cyan-100 placeholder:text-cyan-500/40 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
              />
            </div>
            <div className="flex gap-2 sm:flex-col sm:gap-3">
              <button
                type="button"
                onClick={handleSaveApiKey}
                className="rounded-lg border border-cyan-500/50 px-4 py-2 text-xs font-mono uppercase tracking-[0.3em] text-cyan-200 transition hover:bg-cyan-500/20"
              >
                Save
              </button>
              {apiKey && (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  className="rounded-lg border border-white/10 px-4 py-2 text-xs font-mono uppercase tracking-[0.3em] text-white/60 transition hover:bg-white/10"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          {apiKeyError && (
            <p className="mt-3 text-xs font-mono text-rose-300 tracking-wider">{apiKeyError}</p>
          )}
          {!apiKeyError && apiKey && (
            <p className="mt-3 text-xs font-mono text-emerald-300/90 tracking-wider">
              Key saved locally{apiKey.length >= 8 ? ` (ends with ${apiKey.slice(-4)})` : ''}.
            </p>
          )}
          {appError && (!apiKeyError || !/api key/i.test(appError)) && (
            <p className="mt-3 text-xs font-mono text-amber-300 tracking-wider">{appError}</p>
          )}
        </div>
      </div>
      
      {/* Main Viewport */}
      <div className="flex-1 relative">
        <CameraWithRef 
          ref={cameraRef} 
          isActive={isActive} 
          onFrameCapture={handleFrameCapture} 
        />
        
        <ScannerOverlay 
          data={lastAnalysisData} 
          isAnalyzing={isAnalyzing} 
          lastUpdated={lastUpdated}
          isActive={isActive} 
        />

        {/* Landing / Idle Screen */}
        {!isActive && (
          <div className="absolute inset-0 z-30 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gray-900 via-black to-black flex flex-col items-center justify-center p-6 text-center">
            
            <div className="relative mb-8 group">
              <div className="absolute inset-0 bg-cyan-500 blur-2xl opacity-20 group-hover:opacity-40 transition-opacity duration-500 rounded-full"></div>
              <div className="relative w-24 h-24 bg-black/50 backdrop-blur-xl rounded-2xl flex items-center justify-center border border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                <ScanEye className="w-12 h-12 text-cyan-400" />
              </div>
            </div>
            
            <h1 className="text-5xl font-black text-white mb-2 tracking-tighter">
              Objec<span className="text-cyan-400">Tify</span>
            </h1>
            <p className="text-cyan-200/60 mb-10 max-w-xs font-light text-sm tracking-wide">
              REAL-TIME OBJECT & ACTION RECOGNITION
            </p>
            
            <button
              onClick={toggleScanner}
              disabled={!apiKey}
              className={`group relative inline-flex items-center justify-center px-10 py-4 font-bold text-black transition-all duration-200 font-mono text-sm tracking-widest uppercase clip-path-polygon focus:outline-none ${
                apiKey
                  ? 'bg-cyan-400 hover:bg-cyan-300 hover:scale-105 hover:shadow-[0_0_30px_rgba(34,211,238,0.6)]'
                  : 'bg-white/10 cursor-not-allowed opacity-50'
              }`}
              style={{ clipPath: 'polygon(10% 0, 100% 0, 100% 70%, 90% 100%, 0 100%, 0 30%)' }}
            >
              <Play className="w-4 h-4 mr-3 fill-current" />
              INITIALIZE SCAN
            </button>
          </div>
        )}
      </div>

      {/* Bottom Control Bar */}
      {isActive && (
        <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black via-black/90 to-transparent pt-12 pb-8 px-6 z-40">
          <div className="flex items-center justify-between max-w-lg mx-auto">
            
            {/* Status Indicator */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className={`w-3 h-3 rounded-full ${isAnalyzing ? 'bg-amber-400' : 'bg-cyan-500'}`}></div>
                <div className={`absolute inset-0 rounded-full animate-ping opacity-75 ${isAnalyzing ? 'bg-amber-400' : 'bg-cyan-500'}`}></div>
              </div>
              <div className="flex flex-col">
                 <span className="text-[10px] text-white/40 font-mono uppercase tracking-widest leading-none mb-1">System State</span>
                 <span className={`text-sm font-bold tracking-wider ${isAnalyzing ? 'text-amber-400' : 'text-cyan-400'}`}>
                   {isAnalyzing ? 'PROCESSING' : 'ACTIVE'}
                 </span>
              </div>
            </div>

            {/* Main Action Button */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  if (cameraRef.current && !isAnalyzing) {
                    cameraRef.current.capture();
                  }
                }}
                disabled={isAnalyzing}
                className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all ${
                  isAnalyzing 
                    ? 'border-white/10 text-white/20 cursor-not-allowed' 
                    : 'border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10 hover:border-cyan-500'
                }`}
              >
                <Aperture className={`w-6 h-6 ${isAnalyzing ? 'animate-spin' : ''}`} />
              </button>

              <button
                onClick={toggleScanner}
                className="w-14 h-14 rounded-full flex items-center justify-center bg-red-500/10 text-red-500 border border-red-500/30 hover:bg-red-500 hover:text-white transition-all shadow-[0_0_15px_rgba(239,68,68,0.2)]"
              >
                <Power className="w-6 h-6" />
              </button>
            </div>
            
          </div>
        </div>
      )}
    </div>
  );
};

export default App;