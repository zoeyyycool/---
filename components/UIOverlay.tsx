import React, { useRef, useEffect, useState } from 'react';
import { Music, Camera, Type, Image as ImageIcon, Settings, Info, X } from 'lucide-react';
import { useAppStore } from '../store';
import { ViewMode } from '../types';

export const UIOverlay: React.FC = () => {
  const { state, dispatch } = useAppStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgmInputRef = useRef<HTMLInputElement>(null);

  // State for collapsible panels
  // Default to false so they don't block the view initially
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);

  // Add Keyboard Listener for 'R' key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        // Check if user is typing in an input field (title), if so, ignore
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
            return;
        }

        if (e.key.toLowerCase() === 'r') {
            dispatch({ type: 'SET_MODE', payload: ViewMode.TREE });
            dispatch({ type: 'FOCUS_PHOTO', payload: null });
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dispatch]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      Array.from(e.target.files).forEach((file: File) => {
          const url = URL.createObjectURL(file);
          dispatch({ type: 'ADD_PHOTO', payload: url });
      });
    }
  };

  const handleBGMUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const url = URL.createObjectURL(e.target.files[0]);
      dispatch({ type: 'SET_BGM', payload: url });
    }
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      dispatch({ type: 'SET_TITLE', payload: e.target.value });
  }

  return (
    <div className="absolute inset-0 pointer-events-none z-10">
      
      {/* --- Top Left: Settings Panel --- */}
      <div className="absolute top-6 left-6 pointer-events-auto flex flex-col items-start z-20">
        {/* Toggle Button */}
        <button 
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className={`p-3 rounded-full backdrop-blur-md border border-white/10 shadow-lg transition-all duration-300 group ${isSettingsOpen ? 'bg-white/20' : 'bg-black/40 hover:bg-white/10'}`}
            title="Settings"
        >
            {isSettingsOpen ? <X size={24} className="text-white" /> : <Settings size={24} className="text-white group-hover:rotate-90 transition-transform duration-500" />}
        </button>

        {/* Collapsible Content */}
        <div className={`
            mt-4 origin-top-left transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden
            ${isSettingsOpen ? 'opacity-100 scale-100 max-h-[80vh] translate-y-0' : 'opacity-0 scale-95 max-h-0 -translate-y-4'}
        `}>
          <div className="bg-black/60 backdrop-blur-md p-5 rounded-xl border border-white/10 shadow-2xl w-80">
            <h1 className="text-2xl font-bold mb-5 font-['Mountains_of_Christmas'] text-yellow-400 border-b border-white/10 pb-2">Settings</h1>
            
            <div className="space-y-4">
                {/* Title Input */}
                <div className="space-y-1">
                    <label className="text-xs text-gray-400 font-semibold uppercase tracking-wider ml-1">Title</label>
                    <div className="flex items-center space-x-2 bg-white/5 rounded-lg px-3 py-2 border border-white/10 focus-within:border-yellow-400/50 transition-colors">
                        <Type size={16} className="text-gray-400" />
                        <input 
                            type="text" 
                            value={state.title} 
                            onChange={handleTitleChange}
                            className="bg-transparent text-sm text-white focus:outline-none w-full placeholder-gray-500"
                            placeholder="Merry Christmas"
                        />
                    </div>
                </div>

                {/* Photo Upload */}
                <div className="space-y-1">
                    <label className="text-xs text-gray-400 font-semibold uppercase tracking-wider ml-1">Gallery</label>
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center justify-center w-full py-2.5 bg-blue-600/80 hover:bg-blue-500 transition rounded-lg text-sm font-medium shadow-lg shadow-blue-900/20"
                    >
                        <ImageIcon size={16} className="mr-2" />
                        Add Photos {state.photos.length > 0 && <span className="ml-1 opacity-75">({state.photos.length})</span>}
                    </button>
                    <input ref={fileInputRef} type="file" multiple accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </div>

                {/* BGM Upload */}
                <div className="space-y-1">
                    <label className="text-xs text-gray-400 font-semibold uppercase tracking-wider ml-1">Music</label>
                    <button 
                        onClick={() => bgmInputRef.current?.click()}
                        className="flex items-center justify-center w-full py-2.5 bg-purple-600/80 hover:bg-purple-500 transition rounded-lg text-sm font-medium shadow-lg shadow-purple-900/20"
                    >
                        <Music size={16} className="mr-2" />
                        {state.bgmUrl ? "Change Music" : "Set BGM"}
                    </button>
                    <input ref={bgmInputRef} type="file" accept="audio/*" onChange={handleBGMUpload} className="hidden" />
                </div>

                {/* Webcam Toggle */}
                <div className="pt-2">
                    <button 
                    onClick={() => dispatch({ type: 'TOGGLE_WEBCAM', payload: !state.isWebcamEnabled })}
                    className={`flex items-center justify-center w-full py-2.5 transition rounded-lg text-sm font-medium shadow-lg ${state.isWebcamEnabled ? 'bg-red-500/80 hover:bg-red-500 border border-red-400/30' : 'bg-green-600/80 hover:bg-green-500 border border-green-400/30'}`}
                    >
                    <Camera size={16} className="mr-2" />
                    {state.isWebcamEnabled ? "Disable Hand Control" : "Enable Hand Control"}
                    </button>
                </div>
            </div>
          </div>
        </div>
      </div>

      {/* --- Top Right: Controls / Instructions Panel --- */}
      <div className="absolute top-6 right-6 pointer-events-auto flex flex-col items-end z-20">
        {/* Toggle Button */}
        <button 
            onClick={() => setIsControlsOpen(!isControlsOpen)}
            className={`p-3 rounded-full backdrop-blur-md border border-white/10 shadow-lg transition-all duration-300 ${isControlsOpen ? 'bg-white/20' : 'bg-black/40 hover:bg-white/10'}`}
            title="Controls"
        >
            {isControlsOpen ? <X size={24} className="text-white" /> : <Info size={24} className="text-white" />}
        </button>

        {/* Collapsible Content */}
        <div className={`
            mt-4 origin-top-right transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden
            ${isControlsOpen ? 'opacity-100 scale-100 max-h-[80vh] translate-y-0' : 'opacity-0 scale-95 max-h-0 -translate-y-4'}
        `}>
            <div className="bg-black/60 backdrop-blur-md p-5 rounded-xl border border-white/10 shadow-2xl max-w-sm">
                <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4 border-b border-white/10 pb-2 text-right">Gesture Controls</h2>
                <div className="text-xs space-y-3 text-gray-300">
                    <div className="flex items-center justify-end gap-3">
                        <span>Restore Tree</span>
                        <span className="bg-white/10 px-2 py-1 rounded text-yellow-400 font-bold font-mono">✊ Fist / R</span>
                    </div>
                    <div className="flex items-center justify-end gap-3">
                        <span>Scatter Particles</span>
                        <span className="bg-white/10 px-2 py-1 rounded text-yellow-400 font-bold font-mono">✋ Palm</span>
                    </div>
                    <div className="flex items-center justify-end gap-3">
                        <span>Grab / Focus Photo</span>
                        <span className="bg-white/10 px-2 py-1 rounded text-yellow-400 font-bold font-mono">👌 Pinch</span>
                    </div>
                    <div className="flex items-center justify-end gap-3">
                        <span>Rotate View</span>
                        <span className="bg-white/10 px-2 py-1 rounded text-yellow-400 font-bold font-mono">💨 Swipe</span>
                    </div>
                </div>
            </div>
        </div>
      </div>

      {/* Hidden Audio Element */}
      {state.bgmUrl && (
          <audio src={state.bgmUrl} autoPlay loop hidden />
      )}
    </div>
  );
};