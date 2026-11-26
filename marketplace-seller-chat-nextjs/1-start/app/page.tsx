import Link from "next/link";

import { formatPrice, PRODUCTS } from "@/lib/market/products";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Marketplace</h1>
      <p className="mt-1 text-zinc-600">Pick an item.</p>

      <ul aria-label="Products" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PRODUCTS.map((product) => (
          <li key={product.id}>
            <Link
              href={`/products/${product.id}`}
              className="block rounded-xl border border-zinc-200 bg-white p-4 hover:shadow-md"
            >
              <div aria-hidden="true" className="flex aspect-square items-center justify-center rounded-lg bg-zinc-100 text-6xl">
                {product.emoji}
              </div>
              <h2 className="mt-3 font-medium">{product.title}</h2>
              <p className="text-sm text-zinc-600">{formatPrice(product.priceCents)}</p>
              <p className="text-xs text-zinc-500">Sold by {product.sellerName}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
