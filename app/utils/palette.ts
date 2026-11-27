import type { ColorKey } from '#shared/types/domain'

/** Muted, evenly weighted hues for categories, accounts and goals. [light, dark] */
export const PALETTE: Record<ColorKey, [string, string]> = {
  pine: ['#176b5b', '#5cb5a0'],
  moss: ['#5d7a2b', '#a3c168'],
  sea: ['#157a8c', '#5fbfd0'],
  ocean: ['#33649f', '#84aee0'],
  slate: ['#566579', '#a3b2c6'],
  plum: ['#805280', '#c997c8'],
  rose: ['#a9495f', '#e28ea1'],
  clay: ['#a9542f', '#e09571'],
  sand: ['#8f6a1c', '#d6b266'],
  stone: ['#6f6a62', '#b5afa6'],
}
