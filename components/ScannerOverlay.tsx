import React from 'react';
import { AnalysisResponse, DetectedObject } from '../types';
import { Activity, Target, Zap, Clock, Scan } from 'lucide-react';

interface ScannerOverlayProps {
  data: AnalysisResponse | null;
  isAnalyzing: boolean;
  lastUpdated: number | null;
  isActive: boolean;
}

const DetectionItem: React.FC<{ item: DetectedObject; index: number }> = ({ item, index }) => {
  return (
    <div 
      className="group relative bg-black/40 backdrop-blur-md border border-cyan-500/20 p-3 mb-2 rounded-lg shadow-lg hover:bg-cyan-950/40 transition-all duration-300 animate-in slide-in-from-right fade-in"
      style={{ animationDelay: `${index * 75}ms` }}
    >
      <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-cyan-500/50 rounded-tr-sm opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-cyan-500/50 rounded-bl-sm opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <div className="flex justify-between items-center mb-1">
        <h3 className="text-cyan-100 font-bold text-base tracking-wide leading-none">{item.objectName}</h3>
        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
          item.confidence === 'High' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-white/10 text-white/60'
        }`}>
          {item.confidence === 'High' ? '98%' : item.confidence === 'Medium' ? '85%' : '60%'}
        </span>
      </div>
      <div className="flex items-start text-cyan-200/80 text-sm">
        <Activity className="w-3.5 h-3.5 mr-1.5 mt-0.5 shrink-0 text-cyan-400" />
        <span className="font-light leading-snug">{item.action}</span>
      </div>
    </div>
  );
};

export const ScannerOverlay: React.FC<ScannerOverlayProps> = ({ data, isAnalyzing, lastUpdated, isActive }) => {
  if (!isActive) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden flex flex-col justify-between">
      
      {/* AR Scanlines */}
      <div className="scan-line"></div>
      <div className="scan-overlay"></div>

      {/* Corner Brackets */}
      <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-cyan-500/50 rounded-tl-lg"></div>
      <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-cyan-500/50 rounded-tr-lg"></div>
      <div className="absolute bottom-24 left-4 w-8 h-8 border-b-2 border-l-2 border-cyan-500/50 rounded-bl-lg"></div>
      <div className="absolute bottom-24 right-4 w-8 h-8 border-b-2 border-r-2 border-cyan-500/50 rounded-br-lg"></div>

      {/* Top HUD */}
      <div className="p-4 pt-6 flex justify-between items-start">
        <div className="bg-black/40 backdrop-blur-md rounded-md px-3 py-1.5 border border-white/5 flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${isAnalyzing ? 'bg-cyan-400 animate-ping' : 'bg-cyan-600'}`}></div>
          <div className="flex flex-col">
            <span className="text-[10px] font-mono text-cyan-500 uppercase leading-none tracking-widest mb-0.5">
              Status
            </span>
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              {isAnalyzing ? 'Scanning...' : 'Monitoring'}
            </span>
          </div>
        </div>

        {lastUpdated && (
           <div className="bg-black/40 backdrop-blur-md rounded-md px-3 py-1.5 border border-white/5 flex items-center gap-2">
             <Clock className="w-3 h-3 text-cyan-500" />
             <span className="text-[10px] font-mono text-white/70">
               T-{Math.floor((Date.now() - lastUpdated) / 1000)}s
             </span>
           </div>
        )}
      </div>

      {/* Center Reticle */}
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 opacity-20 pointer-events-none">
        <Target className="w-64 h-64 text-cyan-400 stroke-[0.5]" />
        <div className="absolute top-1/2 left-1/2 w-2 h-2 bg-cyan-400 rounded-full transform -translate-x-1/2 -translate-y-1/2"></div>
      </div>

      {/* Bottom HUD / Results */}
      <div className="w-full p-4 pb-28 pointer-events-auto flex flex-col items-end">
        {data?.summary && (
          <div className="mb-4 max-w-sm bg-cyan-950/60 backdrop-blur-lg border-l-2 border-cyan-400 p-3 rounded-r-md text-cyan-100 text-sm shadow-xl self-start animate-in fade-in slide-in-from-left">
             <span className="text-[10px] font-mono text-cyan-400 block mb-1 uppercase tracking-widest">Scene Analysis</span>
             {data.summary}
          </div>
        )}
        
        <div className="w-full max-w-xs max-h-[45vh] overflow-y-auto custom-scrollbar pr-1 flex flex-col">
          {data?.detections.map((item, idx) => (
            <DetectionItem key={`${item.objectName}-${idx}-${lastUpdated}`} item={item} index={idx} />
          ))}
          
          {(!data || data.detections.length === 0) && !isAnalyzing && (
            <div className="text-center text-cyan-500/40 py-8 font-mono text-xs border border-dashed border-cyan-500/20 rounded-lg bg-black/20 backdrop-blur-sm self-stretch">
              <Scan className="w-8 h-8 mx-auto mb-2 opacity-50" />
              NO TARGETS IDENTIFIED
            </div>
          )}
        </div>
      </div>
    </div>
  );
};