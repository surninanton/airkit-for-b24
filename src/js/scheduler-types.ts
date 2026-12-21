/* Типы планировщика (createScheduler) — вынесены из scheduler.ts */
import type { IconName } from '../icons';
import type { SchedulerMenuItem } from './scheduler-editor';

/** day — сутки, week — неделя с понедельника, days — N дней от date (опция days), month — месяц */
export type SchedulerView = 'day' | 'week' | 'days' | 'month';
export type DateInput = Date | string | number;
/** встроенные виды графика; свой вид — любая строка (подпись — band.label, оформление — band.color / band.className) */
export type BandKind = 'work' | 'vacation' | 'sick' | 'trip' | 'off' | (string & {});
export const KNOWN_BANDS = new Set(['work', 'vacation', 'sick', 'trip', 'off']);

export interface SchedulerResource {
  id: string;
  name: string;
  avatar?: string;
  /** вторая строка: должность */
  meta?: string;
  /** отдел — строки группируются и сворачиваются */
  group?: string;
  /** точка у аватара: online — зелёная, away — жёлтая, offline — нет точки */
  status?: 'online' | 'away' | 'offline';
  /** короткая запись status: 'online' */
  online?: boolean;
  /** когда был в сети: Date / ISO / timestamp → «был(а) в сети 5 мин назад», или готовая строка */
  lastSeen?: DateInput;
  /** строка прячется за переключателем «Ещё N» (в своей группе); переключатель стоит на месте первой такой строки, порядок строк задаёт вызывающий */
  folded?: boolean;
}

export interface SchedulerFoldOptions {
  /** подпись переключателя; по умолчанию «Ещё N» */
  label?: (count: number, open: boolean, group?: string) => string;
  /** начальное состояние: общее или по группам (ключ — название группы, '' — строки без группы); по умолчанию свёрнуто */
  open?: boolean | Record<string, boolean>;
  onToggle?: (group: string | undefined, open: boolean) => void;
}
export interface SchedulerEvent {
  id: string;
  resourceId: string;
  start: DateInput;
  end: DateInput;
  title: string;
  /** цвет полосы; по умолчанию — основной цвет кита */
  color?: string;
  readonly?: boolean;
  /** без времени: выходной, отпуск, больничный — полоса на свои start–end, но в подписи, подсказке и aria-label только название
   *  (и день в подсказке); не помечается «вне рабочего времени» и «сотрудник отсутствует» */
  allDay?: boolean;
  /** id из eventTypes: цвет и «весь день» по умолчанию берутся из типа */
  type?: string;
  /** комментарий: поле в окне редактирования, значок на встрече, текст в подсказке */
  comment?: string;
  /** данные приложения; свои поля окна редактирования (editor.fields) пишутся сюда по name */
  data?: unknown;
  /** свой класс на элементе встречи */
  className?: string;
  /** оформление: dashed — пунктирная рамка (пожелание, черновик), hatched — штриховка */
  variant?: 'dashed' | 'hatched';
}
/** тип события: «Встреча», «Звонок», «Выходной»… — цвет, подпись в легенде, пункт меню «Тип» */
export interface SchedulerEventType {
  id: string;
  label: string;
  color?: string;
  /** события этого типа — без времени (выходной, отпуск) */
  allDay?: boolean;
  /** приглушённая подпись после названия в легенде: «10:00–24:00» */
  hint?: string;
}
/** своё поле окна редактирования; значение — в event.data[name] */
export interface SchedulerEditorField {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select';
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
  placeholder?: string;
}
export interface SchedulerEditorOptions {
  fields?: SchedulerEditorField[];
  /** поле «Комментарий» (по умолчанию есть) */
  comment?: boolean;
  /** длительность новой встречи из меню «Создать», минуты (по умолчанию 60) */
  duration?: number;
}
/** что передаётся в contextMenu: где нажали и пункты по умолчанию */
export type SchedulerMenuContext =
  | { kind: 'event'; event: SchedulerEvent; items: SchedulerMenuItem[] }
  | { kind: 'slot'; resourceId: string; start: Date; end: Date; items: SchedulerMenuItem[] };
/** черновик новой встречи: выделение, меню «Создать», копия */
export interface SchedulerDraft {
  resourceId: string;
  start: Date;
  end: Date;
  title?: string;
  type?: string;
  allDay?: boolean;
  color?: string;
  comment?: string;
  data?: unknown;
  /** id встречи, с которой сделана копия */
  copyOf?: string;
}
/** интервал графика: смена (work) или отсутствие */
export interface SchedulerBand {
  resourceId: string;
  start: DateInput;
  end: DateInput;
  kind: BandKind;
  /** подпись на полосе (для своих видов — обязательно, иначе полоса без текста) */
  label?: string;
  /** цвет своего вида: штриховка этим цветом и пункт легенды */
  color?: string;
  className?: string;
  /** сотрудник отсутствует: встреча поверх помечается конфликтом. По умолчанию — для vacation, sick, trip, off; для своих видов — нет */
  absent?: boolean;
}
export interface SchedulerChange {
  event: SchedulerEvent;
  start: Date;
  end: Date;
  resourceId: string;
  previous: { start: Date; end: Date; resourceId: string };
}
/** Свёрнутый промежуток часов суток: { from: 1, to: 8 } (можно дробные). */
export interface SchedulerCollapse { from: number; to: number; label?: string; open?: boolean }

export interface SchedulerOptions {
  resources: SchedulerResource[];
  /** сворачивание строк с `folded: true` внутри группы */
  fold?: SchedulerFoldOptions;
  events?: SchedulerEvent[];
  bands?: SchedulerBand[];
  /** загрузка данных периода (вызывается при смене вида и дат) */
  load?: (range: { start: Date; end: Date }, signal: AbortSignal) => Promise<{ events?: SchedulerEvent[]; bands?: SchedulerBand[] }>;
  view?: SchedulerView;
  /** длина периода для view: 'days' — N дней начиная с date (по умолчанию 7); «назад / вперёд» листают на N дней.
   *  Задана — в переключателе вида появляется пункт «N дн.» */
  days?: number;
  /** дата, вокруг которой показывается период (по умолчанию сегодня); для 'days' — первый день */
  date?: DateInput;
  /** шаг привязки, минуты (по умолчанию 15; в месяце — 60) */
  step?: number;
  /** видимые часы суток в дне и неделе: [8, 20] — ночь не показывается (по умолчанию [8, 20]); [0, 24] — сутки целиком */
  /**
   * Рабочие сутки через полночь: конец больше 24 и дробное начало — hours: [8.5, 25] (08:30 → 01:00 следующего дня).
   * Колонка-сутки идёт от начала до конца окна; часы после 24 подписаны 00:00, 01:00 с датой следующего дня, события из «хвоста»
   * (00:00–01:00 следующего календарного дня) показываются в предыдущих сутках. В `load` / `onRangeChange` конец периода сдвинут на хвост.
   */
  hours?: [number, number];
  /**
   * Свёрнутые промежутки часов (день, неделя, N дней): вместо них в шкале узкая штрихованная «гармошка» (36 px) с подписью «01–08».
   * Клик / Enter разворачивает промежуток, повторный — сворачивает. События и полосы внутри сжимаются в её ширину, создать встречу в ней нельзя.
   * Состояние (open) запоминается в хранилище кита под ключом `<id>:collapse` (нужен id или id у хоста).
   */
  collapse?: SchedulerCollapse[];
  /** разворот / сворачивание промежутка пользователем */
  onCollapseToggle?: (range: SchedulerCollapse, open: boolean) => void;
  /** ключ для сохранения состояния (по умолчанию — id элемента-хоста) */
  id?: string;
  /** высота области, px */
  height?: number;
  toolbar?: boolean;
  /** легенда под шкалой: true — типы и виды графика, которые есть в bands (по умолчанию); 'types' — только типы событий; false — без легенды */
  legend?: boolean | 'types';
  readonly?: boolean;
  /** выделение для onCreate — в пределах одного дня (по умолчанию нет: можно протянуть через полночь) */
  createWithinDay?: boolean;
  /** прокрутка шкалы при открытии и смене вида: 'now' — к сегодня / «сейчас» на треть ширины (по умолчанию), 'center' — то же по центру
   *  (в дне — «сейчас», в остальных видах — сегодняшний день), 'start' — к началу периода (в дне — к первому видимому часу) */
  initialScroll?: 'now' | 'start' | 'center';
  /** подсказка над встречей; по умолчанию — название, время, сотрудник.
   *  Строка вставляется как HTML — данные экранируйте (escapeHtml) или верните Node */
  tooltip?: (event: SchedulerEvent, resource?: SchedulerResource) => string | Node;
  onChange?: (change: SchedulerChange) => void | Promise<unknown>;
  onCreate?: (draft: SchedulerDraft) => void | SchedulerEvent | Promise<SchedulerEvent | void>;
  /** окно редактирования: клик, двойной клик или Enter по встрече, «Изменить» в меню; новая встреча после выделения — тоже через окно */
  editor?: boolean | SchedulerEditorOptions;
  /** типы событий: цвет, «весь день», легенда, пункт меню «Тип» */
  eventTypes?: SchedulerEventType[];
  /** пункты «Тип» и «Создать: …» в контекстном меню по eventTypes (по умолчанию да); false — типы дают только цвет и легенду,
   *  например когда меню и окно редактирования свои */
  eventTypesMenu?: boolean;
  /** меню по правой кнопке (и клавише меню / Shift+F10 на встрече): true — пункты по умолчанию (по умолчанию),
   *  функция — получает контекст с пунктами по умолчанию и возвращает свои; false — без меню */
  contextMenu?: boolean | ((ctx: SchedulerMenuContext) => SchedulerMenuItem[] | false | void);
  /** сохранение из окна редактирования, смена типа в меню, копия. Если не задан — новые встречи уходят в onCreate,
   *  изменения — в onChange. Отклонённый промис — изменение не применяется (окно показывает ошибку).
   *  Для новой вернуть встречу с id сервера (иначе id сгенерируется) */
  onSave?: (event: SchedulerEvent, info: { isNew: boolean; previous?: SchedulerEvent }) => void | SchedulerEvent | Promise<SchedulerEvent | void>;
  onClick?: (event: SchedulerEvent) => void;
  onDelete?: (event: SchedulerEvent) => void | Promise<unknown>;
  onRangeChange?: (range: { view: SchedulerView; start: Date; end: Date }) => void;
}
export interface SchedulerHandle {
  element: HTMLElement;
  readonly view: SchedulerView;
  readonly range: { start: Date; end: Date };
  setView(view: SchedulerView): void;
  setDate(date: DateInput): void;
  prev(): void;
  next(): void;
  today(): void;
  setResources(resources: SchedulerResource[]): void;
  setEvents(events: SchedulerEvent[]): void;
  setBands(bands: SchedulerBand[]): void;
  /** задать свёрнутые промежутки часов (open — развёрнут); сохранённое состояние поверх не накладывается */
  setCollapse(list: SchedulerCollapse[]): void;
  /** раскрыть/свернуть хвост строк `folded` группы (group не задан — строки без группы) */
  setFold(group: string | undefined, open: boolean): void;
  getEvents(): SchedulerEvent[];
  /** прокрутить к моменту времени: по умолчанию он встаёт на треть ширины, 'center' — по центру, 'start' — к левому краю */
  scrollToTime(date: DateInput, align?: 'third' | 'center' | 'start'): void;
  /** прокрутить к дню: 'center' (по умолчанию) — середина дня по центру, 'start' — начало дня к левому краю */
  scrollToDate(date: DateInput, align?: 'center' | 'start'): void;
  /** длина периода вида 'days' (1–62); переключает на этот вид. Масштаб, вертикальная прокрутка и свёрнутые группы сохраняются */
  setDays(days: number): void;
  /** произвольный период: N дней с даты start (вид 'days') */
  setRange(start: DateInput, days: number): void;
  readonly days: number;
  /** открыть окно редактирования встречи */
  editEvent(id: string): void;
  /** открыть окно новой встречи с заполненными полями */
  createEvent(draft: SchedulerDraft): void;
  zoomIn(): void;
  zoomOut(): void;
  /** весь период на ширину области */
  zoomToFit(): void;
  destroy(): void;
}
