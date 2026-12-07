export type AppThemeId = 'warm-ivory' | 'matte-monochrome' | 'mint-glow' | 'cloud-blue';

export interface AppThemePreset {
  id: AppThemeId;
  name: string;
  swatch: string;
  borderSwatch: string;
  metaColor: string;
}

export const APP_THEMES: AppThemePreset[] = [
  {
    id: 'warm-ivory',
    name: 'Warm Ivory',
    swatch: '#F5F2E9',
    borderSwatch: '#E6E1D6',
    metaColor: '#F5F2E9',
  },
  {
    id: 'matte-monochrome',
    name: 'Matte Monochrome',
    swatch: '#F4F4F5',
    borderSwatch: '#E4E4E7',
    metaColor: '#F4F4F5',
  },
  {
    id: 'mint-glow',
    name: 'Mint Glow',
    swatch: '#E3F3EA',
    borderSwatch: '#C9E5D5',
    metaColor: '#E3F3EA',
  },
  {
    id: 'cloud-blue',
    name: 'Cloud Blue',
    swatch: '#E6F0FA',
    borderSwatch: '#CFE0F2',
    metaColor: '#E6F0FA',
  },
];

export function isAppThemeId(value: string | null): value is AppThemeId {
  return (
    value === 'warm-ivory' ||
    value === 'matte-monochrome' ||
    value === 'mint-glow' ||
    value === 'cloud-blue'
  );
}
