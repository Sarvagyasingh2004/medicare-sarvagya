import { Plus } from 'lucide-react';

/** MediCare logo. `light` = white text for dark backgrounds. */
export default function Logo({ compact = false, light = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`flex size-9 items-center justify-center rounded-lg ${light ? 'bg-white text-brand-700' : 'bg-brand-700 text-white'} shadow-sm`}>
        <Plus className="size-5" strokeWidth={3} aria-hidden />
      </div>
      {!compact && (
        <div className="leading-tight">
          <p className={`font-semibold ${light ? 'text-white' : 'text-slate-900'}`}>MediCare</p>
          <p className={`text-[11px] ${light ? 'text-brand-100' : 'text-slate-500'}`}>Hospital & Pharmacy</p>
        </div>
      )}
    </div>
  );
}
