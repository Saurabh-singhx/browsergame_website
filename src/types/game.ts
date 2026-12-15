export type GameStatus = 'live' | 'dev' | 'upcoming';

export interface ControlBinding {
  keys: string;
  action: string;
}

export interface ControlSection {
  title: string;
  bindings: ControlBinding[];
}

export interface GameModeItem {
  name: string;
  tag?: string;
  description: string;
}

export interface MechanicItem {
  title: string;
  description: string;
}

export interface ContentItem {
  name: string;
  subtitle?: string;
  description?: string;
  badge?: string;
}

export interface TechSpecItem {
  label: string;
  value: string;
}

export interface TrailerInfo {
  mp4: string;
  webm: string;
  poster: string;
  name: string;
  description: string;
  duration: string;
  uploadDate: string;
  caption?: string;
}

export interface ScreenshotItem {
  src: string;
  alt: string;
  title: string;
  caption: string;
  width?: number;
  height?: number;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface GameEntry {
  slug: string;
  title: string;
  pitch: string;
  genre: string;
  about: string;
  controls: ControlBinding[];
  controlSections?: ControlSection[];
  howToPlay: string[];
  gameModes?: GameModeItem[];
  mechanics?: MechanicItem[];
  contentHighlights?: {
    title: string;
    items: ContentItem[];
  };
  featureChips?: {
    title: string;
    tag?: string;
    lead?: string;
    items: { label: string; highlight?: boolean }[];
  };
  techSpecs?: TechSpecItem[];
  trailer?: TrailerInfo;
  screenshots?: ScreenshotItem[];
  faqs?: FaqItem[];
  highlights?: string[];
  mobile: boolean;
  playUrl: string;
  thumbnail: string;
  thumbnailAlt: string;
  thumbnailWidth: number;
  thumbnailHeight: number;
  ogImage: string;
  status: GameStatus;
  accent?: 'primary' | 'pink';
  pattern?: 'grid' | 'stripes' | 'diamonds' | 'checker';
}
