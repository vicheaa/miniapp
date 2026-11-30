import { useTranslation } from '../../../hooks/useTranslation';
import type { Product } from '../../../types/product';
import { productName } from '../catalog';
import ProductImage from './ProductImage';
import QuantityControl from './QuantityControl';

export default function ProductCard({ product }: { product: Product }) {
  const { language } = useTranslation();
  const name = productName(product, language);
  return (
    <article className="product-card">
      <ProductImage product={product} />
      <h3 className="product-name">{name}</h3>
      <div className="product-card-actions">
        <QuantityControl product={product} />
      </div>
    </article>
  );
}
