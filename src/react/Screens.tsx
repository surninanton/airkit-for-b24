import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { createChart, sparkline, type ChartHandle, type ChartOptions } from '../js/chart';
import { createScheduler, type SchedulerHandle, type SchedulerOptions } from '../js/scheduler';
import { createLockScreen, type LockScreenOptions } from '../js/lock-screen';
import { createPickupDesk, createQueueBoard, type PickupDeskHandle, type PickupDeskOptions, type PickupOrder, type QueueBoardHandle, type QueueBoardOptions } from '../js/pickup';
import { createTaskDetails, type TaskDetailsHandle, type TaskDetailsOptions, type TaskSliderTask, type TaskAction } from '../js/task-slider';
import { Icon } from './Icon';
import type { IconName } from '../icons';
import { cx } from './utils';
import { t } from '../js/i18n';

/* ── Графики ─────────────────────────────────────────────
 * Обёртки над createChart / sparkline: данные меняются — график перерисовывается.
 */
export interface ChartProps extends ChartOptions {
  className?: string;
  style?: CSSProperties;
}
export function Chart({ className, style, ...options }: ChartProps) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ChartHandle | null>(null);
  const opts = useRef(options);
  opts.current = options;
  // функции формата сравниваем по факту наличия, данные — по значению
  const key = JSON.stringify(options, (_k, v) => (typeof v === 'function' ? 'fn' : v));
  useEffect(() => {
    if (!host.current) return;
    chart.current = createChart(host.current, opts.current);
    return () => { chart.current?.destroy(); chart.current = null; };
  }, []);
  useEffect(() => { chart.current?.update(opts.current); }, [key]);
  return <div ref={host} className={className} style={style} />;
}

export function Sparkline({ data, color, width = 96, height = 32 }: { data: number[]; color?: string; width?: number; height?: number }) {
  const host = useRef<SVGSVGElement>(null);
  const key = data.join(',');
  useEffect(() => { if (host.current) sparkline(host.current, data, { color, width, height }); }, [key, color, width, height]);
  return <svg ref={host} className="b24-sparkline" width={width} height={height} />;
}

/* ── KPI-плитка ── */
export function Kpi({ label, value, delta, trend = 'up', period, spark, span, className }: {
  label: ReactNode; value: ReactNode; delta?: ReactNode; trend?: 'up' | 'down' | 'flat'; period?: ReactNode;
  /** значения для спарклайна */
  spark?: number[];
  /** ширина в сетке .b24-dashboard: 3, 4, 6, 8 или 12 колонок */
  span?: 3 | 4 | 6 | 8 | 12;
  className?: string;
}) {
  const arrow = trend === 'up' ? '▲' : trend === 'down' ? '▼' : '';
  return (
    <div className={cx('b24-kpi', span && `b24-span-${span}`, className)}>
      <span className="b24-kpi__label">{label}</span>
      <span className="b24-kpi__value">{value}</span>
      {(delta || spark) && (
        <div className="b24-kpi__row">
          {delta ? <span className={`b24-kpi__delta b24-kpi__delta--${trend}`}>{arrow && `${arrow} `}{delta}{period && <> <span className="b24-kpi__period">{period}</span></>}</span> : <span />}
          {spark && <Sparkline data={spark} />}
        </div>
      )}
    </div>
  );
}

/* ── Степпер ── */
export interface StepItem { title: ReactNode; description?: ReactNode; error?: boolean }
export function Stepper({ steps, current, vertical, onStepClick, className }: {
  steps: StepItem[];
  /** индекс текущего шага; пройденные — до него */
  current: number;
  vertical?: boolean;
  /** клик по пройденному шагу — вернуться к нему */
  onStepClick?: (index: number) => void;
  className?: string;
}) {
  return (
    <ol className={cx('b24-stepper', vertical && 'b24-stepper--vertical', className)}>
      {steps.map((s, i) => {
        const inner = (
          <>
            <span className="b24-stepper__marker" />
            <span className="b24-stepper__title">{s.title}</span>
            {s.description && <span className="b24-stepper__desc">{s.description}</span>}
          </>
        );
        return (
          <li key={i} className={cx('b24-stepper__item', i < current && 'is-done', i === current && 'is-current', s.error && 'is-error')} aria-current={i === current ? 'step' : undefined}>
            {onStepClick && i < current ? <button type="button" onClick={() => onStepClick(i)}>{inner}</button> : inner}
          </li>
        );
      })}
    </ol>
  );
}

/* ── Настройки ── */
export function SettingRow({ label, hint, htmlFor, block, danger, children }: {
  label: ReactNode; hint?: ReactNode;
  /** id контрола — подпись станет <label> */
  htmlFor?: string;
  /** контрол под подписью на всю ширину */
  block?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  const Label = htmlFor ? 'label' : 'div';
  return (
    <div className={cx('b24-setting', block && 'b24-setting--block', danger && 'b24-setting--danger')}>
      <div>
        <Label className="b24-setting__label" {...(htmlFor ? { htmlFor } : {})}>{label}</Label>
        {hint && <p className="b24-setting__hint">{hint}</p>}
      </div>
      <div className={cx('b24-setting__control', block && 'b24-stack')}>{children}</div>
    </div>
  );
}

export function SaveBar({ open, saving, onSave, onCancel, text = t('Есть несохранённые изменения'), saveText = t('Сохранить'), cancelText = t('Отменить') }: {
  open: boolean; saving?: boolean; onSave?: () => void; onCancel?: () => void;
  text?: ReactNode; saveText?: ReactNode; cancelText?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="b24-savebar" role="region" aria-label={t('Несохранённые изменения')}>
      <span className="b24-savebar__text">{text}</span>
      {onCancel && <button className="b24-btn b24-btn--secondary" type="button" onClick={onCancel} disabled={saving}>{cancelText}</button>}
      <button className={cx('b24-btn b24-btn--success', saving && 'is-loading')} type={onSave ? 'button' : 'submit'} onClick={onSave}>{saveText}</button>
    </div>
  );
}

/* ── Пустое состояние с тоном ── */
export function EmptyScreen({ icon = 'search', tone = 'primary', compact, glass, title, children, actions, note }: {
  icon?: IconName;
  tone?: 'primary' | 'neutral' | 'access' | 'error' | 'success';
  compact?: boolean; glass?: boolean;
  title: ReactNode; children?: ReactNode; actions?: ReactNode;
  /** мелкая строка под кнопками: код ошибки, к кому обратиться */
  note?: ReactNode;
}) {
  return (
    <div className={cx('b24-empty', tone !== 'primary' && `b24-empty--${tone}`, compact && 'b24-empty--compact', glass && 'b24-empty--glass')}>
      <div className="b24-empty__icon"><Icon name={icon} /></div>
      <h3 className="b24-empty__title">{title}</h3>
      {children && <p className="b24-empty__text">{children}</p>}
      {actions && <div className="b24-empty__actions">{actions}</div>}
      {note && <p className="b24-empty__note">{note}</p>}
    </div>
  );
}

/* ── Планировщик ── */
export interface SchedulerProps extends SchedulerOptions { className?: string }
/** Сотрудники × время: обёртка над createScheduler. Новые resources/events/bands применяются без пересоздания */
export function Scheduler({ className, ...options }: SchedulerProps) {
  const host = useRef<HTMLDivElement>(null);
  const sch = useRef<SchedulerHandle | null>(null);
  const opts = useRef(options);
  opts.current = options;
  useEffect(() => {
    const cb = <K extends keyof SchedulerOptions>(k: K) => ((...a: unknown[]) => (opts.current[k] as ((...x: unknown[]) => unknown) | undefined)?.(...a)) as SchedulerOptions[K];
    sch.current = createScheduler(host.current!, {
      ...opts.current,
      onChange: cb('onChange'), onCreate: options.onCreate ? cb('onCreate') : undefined, onClick: cb('onClick'),
      onDelete: options.onDelete ? cb('onDelete') : undefined, onRangeChange: cb('onRangeChange'),
      onSave: options.onSave ? cb('onSave') : undefined,
      contextMenu: typeof options.contextMenu === 'function' ? (ctx) => { const f = opts.current.contextMenu; return typeof f === 'function' ? f(ctx) : undefined; } : options.contextMenu,
      load: options.load ? (r, s) => opts.current.load!(r, s) : undefined,
    });
    return () => sch.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const first = useRef(true);
  const rKey = JSON.stringify(options.resources);
  const eKey = JSON.stringify(options.events ?? null);
  const bKey = JSON.stringify(options.bands ?? null);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    sch.current?.setResources(options.resources);
    if (options.events) sch.current?.setEvents(options.events);
    if (options.bands) sch.current?.setBands(options.bands);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rKey, eKey, bKey]);
  useEffect(() => { if (options.view && sch.current && sch.current.view !== options.view) sch.current.setView(options.view); }, [options.view]);
  // days / date для вида 'days' меняют период без пересоздания
  const dateKey = options.date == null ? '' : String(new Date(options.date as never).getTime());
  const firstRange = useRef(true);
  useEffect(() => {
    if (firstRange.current) { firstRange.current = false; return; }
    const h = sch.current;
    if (!h) return;
    if (options.view === 'days' || h.view === 'days') h.setRange(options.date ?? h.range.start, options.days ?? h.days);
    else if (options.date != null) h.setDate(options.date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.days, dateKey]);
  return <div ref={host} className={className} />;
}

/* ── Выдача заказов ────────────────────────────────────── */
export interface PickupDeskProps extends PickupDeskOptions {
  className?: string;
  /** выбранный заказ (id) — управляемый выбор карточки */
  selected?: string | null;
}
/** Рабочее место выдачи: обёртка над createPickupDesk. Новые `orders` применяются через setOrders (отметки проверки состава сохраняются), колбэки берутся из последнего рендера. */
export function PickupDesk({ className, selected, ...options }: PickupDeskProps) {
  const host = useRef<HTMLDivElement>(null);
  const desk = useRef<PickupDeskHandle | null>(null);
  const opts = useRef(options);
  opts.current = options;
  useEffect(() => {
    const cb = <K extends keyof PickupDeskOptions>(k: K) => ((...a: unknown[]) => (opts.current[k] as ((...x: unknown[]) => unknown) | undefined)?.(...a)) as PickupDeskOptions[K];
    desk.current = createPickupDesk(host.current!, {
      ...opts.current,
      onIssue: cb('onIssue'), onCall: cb('onCall'), onItemToggle: cb('onItemToggle'), onNotFound: cb('onNotFound'),
      beforeIssue: options.beforeIssue ? cb('beforeIssue') : undefined,
      issueLabels: options.issueLabels ? cb('issueLabels') : undefined,
    });
    if (selected !== undefined) desk.current.select(selected);
    return () => { desk.current?.destroy(); desk.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const first = useRef(true);
  const key = JSON.stringify(options.orders ?? null, (_k, v: unknown) => (v instanceof Date ? +v : v));
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    desk.current?.setOrders((options.orders ?? []) as PickupOrder[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const firstSel = useRef(true);
  useEffect(() => {
    if (firstSel.current) { firstSel.current = false; return; }
    if (selected !== undefined) desk.current?.select(selected);
  }, [selected]);
  return <div ref={host} className={className} />;
}

export interface QueueBoardProps extends QueueBoardOptions { className?: string }
/** Экран очереди для клиентов: обёртка над createQueueBoard. Новые `cooking` / `ready` применяются через setOrders (новые готовые подсвечиваются и звучат, как в JS). */
export function QueueBoard({ className, ...options }: QueueBoardProps) {
  const host = useRef<HTMLDivElement>(null);
  const board = useRef<QueueBoardHandle | null>(null);
  const opts = useRef(options);
  opts.current = options;
  useEffect(() => {
    board.current = createQueueBoard(host.current!, { ...opts.current, sound: typeof options.sound === 'function' ? () => { const s = opts.current.sound; if (typeof s === 'function') s(); } : options.sound });
    return () => { board.current?.destroy(); board.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const first = useRef(true);
  const key = JSON.stringify([options.cooking ?? null, options.ready ?? null], (_k, v: unknown) => (v instanceof Date ? +v : v));
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    board.current?.setOrders({ cooking: options.cooking ?? [], ready: options.ready ?? [] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div ref={host} className={className} />;
}

/* ── Детали задачи (правая панель чата задачи) ─────────── */
export interface TaskDetailsProps extends TaskDetailsOptions { className?: string }
/** Обёртка над createTaskDetails: новые `task` / `actions` применяются через setTask / setActions, колбэки берутся из последнего рендера. */
export function TaskDetails({ className, ...options }: TaskDetailsProps) {
  const host = useRef<HTMLDivElement>(null);
  const details = useRef<TaskDetailsHandle | null>(null);
  const opts = useRef(options);
  opts.current = options;
  useEffect(() => {
    const cb = <K extends keyof TaskDetailsOptions>(k: K) => ((...a: unknown[]) => (opts.current[k] as ((...x: unknown[]) => unknown) | undefined)?.(...a)) as TaskDetailsOptions[K];
    details.current = createTaskDetails(host.current!, {
      ...opts.current,
      onOpen: options.onOpen ? cb('onOpen') : undefined, onAction: cb('onAction'), onItemToggle: options.onItemToggle ? cb('onItemToggle') : undefined,
      onItemPhoto: options.onItemPhoto ? cb('onItemPhoto') : undefined, onLinkClick: options.onLinkClick ? cb('onLinkClick') : undefined, onPhoneClick: options.onPhoneClick ? cb('onPhoneClick') : undefined,
    });
    return () => { details.current?.destroy(); details.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const first = useRef(true);
  const taskKey = JSON.stringify(options.task, (_k, v: unknown) => (v instanceof Date ? +v : v));
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    details.current?.setTask(options.task as TaskSliderTask);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskKey]);
  const firstActions = useRef(true);
  const actionsKey = (options.actions ?? []).join(',');
  useEffect(() => {
    if (firstActions.current) { firstActions.current = false; return; }
    details.current?.setActions((options.actions ?? []) as TaskAction[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionsKey]);
  return <div ref={host} className={className} />;
}

/* ── Экран блокировки ──────────────────────────────────── */
export interface LockScreenProps extends LockScreenOptions {
  /** показать экран; после успешного кода вызывается onUnlock — выставьте open={false} */
  open: boolean;
}
/** Экран блокировки с кодом-паролем: обёртка над createLockScreen. Рисуется поверх страницы, сам ничего не рендерит на месте. */
export function LockScreen({ open, ...options }: LockScreenProps) {
  const opts = useRef(options);
  opts.current = options;
  useEffect(() => {
    if (!open) return;
    const lock = createLockScreen({
      ...opts.current,
      onSubmit: (pin, user) => opts.current.onSubmit(pin, user),
      onOtherUser: opts.current.onOtherUser ? () => opts.current.onOtherUser?.() : undefined,
      onUnlock: (user) => opts.current.onUnlock?.(user),
    });
    return () => lock.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return null;
}
