import type { LatLng, Site } from '../types';
import {
  CAMP_SHORT,
  LAND_COLORS,
  LAND_SHORT,
  distanceMiles,
  formatCoords,
  formatElevation,
  formatMiles,
} from '../lib/format';
import { HeartIcon, MapPinIcon } from './Icons';

interface SiteCardProps {
  site: Site;
  selected: boolean;
  saved: boolean;
  userLocation: LatLng | null;
  onOpen: (site: Site) => void;
  onToggleSave: (site: Site) => void;
}

export function SiteCard({ site, selected, saved, userLocation, onOpen, onToggleSave }: SiteCardProps) {
  const miles = userLocation ? distanceMiles(userLocation, { lat: site.lat, lng: site.lng }) : null;
  const isUnnamed = site.name.startsWith('Unnamed ');
  const isCustom = Boolean(site.custom);

  return (
    <article className={`site-card${selected ? ' site-card--selected' : ''}`}>
      <button type="button" className="site-card__main" onClick={() => onOpen(site)}>
        <span className="site-card__title-row">
          <span
            className="site-card__land-dot"
            style={{ background: isCustom ? '#b45309' : LAND_COLORS[site.landType] }}
          />
          <span className="site-card__name">{site.name}</span>
        </span>
        <span className="site-card__badges">
          {isCustom ? (
            <>
              <span className="mini-badge">Your pin</span>
              <span className="mini-badge mini-badge--plain">
                {site.description ? 'Has notes' : 'No notes'}
              </span>
            </>
          ) : (
            <>
              <span className="mini-badge">{LAND_SHORT[site.landType]}</span>
              <span className="mini-badge mini-badge--plain">{CAMP_SHORT[site.campType]}</span>
              <span className={`mini-badge ${site.feeStatus === 'free' ? 'mini-badge--free' : 'mini-badge--muted'}`}>
                {site.feeStatus === 'free' ? 'Free listed' : 'Fee not listed'}
              </span>
            </>
          )}
        </span>
        <span className="site-card__meta">
          <MapPinIcon size={14} />
          {isUnnamed ? formatCoords(site.lat, site.lng, 3) : formatCoords(site.lat, site.lng, 3)}
          {miles !== null && <span className="site-card__distance"> · {formatMiles(miles)}</span>}
          {typeof site.elevationFt === 'number' && (
            <span className="site-card__distance"> · {formatElevation(site.elevationFt)}</span>
          )}
        </span>
      </button>
      <button
        type="button"
        className={`save-icon-btn${saved ? ' save-icon-btn--active' : ''}`}
        onClick={() => onToggleSave(site)}
        aria-label={saved ? `Remove ${site.name} from saved sites` : `Save ${site.name}`}
        aria-pressed={saved}
        title={saved ? 'Remove from saved' : 'Save site'}
      >
        <HeartIcon size={20} filled={saved} />
      </button>
    </article>
  );
}
