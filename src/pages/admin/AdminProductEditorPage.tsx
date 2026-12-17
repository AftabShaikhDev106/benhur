import { ArrowLeft, Sparkles } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ProductEditorForm } from '@/components/admin/ProductEditorForm';
import { Button } from '@/components/common/Button';
import { useProductStore } from '@/stores/productStore';

interface EditorLocationState {
  justCreated?: boolean;
  statusLabel?: string;
}

export function AdminProductEditorPage() {
  const { productId } = useParams<{ productId: string }>();
  const location = useLocation();
  const products = useProductStore((s) => s.products);

  const isEditMode = Boolean(productId);
  const targetProduct = isEditMode
    ? products.find((p) => p.id === productId)
    : undefined;

  const locationState = (location.state as EditorLocationState | null) ?? null;

  if (isEditMode && !targetProduct) {
    return (
      <div className="border border-sand-200 bg-alabaster px-6 py-16 text-center">
        <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
          Record Unavailable
        </p>
        <h1 className="mt-2 font-display text-3xl font-light text-ink-950">
          Fragrance Not Found
        </h1>
        <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
          The requested fragrance ID does not exist in the local catalogue or may have been deleted.
        </p>
        <div className="mt-6">
          <Link to="/admin/products">
            <Button variant="primary" size="md">
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Catalogue
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {locationState?.justCreated && targetProduct && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border border-maison-emerald/35 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-ink-950"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-maison-emerald" />
            <span>
              Created “{targetProduct.name}” ({locationState.statusLabel ?? 'Saved'}).
            </span>
          </div>
          <Link
            to={`/admin/products/${targetProduct.id}`}
            className="font-sans text-[10px] uppercase tracking-editorial text-ink-950 underline"
          >
            Preview Formulation
          </Link>
        </div>
      )}

      <ProductEditorForm
        key={targetProduct?.id ?? 'new-product'}
        mode={isEditMode ? 'edit' : 'create'}
        initialProduct={targetProduct}
      />
    </div>
  );
}
