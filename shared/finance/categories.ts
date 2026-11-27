import type { Translate } from '../i18n'
import type { Category } from '../types/domain'
import { DEFAULT_CATEGORIES } from './constants'

export const categoryKey = (name: string) =>
  `category.${name.toLowerCase().replace(/[^a-z]+/g, '-')}`

/**
 * The name to show for a category. Starter categories follow the interface language
 * until they are renamed; names people chose are never translated.
 */
export function categoryLabel(category: Category, t: Translate): string {
  const starter =
    category.isDefault &&
    DEFAULT_CATEGORIES.some((d) => d.kind === category.kind && d.name === category.name)
  return starter ? t(categoryKey(category.name)) : category.name
}
