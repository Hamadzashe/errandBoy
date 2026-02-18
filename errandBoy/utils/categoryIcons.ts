import { Ionicons } from '@expo/vector-icons';
import { GigCategory } from '@/data/gigs';

export function getCategoryIcon(category: GigCategory): keyof typeof Ionicons.glyphMap {
  switch (category) {
    case 'Cleaning':
      return 'water';
    case 'Repair':
      return 'build';
    case 'Outdoor':
      return 'leaf';
    case 'Professional':
      return 'briefcase';
    case 'Moving':
      return 'cube';
    case 'Other':
      return 'apps';
    default:
      return 'sparkles';
  }
}

