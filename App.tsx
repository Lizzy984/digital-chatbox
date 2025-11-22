import React, { useEffect, useRef } from 'react';
import { useLiveGemini } from './hooks/useLiveGemini';
import Visualizer from './components/Visualizer';
import ChatBubble from './components/ChatBubble';
import { ConnectionState } from './types';

// Icons
const MicIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
  </svg>
);

const MicOffIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
  </svg>
);

const PhoneIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
  </svg>
);

const VideoIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
  </svg>
);

const VideoOffIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M12 18.75H4.5a2.25 2.25 0 01-2.25-2.25V9m12.841 9.091L16.5 19.5m-1.409-1.409c.407-.407.659-.97.659-1.591v-9a2.25 2.25 0 00-2.25-2.25h-9c-.621 0-1.184.252-1.591.659m12.182 12.182L2.909 5.909M9.25 4.5H12m4.25 4.25v.008" />
  </svg>
);

const App: React.FC = () => {
  const { 
    connect, 
    disconnect, 
    connectionState, 
    messages, 
    isMuted, 
    toggleMute,
    volume,
    error,
    isVideoEnabled,
    toggleVideo,
    videoRef
  } = useLiveGemini();

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const isConnected = connectionState === ConnectionState.CONNECTED;
  const isConnecting = connectionState === ConnectionState.CONNECTING;

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white text-slate-800 flex flex-col md:flex-row overflow-hidden">
      
      {/* Left Sidebar / Header for Mobile */}
      <div className="w-full md:w-1/3 lg:w-1/4 p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-purple-100 bg-white/50 backdrop-blur-sm z-10">
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-purple-600 p-2 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="white" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-teal-500">
              HerVoice
            </h1>
          </div>
          
          <div className="space-y-4">
            <p className="text-sm text-gray-600 leading-relaxed">
              A safe space to learn about digital safety and receive support regarding gender-based violence (GBV). 
              Speak naturally to ask about online privacy, reporting harassment, or finding resources.
            </p>
            
            <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 text-xs text-purple-800">
              <strong>Privacy Note:</strong> Your conversation is private. Click the video icon to enable camera if you wish to show specific screen issues, otherwise audio is default.
            </div>

             {/* Hidden Video Element for Stream Processing */}
             <div className={`mt-4 rounded-xl overflow-hidden border border-gray-200 shadow-inner bg-black aspect-video relative ${isVideoEnabled ? 'block' : 'hidden'}`}>
               <video 
                 ref={videoRef} 
                 autoPlay 
                 muted 
                 playsInline 
                 className="w-full h-full object-cover"
               />
               <div className="absolute bottom-2 right-2 bg-black/50 text-white text-[10px] px-2 py-1 rounded">
                 Camera Input
               </div>
             </div>
          </div>
        </div>

        <div className="hidden md:block text-center text-xs text-gray-400 mt-8">
          Powered by Gemini Live API
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-[90vh] md:h-screen relative">
        
        {/* Chat History */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide">
          {messages.length === 0 ? (
             <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4 opacity-60">
                <div className="w-24 h-24 bg-purple-100 rounded-full flex items-center justify-center">
                  <MicIcon />
                </div>
                <p>Tap the microphone to start the conversation</p>
             </div>
          ) : (
            <div className="max-w-2xl mx-auto w-full pb-24">
              {messages.map((msg) => (
                <ChatBubble key={msg.id} message={msg} />
              ))}
              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="absolute bottom-0 left-0 w-full bg-white/80 backdrop-blur-md border-t border-purple-100 p-4 md:p-6">
          <div className="max-w-2xl mx-auto flex flex-col gap-4">
            
            {/* Visualizer */}
            <div className="flex justify-center items-center h-12">
              <Visualizer volume={volume} isActive={isConnected} />
            </div>

            {/* Control Buttons */}
            <div className="flex items-center justify-center gap-6">
              
              {/* Video Toggle (Optional) */}
              <button
                onClick={toggleVideo}
                className={`p-3 rounded-full transition-all ${
                  isVideoEnabled ? 'bg-gray-200 text-gray-800' : 'bg-gray-100 text-gray-400'
                }`}
                title="Toggle Video"
              >
                {isVideoEnabled ? <VideoIcon /> : <VideoOffIcon />}
              </button>

              {/* Main Action Button */}
              {!isConnected ? (
                <button
                  onClick={connect}
                  disabled={isConnecting}
                  className={`
                    h-16 w-16 rounded-full flex items-center justify-center shadow-lg shadow-purple-500/30 transition-all transform hover:scale-105
                    ${isConnecting 
                      ? 'bg-gray-100 animate-pulse' 
                      : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:shadow-purple-500/50'}
                  `}
                >
                   {isConnecting ? (
                     <div className="w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                   ) : (
                     <MicIcon />
                   )}
                </button>
              ) : (
                <button
                  onClick={disconnect}
                  className="h-16 w-16 rounded-full bg-red-500 text-white flex items-center justify-center shadow-lg shadow-red-500/30 hover:bg-red-600 transition-all transform hover:scale-105"
                >
                  <PhoneIcon />
                </button>
              )}

              {/* Mute Toggle */}
              <button
                onClick={toggleMute}
                disabled={!isConnected}
                className={`p-3 rounded-full transition-all ${
                  isMuted ? 'bg-red-100 text-red-500' : 'bg-gray-100 text-gray-600'
                } ${!isConnected ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-200'}`}
              >
                <MicOffIcon />
              </button>
            </div>
            
            {error && (
              <p className="text-center text-red-500 text-sm mt-2 bg-red-50 py-1 rounded">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;