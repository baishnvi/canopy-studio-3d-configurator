import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore } from '../../state/toastStore';

export function Toaster() {
  const items = useToastStore((s) => s.items);
  const remove = useToastStore((s) => s.remove);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {items.map((item) => {
        const Icon = item.kind === 'success' ? CheckCircle2 : item.kind === 'error' ? AlertCircle : Info;
        return (
          <div key={item.id} className={`toast toast--${item.kind}`}>
            <Icon size={17} />
            <span>{item.message}</span>
            <button type="button" onClick={() => remove(item.id)} aria-label="Dismiss notification">
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
