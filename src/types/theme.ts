export type AppThemeId =
  | 'warm-ivory'
  | 'matte-monochrome'
  | 'mint-glow'
  | 'cloud-blue'
  | 'blush-rose'
  | 'soft-lavender';

export interface AppThemePreset {
  id: AppThemeId;
  name: string;
  swatch: string;
  swatchGradient: string;
  borderSwatch: string;
  metaColor: string;
  checkColor: string;
}

export const APP_THEMES: AppThemePreset[] = [
  {
    id: 'cloud-blue',
    name: 'Cloud Blue',
    swatch: '#F4F8FF',
    swatchGradient:
      'radial-gradient(at 12% 14%, rgba(147, 197, 253, 0.72) 0px, transparent 58%), radial-gradient(at 88% 12%, rgba(199, 210, 254, 0.68) 0px, transparent 55%), radial-gradient(at 85% 88%, rgba(165, 243, 252, 0.64) 0px, transparent 55%), radial-gradient(at 15% 85%, rgba(219, 234, 254, 0.72) 0px, transparent 52%)',
    borderSwatch: 'rgba(147, 197, 253, 0.55)',
    metaColor: '#F4F8FF',
    checkColor: '#2563EB',
  },
  {
    id: 'warm-ivory',
    name: 'Warm Ivory',
    swatch: '#FAF7F2',
    swatchGradient:
      'radial-gradient(at 12% 14%, rgba(253, 230, 138, 0.65) 0px, transparent 58%), radial-gradient(at 88% 14%, rgba(254, 215, 170, 0.68) 0px, transparent 55%), radial-gradient(at 85% 88%, rgba(245, 232, 214, 0.85) 0px, transparent 55%), radial-gradient(at 15% 85%, rgba(254, 243, 199, 0.72) 0px, transparent 52%)',
    borderSwatch: 'rgba(217, 169, 108, 0.45)',
    metaColor: '#FAF7F2',
    checkColor: '#9A5B13',
  },
  {
    id: 'matte-monochrome',
    name: 'Matte Monochrome',
    swatch: '#F6F7F8',
    swatchGradient:
      'radial-gradient(at 12% 14%, rgba(212, 212, 216, 0.72) 0px, transparent 58%), radial-gradient(at 88% 12%, rgba(228, 228, 231, 0.78) 0px, transparent 55%), radial-gradient(at 85% 88%, rgba(212, 212, 216, 0.65) 0px, transparent 55%), radial-gradient(at 15% 85%, rgba(244, 244, 245, 0.82) 0px, transparent 52%)',
    borderSwatch: 'rgba(161, 161, 170, 0.48)',
    metaColor: '#F6F7F8',
    checkColor: '#1E293B',
  },
  {
    id: 'mint-glow',
    name: 'Mint Glow',
    swatch: '#F2FBF7',
    swatchGradient:
      'radial-gradient(at 12% 14%, rgba(167, 243, 208, 0.72) 0px, transparent 58%), radial-gradient(at 88% 12%, rgba(153, 246, 228, 0.65) 0px, transparent 55%), radial-gradient(at 85% 88%, rgba(187, 247, 208, 0.68) 0px, transparent 55%), radial-gradient(at 15% 85%, rgba(209, 250, 229, 0.72) 0px, transparent 52%)',
    borderSwatch: 'rgba(52, 211, 153, 0.48)',
    metaColor: '#F2FBF7',
    checkColor: '#059669',
  },
  {
    id: 'blush-rose',
    name: 'Blush Rose',
    swatch: '#FDF4F6',
    swatchGradient:
      'radial-gradient(at 12% 14%, rgba(251, 207, 232, 0.74) 0px, transparent 58%), radial-gradient(at 88% 12%, rgba(254, 205, 211, 0.70) 0px, transparent 55%), radial-gradient(at 85% 88%, rgba(254, 215, 170, 0.58) 0px, transparent 55%), radial-gradient(at 15% 85%, rgba(252, 231, 243, 0.76) 0px, transparent 52%)',
    borderSwatch: 'rgba(244, 114, 182, 0.42)',
    metaColor: '#FDF4F6',
    checkColor: '#E11D48',
  },
  {
    id: 'soft-lavender',
    name: 'Soft Lavender',
    swatch: '#F6F4FD',
    swatchGradient:
      'radial-gradient(at 12% 14%, rgba(216, 180, 254, 0.68) 0px, transparent 58%), radial-gradient(at 88% 12%, rgba(199, 210, 254, 0.70) 0px, transparent 55%), radial-gradient(at 85% 88%, rgba(233, 213, 255, 0.74) 0px, transparent 55%), radial-gradient(at 15% 85%, rgba(224, 231, 255, 0.70) 0px, transparent 52%)',
    borderSwatch: 'rgba(167, 139, 250, 0.45)',
    metaColor: '#F6F4FD',
    checkColor: '#7C3AED',
  },
];

export function isAppThemeId(value: string | null): value is AppThemeId {
  return (
    value === 'warm-ivory' ||
    value === 'matte-monochrome' ||
    value === 'mint-glow' ||
    value === 'cloud-blue' ||
    value === 'blush-rose' ||
    value === 'soft-lavender'
  );
}
