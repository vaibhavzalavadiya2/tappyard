import { GAMES_CATALOGUE, type GameCategory, type GameItem } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';

export type CatalogFilter =
  | GameCategory
  | 'All'
  | 'Daily'
  | 'Driving'
  | 'Favorites';

export function isDrivingGame(game: GameItem): boolean {
  return game.tags.some((t) => {
    const lower = t.toLowerCase();
    return lower.includes('driving') || lower.includes('clutch') || lower.includes('hill start');
  });
}

export function hasDrivingCategoryInCatalogue(catalogue: GameItem[] = GAMES_CATALOGUE): boolean {
  return catalogue.some(isDrivingGame);
}

export function gameMatchesFilter(
  game: GameItem,
  filter: CatalogFilter,
  favoriteIds: string[] = []
): boolean {
  switch (filter) {
    case 'All':
      return true;
    case 'Daily':
      return Boolean(getGameUiMeta(game.id)?.hasDailyMode);
    case 'Driving':
      return isDrivingGame(game);
    case 'Favorites':
      return favoriteIds.includes(game.id);
    default:
      return (
        game.category === filter ||
        Boolean(game.secondaryCategories?.includes(filter))
      );
  }
}

export function getFilterDisplayLabel(filter: CatalogFilter, context: 'pill' | 'sidebar' = 'pill'): string {
  switch (filter) {
    case 'All':
      return context === 'sidebar' ? 'Discover' : 'All Games';
    case 'Arcade':
      return 'Arcade Action';
    case 'Casual':
      return 'Quick Reflex';
    case 'Puzzle':
      return 'Brain & 2048';
    case 'Relaxing':
      return 'Zen & Relax';
    case 'Driving':
      return 'Driving';
    case 'Daily':
      return 'Daily';
    case 'Favorites':
      return 'My Games';
  }
}
