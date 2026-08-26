import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Pal } from '../types/breeding';
import type { PalSearchEntry } from '../lib/palSearch';
import { buildPalSearchIndex, filterPalSearch, formatPalOption } from '../lib/palSearch';

interface PalSelectProps {
  label: string;
  pals: Pal[];
  value: string;
  onChange: (devName: string) => void;
  locale?: 'zh' | 'en';
  allowEmpty?: boolean;
  emptyLabel?: string;
  searchIndex?: PalSearchEntry[];
}

export function PalSelect({
  label,
  pals,
  value,
  onChange,
  locale = 'zh',
  allowEmpty = false,
  emptyLabel = '请选择...',
  searchIndex,
}: PalSelectProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const index = useMemo(() => searchIndex ?? buildPalSearchIndex(pals), [searchIndex, pals]);
  const selected = pals.find((p) => p.devName === value);

  const filtered = useMemo(() => {
    const matched = filterPalSearch(index, query);
    if (!allowEmpty) return matched;
    return matched;
  }, [index, query, allowEmpty]);

  const displayValue = isOpen
    ? query
    : selected
      ? formatPalOption(selected, locale)
      : allowEmpty && !value
        ? emptyLabel
        : '';

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useLayoutEffect(() => {
    if (!isOpen || query) return;

    let selectedIndex = 0;
    if (value) {
      const palIndex = filtered.findIndex((p) => p.devName === value);
      selectedIndex = palIndex >= 0 ? (allowEmpty ? palIndex + 1 : palIndex) : 0;
    }
    setActiveIndex(selectedIndex);

    if (value) {
      listRef.current
        ?.querySelector('.pal-combobox-option.selected')
        ?.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, query, value, filtered, allowEmpty]);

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

  function selectValue(devName: string) {
    onChange(devName);
    setIsOpen(false);
    setQuery('');
    inputRef.current?.blur();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'Enter')) {
      setIsOpen(true);
      return;
    }

    if (event.key === 'Escape') {
      setIsOpen(false);
      setQuery('');
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, optionCount - 1));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      if (allowEmpty && activeIndex === 0 && isOpen) {
        selectValue('');
        return;
      }
      const palIndex = allowEmpty ? activeIndex - 1 : activeIndex;
      const pal = filtered[palIndex];
      if (pal) selectValue(pal.devName);
    }
  }

  const optionCount = filtered.length + (allowEmpty ? 1 : 0);

  return (
    <div className="pal-select pal-combobox" ref={containerRef}>
      <label className="pal-select-label" htmlFor={listId}>
        {label}
      </label>
      <div className={`pal-combobox-control${isOpen ? ' open' : ''}`}>
        <input
          ref={inputRef}
          id={listId}
          className="pal-combobox-input"
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={`${listId}-listbox`}
          aria-autocomplete="list"
          placeholder={allowEmpty ? emptyLabel : '搜索中文 / 拼音 / 编号'}
          value={displayValue}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            setQuery('');
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="pal-combobox-toggle"
          aria-label="展开列表"
          onClick={() => {
            setIsOpen((open) => !open);
            if (!isOpen) {
              setQuery('');
              inputRef.current?.focus();
            }
          }}
        >
          ▾
        </button>
        {isOpen && (
          <ul ref={listRef} id={`${listId}-listbox`} className="pal-combobox-list" role="listbox">
            {allowEmpty && (
              <li
                role="option"
                aria-selected={!value}
                className={`pal-combobox-option${activeIndex === 0 ? ' active' : ''}`}
                onMouseEnter={() => setActiveIndex(0)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectValue('')}
              >
                {emptyLabel}
              </li>
            )}
            {filtered.length === 0 ? (
              <li className="pal-combobox-empty">无匹配结果</li>
            ) : (
              filtered.map((pal, i) => {
                const optionIndex = allowEmpty ? i + 1 : i;
                return (
                  <li
                    key={pal.devName}
                    role="option"
                    aria-selected={pal.devName === value}
                    className={`pal-combobox-option${optionIndex === activeIndex ? ' active' : ''}${pal.devName === value ? ' selected' : ''}`}
                    onMouseEnter={() => setActiveIndex(optionIndex)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectValue(pal.devName)}
                  >
                    {formatPalOption(pal, locale)}
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
