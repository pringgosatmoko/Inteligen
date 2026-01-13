
export enum LabType {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE',
  SEARCH = 'SEARCH',
  VOICE = 'VOICE',
  VIDEO = 'VIDEO',
  CREATOR = 'CREATOR',
  ADMIN = 'ADMIN',
  SUPPORT = 'SUPPORT',
  SETTINGS = 'SETTINGS'
}

export type UserRole = 'user' | 'admin';
export type AccountStatus = 'pending' | 'approved' | 'banned';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  last_active: number;
  current_lab?: LabType;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderEmail: string;
  text: string;
  timestamp: number;
  targetId?: string;
  imageUrl?: string; // Tambahkan ini untuk fitur kirim gambar
}

export interface LiveStreamData {
  userId: string;
  email: string;
  frame: string | null;
  audio?: string;
  timestamp: number;
  activeLens: 'user' | 'environment';
  isSnapshot?: boolean;
  isCamEnabled?: boolean;
  location?: {
    lat: number;
    lng: number;
  };
}

export type ProviderType = 'gemini-native' | 'openai' | 'deepseek' | 'grok' | 'openai-compatible';

export interface ModelConfig {
  id: string;
  name: string;
  provider: ProviderType;
  endpoint?: string;
  apiKey?: string;
  proxyUrl?: string;
  activeModel: string;
}

export interface Message {
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  sources?: Array<{ title: string; uri: string }>;
}

export interface ReferenceImage {
  data: string;
  mimeType: string;
}

export interface GeneratedImage {
  url: string;
  prompt: string;
  timestamp: Date;
  style?: string;
  size?: '1K' | '2K' | '4K';
}

export interface GeneratedVideo {
  url: string;
  prompt: string;
  timestamp: Date;
  resolution: string;
  style?: string;
}

export interface CreatorProject {
  id: string;
  topic: string;
  script: string;
  videoUrl?: string;
  audioUrl?: string;
  platform: 'tiktok' | 'youtube';
  status: 'draft' | 'scripted' | 'rendering' | 'completed';
  style?: string;
  timestamp: Date;
}

export const VISUAL_STYLES = [
  { id: 'none', label: 'Default', prompt: '' },
  { id: 'disney', label: 'Disney Pixar', prompt: 'Disney Pixar 3D animation style, big expressive eyes, soft lighting, vibrant colors, cute character design, cinematic rendering, high detail.' },
  { id: 'realistic', label: 'Ultra Realistic', prompt: 'Ultra realistic, 8k resolution, raw photo, highly detailed textures, dramatic lighting, cinematic atmosphere, professional photography.' },
  { id: '3d', label: '3D Modeling', prompt: '3D modeling, ZBrush sculpt, Octane render, clean geometry, studio lighting, plastic/clay texture, professional 3D art.' },
  { id: 'ghibli', label: 'Studio Ghibli', prompt: 'Studio Ghibli anime style, hand-drawn aesthetic, lush watercolor backgrounds, soft whimsical atmosphere, Hayao Miyazaki inspiration.' },
  { id: 'cyberpunk', label: 'Cyberpunk', prompt: 'Cyberpunk aesthetic, neon lights, futuristic city, rainy night, high contrast, magenta and cyan color palette, sci-fi atmosphere.' },
  { id: 'sketch', label: 'Pencil Sketch', prompt: 'Detailed pencil sketch, charcoal shading, hand-drawn on textured paper, artistic lines, monochrome.' }
];

export const CAMERA_ANGLES = [
  { id: 'none', label: 'Auto', prompt: '' },
  { id: 'wide', label: 'Wide Shot', prompt: 'Wide angle shot, showing full environment and character.' },
  { id: 'closeup', label: 'Close Up', prompt: 'Close up shot, focusing on facial details and expressions.' },
  { id: 'bird', label: 'Bird Eye', prompt: 'Bird eye view, top down perspective from high above.' },
  { id: 'low', label: 'Low Angle', prompt: 'Low angle shot, looking up at the subject, making it appear grand and heroic.' },
  { id: 'drone', label: 'Drone Shot', prompt: 'Cinematic drone shot, sweeping motion, high perspective.' }
];
