import React from 'react';

export interface Message {
  id: string;
  role: 'user' | 'model' | 'system';
  text: string;
  timestamp: Date;
  isFinal?: boolean;
}

export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface UseLiveGeminiReturn {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  connectionState: ConnectionState;
  messages: Message[];
  isMuted: boolean;
  toggleMute: () => void;
  isVideoEnabled: boolean;
  toggleVideo: () => void;
  volume: number; // 0 to 1 for visualizer
  error: string | null;
  videoRef: React.RefObject<HTMLVideoElement>;
}