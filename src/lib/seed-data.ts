import {
  CurrencyCode,
  DaypartSchedule,
  DiningTable,
  IngredientItem,
  MenuItem,
  PlateBeamState,
  PosTerminal,
  RecipeBomEntry,
  RestaurantSettings,
  StaffUser,
} from "./types";

export const DEFAULT_RESTAURANT_NAME = "Saffron & Ember";

export const DEFAULT_SETTINGS: RestaurantSettings = {
  name: DEFAULT_RESTAURANT_NAME,
  currency: "BDT",
  vatPct: 5,
  serviceChargePct: 10,
  autoGratMinParty: 6,
  businessDayCutoffHour: 4,
  snfEnabled: true,
  snfMaxTxnBdt: 15000,
  allowManualKeyIn: false,
  staffingMode: "lean_crew",
  supplierBin: "001234567-0101",
  wifiSsid: "Saffron_Guest",
  wifiPassword: "platebeam2026",
};

export const INITIAL_POS_TERMINALS: PosTerminal[] = [
  {
    id: "pos-1",
    label: "POS-1",
    provider: "DBBL Nexus / Visa",
    status: "at_desk",
    assignedWaiter: null,
    tableNumber: null,
    checkedOutAt: null,
  },
  {
    id: "pos-2",
    label: "POS-2",
    provider: "City Bank Amex / Card",
    status: "at_desk",
    assignedWaiter: null,
    tableNumber: null,
    checkedOutAt: null,
  },
];

export const INITIAL_DAYPARTS: DaypartSchedule[] = [
  {
    id: "breakfast",
    name: "Breakfast",
    startTime: "07:00",
    endTime: "11:30",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    graceWindowMinutes: 15,
    active: true,
  },
  {
    id: "lunch",
    name: "Lunch",
    startTime: "11:30",
    endTime: "16:00",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    graceWindowMinutes: 15,
    active: true,
  },
  {
    id: "dinner",
    name: "Dinner",
    startTime: "16:00",
    endTime: "23:00",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    graceWindowMinutes: 15,
    active: true,
  },
  {
    id: "late_night",
    name: "Late Night",
    startTime: "23:00",
    endTime: "02:00",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    graceWindowMinutes: 15,
    active: true,
  },
];

export const INITIAL_TABLES: DiningTable[] = [
  { tableNumber: 1, label: "Table 01", capacity: 2, section: "Window", status: "available", guestCount: 0, assignedWaiter: "Karim", seatedAt: null },
  { tableNumber: 2, label: "Table 02", capacity: 4, section: "Main Hall", status: "available", guestCount: 0, assignedWaiter: "Karim", seatedAt: null },
  { tableNumber: 3, label: "Table 03", capacity: 4, section: "Main Hall", status: "available", guestCount: 0, assignedWaiter: "Nadia", seatedAt: null },
  { tableNumber: 4, label: "Table 04", capacity: 2, section: "Window", status: "available", guestCount: 0, assignedWaiter: "Nadia", seatedAt: null },
  { tableNumber: 5, label: "Table 05", capacity: 6, section: "Patio", status: "available", guestCount: 0, assignedWaiter: "Rafi", seatedAt: null },
  { tableNumber: 6, label: "Table 06", capacity: 4, section: "Patio", status: "available", guestCount: 0, assignedWaiter: "Rafi", seatedAt: null },
  { tableNumber: 7, label: "Table 07", capacity: 6, section: "Private", status: "available", guestCount: 0, assignedWaiter: "Karim", seatedAt: null },
  { tableNumber: 8, label: "Table 08", capacity: 8, section: "Private", status: "available", guestCount: 0, assignedWaiter: "Nadia", seatedAt: null },
];

export const MENU_ITEMS: MenuItem[] = [
  {
    id: "st-1",
    name: "Crispy Tamarind Calamari",
    description: "Flash-fried squid rings, roasted chili glaze, pickled shallots.",
    category: "Starters",
    priceBdt: 520,
    imageUrl: "/images/menu/calamari.jpg",
    prepMinutes: 8,
    available: true,
    station: "fry",
    course: "starter",
    allergenTags: ["Shellfish", "Gluten"],
    costBdt: 190,
    modifierGroups: [
      {
        id: "spice",
        name: "Glaze Heat",
        required: true,
        options: [
          { id: "mild", label: "Mild Tamarind", upchargeBdt: 0 },
          { id: "hot", label: "Roasted Chili Hot", upchargeBdt: 0 },
        ],
      },
    ],
  },
  {
    id: "st-2",
    name: "Charred Halloumi & Fig",
    description: "Wood-fired halloumi, spiced honey, toasted pistachio dukkah.",
    category: "Starters",
    priceBdt: 480,
    imageUrl: "/images/menu/halloumi.jpg",
    prepMinutes: 7,
    available: true,
    isVeg: true,
    spiceLevel: "mild",
    station: "grill",
    course: "starter",
    allergenTags: ["Dairy", "Nuts"],
    costBdt: 175,
    modifierGroups: [
      {
        id: "nuts",
        name: "Dukkah Topping",
        required: false,
        options: [
          { id: "std", label: "With Pistachio Dukkah", upchargeBdt: 0 },
          { id: "no-nuts", label: "Omit Pistachio (Nut-Free)", upchargeBdt: 0 },
        ],
      },
    ],
  },
  {
    id: "gr-1",
    name: "Smoked Beef Brisket",
    description: "12-hour oak-smoked brisket, black pepper jus, herb mash.",
    category: "Grills",
    priceBdt: 990,
    imageUrl: "/images/menu/brisket.svg",
    prepMinutes: 16,
    available: true,
    station: "grill",
    course: "main",
    allergenTags: ["Dairy"],
    costBdt: 390,
    modifierGroups: [
      {
        id: "cut",
        name: "Brisket Cut",
        required: true,
        options: [
          { id: "lean", label: "Lean Cut", upchargeBdt: 0 },
          { id: "marbled", label: "Fatty / Marbled Cut", upchargeBdt: 60 },
        ],
      },
      {
        id: "side",
        name: "Add-On",
        required: false,
        options: [
          { id: "extra-jus", label: "Extra Pepper Jus", upchargeBdt: 80 },
        ],
      },
    ],
  },
  {
    id: "gr-2",
    name: "Charcoal Peri-Peri Half Chicken",
    description: "24-hour marinated chicken, blistered cherry tomatoes, garlic butter.",
    category: "Grills",
    priceBdt: 780,
    imageUrl: "/images/menu/peri-chicken.svg",
    prepMinutes: 18,
    available: true,
    station: "grill",
    course: "main",
    allergenTags: ["Dairy"],
    costBdt: 280,
    modifierGroups: [
      {
        id: "peri",
        name: "Spice Level",
        required: true,
        options: [
          { id: "lemon", label: "Lemon & Herb", upchargeBdt: 0 },
          { id: "med", label: "Medium Peri-Peri", upchargeBdt: 0 },
          { id: "fiery", label: "Extra Hot", upchargeBdt: 0 },
        ],
      },
    ],
  },
  {
    id: "mn-1",
    name: "Saffron Mutton Biryani",
    description: "Aged basmati, slow-braised mutton, caramelized onions, raita.",
    category: "Mains",
    priceBdt: 860,
    imageUrl: "/images/menu/mutton-biryani.svg",
    prepMinutes: 14,
    available: true,
    station: "mains",
    course: "main",
    allergenTags: ["Dairy"],
    costBdt: 340,
    modifierGroups: [
      {
        id: "egg",
        name: "Extras",
        required: false,
        options: [
          { id: "boiled-egg", label: "Add Masala Egg", upchargeBdt: 60 },
          { id: "extra-raita", label: "Extra Mint Raita", upchargeBdt: 50 },
        ],
      },
    ],
  },
  {
    id: "mn-2",
    name: "Truffle Garlic Naan",
    description: "Tandoor-baked flatbread brushed with roasted garlic & truffle oil.",
    category: "Mains",
    priceBdt: 260,
    imageUrl: "/images/menu/garlic-naan.jpg",
    prepMinutes: 6,
    available: true,
    isVeg: true,
    spiceLevel: "mild",
    station: "mains",
    course: "starter",
    allergenTags: ["Gluten", "Dairy"],
    costBdt: 75,
    modifierGroups: [],
  },
  {
    id: "mn-3",
    name: "Pan-Seared Sea Bass",
    description: "Crispy skin sea bass, lemon caper emulsion, wilted greens.",
    category: "Mains",
    priceBdt: 1120,
    imageUrl: "/images/menu/seabass.svg",
    prepMinutes: 15,
    available: true,
    station: "grill",
    course: "main",
    allergenTags: ["Fish", "Dairy"],
    costBdt: 460,
    modifierGroups: [],
  },
  {
    id: "bv-1",
    name: "Saffron Mint Cooler",
    description: "Crushed garden mint, saffron syrup, sparkling lime.",
    category: "Beverages",
    priceBdt: 300,
    promoPriceBdt: 240,
    imageUrl: "/images/menu/mint-cooler.svg",
    prepMinutes: 3,
    available: true,
    isVeg: true,
    spiceLevel: "mild",
    station: "bar_well",
    course: "beverage",
    allergenTags: [],
    costBdt: 65,
    modifierGroups: [
      {
        id: "ice",
        name: "Ice Preference",
        required: false,
        options: [
          { id: "less-ice", label: "Less Ice", upchargeBdt: 0 },
          { id: "sugar-free", label: "Light Sugar", upchargeBdt: 0 },
        ],
      },
    ],
  },
  {
    id: "bv-2",
    name: "Spiced Cold Brew Tonic",
    description: "Single-origin cold brew, cardamom tonic, orange peel.",
    category: "Beverages",
    priceBdt: 340,
    imageUrl: "/images/menu/cold-brew.svg",
    prepMinutes: 3,
    available: true,
    station: "bar_well",
    course: "beverage",
    allergenTags: [],
    costBdt: 80,
    modifierGroups: [],
  },
  {
    id: "ds-1",
    name: "Burnt Basque Cheesecake",
    description: "Caramelized crust, vanilla bean center, berry compote.",
    category: "Desserts",
    priceBdt: 490,
    imageUrl: "/images/menu/cheesecake.svg",
    prepMinutes: 5,
    available: true,
    isVeg: true,
    spiceLevel: "mild",
    station: "dessert",
    course: "dessert",
    allergenTags: ["Dairy", "Eggs", "Gluten"],
    costBdt: 150,
    modifierGroups: [],
  },
];

export const INITIAL_INGREDIENTS: IngredientItem[] = [
  { id: "ing-calamari", name: "Fresh Squid Rings", unit: "portions", stockQty: 30, lowStockThreshold: 5, is86d: false },
  { id: "ing-brisket", name: "Oak-Smoked Brisket", unit: "portions", stockQty: 24, lowStockThreshold: 4, is86d: false },
  { id: "ing-seabass", name: "Sea Bass Fillet", unit: "portions", stockQty: 18, lowStockThreshold: 3, is86d: false },
  { id: "ing-mutton", name: "Braised Mutton Cut", unit: "portions", stockQty: 28, lowStockThreshold: 5, is86d: false },
  { id: "ing-halloumi", name: "Cyprus Halloumi", unit: "portions", stockQty: 22, lowStockThreshold: 4, is86d: false },
];

export const INITIAL_RECIPE_BOM: RecipeBomEntry[] = [
  { menuItemId: "st-1", ingredientId: "ing-calamari", qtyPerServing: 1 },
  { menuItemId: "gr-1", ingredientId: "ing-brisket", qtyPerServing: 1 },
  { menuItemId: "mn-3", ingredientId: "ing-seabass", qtyPerServing: 1 },
  { menuItemId: "mn-1", ingredientId: "ing-mutton", qtyPerServing: 1 },
  { menuItemId: "st-2", ingredientId: "ing-halloumi", qtyPerServing: 1 },
];

export const INITIAL_STAFF_USERS: StaffUser[] = [
  { id: "11111111-1111-4111-8111-111111111101", name: "Karim", role: "waiter", pinCode: "1111", station: null, active: true },
  { id: "11111111-1111-4111-8111-111111111102", name: "Nadia", role: "host", pinCode: "2222", station: null, active: true },
  { id: "11111111-1111-4111-8111-111111111103", name: "Rafi", role: "runner", pinCode: "3333", station: null, active: true },
  { id: "11111111-1111-4111-8111-111111111104", name: "Chef Tariq", role: "cook", pinCode: "4444", station: "grill", active: true },
  { id: "11111111-1111-4111-8111-111111111105", name: "Chef Imran", role: "expo", pinCode: "5555", station: "expo", active: true },
  { id: "11111111-1111-4111-8111-111111111106", name: "Farhana", role: "cashier", pinCode: "6666", station: null, active: true },
  { id: "11111111-1111-4111-8111-111111111107", name: "Owner Syed", role: "owner", pinCode: "9999", station: null, active: true },
  { id: "11111111-1111-4111-8111-111111111108", name: "Auditor Zara", role: "auditor", pinCode: "8888", station: null, active: true },
];

export const INITIAL_STATE: PlateBeamState = {
  settings: DEFAULT_SETTINGS,
  tables: INITIAL_TABLES,
  sessions: [],
  groupCart: [],
  daypartSchedules: INITIAL_DAYPARTS,
  menuItems: MENU_ITEMS,
  ingredients: INITIAL_INGREDIENTS,
  recipeBom: INITIAL_RECIPE_BOM,
  orders: [],
  waiterCalls: [],
  payments: [],
  posTerminals: INITIAL_POS_TERMINALS,
  notifications: [],
  staffUsers: INITIAL_STAFF_USERS,
  cashDrawers: [],
  cashMovements: [],
  zReports: [],
  auditLogs: [],
  guestReviews: [],
};

const BDT_PER_USD = 120;

export function formatMoney(amountBdt: number, currency: CurrencyCode): string {
  if (currency === "USD") {
    const usd = amountBdt / BDT_PER_USD;
    return `$${usd.toFixed(2)}`;
  }
  return `৳${Math.round(amountBdt).toLocaleString("en-US")}`;
}

export function calculateBillBreakdown(
  subtotalBdt: number,
  settings: RestaurantSettings,
  discountBdt = 0,
  tipBdt = 0
) {
  const discountedSubtotal = Math.max(0, subtotalBdt - discountBdt);
  const vatBdt = Math.round((discountedSubtotal * settings.vatPct) / 100);
  const serviceChargeBdt = Math.round(
    (discountedSubtotal * settings.serviceChargePct) / 100
  );
  const totalBdt = Math.max(
    0,
    discountedSubtotal + vatBdt + serviceChargeBdt + tipBdt
  );
  return {
    subtotalBdt,
    discountBdt,
    vatBdt,
    serviceChargeBdt,
    tipBdt,
    totalBdt,
  };
}
