// Mock catalog. A real marketplace loads this from its own database.
// sellerId is the seller's user ID in this marketplace.
export type Product = {
  id: string;
  title: string;
  priceCents: number;
  description: string;
  emoji: string;
  sellerId: string;
  sellerName: string;
};

export const PRODUCTS: Product[] = [
  {
    id: "film-camera",
    title: "Vintage film camera",
    priceCents: 18000,
    description: "35mm rangefinder in working condition. Light meter tested, new light seals.",
    emoji: "📷",
    sellerId: "seller-mina",
    sellerName: "Mina",
  },
  {
    id: "mechanical-keyboard",
    title: "Mechanical keyboard",
    priceCents: 9500,
    description: "Tenkeyless, tactile switches, PBT keycaps. Used for six months.",
    emoji: "⌨️",
    sellerId: "seller-joon",
    sellerName: "Joon",
  },
  {
    id: "leather-backpack",
    title: "Leather backpack",
    priceCents: 12000,
    description: "Full-grain leather, fits a 15-inch laptop. Minor scuffs on the bottom.",
    emoji: "🎒",
    sellerId: "seller-mina",
    sellerName: "Mina",
  },
  {
    id: "road-bike",
    title: "Road bike",
    priceCents: 64000,
    description: "54 cm aluminium frame, 2x11 gearing. Serviced last month.",
    emoji: "🚲",
    sellerId: "seller-joon",
    sellerName: "Joon",
  },
];

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id);
}

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}
