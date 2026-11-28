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
  techSpecs?: TechSpecItem[];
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
