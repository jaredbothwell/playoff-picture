import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './Picker.module.css';
import { PickerVariant } from './pickerVariant';

export interface PickerItem {
  readonly key: string;
  readonly label: ReactNode;
  readonly selected?: boolean;
  readonly danger?: boolean;
  readonly onSelect: () => void;
}

export interface PickerSection {
  readonly key: string;
  readonly title?: string;
  readonly items: readonly PickerItem[];
}

interface Props {
  readonly label: string;
  readonly className?: string;
  readonly variant?: PickerVariant;
  readonly trigger: ReactNode;
  readonly sections: readonly PickerSection[];
}

const GAP = 6;
const EDGE = 8;
const MIN_MENU_WIDTH = 160;

const variantClass: Readonly<Record<PickerVariant, string>> = {
  [PickerVariant.Plain]: styles.plain ?? '',
  [PickerVariant.Field]: styles.field ?? '',
  [PickerVariant.Bare]: styles.bare ?? '',
  [PickerVariant.Switcher]: styles.switcher ?? '',
  [PickerVariant.Action]: styles.switcher ?? '',
};

function menuItems(menu: HTMLElement): HTMLElement[] {
  return Array.from(menu.querySelectorAll<HTMLElement>('[data-picker-item]'));
}

export function Picker({
  label,
  className,
  variant = PickerVariant.Plain,
  trigger,
  sections,
}: Props) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const place = () => {
    const button = triggerRef.current;
    const menu = menuRef.current;
    if (!button || !menu) return;
    const rect = button.getBoundingClientRect();
    menu.style.minWidth = `${Math.max(rect.width, MIN_MENU_WIDTH)}px`;
    const maxLeft = window.innerWidth - menu.offsetWidth - EDGE;
    const below = rect.bottom + GAP;
    const fitsBelow = below + menu.offsetHeight + EDGE <= window.innerHeight;
    const top = fitsBelow ? below : Math.max(EDGE, rect.top - GAP - menu.offsetHeight);
    menu.style.top = `${top}px`;
    menu.style.left = `${Math.max(EDGE, Math.min(rect.left, maxLeft))}px`;
  };

  const focusSelected = () => {
    const menu = menuRef.current;
    if (!menu) return;
    const items = menuItems(menu);
    const selected = items.find((item) => item.getAttribute('aria-checked') === 'true');
    (selected ?? items[0])?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = menuItems(e.currentTarget);
    const index = items.findIndex((item) => item === document.activeElement);
    const step: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    if (e.key in step) {
      e.preventDefault();
      const next = (index + (step[e.key] ?? 0) + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      menuRef.current?.hidePopover();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${variantClass[variant]}${className ? ` ${className}` : ''}`}
        popoverTarget={id}
        aria-haspopup="menu"
      >
        <span className={styles.value}>{trigger}</span>
        {variant === PickerVariant.Switcher && (
          <svg
            className={`${styles.chevron} ${styles.chevronTall}`}
            viewBox="0 0 10 16"
            aria-hidden
          >
            <path d="M2 6l3-3 3 3M2 10l3 3 3-3" />
          </svg>
        )}
        {variant !== PickerVariant.Switcher && variant !== PickerVariant.Action && (
          <svg className={styles.chevron} viewBox="0 0 10 6" aria-hidden>
            <path d="M1 1l4 4 4-4" />
          </svg>
        )}
      </button>
      {createPortal(
        <div
          ref={menuRef}
          id={id}
          popover="auto"
          role="menu"
          aria-label={label}
          className={styles.menu}
          onBeforeToggle={(e) => {
            if (e.newState === 'open') place();
          }}
          onToggle={(e) => {
            if (e.newState !== 'open') return;
            place();
            focusSelected();
          }}
          onKeyDown={onKeyDown}
        >
          {sections.map((section) => (
            <div
              key={section.key}
              className={styles.section}
              role="group"
              aria-label={section.title}
            >
              {section.title && <div className={styles.title}>{section.title}</div>}
              {section.items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role={item.selected === undefined ? 'menuitem' : 'menuitemradio'}
                  aria-checked={item.selected}
                  data-picker-item
                  className={`${styles.item}${item.danger ? ` ${styles.danger}` : ''}`}
                  onClick={() => {
                    menuRef.current?.hidePopover();
                    item.onSelect();
                  }}
                >
                  <span className={styles.check} aria-hidden>
                    {item.selected ? '✓' : ''}
                  </span>
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
