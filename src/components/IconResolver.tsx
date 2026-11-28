import React from 'react';
import {
  Wrench,
  ShieldCheck,
  Terminal,
  FolderGit2,
  Cpu,
  Zap,
  Globe,
  Smartphone,
  Laptop,
  AlertTriangle,
  Check,
  X,
  Bot,
  Layers,
  Lock,
  Unlock,
  Code2,
  GitBranch,
  ThumbsUp,
  HelpCircle,
  FileText,
  Image,
  Wand2,
  Type,
} from 'lucide-react';

export type IconName =
  | 'star'
  | 'wrench'
  | 'shield'
  | 'terminal'
  | 'folder'
  | 'cpu'
  | 'zap'
  | 'globe'
  | 'smartphone'
  | 'laptop'
  | 'alert'
  | 'check'
  | 'x'
  | 'bot'
  | 'layers'
  | 'lock'
  | 'unlock'
  | 'code'
  | 'git'
  | 'thumbs-up'
  | 'help'
  | 'file'
  | 'image'
  | 'wand'
  | 'type';

interface IconResolverProps {
  name: IconName;
  size?: number;
  color?: string;
}

// 四芒星 AI 圖示（還原參考影片中的漸層發光四芒星）
export const FourPointStar: React.FC<{ size?: number; gradientId?: string }> = ({
  size = 84,
  gradientId = 'aiStarGrad',
}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <defs>
      <linearGradient id={gradientId} x1="10%" y1="10%" x2="90%" y2="90%">
        <stop offset="0%" stopColor="#FF8A65" />
        <stop offset="45%" stopColor="#FFB74D" />
        <stop offset="75%" stopColor="#4ADE80" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
    </defs>
    <path
      d="M50 4 C53 34, 66 47, 96 50 C66 53, 53 66, 50 96 C47 66, 34 53, 4 50 C34 47, 47 34, 50 4 Z"
      fill={`url(#${gradientId})`}
    />
  </svg>
);

export const IconResolver: React.FC<IconResolverProps> = ({
  name,
  size = 36,
  color = 'currentColor',
}) => {
  switch (name) {
    case 'star':
      return <FourPointStar size={size} />;
    case 'wrench':
      return <Wrench size={size} color={color} strokeWidth={2.3} />;
    case 'shield':
      return <ShieldCheck size={size} color={color} strokeWidth={2.3} />;
    case 'terminal':
      return <Terminal size={size} color={color} strokeWidth={2.3} />;
    case 'folder':
      return <FolderGit2 size={size} color={color} strokeWidth={2.3} />;
    case 'cpu':
      return <Cpu size={size} color={color} strokeWidth={2.3} />;
    case 'zap':
      return <Zap size={size} color={color} strokeWidth={2.3} />;
    case 'globe':
      return <Globe size={size} color={color} strokeWidth={2.3} />;
    case 'smartphone':
      return <Smartphone size={size} color={color} strokeWidth={2.3} />;
    case 'laptop':
      return <Laptop size={size} color={color} strokeWidth={2.3} />;
    case 'alert':
      return <AlertTriangle size={size} color={color} strokeWidth={2.3} />;
    case 'check':
      return <Check size={size} color={color} strokeWidth={3} />;
    case 'x':
      return <X size={size} color={color} strokeWidth={3} />;
    case 'bot':
      return <Bot size={size} color={color} strokeWidth={2.3} />;
    case 'layers':
      return <Layers size={size} color={color} strokeWidth={2.3} />;
    case 'lock':
      return <Lock size={size} color={color} strokeWidth={2.3} />;
    case 'unlock':
      return <Unlock size={size} color={color} strokeWidth={2.3} />;
    case 'code':
      return <Code2 size={size} color={color} strokeWidth={2.3} />;
    case 'git':
      return <GitBranch size={size} color={color} strokeWidth={2.3} />;
    case 'thumbs-up':
      return <ThumbsUp size={size} color={color} strokeWidth={2.3} />;
    case 'help':
      return <HelpCircle size={size} color={color} strokeWidth={2.3} />;
    case 'file':
      return <FileText size={size} color={color} strokeWidth={2.3} />;
    case 'image':
      return <Image size={size} color={color} strokeWidth={2.3} />;
    case 'wand':
      return <Wand2 size={size} color={color} strokeWidth={2.3} />;
    case 'type':
      return <Type size={size} color={color} strokeWidth={2.3} />;
    default:
      return <Zap size={size} color={color} strokeWidth={2.3} />;
  }
};
