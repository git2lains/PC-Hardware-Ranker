import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { matchHardware } from '../utils/search';

export interface SelectOption<T> {
  id: string;
  name: string;
  spec?: string;
  badge?: string;
  metaText: string;
  item: T;
}

interface SearchableSelectProps<T> {
  label: string;
  placeholder: string;
  options: SelectOption<T>[];
  selectedId: string;
  onSelect: (id: string) => void;
  maxResults?: number;
}

export function SearchableSelect<T>({
  label,
  placeholder,
  options,
  selectedId,
  onSelect,
  maxResults = 60,
}: SearchableSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === selectedId) ?? null,
    [options, selectedId]
  );

  const filtered = useMemo(() => {
    if (!query.trim()) return options.slice(0, maxResults);
    return options
      .filter((opt) => matchHardware(opt.name, query, opt.spec ?? ''))
      .slice(0, maxResults);
  }, [options, query, maxResults]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2.5 text-left text-sm text-slate-100 transition hover:border-cyan-500/60 focus:border-cyan-400 focus:outline-none"
      >
        <div className="min-w-0 flex-1">
          {selectedOption ? (
            <div className="flex items-center gap-2">
              <span className="truncate font-medium text-slate-100">{selectedOption.name}</span>
              {selectedOption.badge && (
                <span className="shrink-0 rounded-md bg-purple-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-purple-300 ring-1 ring-purple-500/40">
                  {selectedOption.badge}
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-500">{placeholder}</span>
          )}
          {selectedOption && (
            <div className="mt-0.5 truncate text-xs text-slate-400">{selectedOption.metaText}</div>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/60">
          <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入型号关键词，如 7800x3d、i5-12600kf、4070s..."
              className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-500">
                未找到匹配的型号，请尝试简化关键词
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.id === selectedId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelect(opt.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                      isSelected
                        ? 'bg-cyan-500/15 text-cyan-200'
                        : 'text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-medium">{opt.name}</span>
                        {opt.badge && (
                          <span className="shrink-0 rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-slate-400">{opt.metaText}</div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
