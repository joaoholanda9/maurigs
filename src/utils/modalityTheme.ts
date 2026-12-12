import type { BirdModality } from '../types/championship';

export interface ModalityTheme {
  badgeClass: string;
  dotClass: string;
  cardBorderTopClass: string;
  cardHoverBorderClass: string;
  buttonSelectedClass: string;
  textAccentClass: string;
}

const MODALITY_THEMES: Record<BirdModality, ModalityTheme> = {
  Coleiro: {
    badgeClass: 'bg-gray-500 text-white border-gray-600',
    dotClass: 'bg-gray-500',
    cardBorderTopClass: 'border-t-gray-500',
    cardHoverBorderClass: 'hover:border-gray-500',
    buttonSelectedClass: 'bg-gray-100 border-gray-600 text-gray-900 ring-1 ring-gray-600',
    textAccentClass: 'text-gray-700',
  },
  'Papa-Capim': {
    badgeClass: 'bg-gray-500 text-white border-gray-600',
    dotClass: 'bg-gray-500',
    cardBorderTopClass: 'border-t-gray-500',
    cardHoverBorderClass: 'hover:border-gray-500',
    buttonSelectedClass: 'bg-gray-100 border-gray-600 text-gray-900 ring-1 ring-gray-600',
    textAccentClass: 'text-gray-700',
  },
  'Trinca-Ferro': {
    badgeClass: 'bg-green-600 text-white border-green-700',
    dotClass: 'bg-green-600',
    cardBorderTopClass: 'border-t-green-600',
    cardHoverBorderClass: 'hover:border-green-600',
    buttonSelectedClass: 'bg-green-50 border-green-600 text-green-950 ring-1 ring-green-600',
    textAccentClass: 'text-green-800',
  },
  'Canário-da-Terra': {
    badgeClass: 'bg-yellow-400 text-yellow-950 border-yellow-500',
    dotClass: 'bg-yellow-400',
    cardBorderTopClass: 'border-t-yellow-400',
    cardHoverBorderClass: 'hover:border-yellow-500',
    buttonSelectedClass: 'bg-yellow-50 border-yellow-500 text-yellow-950 ring-1 ring-yellow-500',
    textAccentClass: 'text-amber-800',
  },
  Curió: {
    badgeClass: 'bg-[#7C3F1D] text-white border-[#5B2D12]',
    dotClass: 'bg-[#7C3F1D]',
    cardBorderTopClass: 'border-t-[#7C3F1D]',
    cardHoverBorderClass: 'hover:border-[#7C3F1D]',
    buttonSelectedClass: 'bg-[#FBF3EC] border-[#7C3F1D] text-[#4E240E] ring-1 ring-[#7C3F1D]',
    textAccentClass: 'text-[#6E3617]',
  },
  Bicudo: {
    badgeClass: 'bg-neutral-900 text-white border-neutral-950',
    dotClass: 'bg-neutral-900',
    cardBorderTopClass: 'border-t-neutral-900',
    cardHoverBorderClass: 'hover:border-neutral-900',
    buttonSelectedClass: 'bg-neutral-100 border-neutral-900 text-neutral-950 ring-1 ring-neutral-900',
    textAccentClass: 'text-neutral-900',
  },
  Azulão: {
    badgeClass: 'bg-blue-600 text-white border-blue-700',
    dotClass: 'bg-blue-600',
    cardBorderTopClass: 'border-t-blue-600',
    cardHoverBorderClass: 'hover:border-blue-600',
    buttonSelectedClass: 'bg-blue-50 border-blue-600 text-blue-950 ring-1 ring-blue-600',
    textAccentClass: 'text-blue-800',
  },
};

export const CLOSED_STAGE_BADGE_CLASS = 'bg-red-600 text-white border-red-700';

export function getModalityTheme(modality?: BirdModality): ModalityTheme {
  if (!modality) {
    return MODALITY_THEMES.Coleiro;
  }
  return MODALITY_THEMES[modality] ?? MODALITY_THEMES.Coleiro;
}
