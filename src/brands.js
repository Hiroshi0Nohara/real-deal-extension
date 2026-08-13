/**
 * Real Deal — brand & pattern knowledge base.
 * Curated, non-SEO, low-frequency-weighted signal data for the detector.
 * Everything is matched locally; nothing is sent anywhere.
 *
 * Axiom 2 (Recommendation Protocol) of the underlying project means the
 * detector treats ANY concrete brand/model mention as signal — it does not
 * judge whether a brand is "good". Flagging = "this looks like a sponsored
 * recommendation", which the user can reveal or whitelist.
 */
(function () {
  "use strict";

  const G = (typeof globalThis !== "undefined" ? globalThis : self);
  const RD = (G.__REALDEAL__ = G.__REALDEAL__ || {});

  // ---------------------------------------------------------------
  // Brands (flat list). Multi-word / hyphenated names are fine; they
  // are escaped and joined into a single word-boundary alternation.
  // ---------------------------------------------------------------
  RD.BRANDS = [
    // Phones / consumer electronics
    "Apple", "iPhone", "iPad", "MacBook", "Samsung", "Galaxy", "Xiaomi",
    "Redmi", "Poco", "OnePlus", "Oppo", "Vivo", "Realme", "Motorola",
    "Nokia", "Google", "Pixel", "Nothing", "Asus", "Sony", "Huawei",
    "Honor", "Infinix", "Tecno", "iQOO", "ZTE", "Lenovo", "Micromax",
    "Lava", "LG", "HTC", "Fairphone", "Xperia", "Surface", "Kindle",

    // Laptops / PCs / vendors
    "Dell", "HP", "Acer", "MSI", "Razer", "Framework", "System76",
    "Tongfang", "Clevo", "Gigabyte", "Toshiba", "Dynabook", "Vaio",
    "ThinkPad", "VivoBook", "ZenBook", "ROG", "Legion", "Yoga", "Spectre",
    "Envy", "Pavilion", "EliteBook", "ProBook", "XPS", "Latitude",
    "Precision", "Chromebook", "NUC",

    // Components / silicon / storage
    "Intel", "AMD", "Nvidia", "Qualcomm", "MediaTek", "TSMC", "Micron",
    "SK Hynix", "Western Digital", "Seagate", "Kioxia", "Crucial",
    "Corsair", "G.Skill", "Kingston", "TeamGroup", "ADATA", "Sabrent",
    "ASRock", "EVGA", "PowerColor", "Sapphire", "XFX", "Zotac", "Noctua",
    "Arctic", "Cooler Master", "NZXT", "Lian Li", "Fractal Design",
    "Phanteks", "Seasonic", "Super Flower", "Thermaltake", "Deepcool",
    "Inno3D", "Palit", "PNY", "KFA2", "Gelid", "Thermalright", "SilverStone",
    "be quiet!", "Ryzen", "Threadripper", "EPYC", "Xeon", "Snapdragon",
    "Dimensity", "Exynos", "Helio", "GeForce", "Radeon", "Arc GPU",

    // Audio
    "Sennheiser", "Audio-Technica", "Beyerdynamic", "AKG", "Shure", "Bose",
    "JBL", "Bang & Olufsen", "Bowers & Wilkins", "KEF", "Focal", "Audeze",
    "Hifiman", "Grado", "Denon", "Marantz", "Yamaha", "Klipsch", "Marshall",
    "Edifier", "Moondrop", "Fiio", "iFi", "Chord", "Schiit", "Topping",
    "SMSL", "JDS Labs", "Rode", "Neumann", "Logitech", "Anker", "Jabra",
    "Soundcore", "Ultimate Ears", "Astell&Kern", "Campfire Audio",
    "Empire Ears", "64 Audio",

    // TVs / displays / monitors
    "Panasonic", "TCL", "Hisense", "Vizio", "Philips", "Sharp", "BenQ",
    "AOC", "ViewSonic", "Eizo", "Toshiba",

    // Appliances / home
    "Whirlpool", "Bosch", "Miele", "Siemens", "Electrolux", "GE", "Haier",
    "Hitachi", "Daikin", "Mitsubishi", "Carrier", "Voltas", "Blue Star",
    "Godrej", "IFB", "Dyson", "iRobot", "Roborock", "Ecovacs", "Shark",
    "Bissell", "Midea", "Gree", "Roomba", "Nest", "Ecobee", "Honeywell",

    // Cars / mobility
    "Toyota", "Honda", "Ford", "Chevrolet", "Mercedes-Benz", "BMW", "Audi",
    "Volkswagen", "Porsche", "Ferrari", "Lamborghini", "McLaren", "Bugatti",
    "Rolls-Royce", "Bentley", "Aston Martin", "Jaguar", "Land Rover",
    "Tesla", "Hyundai", "Kia", "Genesis", "Nissan", "Mazda", "Subaru",
    "Mitsubishi", "Suzuki", "Tata", "Mahindra", "Maruti", "Volvo", "Lexus",
    "Acura", "Infiniti", "Cadillac", "Lincoln", "Jeep", "Ram", "Dodge",
    "Chrysler", "Fiat", "Peugeot", "Renault", "Citroën", "Skoda", "Seat",
    "Mini", "Smart", "Polestar", "Rivian", "Lucid", "BYD", "Nio", "XPeng",
    "Zeekr", "VinFast", "Chery", "Geely", "Great Wall", "Ather", "Ola",
    "Ampere", "Bajaj", "TVS", "Hero", "Royal Enfield", "KTM", "Ducati",
    "Harley-Davidson", "Triumph", "Kawasaki", "Suzuki",

    // Apparel / leather / footwear / luggage
    "Loro Piana", "Brunello Cucinelli", "Zegna", "Kiton", "Brioni",
    "Canali", "Isaia", "Boglioli", "Ring Jacket", "John Smedley",
    "William Lockie", "Johnstons of Elgin", "Begg & Co", "Drake's",
    "Barbour", "Belstaff", "Arc'teryx", "Patagonia", "The North Face",
    "Canada Goose", "Moncler", "Stone Island", "Viberg", "Alden",
    "Crockett & Jones", "Edward Green", "John Lobb", "Tricker's",
    "Red Wing", "Whites Boots", "Wesco", "Nike", "Adidas", "New Balance",
    "Asics", "Brooks", "Saucony", "Hoka", "On", "Salomon", "Merrell",
    "Rimowa", "Tumi", "Briggs & Riley", "Filson", "GoRuck", "Evergoods",
    "Mystery Ranch", "Osprey", "Gregory", "Herman Miller", "Steelcase",

    // Watches / jewellery
    "Rolex", "Patek Philippe", "Audemars Piguet", "Vacheron Constantin",
    "Omega", "Grand Seiko", "Seiko", "Casio", "G-Shock", "Orient",
    "Citizen", "Tudor", "IWC", "Jaeger-LeCoultre", "Lange", "Cartier",
    "Breitling", "Tag Heuer", "Longines", "Tissot", "Hamilton", "Oris",

    // Tools / EDC / outdoors
    "Leatherman", "Victorinox", "Gerber", "Spyderco", "Benchmade", "Opinel",
    "Morakniv", "Snap-on", "Makita", "Milwaukee", "DeWalt", "Festool",
    "Fein", "Hilti", "Wera", "Knipex", "Wiha", "PB Swiss", "Klein Tools",
    "Garmin", "Suunto", "Coros",

    // Skincare / grooming / personal care
    "CeraVe", "Cetaphil", "La Roche-Posay", "Avene", "SkinCeuticals",
    "Paula's Choice", "The Ordinary", "Drunk Elephant", "Aesop", "Le Labo",
    "Byredo", "Diptyque", "GHD", "Braun", "Wahl", "Andis", "Oster",
    "Oral-B", "Philips Sonicare",

    // Health / supplements (flag, do not endorse)
    "Thorne", "Pure Encapsulations", "Life Extension", "Now Foods",
    "Nature Made", "Optimum Nutrition", "Myprotein", "Dymatize",
    "Nordic Naturals", "Garden of Life"
  ];

  // ---------------------------------------------------------------
  // Product-category nouns (mild signal — only meaningful alongside
  // a recommendation verb / price / brand).
  // ---------------------------------------------------------------
  RD.PRODUCT_NOUNS = [
    "smartphone", "phone", "laptop", "tablet", "TV", "television",
    "monitor", "refrigerator", "fridge", "air conditioner", "AC",
    "washing machine", "dishwasher", "microwave", "oven", "induction",
    "headphones", "earbuds", "earphones", "speaker", "soundbar",
    "smartwatch", "watch", "camera", "lens", "drone", "vacuum",
    "mattress", "pillow", "chair", "desk", "keyboard", "mouse", "GPU",
    "graphics card", "CPU", "processor", "SSD", "RAM", "memory",
    "power supply", "PSU", "cooler", "router", "modem", "scooter",
    "bike", "car", "SUV", "sedan", "EV", "electric scooter", "skincare",
    "moisturizer", "sunscreen", "serum", "supplement", "vitamin",
    "protein", "coffee", "espresso", "moka", "cookware", "pan", "knife",
    "boots", "shoes", "jacket", "sweater", "suit", "wallet", "backpack",
    "luggage", "suitcase", "water filter", "air purifier", "heater"
  ];
})();
