import { ArrowLeft } from 'lucide-react';
import { useParams } from '@/lib/navigation';
import { CollectionEditorForm } from '@/components/admin/CollectionEditorForm';
import { ButtonLink } from '@/components/common/ButtonLink';
import { useProductStore } from '@/stores/productStore';


export function AdminCollectionEditorPage() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const collections = useProductStore((s) => s.collections);

  const isEditMode = Boolean(collectionId);
  const targetCollection = isEditMode
    ? collections.find((c) => c.id === collectionId)
    : undefined;


  if (isEditMode && !targetCollection) {
    return (
      <div className="border border-sand-200 bg-alabaster px-6 py-16 text-center">
        <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
          Record Unavailable
        </p>
        <h1 className="mt-2 font-display text-3xl font-light text-ink-950">
          Collection Not Found
        </h1>
        <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
          The requested collection ID does not exist in the local directory or was removed.
        </p>
        <div className="mt-6">
          <ButtonLink to="/admin/collections" variant="primary" size="md">
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Collections
            </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      <CollectionEditorForm
        key={targetCollection?.id ?? 'new-collection'}
        mode={isEditMode ? 'edit' : 'create'}
        initialCollection={targetCollection}
      />
    </div>
  );
}
