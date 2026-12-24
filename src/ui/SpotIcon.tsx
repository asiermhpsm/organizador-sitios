import { findCategory, type Category } from '../domain/category'
import { isIdea, type Spot } from '../domain/spot'
import { CategoryIcon, Icon, ICONS } from './Icon'

/** Drawing of the category of a place, or the one of the ideas. */
export function SpotIcon({ spot, categories }: { spot: Spot; categories: Category[] }) {
  if (isIdea(spot)) return <Icon path={ICONS.ideas} />
  return <CategoryIcon name={findCategory(categories, spot.categoryId).icon} />
}
