import type { ProductPage, StorefrontProduct } from '@mvp/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Gallery } from '../../../../components/product/gallery';
import { ProductInfo } from '../../../../components/product/product-info';
import { ProductCard } from '../../../../components/product-card';
import { api } from '../../../../lib/api';

// The API resolves a Product by slug or id, so old /products/[id] links still land here.
const load = cache(async (slug: string) => (await api<StorefrontProduct>(`/products/${encodeURIComponent(slug)}`)).data);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await load((await params).slug);
  return { title: product ? `${product.name} — Raku` : 'Raku' };
}

export default async function ProductPageRoute({ params }: { params: Promise<{ slug: string }> }) {
  const product = await load((await params).slug);
  if (!product) notFound();

  // Same Line, not this Product, 4 items. One more is asked for in case this Product is among the newest.
  const related = ((await api<ProductPage>(`/products?categorySlug=${product.category.slug}&sort=newest&pageSize=5`)).data?.items ?? [])
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  return (
    <main className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Beranda</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/katalog/${product.category.slug}`}>{product.category.name}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="pdp">
        <Gallery images={product.images} name={product.name} />
        <ProductInfo product={product} />
      </div>

      {related.length > 0 && (
        <section>
          <div className="sec-head">
            <h2>Mungkin kamu suka</h2>
            <Link href={`/katalog/${product.category.slug}`}>
              Lihat {product.category.name} <i className="ti ti-arrow-right" aria-hidden="true" />
            </Link>
          </div>
          <div className="rail">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} label={p.type} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
