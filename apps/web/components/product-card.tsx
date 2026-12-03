import type { ProductSummary } from '@mvp/shared';
import Link from 'next/link';
import { formatIdr } from '../lib/format';

// One link: photo (the API image, else a Mist block), a small label (the Line or the type), name and price.
export function ProductCard({ product, label, hidden }: { product: ProductSummary; label: string; hidden?: boolean }) {
  return (
    <Link className={`card${product.inStock ? '' : ' is-soldout'}`} href={`/produk/${product.slug}`} hidden={hidden}>
      <div className="photo">{product.image ? <img src={product.image} alt="" loading="lazy" /> : 'foto 4:5'}</div>
      <div className="meta">{label}</div>
      <div className="name">{product.name}</div>
      <div className="price">{formatIdr(product.fromPrice)}</div>
      {!product.inStock && <div className="caption">Habis</div>}
    </Link>
  );
}
