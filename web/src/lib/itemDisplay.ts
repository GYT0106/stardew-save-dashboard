import type { ModItemDto } from './modItems';
import { findModItem } from './modItems';
import { translateItemDescription, translateItemName, type ItemLike } from './itemNames';

export interface ResolvedItem {
  name: string;
  description: string;
  modItem: ModItemDto | null;
}

// 先查模组物品（名称/描述/贴图来自模组本身），再回退到原版本地化文本
export function resolveItemDisplay(
  item: ItemLike,
  vanillaDict: Record<string, string>,
  modItems: Map<string, ModItemDto> | null,
): ResolvedItem {
  const modItem = findModItem(modItems, item.itemId, item.name);
  if (modItem) {
    return {
      name: modItem.name || item.name,
      description: modItem.description || '',
      modItem,
    };
  }

  return {
    name: translateItemName(item, vanillaDict),
    description: translateItemDescription(item, vanillaDict),
    modItem: null,
  };
}
