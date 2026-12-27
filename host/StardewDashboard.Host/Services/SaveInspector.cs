using System.Xml.Linq;

namespace StardewDashboard.Services;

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
    public List<InventoryItemDto> Attachments { get; set; } = new();
}

public sealed class ChestDto
{
    public string Kind { get; set; } = "Chest";
    public string Name { get; set; } = "Chest";
    public string ItemId { get; set; } = string.Empty;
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
    public List<InventoryItemDto> Attachments { get; set; } = new();
}

public sealed class InventoryDto
{
    public int MaxItems { get; set; } = 36;
    public List<InventoryItemDto?> Slots { get; set; } = new();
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

            if ((string?)element.Attribute(XName.Get("type", XsiNamespace)) != "Chest")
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
                Location = ResolveLocationName(objectsElement, out var locationType),
                LocationType = locationType,
            };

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
            });
        }

        return list;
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
}
