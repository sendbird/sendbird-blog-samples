import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ProductChatAction } from "@/components/chat/ProductChatAction";
import { formatPrice, getProduct, PRODUCTS } from "@/lib/market/products";

// Every known product is prerendered; any other id renders the not-found page.
// (`dynamicParams = false` is not available with cacheComponents.)
export function generateStaticParams() {
  return PRODUCTS.map((product) => ({ id: product.id }));
}

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <Link href="/" className="text-sm text-emerald-700 hover:underline">
        ← All products
      </Link>
      {/* `params` is URL data: reading it inside Suspense keeps navigation instant. */}
      <Suspense fallback={<p className="mt-4 text-zinc-500">Loading…</p>}>
        <ProductDetail params={params} />
      </Suspense>
    </main>
  );
}

async function ProductDetail({ params }: { params: PageProps<"/products/[id]">["params"] }) {
  const { id } = await params;
  const product = getProduct(id);
  if (!product) notFound();

  return (
    <div className="mt-4 grid gap-8 md:grid-cols-2">
      <div aria-hidden="true" className="flex aspect-square items-center justify-center rounded-xl bg-zinc-100 text-9xl">
        {product.emoji}
      </div>
      <div>
        <h1 className="text-2xl font-semibold">{product.title}</h1>
        <p className="mt-1 text-xl">{formatPrice(product.priceCents)}</p>
        <p className="mt-4 text-zinc-700">{product.description}</p>
        <p className="mt-4 text-sm text-zinc-500">
          Sold by {product.sellerName} (user ID <code>{product.sellerId}</code>)
        </p>
        {/* The chat action depends on who is signed in: it renders per request. */}
        <Suspense fallback={<div className="mt-6 h-10" />}>
          <ProductChatAction productId={product.id} sellerId={product.sellerId} />
        </Suspense>
      </div>
    </div>
  );
}
