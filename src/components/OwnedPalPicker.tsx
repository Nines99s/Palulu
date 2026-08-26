import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Pal } from '../types/breeding';
import type { PalSearchEntry } from '../lib/palSearch';
import { filterPalSearch, formatPalOption } from '../lib/palSearch';
import { getDisplayName } from '../lib/breeding';

interface OwnedPalPickerProps {
  label: string;
  pals: Pal[];
  ownedIds: Set<string>;
  onToggle: (devName: string) => void;
  onClear: () => void;
  searchIndex: PalSearchEntry[];
  excludeIds?: Set<string>;
}

export function OwnedPalPicker({
  label,
  pals,
  ownedIds,
  onToggle,
  onClear,
  searchIndex,
  excludeIds,
}: OwnedPalPickerProps) {
  const inputId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');

  const palByDev = useMemo(() => new Map(pals.map((p) => [p.devName, p])), [pals]);

  const filtered = useMemo(() => {
    const matched = filterPalSearch(searchIndex, query).filter(
      (pal) => !excludeIds?.has(pal.devName) && !ownedIds.has(pal.devName),
    );
    return matched.slice(0, 30);
  }, [searchIndex, query, ownedIds, excludeIds]);

  const ownedList = useMemo(
    () => [...ownedIds].map((id) => palByDev.get(id)).filter((p): p is Pal => !!p),
    [ownedIds, palByDev],
  );

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  return (
    <div className="owned-picker" ref={containerRef}>
      <div className="owned-picker-header">
        <label className="pal-select-label" htmlFor={inputId}>
          {label}
        </label>
        {ownedIds.size > 0 && (
          <button type="button" className="owned-picker-clear" onClick={onClear}>
            清空
          </button>
        )}
      </div>

      {ownedList.length > 0 && (
        <ul className="owned-tags">
          {ownedList.map((pal) => (
            <li key={pal.devName} className="owned-tag">
              <span>{formatPalOption(pal)}</span>
              <button
                type="button"
                aria-label={`移除 ${getDisplayName(pal)}`}
                onClick={() => onToggle(pal.devName)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className={`pal-combobox-control${isOpen ? ' open' : ''}`}>
        <input
          id={inputId}
          className="pal-combobox-input"
          type="text"
          placeholder="搜索并添加已有帕鲁（中文 / 拼音）"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
        />
        {isOpen && (
          <ul className="pal-combobox-list" role="listbox">
            {filtered.length === 0 ? (
              <li className="pal-combobox-empty">无匹配或未添加的帕鲁</li>
            ) : (
              filtered.map((pal) => (
                <li
                  key={pal.devName}
                  role="option"
                  className="pal-combobox-option"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onToggle(pal.devName);
                    setQuery('');
                    setIsOpen(true);
                  }}
                >
                  {formatPalOption(pal)}
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
