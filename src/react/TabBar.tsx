import { useEffect, useRef, type ReactNode } from 'react';
import type { IconName } from '../icons';
import { formatCount99 } from '../js/format';
import { t } from '../js/i18n';
import { markTabBar, tabBarShellAction } from '../js/tabbar';
import { Icon } from './Icon';
import { cx } from './utils';

export interface TabBarItemProps {
  id: string;
  label: ReactNode;
  /** имя иконки кита, svg-строка или свой узел */
  icon?: IconName | ReactNode;
  /** ссылка — пункт станет <a href>; без неё — кнопка, срабатывает onChange */
  href?: string;
  /** счётчик в углу значка (0, null — нет; больше 99 — «99+») */
  counter?: number | null;
  /** кнопка-действие: onChange срабатывает, активной не становится; 'menu' — «Ещё»: сама открывает/закрывает меню оболочки, при открытом подсвечена */
  action?: boolean | 'menu';
}

export interface TabBarProps {
  items: TabBarItemProps[];
  /** активный пункт */
  value?: string | null;
  onChange?: (id: string) => void;
  /** светлая подложка (активный — primary) вместо стекла оболочки */
  light?: boolean;
  /** сплошной графит без размытия — один цвет на любой странице */
  solid?: boolean;
  /** только на телефоне (≤768px) */
  mobileOnly?: boolean;
  className?: string;
  'aria-label'?: string;
}

const isSvg = (v: unknown): v is string => typeof v === 'string' && v.trimStart().startsWith('<');

/** Нижняя панель вкладок мобильного приложения: фиксирована снизу, 2–5 пунктов, значок над подписью.
 *  Пока смонтирована — html.b24-has-tabbar и .b24-shell--tabbar у оболочки (контент с отступом снизу). */
export function TabBar({ items, value, onChange, light, solid, mobileOnly, className, 'aria-label': ariaLabel }: TabBarProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (ref.current ? markTabBar(ref.current) : undefined), []);
  return (
    <nav ref={ref} className={cx('b24-tabbar', light && 'b24-tabbar--light', solid && 'b24-tabbar--solid', mobileOnly && 'b24-tabbar--mobile', className)} aria-label={ariaLabel ?? t('Разделы')} data-b24-ready="1">
      {items.map((it) => {
        const active = !it.action && it.id === value;
        const body = (
          <>
            <span className="b24-tabbar__icon">
              {isSvg(it.icon) ? <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: it.icon }} /> : typeof it.icon === 'string' ? <Icon name={it.icon as IconName} size={24} /> : it.icon}
              {it.counter != null && it.counter > 0 && <span className="b24-counter b24-tabbar__counter">{formatCount99(it.counter)}</span>}
            </span>
            <span className="b24-tabbar__label">{it.label}</span>
          </>
        );
        const common = { className: cx('b24-tabbar__item', active && 'is-active'), 'data-id': it.id, 'data-action': it.action === 'menu' ? 'menu' : it.action ? '' : undefined, 'aria-expanded': it.action === 'menu' ? false : undefined, 'aria-current': active ? ('page' as const) : undefined, onClick: () => { if (ref.current) tabBarShellAction(ref.current, it.action === 'menu' ? 'menu' : it.action ? '' : undefined); onChange?.(it.id); } };
        return it.href ? <a key={it.id} href={it.href} {...common}>{body}</a> : <button key={it.id} type="button" {...common}>{body}</button>;
      })}
    </nav>
  );
}
