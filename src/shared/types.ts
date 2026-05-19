export type Theme = 'auto' | 'light' | 'dark';
export type ExpandDepth = 1 | 2 | 3 | 'all';
export type FontSize = 12 | 14 | 16;

export interface Settings {
  theme: Theme;
  expandDepth: ExpandDepth;
  fontSize: FontSize;
  enabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  expandDepth: 2,
  fontSize: 14,
  enabled: true,
};
