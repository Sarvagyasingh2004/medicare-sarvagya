// Type-ahead search over the medicine master (GET /api/medicines?search=).
// Keyboard: arrow keys to move, Enter to pick, Escape to close.
import { useEffect, useId, useRef, useState } from 'react';
import { Pill, Search } from 'lucide-react';
import api, { unwrap } from '../../api/client';
import { formatCurrency } from '../../utils/format';
import { Badge, Spinner } from '../ui';

export default function MedicineSearch({ onPick, excludeIds = [] }) {
  const [text, setText] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const listId = useId();

  // Debounced search
  useEffect(() => {
    if (!text.trim()) {
      setResults([]);
      return undefined;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const data = unwrap(await api.get('/medicines', { params: { search: text.trim(), limit: 8 } }));
        setResults(data.filter((m) => !excludeIds.includes(m.id)));
        setActive(0);
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (m) => {
    onPick(m);
    setText('');
    setResults([]);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (!open || !results.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); pick(results[active]); }
    if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="relative" ref={boxRef}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search medicine to add (e.g. paracetamol)"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
      />
      {loading && <Spinner className="absolute right-3 top-3 size-4" />}

      {open && text.trim() && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {results.length === 0 && !loading && <li className="px-4 py-3 text-sm text-slate-500">No medicines match “{text}”.</li>}
          {results.map((m, i) => (
            <li
              key={m.id}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(m); }}
              className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-sm ${i === active ? 'bg-brand-50' : ''}`}
            >
              <span className="flex items-center gap-2">
                <Pill className="size-4 text-slate-500" aria-hidden />
                <span>
                  <span className="font-medium text-slate-800">{m.name}</span>
                  <span className="ml-2 text-xs text-slate-500">{m.category} · {formatCurrency(m.price)}</span>
                </span>
              </span>
              {m.isExpired ? <Badge tone="red">Expired stock</Badge>
                : m.isOutOfStock ? <Badge tone="red">Out of stock</Badge>
                  : m.isLowStock ? <Badge tone="amber">{m.stock} left</Badge>
                    : <Badge tone="green">In stock</Badge>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
