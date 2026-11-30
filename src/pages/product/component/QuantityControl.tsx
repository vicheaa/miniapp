import { useEffect, useState } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { quantityStep, useOrderDraftStore } from '../../../store/orderDraftStore';
import type { Product } from '../../../types/product';
import { productName } from '../catalog';
import Icon from './Icon';

export default function QuantityControl({ product }: { product: Product }) {
  const { t, language } = useTranslation();
  const quantity = useOrderDraftStore((state) => state.items[product.id]?.quantity ?? 0);
  const setQuantity = useOrderDraftStore((state) => state.setQuantity);
  const isSubmitting = useOrderDraftStore((state) => state.isSubmitting);
  const [quantityInput, setQuantityInput] = useState<string | null>(null);
  useEffect(() => { setQuantityInput(null); }, [quantity]);

  const name = productName(product, language);
  const step = quantityStep(product.qty_step);
  if (quantity === 0) {
    return (
      <button type="button" className="product-add-button" disabled={isSubmitting} aria-label={`${t('products.add')}: ${name}`} onClick={() => {
        if (!setQuantity(product, 1)) setQuantity(product, step);
      }}>
        <span><Icon name="plus" /></span>
      </button>
    );
  }

  return (
    <label className="product-quantity-field" data-keyboard-field>
      <input
        className="product-quantity-input"
        type="number"
        disabled={isSubmitting}
        inputMode="decimal"
        min={0}
        step={step}
        enterKeyHint="done"
        autoComplete="off"
        spellCheck={false}
        aria-label={`${t('products.quantity')}: ${name}`}
        value={quantityInput ?? String(quantity)}
        onChange={(event) => setQuantityInput(event.target.value)}
        onBlur={(event) => {
          if (event.currentTarget.value !== '' && event.currentTarget.validity.valid) {
            setQuantity(product, event.currentTarget.valueAsNumber);
          }
          setQuantityInput(null);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.value = String(quantity);
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}
