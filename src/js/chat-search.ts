import { icon } from '../icons';
import { h, html } from './dom';
import { t } from './i18n';

/* ── Поиск внутри диалога с фильтром по реакциям ─────────────
 * createChatSearchBar(host, { onSearch, reactions, onReactionFilter }): строка поиска, под ней фишки реакций с количеством
 * («😂 3»), клик включает фильтр, повторный клик снимает; пока фильтр включён — подсветка «Фильтр: 😂» и кнопка «Сбросить».
 * Выдачу ленты подменяет приложение: компонент только сообщает выбор.
 */
export interface ChatReactionFilter { emoji: string; count: number }
export interface ChatSearchBarOptions {
  /** своя строка поиска уже есть над компонентом: false — только фишки и подсветка фильтра (по умолчанию да, со строкой) */
  input?: boolean;
  placeholder?: string;
  value?: string;
  /** запрос изменился (с задержкой `debounce`, Enter — сразу; пустой — поиск сброшен) */
  onSearch?: (query: string) => void;
  debounce?: number;
  /** фишки реакций с количеством */
  reactions?: ChatReactionFilter[];
  /** выбрана реакция или фильтр снят (null) */
  onReactionFilter?: (emoji: string | null) => void;
}
export interface ChatSearchBarHandle {
  element: HTMLElement;
  /** фишки реакций (количество из вашей выдачи); выбранная реакция, которой больше нет в списке, остаётся фишкой с 0 */
  setReactionFilters(list: ChatReactionFilter[]): void;
  /** включить или снять фильтр из кода, без onReactionFilter */
  setReactionFilter(emoji: string | null): void;
  readonly reactionFilter: string | null;
  getValue(): string;
  setValue(q: string): void;
  focus(): void;
  destroy(): void;
}

export function createChatSearchBar(host: HTMLElement, options: ChatSearchBarOptions = {}): ChatSearchBarHandle {
  let list: ChatReactionFilter[] = (options.reactions ?? []).map((r) => ({ ...r }));
  let active: string | null = null;
  const root = h('div', { class: 'b24-chat-search' });
  let input: HTMLInputElement | null = null;
  let clear: HTMLButtonElement | null = null;
  let timer = 0;
  if (options.input !== false) {
    input = h('input', { type: 'search', class: 'b24-chat-search__input', placeholder: options.placeholder ?? t('Поиск по диалогу'), 'aria-label': t('Поиск по диалогу'), autocomplete: 'off' }) as HTMLInputElement;
    input.value = options.value ?? '';
    clear = h('button', { type: 'button', class: 'b24-chat-search__clear', 'aria-label': t('Очистить'), title: t('Очистить'), hidden: '' }, html(icon('close', { size: 14 }))) as HTMLButtonElement;
    const fire = () => { window.clearTimeout(timer); options.onSearch?.(input!.value.trim()); };
    const sync = () => { clear!.hidden = !input!.value; };
    input.addEventListener('input', () => { sync(); window.clearTimeout(timer); timer = window.setTimeout(fire, options.debounce ?? 250); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); fire(); }
      if (e.key === 'Escape' && input!.value) { e.preventDefault(); e.stopPropagation(); input!.value = ''; sync(); fire(); }
    });
    clear.addEventListener('click', () => { input!.value = ''; sync(); fire(); input!.focus(); });
    sync();
    root.append(h('div', { class: 'b24-chat-search__box' }, h('span', { class: 'b24-chat-search__icon', 'aria-hidden': 'true' }, html(icon('search', { size: 18 }))), input, clear));
  }
  const chips = h('div', { class: 'b24-chat-search__chips', role: 'group', 'aria-label': t('Фильтр по реакциям') });
  const state = h('div', { class: 'b24-chat-search__state', role: 'status', hidden: '' });
  root.append(chips, state);
  host.append(root);

  const select = (emoji: string | null, notify: boolean) => {
    active = emoji;
    paint();
    if (notify) options.onReactionFilter?.(emoji);
  };
  function paint() {
    const shown = active && !list.some((r) => r.emoji === active) ? [...list, { emoji: active, count: 0 }] : list;
    chips.hidden = !shown.length;
    chips.replaceChildren(...shown.map((r) => {
      const on = r.emoji === active;
      const b = h('button', { type: 'button', class: `b24-chat-search__chip${on ? ' is-on' : ''}`, 'aria-pressed': String(on), 'data-emoji': r.emoji, title: on ? t('Снять фильтр') : `${t('Фильтр по реакции')} ${r.emoji}` },
        h('span', { class: 'b24-chat-search__emoji' }, r.emoji), h('span', { class: 'b24-chat-search__count' }, String(r.count)));
      b.addEventListener('click', () => select(on ? null : r.emoji, true));
      return b;
    }));
    state.hidden = !active;
    if (active) {
      const reset = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-chat-search__reset' }, t('Сбросить'));
      reset.addEventListener('click', () => select(null, true));
      state.replaceChildren(h('span', {}, `${t('Фильтр')}: `, h('b', {}, active)), reset);
    } else state.replaceChildren();
  }
  paint();

  return {
    element: root,
    setReactionFilters(next) { list = next.map((r) => ({ ...r })); paint(); },
    setReactionFilter(emoji) { select(emoji, false); },
    get reactionFilter() { return active; },
    getValue: () => input?.value.trim() ?? '',
    setValue(q) { if (input) { input.value = q; if (clear) clear.hidden = !q; } },
    focus: () => input?.focus(),
    destroy() { window.clearTimeout(timer); root.remove(); },
  };
}
