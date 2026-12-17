import { ArrowRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useHomepageStore } from '@/stores/homepageStore';
import { useProductStore } from '@/stores/productStore';

interface AdminMilestoneViewProps {
  title: string;
  subtitle: string;
  milestone: string;
}

export function AdminMilestoneView({ title, subtitle, milestone }: AdminMilestoneViewProps) {
  const { id } = useParams();
  const products = useProductStore((s) => s.products);
  const collections = useProductStore((s) => s.collections);
  const sections = useHomepageStore((s) => s.config.sections);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-sand-200 pb-5">
        <div>
          <p className="editorial-eyebrow">Maison Atelier Console</p>
          <h1 className="mt-1 font-serif text-3xl text-ink-950">
            {title}
            {id ? ` · ${id}` : ''}
          </h1>
          <p className="mt-1 font-sans text-xs text-ink-500">{subtitle}</p>
        </div>
        <Badge variant="gold">{milestone}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border border-sand-200 bg-ivory-50 p-5">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Fragrances in Store
          </p>
          <p className="mt-2 font-serif text-3xl text-ink-950">{products.length}</p>
        </div>
        <div className="border border-sand-200 bg-ivory-50 p-5">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Collections
          </p>
          <p className="mt-2 font-serif text-3xl text-ink-950">{collections.length}</p>
        </div>
        <div className="border border-sand-200 bg-ivory-50 p-5">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Homepage Sections
          </p>
          <p className="mt-2 font-serif text-3xl text-ink-950">
            {sections.filter((s) => s.enabled).length} / {sections.length} Active
          </p>
        </div>
      </div>

      <div className="border border-sand-200 bg-ivory-50 p-6">
        <p className="font-sans text-xs text-ink-700">
          This route and its backing Zustand store + localStorage service are initialized and verified for Milestone 1. Full interactive management tools for this module arrive in its dedicated milestone.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/admin">
            <Button variant="primary" size="sm">
              Dashboard Overview
            </Button>
          </Link>
          <Link to="/admin/products">
            <Button variant="outline" size="sm">
              Products
            </Button>
          </Link>
          <Link to="/admin/homepage">
            <Button variant="outline" size="sm">
              Homepage Studio
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary" size="sm">
              Preview Storefront
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
