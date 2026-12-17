import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  side?: 'left' | 'right';
  children: ReactNode;
  widthClass?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  side = 'right',
  children,
  widthClass = 'max-w-md',
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const initialX = side === 'right' ? '100%' : '-100%';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink-950/35 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: initialX }}
            animate={{ x: 0 }}
            exit={{ x: initialX }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={`relative z-10 flex h-full w-full ${widthClass} flex-col bg-ivory-100 shadow-drawer ${
              side === 'right' ? 'ml-auto border-l border-sand-200' : 'mr-auto border-r border-sand-200'
            }`}
          >
            <div className="flex items-center justify-between border-b border-sand-200 px-6 py-5">
              <span className="font-serif text-xl tracking-wide text-ink-950">{title}</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="p-1.5 text-ink-700 transition-colors hover:text-ink-950"
              >
                <X className="h-5 w-5 stroke-[1.25]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
