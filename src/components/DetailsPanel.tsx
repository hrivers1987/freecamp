import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Site } from '../types';
import {
  CAMP_SHORT,
  LAND_COLORS,
  LAND_SHORT,
  directionsUrl,
  formatCoords,
  formatElevation,
  formatFetchedDate,
  hostname,
  sourceLabel,
} from '../lib/format';
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DirectionsIcon,
  ExternalIcon,
  HeartIcon,
  InfoIcon,
} from './Icons';
import { findStateForPoint } from '../lib/states';
import { useStatesReady } from '../lib/useStatesReady';

interface DetailsPanelProps {
  site: Site;
  saved: boolean;
  inert?: boolean;
  onClose: () => void;
  onToggleSave: (site: Site) => void;
  onDeletePin?: (site: Site) => void;
  onEditPin?: (site: Site) => void;
  onOpenStateRules: (code: string) => void;
}

function fallbackCopy(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

function ExternalLink({
  href,
  children,
  className = 'link-btn',
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  if (!href) return null;
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer">
      <span>{children}</span>
      <ExternalIcon size={15} />
    </a>
  );
}

export function DetailsPanel({ site, saved, inert = false, onClose, onToggleSave, onDeletePin, onEditPin, onOpenStateRules }: DetailsPanelProps) {
  const [copied, setCopied] = useState(false);
  const isCustom = Boolean(site.custom);
  const copyTimerRef = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // A pin form can be open over these details. Escape should close only the form.
      if (document.querySelector('.pin-form-backdrop')) return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    setCopied(false);
  }, [site.id]);

  const coordinatesText = `${site.lat.toFixed(6)}, ${site.lng.toFixed(6)}`;
  const statesReady = useStatesReady(true);
  const stateInfo = useMemo(
    () => (statesReady ? findStateForPoint(site.lat, site.lng) : null),
    [statesReady, site.lat, site.lng],
  );
  const displayOfficial = site.officialUrl || site.websiteUrl;
  const websiteIsOfficial = Boolean(site.officialUrl);
  const officialLabel = websiteIsOfficial ? 'Official agency page' : 'Website listed in source';
  const officialNote = site.officialUrl
          ? site.sources.some((source) => ['usfs', 'blm', 'fed', 'az'].includes(source.id))
      ? 'Published by the managing agency.'
      : ''
    : 'This link comes from OpenStreetMap. It is not confirmed as an official page.';

  async function copyCoordinates() {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(coordinatesText);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) ok = fallbackCopy(coordinatesText);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <aside
      className="details-panel"
      role="dialog"
      aria-modal="true"
      aria-label={`${site.name} details`}
      aria-hidden={inert || undefined}
      inert={inert || undefined}
    >
      <header className="details-head">
        <button ref={closeRef} type="button" className="details-close" onClick={onClose} aria-label="Close campsite details">
          <CloseIcon size={21} />
          <span>Close</span>
        </button>
        <button
          type="button"
          className={`details-save${saved ? ' details-save--active' : ''}`}
          onClick={() => onToggleSave(site)}
          aria-pressed={saved}
        >
          <HeartIcon size={19} filled={saved} />
          <span>{saved ? 'Saved' : 'Save site'}</span>
        </button>
      </header>

      <div className="details-scroll">
        <div className="details-hero">
          <div className="details-badges">
            {isCustom ? (
              <>
                <span className="land-badge" style={{ '--badge-color': '#b45309' } as CSSProperties}>
                  <span className="land-badge__dot" />
                  Your pin
                </span>
                <span className="mini-badge mini-badge--plain">Saved on this device</span>
              </>
            ) : (
              <>
                <span
                  className="land-badge"
                  style={{ '--badge-color': LAND_COLORS[site.landType] } as CSSProperties}
                >
                  <span className="land-badge__dot" />
                  {LAND_SHORT[site.landType]}
                </span>
                <span className="mini-badge mini-badge--plain">{CAMP_SHORT[site.campType]}</span>
                <span className={`mini-badge ${site.feeStatus === 'free' ? 'mini-badge--free' : 'mini-badge--muted'}`}>
                  {site.feeStatus === 'free' ? 'Free listed' : 'Fee not listed'}
                </span>
              </>
            )}
          </div>
          <h1>{site.name}</h1>
          <p className="details-agency">{isCustom ? 'Campsite pinned by you' : site.agency}</p>
        </div>

        <div className="details-actions">
          <a
            className="btn btn--primary btn--grow"
            href={directionsUrl(site)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <DirectionsIcon size={19} />
            Directions
          </a>
          <button type="button" className="btn btn--secondary" onClick={copyCoordinates}>
            {copied ? <CheckIcon size={18} /> : <CopyIcon size={18} />}
            {copied ? 'Copied' : 'Copy coordinates'}
          </button>
        </div>

        <section className="detail-section" aria-labelledby="facts-heading">
          <h2 id="facts-heading">Site facts</h2>
          <dl className="facts">
            <div className="fact">
              <dt>Managing agency</dt>
              <dd>{isCustom ? 'Added by you' : site.agency}</dd>
            </div>
            <div className="fact">
              <dt>Land type</dt>
              <dd>{isCustom ? 'Not checked' : LAND_SHORT[site.landType]}</dd>
            </div>
            <div className="fact">
              <dt>Camp type</dt>
              <dd>{isCustom ? 'Your pin' : site.campLabel}</dd>
            </div>
            {stateInfo && (
              <div className="fact">
                <dt>State</dt>
                <dd>{stateInfo.name}</dd>
              </div>
            )}
            <div className="fact">
              <dt>Fee</dt>
              <dd>{isCustom ? 'Not listed' : site.feeText}</dd>
            </div>
            {typeof site.elevationFt === 'number' && (
              <div className="fact">
                <dt>Elevation</dt>
                <dd>{formatElevation(site.elevationFt)}</dd>
              </div>
            )}
            <div className="fact">
              <dt>Coordinates</dt>
              <dd className="fact__coords">{formatCoords(site.lat, site.lng, 5)}</dd>
            </div>
          </dl>
          {!isCustom && site.landType === 'unknown' && (
            <p className="inline-note">
              The source does not list a land manager for this site. Check who manages the land before you camp.
            </p>
          )}
        </section>

        {stateInfo && (
          <section className="detail-section state-callout" aria-labelledby="state-rules-heading">
            <div className="state-callout__head">
              <h2 id="state-rules-heading">{stateInfo.name} state rules</h2>
              <span className="state-callout__tag">State-managed land</span>
            </div>
            <dl className="facts">
              <div className="fact">
                <dt>Camping on state land</dt>
                <dd>{stateInfo.rule.freeCamping}</dd>
              </div>
              <div className="fact">
                <dt>Permit</dt>
                <dd>{stateInfo.rule.permits}</dd>
              </div>
              <div className="fact">
                <dt>Stay limit</dt>
                <dd>{stateInfo.rule.stayLimit}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="state-callout__button"
              onClick={() => onOpenStateRules(stateInfo.code)}
            >
              Read {stateInfo.name} rules and official source
            </button>
            <p className="inline-note">
              These rules cover land managed by the state, not automatically this site. State is estimated from the
              site coordinates.
            </p>
          </section>
        )}

        {site.description && (
          <section className="detail-section" aria-labelledby="about-heading">
            <h2 id="about-heading">About this site</h2>
            <p className="detail-text detail-text--preline">{site.description}</p>
          </section>
        )}

        {site.accessNotes.length > 0 && (
          <section className="detail-section" aria-labelledby="access-heading">
            <h2 id="access-heading">Access &amp; drive notes</h2>
            <ul className="note-list">
              {site.accessNotes.map((note, index) => (
                <li key={`${index}-${note.slice(0, 24)}`}>
                  <span className="detail-text detail-text--preline">{note}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {site.amenities.length > 0 && (
          <section className="detail-section" aria-labelledby="amenities-heading">
            <h2 id="amenities-heading">Amenities &amp; facilities</h2>
            <ul className="amenity-list">
              {site.amenities.map((amenity, index) => (
                <li key={`${index}-${amenity.slice(0, 24)}`}>
                  <span className="amenity-dot" />
                  <span>{amenity}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {site.restrictions.length > 0 && (
          <section className="detail-section" aria-labelledby="rules-heading">
            <h2 id="rules-heading">Rules &amp; restrictions</h2>
            {site.restrictions.map((rule, index) => (
              <p className="detail-text detail-text--preline" key={`${index}-${rule.slice(0, 24)}`}>
                {rule}
              </p>
            ))}
          </section>
        )}

        {displayOfficial && (
          <section className="detail-section" aria-labelledby="official-heading">
            <h2 id="official-heading">{websiteIsOfficial ? 'Official page' : 'Website'}</h2>
            <ExternalLink href={displayOfficial}>{officialLabel}</ExternalLink>
            <p className="inline-note">
              {hostname(displayOfficial)}
              {officialNote ? ` · ${officialNote}` : ''}
            </p>
          </section>
        )}

        {isCustom ? (
          <section className="detail-section source-section" aria-labelledby="source-heading">
            <h2 id="source-heading">Your pin</h2>
            <p className="inline-note">
              You added this pin on this device. Freecamp has not checked this spot. Check who manages the land and
              whether camping is allowed before you go.
            </p>
            <div className="pin-actions">
              {onEditPin && (
                <button type="button" className="btn btn--secondary" onClick={() => onEditPin(site)}>
                  Edit pin
                </button>
              )}
              {onDeletePin && (
                <button type="button" className="btn btn--secondary pin-delete-btn" onClick={() => onDeletePin(site)}>
                  Remove pin
                </button>
              )}
            </div>
            <p className="inline-note">Tip: you can also drag your pin on the map to move it.</p>
          </section>
        ) : (
          <section className="detail-section source-section" aria-labelledby="source-heading">
            <h2 id="source-heading">Data source</h2>
            <ul className="source-list">
              {site.sources.map((source) => (
                <li key={`${source.id}-${source.recordId}`}>
                  <ExternalLink href={source.url}>{sourceLabel(source)}</ExternalLink>
                </li>
              ))}
            </ul>
            {site.sources.length === 0 && <p className="inline-note">Source record not stored for this site.</p>}
            {site.sources.length > 1 && (
              <p className="inline-note">This site appears in more than one source. Details are combined.</p>
            )}
            <p className="source-date">
              Fetched {formatFetchedDate(site.fetchedAt)}. Details are copied from the source. Fields the source did
              not list are marked as not listed.
            </p>
          </section>
        )}

        <div className="reminder reminder--detail">
          <InfoIcon size={19} />
          <p>
            <strong>Before you go:</strong> data can be incomplete or out of date. Check current fees, land
            rules, closures, road conditions, and fire bans. A pin does not guarantee that camping is allowed.
          </p>
        </div>
      </div>
    </aside>
  );
}
