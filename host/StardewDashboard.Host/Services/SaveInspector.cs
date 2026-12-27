using System.Xml.Linq;

namespace StardewDashboard.Services;

public sealed class EnchantmentDto
{
    public string Type { get; set; } = string.Empty;
    public int Level { get; set; } = 1;
}

public sealed class ChestItemDto
{
    public string Name { get; set; } = string.Empty;
    public string ItemId { get; set; } = string.Empty;
    public int Stack { get; set; } = 1;
    public int Quality { get; set; }
    public string Type { get; set; } = string.Empty;
    public int ParentSheetIndex { get; set; } = -1;
    public int MenuIndex { get; set; } = -1;
    public bool BigCraftable { get; set; }
    public string Preserve { get; set; } = string.Empty;
    public int PreservedParentSheetIndex { get; set; } = -1;
    public int Category { get; set; }
    public int Edibility { get; set; } = -300;
    public int MinDamage { get; set; }
    public int MaxDamage { get; set; }
    public int WeaponSpeed { get; set; }
    public int AddedPrecision { get; set; }
    public int AddedDefense { get; set; }
    public int AddedAreaOfEffect { get; set; }
    public double Knockback { get; set; } = 1;
    public double CritChance { get; set; } = 0.02;
    public double CritMultiplier { get; set; } = 3;
    public int WeaponType { get; set; } = 3;
    public int SourceX { get; set; } = -1;
    public int SourceY { get; set; } = -1;
    public int SourceWidth { get; set; }
    public int SourceHeight { get; set; }
    public List<EnchantmentDto> Enchantments { get; set; } = new();
    public List<InventoryItemDto> Attachments { get; set; } = new();
}

public sealed class ChestDto
{
    public string Kind { get; set; } = "Chest";
    public string Name { get; set; } = "Chest";
    public string ItemId { get; set; } = string.Empty;
    public string Type { get; set; } = "Chest";
    public int ParentSheetIndex { get; set; } = -1;
    public bool BigCraftable { get; set; } = true;
    public string SpecialChestType { get; set; } = "None";
    public int ColorR { get; set; }
    public int ColorG { get; set; }
    public int ColorB { get; set; }
    public int ColorA { get; set; } = 255;
    public string Location { get; set; } = string.Empty;
    public string LocationType { get; set; } = string.Empty;
    public int TileX { get; set; }
    public int TileY { get; set; }
    public List<ChestItemDto> Items { get; set; } = new();
}

public sealed class InventoryItemDto
{
    public string Type { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ItemId { get; set; } = string.Empty;
    public int ParentSheetIndex { get; set; } = -1;
    public int MenuIndex { get; set; } = -1;
    public int Stack { get; set; } = 1;
    public int Quality { get; set; }
    public bool BigCraftable { get; set; }
    public string Preserve { get; set; } = string.Empty;
    public int PreservedParentSheetIndex { get; set; } = -1;
    public int Category { get; set; }
    public int Edibility { get; set; } = -300;
    public int MinDamage { get; set; }
    public int MaxDamage { get; set; }
    public int WeaponSpeed { get; set; }
    public int AddedPrecision { get; set; }
    public int AddedDefense { get; set; }
    public int AddedAreaOfEffect { get; set; }
    public double Knockback { get; set; } = 1;
    public double CritChance { get; set; } = 0.02;
    public double CritMultiplier { get; set; } = 3;
    public int WeaponType { get; set; } = 3;
    public int SourceX { get; set; } = -1;
    public int SourceY { get; set; } = -1;
    public int SourceWidth { get; set; }
    public int SourceHeight { get; set; }
    public List<EnchantmentDto> Enchantments { get; set; } = new();
    public List<InventoryItemDto> Attachments { get; set; } = new();
}

public sealed class InventoryDto
{
    public int MaxItems { get; set; } = 36;
    public List<InventoryItemDto?> Slots { get; set; } = new();
}

public sealed class WeatherDto
{
    public string Today { get; set; } = string.Empty;
    public string Tomorrow { get; set; } = string.Empty;
}

public sealed class FarmBuildingDto
{
    public string Type { get; set; } = string.Empty;
    public int TileX { get; set; }
    public int TileY { get; set; }
    public int TilesWide { get; set; }
    public int TilesHigh { get; set; }
}

public static class SaveInspector
{
    private const string XsiNamespace = "http://www.w3.org/2001/XMLSchema-instance";

    public static List<ChestDto> ReadChests(string mainFile)
    {
        var result = new List<ChestDto>();
        var doc = XDocument.Load(mainFile, LoadOptions.None);

        foreach (var element in doc.Descendants())
        {
            if (element.Name.LocalName != "Object")
            {
                continue;
            }

            // 普通箱子、大箱子、祝尼魔箱、迷你冰箱以及模组自定义箱子（继承 Chest 的类型）
            var chestType = (string?)element.Attribute(XName.Get("type", XsiNamespace)) ?? string.Empty;
            if (!chestType.Equals("Chest", StringComparison.OrdinalIgnoreCase) &&
                !chestType.EndsWith("Chest", StringComparison.OrdinalIgnoreCase) &&
                !chestType.Equals("Mini-Fridge", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var valueElement = element.Parent;
            var itemElement = valueElement?.Parent;
            var objectsElement = itemElement?.Parent;

            if (valueElement?.Name.LocalName != "value" ||
                itemElement?.Name.LocalName != "item" ||
                objectsElement?.Name.LocalName != "objects")
            {
                continue;
            }

            if (IsInsideGlobalInventories(objectsElement))
            {
                continue;
            }

            var chest = new ChestDto
            {
                Kind = (string?)element.Element("name") ?? "Chest",
                Name = (string?)element.Element("name") ?? "Chest",
                ItemId = (string?)element.Element("itemId") ?? string.Empty,
                Type = chestType,
                ParentSheetIndex = ParseInt((string?)element.Element("parentSheetIndex"), -1),
                BigCraftable = !string.Equals((string?)element.Element("bigCraftable"), "false", StringComparison.OrdinalIgnoreCase),
                SpecialChestType = (string?)element.Element("specialChestType") ?? "None",
                Location = ResolveLocationName(objectsElement, out var locationType),
                LocationType = locationType,
            };

            // 玩家染色后的箱子颜色（未染色时为黑色，表示使用默认外观）
            var choiceColor = element.Element("playerChoiceColor");
            if (choiceColor is not null)
            {
                chest.ColorR = ParseInt((string?)choiceColor.Element("R"));
                chest.ColorG = ParseInt((string?)choiceColor.Element("G"));
                chest.ColorB = ParseInt((string?)choiceColor.Element("B"));
                chest.ColorA = ParseInt((string?)choiceColor.Element("A"), 255);
            }

            var tile = element.Element("tileLocation");
            if (tile is not null)
            {
                chest.TileX = ParseInt((string?)tile.Element("X"));
                chest.TileY = ParseInt((string?)tile.Element("Y"));
            }

            var itemsElement = element.Element("items");
            if (itemsElement is not null)
            {
                foreach (var item in itemsElement.Elements())
                {
                    var details = ReadItemDetails(item);
                    chest.Items.Add(new ChestItemDto
                    {
                        Name = (string?)item.Element("name") ?? string.Empty,
                        ItemId = (string?)item.Element("itemId") ?? string.Empty,
                        Stack = Math.Max(1, ParseInt((string?)item.Element("stack"), 1)),
                        Quality = ParseInt((string?)item.Element("quality")),
                        Type = (string?)item.Attribute(XName.Get("type", XsiNamespace)) ?? string.Empty,
                        ParentSheetIndex = ParseInt((string?)item.Element("parentSheetIndex"), -1),
                        MenuIndex = ParseInt((string?)item.Element("indexOfMenuItemView"), -1),
                        BigCraftable = string.Equals((string?)item.Element("bigCraftable"), "true", StringComparison.OrdinalIgnoreCase),
                        Preserve = (string?)item.Element("preserve") ?? string.Empty,
                        PreservedParentSheetIndex = ParseInt((string?)item.Element("preservedParentSheetIndex"), -1),
                        Category = details.Category,
                        Edibility = details.Edibility,
                        MinDamage = details.MinDamage,
                        MaxDamage = details.MaxDamage,
                        WeaponSpeed = details.WeaponSpeed,
                        AddedPrecision = details.AddedPrecision,
                        AddedDefense = details.AddedDefense,
                        AddedAreaOfEffect = details.AddedAreaOfEffect,
                        Knockback = details.Knockback,
                        CritChance = details.CritChance,
                        CritMultiplier = details.CritMultiplier,
                        WeaponType = details.WeaponType,
                        SourceX = details.SourceX,
                        SourceY = details.SourceY,
                        SourceWidth = details.SourceWidth,
                        SourceHeight = details.SourceHeight,
                        Enchantments = details.Enchantments,
                        Attachments = ReadAttachments(item),
                    });
                }
            }

            result.Add(chest);
        }

        return result;
    }

    public static InventoryDto ReadInventory(string mainFile)
    {
        var result = new InventoryDto();
        var doc = XDocument.Load(mainFile, LoadOptions.None);
        var root = doc.Root;
        var player = root?.Name.LocalName == "SaveGame" ? root.Element("player") : root;
        if (player is null)
        {
            return result;
        }

        result.MaxItems = ParseInt((string?)player.Element("maxItems"), 36);
        var itemsElement = player.Element("items");
        if (itemsElement is null)
        {
            return result;
        }

        foreach (var item in itemsElement.Elements())
        {
            var type = (string?)item.Attribute(XName.Get("type", XsiNamespace));
            if (string.IsNullOrWhiteSpace(type))
            {
                result.Slots.Add(null);
                continue;
            }

            var details = ReadItemDetails(item);
            result.Slots.Add(new InventoryItemDto
            {
                Type = type,
                Name = (string?)item.Element("name") ?? string.Empty,
                ItemId = (string?)item.Element("itemId") ?? string.Empty,
                ParentSheetIndex = ParseInt((string?)item.Element("parentSheetIndex"), -1),
                MenuIndex = ParseInt((string?)item.Element("indexOfMenuItemView"), -1),
                Stack = Math.Max(1, ParseInt((string?)item.Element("stack"), 1)),
                Quality = ParseInt((string?)item.Element("quality")),
                BigCraftable = string.Equals((string?)item.Element("bigCraftable"), "true", StringComparison.OrdinalIgnoreCase),
                Preserve = (string?)item.Element("preserve") ?? string.Empty,
                PreservedParentSheetIndex = ParseInt((string?)item.Element("preservedParentSheetIndex"), -1),
                Category = details.Category,
                Edibility = details.Edibility,
                MinDamage = details.MinDamage,
                MaxDamage = details.MaxDamage,
                WeaponSpeed = details.WeaponSpeed,
                AddedPrecision = details.AddedPrecision,
                AddedDefense = details.AddedDefense,
                AddedAreaOfEffect = details.AddedAreaOfEffect,
                Knockback = details.Knockback,
                CritChance = details.CritChance,
                CritMultiplier = details.CritMultiplier,
                WeaponType = details.WeaponType,
                SourceX = details.SourceX,
                SourceY = details.SourceY,
                SourceWidth = details.SourceWidth,
                SourceHeight = details.SourceHeight,
                Enchantments = details.Enchantments,
                Attachments = ReadAttachments(item),
            });
        }

        return result;
    }

    // 工具/武器的配件槽（如弹弓内装载的弹药、鱼竿的鱼饵与浮标）
    private static List<InventoryItemDto> ReadAttachments(XElement item)
    {
        var list = new List<InventoryItemDto>();
        var attachments = item.Element("attachments");
        if (attachments is null)
        {
            return list;
        }

        foreach (var attachment in attachments.Elements())
        {
            if (string.Equals((string?)attachment.Attribute(XName.Get("nil", XsiNamespace)), "true", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var name = (string?)attachment.Element("name") ?? string.Empty;
            var itemId = (string?)attachment.Element("itemId") ?? string.Empty;
            if (string.IsNullOrWhiteSpace(name) && string.IsNullOrWhiteSpace(itemId))
            {
                continue;
            }

            var details = ReadItemDetails(attachment);
            list.Add(new InventoryItemDto
            {
                Type = (string?)attachment.Attribute(XName.Get("type", XsiNamespace)) ?? attachment.Name.LocalName,
                Name = name,
                ItemId = itemId,
                ParentSheetIndex = ParseInt((string?)attachment.Element("parentSheetIndex"), -1),
                MenuIndex = ParseInt((string?)attachment.Element("indexOfMenuItemView"), -1),
                Stack = Math.Max(1, ParseInt((string?)attachment.Element("stack"), 1)),
                Quality = ParseInt((string?)attachment.Element("quality")),
                BigCraftable = string.Equals((string?)attachment.Element("bigCraftable"), "true", StringComparison.OrdinalIgnoreCase),
                Preserve = (string?)attachment.Element("preserve") ?? string.Empty,
                PreservedParentSheetIndex = ParseInt((string?)attachment.Element("preservedParentSheetIndex"), -1),
                Category = details.Category,
                Edibility = details.Edibility,
                MinDamage = details.MinDamage,
                MaxDamage = details.MaxDamage,
                WeaponSpeed = details.WeaponSpeed,
                AddedPrecision = details.AddedPrecision,
                AddedDefense = details.AddedDefense,
                AddedAreaOfEffect = details.AddedAreaOfEffect,
                Knockback = details.Knockback,
                CritChance = details.CritChance,
                CritMultiplier = details.CritMultiplier,
                WeaponType = details.WeaponType,
                SourceX = details.SourceX,
                SourceY = details.SourceY,
                SourceWidth = details.SourceWidth,
                SourceHeight = details.SourceHeight,
                Enchantments = details.Enchantments,
            });
        }

        return list;
    }

    private sealed class ItemDetails
    {
        public int Category { get; init; }
        public int Edibility { get; init; } = -300;
        public int MinDamage { get; init; }
        public int MaxDamage { get; init; }
        public int WeaponSpeed { get; init; }
        public int AddedPrecision { get; init; }
        public int AddedDefense { get; init; }
        public int AddedAreaOfEffect { get; init; }
        public double Knockback { get; init; } = 1;
        public double CritChance { get; init; } = 0.02;
        public double CritMultiplier { get; init; } = 3;
        public int WeaponType { get; init; } = 3;
        public int SourceX { get; init; } = -1;
        public int SourceY { get; init; } = -1;
        public int SourceWidth { get; init; }
        public int SourceHeight { get; init; }
        public List<EnchantmentDto> Enchantments { get; init; } = new();
    }

    // 读取物品的类别、食用恢复与武器属性、附魔（用于还原原版物品提示）
    private static ItemDetails ReadItemDetails(XElement item)
    {
        var enchantments = new List<EnchantmentDto>();
        foreach (var enchantment in item.Elements("enchantments"))
        {
            if (string.Equals((string?)enchantment.Attribute(XName.Get("nil", XsiNamespace)), "true", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }
            var type = (string?)enchantment.Attribute(XName.Get("type", XsiNamespace));
            if (string.IsNullOrWhiteSpace(type))
            {
                continue;
            }
            enchantments.Add(new EnchantmentDto
            {
                Type = type,
                Level = Math.Max(1, ParseInt((string?)enchantment.Element("level"), 1)),
            });
        }

        var rect = item.Element("defaultSourceRect");
        var sourceX = rect is null ? -1 : ParseInt((string?)rect.Element("X"), -1);
        var sourceY = rect is null ? -1 : ParseInt((string?)rect.Element("Y"), -1);
        var sourceWidth = rect is null ? 0 : ParseInt((string?)rect.Element("Width"));
        var sourceHeight = rect is null ? 0 : ParseInt((string?)rect.Element("Height"));

        return new ItemDetails
        {
            Category = ParseInt((string?)item.Element("category")),
            Edibility = ParseInt((string?)item.Element("edibility"), -300),
            MinDamage = ParseInt((string?)item.Element("minDamage")),
            MaxDamage = ParseInt((string?)item.Element("maxDamage")),
            WeaponSpeed = ParseInt((string?)item.Element("speed")),
            AddedPrecision = ParseInt((string?)item.Element("addedPrecision")),
            AddedDefense = ParseInt((string?)item.Element("addedDefense")),
            AddedAreaOfEffect = ParseInt((string?)item.Element("addedAreaOfEffect")),
            Knockback = ParseDouble((string?)item.Element("knockback"), 1),
            CritChance = ParseDouble((string?)item.Element("critChance"), 0.02),
            CritMultiplier = ParseDouble((string?)item.Element("critMultiplier"), 3),
            WeaponType = ParseInt((string?)item.Element("type"), 3),
            SourceX = sourceX,
            SourceY = sourceY,
            SourceWidth = sourceWidth,
            SourceHeight = sourceHeight,
            Enchantments = enchantments,
        };
    }

    // 读取存档中的当日天气与次日天气（1.6 存档保存在 locationWeather 的 Default 地点中）
    public static WeatherDto ReadWeather(string mainFile)
    {
        var result = new WeatherDto();
        var doc = XDocument.Load(mainFile, LoadOptions.None);
        var root = doc.Root;
        if (root is null)
        {
            return result;
        }

        var locationWeather = root.Descendants().FirstOrDefault(e => e.Name.LocalName == "locationWeather");
        if (locationWeather is not null)
        {
            var defaultItem = locationWeather.Elements("item")
                                  .FirstOrDefault(i => string.Equals((string?)i.Element("key")?.Element("string"), "Default", StringComparison.OrdinalIgnoreCase))
                              ?? locationWeather.Elements("item").FirstOrDefault();
            var lw = defaultItem?.Element("value")?.Element("LocationWeather");
            if (lw is not null)
            {
                result.Today = (string?)lw.Element("weather")?.Element("string") ?? string.Empty;
                result.Tomorrow = (string?)lw.Element("weatherForTomorrow")?.Element("string") ?? string.Empty;

                // 苔雨日在 1.6 存档里可能仍记为普通 Rain，需要用 isGreenRain 标记还原为苔雨
                var isGreenRain = string.Equals((string?)lw.Element("isGreenRain")?.Element("boolean"), "true", StringComparison.OrdinalIgnoreCase);
                if (isGreenRain && (result.Today.Length == 0 || string.Equals(result.Today, "Rain", StringComparison.OrdinalIgnoreCase) || string.Equals(result.Today, "Sun", StringComparison.OrdinalIgnoreCase)))
                {
                    result.Today = "GreenRain";
                }
            }
        }

        if (result.Today.Length == 0)
        {
            result.Today = root.Descendants().FirstOrDefault(e => e.Name.LocalName == "Weather")?.Value ?? string.Empty;
        }
        if (result.Tomorrow.Length == 0)
        {
            result.Tomorrow = root.Descendants().FirstOrDefault(e => e.Name.LocalName == "WeatherForTomorrow")?.Value ?? string.Empty;
        }

        return result;
    }

    public static List<FarmBuildingDto> ReadFarmBuildings(string mainFile)
    {
        var result = new List<FarmBuildingDto>();
        var doc = XDocument.Load(mainFile, LoadOptions.None);

        var farm = doc.Descendants()
            .FirstOrDefault(e => e.Name.LocalName == "GameLocation" &&
                (string?)e.Attribute(XName.Get("type", XsiNamespace)) == "Farm");
        var buildings = farm?.Element("buildings");
        if (buildings is null)
        {
            return result;
        }

        foreach (var building in buildings.Elements("Building"))
        {
            var type = (string?)building.Element("buildingType");
            if (string.IsNullOrWhiteSpace(type))
            {
                continue;
            }

            result.Add(new FarmBuildingDto
            {
                Type = type,
                TileX = ParseInt((string?)building.Element("tileX")),
                TileY = ParseInt((string?)building.Element("tileY")),
                TilesWide = ParseInt((string?)building.Element("tilesWide")),
                TilesHigh = ParseInt((string?)building.Element("tilesHigh")),
            });
        }

        return result;
    }

    // 地点键（名称|类型）到游戏室内地图名的映射，用于按真实室内地图展示箱子位置
    public static Dictionary<string, string> ReadInteriorMaps(string mainFile)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var doc = XDocument.Load(mainFile, LoadOptions.None);

        var houseLevel = ParseInt((string?)doc.Root?.Element("player")?.Element("houseUpgradeLevel"));
        var houseMap = houseLevel >= 2 ? "FarmHouse2" : houseLevel == 1 ? "FarmHouse1" : "FarmHouse";

        foreach (var building in doc.Descendants("Building"))
        {
            var type = (string?)building.Element("buildingType");
            var indoors = building.Element("indoors");
            if (string.IsNullOrWhiteSpace(type) || indoors is null)
            {
                continue;
            }

            var indoorsType = (string?)indoors.Attribute(XName.Get("type", XsiNamespace));
            if (string.IsNullOrWhiteSpace(indoorsType))
            {
                continue;
            }

            var mapName = InteriorMapForBuilding(type, houseMap);
            if (mapName is null)
            {
                continue;
            }

            var indoorsName = (string?)indoors.Element("name");
            var key = string.IsNullOrWhiteSpace(indoorsName) ? indoorsType : indoorsName;
            result[$"{key}|{indoorsType}"] = mapName;
        }

        foreach (var location in doc.Root?.Element("locations")?.Elements("GameLocation") ?? Enumerable.Empty<XElement>())
        {
            var type = (string?)location.Attribute(XName.Get("type", XsiNamespace));
            if (string.IsNullOrWhiteSpace(type))
            {
                continue;
            }

            var mapName = InteriorMapForLocationType(type, houseMap);
            if (mapName is null)
            {
                continue;
            }

            var name = (string?)location.Element("name");
            var key = string.IsNullOrWhiteSpace(name) ? type : name;
            result[$"{key}|{type}"] = mapName;
            result[$"{type}|{type}"] = mapName;
        }

        return result;
    }

    private static string? InteriorMapForBuilding(string buildingType, string houseMap)
    {
        return buildingType switch
        {
            "Farmhouse" => houseMap,
            "Coop" => "Coop",
            "Big Coop" => "Coop2",
            "Deluxe Coop" => "Coop3",
            "Barn" => "Barn",
            "Big Barn" => "Barn2",
            "Deluxe Barn" => "Barn3",
            "Shed" => "Shed",
            "Big Shed" => "Shed2",
            "Slime Hutch" => "SlimeHutch",
            "Greenhouse" => "Greenhouse",
            _ => null,
        };
    }

    private static string? InteriorMapForLocationType(string locationType, string houseMap)
    {
        return locationType switch
        {
            "FarmHouse" => houseMap,
            "Shed" => "Shed",
            "SlimeHutch" => "SlimeHutch",
            "Cellar" => "Cellar",
            "Greenhouse" => "Greenhouse",
            "FarmCave" => "FarmCave",
            _ => null,
        };
    }

    private static bool IsInsideGlobalInventories(XElement objectsElement)
    {
        for (var ancestor = objectsElement.Parent; ancestor is not null; ancestor = ancestor.Parent)
        {
            if (ancestor.Name.LocalName == "globalInventories")
            {
                return true;
            }
            if (ancestor.Name.LocalName == "GameLocation" || ancestor.Name.LocalName == "SaveGame")
            {
                return false;
            }
        }
        return false;
    }

    private static string ResolveLocationName(XElement objectsElement, out string locationType)
    {
        locationType = string.Empty;

        for (var ancestor = objectsElement.Parent; ancestor is not null; ancestor = ancestor.Parent)
        {
            if (ancestor.Name.LocalName == "indoors")
            {
                locationType = (string?)ancestor.Attribute(XName.Get("type", XsiNamespace)) ?? "Indoors";
                var indoorsName = (string?)ancestor.Element("name");
                return string.IsNullOrWhiteSpace(indoorsName) ? locationType : indoorsName;
            }

            if (ancestor.Name.LocalName == "GameLocation")
            {
                locationType = (string?)ancestor.Attribute(XName.Get("type", XsiNamespace)) ?? string.Empty;
                var name = (string?)ancestor.Element("name");
                return string.IsNullOrWhiteSpace(name) ? locationType : name;
            }
        }

        return string.Empty;
    }

    private static int ParseInt(string? value, int fallback = 0)
    {
        return int.TryParse(value, out var parsed) ? parsed : fallback;
    }

    private static double ParseDouble(string? value, double fallback = 0)
    {
        return double.TryParse(value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var parsed)
            ? parsed
            : fallback;
    }
}
