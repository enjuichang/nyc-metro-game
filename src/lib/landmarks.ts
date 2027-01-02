/** Little landmarks, bridges and events drawn on the city map. Art: pipeline/build_landmarks.py. */
export type Landmark = {
  art: string;
  name: string;
  at: [number, number];
  /** Width and height close up, then of the smaller picture for the whole city. */
  size: [w: number, h: number, sw: number, sh: number];
  /** 1 shows with the whole city in view, 2 a little closer, 3 up close */
  tier: 1 | 2 | 3;
  note?: string;
};

/** In order of importance: where two would overlap, the first one shows. They never depend on the day's answer. */
export const LANDMARKS: Record<string, Landmark[]> = {
  nyc: [
    { art: "liberty", name: "Statue of Liberty", at: [-74.0445, 40.6892], size: [32, 58, 23, 42], tier: 1 },
    { art: "gracie-mansion", name: "Gracie Mansion", at: [-73.9430, 40.7761], size: [64, 46, 45, 33], tier: 1, note: "Mayor Mamdani lives here" },
    { art: "empire-state", name: "Empire State Building", at: [-73.9857, 40.7484], size: [26, 69, 19, 49], tier: 1 },
    { art: "one-wtc", name: "One World Trade Center", at: [-74.0134, 40.7130], size: [20, 68, 15, 48], tier: 1 },
    { art: "yankee-stadium", name: "Yankee Stadium", at: [-73.9262, 40.8296], size: [61, 45, 43, 32], tier: 1 },
    { art: "unisphere", name: "The Unisphere", at: [-73.8452, 40.7464], size: [44, 54, 31, 38], tier: 1 },
    { art: "wonder-wheel", name: "Wonder Wheel", at: [-73.9791, 40.5740], size: [50, 58, 37, 42], tier: 1 },
    { art: "verrazzano-bridge", name: "Verrazzano-Narrows Bridge", at: [-74.0447, 40.6066], size: [80, 36, 57, 26], tier: 1 },
    { art: "george-washington-bridge", name: "George Washington Bridge", at: [-73.9527, 40.8517], size: [76, 35, 54, 26], tier: 1 },
    { art: "brooklyn-bridge", name: "Brooklyn Bridge", at: [-73.9969, 40.7061], size: [68, 34, 49, 25], tier: 1 },
    { art: "airplane", name: "JFK Airport", at: [-73.7822, 40.6440], size: [66, 38, 46, 27], tier: 1 },
    { art: "bronx-zoo", name: "Bronx Zoo", at: [-73.8770, 40.8506], size: [32, 64, 23, 46], tier: 1 },
    { art: "ferry", name: "Staten Island Ferry", at: [-74.0630, 40.6480], size: [56, 36, 39, 26], tier: 1 },
    { art: "heron", name: "Jamaica Bay Wildlife Refuge", at: [-73.8250, 40.6170], size: [36, 52, 25, 37], tier: 1 },
    { art: "chrysler", name: "Chrysler Building", at: [-73.9755, 40.7516], size: [24, 64, 17, 46], tier: 2 },
    { art: "queensboro-bridge", name: "Queensboro Bridge", at: [-73.9545, 40.7569], size: [76, 37, 54, 27], tier: 2 },
    { art: "whitestone-bridge", name: "Bronx-Whitestone Bridge", at: [-73.8294, 40.8014], size: [68, 31, 49, 23], tier: 2 },
    { art: "hell-gate-bridge", name: "Hell Gate Bridge", at: [-73.9218, 40.7823], size: [72, 35, 51, 25], tier: 2 },
    { art: "citi-field", name: "Citi Field", at: [-73.8458, 40.7571], size: [61, 45, 43, 32], tier: 2 },
    { art: "new-years-ball", name: "New Year's Eve ball", at: [-73.9865, 40.7564], size: [35, 61, 25, 43], tier: 2, note: "December 31" },
    { art: "dinosaur", name: "Museum of Natural History", at: [-73.9740, 40.7813], size: [55, 48, 39, 34], tier: 2 },
    { art: "brooklyn-museum", name: "Brooklyn Museum", at: [-73.9636, 40.6712], size: [60, 36, 43, 26], tier: 2 },
    { art: "botanical-garden", name: "New York Botanical Garden", at: [-73.8800, 40.8623], size: [68, 40, 49, 29], tier: 2 },
    { art: "us-open", name: "US Open tennis", at: [-73.8470, 40.7499], size: [41, 51, 29, 36], tier: 2, note: "Late August" },
    { art: "williamsburg-bridge", name: "Williamsburg Bridge", at: [-73.9725, 40.7137], size: [68, 31, 49, 23], tier: 2 },
    { art: "manhattan-bridge", name: "Manhattan Bridge", at: [-73.9908, 40.7075], size: [68, 31, 49, 23], tier: 2 },
    { art: "west-indian-parade", name: "West Indian Day Parade", at: [-73.9420, 40.6692], size: [68, 42, 49, 31], tier: 2, note: "Labor Day" },
    { art: "mermaid-parade", name: "Mermaid Parade", at: [-73.9850, 40.5735], size: [48, 58, 34, 42], tier: 2, note: "June" },
    { art: "cloisters", name: "The Cloisters", at: [-73.9317, 40.8649], size: [56, 50, 40, 36], tier: 2 },
    { art: "apollo", name: "Apollo Theater", at: [-73.9500, 40.8100], size: [40, 44, 28, 31], tier: 2 },
    { art: "met-museum", name: "The Met", at: [-73.9632, 40.7794], size: [62, 27, 44, 20], tier: 3 },
    { art: "guggenheim", name: "Guggenheim Museum", at: [-73.9590, 40.7830], size: [45, 33, 33, 24], tier: 3 },
    { art: "grand-central", name: "Grand Central Terminal", at: [-73.9772, 40.7527], size: [54, 38, 39, 27], tier: 3 },
    { art: "united-nations", name: "United Nations", at: [-73.9680, 40.7489], size: [48, 61, 35, 44], tier: 3 },
    { art: "flatiron", name: "Flatiron Building", at: [-73.9897, 40.7411], size: [38, 48, 27, 34], tier: 3 },
    { art: "intrepid", name: "Intrepid Museum", at: [-73.9996, 40.7645], size: [74, 43, 53, 31], tier: 3 },
    { art: "charging-bull", name: "Charging Bull", at: [-74.0134, 40.7056], size: [52, 37, 37, 27], tier: 3 },
    { art: "lighthouse", name: "Little Red Lighthouse", at: [-73.9469, 40.8502], size: [27, 52, 19, 36], tier: 3 },
    { art: "tram", name: "Roosevelt Island Tramway", at: [-73.9570, 40.7580], size: [54, 37, 39, 27], tier: 3 },
    { art: "boombox", name: "Birthplace of hip-hop", at: [-73.9245, 40.8470], size: [52, 41, 37, 29], tier: 3, note: "1520 Sedgwick Avenue, 1973" },
    { art: "trumpet", name: "Louis Armstrong House", at: [-73.8616, 40.7546], size: [60, 37, 43, 27], tier: 3 },
    { art: "hot-dog", name: "Hot dog eating contest", at: [-73.9815, 40.5753], size: [58, 41, 41, 30], tier: 3, note: "July 4" },
    { art: "rockefeller-tree", name: "Rockefeller Center tree", at: [-73.9787, 40.7587], size: [34, 55, 25, 39], tier: 3, note: "December" },
    { art: "parade-balloon", name: "Thanksgiving Day Parade", at: [-73.9890, 40.7508], size: [38, 64, 27, 45], tier: 3, note: "November" },
    { art: "marathon", name: "Marathon finish line", at: [-73.9757, 40.7727], size: [50, 51, 35, 36], tier: 3, note: "First Sunday in November" },
    { art: "pride", name: "Stonewall and Pride", at: [-74.0021, 40.7338], size: [45, 54, 32, 38], tier: 3, note: "June" },
    { art: "lunar-new-year", name: "Lunar New Year", at: [-73.9970, 40.7158], size: [68, 41, 48, 29], tier: 3, note: "January or February" },
    { art: "san-gennaro", name: "Feast of San Gennaro", at: [-73.9973, 40.7191], size: [50, 43, 35, 31], tier: 3, note: "September" },
    { art: "halloween-parade", name: "Village Halloween Parade", at: [-73.9990, 40.7330], size: [42, 49, 31, 35], tier: 3, note: "October 31" },
  ],
};
