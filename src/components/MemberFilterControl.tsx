import type { MemberFilter } from '../types/championship';

interface MemberFilterControlProps {
  value: MemberFilter;
  onChange: (value: MemberFilter) => void;
  counts?: {
    all: number;
    members: number;
    nonMembers: number;
  };
}

export function MemberFilterControl({
  value,
  onChange,
  counts,
}: MemberFilterControlProps) {
  const options: { id: MemberFilter; label: string; shortLabel: string; count?: number }[] = [
    { id: 'all', label: 'Todos', shortLabel: 'Todos', count: counts?.all },
    { id: 'members', label: 'Apenas Sócios', shortLabel: 'Sócios', count: counts?.members },
    { id: 'non_members', label: 'Não Sócios', shortLabel: 'Não Sócios', count: counts?.nonMembers },
  ];

  return (
    <div
      role="group"
      aria-label="Filtrar por vínculo de sócio"
      className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-xl border border-slate-200/80"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`min-h-[34px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1 ${
              active
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="sm:hidden">{opt.shortLabel}</span>
            <span className="hidden sm:inline">{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span className="font-mono tabular-nums text-[10px] sm:text-[11px] text-slate-500">
                ({opt.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
