import { STATE_RULES, STATE_RULE_BY_CODE, STATE_RULES_CHECKED, type StateRule } from '../data/stateRules';
import { ExternalIcon } from './Icons';

interface StateRulesPanelProps {
  selectedCode: string;
  autoCode: string | null;
  viewCodes: string[];
  onSelectState: (code: string | null) => void;
}

function freeTone(rule: StateRule): 'good' | 'limited' | 'none' {
  if (/^not allowed/i.test(rule.freeCamping)) return 'none';
  if (/^allowed\b/i.test(rule.freeCamping) && !/\b(paid|pass|license|permit|fee|reservation|authorization|now)\b/i.test(rule.freeCamping)) {
    return 'good';
  }
  return 'limited';
}

export function StateRulesPanel({ selectedCode, autoCode, viewCodes, onSelectState }: StateRulesPanelProps) {
  const rule = STATE_RULE_BY_CODE[selectedCode] ?? STATE_RULES[0];
  const autoRule = autoCode ? STATE_RULE_BY_CODE[autoCode] ?? null : null;
  const viewRules = viewCodes.map((code) => STATE_RULE_BY_CODE[code]).filter(Boolean);
  const showViewPicker = viewRules.length > 1;
  const showBackLink = Boolean(autoRule && rule.code !== autoRule.code);

  return (
    <div className="state-rules">
      <div className="state-rules__picker">
        <label htmlFor="state-rule-select">Choose a state</label>
        <div className="state-rules__select-wrap">
          <select
            id="state-rule-select"
            className="state-rules__select"
            value={rule.code}
            onChange={(event) => onSelectState(event.target.value)}
          >
            {STATE_RULES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name} ({item.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {showViewPicker && (
        <div className="state-rules__view">
          <div className="filter-label-row">
            <span className="filter-label">Near this map view</span>
            {showBackLink && autoRule && (
              <button type="button" className="text-btn" onClick={() => onSelectState(null)}>
                Back to {autoRule.name}
              </button>
            )}
          </div>
          <div className="chip-row">
            {viewRules.map((item) => (
              <button
                key={item.code}
                type="button"
                className={`chip${item.code === rule.code ? ' chip--active' : ''}`}
                aria-pressed={item.code === rule.code}
                onClick={() => onSelectState(item.code)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!showViewPicker && showBackLink && autoRule && (
        <button type="button" className="text-btn state-rules__back" onClick={() => onSelectState(null)}>
          Back to {autoRule.name} (map view)
        </button>
      )}

      <article className="state-rule-card" aria-labelledby="state-rule-title">
        <header className="state-rule-card__head">
          <span className="state-rule-card__code" aria-hidden="true">
            {rule.code}
          </span>
          <div>
            <h3 id="state-rule-title">{rule.name} state rules</h3>
            <p>For state-managed land</p>
          </div>
        </header>

        <dl className="state-rule-list">
          <div className={`state-rule state-rule--${freeTone(rule)}`}>
            <dt>
              <span className="state-rule__dot" aria-hidden="true" />
              Free camping
            </dt>
            <dd>
              <strong>{rule.freeCamping}</strong>
              <p>{rule.freeCampingDetail}</p>
            </dd>
          </div>
          <div className="state-rule">
            <dt>
              <span className="state-rule__dot" aria-hidden="true" />
              Permit
            </dt>
            <dd>
              <strong>{rule.permits}</strong>
              <p>{rule.permitsDetail}</p>
            </dd>
          </div>
          <div className="state-rule">
            <dt>
              <span className="state-rule__dot" aria-hidden="true" />
              Stay limit
            </dt>
            <dd>
              <strong>{rule.stayLimit}</strong>
              <p>{rule.stayLimitDetail}</p>
            </dd>
          </div>
        </dl>

        <div className="state-rule-source">
          <p className="state-rule-source__label">Official state sources</p>
          <ul className="state-rule-sources">
            <li>
              <a className="link-btn" href={rule.sourceUrl} target="_blank" rel="noopener noreferrer">
                <span>{rule.sourceName}</span>
                <ExternalIcon size={15} />
              </a>
            </li>
            {rule.moreSources?.map((source) => (
              <li key={source.url}>
                <a className="link-btn" href={source.url} target="_blank" rel="noopener noreferrer">
                  <span>{source.name}</span>
                  <ExternalIcon size={15} />
                </a>
              </li>
            ))}
          </ul>
          {rule.note && <p className="state-rule-source__note">{rule.note}</p>}
          <p className="source-date">
            Rules checked {STATE_RULES_CHECKED}. Confirm current rules with the state agency before you camp.
          </p>
        </div>
      </article>

      <p className="inline-note state-rules__scope">
        These rules cover land managed by the state: state parks, forests, wildlife areas, and trust lands. Federal land
        such as BLM and the Forest Service has separate rules.
      </p>
    </div>
  );
}
