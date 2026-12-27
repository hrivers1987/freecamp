import { useEffect, useRef, useState } from 'react';
import type { GeocodeResult } from '../types';
import { fetchGeocode } from '../lib/api';
import { isInUnitedStates, parseCoordinates } from '../lib/geo';
import { CloseIcon, CrosshairIcon, SearchIcon } from './Icons';

interface SearchBarProps {
  onPickPlace: (result: GeocodeResult) => void;
  onPickCoordinates: (lat: number, lng: number) => void;
  onNearMe: () => void;
  geoBusy: boolean;
  offline?: boolean;
}

const SEARCH_TIMEOUT_MS = 15000;

export function SearchBar({ onPickPlace, onPickCoordinates, onNearMe, geoBusy, offline = false }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const sequenceRef = useRef(0);
  const pickedValueRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const debounceRef = useRef<number | null>(null);

  const clearTimeoutRef = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const clearDebounce = () => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  };

  const clearRequest = () => {
    clearTimeoutRef();
    if (requestRef.current) {
      requestRef.current.abort();
      requestRef.current = null;
    }
  };

  const cancelSearchWork = () => {
    clearDebounce();
    clearRequest();
  };

  const beginRequest = () => {
    clearRequest();
    const controller = new AbortController();
    requestRef.current = controller;
    timeoutRef.current = window.setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
    return controller;
  };

  const finishRequest = (controller: AbortController) => {
    if (requestRef.current !== controller) return;
    clearTimeoutRef();
    requestRef.current = null;
  };

  const text = query.trim();
  const hasCoordinates = parseCoordinates(text) !== null;

  useEffect(() => {
    if (offline) {
      sequenceRef.current += 1;
      cancelSearchWork();
      setSuggestions([]);
      setLoading(false);
      setOpen(false);
      setError('');
      return undefined;
    }
    if (pickedValueRef.current !== null && pickedValueRef.current === text) {
      return undefined;
    }
    pickedValueRef.current = null;
    const sequence = ++sequenceRef.current;
    cancelSearchWork();
    setError('');

    if (text.length < 2) {
      setSuggestions([]);
      setLoading(false);
      setOpen(false);
      return undefined;
    }
    if (parseCoordinates(text)) {
      setSuggestions([]);
      setLoading(false);
      setOpen(false);
      return undefined;
    }

    setLoading(true);
    const timer = window.setTimeout(() => {
      debounceRef.current = null;
      const controller = beginRequest();
      fetchGeocode(text, controller.signal)
        .then((results) => {
          finishRequest(controller);
          if (sequence !== sequenceRef.current) return;
          setSuggestions(results);
          setLoading(false);
          setOpen(true);
          if (results.length === 0) setError('No places found in the United States.');
        })
        .catch((err: Error) => {
          finishRequest(controller);
          if (sequence !== sequenceRef.current) return;
          setSuggestions([]);
          setLoading(false);
          setOpen(false);
          if (err.name === 'AbortError') {
            setError('Place search took too long. Check your connection and try again.');
          } else {
            setError(err.message || 'Place search is unavailable right now.');
          }
        });
    }, 420);
    debounceRef.current = timer;

    return () => {
      if (debounceRef.current === timer) {
        window.clearTimeout(timer);
        debounceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, hasCoordinates, offline]);

  useEffect(() => () => cancelSearchWork(), []); // eslint-disable-line react-hooks/exhaustive-deps

  function pickPlace(result: GeocodeResult) {
    cancelSearchWork();
    pickedValueRef.current = result.name;
    sequenceRef.current += 1;
    setQuery(result.name);
    setSuggestions([]);
    setOpen(false);
    setLoading(false);
    setError('');
    onPickPlace(result);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitSearch();
  }

  async function submitSearch() {
    if (offline) {
      setError('You are offline. Saved sites and your pins still work, and you can still use Near me.');
      return;
    }
    const input = text;

    const coords = parseCoordinates(input);
    if (coords) {
      if (!isInUnitedStates(coords.lat, coords.lng)) {
        setError('Those coordinates are outside the United States.');
        setSuggestions([]);
        setOpen(false);
        return;
      }
      cancelSearchWork();
      sequenceRef.current += 1;
      setSuggestions([]);
      setOpen(false);
      setLoading(false);
      setError('');
      onPickCoordinates(coords.lat, coords.lng);
      return;
    }

    if (input.length < 2) {
      setError('Type a place name or coordinates like 38.57, -109.55.');
      return;
    }
    if (suggestions.length > 0) {
      pickPlace(suggestions[0]);
      return;
    }

    cancelSearchWork();
    const sequence = ++sequenceRef.current;
    const controller = beginRequest();
    setLoading(true);
    setError('');
    try {
      const results = await fetchGeocode(input, controller.signal);
      finishRequest(controller);
      if (sequence !== sequenceRef.current) return;
      setLoading(false);
      if (results.length > 0) {
        pickPlace(results[0]);
      } else {
        setSuggestions([]);
        setOpen(true);
        setError('No places found in the United States.');
      }
    } catch (err) {
      finishRequest(controller);
      if (sequence !== sequenceRef.current) return;
      setLoading(false);
      if ((err as Error).name === 'AbortError') {
        setError('Place search took too long. Check your connection and try again.');
      } else {
        setError((err as Error).message || 'Place search is unavailable right now.');
      }
    }
  }

  function handleNearMe() {
    cancelSearchWork();
    sequenceRef.current += 1;
    setSuggestions([]);
    setOpen(false);
    setLoading(false);
    setError('');
    onNearMe();
  }

  function clearQuery() {
    cancelSearchWork();
    pickedValueRef.current = null;
    sequenceRef.current += 1;
    setQuery('');
    setSuggestions([]);
    setOpen(false);
    setLoading(false);
    setError('');
    inputRef.current?.focus();
  }

  const hasClear = query.length > 0;
  const showSuggestions = open && suggestions.length > 0 && !loading;

  return (
    <div className={`search-box${offline ? ' search-box--offline' : ''}`}>
      <form className="search-form" onSubmit={handleSubmit} role="search">
        <div
          className={`search-field${loading ? ' search-field--loading' : ''}${hasClear ? ' search-field--has-clear' : ''}`}
        >
          <SearchIcon size={19} className="search-field__icon" />
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void submitSearch();
              }
            }}
            onFocus={() => {
              if (suggestions.length > 0 && text.length >= 2) setOpen(true);
            }}
            onBlur={() => window.setTimeout(() => setOpen(false), 140)}
            placeholder={offline ? 'Offline' : 'Place or lat, lon'}
            disabled={offline}
            aria-label="Search by place name or coordinates"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            role="combobox"
            aria-expanded={showSuggestions}
            aria-autocomplete="list"
            aria-controls="place-suggestions"
          />
          {loading && <span className="search-spinner" aria-label="Searching" />}
          {hasClear && (
            <button type="button" className="search-clear" onClick={clearQuery} aria-label="Clear search">
              <CloseIcon size={16} />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="near-me-btn"
          onClick={(event) => {
            // A click on "Near me" should locate the user, not submit the search text.
            event.preventDefault();
            handleNearMe();
          }}
          disabled={geoBusy}
          aria-busy={geoBusy}
        >
          <CrosshairIcon size={19} className={geoBusy ? 'spin-slow' : undefined} />
          <span>Near me</span>
        </button>
      </form>

      {offline && <p className="search-offline-note">Saved and My pins still work offline.</p>}
      {error && <p className="search-error" role="alert">{error}</p>}

      {showSuggestions && (
        <ul className="suggestions" id="place-suggestions" role="listbox" aria-label="Place suggestions">
          {suggestions.map((result, index) => (
            <li key={result.id} role="option" aria-selected={index === 0}>
              <button
                type="button"
                className="suggestion"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pickPlace(result)}
              >
                <span className="suggestion__icon"><SearchIcon size={16} /></span>
                <span className="suggestion__text">
                  <strong>{result.name}</strong>
                  <span>{result.displayName}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
