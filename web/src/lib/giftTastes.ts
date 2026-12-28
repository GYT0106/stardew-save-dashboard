import { t } from './i18n';

export interface GiftSection {
  label: string;
  kind: 'love' | 'like' | 'neutral' | 'universal';
  items: string[];
}

export interface GiftProfile {
  loves: string[];
  likes: string[];
  neutrals: string[];
  universalLikes: string[];
}

const MIN_GIFT_COUNT = 15;

export function buildGiftSections(profile: GiftProfile): GiftSection[] {
  const sections: GiftSection[] = [];

  if (profile.loves.length > 0) {
    sections.push({ label: t('最爱', 'Favorites'), kind: 'love', items: profile.loves });
  }
  if (profile.likes.length > 0) {
    sections.push({ label: t('喜欢', 'Likes'), kind: 'like', items: profile.likes });
  }

  const count = (): number => sections.reduce((total, section) => total + section.items.length, 0);

  if (count() < MIN_GIFT_COUNT && profile.neutrals.length > 0) {
    sections.push({
      label: t('一般', 'Neutral'),
      kind: 'neutral',
      items: profile.neutrals.slice(0, MIN_GIFT_COUNT - count()),
    });
  }

  if (count() < MIN_GIFT_COUNT) {
    const used = new Set(sections.flatMap((section) => section.items));
    const fill = profile.universalLikes.filter((name) => !used.has(name)).slice(0, MIN_GIFT_COUNT - count());
    if (fill.length > 0) {
      sections.push({ label: t('普遍喜欢', 'Universally Liked'), kind: 'universal', items: fill });
    }
  }

  return sections;
}
