import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, Shield } from 'lucide-react';
import {
  PROTECTED_SERVICES_INFO,
  SERVICE_CATEGORY_LABELS,
  ServiceCategory,
  WINDOWS_SERVICES,
} from '../data/optimizationData';

interface ServicesPanelProps {
  selectedServices: string[];
  onToggleService: (name: string) => void;
  onBulkSelect: (names: string[]) => void;
}

type CategoryFilter = 'all' | ServiceCategory;

export function ServicesPanel({
  selectedServices,
  onToggleService,
  onBulkSelect,
}: ServicesPanelProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [showProtected, setShowProtected] = useState(false);

  const selectedSet = useMemo(
    () => new Set(selectedServices),
    [selectedServices]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WINDOWS_SERVICES.filter((svc) => {
      if (filter !== 'all' && svc.category !== filter) return false;
      if (!q) return true;
      return (
        svc.name.toLowerCase().includes(q) ||
        svc.displayName.toLowerCase().includes(q) ||
        svc.impact.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const handleSelectSafe = () => {
    onBulkSelect(
      WINDOWS_SERVICES.filter((s) => s.safety === 'seguro').map((s) => s.name)
    );
  };

  const handleClear = () => {
    onBulkSelect([]);
  };

  const handleSelectAll = () => {
    onBulkSelect(WINDOWS_SERVICES.map((s) => s.name));
  };

  return (
    <section id="servicos" className="scroll-mt-24 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#F1F5F9]">
            Serviços do Windows pausados durante o teste
          </h2>
          <p className="text-sm text-[#94A3B8]">
            O script só pausa serviços que estavam ativos antes e religa todos
            ao encerrar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <button
            type="button"
            onClick={handleSelectSafe}
            className="text-[#34D399] transition-colors hover:text-[#6EE7B7] cursor-pointer whitespace-nowrap"
          >
            Só seguros
          </button>
          <span className="text-[#334155]" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-[#CBD5E1] transition-colors hover:text-white cursor-pointer whitespace-nowrap"
          >
            Todos
          </button>
          <span className="text-[#334155]" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={handleClear}
            className="text-[#94A3B8] transition-colors hover:text-[#E2E8F0] cursor-pointer whitespace-nowrap"
          >
            Nenhum
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'all'
                ? 'bg-[#1E293B] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#E2E8F0]'
            }`}
          >
            Todos
          </button>
          {(Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[]).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === cat
                    ? 'bg-[#1E293B] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {SERVICE_CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>

        <div className="relative w-full sm:w-56 shrink-0">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar serviço..."
            className="w-full rounded-lg border border-[#242D3C] bg-[#0C0F14] py-2 pl-8 pr-3 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
          />
        </div>
      </div>

      {/* Dense clean table */}
      <div className="overflow-hidden rounded-xl border border-[#1E2530] bg-[#12161E]">
        <div className="divide-y divide-[#1C2330]">
          {filtered.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#8A99AE]">
              Nenhum serviço encontrado para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((svc) => {
              const checked = selectedSet.has(svc.name);
              return (
                <label
                  key={svc.name}
                  className="flex cursor-pointer items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#171D28]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleService(svc.name)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-[#334155] bg-[#0C0F14] accent-[#10B981]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-medium text-[#EDF2F7]">
                          {svc.displayName}
                        </span>
                        <span className="font-mono text-xs text-[#64748B]">
                          {svc.name}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-[#94A3B8] tabular-nums shrink-0">
                        ~{svc.ramEstimateMb[0]}–{svc.ramEstimateMb[1]} MB
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#8A99AE]">
                      <span
                        className={
                          svc.safety === 'seguro'
                            ? 'text-[#34D399]'
                            : 'text-[#F59E0B]'
                        }
                      >
                        {svc.safety === 'seguro' ? 'Seguro' : 'Opcional'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{svc.impact}</span>
                      <span aria-hidden="true">·</span>
                      <span>{svc.note}</span>
                    </div>
                  </div>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* Expandable transparency list of never-touched critical services */}
      <div className="border-t border-[#1E2530] pt-4">
        <button
          type="button"
          onClick={() => setShowProtected((v) => !v)}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] cursor-pointer"
        >
          <Shield className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
          <span>
            Ver o que o script nunca toca ({PROTECTED_SERVICES_INFO.length}{' '}
            grupos protegidos)
          </span>
          {showProtected ? (
            <ChevronUp className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
          )}
        </button>

        {showProtected && (
          <div className="mt-4 grid gap-x-8 gap-y-3 border-t border-[#1E2530] pt-4 sm:grid-cols-2">
            {PROTECTED_SERVICES_INFO.map((item) => (
              <div key={item.name} className="space-y-0.5">
                <div className="font-mono text-xs font-medium text-[#E2E8F0]">
                  {item.name}
                </div>
                <p className="text-xs leading-relaxed text-[#8A99AE]">
                  {item.reason}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
