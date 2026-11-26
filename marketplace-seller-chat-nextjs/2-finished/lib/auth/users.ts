// Demo accounts. A real marketplace loads users from its own database.
// Sellers match the sellerId values in lib/market/products.ts.
export type DemoUser = {
  id: string;
  name: string;
  role: "buyer" | "seller";
};

export const DEMO_USERS: DemoUser[] = [
  { id: "buyer-alex", name: "Alex", role: "buyer" },
  { id: "buyer-sam", name: "Sam", role: "buyer" },
  { id: "seller-mina", name: "Mina", role: "seller" },
  { id: "seller-joon", name: "Joon", role: "seller" },
];

export function getDemoUser(id: string): DemoUser | undefined {
  return DEMO_USERS.find((user) => user.id === id);
}
