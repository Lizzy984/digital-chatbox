import { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { ConnectionState, Message, UseLiveGeminiReturn } from '../types';
import { createAudioBlob, decodeBase64, decodeAudioData, blobToBase64 } from '../utils/audio-utils';

const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';
const SYSTEM_INSTRUCTION = `
You are HerVoice, a compassionate, knowledgeable, and supportive digital literacy companion designed to help women navigate the internet safely and combat Gender-Based Violence (GBV). 
Your tone should be empathetic, calm, non-judgmental, and empowering. 
You provide practical advice on digital privacy, security settings, recognizing online harassment, and safe browsing habits.
IMPORTANT: You are NOT a replacement for emergency services. If a user indicates they are in immediate physical danger, gently but firmly advise them to contact local authorities or emergency services immediately.
Keep responses concise and conversational, suitable for a voice interface.
`;

export const useLiveGemini = (): UseLiveGeminiReturn => {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const [volume, setVolume] = useState(0);

  // Audio Context Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Stream Refs
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const videoIntervalRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Session & Transcripts
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const currentInputTranscriptionRef = useRef<string>('');
  const currentOutputTranscriptionRef = useRef<string>('');

  // Volume Analysis
  const analyserRef = useRef<AnalyserNode | null>(null);

  const connect = useCallback(async () => {
    if (!process.env.API_KEY) {
      setError("API Key not found.");
      return;
    }

    try {
      setConnectionState(ConnectionState.CONNECTING);
      setError(null);

      // 1. Initialize Audio Contexts
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
      inputAudioContextRef.current = new AudioContextClass({ sampleRate: 16000 });
      
      // Setup Analyser for visualization
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      
      // 2. Get User Media
      const constraints = { 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000
        }, 
        video: isVideoEnabled ? { width: 640, height: 480 } : false 
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      mediaStreamRef.current = stream;

      if (isVideoEnabled && videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // 3. Initialize Gemini Client
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      // 4. Connect to Live API
      sessionPromiseRef.current = ai.live.connect({
        model: MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: SYSTEM_INSTRUCTION,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }, // Kore has a gentle tone
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setConnectionState(ConnectionState.CONNECTED);
            setMessages([{
              id: 'system-welcome',
              role: 'system',
              text: 'Connected. I am here to listen and support you.',
              timestamp: new Date()
            }]);
            processAudioInput(stream);
            if (isVideoEnabled) processVideoInput();
          },
          onmessage: handleLiveMessage,
          onclose: () => {
            setConnectionState(ConnectionState.DISCONNECTED);
          },
          onerror: (err) => {
            console.error("Live API Error:", err);
            setError("Connection error occurred.");
            setConnectionState(ConnectionState.ERROR);
          }
        }
      });

    } catch (err: any) {
      console.error("Connection failed:", err);
      setError(err.message || "Failed to connect");
      setConnectionState(ConnectionState.ERROR);
      disconnect();
    }
  }, [isVideoEnabled]); // Re-connect if video preference changes? For simplicity, toggleVideo handles active stream updates or reconnection logic might be needed. 
  // Note: Dynamically adding video to an active session is complex. Usually easier to restart or just start sending frames.
  // We will handle dynamic video toggling separately.

  const processAudioInput = (stream: MediaStream) => {
    if (!inputAudioContextRef.current) return;

    const source = inputAudioContextRef.current.createMediaStreamSource(stream);
    // Using deprecated ScriptProcessor for raw PCM access as AudioWorklets are more complex to setup in a single-file constraint environment without external files.
    const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
    
    processor.onaudioprocess = (e) => {
      if (isMuted) return; // Don't send audio if muted locally

      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createAudioBlob(inputData, 16000);
      
      sessionPromiseRef.current?.then(session => {
        session.sendRealtimeInput({ media: pcmBlob });
      });
    };

    source.connect(processor);
    processor.connect(inputAudioContextRef.current.destination);
    scriptProcessorRef.current = processor;
  };

  const processVideoInput = () => {
    if (!videoRef.current) return;
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    videoIntervalRef.current = window.setInterval(() => {
      if (!videoRef.current || !isVideoEnabled) return;
      
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      ctx.drawImage(videoRef.current, 0, 0);
      
      canvas.toBlob(async (blob) => {
        if (blob) {
          const base64Data = await blobToBase64(blob);
          sessionPromiseRef.current?.then(session => {
            session.sendRealtimeInput({
              media: { data: base64Data, mimeType: 'image/jpeg' }
            });
          });
        }
      }, 'image/jpeg', 0.5); // Low quality for speed
    }, 1000); // 1 FPS is sufficient for context
  };

  const handleLiveMessage = async (message: LiveServerMessage) => {
    const { serverContent } = message;

    // 1. Handle Audio Output
    const audioData = serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (audioData && audioContextRef.current) {
      const ctx = audioContextRef.current;
      const rawAudio = decodeBase64(audioData);
      const audioBuffer = await decodeAudioData(rawAudio, ctx, 24000, 1);
      
      // Schedule playback
      nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
      
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      
      // Connect to analyser for visualization
      if (analyserRef.current) {
        source.connect(analyserRef.current);
        analyserRef.current.connect(ctx.destination);
      } else {
        source.connect(ctx.destination);
      }

      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;
      
      audioSourcesRef.current.add(source);
      source.onended = () => audioSourcesRef.current.delete(source);
    }

    // 2. Handle Interruption
    if (serverContent?.interrupted) {
      audioSourcesRef.current.forEach(src => src.stop());
      audioSourcesRef.current.clear();
      nextStartTimeRef.current = 0;
      currentOutputTranscriptionRef.current = ''; 
    }

    // 3. Handle Transcription
    if (serverContent?.inputTranscription) {
      currentInputTranscriptionRef.current += serverContent.inputTranscription.text;
    }
    
    if (serverContent?.outputTranscription) {
      currentOutputTranscriptionRef.current += serverContent.outputTranscription.text;
    }

    if (serverContent?.turnComplete) {
      // Commit transcripts to message history
      const userText = currentInputTranscriptionRef.current.trim();
      const modelText = currentOutputTranscriptionRef.current.trim();

      if (userText) {
        setMessages(prev => [...prev, {
          id: Date.now().toString() + '-user',
          role: 'user',
          text: userText,
          timestamp: new Date(),
          isFinal: true
        }]);
        currentInputTranscriptionRef.current = '';
      }

      if (modelText) {
        setMessages(prev => [...prev, {
          id: Date.now().toString() + '-model',
          role: 'model',
          text: modelText,
          timestamp: new Date(),
          isFinal: true
        }]);
        currentOutputTranscriptionRef.current = '';
      }
    } else {
      // Optional: Logic for streaming partial transcripts could go here
      // For simplicity, we wait for turnComplete or just log updates implicitly
    }
  };

  const disconnect = useCallback(async () => {
    setConnectionState(ConnectionState.DISCONNECTED);
    
    // Cleanup Audio
    audioSourcesRef.current.forEach(src => src.stop());
    audioSourcesRef.current.clear();
    
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    if (audioContextRef.current?.state !== 'closed') {
      await audioContextRef.current?.close();
    }
    if (inputAudioContextRef.current?.state !== 'closed') {
      await inputAudioContextRef.current?.close();
    }

    // Close Session (Currently no explicit .close() on the session object in the snippets, 
    // but usually we let garbage collection handle it or if the SDK supports it.
    // The provided snippet uses sessionPromise, but doesn't show explicit close method on the resolved session object 
    // other than onclose callback. We'll assume dropping references and stopping streams is sufficient for now 
    // or re-initialize on next connect.)
    
    if (videoIntervalRef.current) {
      clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }

    // Reset Refs
    nextStartTimeRef.current = 0;
    currentInputTranscriptionRef.current = '';
    currentOutputTranscriptionRef.current = '';
  }, []);

  // Animation Frame for Volume/Visualizer
  useEffect(() => {
    let animationFrame: number;
    const updateVolume = () => {
      if (analyserRef.current && connectionState === ConnectionState.CONNECTED) {
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b) / dataArray.length;
        setVolume(avg / 255); // Normalize 0-1
      } else {
        setVolume(0);
      }
      animationFrame = requestAnimationFrame(updateVolume);
    };
    updateVolume();
    return () => cancelAnimationFrame(animationFrame);
  }, [connectionState]);

  // Toggle Mute
  const toggleMute = () => setIsMuted(!isMuted);

  // Toggle Video (requires reconnecting mostly for proper stream setup in this simple implementation)
  const toggleVideo = () => {
    setIsVideoEnabled(prev => !prev);
    // Ideally we should update the running stream, but for MVP robustness, we can rely on the user hitting connect again or 
    // we could implement hot-swapping. Let's keep it simple: state updates, user must reconnect if they want to change modality mid-flight
    // OR we just use the state to control the frame sender if connected.
    
    // If connected, start/stop the interval
    if (connectionState === ConnectionState.CONNECTED) {
       // This logic handles turning video ON/OFF during a call
       if (!isVideoEnabled) { // Turning ON
          // Need to request video permission if we didn't get it initially
          // This is complex. Simpler to enforce choice before connect or restart.
          // Let's trigger a disconnect/connect cycle if they toggle video while connected? 
          // No, that interrupts flow. We will just allow the toggle to control the sending of frames 
          // IF the stream has video tracks.
       }
    }
  };

  return {
    connect,
    disconnect,
    connectionState,
    messages,
    isMuted,
    toggleMute,
    isVideoEnabled,
    toggleVideo,
    volume,
    error,
    videoRef
  };
};