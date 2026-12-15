import { Link } from 'react-router';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const s = size === 'sm' ? 'size-8' : 'size-10';
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5" aria-label="DuoPlay home">
      <span className={`relative grid ${s} place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 shadow-lg shadow-violet-900/50 transition group-hover:rotate-6`}>
        <svg viewBox="0 0 32 32" className="size-[70%]" aria-hidden>
          <circle cx="12" cy="16" r="7" fill="none" stroke="white" strokeWidth="3" />
          <circle cx="20" cy="16" r="7" fill="none" stroke="white" strokeOpacity=".75" strokeWidth="3" />
        </svg>
      </span>
      <span className={`font-display font-bold tracking-tight ${size === 'sm' ? 'text-lg' : 'text-xl'}`}>
        Duo<span className="text-gradient">Play</span>
      </span>
    </Link>
  );
}
