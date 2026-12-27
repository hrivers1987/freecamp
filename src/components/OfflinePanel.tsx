import { useEffect, useRef, useState } from 'react';
import type { BBox, MapLayer, Site } from '../types';
import { LAYER_LABELS } from '../lib/mapLayers';
import {
  type OfflinePack,
  clearOfflineSites,
  deleteOrphanTiles,
  deletePackTiles,
  downloadPackTiles,
  estimatePackMegabytes,
  formatPackDate,
  loadPacks,
  planOfflinePack,
  removeOfflineSites,
  saveOfflineSites,
  savePacks,
} from '../lib/offline';
import { CloseIcon } from './Icons';

interface OfflinePanelProps {
  bbox: BBox | null;
  zoom: number;
  layer: MapLayer;
  sites: Site[];
  sitesLoading: boolean;
  areaLabel: string;
  online: boolean;
  onClose: () => void;
  onAllPacksRemoved: () => void;
}

export function OfflinePanel({
  bbox,
  zoom,
  layer,
  sites,
  sitesLoading,
  areaLabel,
  online,
  onClose,
  onAllPacksRemoved,
}: OfflinePanelProps) {
  const [packs, setPacks] = useState<OfflinePack[]>(() => loadPacks());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const supported = typeof caches !== 'undefined';
  const plan = bbox && supported ? planOfflinePack(bbox, layer, zoom) : null;

  async function download() {
    if (!bbox || !plan || busy || sitesLoading) return;
    if (plan.tooMany) {
      setError('This view is too wide to save at once. Zoom in a little, then try again.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    setProgress({ done: 0, total: plan.tileUrls.length });
    const controller = new AbortController();
    abortRef.current = controller;
    const keepUrls = new Set(packs.flatMap((item) => item.tileUrls));
    const discardTiles = async () => {
      await deleteOrphanTiles(plan.tileUrls, keepUrls);
    };
    try {
      const result = await downloadPackTiles(
        plan.tileUrls,
        (done, total) => {
          if (!controller.signal.aborted) setProgress({ done, total });
        },
        controller.signal,
      );
      if (controller.signal.aborted) {
        await discardTiles();
        setProgress({ done: 0, total: 0 });
        setMessage('Download canceled. No map was saved.');
        return;
      }
      if (result.stored === 0) {
        await discardTiles();
        setError('Could not save the map. Check your connection and phone storage, then try again.');
        return;
      }
      const pack: OfflinePack = {
        id: `pack-${Date.now().toString(36)}`,
        name: areaLabel,
        layer,
        bbox: [bbox.w, bbox.s, bbox.e, bbox.n],
        minZoom: plan.minZoom,
        maxZoom: plan.maxZoom,
        tileUrls: plan.tileUrls,
        siteCount: sites.length,
        createdAt: new Date().toISOString(),
      };
      const next = [pack, ...packs];
      setPacks(next);
      savePacks(next);
      if (sites.length > 0) saveOfflineSites(sites, pack.bbox, pack.id);
      if (result.failed > 0) {
        setMessage(`Saved ${result.stored} map tiles for offline use. ${result.failed} did not download.`);
      } else if (sites.length > 0) {
        setMessage(`Saved ${result.stored} map tiles and ${sites.length} campsites for offline use.`);
      } else {
        setMessage(
          `Saved ${result.stored} map tiles without campsites. Try again once campsites show on the map to save them too.`,
        );
      }
    } catch {
      await discardTiles();
      setError('Could not save the map. Check your connection and phone storage, then try again.');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  }

  async function removePack(pack: OfflinePack) {
    if (busy) return;
    const keepUrls = new Set(packs.filter((item) => item.id !== pack.id).flatMap((item) => item.tileUrls));
    await deletePackTiles(pack, keepUrls);
    const next = packs.filter((item) => item.id !== pack.id);
    setPacks(next);
    savePacks(next);
    removeOfflineSites(pack.id, pack.bbox);
    if (next.length === 0) {
      clearOfflineSites();
      onAllPacksRemoved();
    }
    setError('');
    setMessage('Offline map removed.');
  }

  return (
    <div className="pin-form-backdrop" role="presentation" onClick={() => !busy && onClose()}>
      <div
        ref={dialogRef}
        className="pin-form offline-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="offline-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="pin-form__head">
          <h2 id="offline-title">Offline maps</h2>
          <button
            type="button"
            className="pin-form__close"
            onClick={onClose}
            disabled={busy}
            aria-label="Close offline maps"
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <p className="offline-panel__text">
          Save the map around this view on your device. Then the map, campsites, saved sites and your pins
          work with no signal.
        </p>

        {!supported && (
          <p className="pin-form__error">
            This browser cannot store offline maps. On a phone, open Freecamp in Safari or Chrome.
          </p>
        )}

        {supported && plan && (
          <div className="offline-panel__plan">
            <p className="offline-panel__area">
              <strong>{areaLabel}</strong>
            </p>
            <p className="offline-panel__detail">
              {LAYER_LABELS[layer]} · zoom {plan.minZoom} to {plan.maxZoom} · about{' '}
              {Math.round(estimatePackMegabytes(plan.tileUrls.length) * 10) / 10} MB
            </p>
            <button
              type="button"
              className="btn btn--primary offline-panel__download"
              onClick={() => void download()}
              disabled={busy || plan.tooMany || !online || sitesLoading}
            >
              {busy ? 'Saving map…' : 'Download this area'}
            </button>
            {plan.tooMany && (
              <p className="pin-form__error">Zoom in a little so the area is smaller, then try again.</p>
            )}
            {sitesLoading && (
              <p className="pin-form__error">Wait for campsites to finish loading, then try again.</p>
            )}
            {!online && <p className="pin-form__error">Connect to the internet to download a map.</p>}
            {busy && (
              <div className="offline-progress" role="status" aria-live="polite">
                <div className="offline-progress__bar">
                  <span
                    style={{
                      width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span>
                  Saving {progress.done} of {progress.total} tiles
                </span>
                <button
                  type="button"
                  className="btn btn--secondary offline-progress__cancel"
                  onClick={() => abortRef.current?.abort()}
                >
                  Cancel download
                </button>
              </div>
            )}
          </div>
        )}

        {message && <p className="offline-panel__done" role="status">{message}</p>}
        {error && <p className="pin-form__error" role="alert">{error}</p>}

        <div className="offline-panel__packs">
          <h3>On this device</h3>
          {packs.length === 0 ? (
            <p className="offline-panel__detail">No offline maps saved yet.</p>
          ) : (
            <ul>
              {packs.map((pack) => (
                <li key={pack.id}>
                  <span>
                    <strong>{pack.name}</strong>
                    <em>
                      {LAYER_LABELS[pack.layer] || pack.layer} · {pack.tileUrls.length} tiles
                      {typeof pack.siteCount === 'number'
                        ? ` · ${pack.siteCount} ${pack.siteCount === 1 ? 'campsite' : 'campsites'}`
                        : ''}{' '}
                      · {formatPackDate(pack.createdAt)}
                    </em>
                  </span>
                  <button type="button" className="text-btn" onClick={() => void removePack(pack)} disabled={busy}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="pin-form__note">
          GPS still works without a signal, so your blue location dot and the pin show on the saved map.
          Place search and the Directions link need a connection.
        </p>
      </div>
    </div>
  );
}
