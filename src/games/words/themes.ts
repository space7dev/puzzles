export type WordTheme = { id: string; name: string; words: readonly string[] };

/** Hand-written themes: uppercase A–Z, 3 to 10 letters. */
export const wordThemes: readonly WordTheme[] = [
  {
    id: "nature",
    name: "Nature walk",
    words: ["FOREST", "MEADOW", "RIVER", "PEBBLE", "FERN", "MOSS", "BIRCH", "MAPLE", "ACORN", "TRAIL", "VALLEY", "BROOK", "CANYON", "SUMMIT", "WILLOW", "CLOVER", "THICKET", "GROVE", "LICHEN", "BOULDER"],
  },
  {
    id: "sea",
    name: "By the sea",
    words: ["OCEAN", "TIDE", "CORAL", "SHELL", "WAVE", "HARBOR", "ANCHOR", "DOLPHIN", "LAGOON", "SEAWEED", "LIGHTHOUSE", "DRIFTWOOD", "PELICAN", "OYSTER", "REEF", "BREEZE", "SAND", "SAIL", "BUOY", "STARFISH"],
  },
  {
    id: "garden",
    name: "In the garden",
    words: ["TULIP", "DAISY", "ROSE", "LILAC", "ORCHID", "POPPY", "BASIL", "MINT", "THYME", "SPROUT", "SHOVEL", "TROWEL", "COMPOST", "SEEDLING", "BLOSSOM", "HEDGE", "IVY", "PETAL", "BUMBLEBEE", "LAVENDER"],
  },
  {
    id: "kitchen",
    name: "In the kitchen",
    words: ["BREAD", "WHISK", "KETTLE", "SPOON", "LADLE", "OVEN", "HONEY", "BUTTER", "PANTRY", "APRON", "TOAST", "PEPPER", "GARLIC", "NOODLE", "MUFFIN", "TEAPOT", "SKILLET", "COLANDER", "CINNAMON", "RECIPE"],
  },
  {
    id: "sky",
    name: "Night sky",
    words: ["STAR", "MOON", "COMET", "ORBIT", "GALAXY", "NEBULA", "PLANET", "METEOR", "ECLIPSE", "SATURN", "JUPITER", "VENUS", "MARS", "ROCKET", "TELESCOPE", "COSMOS", "LUNAR", "SOLAR", "ASTEROID", "CRATER"],
  },
  {
    id: "weather",
    name: "Weather",
    words: ["RAIN", "SNOW", "CLOUD", "THUNDER", "DRIZZLE", "BREEZE", "FROST", "SUNNY", "STORM", "RAINBOW", "HAIL", "MIST", "FOG", "SLEET", "GUST", "MONSOON", "HUMID", "CHILLY", "SUNSHINE", "FORECAST"],
  },
  {
    id: "animals",
    name: "Animals",
    words: ["OTTER", "BADGER", "FOX", "RABBIT", "HEDGEHOG", "OWL", "DEER", "BEAVER", "SQUIRREL", "MOOSE", "LYNX", "PANDA", "KOALA", "ZEBRA", "GIRAFFE", "PENGUIN", "TURTLE", "FALCON", "SPARROW", "HERON"],
  },
  {
    id: "cozy",
    name: "A cozy day",
    words: ["BLANKET", "CANDLE", "COCOA", "NOVEL", "SLIPPERS", "FIREPLACE", "SWEATER", "QUILT", "PILLOW", "TEA", "SOUP", "PUZZLE", "NAP", "MITTENS", "SCARF", "KNITTING", "WINDOW", "BOOKSHELF", "CUSHION", "LANTERN"],
  },
];
