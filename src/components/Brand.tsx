import { TentLogo } from './Icons';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand${compact ? ' brand--compact' : ''}`}>
      <span className="brand__mark">
        <TentLogo size={24} />
      </span>
      <div className="brand__text">
        <span className="brand__name">Freecamp</span>
        <span className="brand__tag">Free campsites on public land</span>
      </div>
    </div>
  );
}
