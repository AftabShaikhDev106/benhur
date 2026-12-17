import { ArrowLeft, Sparkles } from 'lucide-react';
import { Link, useLocation, useParams } from '@/lib/navigation';
import { CollectionEditorForm } from '@/components/admin/CollectionEditorForm';
import { Button } from '@/components/common/Button';
import { useProductStore } from '@/stores/productStore';

interface EditorLocationState {
  justCreated?: boolean;
  statusLabel?: string;
}

export function AdminCollectionEditorPage() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const location = useLocation();
  const collections = useProductStore((s) => s.collections);

  const isEditMode = Boolean(collectionId);
  const targetCollection = isEditMode
    ? collections.find((c) => c.id === collectionId)
    : undefined;

  const locationState = (location.state as EditorLocationState | null) ?? null;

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
          <Link to="/admin/collections">
            <Button variant="primary" size="md">
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Collections
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {locationState?.justCreated && targetCollection && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border border-maison-emerald/35 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-ink-950"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-maison-emerald" />
            <span>
              Created collection “{targetCollection.name}” ({locationState.statusLabel ?? 'Saved'}).
            </span>
          </div>
          <Link
            to={`/admin/collections/${targetCollection.id}`}
            className="font-sans text-[10px] uppercase tracking-editorial text-ink-950 underline"
          >
            Preview Collection
          </Link>
        </div>
      )}

      <CollectionEditorForm
        key={targetCollection?.id ?? 'new-collection'}
        mode={isEditMode ? 'edit' : 'create'}
        initialCollection={targetCollection}
      />
    </div>
  );
}
