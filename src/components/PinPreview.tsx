import type { LatLng, Site } from '../types';
import {
  CAMP_SHORT,
  LAND_SHORT,
  directionsUrl,
  distanceMiles,
  formatCoords,
  formatMiles,
} from '../lib/format';
import { CloseIcon, DirectionsIcon, HeartIcon } from './Icons';

interface PinPreviewProps {
  site: Site;
  saved: boolean;
  userLocation: LatLng | null;
  onSave: (site: Site) => void;
  onDetails: (site: Site) => void;
  onClose: () => void;
}

export function PinPreview({ site, saved, userLocation, onSave, onDetails, onClose }: PinPreviewProps) {
  const miles = userLocation ? distanceMiles(userLocation, { lat: site.lat, lng: site.lng }) : null;
  const isCustom = Boolean(site.custom);

  return (
    <aside className="pin-preview" role="dialog" aria-label={`${site.name} quick actions`}>
      <button type="button" className="pin-preview__close" onClick={onClose} aria-label="Close preview">
        <CloseIcon size={17} />
      </button>
      <div className="pin-preview__title">
        <span className="pin-preview__dot" aria-hidden="true" />
        <strong>{site.name}</strong>
      </div>
      <p className="pin-preview__meta">
        {isCustom ? 'Your pin' : `${LAND_SHORT[site.landType]} · ${CAMP_SHORT[site.campType]}`}
        {miles !== null ? ` · ${formatMiles(miles)} away` : ' · Save site'}
      </p>
      <p className="pin-preview__coords">{formatCoords(site.lat, site.lng, 4)}</p>
      <div className="pin-preview__actions">
        <a className="btn btn--primary" href={directionsUrl(site)} target="_blank" rel="noopener noreferrer">
          <DirectionsIcon size={17} />
          Directions
        </a>
        <button
          type="button"
          className={`btn btn--secondary${saved ? ' pin-preview__saved' : ''}`}
          onClick={() => onSave(site)}
          aria-pressed={saved}
        >
          <HeartIcon size={17} filled={saved} />
          {saved ? 'Saved' : 'Save'}
        </button>
        <button type="button" className="btn btn--secondary" onClick={() => onDetails(site)}>
          Details
        </button>
      </div>
    </aside>
  );
}
