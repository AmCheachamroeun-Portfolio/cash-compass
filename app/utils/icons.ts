import { ICON_KEYS } from '../../shared/finance/constants'

/** Icons chosen at runtime (categories, accounts, goals) must ship in the client bundle. */
export const bundledIcons = ICON_KEYS.map((key) => `lucide:${key}`)
