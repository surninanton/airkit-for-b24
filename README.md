# airkit-for-b24

Неофициальный UI-кит для приложений Битрикс24 в стиле портала (дизайн **Air**).

**Демо:** [airkit.appb24.ru](https://airkit.appb24.ru) — все компоненты, экраны приложения, React-пример и страницы сайта.

Три слоя, используйте любой:

| Слой | Что это | Где удобно |
|---|---|---|
| **CSS** (`b24ui.css`) | токены `--b24-*` + классы компонентов `.b24-*` | PHP/Jinja/любые шаблоны |
| **Vanilla JS** (`b24ui.js`, `window.B24UI`) | тосты, модалки, confirm, слайдер, дропдауны, вкладки, сортировка таблиц | серверные шаблоны без фреймворка |
| **React** (`airkit-for-b24/react`) | типизированные компоненты поверх тех же классов | Vite/React-фронты |

Значения токенов (цвета, радиусы, тени, размеры, типографика) сняты с живого портала на Air. Весь CSS, JS, иконки и фон-подложка написаны заново: из Битрикс24 ничего не скопировано.

## Зачем этот проект

Приложения для Битрикс24 открываются прямо внутри портала: в том же окне, рядом с CRM, задачами и лентой. Пользователь не разделяет «портал» и «стороннее приложение». Для него это одна система, и если на одном экране она выглядит аккуратно, а на соседнем как самодельная админка из 2008 года, система целиком кажется сырой.

К сожалению, разработчики сторонних решений для Битрикс24 слишком часто не утруждают себя интерфейсом. Приложения собирают по принципу «и так сойдёт»: голые таблицы, разнобой шрифтов и кнопок, формы без выравнивания, ошибки в виде `alert()`.

Мне не раз попадались приложения, где на одной странице вперемешку свалены полноразмерные скриншоты портала и настройки самого приложения. Этакая инструкция, которая своим видом только мешает разобраться в функционале. Будь это новички, я бы сделал скидку. Но увы: чаще всего это команды, которые в теме уже слишком давно, чтобы им её делать. И таких, как вы сами знаете, на маркетплейсе много.

Обиднее всего, что для приличного результата не нужно ничего особенного. Даже взяв Bootstrap или любой другой готовый набор компонентов, можно за вечер получить аккуратный и понятный интерфейс. Но и этого часто не делают, и такой подход меня, честно говоря, озадачивает: функциональность вложена, а до пользователя она доходит в виде, в котором ей трудно доверять.

В своих приложениях я стараюсь держаться упорядоченной логики и делать интерфейс хотя бы понятным: чтобы человек сразу видел, где он, что может сделать и что произошло после нажатия кнопки. Этот кит вырос из этого стремления. Это набор компонентов, который повторяет визуальный язык самого Битрикс24 (дизайн Air), чтобы приложение выглядело частью портала, а не чужеродной вставкой.

### Отдельный проект для сообщества

Этот кит вырос из моих собственных приложений для Битрикс24. Подход к интерфейсу складывался в них годами, от проекта к проекту. В какой-то момент стало понятно, что это уже не набор стилей под конкретное приложение, а самостоятельная вещь. Я выделил её в отдельный проект и отдаю сообществу.

Идея простая: чтобы сторонние приложения говорили с пользователем на одном языке. Не каждое на своём диалекте, а на визуальном языке самого Битрикс24. Кнопки, формы, таблицы, карточки выглядят и ведут себя так, как пользователь уже привык в портале.

Дальше проект живёт своей жизнью: развивается вместе с приложениями, которые на нём построены, и с теми, кто захочет его использовать. Если вам близка эта идея, берите, пользуйтесь и присылайте улучшения.

### Почему стиль Битрикс24, а не просто Bootstrap

Приложение живёт внутри портала, поэтому родной вид важнее просто красивого: пользователю не нужно переучиваться, кнопки, поля и карточки ведут себя так, как он привык. Значения цветов, радиусов, теней и размеров сняты с живого портала, но весь код, иконки и фон написаны заново. Из Битрикс24 ничего не скопировано.

### Кому подойдёт

Официальный кит Битрикса ([`@bitrix24/b24ui`](https://bitrix24.github.io/b24ui/)) сделан под Vue/Nuxt. Этот работает и в React, и в обычных серверных шаблонах (PHP, Jinja): подключаете один CSS и один скрипт, и формы остаются обычными HTML-формами, которые уходят на сервер как есть.

### Что внутри

Не только кнопки и поля, но и то, что обычно приходится писать самому: канбан с перетаскиванием, фильтр, который сразу превращается в REST-фильтр для `crm.*.list`, выбор сотрудников, загрузка файлов, карточка с редактированием полей, таймлайн, подгонка фрейма приложения под контент.

### Статус

Кит уже работает в реальном приложении. Именно там всплыли и были исправлены тонкости работы во фрейме портала: высота и ширина фрейма, модалки у места клика. При этом версия пока 0.x: API может меняться, автотестов нет, все надписи на русском.

> Это неофициальный проект. Он не связан с компанией «1С-Битрикс» и не поддерживается ею. «Битрикс24» — товарный знак правообладателя.

## Правила кита

Кит не только набор компонентов, но и договорённость о том, как выглядит порядочное стороннее приложение внутри Битрикс24. Лицензия MIT не может обязать им следовать. Но если вы используете кит, пожалуйста, соблюдайте эти правила: ради них он и сделан.

### 1. Блок разработчика: всегда и в одном месте

Пользователь должен с первого взгляда понимать, что перед ним стороннее приложение, чьё оно и куда идти с вопросом. Поэтому в каждом приложении есть блок разработчика:

- **Место:** правый конец верхней строки приложения (служебный угол шапки раздела `aside` или шапка `AppShell`), последним элементом.
- **Логотип:** горизонтальный, **высота 24 px**, ширина до 140 px, SVG или PNG @2x. Для синей подложки Air можно дать светлую версию (`logoOnDark`).
- **Нет горизонтального логотипа** (квадратный или вертикальный): иконка **24×24** плюс название компании текстом. На узких экранах остаётся только иконка.
- **Меню по клику:**
  - заголовок: название и версия приложения, «Разработчик: …»;
  - **Поддержка:** «Мои обращения» и «Новое обращение» (страница, слайдер или ссылка);
  - **Политика конфиденциальности;**
  - Лицензионное соглашение (`license`), Контакты (`contacts`) — по желанию;
  - Сайт разработчика, Приложение в Маркетплейсе (по желанию).
- **Обязательно:** название, поддержка, политика конфиденциальности (`links.privacy`, а не в `extra`). Если чего-то не хватает, кит пишет предупреждение в консоль (`checkVendor`).
- **Из кода:** `createVendor(container, { name, logo, logoOnDark, icon, app: { name, version }, links: { support, newTicket, privacy, license, contacts, site, marketplace }, extra, onDark, counter, sameOrigin })` — то же без шапки раздела; ссылка — адрес или функция (например, открыть слайдер с обращениями). Handle: `open()`, `close()`, `setCounter(n)`, `destroy()`. `getVendor(el)` вернёт handle блока, который собрала автоинициализация (`[data-b24-vendor]`).

```html
<div class="b24-page-header__aside">
  …
  <span data-b24-vendor>
    <script type="application/json">
    { "name": "Кедр Софт", "logo": "/img/logo.svg", "logoOnDark": "/img/logo-white.svg", "icon": "/img/icon.svg",
      "app": { "name": "Планировщик", "version": "1.4.0" },
      "links": { "support": "/support", "newTicket": "/support/new", "privacy": "https://example.com/privacy",
                 "contacts": "https://example.com/contacts", "site": "https://example.com", "marketplace": "https://…" } }
    </script>
  </span>
</div>
```

```tsx
// React: проп vendor у <PageHeader> или <AppShell> сам ставит блок последним справа
<AppShell vendor={{ name: 'Кедр Софт', logo, logoOnDark, icon, app: { name: 'Мини-CRM', version: '0.9.2' },
  links: { support: () => openSidePanel({ title: 'Мои обращения', content }), privacy: '…', contacts: '…' } }} … />
```

Ссылка может быть URL (откроется в новой вкладке) или функцией: например, открыть слайдер со списком обращений прямо в приложении.

**Непрочитанные ответы поддержки.** Красная наклейка на кнопке блока (перед шевроном, остаётся и на телефоне, где видна только иконка) и у пункта «Мои обращения». Начальное значение — `counter` в конфиге или `data-counter="3"` у `[data-b24-vendor]`; потом:

```js
B24UI.getVendor('[data-b24-vendor]').setCounter(5);   // 0 — скрыть, больше 99 — «99+»
// или без доступа к блоку:
el.dispatchEvent(new CustomEvent('b24:vendor-counter', { detail: { count: 5 } }));
```

В React — проп `counter` у `<Vendor>` (блок не пересоздаётся). `getVendor` принимает контейнер, кнопку или селектор.

**Ссылки своего сайта.** По умолчанию все ссылки меню открываются в новой вкладке: внутри фрейма Битрикс24 ссылка на `/…` иначе открылась бы в самом фрейме. На сайте разработчика задайте `"sameOrigin": "self"` — ссылки на `/…` и на тот же домен откроются в этой же вкладке, внешние по-прежнему в новой.

### 2. Шапка раздела: как в портале

Приложение выглядит как раздел портала, если его шапка устроена как в CRM и Задачах. Порядок задаёт компонент `createPageHeader` / `<PageHeader>` (и CSS `.b24-page-header`), переставить слоты нельзя:

```
[Обзор] [Действия] [Журнал 11] [Поддержка]                       сведения о портале  [Разработчик ▾]
Обращения портала  [+ Создать ▾]  [Все ▾]  [фильтр и поиск ………]                                 [⚙]
[Список|Доска]  [2 Без ответа] [0 Мои]                                                   [Роботы] [•••]
```

- вкладки приложения — меню раздела, первой строкой (как «Сделки · Товары · Клиенты» в CRM);
- «Создать» сразу после заголовка, затем селекторы и фильтр; справа только кнопки-иконки (`tools`), второстепенное (`extra`) и служебный угол с блоком разработчика (`aside`);
- `init()` и `<PageHeader>` пишут в консоль замечание, если основная кнопка или фильтр стоят справа (`checkLayout()`).

Все правила и примеры для агентов — в [`AGENTS.md`](AGENTS.md), он же лежит в `dist/AGENTS.md`. В CLAUDE.md своего приложения достаточно строки: «UI — по правилам из …/dist/AGENTS.md».

### Раздел и подразделы: как CRM в Битрикс24

В левом меню — только разделы («CRM», «Расписание смен»). Подразделы раздела («Сделки · Счета · Компании · Контакты») — **меню раздела** над заголовком, а не вложенные пункты сайдбара.

- **Сайдбар**: пункт раздела подсвечен на всех его подстраницах — `aria-current="page"` (или `"true"`, или `.is-active`) ставит сервер / роутер по префиксу адреса; в React — `<SidebarItem active>`. Вложенных пунктов в сайдбаре нет.
- **Меню раздела**: `menu` у `createPageHeader` / `<PageHeader>` (или разметка `.b24-page-header__nav > nav.b24-topnav.b24-page-header__menu`). Текущий подраздел — `active` / `aria-current="page"`, счётчик — `counter` / `<span class="b24-counter">` внутри пункта.
- **В шапке оболочки** (на одной линии с брендом, как в Битрикс24): `<TopNav>` / `.b24-topnav` прямо в `.b24-shell__header`; на телефоне меню переносится отдельной строкой во всю ширину.
- **«Ещё ▾»**: пункты, что не помещаются по ширине, сами уходят в выпадающее меню «Ещё» со своими счётчиками; сумма счётчиков — на «Ещё»; открытый подраздел остаётся на виду, пока помещается рядом с «Ещё», иначе уходит в меню, а «Ещё» подсвечена и подписана им («Ведомости ▾»). Работает в шапке раздела и `<TopNav>`, для своей разметки — `.b24-topnav[data-b24-more]` или `initTopnavMore(nav)`; выключить — `data-b24-more="off"`.
- **Вид страницы** (Канбан · Список · Дела) — вторая строка шапки: `views` или `.b24-tabs.b24-tabs--glass` (на тёмной подложке, сам по себе с отступами и скруглением) / `.b24-tabs--pills` на светлой.

```html
<aside class="b24-shell__sidebar"><nav class="b24-sidebar">…
  <a class="b24-sidebar__item" href="/staff/schedule/" aria-current="page">Расписание смен</a>   <!-- и на /staff/schedule/team/ -->
</nav></aside>
<header class="b24-page-header">
  <div class="b24-page-header__nav">
    <nav class="b24-topnav b24-page-header__menu" aria-label="Разделы">
      <a class="b24-topnav__item" href="/staff/schedule/" aria-current="page">Расписание</a>
      <a class="b24-topnav__item" href="/staff/schedule/team/">Состав смен <span class="b24-counter">3</span></a>
      <a class="b24-topnav__item" href="/staff/schedule/wishes/">Пожелания</a>
    </nav>
  </div>
  <div class="b24-page-header__main"><h1 class="b24-page-header__title">Расписание</h1>…</div>
  <div class="b24-page-header__sub">
    <div class="b24-page-header__views"><div class="b24-tabs b24-tabs--glass" data-b24-tabs>
      <button class="b24-tabs__item" data-b24-tab="week" aria-selected="true">Неделя</button><button class="b24-tabs__item" data-b24-tab="month">Месяц</button>
    </div></div>
  </div>
</header>
```

## Быстрый старт

```bash
npm install
npm run dev      # витрина: каталоги компонентов demo/index.html (основа), forms.html, lists.html, overlays.html; экраны, модули, сайт — меню слева; demo/react.html — React CRM-пример
npm run build:demo   # сборка витрины в dist-demo/ (её публикует .github/workflows/pages.yml на airkit.appb24.ru)
npm run build    # dist/: b24ui.css, b24ui.min.css, tokens.css, b24ui.js (IIFE), js/, react/, icons/ (ESM + d.ts)
```

Тесты поведения — Playwright на демо-страницах, на ширине 1280 и 390px (сервер поднимается сам):

```bash
npm test         # сайт, экраны, редакторы, элементы управления и компоненты приложения на 1280 и 390px
```

Изменения по версиям — в [CHANGELOG.md](CHANGELOG.md).

## PHP / серверные шаблоны

```html
<link rel="stylesheet" href="/assets/b24ui.min.css">
<script src="/assets/b24ui.js" defer></script>

<body class="b24-root">
  <div class="b24-app b24-app--air">
    <header class="b24-page-header">
      <div class="b24-page-header__main">
        <h1 class="b24-page-header__title">Журнал</h1>
        <div class="b24-page-header__create"><button class="b24-btn b24-btn--success">Создать</button></div>
      </div>
    </header>

    <div class="b24-card">
      <div class="b24-card__header"><h2 class="b24-card__title">Правила</h2></div>
      <div class="b24-card__body">…</div>
    </div>
  </div>
</body>
```

Декларативные атрибуты (инициализируются автоматически, повторный `B24UI.init(root)` безопасен):

| Атрибут | Эффект |
|---|---|
| `data-b24-dropdown="#menu"` | кнопка открывает `.b24-popup` с `.b24-menu` |
| `data-b24-tabs` + `data-b24-tab="id"` / `data-b24-tab-panel="id"` | вкладки |
| `table[data-b24-sortable]` + `th[aria-sort]`, `input[data-b24-check-all]` | сортировка и «выбрать все» (события `b24:sort`, `b24:selection`) |
| `data-b24-dismiss` | закрывает ближайший `.b24-alert` |
| `data-b24-tooltip="Текст"` | тултип (только CSS) |
| `data-b24-shell-toggle` | свернуть сайдбар `.b24-shell` (на мобильном — открыть меню). Место бургера — строка логотипа: `<div class="b24-sidebar__brand"><button class="b24-sidebar__toggle" data-b24-shell-toggle aria-label="Меню">…</button><a class="b24-sidebar__brand-link" href="/"><span class="b24-sidebar__brand-mark">24</span><span class="b24-sidebar__brand-text">Мой портал</span></a></div>` (логотип-ссылка — рядом с кнопкой, не вокруг неё; без ссылки — те же `span` прямо в `__brand`; в React — `<Sidebar brandHref="/">`); в свёрнутом сайдбаре он встаёт вместо логотипа, а такая же кнопка в `.b24-shell__header` остаётся только на мобильном |
| `input[data-b24-datepicker]` | календарь; `="range"` — период в одном поле, `data-b24-to="#id"` — второе поле, `data-min`/`data-max` (дата или `today`), `data-time` |
| `[data-b24-kanban]` | drag & drop карточек `.b24-kanban-card[data-id]` между `.b24-kanban__column[data-column]`; цвет колонки — `data-color`; событие `b24:kanban-move` (`preventDefault()` — откат). Нужен **либо** атрибут, **либо** `enableKanbanDnd(board)`; повторный вызов безопасен — обработчики не дублируются |
| `select.b24-select` | **всегда список кита**, системного выпадающего списка в ките нет: `init()` и наблюдатель за DOM подхватывают каждый `select.b24-select`, в том числе созданный позже (innerHTML, свой JS). Сам `<select>` остаётся в форме и хранит значение, `change` приходит как обычно. Длинный список (больше 7 вариантов) — **подсказка при вводе**: поле текстовое, набранное фильтрует список, Enter / клик выбирает; короткий — список по клику. Группы — `optgroup`, теги — `multiple`. `data-search="false"` — без поиска, `data-typeahead="false"` — поиск внутри списка, `data-b24-native` — оставить системный. Подпись — `label[for]` или обёртка `<label class="b24-field">`: клик по подписи ставит фокус в поле кита, системный список не открывается (с 0.157.0) |
| `[data-b24-entity-selector]` | выбор сотрудников/отделов/сущностей тегами; конфиг `TagSelectorOptions` в JSON; `name` → скрытые поля формы |
| `[data-b24-uploader]` | загрузчик: `data-name`, `data-url`, `data-accept`, `data-max-size` (МБ), `data-single`, `data-view="grid"`; без `data-url` файлы уходят с формой |
| `[data-b24-editor]` | карточка с полями (как «О сделке»); JSON `EntityEditorOptions`; событие `b24:editor-save` (`preventDefault()` + `detail.resolve()` / `reject(err)`) |
| `input[data-b24-timepicker]` | выбор времени `HH:MM`: попап часы/минуты, `data-step` (1/5/10/15/30, по умолчанию 15), `data-min`, `data-max`, `data-hide-disabled="true"` — не выводить часы и минуты вне диапазона, `data-strict="false"` — разрешить некратные минуты; ввод «9», «930», «9:30», «09.30»; ↑/↓ — ±шаг |
| `[data-b24-multi]` | несколько значений тегами: `data-type="time"` (редактор — timepicker) или `"select"` (варианты — `<option>` внутри); `data-name` → скрытые поля `name[]`, `data-max` — сколько значений, `data-values="09:00,14:30"`, `data-unique`, `data-sort`, `data-min-time`/`data-max-time`; событие `b24:multi-change` |
| `table[data-b24-grid="ключ"]` | грид как в Б24: ширина столбцов (двойной клик по границе — по содержимому), перетаскивание столбцов, ⚙ — видимость; всё сохраняется в `localStorage` под ключом. Столбцы — `th[data-key]`, строки — `tr[data-id]`. JSON-конфиг внутри `.b24-table-wrap`: `rowActions` (меню ☰; `tr[data-actions="edit,delete"]` ограничивает пункты, `tr[data-actions=""]` — без меню; подпись и значок на строку — `tr[data-action-labels='{"edit":"Задать"}']` / `data-action-icons` или `label`/`icon` функцией `(tr) => …`), `groupActions` (панель «Отмечено: N»; без чекбоксов в таблице или при `selectable: false` счётчик не показывается). Начальные ширины — `th[data-width="170"]` (пока пользователь не менял ширину; «Сбросить настройки» возвращает к ним). Закрепление слева — `th[data-pinned]` или 📌 в ⚙ (закреплённые всегда стоят в начале порядка — так они прилипают слева сплошной группой). Итоги в `<tfoot>` размечаются как строки: служебные ячейки, порядок, скрытие, ширины, закрепление (ячейка с `colspan` на месте, её `colspan` уменьшается при скрытии столбцов). Раскрываемые строки — `tr[data-parent="id"]` (скрыты, у родителя ▸ в первом видимом столбце, `data-expanded` — раскрыт сразу, `data-expandable` — ▸ без дочерних в разметке; `toggleRow(id)`, событие `b24:row-toggle { id, row, expanded }`; `initSortableTable` держит дочерние за родителем). Редактирование в ячейке — `th[data-edit="text|number|select|date"]` (+ `data-edit-options` для select, сырое значение — `td[data-value]`). События `b24:row-action`, `b24:group-action`, `b24:grid-change`, `b24:cell-edit` |
| `[data-b24-composer]` | композер таймлайна; событие `b24:composer-submit` `{ text, tab }`; если `onSubmit` отклонился — `b24:composer-error` `{ text, tab, error }`, текст остаётся в поле. Вкладка-меню («Шаблоны ▾»): кнопка в `.b24-tabs` с `data-b24-composer-menu="templates"` (без `data-b24-composer-tab`, с `aria-haspopup="menu"`) — режим поля не меняет, по клику событие `b24:composer-menu` `{ menu, button, tab }`: откройте `openMenuUnder(button, items)` сами. Эта вкладка прилипает к правому краю строки вкладок; на телефоне длинные названия вкладок-шаблонов обрезаются многоточием |
| `[data-b24-filter]` | фильтр; конфиг `FilterOptions` в `<script type="application/json">` внутри; событие `b24:filter-apply` с готовым REST-фильтром |

Императивный API:

```js
B24UI.toast('Сохранено', { type: 'success' });
B24UI.toast('Удалено', { action: { label: 'Отменить', onClick: restore } });
const ok = await B24UI.confirm('Удалить сделку?', { danger: true, okText: 'Удалить' });
const m = B24UI.modal({ title: 'Настройки', content: node, buttons: [{ text: 'Сохранить', variant: 'success', onClick: save }] });
const panel = B24UI.openSidePanel({ title: 'Сделка #42', content: node, air: true, footer });
// содержимое окна и панели инициализируется само (data-b24-rating, -datepicker, -combobox… из <template>); autoInit: false — выключить
// content-строка вставляется как текст (защита от XSS); готовую разметку — через B24UI.html('<p>…</p>') или DOM-узел
// onClick кнопки вернул промис — у неё загрузка, остальные кнопки окна заблокированы до завершения; false — окно не закрывается
B24UI.setTheme('dark');            // light | dark | auto
B24UI.setAirPreset('violet');      // blue | violet | teal | graphite
B24UI.bx24.autoFitFrame();         // высота фрейма = высота контента (растёт и уменьшается); во фрейме модалки и тосты — у места клика
B24UI.bx24.scrollParent(0);        // прокрутить страницу портала к началу приложения

B24UI.datepicker(input, { mode: 'range', min: new Date() });
B24UI.createCalendar(box, { mode: 'range', min: new Date(), footer: true, onRangeSelect: (r) => load(r) }); // сетка календаря без попапа; single — value, withTime, onSelect
B24UI.enableKanbanDnd(board, { onMove: async (m) => (await save(m)) !== false }); // false → карточка вернётся
// повторный вызов для той же доски не навешивает обработчики второй раз, а заменяет опции; колонки с data-color красит сам
B24UI.paintKanbanColumns(board);   // после перерисовки innerHTML — перекрасить шапки (--column-color, --column-text)
// «+ Быстрый элемент», как на портале: <button class="b24-kanban__add b24-kanban__add--round"> под шапкой колонки
B24UI.enableKanbanQuickAdd(board, {
  fields: [{ name: 'title', placeholder: 'Имя', required: true }, { name: 'vacancy', type: 'select', options }],
  onSave: async (values, columnId) => { await api.add(values, columnId); },  // Enter — сохранить и ввести ещё, Esc — закрыть
});
// выбор стадии в карточке: одна строка с прокруткой, края затухают, текущая — по центру
B24UI.stagePicker(el, { stages: [{ id: 'new', title: 'Отклик', color: '#2fc6f6' }, …], value: 'new', onChange: (id, prev) => save(id) }); // false → вернуть
B24UI.createFilter(el, { fields, presets, submit: 'get' });  // 'get' → ?filter[STAGE_ID]=NEW… для $_GET
```

Зоны сброса для стадий, которых нет на доске (скрытые «Выполнен», «Отменён»): `enableKanbanDnd(board, { dropZones: [{ id: 'F', title: 'Выполнен', color: '#29AD49' }, { id: 'C', title: 'Отменён', variant: 'danger' }], onMove })`. Полоса зон появляется внизу видимой части доски только во время перетаскивания, зона под курсором подсвечивается; на узком экране зоны переносятся на несколько строк. Бросок вызывает тот же `onMove({ id, from, to: 'C', index: 0, zone: true })`; `false` возвращает карточку, при успехе в vanilla-режиме карточка убирается с доски. С клавиатуры (Alt+стрелки) зоны недоступны. React: `<Kanban dropZones={…} />`.

`openKanbanQuickAdd(column, { fields, onSave(values, columnId), keepOpen, submitText, onClose })` — та же форма быстрого добавления в конкретной колонке, из своего кода (например, по своей кнопке). Повторный вызов — фокус на уже открытой форме. Handle: `{ element, close }`.

### Расписание: время запуска

```html
<form method="post">
  <input class="b24-input" name="DATE_FROM" data-b24-datepicker data-b24-to="#to"> — <input class="b24-input" id="to" name="DATE_TO">
  <div data-b24-multi data-type="time" data-name="TIMES" data-max="6" data-step="15" data-values="09:00,14:30"></div>
  <div data-b24-multi data-type="select" data-name="DAYS"><option value="1" selected>Пн</option><option value="2">Вт</option>…</div>
</form>
<!-- POST: TIMES[]=09:00&TIMES[]=14:30&DAYS[]=1 -->
```

JS: `B24UI.timepicker(input, { step, min, max, hideDisabled, strict, slots, onChange, onSelect })` → `{ open, close, getValue, setValue, setRange(min, max), setSlots(slots), destroy }` (`setRange('14:30', '22:00')` меняет диапазон без пересоздания, значение в поле не трогает). `slots: (time) => ({ hint: '2 места', disabled: true })` или карта `{ '12:30': { hint: 'нет мест', disabled: true } }` — подпись мелко под минутами и выключенные времена (лимит предзаказов); час выключен, если выключены все его минуты; ручной ввод выключенного времени не принимается. `setSlots(map | fn | null)` — обновить без пересоздания, `B24UI.multiValue(el, { type, options, values, max, unique, sort, name })`.

### Грид (таблица как в Битрикс24)

```html
<div class="b24-table-wrap">
  <table class="b24-table" data-b24-grid="deals" data-b24-sortable>
    <thead><tr>
      <th class="b24-table__cell-check"><label class="b24-check"><input type="checkbox" data-b24-check-all></label></th>
      <th data-key="title" aria-sort="none" data-pinned>Сделка</th>   <!-- закреплён слева -->
      <th data-key="sum" aria-sort="none" data-edit="number">Сумма</th>
      <th data-key="comment" data-hidden>Комментарий</th>   <!-- скрыт по умолчанию -->
      <th data-key="note" data-edit="text">Заметка</th>     <!-- двойной клик / Enter — изменить -->
    </tr></thead>
    <tbody>
      <tr data-id="42">…</tr>
      <tr data-id="42-1" data-parent="42">…</tr>          <!-- дочерняя: скрыта, у 42 появляется ▸; служебные ячейки оставьте пустыми -->
      <tr data-id="43" data-actions="">…</tr>             <!-- без меню ☰ -->
      <tr data-id="44" data-action-labels='{"edit":"Задать"}'>…</tr>
    </tbody>
    <tfoot><tr><td></td><td>Итого</td><td>1 440 000 ₽</td><td></td><td></td></tr></tfoot>   <!-- по ячейке на столбец -->
  </table>
  <script type="application/json">
  { "rowActions": [{ "id": "edit", "label": "Изменить", "icon": "edit" }, { "id": "delete", "label": "Удалить", "icon": "trash", "danger": true }],
    "groupActions": [{ "id": "delete", "label": "Удалить", "variant": "tinted-danger", "confirm": "Удалить отмеченные ({n})?" }] }
  </script>
</div>
```

**Липкая шапка.** Шапка любой таблицы в `.b24-table-wrap` видна при прокрутке страницы: встаёт под закреплённую `.b24-shell__header` (или на отступ `--b24-sticky-top` на `<html>`). Грид включает её сам (`stickyHead: false` / `data-sticky-head="false"` — выключить; `stickyTop: number | () => number` — свой отступ), простые `.b24-table-wrap > table.b24-table` с `<thead>` получают её при `init()` (выключить — `data-sticky-head="false"` на обёртке или таблице), для разметки, созданной позже, — `init(container)` или `enableStickyHead(wrap, table, top?)` (возвращает `destroy`). Горизонтальная прокрутка обёртки, закреплённые столбцы и панель действий работают как раньше; если у обёртки есть своя вертикальная прокрутка (`max-height`), шапка липнет к ней, как обычный `position: sticky`. Сдвиг шапки задаёт scroll-driven animation по таймлайну прокрутки документа (Chrome 115+, Safari 26+): композитор двигает её сам, без задержки на кадр и дрожания при быстрой прокрутке; где поддержки нет — сдвиг по `scroll` + rAF.

Пустое состояние: `initGrid({ empty: { text, title?, icon?, action?: { label, onClick? } } })` (в JSON-конфиге `data-b24-grid` — то же без `onClick`): когда в `tbody` нет строк, в том числе после `replaceRows([])`, грид рисует `.b24-empty` на всю ширину; кнопка вызывает `onClick` или событие `b24:empty-action`. `grid.setEmpty({ … } | null)` — сменить текст по ситуации («Ничего не найдено» по фильтру, «Записей ещё нет» в новой папке).

### Менеджер паролей: поле пароля, секрет в карточке, доступ, папки

```html
<input class="b24-input" name="password" data-b24-password data-generate data-length="20">   <!-- глаз, «сгенерировать», стойкость -->
```

```js
import { initPasswordField, createSecretValue, createAccessEditor, createFolderList } from 'airkit-for-b24';

const pw = initPasswordField(input, { generate: { length: 20, symbols: true }, strength: true, onChange: (value, strength) => {} });
pw.generate(); pw.getStrength(); // { score: 0–3, label: 'Слабый' | 'Средний' | 'Надёжный', bits }

// значение знает только приложение: оно ходит на сервер и пишет журнал
const secret = createSecretValue(cell, {
  onReveal: () => api.reveal(id), onCopy: () => api.copy(id),   // Promise<string>; reject(message) — текст ошибки у значения
  autoHide: 30,            // «скроется через N с»; 0 — не скрывать само
  clearClipboard: 60,      // очистить буфер через 60 с, если в нём всё ещё наше значение (когда браузер даёт прочитать буфер)
  multiline: false, mask: 10, label: 'Пароль',
  emptyText: 'SMS за 15 мин не было',   // onReveal вернул null или '' — подпись вместо маски, без «Копировать»
});
// кнопки по умолчанию только иконками (title/aria-label); labels: true — с подписями «Показать» / «Копировать»
// ошибка (reject) — отдельной строкой под значением, кнопки остаются на месте
cell.append(copyButton('kassa-03', { label: 'Скопировать логин' }));   // та же иконка копирования для логина, адреса, номера
panel.onClose = () => secret.hide();   // при уходе со страницы прячется сам

const access = createAccessEditor(host, {
  subjects: [{ value: 'u1', label: 'Анна Выдумкина', hint: 'Поддержка' }, { value: 'd1', label: 'Отдел продаж', hint: 'Отдел' }],
  levels: [{ value: 'fill', label: 'Только заполнение', hint: 'Подставляет пароль, не показывая' }, { value: 'view', label: 'Просмотр' }, { value: 'edit', label: 'Правка' }],
  value: [{ subject: 'd1', level: 'fill' }],
  inherited: [{ subject: 'u1', level: 'edit', from: 'папка «Общие»' }],   // только для чтения, с пометкой
  name: 'access',           // скрытые поля access[0][subject] / access[0][level]
  onChange: (rows) => {},   // субъект не повторяется: занятые пропадают из выбора
});

const folders = createFolderList(host, {
  items: [{ id: 'all', label: 'Все пароли', icon: 'lock', count: 12, locked: true }, { id: 'buh', label: 'Бухгалтерия', count: 3, group: 'Папки' }],
  active: 'all', onSelect: (id, item) => load(id),
  actions: (item) => [{ label: 'Переименовать', icon: 'edit', onClick: () => rename(item) }, { label: 'Удалить', icon: 'trash', danger: true, onClick: () => remove(item) }],
  onAdd: () => createFolder(),
});
folders.setCount('buh', 4); folders.setActive('buh', { emit: true });
```

Подсветка строк карточки: `.b24-props.b24-props--rows.b24-props--hover` — при наведении строка (название, значение, иконки) подсвечивается `--b24-bg-hover` до краёв карточки (`--b24-props-bleed`, по умолчанию отступ `.b24-card__body`), иконки копирования и «показать» приглушены и проявляются при наведении на строку и при фокусе; на тач-устройствах подсветки нет.

Окно браузерного расширения (`createExtPanel`): панель 340px для popup — записи для текущего сайта с «Заполнить» и чипами действий, статус, подвал.

```js
const panel = createExtPanel(document.body, {
  frame: true,   // скруглённая карточка на светлой подложке: углы окна как у меню расширений Chrome
  portal: 'stage.pizzairoll.ru', role: 'Администратор',
  items: [{ id: 'avito', title: 'Авито', login: 'mv@pizzairoll.ru', actions: [{ id: 'totp', label: 'Код 2FA', icon: 'clock' }, { id: 'backup', label: 'Резервный', icon: 'lock', count: 2 }, { id: 'sms', label: 'SMS', icon: 'sms' }] }],
  status: 'Проверка SMS через 6 с', onRefresh: () => poll(),
  links: [{ label: 'Открыть раздел', href: portalUrl, icon: 'externalLink' }, { label: 'Настройки', onClick: openSettings }],
  onFill: (item) => fill(item), onAction: (id, item) => run(id, item), onOpen: (item) => openCard(item), onCreate: () => create(),
});
panel.setStatus({ text: 'Проверка SMS через {n} с', countdown: 6 });   // число тикает само
panel.setNote('avito', { text: 'Код будет помечен использованным', tone: 'warning', actions: [{ label: 'Взять', primary: true, onClick: take }, { label: 'Отмена', onClick: () => panel.setNote('avito', null) }] });
panel.setState('auth', { text: 'Войдите в раздел сотрудников', action: { label: 'Войти', onClick: login } });   // 'loading' — скелет, 'error' — с «Повторить», null — список
panel.setItems(items, { emptyText: 'Для avito.ru записей нет', emptyExtra: smsBlock }); panel.setRole('Иван Примеров'); panel.setPortal('stage.pizzairoll.ru');
panel.setAction('avito', 'backup', { count: 1, hint: 'только что', dot: 'warning' }); panel.setBusy('avito', true);
```

Двухфакторная аутентификация (`src/js/otp.ts`):

```js
import { createCountdown, initQrInput, parseOtpAuth, createCodeList } from 'airkit-for-b24';

// кольцо (как в Apple Passwords) или полоса до смены кода; left — с сервера, дальше тикает по performance.now()
const ring = createCountdown(host, { period: 30, left: 12.4, size: 'sm', variant: 'ring', label: 'Коды сменятся через {n} с', onCycle: () => refreshCode() });
ring.setLeft(serverLeft); ring.pause(); ring.resume();
// код TOTP группами «123 456», скрывается в момент смены кода, а не через N с от показа
const code = createSecretValue(cell, { onReveal: () => api.totp(id), group: 'digits', mask: 6, countdown: ring, addon: ring.element });   // кольцо — в строке секрета, между статусом и иконками   // граница — из таймера: на смене периода код прячется до onCycle кольца
// без таймера: expiresIn: serverLeft (по performance.now()) и code.setExpiresIn(30) на новый код

// «Загрузить картинку с QR» + вставка скриншота (Ctrl/⌘+V) + ручной ввод; BarcodeDetector, иначе decoder (например, jsQR) или подсказка
initQrInput(host, { paste: true, onResult: (text, { otp, source }) => { if (otp) setup(otp.secret, otp.issuer, otp.period); }, decoder: (canvas) => jsQR(...)?.data ?? null });
parseOtpAuth('otpauth://totp/Example:user@example.com?secret=JBSW…&issuer=Example&period=30'); // → { type, label, issuer, account, secret, digits, period }

// одноразовые коды: «Осталось 3 из 10» (warning при ≤ threshold), использованные зачёркнуты с «кем · когда · как», отменённые наборы свёрнуты
const list = createCodeList(host, {
  items: [{ id: 'c1', label: '№1', state: 'used', usedBy: 'Анна Выдумкина', usedAt: new Date(), usedHow: 'вход с телефона' }, { id: 'c3', label: '№3', state: 'free' }],
  threshold: 2, onReveal: (id) => api.revealCode(id), onTake: (id) => api.takeCode(id), onMark: (id) => api.markCode(id),
  revealUsed: true, revealFree: false,   // «Показать» у использованных (просмотр с журналом); у свободных — только если у item есть code
  takeVariant: 'primary', markLabel: 'Отметить',   // «Взять код» синяя (или 'success'); подпись действия onMark
  footer: [addCodesButton],   // «Взять код» стоит внизу после истории в одном ряду с вашими кнопками (takePlacement: 'header' — у бейджа); list.slots.footer — тот же ряд
  takeMode: 'next',          // одна кнопка «Взять код» в шапке: onTake(null, null) → приложение само reveal(id, code) + update(id, { state: 'used' })
  history: [{ id: 's1', label: 'Набор от 12.03.2026', revokedAt: '…', revokedBy: 'Иван Примеров', items: [...] }],
});
list.update('c3', { state: 'used', usedBy: 'Вы', usedAt: new Date() }); list.reveal('c4', '4471 0928'); list.setItems(items, { left, total });
```

React: `<Countdown period left variant size onCycle>`, `<QrInput onResult paste decoder>`, `<CodeList items history onReveal onTake onMark threshold>`. События: `b24:countdown-cycle`, `b24:qr-result { text, otp, source }`.

Раскладка «папки слева от грида»: `<section class="b24-folders-layout"><div id="folders"></div><div class="b24-table-wrap">…</div></section>` — колонки не растягиваются содержимым (грид прокручивается внутри своего `.b24-table-wrap`), на ≤768px одна колонка, список папок сворачивается в `<select>`. Клавиатура: Tab — по пунктам и их ☰, ↑/↓ и Home/End — между пунктами, Enter/пробел — выбрать, ☰ открывает меню (↑/↓ по пунктам меню, Esc закрывает). У ☰ `aria-label` «Действия с папкой {label}», у активного пункта `aria-current="true"`. React: `<PasswordInput generate strength value onChange>`, `<SecretValue onReveal onCopy autoHide>`, `<AccessEditor subjects levels value onChange inherited>`, `<FolderList items active onSelect actions onAdd>`. События: `b24:password-generate { value }`, `b24:access-change { value }`, `b24:folder-select { id, item }`.

Хранилище состояния. Грид (`b24-grid:<id>`, размер страницы `b24-grid:<id>:pageSize`), «частые» эмодзи (`b24-emoji-recent`), тема (`b24-theme`) и принятое уведомление о cookie пишут через общее хранилище; по умолчанию это localStorage. `B24UI.setStorage({ get(key): string | null, set(key, value: string | null) })` подменяет его, например серверным по пользователю: `get` синхронный (данные отдайте в страницу заранее), `set(key, null)` — удалить ключ, запись может быть fire-and-forget; вызывайте до `init()` / `initGrid`. `setStorage(null)` возвращает localStorage, `getStorage()` — текущее. Порядок запуска: автоинициализация при классическом `<script defer>` ждёт `DOMContentLoaded`, а модуль (`type=module`) инициализирует сразу, поэтому `setStorage` из следующего defer-скрипта успевает; надёжнее задать хранилище до кита — `window.B24UI_CONFIG = { storage: { get, set } }` отдельным скриптом перед китом или `<script src="b24ui.js" data-b24-storage="PirPrefs.storage">` (путь к объекту в `window`). Ошибки `set` в консоль, компонент не падает. Состояние грида — JSON `{ order: string[], widths: Record<string, number> (px), hidden: string[], pinned: string[] }` (ключи — `data-key` столбцов; неизвестные ключи отбрасываются, новые столбцы встают в конец). Что изменилось — `onChange(state)` в `initGrid` (в React — `onGridStateChange`) и событие `b24:grid-change { state }` на таблице. Начальное состояние, главнее хранилища: `initGrid(table, { id, state })`, в React `<Table initialGridState>`.

Сохранение ячейки на сервер (vanilla): слушайте `b24:cell-edit`, вызовите `e.preventDefault()`, затем `e.detail.resolve('что показать')` или `e.detail.reject('текст ошибки')`. Пока идёт запрос, в ячейке крутится индикатор. При ошибке поле остаётся открытым, текст ошибки виден под ним. Enter сохраняет, Esc отменяет, Tab переходит к следующей редактируемой ячейке строки. Можно и через опцию `onCellEdit` в `initGrid`. Возврат (`resolve(x)` / `return x`) — текст ячейки, он экранируется; готовую разметку — только `{ html: '…' }` (тип `CellEditDisplay`).

```tsx
// столбцы: { key: 'title', pinned: true, … }, { key: 'sum', editable: { type: 'number', value: (r) => String(r.sum) } }
<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} selectable selected={sel} onSelectionChange={setSel}
  onCellEdit={async (row, key, value) => { await api.update(row.id, key, value); /* throw — ошибка под полем */ }}
  stateKey="deals" resizable reorderable columnSettings
  rowActions={(row) => [{ label: 'Открыть', icon: 'eye', onClick: () => open(row) }]}
  groupActions={[{ id: 'delete', label: 'Удалить', variant: 'tinted-danger', confirm: 'Удалить ({n})?', onClick: (ids) => remove(ids) }]} />
```

**Панель отмеченных и массовое редактирование (React, как в Б24).** Шапка таблицы видна при прокрутке страницы (`stickyTop` — отступ под закреплённой шапкой приложения), панель с отмеченными прилипает к низу окна:

```tsx
<DataTable … selectable total={140} groupScope                    // «Отмечено: 3 из 140», чекбокс «Для всех»
  groupActions={[
    { id: 'delete', label: 'Удалить', icon: 'trash', variant: 'tinted-danger', confirm: 'Удалить ({n})?', onClick: (ids, { scope }) => remove(scope === 'filter' ? 'all' : ids) },
    { id: 'export', label: 'Выгрузить', menu: true, onClick: (ids, { scope }) => exportRows(ids, scope) },   // в выпадающий список «— Действия —»
  ]}
  onRowsEdit={async (changes) => {            // «Редактировать»: все видимые editable-столбцы отмеченных строк — поля; Enter — сохранить, Esc — отмена
    const res = await api.bulkUpdate(changes.map((c) => ({ id: c.key, ...c.values })));
    return res.errors;                         // { [rowKey]: { [columnKey]: 'текст под полем' } } или ничего
  }} />
```

Действия с уточнением в панели и постраничный вывод (как в админке Битрикса):

```tsx
<DataTable … pageSize={size} onPageSizeChange={setSize} page={page} pages={pages} onPageChange={setPage}   // «Показывать по» и страницы — справа в нижней панели
  groupActions={[
    { id: 'move', label: 'Перенести в раздел', menu: true,
      params: [{ key: 'section', type: 'tree', required: true, options: [{ value: '0', label: 'Верхний уровень' }, { value: '5', label: 'Пицца', level: 1 }] }],
      onClick: async (ids, { scope, values }) => { await api.move(ids, scope, values.section); } },          // промис — «Применить» в loading, throw — текст на панели
    { id: 'price', label: 'Изменить цену', menu: true,
      params: [{ key: 'dir', type: 'segmented', defaultValue: 'up', options: [{ value: 'up', label: 'Увеличить' }, { value: 'down', label: 'Уменьшить' }] },
               { key: 'n', type: 'number', required: true, min: 0 }, { key: 'unit', type: 'segmented', defaultValue: 'pct', options: [{ value: 'pct', label: '%' }, { value: 'rub', label: '₽' }] }],
      onClick: (ids, { values }) => api.price(ids, values) },
    { id: 'param', label: 'Параметры товара', menu: true,        // зависимые поля: тип значения зависит от выбранного поля
      params: (v) => [{ key: 'field', type: 'select', required: true, options: fields }, ...(v.field ? [valueParam(v.field)] : [])],
      onClick: (ids, { values }) => api.setParam(ids, values.field, values.value) },
  ]} />
```

#### Открытие записи кликом по строке

Как в списках Битрикс24: клик по строке открывает запись.

- **Со ссылкой**: `<tr data-id="42" data-href="/deal/42/">` — переход по ссылке; Ctrl/⌘-клик или средняя кнопка — новая вкладка.
- **Своим кодом**: `<table data-b24-grid="deals" data-row-open>` (или `rowOpen: true`) — для всех строк; слушайте `b24:row-open { id, row, href, newTab }`. Или колбэк `onRowOpen(id, row, event)` в `initGrid` — тогда переход по `data-href` не делается.
- **Не открывают** клики по ссылкам, кнопкам, полям, чекбоксу, ☰, редактируемым ячейкам и по `[data-no-open]`, а также выделение текста. `e.preventDefault()` в `b24:row-open` отменяет переход, `tr[data-open="false"]` — строку не открывать.
- **React**: `onRowClick={(row) => open(row)}` у `DataTable`.

#### Подвал грида: действия, «Всего», страницы

Под таблицей — одна панель, как в списках Битрикс24: «Отмечено: N / M», «Всего: N» (или ссылка «Показать количество»), кнопки действий и постраничный вывод. Панель прилипает к низу окна, пока таблица на экране.

```json
{ "groupActions": [
    { "id": "stop", "label": "Остановить", "variant": "secondary" },
    { "id": "delete", "label": "Удалить", "variant": "tinted-danger", "confirm": "Удалить отмеченные ({n})?" },
    { "id": "stop-filter", "label": "Остановить по фильтру ({total})", "when": "none" },
    { "id": "delete-filter", "label": "Удалить по фильтру ({total})", "variant": "tinted-danger", "when": "none", "hint": "Сначала выберите фильтр" } ],
  "total": 4210,
  "pagination": { "page": 1, "pageSize": 50, "pageSizes": [20, 50, 100, 200, 500], "mode": "both" } }
```

- **`when`** у действия: `selected` (по умолчанию) — только когда есть отмеченные, `none` — когда ничего не отмечено («по фильтру»), `always`. В подписи и подтверждении: `{n}` — отмечено, `{total}` — всего.
- **Событие то же**: `b24:group-action { action, ids, scope }` / `onGroupAction(action, ids)`; у действий «по фильтру» `ids` пустой, `scope: 'filter'`. Без `confirm` встроенного подтверждения нет — показывайте своё.
- **`disabled`** — `true` или функция `({ selected, total }) => boolean` (в JS); `hint` — подсказка у кнопки.
- **Панель видна всегда**, если есть действия «по фильтру» или пагинация; `actionPanel: 'auto'` — только при отметке.
- **Всего**: `total` или `onCountRequest: () => Promise<number>` — тогда вместо числа ссылка «Показать количество»; `grid.setTotal(n)`.
- **Страницы**: номера (`mode: 'pages'`), «Показать ещё» (`'more'`) или оба (`'both'`). Размер страницы запоминается в localStorage вместе с состоянием грида. События `b24:page-change { page, pageSize }`, `b24:page-size-change { pageSize }` — или колбэки `onPageChange`, `onPageSizeChange`.
- **Пейджер после «Показать ещё»** (`mode: 'both'`): текущая страница — порция, которая сейчас под шапкой таблицы (грид помнит первую строку каждой подгруженной порции и следит за прокруткой: вниз номер растёт, назад вверх уменьшается); остальные подгруженные помечены `.is-loaded` без заливки; «›» ведёт за последнюю подгруженную, «‹» — на страницу перед первой; в `b24:load-more` есть `next` (какую страницу грузить) и `from`, ответ может вернуть `{ rows, hasMore, page }`, если сервер считает страницы сам. Переход по номеру и смена размера страницы начинают серию заново.
- **«Показать ещё»**: `onLoadMore: () => Promise<html | tr[] | { rows, hasMore, page? }>` или, для серверных шаблонов, событие `b24:load-more` — ответьте сразу промисом: `e.detail.respond(fetch(…).then((r) => r.text()))`. Новые строки встают в тот же `tbody`: отметка, «выбрать все», ☰-меню и счётчики работают; `hasMore: false` прячет кнопку.
- **Размер страницы из localStorage**: если сохранённый размер отличается от отрисованного сервером, после инициализации приходит `b24:page-size-change { pageSize, restored: true }` (и `onPageSizeChange`). Подписывайтесь до `DOMContentLoaded` — инлайн-скриптом или модулем.
- **Доступ к гриду из автоинициализации**: `B24UI.getGrid(table | '#selector')` → методы `replaceRows(html | tr[], { hasMore, total, page })` (заменить строки, например первой порцией нового размера), `appendRows(…)`, `getSelectedIds()`, `clearSelection()`, `setTotal(n)`, `setPagination({…})`, `getPagination()`. После вставки строк счётчики, «выбрать все» и «Показать ещё» обновляются сами.
- **Во фрейме портала** у документа нет своего скролла, и где низ окна — фрейм не знает. Поэтому там панель стоит сразу под таблицей, а в длинной таблице (выше 600px) при отметке строки всплывает рядом с местом клика.

### Выбор сотрудников из портала

```js
// внутри приложения Битрикс24: поиск идёт через REST user.search
B24UI.createTagSelector(el, { name: 'ASSIGNED_BY_ID', load: B24UI.bx24UserLoader(), tabs: [{ id: 'users', title: 'Сотрудники' }] });
```

`openEntityDialog(anchor, { items | load(query, tab, signal), tabs, multiple, selected, searchable, creatable, counter, groupBy, footer, onChange, onClose })` — сам диалог выбора под элементом `anchor` (поиск, вкладки, мультивыбор, асинхронная загрузка); теги и редактор полей `user` / `users` строятся на нём. Handle: `getSelected()`, `setSelected(items)`, `refresh()`, `close()`. Пункт — `{ id, entityId, title, subtitle, avatar, icon, tab, group, disabled, data }`; `itemKey(item)` — ключ «entityId:id», `isCreatedItem(item)` — пункт свободного ввода (`creatable`). `bx24UserLoader(extraFilter)` — загрузчик сотрудников через REST портала для `load`. Диалог ставится в `body` и позиционируется у `anchor`; активный пункт показывается прокруткой только внутри списка, страница при открытии не прокручивается (с 0.155.0).

### Загрузка файлов

Без `url` и `upload` файлы складываются в настоящий `<input type="file" name>` и уходят с формой в `$_FILES`. С `url` каждый файл уходит POST-запросом (multipart) с прогрессом; из JSON-ответа `{ id, url }` берётся `id`, и id загруженных файлов попадают в скрытые поля `name[]`. Своя загрузка, например в Диск Битрикс24, передаётся через `upload(file, { onProgress, signal })`.

`createUploader(container, { multiple, accept, maxSize, maxFiles, url, fieldName, headers, data, upload, name, files, view: 'list' | 'grid', compact, title, hint, disabled, onChange })` — тот же загрузчик из кода (`maxSize` — в байтах; `files` — уже загруженные). Handle: `getFiles()`, `addFiles(files)`, `remove(uid)`, `clear()`, `whenDone()` (промис, который ждёт окончания всех загрузок), `destroy()`. `formatSize(bytes)` — размер для подписей: `1536` → «1,5 КБ», `0` → пустая строка.

### Фильтр → REST Битрикс24

Фильтр — часть шапки раздела: в портале строка «Фильтр и поиск» стоит после заголовка, «Создать» и селекторов. Своей ширины у `.b24-filter` нет, её задаёт контейнер; в шапке это `.b24-page-header__filter` (растягивается, но не шире 560px). На подложке Air — `"glass": true`.

```html
<header class="b24-page-header">
  <div class="b24-page-header__main">
    <h1 class="b24-page-header__title">Сделки</h1>
    <div class="b24-page-header__create"><button class="b24-btn b24-btn--success">Создать</button></div>
    <div class="b24-page-header__filter">
      <div data-b24-filter>
        <script type="application/json">{ "glass": true, "fields": [ … ], "presets": [ … ] }</script>
      </div>
    </div>
  </div>
</header>
```

В JS — `createPageHeader(host, { title, create, filter: { fields, presets } })`, в React — `<PageHeader filter={<Filter glass … />}>`. Вне шапки строка фильтра не шире 800px, как в Битрикс24 (`--b24-filter-max-width`); своя ширина — `maxWidth: 600`, на всю ширину контейнера — `maxWidth: 'none'` или класс `.b24-filter--full`.

Число рядом с названием пресета или варианта («Нанят 68») — `count` у пресета и у `options[]`; обновить — `filter.setCounts({ presets: { hired: 70 }, fields: { stage: { new: 3 } } })`. В `<select>` число идёт в скобках.

Состояние фильтра само превращается в `filter` для `crm.*.list`: `toBitrixFilter(fields, state)`. Для своей серверной фильтрации значение поля `type: 'date'` (`{ type: 'week' }`, `{ type: 'range', from, to }`…) переводится в даты через `resolvePeriod(value)` → `{ from, to }` (оба дня включительно, `any` → `null`).

```js
// поля: { id: 'DATE_CREATE', type: 'date' }, { id: 'OPPORTUNITY', type: 'number' }, { id: 'STAGE_ID', type: 'select' }
// «Текущий месяц» + сумма от 1000 + стадия NEW →
{ ">=DATE_CREATE": "2026-09-01", "<=DATE_CREATE": "2026-09-30T23:59:59", ">=OPPORTUNITY": 1000, "=STAGE_ID": "NEW" }
```

Типы полей: `text` (`%`), `select` (`=`), `multiselect` (`@` — поле с тегами и список кита с галочками, как в фильтре портала; у варианта можно задать `count` и `avatar`), `number` (`>=`/`<=`), `date` (периоды: вчера/сегодня/неделя/месяц/квартал/последние N дней/точная дата/диапазон), `checkbox` (`Y`/`N`). Имя поля REST задаётся через `b24Field`, если оно отличается от `id`.

**Поиск по отсутствию значения.** У поля с `nullable: true` можно выбрать «Не заполнено» / «Заполнено»: у `select` и `checkbox` это пункты в самом списке, у остальных — выбор «Значение / Не заполнено / Заполнено» справа от подписи. Значение в состоянии — `{ mode: 'empty' | 'filled' }`, чип — «E-Mail: не заполнено», в `toBitrixFilter` — `'=FIELD': false` (IS NULL) и `'!=FIELD': false`, как в ORM Битрикс24; в GET — `filter[FIELD][mode]=empty`.

**Поиск по мере ввода.** При `submit: 'event'` строка поиска применяется сама через `searchDebounce` мс (по умолчанию 400) и по Enter. Если `onApply` перезагружает страницу или уводит на другой URL, ставьте `searchDebounce: 0` — иначе ввод оборвётся через 0,4 с на первом же применении; `submit: 'get'` ждёт только Enter.

**Избранные и быстрые фильтры.** В настройке пресетов (⚙) у каждого есть ★ «В избранное» (`preset.favorite`, сохраняется вместе с пресетами в `onPresetsChange`; пресеты из кода тоже могут быть `favorite: true`, пока пользователь не снимет звезду). Избранные показываются чипами в панели быстрых фильтров: `createFilter(el, { …, quickBar: '#quick' | el | { host, glass } })` (хэндл — `filter.quickBar`) или отдельно `createFilterQuickBar(filter, host, { glass?, label? })`. Клик применяет пресет, как выбор в попапе (`onApply` / `b24:filter-apply`), повторный клик по активному — снимает; активный подсвечен (`aria-pressed`). Счётчик — `preset.count`: бейдж `.b24-counter` и на чипе, и в списке пресетов попапа, цвет — `preset.tone: 'danger' | 'primary' | 'success' | 'warning' | 'gray'` (по умолчанию серый), обновляется `filter.setCounts({ presets: { id: n } })`. Панель оформлена как сегменты «Канбан | Список» (`b24-tabs--glass`): полупрозрачная, активный чип белый; стекло включается само внутри `.b24-shell__header` и шапки раздела без `--light`. Без избранных панель скрыта. Ставьте её во вторую строку шапки раздела (`counters` / `extra`). Контейнер фильтра шлёт `b24:filter-change { state }` при каждой перерисовке строки и `b24:filter-presets { presets }` при изменении пресетов. React: `<FilterQuickBar presets={presets} fields={fields} value={filter} onChange={(st, rest) => …} glass />`.

**«Добавить поле».** В попапе показаны поля с `default !== false` (или `visible: ['ID', …]`); «Добавить поле» открывает список всех полей чекбоксами в три колонки, как в портале: галка добавляет поле, снятая галка убирает его вместе со значением, «Вернуть поля по умолчанию» возвращает набор по `default`. У каждого поля справа от контрола крестик «Скрыть поле» — убирает поле вместе со значением одним кликом (то же, что снятая галка; `fieldsRemovable: false` / `<Filter fieldsRemovable={false}>` — без крестиков). Набор сообщается в `onFieldsChange(ids)` — сохраните его у пользователя и передайте в `visible` при следующем открытии; хэндл: `getVisibleFields()`, `setVisibleFields(ids)`.

**Настройка пресетов (⚙).** Внизу колонки пресетов рядом с «+ Сохранить фильтр» стоит шестерёнка: в режиме настройки пресеты перетаскиваются за ☰ (с клавиатуры — стрелки вверх и вниз), закрепляются (📌 — не больше одного; закреплённый применяется при открытии страницы, если фильтр пуст: `state` не передан, `pinned: true` у пресета), переименовываются (✎, Enter — сохранить, Esc — отменить) и удаляются (✕, кроме `system`); «Вернуть по умолчанию» возвращает исходный список. «Сохранить» отдаёт список в `onPresetsChange(presets, { forAll })` — чекбокс «Для всех» появляется при `forAll: true` и означает «сохранить всем пользователям»; «Отменить» откатывает. `presetsEditable: false` прячет шестерёнку; хэндл: `getPresets()`, `setPresets(list)` — обновить список снаружи без пересоздания фильтра (после сохранения на сервере): текущее состояние и выбранный пресет сохраняются, открытая настройка показывает новый список. В React `<Filter>` то же: `visible`, `onFieldsChange`, `forAll`, `presetsEditable`, `onPresetsChange(presets, meta)`; начальное `value` по закреплённому — `pinnedState(presets)`.

**Общие пресеты (по должностям).** Админ создаёт пресет и назначает его всем или должностям, у остальных он появляется в списке: `preset.note` — подпись мелким вторичным текстом под названием («для всех», «Курьеры, Операторы»; на чипе быстрого фильтра её нет), `preset.locked` — пользователь не переименовывает и не удаляет его (как `system`), но может ★, 📌 и менять порядок у себя. Действия приложения над пресетом в настройке (⚙): `presetActions: (preset) => [{ id, label, icon?, danger? }]` — у строки кнопка «⋯» с меню (одно действие с `icon` — кнопка-иконка), выбор приходит в `onPresetAction(actionId, preset)` с копией сохранённого пресета; дальше приложение открывает свой диалог («Для кого…») и после сохранения вызывает `setPresets(list)`. Без `presetActions` — как раньше. В React — те же пропсы `presetActions` и `onPresetAction`.

## React

```tsx
import 'airkit-for-b24/css';
import { B24Provider, App, PageHeader, SearchInput, DataTable, SidePanel, Stages, toast } from 'airkit-for-b24/react';

<B24Provider theme="light">
  <App air>
    <PageHeader
      title="Сделки"
      create={{ onClick: create, menu: [{ label: 'Импорт', icon: 'upload' }] }}
      filter={<SearchInput glass value={q} onChange={(e) => setQ(e.target.value)} />}
    />
    <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} selectable selected={sel} onSelectionChange={setSel} />
  </App>
</B24Provider>
```

Компоненты (все из `src/react/index.ts`): `Icon`, `Button`, `SplitButton`, `ButtonGroup`, `Field`, `Input`, `InputGroup`, `SearchInput`, `Textarea`, `Select`, `Checkbox`, `Radio`, `Switch`, `Card`, `SectionTitle`, `Props`, `Stat`, `EmptyState`, `SaveStatus`, `Badge`, `Counter`, `Tag`, `Dot`, `Alert`, `Avatar`, `AvatarStack`, `User`, `Spinner`, `Loader`, `Skeleton`, `Progress`, `Stages`, `StageMini`, `DiffValue`, `Chip`, `Tabs`, `DataTable`, `Pagination`, `Modal`, `SidePanel`, `Dropdown`, `Menu`, `Tooltip`, `Calendar`, `DatePicker`, `DateRangePicker`, `PeriodPicker`, `Filter`, `Kanban`, `KanbanCard`, `StagePicker`, `Popover`, `Combobox`, `EntitySelector`, `Uploader`, `EntityEditor`, `Timeline`, `TimelineItem`, `TimelineActivity`, `TimelineDivider`, `TimelineComposer`, `Chart`, `Sparkline`, `Kpi`, `Stepper`, `SettingRow`, `SaveBar`, `EmptyScreen`, `Scheduler`, `LockScreen`, `PickupDesk`, `QueueBoard`, `TaskDetails`, `KeyValueEditor`, `FieldMapper`, `LogViewer`, `CodeBlock`, `JsonView`, `Accordion`, `AccordionItem`, `RadioCards`, `CheckGroup`, `Segmented`, `Range`, `RangePair`, `ColorPicker`, `B24_COLORS`, `SecretInput`, `Tree`, `Rating`, `Credit`, `AudioPlayer`, `Dialpad`, `CallCard`, `CallLog`, `LineStatus`, `MicMeter`, `Receipt`, `Qr`, `SortableList`, `Breakdown`, `Vendor`, `B24Provider`, `App`, `PageHeader`, `CounterPanel`, `Toolbar`, `AppShell`, `Sidebar`, `SidebarGroup`, `SidebarItem`, `TopNav`, `ChatLayout`, `ChatHeader`, `ChatRail`, `ChatList`, `ChatFeed`, `ChatComposer`, `MessengerBar`, `ChatDock`, `MemberList`.

Канбан в React контролируемый: DnD только сообщает о переносе, состояние обновляете вы.

```tsx
<Kanban
  columns={stages.map((s) => ({ id: s.id, title: s.name, color: s.color, total: money(sum(s.id)) }))}
  items={byStage}
  getId={(d) => d.id}
  onMove={(m) => setByStage((prev) => applyKanbanMove(prev, m, (d) => d.id))}
  renderCard={(d) => <KanbanCard title={d.title} price={money(d.sum)} footerRight={d.date} />}
  onQuickAdd={(stageId, values) => api.add(values, stageId)}   // круглый «+» и форма в колонке; quickAddFields — поля
/>
<StagePicker stages={stages} value={stage} onChange={(id) => setStage(id)} />
```

Колонка канбана не сжимает шапку и карточки: прокручивается только список. Внутри боковой панели одноколоночную сетку делайте через `.b24-rows` (`grid-template-columns: minmax(0, 1fr)`) — тогда строка плашек или таблица не раздвинет панель шире экрана.

Полный пример — `demo/react-demo.tsx`: шапка раздела `<PageHeader>`, вид «Список», «Канбан», «Календарь». Карточка сделки (клик по названию) — это `EntityEditor` и `Timeline` с композером, делами и файлами. В «Создать» есть `EntitySelector`, `Combobox` и `Uploader`.

## Раскладки

- **`.b24-app`**: приложение внутри фрейма портала (плейсмент). Модификатор `--air` включает фирменную подложку, `--white` делает белый фон.
- **`.b24-page-header`**: шапка раздела страницы — меню раздела, заголовок, «Создать», селекторы, фильтр, вид, счётчики (правило 2, `createPageHeader` / `<PageHeader>`).
- **`.b24-shell`**: самостоятельное приложение с сайдбаром, шапкой и верхним меню, как сам портал. Бургер — в строке логотипа сайдбара (`.b24-sidebar__toggle`, в React `<AppShell>` + `<Sidebar>` ставят его сами); свёрнутый сайдбар показывает бургер вместо логотипа. На мобильных сайдбар выезжает поверх контента, бургер — в шапке. **Стеклянная шапка** — `.b24-shell--header-glass` / `<AppShell headerGlass>`: полупрозрачная заливка в тон затемнения меню и размытие того, что уезжает под неё при прокрутке, без линий — главное меню отделено от шапки раздела под ним; панель мессенджера `.b24-im-bar` прилегает к ней без скругления. `.b24-shell--header-plain` / `<AppShell headerGlass={false}>` — прозрачная шапка даже на обоях (лёгкий градиент сверху, без размытия), когда под ней сразу белый каркас, например `.b24-chat`; модификатор важнее автоматического стекла и `--header-glass`. На обоях `setAirWallpaper` включается сама, на штатной подложке шапка по-прежнему прозрачная.

## Экраны приложения

Типовые экраны, которые каждое приложение иначе собирает заново. Пример — `demo/screens.html` (вкладки «Дашборд», «Настройки», «Мастер настройки», «Пустые состояния»).

| Класс / функция | Что это |
|---|---|
| `.b24-empty` + `--neutral`, `--access`, `--error`, `--success`; `--compact`, `--glass`; `__actions`, `__note` | пустые состояния: «нет данных», «ничего не найдено», «нет доступа», «ошибка загрузки», «готово». `--compact` — внутри карточки, `--glass` — прямо на подложке Air |
| `.b24-settings[data-b24-settings]` > `nav.b24-settings__nav` (`a.b24-settings__link`) + `form.b24-settings__body` (`.b24-settings__section`) | страница настроек: разделы слева с подсветкой текущего, на узком экране — лентой сверху |
| `.b24-setting` (`--block`, `--danger`) > `__label`, `__hint`, `__control` | строка настройки: подпись и пояснение слева, контрол справа |
| `.b24-savebar` + `[data-b24-settings-reset]` | панель «Есть несохранённые изменения» — появляется сама при правках, «Отменить» возвращает сохранённые значения. Событие `b24:settings-save` `{ values, resolve, reject }`: `preventDefault()` — сохраняете сами, иначе форма отправится обычным образом. Уход со страницы с правками спрашивает подтверждение |
| `.b24-dashboard` + `.b24-span-3/4/6/8/12` | сетка дашборда на 12 колонок, на узком экране — в одну |
| `.b24-kpi` > `__label`, `__value`, `__row` (`__delta--up/down/flat`, `__period`, спарклайн) | плитка с цифрой |
| `ul.b24-meters` > `.b24-meter` (`style="--value: 70"`) | рейтинг полосами без графика |
| `[data-b24-chart]` (JSON внутри) / `createChart(el, options)` | графики: `line`, `area`, `bar` (рядом или `stacked`), `donut`. Подсказка при наведении, легенда от двух серий, скрытая таблица для скринридеров, перерисовка по ширине. Цвета — токены `--b24-chart-1…6` в фиксированном порядке, отдельные для тёмной темы; палитра проверена на различимость при дальтонизме |
| `[data-b24-sparkline="3,5,4,8"]` / `sparkline(el, data)` | линия тренда без осей |
| `ol.b24-stepper` (`--vertical`) > `.b24-stepper__item` (`is-done`, `is-current`, `is-error`) | шаги процесса |
| `.b24-wizard[data-b24-wizard]` > `__head` (степпер), `__step`, `__foot` (`[data-b24-wizard-back/next/finish]`, `__counter`) | мастер первой настройки. Без JS шаги идут подряд одной формой. С JS: «Далее» проверяет поля шага, событие `b24:wizard-next` `{ index, waitUntil(promise) }` — например, проверить подключение (отклонённый промис помечает шаг ошибкой); `b24:wizard-finish` `{ values, waitUntil }` |

React: `<Chart>`, `<Sparkline>`, `<Kpi>`, `<Stepper>`, `<SettingRow>`, `<SaveBar>`, `<EmptyScreen>`.

```html
<div data-b24-chart>
  <script type="application/json">
    { "type": "bar", "labels": ["Пн", "Вт", "Ср"], "series": [{ "name": "Запуски", "data": [2310, 2480, 2290] }] }
  </script>
</div>
```

### Экран блокировки с кодом-паролем

Быстрый вход по коду на доверенном устройстве — как экран блокировки телефона. Пример — вкладка «Экран блокировки» в `demo/screens.html`.

- Полноэкранный слой на подложке Air (или `video: url`): часы и дата, выбор профиля «Кто продолжит работу?» (один профиль — сразу ввод кода), точки кода, экранная клавиатура (`keypad: false` — без неё), ввод с клавиатуры: цифры, Backspace, Esc — к профилям.
- Кит код **не проверяет и не хранит**: `onSubmit(pin, user)` отправляет его на сервер. Промис выполнен — экран снимается (`onUnlock`, `lock.unlocked`); отклонён — «тряска», текст ошибки из `error.message` («Неверный код, осталось попыток: 2»), код стирается. Лимит попыток и отвязку устройства решает сервер.
- Пока экран открыт, остальная страница недоступна (`inert`) и не прокручивается. Окна, открытые поверх (например, `B24UI.confirm` из `onOtherUser`), встают над экраном и получают клавиши; тосты — выше всех. Слой экрана — `--b24-z-lock`.
- `openPinSetup({ length, onSave })` — окно «Быстрый вход по коду»: код и повтор, только цифры, проверка длины и совпадения.
- `idleLock({ minutes, onIdle })` — вызов после простоя (мышь, клавиатура, касания, прокрутка сбрасывают таймер); возвращает функцию остановки. `shared: 'ключ'` — бездействие считается по всем вкладкам: последняя активность пишется в `localStorage` (не чаще раза в 2 с), проверка раз в 10 с; `onIdle` зовётся, только когда простаивают все вкладки.

```js
const lock = B24UI.createLockScreen({
  users: [{ id: '7', name: 'Алиса Мельникова', meta: 'Менеджер', avatar }],
  length: 4,
  onSubmit: (pin, user) => api.pinLogin(user.id, pin),     // отказ: throw new Error('Неверный код')
  onOtherUser: () => location.assign('/login'),            // ссылка «Войти под другим аккаунтом»
});
await lock.unlocked;
const stop = B24UI.idleLock({ minutes: 15, onIdle: () => B24UI.createLockScreen({ /* … */ }) });
```
| `initWizard(root)` | мастер `[data-b24-wizard]` вручную. Handle: `index`, `go(i)`, `next()` (промис: прошёл ли шаг), `back()`, `destroy()`. События `b24:wizard-next { index, step, waitUntil(promise) }` и `b24:wizard-finish { values, waitUntil }` |
| `initSettings(root)` | страницу настроек `[data-b24-settings]` вручную. Handle: `isDirty()`, `markSaved()` (считать текущие значения сохранёнными, например после загрузки с сервера), `destroy()` |

React: `<LockScreen open={locked} users onSubmit onUnlock={() => setLocked(false)} />`, `openPinSetup`, `idleLock`.

## Редакторы полей

Сложные поля форм настройки интеграций. Всё поведение доступно из vanilla JS, поэтому обёртки для Vue и других фреймворков получаются тонкими: создать виджет в `onMounted`, передать значение, слушать `onChange`, вызвать `destroy()` при размонтировании. Примеры — `demo/forms.html` (сопоставление полей, ключ → значение, повторитель) и `demo/lists.html` (выпадающий список, журнал, отчёт).

| Функция / класс | Что это |
|---|---|
| `createCombobox(host, { items, value, creatable, counter, groupBy, onChange })` | выпадающий список без `<select>`: группы (например, «Системные / Пользовательские» по префиксу `UF_`), поиск по названию и коду (`subtitle`), счётчик «N из M», свободный ввод. Значение не из справочника показывается с пометкой «не из списка» и сохраняется |
| `select[data-b24-combobox][data-creatable][data-counter]` | то же для серверной формы: своё значение добавляется новым `<option>` |
| `createConditionBuilder(host, { fields, value, operators, max, unique, readonly, name, onChange })` | редактор условий «[условие] [оператор] [значение] ×», все через И — для правил доплат, печати, уведомлений. Поля `{ id, label, type: 'time' \| 'number' \| 'money' \| 'text' \| 'select' \| 'multiselect' \| 'boolean' \| 'event', group, options, unit }` — выбор комбобоксом с группами и поиском; операторы по типу (время: не раньше / не позже / между — через полночь можно; числа: не меньше / не больше / равно / между; список: равно / не равно; мультивыбор: любое из / ни одно из; boolean — да / нет; event — без оператора и значения), `operators` переопределяет. Хэндл: `getValue()` (числа числами, время `HH:MM`, `between` — `[от, до]`), `setValue(v)`, `validate()` → `{ ok, errors: [{ index, message }] }` с подсветкой пустых, `add(fieldId?)`. На узком экране поле сверху, оператор и значение второй строкой |
| `createRepeater(host, { values, create, render, addLabel, emptyText, min, max, onChange })` | повторяющиеся строки: добавить, удалить, пустое состояние, фокус не теряется. Содержимое строки рисует `render(body, value, ctx)`, `ctx.update(patch)` меняет значение |
| `[data-b24-repeater]` + `<template>` + `[data-b24-repeater-add]` / `[data-b24-repeater-remove]` | повторитель для PHP-форм: имена `rows[0][key]` перенумеровываются, `data-max` — предел строк |
| `createKeyValue(host, { pairs, key, value, onChange })` | пары «ключ → значение» со стрелкой. Колонка — список (`items`, своё значение разрешено) или текст (`items: null` — справочник не загрузился) |
| `createFieldMapper(host, options)` | сопоставление полей: источник (колонка или шаблон `{{Имя}} {{Фамилия}}` со вставкой колонки) → поле Битрикс24 → правило обновления (`always`, `if_empty`, `if_changed`, `never`). Кнопка ⚙ открывает преобразование: словарь значений `{ type: 'value_map', map: { 'из': 'в' }, on_missing: 'pass' | 'default' | 'skip' | 'fail', default? }` (`dictionary(target)` — справочник с группами, например стадии по воронкам), сумма прописью `{ type: 'amount_words', currency?: 'рубль', fraction?: 'копейка' }`, склонение `{ type: 'inflect', case: 'genitive' }` (падежи полными английскими названиями). Пустой словарь с `pass` отдаётся как `null`. Конфиги всех типов помнятся, наружу уходит выбранный. `setErrors({ '3.target': '…' })` — ошибки сервера по пути. Для дочерней сущности — второй экземпляр со своим `targetFields` |
| `createCombobox(host, { load, loadById, display: 'chip' })` | поиск на сервере (задачи, вопросы Metabase); число в поиске ищет ещё и по ID; выбранное — чипом с аватаром, ссылкой (`href`), `#id` (`meta`) и крестиком |
| `createLogViewer(host, { load({ cursor, levels, signal }) })` | журнал в тёмной консоли: фильтр уровней, раскрытие контекста (JSON с подсветкой) и стектрейса, копирование записи, «Загрузить ещё» по курсору |
| `codeHtml(lines)` / `jsonHtml(value)` / `traceHtml(trace)` | блок кода со строками разного тона и кнопкой копирования, подсветка JSON и стектрейса |
| `tr.is-danger` / `is-warning` / `is-success` / `is-info` у `.b24-table` | тон строки: ошибка, расхождение, совпадение. В React — `rowTone={(row) => …}` у `DataTable` |
| `.b24-table__expander[aria-controls]` + `tr.b24-table__details[hidden]` | раскрывающаяся строка с деталями. В React — `renderExpanded={(row) => …}` (`expanded` / `onExpandedChange` — контролируемо) |
| `diffHtml(before, after, { field })` / `<DiffValue>` | «Поле: ~~было~~ → станет», одинаковые — «(без изменений)», пустые — «пусто» |
| `chipHtml(title, { href, id })` / `<Chip>`, `.b24-chips` | ссылка-чип на карточку «#123 Название» |
| `.b24-cell-choice` | выбор прямо в ячейке: заголовок, радиокнопки, кнопка |
| `createEntityEditor(container, { fields, sections, values, onSave(values, changed), onCancel, readonly, emptyText, saveText })` | карточка сущности с просмотром и правкой по секциям (как `BX.UI.EntityEditor`): поля `text`, `textarea`, `number`, `money`, `email`, `phone`, `url`, `select`, `multiselect`, `date`, `datetime`, `boolean`, `user`, `users`. `onSave` может вернуть `{ поле: 'ошибка' }` — поля подсветятся. Handle: `getValues`, `setValues`, `edit(sectionId?)`, `cancel`, `save`, `isEditing`, `destroy`. Из разметки — `[data-b24-editor]` |
| `enhanceSelect(select, { searchable, typeahead, placeholder, size, creatable, counter })` | нативный `<select>` (single / multiple) превращается в поле кита с поиском и тегами; сам `<select>` остаётся в форме. `typeahead` (по умолчанию — когда есть поиск, то есть больше 7 вариантов, `creatable` или `load`) — подсказка при вводе прямо в поле. Из разметки это делает `init()` для каждого `select.b24-select`. Handle: `refresh()`, `open()`, `destroy()` |
| `selectField(select, options)` | `<select>`, собранный в JS (`h('select', …)`): возвращает обёртку `.b24-select-field` (`display: contents`) с самим select и полем кита — вставляйте её вместо select; `select.value`, `select.disabled`, `select.hidden` и `change` работают как раньше, классы раскладки с select переезжают на поле. Так сделаны все списки внутри компонентов кита (фильтр, таблица, канбан, формы задач, планировщик, опрос, пароли) |
| `valueField(host, field, value, onChange, { size, ariaLabel })` | поле значения «список, если есть варианты, иначе input» — то, что стоит в колонке значения `createKeyValue` и редактора сопоставления. Handle: `setValue(v)`, `destroy()` |
| `UPDATE_RULES` | правила обновления поля для `createFieldMapper`: «Всегда перезаписывать», «Только если поле пустое», «Если значение изменилось», «Только при создании» (`always` / `if_empty` / `if_changed` / `never`) |

React: `<Select>` (нативный `<select>` под полем кита; `native` — системный, `searchable` / `typeahead`), `<Combobox creatable counter groupBy typeahead autoOpen onClose>`, `<KeyValueEditor>`, `<FieldMapper>`, `<LogViewer>`, `<CodeBlock>`, `<JsonView>`, `<DiffValue>`, `<Chip>`; у `<DataTable>` — `rowTone`, `renderExpanded`.

```js
const mapper = B24UI.createFieldMapper(el, {
  sourceFields: [{ value: 'status', label: 'Статус' }],
  targetFields: [{ value: 'STAGE_ID', label: 'Стадия', subtitle: 'STAGE_ID' }],
  dictionary: (field) => (field === 'STAGE_ID' ? loadStages() : null), // можно Promise
  value: savedMappings,
  onChange: (mappings) => { form.mappings = mappings; },
});
```

**Безопасные ссылки.** `safeHref(url)` — адрес для `href` из пользовательских данных: пропускает http(s), mailto, tel и относительные пути, для `javascript:`/`data:` возвращает пустую строку. Используется в редакторе сущности (поле `url`, там же валидация «Некорректная ссылка»), uploader и combobox; берите его и для своих ссылок.

## Элементы управления

Примеры — `demo/forms.html` (карточки-радио, группа чекбоксов, ползунки, секреты и ошибки сервера, оценка) и `demo/lists.html` (дерево), аккордеон — `demo/index.html`.

| Класс / функция | Что это |
|---|---|
| `.b24-accordion` > `details.b24-accordion__item` > `summary.b24-accordion__head` + `.b24-accordion__body` | аккордеон для приложения без JS: шеврон, счётчик, `__meta`, вложенность, `name="…"` — открыт один; `--flush` — без подложки |
| `.b24-radio-cards` > `label.b24-radio-card` (`__icon`, `__title`, `__desc`) | карточки-радио: рамка цвета `--b24-radio-card-color`, галочка в углу. С checkbox — множественный выбор |
| `.b24-check-group[data-b24-check-group]` | список чекбоксов с прокруткой, «Выбрано N из M», ссылки «все / очистить», `#id` у пункта |
| `.b24-segmented` | сегментированный переключатель на радиокнопках (`--wide` — на всю ширину) |
| `input.b24-range[data-b24-range]`, `.b24-range-pair[data-b24-range]` | ползунок и диапазон с двумя ручками; значение — в `.b24-range-field__value`, `data-suffix` — единица |
| `.b24-colors[data-b24-colors]` | палитра цветов Битрикс24 и свой цвет |
| `.b24-secret[data-b24-secret]` | поле секрета с «глазом»; `data-saved` — значение уже сохранено: поле пустое, маска и «введите новое, чтобы заменить» |
| `createTree(host, { items, select: 'single' \| 'multiple' })` | дерево разделов или отделов с клавиатурой как в ARIA tree |
| `popover(anchor, { title, text, actions })` | всплывающая подсказка с кнопками |
| `startTour([{ target, title, text }])` | обучение по шагам: затемнение с окном вокруг элемента |
| `applyServerErrors(form, errors)` / `clearServerErrors(form)` | ответ Laravel 422 (`{ errors: { 'notify.chat_id': [...] } }`) — в ошибки полей по `name="notify[chat_id]"`; возвращает ошибки без поля |
| `crmEntityUrl(type, id, typeId?, base?)` | ссылка на карточку CRM: `deal`, `contact`, … или `entityTypeId`; смарт-процессы — `/crm/type/{typeId}/details/{id}/` |
| `plural(n, ['запись', 'записи', 'записей'])`, `formatCount` | русское множественное число |
| `formatClock(date)`, `pad2(n)`, `formatDuration(sec)`, `formatSize(bytes)`, `formatCount99(n)` | «09:05», «07», «2:05» / «1:02:05», «1,5 КБ», «99+» — общие форматтеры (`format.ts`) |
| `formatDayMonth(date, now)`, `relativeDayKey(date, now)`, `shiftDays(date, n)` | «12 ноября» / «12 ноября 2025» (по локали), `'today' \| 'yesterday' \| 'tomorrow' \| null`, сдвиг дня с сохранением времени |
| `fitOverflow({ container, items, more, reserve, keepFirst, isActive })` | не поместившиеся элементы прячутся, показывается кнопка «Ещё» (`more`), активный остаётся на виду; возвращает спрятанные — положите их в `openMenuUnder(more, …)` |
| `debounce(fn, ms)` | отложенный вызов с `.cancel()` |
| `readableTextColor('#hex')` | контрастный цвет текста для подложки |
| `getAuto(el)`, `destroyAuto(root)` | handle компонента, созданного через `data-b24-*` (например, `getAuto(filterEl).setState(…)`), и уничтожение всех авто-компонентов внутри `root`; `modal` и `openSidePanel` делают `destroyAuto` сами при закрытии |
| `avatarHtml(name, src, size, { status: 'online' \| 'away', title })`, `.b24-avatar > .b24-avatar__status` (`.is-away`) | аватар с точкой «в сети» в углу; React — `<Avatar status="online" />` |
| `.b24-badge > .b24-spinner`, `.b24-dot--pulse` | бейдж со спиннером и пульсирующая точка «идёт» |
| `toast(…)` | одинаковые тосты склеиваются со счётчиком «×3», видимых не больше четырёх |
| `[data-b24-rating]`, `createRating(host, { name, value, max, readonly })` | оценка звёздами: скрытое поле `data-name`, `data-value`, `data-max` (5), `data-readonly` — только показ, `data-disabled`, `data-size="sm\|lg"`; наведение, клик (повторный — сброс, `data-clearable="false"` — без сброса), стрелки, Home/End, цифры. Событие `b24:rating-change { value }` — только от действий пользователя; `getRating(el).setValue(n)` тихий, `setValue(n, { emit: true })` — с событием |
| `initTabs(container, onChange?)` | вкладки без автоинициализации: кнопки `[data-b24-tab]`, панели `[data-b24-tab-panel]` ищутся в ближайшем `[data-b24-tabs-scope]` или во всём документе |
| `initCheckGroup(root)`, `initRange(el)`, `initSecret(root)`, `initColors(root)` | то же, что атрибуты выше, но вручную — для разметки, добавленной уже после `init()`. Возвращают функцию-отписку (она же `.destroy()`) |
| `initComposer(root, onSubmit?)` | композер таймлайна `[data-b24-composer]` вручную: вкладки `[data-b24-composer-tab]`, отправка `[data-b24-composer-submit]`, «Отмена» `[data-b24-composer-cancel]`. Handle: `focus()`, `clear()`, `destroy()` |

React: `Accordion`, `AccordionItem`, `RadioCards`, `CheckGroup`, `Segmented`, `Range`, `RangePair`, `ColorPicker`, `SecretInput`, `Tree`, `Rating` (`<Rating value onChange readOnly max name />`).

## Чаты: открытые линии и переписка

Список диалогов, лента сообщений, поле ответа и каркас «список | переписка | карточка» — для омниканальной переписки (Telegram, VK, MAX, сайт) и чата сотрудников. Пример — `demo/chat.html`, в React — раздел «Мессенджер» в `demo/react-demo.tsx`.

- **Каркас** `.b24-chat[data-b24-chat]` > `__list` · `__main` (`__head` + лента + поле) · `__aside` (карточка). Высота — `--b24-chat-height` (по умолчанию `calc(100vh - 200px)`). На ≤1100px карточка выезжает поверх по кнопке `[data-b24-chat-aside]` (закрывается кликом мимо и Esc), на ≤768px одна колонка: выбор диалога открывает переписку, `[data-b24-chat-back]` — назад к списку. `initChatLayout(el)` → `{ openDialog, back, toggleAside }`. **Каталог каналов:** `createChatChannelCatalog(host, { channels: [{ id, name, avatar, description, subscribers, subscribed }], onSubscribe, onUnsubscribe, onOpen, onSearch })` → `{ setChannels, update, getQuery }` — список для окна «Все каналы». **Каналы:** `ChatListItem.kind: 'channel'` (мегафон на аватаре), `createChatFeed({ channel: true, onDiscuss })` — посты слева широким пузырём с автором, под постом сводка треда или «Обсудить»; `createChatReadonlyBar(host, { mode: 'subscriber' | 'guest', muted, onSubscribe, onMuteToggle })` — плашка вместо поля ответа. **Без звука и по расписанию:** `createChatComposer({ sendMenu: { silent: true, schedule: true }, onScheduledOpen })` — меню у «Отправить» (правый клик, долгое нажатие): `onSend(text, ctx)` получит `ctx.silent` и/или `ctx.scheduleAt` (unix ms); `composer.setScheduled(n)` — плашка «Запланировано: N». `pickSendTime({ title, value, silent })` → `{ at, silent } | null` — окно даты и времени (отдельно, например для «Изменить время»). **Важное сообщение:** `sendMenu: { important: true }` (показывайте по правам и только в групповых чатах; `composer.setSendMenu(menu | null)` — сменить пункты без пересоздания) — пункт «Важное сообщение…» → окно `pickImportant()`: 4 цвета (`blue`, `green`, `yellow`, `coral` — `IMPORTANT_COLORS`) и галочка «Требовать подтверждение „Прочитал“» (включена; `important: { ack: false }` — снята по умолчанию, объект — опции окна `pickImportant`: `ack`, `color`, `title`, `submitText`) → `onSend(text, { important: { color, ack } })`; отмена окна оставляет текст. В ленте `ChatMessage.important: { color, ack, acked?: { done, total } }` — подложка пузыря цветом (ключ или CSS-цвет), пометка «Важное» сверху; `acked` (передавайте автору и админам) — строка «Подтвердили 5 из 8», клик → `createChatFeed({ onImportantReaders(id, anchor, message) })` (список покажите сами, например `popover(anchor, …)`); обновление — `feed.update(id, { important })`. Над полем — `composer.setImportant({ id, author, text, color, more, ack })` | `null`: полоса цвета сообщения «Важное · Автор», текст в 1–2 строки (клик → `onImportantJump(id)`), кнопка «Прочитал» (→ `onImportantAck(id)`, `ack: false` — без неё); `total` — всего неподтверждённых (включая показанное): при `total > 1` над полосой строка «Всего N важных сообщений» (`more` — старая подпись «ещё N», если `total` не задан); без `onImportantJump` текст полосы не кнопка; крестика нет. Демо: `chat.html?important`. **Системная строка с действием:** `ChatMessage { dir: 'system', text, jump: 'id', jumpLabel?, jumpText? }` — справа от текста ссылка «Перейти к сообщению» (с `jumpText` — ссылкой становится эта часть текста, например цитата «…», и отдельной ссылки нет) (`feed.jumpTo(id)` с подсветкой; если сообщения нет в ленте — `onLoadAround`); `action: { label, onClick }` — своё действие. `createChatScheduledList(host, { items, onEdit, onDelete, onSendNow, onReschedule })` → `{ setItems, update, destroy }` — список по дням с меню «⋯». **Режим «Отложенная отправка»:** `createChatScheduledView(chatMainEl, { items: [{ id, text, at, silent, attachments, replyTo }], onBack, onSendNow, onReschedule, onEditSave, onDelete, onSend, headerActions, composer })` → `{ feed, composer, setItems, add, update, remove, destroy }` — вместо переписки: запланированные пузырями справа с временем отправки, разделители «Отправка завтра», меню сообщения, поле «Отправить позже…» (Enter → `pickSendTime` → `onSend(text, { scheduleAt, silent })`). **Колонка треда:** `createChatThread(host, { mode, root, onRootJump, where, count, muted, feed, composer, onClose, onMuteToggle, onLeave })` → `{ mode, feed, composer, setRoot, setWhere, setCount, setMuted, destroy }` — шапка «Тред» с колокольчиком, «⋯ → Выйти из треда» и ×, под шапкой полоса «Исходное сообщение · автор» с текстом в одну строку и значком вложения (клик — прокрутка к корню; справа `onRootJump` — кнопка «Перейти к сообщению»), исходное сообщение плоско (аватар, имя и время, без пузыря) — первым элементом ленты ответов, над «N ответов» (при 0 нет), лента и поле ответа. `mode: 'aside'` (по умолчанию) — на месте правой панели (`host` — `.b24-chat__aside`), на ≤1100px на всю ширину с «назад»; `'slider'` — выезжающая справа панель поверх переписки (`host` — `.b24-chat`, Esc и затемнение — `onClose`, ширину тянут за левый край); `'main'` — вместо переписки в основной колонке (`host` — `.b24-chat__main`). Сводка треда и «Обсудить» — нижняя строка пузыря сообщения. **Разделы списка:** `createChatList({ sections: [{ id: 'chats', label: 'Чаты', count: 2 }, { id: 'threads', label: 'Треды', count: 17 }], section, onSectionChange })` — вкладки с бейджем непрочитанного над списком; `setSectionCount(id, n)`, `setSection(id)`, `setSections(list)`; содержимое раздела подставляете сами через `setItems`. **Задачи** (`chat.html?tasks`): вложение `{ type: 'task', id, title, urgent, status, statusLabel, assignee: { name, avatar } | null, assigneeLabel, takenBy, deadline, overdue, progress: { done, total } }` — плашка во всю ширину пузыря (срочная — красная, обычная — голубая; полоса слева и фон): заголовок в 2 строки, «Исполнитель: Имя» или «Должность: Оператор · Взял: Имя», срок («сегодня 18:00», просрочено — красным), статус (`new` Новая, `progress` В работе, `review` На проверке, `approval` На согласовании, `done` Выполнена, `declined` Отклонена, `cancelled` Отменена), прогресс «3 из 6». Плашка — как карточка в чате задачи Б24: значок и заголовок-ссылка, строки «Статус / Постановщик (`author`) / Исполнитель или Должность / Крайний срок», прогресс. Клик — `createChatFeed({ onTaskOpen(id, message) })`, обновление — `feed.update(id, { attachments })`; под плашкой — обычная сводка треда. В списке — `ChatListItem.task`: с `preview` / `time` это **чат задачи** (раздел «Задачи» в чатах — обсуждения задач: круглый значок, у просроченной — красный «!», заголовок задачи, последнее сообщение, время, счётчик); без них — строка списка задач для отдельного раздела «Задачи» (метка, заголовок, исполнитель, срок, «3/6», статус; демо `tasks.html` — «Новая задача ▾» в шапке раздела, роль селектором); `taskListItems(tasks, { now, unread })` раскладывает задачи по группам «Просрочено / Сегодня / Позже / Без срока / Выполненные» (срочные первыми, потом по сроку). Группы задач сворачиваются кликом по заголовку, «Выполненные» свёрнута по умолчанию (`createChatList({ groups: { collapsed, collapsible, onToggle } })`, `setGroupCollapsed(group, bool)`). Над списком — `list.slots.top` и `createTaskListBar(list.slots.top, { filters, value, onChange, create: { onClick, menu } })` → `{ setValue, setCount, destroy }`: «Новая задача ▾» и чипы «Мои / Должности / Я поставил / Смена / Все» в одну строку — не поместившиеся уходят в «Ещё ▾» (выбранный спрятанный чип показывается на месте «Ещё», кнопка подсвечена). Помощники: `formatTaskDeadline`, `taskStatusLabel`, `taskOverdue`, `taskGroup`, `taskWhoText`. **Слайдер задачи** (раскладка задачи Б24: слева шапка «Задача: Название», описание, сведения «Постановщик / Исполнитель / Крайний срок (Просрочена на …) / Статус / Дата создания · ID», чек-лист, поля, фото и кнопки внизу — две основные, остальное в «•••»; справа вкладки «Обсуждение | Хронология», обсуждение первым и на всю высоту; на телефоне — одной колонкой, кнопки прижаты к низу) `openTaskSlider({ task, actions, onAction, canDone, doneHint, canEditTitle, onTitleChange, onItemToggle, onItemPhoto, onFieldChange, onResultPhoto, onResultPhotoRemove, discussion: { count, feed, composer }, onDiscussionOpen, sideTab })` → `{ setTask, getTask, updateItem, setFieldError, setFieldValue, setActions, setCanDone, canDone, setDiscussionCount, feed, composer, panel, close }` — `openSidePanel({ air: true })` с `.b24-entity`, на телефоне на весь экран. Шапка: заголовок (карандаш при `canEditTitle`), «Срочно», статус, «С проверкой» (`needReview`), срок (просрочено — красным), исполнитель или должность и «Взял», оплата (`pay`), автор и дата. Слева: «Описание» (`description`, разметка чата), «Чек-лист» (`checklist: [{ id, text, done, required, needPhoto, photo, doneBy, disabled }]` — галочки, «*», кнопка «Фото» с камерой на телефоне, миниатюра и лайтбокс), «Результат» (`fields: [{ code, label, type: 'text' | 'number' | 'money' | 'photo' | 'select' | 'term', required, value, error, options?, modes? }]`, `onFieldChange` через 600 мс для текста и чисел, сразу — для списка, срока и фото), «Фото результата» (`needPhoto`, `resultPhotos`). Справа вкладки «Хронология» (`history: [{ type: 'created' | 'taken' | 'done' | 'review' | 'accepted' | 'returned' | 'declined' | 'cancelled' | 'edited', at, by, comment }]`) и «Обсуждение N» (`createChatFeed` + `createChatComposer` внутри; при первом открытии — `onDiscussionOpen`, сообщения кладите в `handle.feed`). Внизу кнопки по `actions` (`take`, `done`, `review`, `accept`, `return`, `decline`, `cancel`, `edit`, `approve`, `reject`); `onAction` может вернуть Promise — кнопка занята до конца. «Выполнено» и «На проверку» неактивны, пока не отмечены обязательные пункты (с фото, если `needPhoto`), не заполнены обязательные поля и нет фото результата; под кнопками подсказка, что не сделано (`taskDoneBlockers(task)`); `canDone` / `doneHint` / `setCanDone` — решение сервера. Свой текст пустого раздела списка — `sections: [{ id, label, emptyText }]` или `list.setEmptyText(text)`. **Чат задачи** (раздел «Задачи» в чатах): клик по строке открывает обсуждение задачи в этом же разделе как обычный чат (лента с карточкой задачи и сообщениями, поле ввода; в шапке — название задачи и «Открыть задачу ›»), а в правой панели — `createTaskDetails(host, { task, onOpen, actions, onAction, onItemToggle, onItemPhoto })` → `{ setTask, getTask, setActions, destroy }`: значок и название, кнопка-значок ↗ «Открыть задачу» (`onOpen`), сведения (Постановщик, Исполнитель / Должность и Взял, Крайний срок с «Просрочена на …», Статус, Оплата, Дата создания · ID — `taskInfoCard(task)`, та же карточка, что в слайдере), описание, чек-лист с прогрессом (у пункта с `needPhoto` — кнопка «Фото», миниатюра и лайтбокс; `onItemPhoto(id, file)` возвращает `{ url }`; обязательный пункт без фото отметить нельзя), кнопки действий во всю ширину. Слайдер открывается по «Открыть задачу». **Форма задачи** `taskForm({ value, people, positions, shift, showPay, requireAssignee, templates, loadTemplate, shiftEnd, todayAt, tomorrowAt, onSubmit })` → `Promise<TaskFormData | null>`: заголовок, описание, «Кому» — вкладки «Человек» (поиск `people(query)`), «Должность» (`positions`), «Кто на смене» (`shift` — массив или загрузка; «Любой на смене» → `{ type: 'shift' }`; с `shiftPositions: [{ id, name }]` — по пункту на должность «Любой на смене · Оператор» → `{ type: 'shift', id, name }`); срок датой и временем и кнопками «Через 1 ч / До конца смены (`shiftEnd`) / Сегодня / Завтра / Без срока»; «Срочно», «Нужно фото», «Нужна проверка»; «Оплата, ₽» (`showPay`); чек-лист с перетаскиванием (Enter — следующий пункт, у пункта «Обязательный» и «Фото»); «Из шаблона ▾» сверху заполняет форму (`templates: [{ id, name, data? }]`, иначе `loadTemplate(id)`). Результат: `{ title, description, assignee: { type: 'user' | 'position' | 'shift', id, name } | null, deadline, urgent, needPhoto, needReview, pay, checklist: [{ text, required, needPhoto }], fields: [{ code, label, type: 'text' | 'number' | 'money' | 'photo', required }], templateId }`. **Поля ввода** (`fields`) — то, что исполнитель заполнит в слайдере задачи: в быстрой и полной форме блок «Поля ввода» (кнопка-блок и «Поля ввода» рядом с «Чек-лист»), в нём подпись, тип, код и «Обязательное», поля можно добавлять и удалять; из шаблона приходят через `data.fields` / `loadTemplate`; без кода кит ставит `f1`, `f2`… по порядку. `onSubmit(data)` — строка показывается ошибкой, `false` не закрывает окно. Если задача из шаблона (`templateId`), блок «Поля ввода» — заполнение значений, а не редактор: см. «Рекламации в задачах → Поля шаблона в форме». **Полная форма в слайдере** `openTaskForm({ …опции taskForm, author, side, width })` → `Promise<TaskFormData | null>` — как «Новая задача» в Б24: слайдер справа, слева крупное «Название задачи» и огонёк «Срочно», описание с кнопкой «Чек-лист», карточка «Постановщик (`author`) / Исполнитель / Крайний срок / Оплата» (выбор во всплывающем окне, как в быстрой форме), чек-лист, кнопки-блоки «Чек-лист / Нужно фото / Нужна проверка / Оплата», внизу «Поставить задачу» (с `value.title` — «Сохранить», это правка), «Отмена», справа «Шаблоны ▾» (`templates`); справа — заглушка «Здесь будет чат задачи» или свой `side`. Окно `taskForm` осталось для совместимости. **Быстрая форма** `quickTaskForm({ value, …те же опции, fullFormText })` → `Promise<TaskFormData | null>` — как «+» в чатах задач Б24: окно без шапки, крупное «Название задачи», огонёк «Срочно» и ×, «Описание», строки «Исполнитель» и «Крайний срок» (клик — выбор во всплывающем окне: вкладки исполнителя, дата / время / «Через 1 ч / До конца смены / Сегодня / Завтра / Без срока»), кнопки-блоки «Чек-лист», «Нужно фото», «Нужна проверка», «Оплата» (`showPay`), внизу «Создать», «Отмена», «Из шаблона ▾» (`templates` / `loadTemplate`, как в полной форме; выбранный шаблон заполняет форму и остаётся подписью кнопки) и справа «Полная форма» — открывает `openTaskForm` (слайдер) с набранным и возвращает его результат (`fullForm: 'modal'` — окно `taskForm`). Исполнителя и срок по умолчанию передайте в `value`. **Шаблон** `templateEditor({ value, …, onSubmit, onDelete })` → `Promise<TaskTemplateData | 'deleted' | null>`: название, те же поля, срок относительный (`{ type: 'none' | 'hours' | 'shiftEnd' | 'time' }`), пункты и поля ввода одним списком с перетаскиванием (`steps: [{ kind: 'item', text, required, needPhoto } | { kind: 'field', label, type: 'text' | 'number' | 'money' | 'photo', required, code }]`), повтор (`repeat`: Не повторять / В начале смены / В конце смены — с выбором должности / Каждый день в… / По дням недели… / Раз в неделю / Раз в месяц), «Публиковать в чат» (`publishToChat`). **Где показывать:** `templateEditor({ places: [{ value: 'order', label: 'Карточка заказа' }, …] })` добавляет секцию «Где показывать» — чекбоксы «Показывать в карточке: …» и переключатель «Отдельной вкладкой в карточке» (активен, когда отмечено хоть одно место; подсказка: вкладка рядом с «Задача» в ленте карточки, из нескольких таких шаблонов вкладкой будет первый, остальные — в «Шаблоны ▾») → `data.places: string[]`, `data.tab: boolean`; при правке берутся из `value`. Без `places` секции и полей в результате нет. **Шапка диалога:** кнопки-действия (прямые потомки `.b24-chat__head`), не поместившиеся рядом с названием (меньше 140px), уходят в меню «⋯»; кнопка панели остаётся. **Ширина колонок:** границу списка и левый край правой панели можно тянуть (мышь, палец, ←/→, двойной клик — сброс); пределы 220–520 и 240–640px, ширины запоминаются в localStorage (`data-b24-chat-resize-key`, id каркаса или путь страницы). `initChatLayout(el, { resizable: false })` выключает, `listWidth` / `asideWidth` / `storageKey` / `onResize({ list, aside })` — настройка.
- **Голос, упоминания, черновики, обои, фон ленты.** **Голосовые**: `createChatComposer({ voice: true, onVoice(blob, durationSec, mime), maxVoiceSec: 300 })` — пока поле пустое и нет вложений, на месте «Отправить» микрофон. Нажатие — запись через MediaRecorder (`audio/webm;codecs=opus`, в Safari `audio/mp4`): таймер, уровень (`createMicMeter`), «Отмена» (корзина) и «Стоп»; затем предпрослушивание (`createAudioPlayer`) и «Отправить» / «Удалить»; Esc отменяет, нет доступа к микрофону — тост; `onVoice` возвращает `false` — запись остаётся. `composer.startVoice()`, `cancelVoice()`, `isRecording()`. Вложение ленты `{ type: 'voice', url, duration }` — компактный плеер в пузыре (▶, полоса, время; метаданные грузятся по нажатию). **@Упоминания**: `mentions: { load(query) => Promise<{ id, name, avatar?, caption? }[]>, trigger?: '@' }` — при вводе «@» и букв над полем список (↑ ↓, Enter / Tab, Esc, клик). В поле остаётся «@Имя Фамилия », при отправке текст получает маркер **`@[Имя Фамилия](user:ID)`**, `ctx.mentions` — id упомянутых (`ChatSendContext.mentions`); при правке (`startEdit`) маркеры показываются как «@Имя» и возвращаются при отправке. В ленте (`formatting: true`) маркер — чип `.b24-chat-mention`, клик — `onMentionClick(id, message)`; `chatMarkup.toPlain` и `toHtml` дают «@Имя Фамилия» обычным текстом. **Черновики**: `draftKey` — текст поля сохраняется через общее хранилище кита (`B24UI.setStorage` / localStorage) под ключом `'b24-draft:' + draftKey` через ~400 мс после ввода (упоминания — в `…:m`), восстанавливается при создании, после отправки ключ очищается; `onDraftChange(text)` (пустая строка — очищен), `composer.getDraft()`, `clearDraft()`; при правке сообщения набранный текст возвращается после выхода из правки. `ChatListItem.draft` — в превью «Черновик: текст» (красная метка) вместо последнего сообщения. **Обои**: `await B24UI.pickWallpaper({ categories: [{ id, label, items: [{ id, thumb?, src?, css?, label? }] }], value?, onPreview?(item | null) })` → выбранный элемент (`id === ''` — «Без обоев») или `null` (Отмена; `onPreview` получает прежнее значение). Вкладки категорий, сетка превью 16:10 с подписью и галочкой. **Фон ленты**: `createChatFeed({ background: { image?, css?, pattern?, opacity?, tint?, patternSize? } })` и `feed.setBackground(bg | null)` — тон (картинка или цвет / градиент), цветной слой `tint` и узор `pattern` (url SVG, плиткой, `opacity` по умолчанию 0.14) на высоту видимой области — не прокручивается с сообщениями; в тёмной теме затемняется; пузыри остаются читаемыми. То же CSS-переменными на `.b24-chat-feed`: `--b24-chat-bg`, `--b24-chat-bg-tint`, `--b24-chat-bg-pattern`, `--b24-chat-bg-opacity`, `--b24-chat-bg-size`. Иконка `stop`.
- **Раскрытие** `createDisclosure(host, { label, count?, content, overlay?, open?, onToggle? })` — строка-кнопка «Последние заказы · 5» с шевроном (поворачивается), `aria-expanded` и `aria-controls`, фокус остаётся на кнопке. `content` — узел или функция (вызывается при первом раскрытии; `refresh()` вызывает снова). Без `overlay` панель сдвигает содержимое ниже; `overlay: true` — выпадающая панель шириной с кнопку поверх содержимого, с тенью, закрывается по клику мимо и Esc (фокус — на кнопку). `open()`, `close()`, `toggle()`, `isOpen()`, `setCount()`, `setLabel()`, `destroy()`. Для списков и меню в плавающей панели рядом есть `dropdown` и `showFloat`, но они не рисуют строку-кнопку с шевроном.
- **Работа с сообщением как в Telegram / ВК / MAX** — `createChatFeed({ messageMenu: true, … })` (по умолчанию выключено: остаётся полоска реакций над пузырём). **Контекстное меню** по правому клику на пузыре, долгому нажатию и Shift+F10 / клавише меню: сверху быстрые реакции (`quickReactions`) и «⌄» — все эмодзи (нужен `onReact`), ниже «Ответить», «Переслать», «Копировать», «Изменить» и ваши `actions(m)`; в `actions` можно вернуть `{ separator: true }`, у пункта — `danger: true`. Если в пузыре выделен текст, своё меню не открывается (остаётся меню браузера, у выделения — плашка «Цитировать / Копировать»). **Кнопки сбоку**: при наведении снаружи пузыря, у низа — круглые «Ответить» (`onReply`) и «⋯» (то же меню); на сенсорных экранах их нет, меню — по долгому нажатию. Полоска реакций над пузырём не рисуется (`hoverReactions: true` — вернуть). **Двойной щелчок** по пузырю — `onReply` (`replyOnDoubleClick`, по умолчанию включён вместе с `messageMenu`; не срабатывает на ссылках, вложениях, чипах реакций, блоке ответа; выделение слова снимается). **Режим выбора**: `feed.startSelect(firstId?)` (из вашего пункта «Выбрать»), `getSelected()`, `endSelect()`, `isSelecting()`; кружки-галочки слева (клик по строке переключает), панель сверху «Выбрано: N» + `selectActions: [{ id, label, icon?, danger?, onClick(messages) }]` и «Отмена», Esc выходит; после `onClick` режим закрывается, если он не вернул `false`; `onSelectChange(messages)`. **Удалённое**: `ChatMessage.deleted: true` — серый курсив «Сообщение удалено» вместо текста и вложений, без меню, реакций и кнопок. **Закреплённое**: `feed.setPinned({ id, author?, text?, canUnpin? } | null)` — полоска сверху ленты (pin, «Закреплённое сообщение», текст в одну строку, ✕ при `canUnpin` и `onUnpin`); клик — прокрутка к сообщению, нет в ленте — `onPinnedClick` / `onReplyClick` / подгрузка `onLoadAround`. Поле: панель ответа — «Ответ для {author}» (для `quote` — «Цитата {author}») и текст в одну строку; `formattingButton: false` убирает «Aa»; правый клик по выделению в поле (при `formatting`) — меню «Жирный Ctrl+B / Курсив / Зачёркнутый / Код / Цитата» (префикс `> ` у строк, `composer.format('quote')`) и «Вырезать / Копировать / Вставить»; без выделения — меню браузера.
- **Ответ, цитата, пересылка, форматирование.** Лента: `ChatMessage.replyTo: { id, author?, text?, attachment?, quote? }` — блок «ответ на…» в пузыре над текстом (полоска акцента, автор, до 2 строк; `attachment: 'photo' | 'file' | 'voice' | 'video' | 'geo'` — вместо пустого текста подпись «Фото», `quote: true` — цитата фрагмента, значок кавычек). Клик: исходное сообщение есть в ленте — прокрутка и подсветка, нет — `onReplyClick(id, message)` (не задан, но есть `onLoadAround` — лента сама подгружает окно вокруг). `ChatMessage.forwarded: { from }` — «Переслано от X» курсивом. `onForward(message)` — пункт «Переслать» в меню сообщения. `onQuote(message, selectedText)` — при выделении текста в сообщении (мышь, палец) рядом всплывают «Цитировать» и «Копировать». «Копировать» в меню копирует выделенное, без выделения — весь текст (при `formatting` — без маркеров). Свой пункт («Копировать ссылку на сообщение») — через `actions`. Поле: `composer.setReply({ id, author?, text?, quote? } | null)` — панель «Ответ: Автор — текст…» с ✕ над полем, `onSend(text, ctx)` получает `ctx.replyTo` (id) и `ctx.reply`; после отправки панель сбрасывается; Esc в пустом поле или ✕ — отмена (`onReplyCancel`, `cancelReply()`, `getReply()`). Типично: `onReply: (m) => composer.setReply({ id: m.id, author: m.author, text: m.text })`, `onQuote: (m, s) => composer.setReply({ id: m.id, author: m.author, text: s, quote: true })`. **Разметка** (`formatting: true` у ленты и поля): `**жирный**`, `__курсив__` (одиночное `_` не трогаем), `~~зачёркнутый~~`, `` `код` ``, ```` ```блок кода``` ````, строка с `> ` — цитата, ссылки http(s); внутри кода и ссылок маркеры не разбираются; DOM строится без innerHTML. В поле Ctrl/⌘ + B (`**`), I (`__`), Shift+X (`~~`), E (`` ` ``) оборачивают выделение маркерами (повторно — снимают; без выделения вставляют пару и ставят курсор внутрь), кнопка «Aa» рядом со скрепкой открывает панель B / I / S / `</>`; `composer.format('bold' | 'italic' | 'strike' | 'code')`. Для отправки: `B24UI.chatMarkup.toPlain(text)` (без маркеров) и `B24UI.chatMarkup.toHtml(text)` (безопасный HTML: `b`, `i`, `s`, `code`, `pre`, `blockquote`, `a`, остальное экранировано — для Telegram `parse_mode=HTML`); `chatMarkup.render(text)` — DocumentFragment. React: `formatting`, `onReplyClick`, `onQuote`, `onForward` у `<ChatFeed>`, `formatting`, `onReplyCancel` у `<ChatComposer>` (`composerRef.current.setReply(...)`). Иконки `quote`, `forward`.
- **Папки, закрепление, меню строки** (как в Telegram; хранение, фильтрацию и порядок ведёт ваш код). Список: `ChatListItem.pinned` — значок-булавка у времени, тонкий разделитель после последнего закреплённого (того же `group`); закреплённых ставьте первыми в `items` сами. `ChatChannel.icon` — значок из набора кита (12px) перед подписью бейджа: `channel: { label: 'ВКонтакте', icon: 'users' }`. `createChatList(…, { itemActions: (item) => [{ label, icon?, danger?, checked?, disabled?, separator?, children?, onClick(item) }] })` — меню строки: правый клик, долгое нажатие, Shift+F10 / клавиша меню; `children` — вложенное меню справа («Добавить в папку → Папка 1 ✓ / Папка 2 / + Новая папка»; → открывает, ← и Esc закрывают вложенное), `checked` — отметка ✓. Вернуть `[]` / `null` — без меню (React: `<ChatList itemActions>`). Те же `children` и `checked` теперь есть у пунктов `contextMenu` / `openContextMenu`. Рейл (vanilla): `sortable: true | (item) => boolean` и `ChatRailItem.fixed` — папки перетаскиваются мышью, пальцем (долгое нажатие ≈380 мс) и Alt + стрелки, «Чаты / Линии / Телефон» остаются на месте; `onReorder(ids, all)` — id перетаскиваемых пунктов в новом порядке и всех пунктов; `onAdd` + `addLabel` — кнопка «+» в конце рейла; `itemActions(item)` — меню пункта (правый клик, долгое нажатие, Shift+F10); длинная подпись обрезается с многоточием, полное название в `title`. Иконки `folder`, `pin`, `users` есть в наборе. Окно ввода названия: `await B24UI.prompt({ title, label, value, placeholder, okLabel, cancelLabel, maxLength, allowEmpty, validate })` → введённая строка (обрезанная) или `null` (Отмена / Esc); «ОК» неактивна при пустом значении, Enter подтверждает, `validate(value)` возвращает текст ошибки — окно остаётся открытым.
- **Рейл слева** `createChatRail(chatEl, { items, value, onSelect })` / `<ChatLayout rail={<ChatRail items value onSelect />}>` — узкая (68px) полоса «Чаты / Линии / CRM / Телефон» перед `.b24-chat__list`, как в десктопном Битрикс24. Пункт `{ id, label, icon, href?, counter?, title?, disabled? }` — значок с подписью под ним, кнопка или ссылка (`href`); активный — с подложкой и цветом акцента (`aria-current`); `counter` — `b24-counter` на значке. На ≤768px — горизонтальная панель над списком, в открытой переписке (`.is-dialog-open`) скрыта. `setActive`, `setItems`, `update(id, patch)`. Иконки для рейла и софтфона: `headset`, `chart`, `phone`, `phoneIncoming`, `phoneOutgoing`, `phoneMissed`. **Состояние и перерисовка**: `status` — точка на значке (`online` зелёная, `away` оранжевая, `busy` / `disconnected` красная, `offline` серая, `ringing` зелёная с пульсом, значок «звонит»); `attrs` и `className` — свои атрибуты и класс пункта. Кнопки не пересоздаются: `setActive`, `update` и `setItems` меняют только изменившееся, добавленные снаружи атрибуты и классы сохраняются; `buttonOf(id)` — кнопка для popover. **Общий рейл с панелями**: `createChatRail(chat, { panes: true, items: [{ id, pane: 'phone', … }] })` и в разметке несколько `.b24-chat__pane[data-b24-chat-pane="phone"]` (каждая со своей раскладкой список | переписка | карточка) — выбор пункта показывает свою панель (`onPaneChange`, `setPane`). **Раздел «Телефон»**: в панели `.b24-chat__list` с журналом звонков и кнопкой `<button class="b24-chat__open" data-b24-chat-open>` («Набор» — круглая зелёная кнопка, только на телефоне), `.b24-chat__main` с шапкой `[data-b24-chat-back]` и `.b24-chat__center` с клавиатурой; `initChatLayout` переключает журнал и набор.
- **Список** `createChatList(host, { items, value, onSelect })`: аватар (точка `status`), имя, время («14:05», «вчера», «пн», «12.11»), превью с «Вы:» (`previewOut`), бейдж канала (`channel: 'Telegram'` — фирменным цветом, или `{ label, color }`), счётчик `unread`, `muted`. `subtitle` — подпись под именем, когда превью пустое («Чат должности», «в сети»). Стрелки ↑/↓, Home/End, Enter. `update(id, patch)` — новое сообщение без перерисовки списка.
- **Поиск по сообщениям.** Список: результаты — обычные `items` с `group: 'Сообщения'` (id строки уникален — например id сообщения), `highlight` подсвечивает совпадение в `preview` (`'доставка'`, `['цена','срок']` или диапазоны `[[0, 4]]`; до двух строк, начало обрезается, чтобы совпадение было видно), `dialogId` и `messageId` — ваши данные для перехода. Лента: `feed.scrollTo(id, { highlight?, smooth? })` — по центру и короткая подсветка (`.is-flash`), `false`, если сообщения нет в ленте. `feed.jumpTo(id, loader?)` — если сообщения нет, вызывается `loader(id)` (или `onLoadAround` ленты); он возвращает окно вокруг сообщения: массив, `{ messages, hasMore?, hasNewer? }` или `{ before, message, after, hasMore?, hasNewer? }`. Лента заменяется окном и прокручивается к сообщению; `hasNewer` + `onLoadNewer` (внизу «Показать новее» и подгрузка у низа, результат — в `append`), `setHasNewer(v)`. В React — `<ChatFeed feedRef hasNewer onLoadNewer onLoadAround>`.
- **Непросмотренные реакции и переходы.** В списке чатов `item.reactions: number | true` (и `thread.reactions`) — красный бейдж ❤ рядом со счётчиком непрочитанных или на его месте (число показывается, если > 1); `setItems` обновляет. В ленте `feed.setJumps([{ id: 'reactions', icon: 'heart', count: 3, title: 'Реакции на ваши сообщения' }, { id: 'mentions', icon: '@', count: 1, title: 'Упоминания' }])` — круглые кнопки столбиком справа снизу над кнопкой «Вниз» (она появляется сама, когда лента прокручена вверх; `scrollDownButton: false` — убрать), с бейджем числа; `count: 0` прячет кнопку; клик → `options.onJump(id)`, дальше приложение само ведёт к сообщению: `feed.jumpTo(messageId, loader, { pulse: 'reaction' })` коротко «пульсирует» блоком реакций сообщения (отдельно — `feed.pulseReactions(messageId)`). React: `<ChatFeed jumps onJump scrollDownButton>`; `feedRef.current.pulseReactions(id)`.
- **GIF.** Вкладка «GIF» в панели эмодзи: `createChatComposer(el, { emoji: true, gifs: { search: (q, page) => fetch(…) /* q = '' — популярные */, onGif: (item) => send(item), chips: ['спасибо', 'привет'], credit: 'Powered by KLIPY', placeholder } })` (`openEmojiPicker` / `attachEmojiPicker` — та же опция `gifs`). `GifItem { id, preview (mp4), poster?, width, height, label? }`. Поиск с задержкой 350 мс, чипы быстрых запросов и «Недавние» (последние 20 в хранилище `b24-gifs:recent`), masonry в 2 колонки с пропорциями, бесконечная прокрутка (`page + 1`, пока `hasNext`), скелетоны, «Ничего не нашлось», «Не удалось загрузить» с «Повторить»; играют только видимые превью (при `prefers-reduced-motion` — кадр, проигрывание по наведению и фокусу); стрелки и Enter как у стикеров. Режим запоминается вместе с «Эмодзи | Стикеры». В ленте вложение `{ type: 'gif', url: mp4, poster?, width?, height?, label? }`: без пузыря, как стикер, до 260 px по ширине с пропорциями, плашка «GIF», играет только в видимой области, клик — пауза / пуск (при `reduced-motion` — кадр и ▶); в превью ответа и цитаты — «GIF» (с текстом — «GIF · текст»). **GIF с подписью:** `gifs: { …, attach: true }` — выбор не вызывает `onGif`, а прикрепляет GIF к полю: плашка-превью над вводом с × «Убрать GIF», фокус в поле, кнопка отправки активна и без текста; Enter / «Отправить» отдаёт GIF и текст одним сообщением — `onSend(text, { gif: GifItem, … })`, после отправки GIF снимается. Одна GIF на сообщение, новая заменяет; прикреплённые файлы при этом снимаются; Esc в пустом поле убирает GIF; в режиме правки GIF не показывается; черновик её не хранит. Хост: `composer.setGif(item | null)`, `composer.getGif()`. В ленте сообщение с gif и текстом — пузырь: GIF сверху, текст под ней. React: `<ChatComposer gifs={…}>`. **Профиль автора:** `onAvatarClick(id, message)` делает аватар автора кнопкой «Профиль: <имя>» (курсор, роль, Enter/пробел), имя автора над пузырём — тоже (`onAuthorClick` — отдельный обработчик для имени).
- **Прокрутка колонок `.b24-entity`** (данные | таймлайн) включается только для `.b24-sidepanel__body > .b24-entity` — карточка должна быть прямым ребёнком тела панели; в обёртке колонки не получат высоту панели и прокручивается вся панель (ширина ≥861 px).
- **Видео, этапы, контакты.** Вложение `{ type: 'video', player, url, thumb, name, duration }` (iframe-плеер по клику, ссылка или неактивная плашка); `initStages(root)` для `.b24-stages` со своей разметкой (цвет текущего этапа, наведение); контакты колонкой `.b24-contact-list > .b24-contact`; `createCallLog({ renderRecord })` + `hasRecord`; статус `'unknown'` у рейла и панели.
- **Правка и набор.** `ChatMessage.edited` — подпись «изменено»; `onEdit` у ленты — пункт «Изменить» у своих сообщений; `composer.startEdit({ id, text })` / `cancelEdit()` — плашка «Редактирование» над полем, `onSend(text, { mode: 'edit', editId })`. `feed.setTyping('Анна печатает…' | null)`, `ChatListItem.typing`, `onTyping` у поля (не чаще раза в 3 с).
- **Лента** `createChatFeed(host, { messages, hasMore, onLoadMore, onRetry })`: пузыри `dir: 'in' | 'out'` с автором, временем и статусом (`sending` · `sent` ✓ · `delivered` ✓✓ · `read` ✓✓ синим · `failed` — «Не доставлено: причина» и «Повторить»), служебные строки `dir: 'system'` по центру (с `tone: 'info' | 'warning' | 'danger'` — плашка с цветной полосой слева, текст слева, переносы строк сохраняются), разделители дат, ссылки в тексте. Вложения: `photo` (превью; 2+ фото или видео-файла подряд в одном сообщении — коллаж `.b24-chat-album` шириной пузыря, до 400px: 2 в ряд, 3 — большое и два, 4 — 2×2, дальше ряды по 2–3, больше 9 — плитка «+N»; пропорции рядов по `width`/`height`, клик по плитке — `onPhotoClick` или лайтбокс со всеми фото ленты с нажатого; `photoGrid: false` — выключить), `file` (имя, размер), `voice` (плеер), `video` (`src` — видео-файл с превью `poster`, нативный плеер в пузыре, «развернуть» в лайтбокс вместе с фото, `processing` — «Видео обрабатывается…»; `player` — iframe-плеер), `geo` (точка на карте). `setMessages(все)` сам понимает, что пришло сверху («Показать раньше», прокрутка к верху — позиция не прыгает) или снизу (прокрутка вниз, если вы были у низа или сообщение наше); догружающиеся картинки не сбивают низ.
- **Подключение**: `createChatFeed` и `createChatComposer` можно вызывать прямо на `.b24-chat__main` (после `__head`) или на своих обёртках внутри него — обёртка ленты растягивается сама.
- **Правая панель диалога**: кнопка `[data-b24-chat-aside]` в шапке показывает и скрывает `.b24-chat__aside` (значок `panelRight`); `initChatLayout(el, { onAsideToggle(open), asideOpen })` или событие `b24-chat-aside-toggle` — запомнить состояние. Содержимое: `createChatAside(el, { tabs: ['members', 'media', 'files', 'links', 'voices', 'pinned'], onLoad(tab, cursor) → { items, next }, onOpen(tab, item) })`; «Участники» — свой `content`. Пример: `demo/chat.html?aside`.
- **Закрепы списком**: `feed.setPinned([{ id, author, text, color, colorName, scope, canUnpin }])` — полоса «N из M» с сегментным индикатором и цветной меткой, `onPinnedClick(id)`, `onPinnedList()`, `onUnpin(id)`; вкладка «Закреплённые» — `createChatAside({ pinned, onUnpin })`; окно «Закрепить» — `B24UI.pinDialog({ colors: [{ id, name, color }] })` → `{ color, scope }`. Пример: `demo/chat.html?aside`.
- **Поиск в диалоге с фильтром по реакциям**: `createChatSearchBar(el, { value, placeholder, onSearch, debounce, reactions: [{ emoji, count }], onReactionFilter(emoji | null) })`, `setReactionFilters(list)`; `value` — начальный запрос, `debounce` — задержка `onSearch` в мс (по умолчанию 250; Enter — сразу); `input: false` — только фишки под своей строкой поиска. Пример: `demo/chat.html`.
- **Правая панель: вкладки** `createChatAside(host, { tabs, active, onLoad(tab, cursor), onOpen, mediaLightbox, onTabChange, pinned, onUnpin })` — «Участники · Медиа · Файлы · Ссылки · Голосовые · Закреплённые» внутри `.b24-chat__aside`. «Участники» — ваш контент (`tab.content`), остальные подгружаются порциями при прокрутке: `onLoad` возвращает `{ items, next }` (`next` не задан — больше нет). `active` — вкладка при открытии (по умолчанию первая), `onTabChange(tab)` — пользователь переключил вкладку. Клик по плитке «Медиа» открывает лайтбокс; `mediaLightbox: false` — вместо него `onOpen('media', item)`. Handle: `setTab(id)`, `tab`, `setPinned(list)`, `refresh(id?)`, `destroy()`.
- **Каталог каналов — поиск и пустой список**: `search: false` — без строки поиска (по умолчанию есть); с `onSearch(query)` список не фильтруется, пока вы не вызовете `setChannels(list)`; `emptyText` — текст пустого списка (по умолчанию «Каналов пока нет», при поиске — «Ничего не найдено»).
- **Мелкие помощники задач** (общие для ленты, списка и слайдера): `taskCard(task, onOpen?)` — плашка в ленте (то, что рисует вложение `type: 'task'`), `fillTaskRow(row, task, { active, unread, chat })` — заполняет строку списка (`ChatListItem.task`), `taskProgress({ done, total }, short?)` — полоса «3 из 6» (`short` — «3/6»), `taskStatusBadge(task)` — бейдж статуса, `taskStatusTone(status)` — тон бейджа (`new` — primary, `progress` — warning, `review` — violet, `approval` — purple, `done` — success, остальные — gray), `taskBadge(badge, size?)` — бейдж задачи (`task.badge`), `taskLinks(task, onLink?, onPhone?)` — чипы связей и телефон, `taskTermText(value)` — «до 25.01.2027» / «до использования», `taskFieldText(field)` — значение поля текстом, `taskClosed(task)` — выполнена, отклонена или отменена, `formatTaskDeadlineShort(at)` — для списка: «18:00» сегодня, «завтра», «24 дек.», «вчера», `overdueFor(ms)` — «2 часа», «3 дня», «1 месяц» (насколько просрочена). `DEFAULT_TASK_FILTERS()` — чипы `createTaskListBar` по умолчанию, `TASK_GROUP_LABELS` — подписи групп «Просрочено / Сегодня / Позже / Без срока / Выполненные».
- **Рекламации в задачах** (компенсация клиенту по шаблону; демо — задача «Рекламация: заказ №9064» в `tasks.html` и `chat.html?tasks`, шаблон «Компенсация клиенту»):
  - **Поля «список» и «срок действия».** `fields: [{ code, label, type: 'select', required, options: [{ value, label }], value: '20' }, { code, label, type: 'term', modes: ['date', 'until_used'], value: { mode: 'date', date: '2027-01-25' } | { mode: 'until_used' } }]`. В слайдере список до 4 вариантов — сегменты, больше — выпадающий список (пустой вариант — «Не выбрано» или `placeholder`); срок — переключатель «До даты [дата] / До использования»; значения приходят в `onFieldChange(code, value)` сразу (без задержки) как есть: `value` варианта или объект `{ mode, date? }`; переключение на «До даты» без даты даёт `null`. Обязательное поле считается заполненным, когда выбран вариант / режим с датой. `disabled` — текстом: подпись варианта, «до 25.01.2027», «до использования». В формах (`quickTaskForm`, `openTaskForm`, `templateEditor`) типы «Список» и «Срок действия» в выборе типа поля: у списка редактор вариантов (подпись, значение, ↑ ↓, удалить, «+ Вариант», Enter — следующий; значение без подписи берёт подпись и наоборот, пустые строки отбрасываются), у срока — галочки режимов (хотя бы одна). Наружу: `fields[i].options` только у `select`, `modes` только у `term`; редактор не меняет массивы, переданные в `value` / `data`.
  - **Бейдж.** `task.badge: { text, color }` — рядом с названием в слайдере, панели деталей, плашке в ленте и строке списка (`item.task.badge`); `color` — hex (`#e5483f`) или тон кита (`primary`, `success`, `warning`, `danger`, `violet`, `purple`, `gray`). В `templateEditor` поле «Бейдж»: текст и цвет из палитры (`badgeColors`, свой цвет через пипетку) с превью → `data.badge: { text, color } | null`. Формы принимают `value.badge` (показывают у названия) и возвращают как есть; шаблон (`data.badge`) тоже заполняет.
  - **Согласование.** Статус `approval` («На согласовании», purple), действия `approve` («Согласовать», primary) и `reject` («Не согласовать»; причину спросите сами, как у `decline`) — в `actions`, как остальные. `task.approval: { field, gt, groups: [id | { id, name }], groupNames?, approvedBy?, approvedAt?, rejectedBy?, rejectedAt?, reason?, pending?, canApprove? }` — карточка «Согласование» (в слайдере и деталях): «Скидка > 10% — согласует: Администратор, Управляющий» (подпись поля по `code` из `fields`, порог — подписью варианта списка / суммой, имена групп из `groupNames`, `{ name }` или `positions` слайдера) и «Ждёт согласования» / «Согласовал: Имя, сегодня 14:20» / «Не согласовал: Имя, … — причина»; хронология знает `approved` / `rejected`. В `templateEditor` секция «Согласование»: переключатель, поле из полей шаблона (число / сумма / список; у поля должен быть код), порог «больше N», должности (multiselect из `approvalGroups` или `positions`) → `data.approval: { field, gt, groups } | null`; `value.behavior` возвращается как пришёл.
  - **Связи и телефон клиента.** `task.links: [{ type: 'order' | 'dialog' | 'call', id, title, icon? }]`, `task.clientPhone` — карточка «Связано»: чипы со значками (заказ / чат / звонок), клик → `onLinkClick(link, task)`; телефон — ссылка `tel:` или `onPhoneClick(phone, task)`. В формах — только показ строкой «Связано», если переданы в `value` (`links`, `clientPhone`); возвращаются как есть.
  - **Поля шаблона в форме — заполнение, не редактор** (`fieldsMode`). Если задача ставится из шаблона (`value.templateId` или шаблон выбран в форме «Из шаблона ▾»), блок «Поля ввода» в `openTaskForm`, `quickTaskForm` и `taskForm` показывает поля шаблона сразу вводом значений: список — сегменты / выпадающий список, срок — «До даты [дата] / До использования», число и сумма — инпут (нечисло — ошибка у поля), текст — инпут, фото — загрузка (`uploadPhoto(file, field)` → `{ url }`, без неё значение — `File`; обязательное фото не держит отправку — «можно прикрепить позже»). Добавить, удалить, переименовать поле, сменить тип, варианты, режимы и «обязательное» нельзя; кнопки-блоки «Поля ввода» спрятаны. Обязательные без значения не дают «Поставить»: подсветка и «Заполните поле» у поля, «Заполните обязательные поля» у формы. В `onSubmit` / результате `fields[i].value`: `value` варианта, `{ mode, date? }`, число, строка, `{ url }` / `File`, пустое — `null` (остальное — `code`, `label`, `type`, `required`, `options`, `modes` как есть). `fieldsMode: 'edit'` возвращает редактор структуры (как в форме без шаблона), `'fill'` включает заполнение принудительно. Отдельно: `createTaskFieldsInput(host, { fields, onChange, uploadPhoto, photoLater })` → `{ get, validate, setError, setFields, destroy }` — тот же блок для своих экранов.
  - **Форма с карточки заказа.** `openTaskForm({ value: { title, badge, links, clientPhone, templateId, fields, assignee }, editing: false })` — всё уже заполнено, поля шаблона заполняются (с `fieldsMode: 'edit'` — правятся); `editing: false` оставляет «Поставить задачу» при заполненном названии (по умолчанию правкой считается `value.title`). «Полная форма» из быстрой — тоже создание. React: `<TaskDetails task actions onAction onLinkClick … />` (обёртка над `createTaskDetails`, новые `task` / `actions` применяются через `setTask` / `setActions`), остальное — те же функции (`openTaskSlider`, `quickTaskForm`, `openTaskForm`, `templateEditor`, `taskBadge`) из `airkit-for-b24/react`.
- **Меню строки**: `chatMenuItems(actions, item)` превращает `[{ label, icon, swatch, danger, disabled, checked, separator, children, onClick(item) }]` в пункты контекстного меню: так строятся меню диалога и пункта рейла (правый клик, долгое нажатие, Shift+F10).
- **Время отправки**: `quickSendTimes(now?)` — быстрые варианты окна `pickSendTime` («Сегодня в 20:00», «Завтра в 09:00», «Завтра в 12:00», «В понедельник в 09:00»; прошедшие и ближе минуты отбрасываются), `sendWhen(at)` — подпись «Завтра, 09:00».
- **«Избранное»**: в списке диалогов элемент `{ saved: true, name: 'Избранное' }` — значок-закладка вместо аватара, всегда первым; пункт меню сообщения «В избранное» — `onSaveToFavorites(id, message)`. Пример: `demo/chat.html?saved`.
- **Поле ответа** `createChatComposer(host, { onSend, onAttach, quickReplies })`: textarea растёт с текстом, Enter — отправить, Shift+Enter — новая строка (`enterToSend: false` — по Ctrl/⌘+Enter), скрепка, быстрые ответы над полем, `slots.attachments` — превью вложений, `slots.actions` — свои кнопки. `false` или исключение из `onSend` — текст остаётся. `setDisabled(true, 'Диалог закрыт')` — вместо поля строка с причиной. **Папки быстрых ответов:** `quickReplies` — строки, объекты `{ text, title?, folder? }` или `{ folders: [{ name, items }] }`. Первая папка — чипами над полем (`title` — подпись, `text` — что вставится), остальные — кнопка «Шаблоны ▾» с подменю по папкам; при 8+ шаблонах в меню есть поиск по всем папкам. `onQuickReplyCreate` / `onQuickReplyManage` добавляют пункты «Новый шаблон…» и «Все шаблоны…» (кнопка появляется и при одной папке). `setQuickReplies(list)` принимает те же форматы.
  - **Шаблоны коллекциями**: `templates: { collections, templates: [{ id, title, text, collections: [id] }] }`, `quickCollections: [{ id, name, count }]` (чипы над полем), колбэки `onTemplatePick`, `onCollectionStar`, `onTemplateEdit`, `onTemplateCreate(collectionId?)`, `onCollectionRename`; кнопка «Шаблоны» открывает окно «Все шаблоны»: коллекции вкладками (не влезшие — в «Ещё ▾»), меню «⋯» / правый клик у вкладки (★ над полем, переименовать, удалить), внизу «Добавить ▾» (шаблон / коллекцию). Форма шаблона — `B24UI.templateForm({ template, collections })` → `{ title, text, collections } | { remove: true } | null`. Обновление данных — `composer.setTemplates(data)` / `setQuickCollections(list)`. Пример: `demo/chat.html?tpl`.
  - **Окно «Все шаблоны»**: `openTemplateLibrary({ data: () => ({ collections, templates }), isStarred(id), onPick(template), onStar, onEdit, onCreate(collectionId?), onRenameCollection, onDeleteCollection, onCreateCollection, tab, onTab, onClose })` — поиск, коллекции вкладками (не влезшие — в «Ещё ▾»), список шаблонов активной коллекции; действия коллекции — меню «⋯» у вкладки и правый клик. Клик по шаблону вызывает `onPick` и закрывает окно. Handle: `refresh()`, `close()`, `element`.

```js
const list = B24UI.createChatList(listEl, { items: dialogs, value: 'd1', onSelect: openDialog });
const feed = B24UI.createChatFeed(feedEl, { messages, hasMore: true, onLoadMore: async () => feed.setMessages([...(await api.older()), ...messages]) });
B24UI.createChatComposer(composerEl, { quickReplies: ['Здравствуйте!'], onSend: async (text) => feed.append([await api.send(text)]) });
```

```tsx
<ChatLayout dialogOpen={!!active} onBack={() => setActive(null)} list={<ChatList items={dialogs} value={active} onSelect={setActive} />} aside={<ClientCard />}>
  <ChatHeader title={d.name} meta="Telegram" avatar={<Avatar name={d.name} status="online" />} asideToggle />
  <ChatFeed messages={messages} hasMore onLoadMore={loadOlder} onRetry={resend} />
  <ChatComposer quickReplies={replies} onSend={send} />
</ChatLayout>
```

### Эмодзи, реакции и меню сообщения

- **Выбор эмодзи**: `createChatComposer(host, { emoji: true })` (в React — `<ChatComposer emoji />`, в окне — `composer: { emoji: true }`) добавляет кнопку 🙂 рядом со скрепкой. Панель: «Частые» (хранятся в localStorage), разделы, поиск по русским словам («пицца», «спасибо», «сердце»; «ё» = «е»); стрелки и Enter, Esc закрывает; эмодзи вставляется в позицию курсора. На ≤768px панель — нижний лист. Отдельно: `openEmojiPicker(anchor, { onSelect, align, placement })`, `attachEmojiPicker(composer)`, `searchEmoji(q)`, `getRecentEmoji()`.
- **Реакции**: `ChatMessage.reactions: [{ emoji, count, mine, users }]` — чипы «👍 3» под пузырём (`mine` — подсвечен, `users` — в подсказке). `onReact(messageId, emoji, message)` — клик по чипу или по эмодзи в полоске быстрых реакций. Кит сам реакцию не меняет: поставьте или снимите её на сервере и передайте новый `reactions` через `setMessages` / `update`. Полоска (`quickReactions`, по умолчанию 👍 ❤️ 😂 😮 😢 🙏, «🙂» — любая другая) появляется у сообщения по наведению и фокусу, на телефоне — по долгому нажатию.
- **Меню сообщения «⋯»**: `onReply(message)` — «Ответить», «Копировать» текст (`copy: false` — убрать), свои пункты — `actions: (m) => [{ id, label, icon, danger, onClick }]`.
- **Свой контент в сообщении**: `decorate(message, el)` вызывается для каждого сообщения после отрисовки и после каждой перерисовки (`setMessages` перерисовывает ленту целиком) — дописывайте разметку в `el`, MutationObserver не нужен.

```js
const composer = B24UI.createChatComposer(el, { emoji: true, onSend });
const feed = B24UI.createChatFeed(feedEl, {
  messages, onReply: (m) => composer.setValue(`> ${m.text}\n`),
  onReact: async (id, emoji) => feed.setMessages(await api.toggleReaction(id, emoji)),
  actions: (m) => (m.dir === 'out' ? [{ id: 'del', label: 'Удалить', icon: 'trash', danger: true, onClick: remove }] : []),
  decorate: (m, el) => { if (m.data?.order) el.querySelector('.b24-chat-msg__bubble').append(orderBadge(m.data.order)); },
});
```

### Файлы, скрытый режим, заметки

- **Вложения в поле ответа**: `onAttach(files)` срабатывает на скрепку, перетаскивание файлов на поле и вставку из буфера (Ctrl+V с картинкой; вставка обычного текста не затрагивается). Покажите файл чипом: `composer.addAttachment({ id, name, size, thumb, progress: 0 })`, прогресс — `updateAttachment(id, { progress: 0.4 })`, ошибка — `{ error: 'Файл слишком большой' }`. Пока идёт загрузка, отправка заблокирована; когда файлы загружены, можно отправить только их без текста. `onSend(text, { attachments, mode })`; после успеха чипы убираются. `removeAttachment`, `getAttachments`, `clearAttachments`, `onRemoveAttachment`.
- **Куда бросать и что принимать**: `dropTarget: element` — файлы можно бросать на всю переписку (например, `.b24-chat__main`), она подсвечивается; `accept`, `maxSize` (байты), `maxFiles` (с учётом уже добавленных) проверяются для скрепки, перетаскивания и вставки; отклонённый файл — тост или `onReject(file, 'size' | 'count' | 'type')`. `clearFailedOnSend: true` — после успешной отправки убирать и чипы с ошибкой.
- **Отправка не удалась**: `onSend` вернул `false` или бросил исключение — чипы снова доступны, прогресс, выставленный вашим кодом во время отправки, снимается; пока отправка идёт, чипы приглушены и не убираются.
- **Режим ответа**: `modes: [{ id: 'reply', label: 'Ответ клиенту' }, { id: 'note', label: 'Скрытое сообщение', tone: 'note', placeholder }]` — при двух режимах одна круглая кнопка-глаз рядом с эмодзи (глаз — клиент видит; перечёркнутый жёлтый — скрыто, и «Отправить» тоже жёлтая), при трёх и больше переключатель над полем; `tone: 'note'` красит поле в жёлтый. `setMode(id)`, `getMode()`, `onModeChange`, `setModeDisabled(id, true, 'Клиент ещё не написал')` — кнопка недоступна, причина в подсказке.
- **Заметка в ленте**: `dir: 'note'` — жёлтая подложка, замок и подпись «Видят только сотрудники» (`noteLabel` — свой текст). Выравнивается как исходящее; `mine: false` — заметка коллеги: слева, с аватаром и именем.
- **Подпись чипов реакций**: `reactionsHint` — общая приписка в подсказке («Нажмите, чтобы поставить или убрать свою»).
- **Реакции внутри пузыря, как в Telegram**: `reactionsInBubble: true` у ленты (в React — `<ChatFeed reactionsInBubble>`) — чипы после текста и вложений, в одной строке с временем и статусом (по умолчанию — под пузырём). В чипе вместо числа аватары поставивших: `ChatReaction.avatars: (string | { name, src? })[]` — до трёх кружков 18px с наложением (строка — имя, инициалы; `src` — картинка); при `count > 3` — число. Без `avatars` при `reactionsInBubble` аватары-инициалы строятся по `users`; без `reactionsInBubble` — число, как раньше. Клик, `onReact`, подсказка и `feed.update(id, { reactions })` работают как прежде.
- **Лайтбокс**: `openLightbox(items, start, { label, prevLabel, nextLabel })` — свои подписи вместо «Просмотр скриншота».
- **Настройки уведомлений**: `openNotifySettings({ groups: [{ title, types: [{ id, label, hint }] }], channels: [{ id, label, hint, disabled, soon }], values: { [тип]: { [канал]: bool } }, locked: { [тип]: { [канал]: true | 'подсказка' } }, hints, dnd, onDndChange, dndChannels, quiet: { on, from, to }, onQuietChange, onChange(type, channel, on, values), onSave(state), description })` — слайдер «Настройки уведомлений»: сверху «Не беспокоить» (столбцы из `dndChannels` приглушаются) и «Тихие часы с … до …», ниже таблица «тип × канал» с переключателями, заголовками групп и липкой шапкой столбцов; канал с `disabled` + `soon` — выключен и помечен «скоро»; заблокированная ячейка — `locked` (строка — подсказка). С `onSave` — «Сохранить / Отмена» (`state = { values, dnd, quiet }`, вернуть `false` — не закрывать), без — автосохранение через `onChange` и «Закрыть». `description` — подпись над таблицей. В узком месте (контейнер < 600px) строки становятся карточками. `createNotifySettings(host, …)` — то же без слайдера; handle: `getState`, `getValues`, `setValues`, `setDnd`, `setQuiet`. В центре уведомлений пункт «•••» → «Настройки уведомлений» — опция `onSettings`. Демо: `chat.html`, колокольчик → «•••».
- **Центр уведомлений** (колокольчик): `openNotifications({ items, title, onAction, onRead, onRemove, onClear, onReadAll, onFilter, onLoadMore, hasMore, sound, onSoundChange, dnd, onDndChange, menu, onOpen, onCountChange, emptyText })` → панель справа (на телефоне — на весь экран); `createNotifications(host, …)` — то же содержимое в своём месте. Шапка: колокольчик, «Уведомления», «Фильтр + поиск» (с `onFilter` — на сервере, без него — по загруженным), «Очистить все», «•••» («Прочитать все», «Звук уведомлений», «Не беспокоить» с галочками, свои пункты `menu`). Секция «Нужна ваша реакция N» — уведомления с `actions: [{ id, label, primary }]`: кнопки (основная и вторичные; `onAction(id, actionId)` может вернуть Promise), после ответа — `update(id, { answered: 'Подтверждено' })`. Ниже — обычные уведомления по дням («Сегодня», «Вчера», дата): аватар автора или значок (`icon`, `color`), имя или `title`, текст с разметкой чата (жирное, ссылки `[текст](https://…)`), время справа внизу, точка непрочитанного; клик — прочитано (`onRead`) и `onOpen`, по наведению ✓ и ×. Прокрутка вниз — `onLoadMore` + `append(items)` / `setHasMore`. Handle: `setItems`, `prepend` (новые), `append`, `update`, `remove`, `unreadCount`, `getItems`, `setSound`, `setDnd`, `panel`. Бейдж на колокольчике — `onCountChange(n)` → `bar.setActions([{ id: 'bell', counter: n, … }])`. `title` — заголовок вместо «Уведомления» (он же имя ленты для скринридера), `emptyText` — текст пустого списка (по умолчанию «Уведомлений нет»; при поиске — «Ничего не найдено»). Демо: `chat.html`, колокольчик в правой панели.
- **Окно чата**: `openChatDock({ headExtra: node })` или `dock.slots.head` — свои кнопки и аватары в шапке («Пригласить», приглашённые); в свёрнутом окне скрыты.
- **Участники**: `Member.actions: [{ id, label, icon, danger }]` + `onAction(actionId, member)` — кнопки справа («Удалить из чата»), клик не вызывает `onSelect`.
- **Группы в списке диалогов**: `ChatListItem.group: 'Покупатели'` — заголовок перед первым диалогом группы (порядок — как в items).
- Иконка `userPlus`. В React: `<ChatComposer composerRef={ref} modes onModeChange />`, `<MemberList onAction />`.

### Мессенджер сквозь раздел: правая панель и окна чата

Как в Битрикс24: чат с клиентом под рукой на любой странице — например, в кассе рядом с чеком.

- **Правая панель** `createMessengerBar({ items, value, onSelect, onAll, allCounter, actions })` — fixed-колонка у правого края под шапкой `AppShell`: «Все чаты», аватары диалогов (счётчик 99+, точка статуса, подсказка «имя · канал»), кнопки внизу (`actions: [{ id, icon, label, counter, active, onClick }]`), активный — с обводкой. Прокрутка без полосы, на ≤768px скрыта. Пока панель открыта, `html.b24-has-im-bar` — контент `.b24-shell__main` и `.b24-app` отступает. `setItems`, `update(id, patch)`, `setActive`, `setActions`, `setAllCounter`, `setGroups`. Группы («Линии» / «Сотрудники»): `groups: [{ id: 'lines', label: 'Линии', icon: 'headset', counter?: true }, { id: 'staff', label: 'Сотрудники', icon: 'users' }]` и `group: 'lines'` у элемента — перед первым элементом группы тонкая линия и значок с подсказкой `label` (`role="separator"`), `counter: true` — сумма непрочитанных группы на значке. Группы идут в порядке `groups`, внутри — как в `items`; без группы или с неизвестной — в конце без разделителя; у пустой группы разделителя нет. Без `groups` — один список, как раньше. React: `<MessengerBar groups>`. Действие с `place: 'top'` стоит вверху панели после «Все чаты» (по умолчанию — внизу).
- **Окно чата** `openChatDock({ id, name, avatar, status, meta, feed, composer, onExpand, onClose })` — плавающее окно у правого края (рядом с панелью): шапка с «Открыть полностью», «Свернуть», «Закрыть»; внутри `createChatFeed` (`feed: { messages, … }`) и `createChatComposer` (`composer: { onSend, quickReplies }`, без `onSend` — только чтение). Повторный вызов с тем же `id` разворачивает открытое окно. Несколько окон — в ряд, ширина окна не сжимается; что не помещается, сворачивается (старые первыми), а самые старые полоски уходят в кнопку «+N» с меню. Свёрнутое — полоска с именем и счётчиком (`setCounter(n)`). На телефоне — нижний лист на 70% высоты. **Растягивание:** за верх, левый край и угол (окно прижато к низу справа); размер по умолчанию (`--b24-chat-dock-width` / `-height`) — минимальный, больше экрана не станет; `resizable: false` — без ручек. **«Открепить»** (булавка в шапке): окно выходит из ряда, стоит поверх панелей и других окон (`bringToFront`, своё — выше по щелчку), перемещается за шапку, растягивается за любой край, за экран не уходит; «Прикрепить» возвращает в ряд; `detachable: false` — без кнопки, `detached: true` — открыть сразу откреплённым. Размер, откреплённость и положение запоминаются в `localStorage` (`b24-chat-dock`) и применяются ко всем следующим окнам (новые откреплённые — лесенкой); `remember: false` — не запоминать, `size: { width, height }` — свой начальный размер. События на окне: `b24:chat-dock-resize` (`{ id, width, height }`), `b24:chat-dock-detach` (`{ id, detached }`). Хэндл: `feed`, `composer`, `minimize`, `restore`, `toggle`, `setHeader`, `detach`, `attach`, `isDetached`, `setSize`, `getSize`, `close`; `getChatDocks()`. **Со слайдером:** при панели мессенджера слайдер (`openSidePanel`) выезжает от её левого края, панель кликабельна; окна чата стоят над слайдером и подложкой (поднимаются при его открытии по событию `b24:sidepanel-open` и по щелчку в окно), в них можно копировать текст и печатать, Esc сворачивает окно, не слайдер — так данные из переписки переносятся в открытую карточку.
- **Звук и уведомления**: `notifySound({ dedupeKey })` — короткий «дзынь» через WebAudio, без файла (до первого клика на странице браузер звук не даст — вернётся `false`); `requestNotifyPermission()` — из обработчика клика; `desktopNotify({ title, body, tag, onClick })` — системное уведомление, по умолчанию только если вкладка не на виду. Ключ `dedupeKey` / `tag` — из нескольких открытых вкладок звенит и показывает одна (`claimNotify(key)` через localStorage).

```js
const bar = B24UI.createMessengerBar({ items, onSelect: (id) => openDock(id), onAll: () => location.href = '/staff/chats/' });
const dock = B24UI.openChatDock({ id, name: 'Мария', meta: 'Telegram', feed: { messages }, composer: { onSend: (text) => api.send(id, text) } });
socket.on('message', (m) => { dock.feed.append([m]); if (dock.isMinimized()) dock.setCounter(++unread); B24UI.notifySound({ dedupeKey: m.id }); });
```

React: `<MessengerBar items value onSelect onAll actions />`, `<ChatDock id name meta messages onSend onClose minimized counter />` — рендерятся поверх страницы, на месте ничего не выводят.

### Люди: участники и выбор сотрудника

- **Список участников** `createMemberList(host, { items, onSelect, title })` — аватар с точкой `status` (`'online' | 'away'`), имя, подпись `caption` (должность, «в сети»), `meta` справа («Админ»), `self: true` — отметка «вы», строка неактивна (`selfSelectable: true` — можно выбрать), `disabled`. `title: 'Участники'` — заголовок с числом. Без `onSelect` строки не кликаются. `compact` — мельче, для узкой колонки и окна чата. Хорошо встаёт в `.b24-chat__aside`. `setItems`, `update(id, patch)`, `setSelected(ids)`.
- **Выбор сотрудника** `pickUser({ users, title, placeholder, emptyText, multiple, exclude, selected })` — модалка с поиском по имени и должности (каждое слово — начало слова, «ё» = «е»), ↓ из поиска — в список, Enter — первый найденный. Один человек — клик сразу закрывает окно, промис резолвится `Member`; `multiple: true` — галочки и кнопка «Выбрать (N)» (`okText`), резолвится `Member[]`. Отмена / Esc — `null`. `exclude` — скрыть уже добавленных; поиск по серверу — `load: (query, signal) => Promise<Member[]>` вместо `users`. `placeholder` — подсказка в строке поиска, `emptyText` — текст, когда никого не нашлось (по умолчанию «Никого не нашлось»). Фильтр отдельно — `matchMember(member, query)`.

```js
B24UI.createMemberList(asideEl, { title: 'Участники', items: [{ id: '1', name: 'Марина Ковалёва', caption: 'Управляющая', status: 'online', self: true }], onSelect: openProfile });
const user = await B24UI.pickUser({ users: staff, title: 'Новый чат' });           // Member | null
const added = await B24UI.pickUser({ users: staff, multiple: true, exclude: memberIds, okText: 'Добавить' }); // Member[] | null
```

**Групповой чат** — `pickUser({ multiple: true, groups, titleField, okText })` (то же — `pickMembers`):
- `groups: [{ id, label: 'Должности', items: [{ id, name, caption?, members: ['id', …] }] }]` — вкладки «Сотрудники» + по вкладке на группу. Строка «Курьер · 12 чел.» с чекбоксом: отметка добавляет всех `members`, снятие убирает только пришедших из неё; часть выбрана — `aria-checked="mixed"`. Недоступных (`disabled`, «вы», `exclude`) группа не добавляет.
- `titleField: { label, placeholder, value, required }` — поле «Название чата» сверху; результат `{ title, users }` вместо `Member[]`. Кнопка (`okText`) неактивна при 0 выбранных и пустом обязательном названии.
- Внизу «Выбрано: N» и чипы с крестиком (`chips`, по умолчанию включены при groups/titleField); `exclude` / `selected` / `Member.disabled` + `meta: 'в чате'` — как раньше.
- `createMemberList`: `onAdd` + `addLabel` — строка «+ Добавить участников» над списком; `Member.role` — плашка роли справа («Создатель»).

```js
const r = await B24UI.pickUser({ users: staff, multiple: true, okText: 'Создать чат', titleField: { placeholder: 'Название', required: true },
  groups: [{ id: 'pos', label: 'Должности', items: [{ id: 'cook', name: 'Повар', members: ['1', '2'] }] }] });  // { title, users } | null
```

React: `<MemberList items title onSelect compact selected />`; `pickUser` — та же функция из `airkit-for-b24/react`.

## Уведомления: причина закрытия и ключ

Умолчания для всех тостов (и вызовов самого кита): `B24UI.setToastDefaults({ position: 'top-right' })` или `window.B24UI_CONFIG = { toast: { position: 'top-right' } }`; опции вызова важнее.

Один угол и обход плавающих элементов:

```js
B24UI.setToastDefaults({ position: 'top-right', lockPosition: true });   // все тосты — в одной стопке, position у вызова игнорируется
const off = B24UI.trackToastAvoid(myPanel);   // своя плавающая панель у правого края: тосты top-right уходят левее неё; off() — снять
// карточка звонка и панель IM (createMessengerBar) уже зарегистрированы сами
B24UI.setToastInterceptor((message, o) => (message === 'шум' ? false : { ...o, duration: 6000 }));   // хук на все тосты, в том числе кита; null — снять
```

Подменять `B24UI.toast` не нужно, но можно: в `b24ui.js` это обычный объект. Подмена не видит вызовы внутри кита — для них `setToastInterceptor`.

`toast(text, { onClick, closeOnClick, sticky, action: { label, icon } })`: `onClick(e)` — клик по тексту и иконке (рука, role=button, Enter/пробел), тост остаётся, пока не вернули `true` или не задан `closeOnClick`; `sticky: true` — не вытесняется стопкой; `action.icon` — иконка у кнопки действия. Пуш, закрываемый только кнопкой: `{ closable: false, duration: 0, sticky: true, onClick: openOrder, action: { label: 'Позвонить', icon: 'phone', onClick: call } }`.

`toast(text, { secondaryAction: { label, icon, menu: [{ label, onClick, keepOpen? }] } })`: вторая кнопка после `action`; с `menu` открывает меню кита («Отложить» → на 1 / 2 / 3 часа), выбор пункта закрывает тост (`reason: 'snooze'`, кроме пунктов с `keepOpen: true`), пока меню открыто — таймер тоста стоит; без `menu` — `onClick` и `reason: 'action2'`.

`toast(text, { onClose, key })`: `onClose(reason)` вызывается один раз, `reason` — `'user'` (крестик), `'action'` (кнопка действия), `'action2'` (вторая кнопка без меню), `'snooze'` (пункт меню второй кнопки), `'timeout'`, `'limit'` (вытеснен, когда в стопке больше `TOAST_LIMIT`), `'api'` (`handle.close()`). Постоянное уведомление (`duration: 0`) запоминает «закрыто пользователем» по `reason === 'user'`. `key` — ключ дедупликации: тост с тем же ключом не плодится, а обновляет текст и счётчик ×N (без `key` — по типу и тексту).

## Результат операции

Короткое окно «Оплата успешна» с рисующейся галочкой, как на платёжном терминале, для кассы и выдачи: вместо обычного `alert('Готово')`.

```js
await B24UI.showResult({ type: 'success', title: 'Оплата успешна', subtitle: '2 490 ₽ · Заказ №9061' });   // закроется через 3 с
const r = B24UI.showResult({
  type: 'error', title: 'Оплата не прошла', subtitle: 'Банк отклонил карту', autoClose: 0,
  actions: [{ text: 'Повторить', variant: 'primary', onClick: retry }, { text: 'Отмена', variant: 'link' }],
  onClose: (reason) => …,
});
r.close(); r.result.then((reason) => …);      // reason: 'timeout' | 'user' | 'action' | 'api'
```

- `type`: `success` — зелёный круг и галочка, `error` — красный с крестиком, `warning` — жёлтый с «!». Кольцо прорисовывается, круг наливается, знак рисуется штрихом (≈0,9 с); при `prefers-reduced-motion` или `animate: false` иконка показывается сразу.
- `autoClose` (по умолчанию 3000 мс, `0` — не закрывать): внизу окна убывает полоса прогресса. Клик по окну или подложке, Esc и Enter закрывают раньше (`dismissible: false` — только таймер, кнопки и `close()`). Кнопки `actions` — как у `modal()`: `onClick` может вернуть промис (кнопка в состоянии загрузки), `closes: false` оставляет окно.
- `glass: true` — стеклянное окно для тёмных обоев, по умолчанию светлое. Хэндл — thenable: `await showResult(...)` даёт причину закрытия.
- Та же иконка в своё окно или состояние «Оплачено»: `resultIconHtml(type, { animate, size })` (строка) или `createResultIcon(host, { type, animate, size })` → `{ element, setType, replay, destroy }`; размер — `--b24-result-size`. React: `<ResultIcon type animate size />`, окно — `showResult` из `airkit-for-b24/react`.

## Обои страницы и читаемость

Любая фоновая картинка делает интерфейс нечитаемым, если не подложить под текст затемнение (scrim) и размытие. `B24UI.setAirWallpaper(src, { strength })` ставит картинку фоном Air и сама подбирает их:

```js
const info = await B24UI.setAirWallpaper('/wallpapers/forest.jpg');   // { sidebar, header, page, blur, luma, busy, fallback }
await B24UI.setAirWallpaper(url, { strength: 'strong' });             // 'soft' | 'auto' (по умолчанию) | 'strong'
await B24UI.setAirWallpaper(null);                                    // штатный фон
```

- Замер идёт по трём зонам (боковое меню, шапка, страница) с учётом `background-size: cover` и размера окна; берутся самые светлые места, а не среднее. Затемнение — по WCAG: 4.5:1 для меню, 3:1 для заголовков (`'strong'` — 7:1 и 4.5:1, `'soft'` — 3.5:1 и 3:1).
- Результат: `--b24-wp-a-side`, `--b24-wp-a-head`, `--b24-wp-a-page`, `--b24-wp-blur`, `--b24-wp-scrim` и `data-b24-wallpaper="light|dark|unknown"` на `<html>`. Сайдбар, шапка оболочки (`.b24-shell__header` — стекло: заливка и размытие, см. `.b24-shell--header-glass`), панель мессенджера и заголовки на подложке подхватывают их сами. Белые карточки обои не затрагивают.
- Картинка с другого домена без CORS-заголовков не читается: берутся осторожные значения (`fallback: true`). Держите обои на своём домене или отдавайте `Access-Control-Allow-Origin`.
- Если обои ставятся вручную через `--b24-air-bg-image`, эти правила не включаются: вызывайте `setAirWallpaper`.

## Перестановка блоков

Блоки в колонке карточки сущности (`.b24-entity__main`) двигаются перетаскиванием с зажатым **Ctrl** (⌘ на Mac, Alt) и левой кнопкой мыши. Esc во время перетаскивания — отмена. Порядок запоминается в хранилище кита. Включается автоматически; на другом контейнере — `<div data-b24-reorder>` или `B24UI.enableBlockReorder(el, { items: '.card', key: 'my-key', onReorder: (ids) => save(ids) })` (`data-b24-reorder="off"` отключает). Id блока — `data-b24-block`, иначе текст `.b24-card__title`. Событие `b24:reorder` (`detail.ids`). На телефоне — долгое нажатие на блок, затем перетаскивание.

## Детализация расчёта

`B24UI.breakdown(el, opts)` (`createBreakdown`, React `<Breakdown>`) — карточка, где итог раскладывается на секции и строки с объяснением («Начисления курьеру», «Мои начисления»). Демо — `breakdown.html`.

```js
const b = B24UI.breakdown(el, {
  title: 'Анна Рябова', subtitle: '12 ноября', total: 1740,
  parts: [{ key: 'shift', label: 'Выходы', sum: 500 }, { key: 'orders', label: 'Доставки', sum: 1140 }],   // чипы формулы; клик → секция с тем же key
  sections: [
    { key: 'shift', title: 'Выходы', count: 1, sum: 500, hint: 'за выход: 500 ₽, от 10 — 600 ₽', rows: [{ id: 's1', text: 'Основа', sub: '5 заказов', sum: 500 }] },
    { key: 'orders', title: 'Доставки', count: 3, sum: 1140, collapsed: false,
      actionsHtml: '<button class="b24-btn b24-btn--sm" data-action="add">+ Добавить</button>',   // клик по [data-action] → onAction(key, action, event)
      groups: [{ title: 'Рейс 8', sum: 900, rows: [
        { id: 'o1', html: '<a href="#">№7371</a>', sub: 'Кумово · 12:40', badges: [{ text: 'доставлен', kind: 'success' }], sum: 450, auto: 450, editable: true, removable: true },
        { id: 'o2', text: '№7372', sum: 100, auto: 450, editable: true, note: '450 → 100: второй заказ рейса в ту же зону' },
      ] }] },
  ],
  money: (v) => B24UI.formatMoney(v),                      // по умолчанию «1 740 ₽»
  onChange: (rowId, value) => save(rowId, value),          // value === null — вернуть авто
  onRemove: (rowId) => confirmAndDelete(rowId),            // подтверждение — снаружи
  onAction: (sectionKey, action, event) => {},
});
b.update({ total, sections });   // перерисовать (состояние свёрнуто/развёрнуто сохраняется по key)
b.toggle('orders'); b.scrollTo('orders'); b.destroy();
```

- Строка: `sum` — итоговая сумма (`null` → «—»), `auto` — расчётное значение. Если `sum !== auto` (или `manual: true`), строка помечена бейджем «вручную». Клик по сумме (`editable`) открывает поле: пустое значение = «авто» (плейсхолдер — `auto`), Enter/blur — `onChange`, Esc — отмена. Без `editable` сумма — просто текст.
- `html` — доверенный HTML основного текста (ссылка), вместо него `text`. Бейджи `kind`: `success | warning | danger | primary | violet | gray`.
- ✕ (`removable`) — при наведении, на тач-экранах всегда; место под него резервируется во всей карточке, суммы стоят в одну колонку. Пустая секция показывает `empty` («нет за период»). Отрицательные суммы — красным.
- Слагаемое формулы с отрицательной суммой рисуется со знаком «−» и суммой по модулю (`+ 7 200 ₽  − 250 ₽`); `part.op: '+' | '−'` задаёт знак явно.
- Серверная разметка: `.b24-breakdown > __head (__title · __total · __parts > __part-chip + __op) · __section (.is-collapsed) > __section-head (__toggle · __count · __actions · __sum) · __hint · __body > __group (__group-head > __group-main (__group-title · __group-sub) + __group-sum; __group-rows) · __row (.is-manual) > __main (__text · __meta > __sub + __badges) + __side (__sum · __note) · __remove · __empty`. Группа: `{ title, sub, sum, rows }`; счётчик секции — `countKind` (по умолчанию серый).

## Конструктор чеков: блоки, лента, QR, зоны печати

Пример — `demo/receipt.html`. Все компоненты работают и поодиночке.

- **Сортируемый список** `createSortable(host, { items, toggle, renderBody, renderItem, onReorder, onToggle })` / `<SortableList>`: строки-блоки с ручкой, включателем (`toggle: true`, `enabled`) и раскрывающейся частью (`renderBody(item, el)` — есть, строка раскрывается; вызывается один раз). Перетаскивание за ручку мышью, пером и пальцем; на телефоне ещё и долгое касание по строке (страница при этом не листается). С клавиатуры: Alt+↑ / Alt+↓ на ручке (↑ / ↓ без Alt — к соседней ручке), позиция озвучивается. Esc во время перетаскивания — отмена. Развёрнутая строка двигается целиком. `fixed: true` — строка стоит на месте («Итого» внизу). `onReorder(ids, { id, from, to })`; `update`, `move`, `expand`, `getOrder`, `contentOf` / `bodyOf`. В React `content` и `body` — обычные узлы (порталы), порядок хранит родитель.
- **Чековая лента** `createReceipt(host, { lines, paper: 58 | 80, switcher })` / `<Receipt>`: моноширинный блок шириной в символах (58 мм — 32, 80 мм — 48; `width` — любое число), на подложке «бумага» с рваным краем (`torn: false` — без него); на узком экране масштабируется по ширине. Строки: `{ text, bold, dh, dw, align, invert }` (двойная высота / ширина, выравнивание, «белым по чёрному»), `{ sep: '-' }`, `{ cols: [слева, справа] }` (правая колонка по краю, левая переносится), `{ qr, label }`, `{ barcode, label }` (заглушка), `{ blank }`. Перенос по словам с учётом двойной ширины. `setLines`, `setPaper`, `setWidth`, `getText()` — ровно то, что напечатал бы принтер.
- **QR-код** `createQr(host, text, { size, ecc, label })` / `<Qr value />`, `qrSvg(text)`, `qrMatrix(text)`: без зависимостей, версии 1–10 (до ~210 байт при уровне M), UTF-8, уровни L/M/Q/H. Проверен сторонним декодером.
- **Дерево**: у `TreeItem` — `badges` (значки или чипы справа). Значение узла с наследованием: `valueOptions: [{ value, label, color }]`, `values: { id: ['kitchen'] }`, `onValueChange(id, value | null)`. Узел без своего значения показывает унаследованное серым с подписью «как у родителя» (`inheritLabel`); клик по значению — выбор набора, там же «Как у родителя»; ↺ — сбросить к родителю. Своё значение остаётся у потомка при смене родителя. `getValues`, `setValues`, `getEffective(id)`.
- **Дерево: перенос и действия** (`demo/kb.html`): `draggable: true` — ручка слева; перетащить между соседями (порядок) или на середину узла (внутрь раздела); с клавиатуры Alt+↑ / ↓ / → / ←, Esc — отмена. `canDrop(item, parent)` запрещает перенос, `onMove({ id, item, fromParentId, parentId, index })` вызывается после переноса (вернуть `false` — откат). `actions: [{ id, label, icon, danger, separatorBefore }]` (или функция от узла) — меню «…» справа (и клавиша ContextMenu), выбор — `onAction(id, item)`. `handle.rename(id)` / F2 — правка названия на месте, `onRename(id, label, item)`; `getItems()` отдаёт текущее дерево. Дерево хранит свою копию `items`.
- **Автосохранение** `createSaveStatus(host)` / `<SaveStatus state />`: `setState('saving' | 'saved' | 'error' | 'neutral' | 'idle', { time, text })` (`neutral` — серый текст без значка: «Опубликованная версия») → «Сохраняю…», «Сохранено · 14:32», «Не сохранено — повторяю» (`role="status"`, `compact` — только значок). Для слота `extra` шапки или шапки панели; на подложке Air цвет подстраивается.
- **Панель**: `handle.setFooter(content | null)` меняет футер без пересоздания (сворачивание в «Ещё ▾» пересчитывается). `initToc` в теле `openSidePanel` сам следит за прокруткой панели (или `data-scroller="селектор"` / `initToc(el, { scroller })`); заголовки ищутся внутри панели, одинаковые id на странице не мешают. Липкое оглавление — `.b24-toc--sticky` (оглавление и текст соседи в строке grid / flex; отступ сверху — `--b24-toc-top`).
- **Текст `.b24-prose`**: `blockquote` (+ `cite`/`footer`), `mark`, чек-лист (`ul.b24-checklist` или `li > input[type=checkbox]`), `.b24-delimiter` («***»), `.b24-callout` с `.b24-callout__title`.
- **Блочный редактор Editor.js**: обёртка `.b24-blockeditor` подкрашивает `.ce-*`, `.cdx-*`, `.tc-*` под токены кита (блоки, тулбар, меню «/», inline-тулбар, список, чек-лист, цитата, выноска, маркер, таблица, код); светлая и тёмная тема — сами.

```js
const list = B24UI.createSortable(el, { items: blocks, toggle: true, renderBody: (item, body) => body.append(form(item)), onReorder: (ids) => save(ids) });
const receipt = B24UI.createReceipt(el2, { paper: 58, switcher: true, lines: [{ text: 'ЧЕК', bold: true, dh: true, align: 'center' }, { cols: ['Пицца', '2 × 450'] }, { qr: url }] });
B24UI.createTree(el3, { items, select: false, valueOptions: zones, values: { all: ['desk'] }, onValueChange: save });
```

## Софтфон: набор, карточка звонка, статус линии

Пример — `demo/phone.html`. Компоненты показывают состояние и сообщают о действиях; сами звонки (WebRTC, SIP, телефония Битрикс24) — ваш код.

- **Клавиатура** `createDialpad(host, { onDial, onKey, mode })` / `<Dialpad>`: поле номера и кнопки 1–9 * 0 # с буквами (ABC, DEF…, у 0 — «+»; удержание «0» вводит «+»). Ввод с клавиатуры компьютера (буквы игнорируются), Enter — позвонить; вставка нормализуется: «8 (999) 123-45-67» → «+7 (999) 123-45-67» (российские 8…/7…/9… — в +7, остальное как есть, `*100#` не трогается). `onDial(number, formatted)`; `mode: 'dtmf'` / `setMode('dtmf')` — во время звонка: каждое нажатие уходит в `onKey(key)`, номер не набирается. `captureKeyboard: true` — слушать клавиатуру на всём документе (для popover). `normalizePhone(text)`, `formatPhone(number)`. `internalMaxLength: 4` — внутренние номера (7xx, 8xx, 1001) из не более чем 4 цифр остаются как есть, а не превращаются в «+7…» (`normalizePhone(text, { internalMaxLength })`). Поле номера защищено от общих стилей `input` шаблона. Кнопка вызова — круглая зелёная трубка по центру под клавиатурой (подпись в `title` и `aria-label`); `callButton: 'wide'` — широкая с подписью.
- **Карточка звонка** `createCallCard(host, { state, name, number, onAnswer, onDecline, onHangup, onAction })` / `<CallCard>`: `incoming` — «Ответить / Отклонить»; `dialing`, `active` (таймер mm:ss), `held`, `ended` — кнопки «Без звука / Удержание / Клавиши / Перевести» (`actions` — свои; `toggle` — переключатель с `aria-pressed`) и красная «Завершить». `onAction(id, pressed)`; «Удержание» само переводит в `held`. `setState`, `setInfo`, `setPressed`, `getDuration`; `slots.extra` — место под кнопками (клавиатура DTMF, индикатор микрофона).
- **Плеер записи** `createAudioPlayer(host, { src, duration, compact, download, onPlay, onEnd, onError })` / `<AudioPlayer src duration compact download />`: play / pause, перемотка по полосе (мышь, касание, стрелки), «текущее / общее» время, скорость 1× / 1,5× / 2× (`speeds`), «Скачать» (`download: true` или имя файла). `compact: true` — одна строка для строки журнала (▶ 0:12 ━━○━━ 2:05 1×; на ≤480px без общего времени и «Скачать»), обычный — для карточки звонка. Источник может отдаваться с Range (206); пока длительность неизвестна — «—:—» и перемотка недоступна (`duration` — если знаете заранее, `preload: 'none'` — не грузить метаданные до нажатия). Ошибка загрузки или формата — текст («Не удалось загрузить запись…», `errorText` — свой) и «Повторить», а не пустой плеер; `onError({ code, message })`. Одновременно играет один плеер (`exclusive: false` — отключить). `play()`, `pause()`, `seek(sec)`, `setSpeed`, `setSrc(src, duration)`, `audio` — сам элемент. Компактный плеер ставьте рядом со строкой журнала или в раскрытие под ней: внутри кликабельной строки `createCallLog` (она кнопка) кнопки вкладывать нельзя.
- **Не модальная карточка**: `createCallCard(document.body, { floating: true, state: 'incoming', … })` — плавает справа вверху под шапкой без затемнения и блокировки страницы (`{ position: 'top-left' | 'bottom-right' }`); «Свернуть» превращает её в полоску внизу экрана: имя, таймер, «Развернуть», «Завершить» (`minimize()`, `restore()`, `onMinimize`). `slots.customer` — место под карточку клиента (заказы, «Новый заказ», «Открыть заказ»). На телефоне — на всю ширину. Свернуть можно и входящий звонок: в полоске «Ответить» и «Отклонить». Итог: `setState('ended', { text: 'Ответил коллега' })` — свой текст вместо стандартного (`statusText` в React), `onClose` добавляет кнопку «Закрыть» (в карточке и в полоске). `setStartedAt(ts)` и `setState('active', { startedAt })` — таймер от момента ответа на стороне сервера (ringing → talking). «Ответить», «Отклонить» и «Завершить» — круглые кнопки (зелёная и красные) с подписью под ними. **Блок клиента — кнопка**: `onContactClick()` — область с аватаром, именем и номером становится кнопкой (еле заметный фон, сильнее по наведению, справа шеврон «›», Enter / Space, `aria-label` «Карточка клиента: {name}»); такой блок карточку не тянет. **Где таймер**: `timerPlacement: 'body'` (по умолчанию — крупно под клиентом), `'header'` — в верхней строке справа перед «–», цветом акцента, `'contact'` — во второй строке блока клиента после номера («+7 (909) 055-55-75 · 0:47»), там же статусы «Звонит…», «Соединение…», «На удержании · 0:47», «Завершён 2:03». В `header` и `contact` под клиентом остаётся только статус без времени. **Перетаскивание** (floating, по умолчанию включено, `draggable: false` — выключить): карточку тянут за шапку — имя, номер, метку бренда (не за кнопки и поля), мышью и пальцем; курсор `move`. Alt + стрелки двигают сфокусированную шапку (Shift — крупнее), двойной щелчок по шапке — на место по умолчанию. Карточка не выходит за окно и возвращается в него при изменении окна или своей высоты. Позиция `{ x, y }` (px) запоминается через общее хранилище кита (`B24UI.setStorage`, по умолчанию localStorage) под ключом `storageKey` (`'b24-callcard:pos'`, `false` — не запоминать). `onMove(pos | null)` — позиция изменилась (`null` — сброс), `getPosition()` / `setPosition(pos | null)`. Свёрнутая полоска тоже перетаскивается (мышь, палец, Alt + стрелки; не за «^» и «Завершить»), её позиция хранится отдельно — `storageKey + ':min'`, двойной щелчок возвращает на место, клик разворачивает (после короткой паузы, чтобы отличить двойной щелчок). На ≤768px карточка на всю ширину и не двигается. В React — `draggable`, `storageKey`, `onMove` у `<CallCard>`.
- **Журнал звонков** `createCallLog(host, { items, onSelect, onMissedChange })` / `<CallLog>`: иконка направления (входящий / исходящий / пропущенный), две строки текста, время и длительность справа, заголовки дней («СЕГОДНЯ», «ВЧЕРА», «14 НОЯБРЯ»), пропущенный красным. `markSeen(ids?)` — просмотрены; `onMissedChange(n)` — для счётчика на пункте меню: `setNavCounter('/phone/missed/', n)`. Строка: `badge` (метка «Ответил коллега», `tone: 'success' | 'warning' | 'danger'`), `selected` / `setSelected(id)` (выбрана — подсветка и `aria-selected`), `actions: [{ id, label, icon, primary }]` + `onAction(actionId, item)` — кнопки справа («Перезвонить»), клик не вызывает `onSelect`. Кнопка-действие с `icon: 'phone'` (или `round: true`) — круглая зелёная иконка, как кнопка вызова в Битрикс24; подпись — в `title` и `aria-label`. Для действия: `tone: 'warning'` — оранжевая трубка («Перезвонить» у пропущенного), `reveal: 'hover'` — трубка видна при наведении, фокусе и у выбранной строки (на сенсорных экранах всегда). Запись: `records: 'icon'` — значок микрофона у длительности вместо плеера под строкой (послушать — в карточке звонка), `records: false` — не показывать. Вторая строка не повторяет название (номер, равный `title`, из неё убирается). Типичная раскладка: пропущенный без ответного звонка — оранжевая трубка всегда; остальные — зелёная по наведению; если перезвонили — действие не передаём и ставим `badge: 'Перезвонили'`.
- **Статус линии** `createLineStatus(host, { status, onChange })` / `<LineStatus>`: точка `online` / `away` / `offline` / `disconnected` и подпись («На линии», «Перерыв», «Не на линии», «Нет связи»; `label` и `labels` — свои). С `onChange` — выбор «На линии / Перерыв».
- **Уровень микрофона** `createMicMeter(host, { bars })` / `<MicMeter>`: деления, `setLevel(0–1)`, `setMuted`; `connect(stream)` — уровень считается сам из потока `getUserMedia`.
- **Popover со своим контентом**: `popover(anchor, { content: node, width, className })` — клавиатура или карточка звонка над кнопкой; Esc и клик мимо закрывают. `width` перекрывает обычный предел 320px (но не шире экрана).
- **Кнопки панели мессенджера**: у `MessengerBarAction` — `variant: 'success' | 'danger' | 'primary'` (зелёная круглая кнопка звонка), `className`, `status` (точка на значке), `pulse` (идёт звонок), `disabled`; `onClick(button, event)` — кнопка вторым аргументом для popover. Оформление живёт в данных и не слетает при перерисовке.
- Иконки: `micOff`, `pause`, `phoneForward` (рядом с `phone`, `phoneIncoming`, `phoneOutgoing`, `phoneMissed`, `headset`).

```js
const pad = B24UI.createDialpad(el, { onDial: (number) => softphone.call(number) });
const card = B24UI.createCallCard(el2, { state: 'incoming', name: 'Мария', number: '89991234567', onAnswer: () => softphone.answer(), onHangup: () => softphone.hangup(), onAction: (id, on) => id === 'mute' && softphone.mute(on) });
bar.setActions([{ id: 'phone', icon: 'phone', label: 'Телефон', variant: 'success', status: 'online', pulse: inCall, onClick: (btn) => popover(btn, { content: pad.element, width: 300, placement: 'left' }) }]);
```

## Оболочка без перезагрузки: embed и меню на лету

- **Режим embed** — страница без оболочки (во фрейме, во время звонка): `setEmbed(true)` или `?embed=1` (также `window.name = 'b24-embed'`, `<html data-b24-embed>`; `init()` включает сам, `isEmbed()`). Скрываются сайдбар и шапка оболочки, подвал и панель мессенджера, контент на всю страницу (`html.b24-embed`). В React — `<AppShell embed>`.
- **Вручную**: `initEmbed()` включает режим, если страница открыта как встраиваемая, и возвращает `true` или `false` (`init()` вызывает её сам при старте).
- **Подсветка по адресу**: `setShellActive(url)` ставит `aria-current="page"` на пункт сайдбара и меню раздела, который ведёт на url (точное совпадение, затем самый длинный общий путь; нет подходящего — подсветка не меняется). `watchShellActive()` делает это сам при `popstate`, `hashchange`, `history.pushState / replaceState`.
- **Меню на телефоне** (≤768px, `.b24-shell.is-menu-open` — бургер `[data-b24-shell-toggle]`, «Ещё» нижней панели или `<AppShell>`): панель выезжает во всю высоту с отступами safe-area и прокручивается сама; под ней подложка `.b24-shell__backdrop` на весь экран (над контентом и нижней панелью вкладок) — тап по ней, Esc, свайп панели к краю и клик по ссылке меню закрывают, прокрутка страницы на это время заблокирована. Это делает `watchShellMenu()` (`init()` и `<AppShell>` вызывают сами), закрытие шлёт `b24:shell-menu { open: false }`; `closeShellMenu(shell)` — закрыть из кода. `toggleShellMenu(shell)` — как бургер (на телефоне открыть/закрыть, шире — свернуть сайдбар). `.b24-shell--drawer-right` / `<AppShell drawer="right">` — панель выезжает справа (логично, когда «Ещё» нижней панели справа); на широком экране сайдбар остаётся слева. С нижней панелью вкладок меню и подложка заканчиваются у её верха (панель работает), `.b24-shell--drawer-full` — во весь экран.
- **Меню на лету**: `setSidebar(nav, [{ title, items: [{ label, href, icon, counter, active }] }])`, `setTopNav(nav, items)` (пункты меню раздела пересобираются, «Ещё ▾» пересчитывается сама), `setNavCounter(url | подпись, n)` — счётчик на пункте («Пропущенные 3»).

## Шторка снизу: боковые панели на телефоне

На ≤768px `openSidePanel()` и `<SidePanel>` открываются не справа, а «шторкой» снизу, как в iOS и мини-приложениях Telegram: скругление 16px, «ручка» сверху, затемнение. Высота — по содержимому, максимум до `env(safe-area-inset-top) + 8px` (сверху видна полоска страницы), содержимое прокручивается внутри (`overscroll-behavior: contain`), шапка с заголовком и крестиком остаётся на месте, низ — с `env(safe-area-inset-bottom)`; прокрутка страницы заблокирована. Закрывают: свайп вниз за ручку или шапку (и за содержимое, когда оно прокручено к верху; панель едет за пальцем, короткий свайп возвращает; движение вверх и вбок — прокрутка самого содержимого и вложенных `.b24-tabs`, шторка берёт жест только при явном движении вниз), тап по подложке, крестик, Esc и системный «назад» — шторка кладёт запись в `history` и снимает её при закрытии другим способом. Вложенные панели (`back: true`, карточки `.b24-entity`) — вторая шторка поверх первой, «назад» закрывает верхнюю. Оверлей шторки — по `window.visualViewport`: с нижней адресной строкой iOS Safari и при открытой клавиатуре содержимое и подвал целиком в видимой области, а подложка и фон подвала тянутся до низа экрана (под панелью браузера и клавиатурой страница не видна; разница — в `--b24-vv-gap` на оверлее). На планшете и десктопе (≥769px) — справа, как раньше. Отключить: `openSidePanel({ sheet: false })` / `<SidePanel sheet={false}>`; без записи в истории — `history: false`. Своя разметка панели: `enhanceSheet(panel, close, { history })` вешает ручку, свайп и «назад», `isSheetMode()` — сейчас телефон. Демо: `mobile.html`.

## Нижняя панель вкладок: мобильное приложение

Для оболочки приложения на телефоне (Capacitor над разделом) — панель разделов внизу экрана, как в мобильном Битрикс24. Демо: `mobile.html`.

```js
const bar = createTabBar(document.querySelector('.b24-shell'), {
  items: [
    { id: 'chats', label: 'Чаты', icon: 'chat', counter: 3, active: true },
    { id: 'schedule', label: 'График', icon: 'calendar', href: '/staff/schedule/' },
    { id: 'tasks', label: 'Задачи', icon: 'tasks' },
    { id: 'more', label: 'Ещё', icon: 'menu', action: 'menu' },   // сама открывает и закрывает меню оболочки; action: true — своя кнопка-действие (onSelect, активной не становится)
  ],
  onSelect: (id) => { if (id !== 'more') go(id); },
});
bar.setActive('tasks'); bar.setCounter('chats', 12); bar.setItems(items); bar.destroy();
```

- **Как устроена:** `nav.b24-tabbar` фиксирована снизу во всю ширину, высота 56px + `env(safe-area-inset-bottom)` (полоска Home на iPhone; в `<meta name="viewport">` нужен `viewport-fit=cover`). Фон — стекло, как у шапки оболочки при прокрутке; `light: true` / `.b24-tabbar--light` — светлая подложка, активный пункт цвета primary; `solid: true` / `.b24-tabbar--solid` — сплошной графит без размытия, один цвет на любой странице (стекло над белым списком синеет, над обоями темнеет; свой цвет — `--b24-tabbar-solid-bg`). У активной вкладки значок в «пилюле» 56×30 (на тёмной — белая 16%, на светлой — primary 14%), подпись жирнее; при открытом меню пилюля у «Ещё». 2–5 пунктов делят ширину поровну: значок над подписью (10px, длинная обрезается), счётчик `.b24-counter` в правом верхнем углу значка (больше 99 — «99+»). `icon` — имя иконки кита или своя svg-строка; с `href` пункт — ссылка `<a>`, без — кнопка. Активный — `.is-active` и `aria-current="page"`.
- **С меню оболочки:** пункт `action: 'menu'` («Ещё», разметкой `data-action="menu"`) открывает и закрывает выезжающее меню (`toggleShellMenu`); пока меню открыто, он подсвечен (`aria-expanded="true"`, у панели `.is-menu-open`), активная вкладка приглушена, а меню и подложка заканчиваются у верхнего края панели — панель видна и работает: повторный тап по «Ещё» закрывает, тап по другой вкладке закрывает и переходит. `.b24-shell--drawer-full` — меню во весь экран поверх панели.
- **Отступы:** пока панель на странице, на `<html>` стоит `b24-has-tabbar` (переменная `--b24-tabbar-height`), а у оболочки — `.b24-shell--tabbar` с `padding-bottom` в высоту панели; у страницы без оболочки отступ получает `body > .b24-app`. Тосты, нижние листы чата и панель мессенджера поднимаются над панелью. `mobileOnly: true` / `.b24-tabbar--mobile` — панель только на ≤768px, шире её нет и отступов нет. В embed-режиме (фрейм портала) панель скрыта.
- **Разметка с сервера** (как `b24-tabs`): `<nav class="b24-tabbar"><a class="b24-tabbar__item" data-id="chats" href="…" aria-current="page"><span class="b24-tabbar__icon">…svg… <span class="b24-counter b24-tabbar__counter">3</span></span><span class="b24-tabbar__label">Чаты</span></a><button class="b24-tabbar__item" data-id="more" data-action>…</button></nav>` — `init()` оживляет сам: клик переключает активный и шлёт `b24:tabbar-select { id }`; handle — `getAuto(nav)` (или `initTabBar(nav, { onSelect })` вручную).
- **React:** `<TabBar items={[{ id, label, icon, href, counter, action }]} value={section} onChange={setSection} light mobileOnly />` — отметки на `<html>` и оболочке ставит сам (`markTabBar(el)` — для своей разметки).

## Сенсорный экран: киоск и планшет

Интерфейс под мышь на сенсорном экране даёт «ложные» нажатия при прокрутке. Кит закрывает это тремя вещами (пример и проверка — `demo/touch.html`):

- **Страж касаний** `installTouchGuard(options?) → () => void`. `init()` ставит его сам на устройствах с касанием (`hasTouch()`); выключить — `<html data-b24-touch-guard="off">`. Он гасит `click` от пальца / пера, если палец сдвинулся больше `moveThreshold` (10 px) между нажатием и отпусканием, или если касание остановило инерционную прокрутку области, которую только что листали (`flingWindow` 150 мс после последнего `scroll`, память о пролистывании `panMemory` 2,5 с). Клавиатура, программный `click()` и мышь не трогаются. `onSuppress(e, 'move' | 'fling')` — для статистики. Повторный вызов обновляет опции и возвращает ту же функцию снятия. На `<html>` стоит `data-b24-pointer="touch" | "mouse"` по последнему устройству ввода — для своих стилей.
- **CSS прокрутки** (`touch.css`): прокручиваемые области кита (тело модалки и панели, меню, списки чатов, лента, выдача, селекторы…) — `overscroll-behavior: contain`, вертикальные списки — `touch-action: pan-y`. Для киоска добавьте в приложении `html { overscroll-behavior: none }` — без pull-to-refresh и «резинки» страницы.
- **Цели нажатия** при `(pointer: coarse)`: «закрыть» у алертов, поповеров, панелей и тостов, иконки `b24-btn--icon b24-btn--sm/xs` получают зону нажатия 40 × 40 через `::after` (сам значок не растёт), × тегов и чипов — зону на 8 px вверх, вниз и вправо (подпись и соседний чип не накрывает), строки меню, селекторов, чеклиста выдачи и списка чатов — не ниже 44 px.
- `:hover` кнопок, вкладок, счётчиков, пунктов меню и сайдбара действует только при `(hover: hover)` — на сенсорном экране не залипает после тапа.

В ките ничего не срабатывает по `pointerdown` / `mousedown`, кроме «Ответить» в карточке звонка (намеренно, чтобы не потерять звонок) — выбор везде по `click`, `pointerdown` только у своих жестов (перетаскивание, долгое нажатие, ручки ширины).

### Экранная клавиатура

Киоск без системной клавиатуры (Chromium kiosk в Cage / Wayland): `enableVirtualKeyboard(options?) → { element, show(el?), hide(), isOpen(), target(), disable() }`, текущая — `getVirtualKeyboard()`. Включайте сами там, где нужно (флаг устройства), или `onlyCoarse: true` — только при `(pointer: coarse)`.

- **Показ.** Фокус в `input` (text, search, email, tel, number, password, url) или `textarea` без `readonly` / `disabled` и без `data-vk="off"` (на поле или предке) — снизу выезжает панель `.b24-vk`. На `<html>` ставится класс `b24-vk-open` и `--b24-vk-height`: у `body` появляется `padding-bottom`, оверлеи модалок и панелей, мессенджер-бар и док поднимаются, поле прокручивается в видимую часть. Потеря фокуса (тап мимо поля и клавиатуры) прячет; «▾» прячет, оставив фокус, повторный тап по полю показывает снова; «Готово» цифровой раскладки прячет и снимает фокус.
- **Раскладки** по полю: `type="tel"` / `inputmode="tel"` — цифровая с «+»; `type="number"` / `inputmode="numeric|decimal"` — цифровая («,» при decimal); иначе буквы: ЙЦУКЕН и QWERTY (`layouts`, по умолчанию `['ru', 'en']`, `lang` — первая) с переключателем «EN / RU» (выбор запоминается), Shift (одно нажатие — одна заглавная, двойное — Caps), «123» — цифры и знаки (`@ . , - _ / : ; ( ) № « » ! ? " ' + * = # %`), пробел, ⌫ (удержание — повтор), ↵, «▾». `data-vk="ru|en|num|tel"` на поле задаёт раскладку принудительно.
- **Ввод как настоящий:** символ вставляется в позицию курсора или вместо выделения (`setRangeText`), затем `input` (`InputEvent` с `inputType: insertText | deleteContentBackward | insertLineBreak`); ⌫ и ↵ дают `keydown` / `keyup` (`preventDefault` в `keydown` отменяет действие), ↵ в `textarea` — новая строка, в `input` формы — `requestSubmit()`. Поэтому поиск выдачи, маски телефона, @упоминания и Enter-отправка в поле чата, `prompt()` / `confirm()` работают без правок. Клавиши — `pointerdown` с `preventDefault` (поле не теряет фокус), срабатывание на `pointerup` без сдвига, подсветка нажатия; `role="group"`, `aria-label` у служебных клавиш, `tabindex="-1"`.
- Опции: `scope` (где ловить фокус, по умолчанию `document`), `filter(el)`, `onToggle(open, el)`. Темы — по токенам кита. Пример: `demo/touch.html`.

## Выдача заказов (самовывоз)

`createPickupDesk(el, { orders, onIssue, onCall, requireChecklist? })` — рабочее место выдачи: поиск (№, 4+ цифры телефона, имя), очередь, карточка с проверкой состава и две кнопки: «Напечатать ФЧ и выдать» (`onIssue(order, { print: true })`) и «Выдать». `createQueueBoard(el, { cooking, ready, sound?, showMinutes?, pageSize? })` — экран очереди для клиентов. Заказ: `{ id, no, name, phone, brand, total, pay, paid, fiscal, readyAt, eta, items: [{ name, qty, done }] }`; `done` — позиция приготовлена (прогресс), `packed` — проверена при выдаче. Опции: `issueCooking` (выдача готовящегося заказа), `beforeIssue(order, { print, cooking })` (`false` — отмена; так же отменяет `onIssue`, вернувший `false`), `issueLabels(order)` → `{ print, plain, hidePrint }`. Поля заказа: `accent` (цвет полосы слева; тогда просрочка — бейдж «просрочен N мин»), `dueAt` (обещанное время готовящегося). Выданные за смену: `issued: true`, `issuedAt` — в очереди не показываются и в остальных счётчиках не считаются; четвёртый счётчик «Выдано» (серый) включает фильтр — только выданные, новые сверху, в строке «выдан 16:35»; поиск (номер, цифры телефона, имя, сканер) находит и выданные — отдельной секцией с пометкой «выдан», единственное совпадение открывает карточку; карточка выданного — без кнопок выдачи, с плашкой «Выдан в 16:35», состав только для чтения, «Позвонить» остаётся. После `onIssue` кит сам помечает заказ выданным (до `setOrders` из приложения). React: `<PickupDesk orders onIssue … />` и `<QueueBoard cooking ready … />` — новые `orders` применяются через `setOrders`. Пример: `demo/pickup.html`.

## Панель счётчиков

Как «0 Входящие · 0 Запланированные · 9 Ещё» справа от «Канбан | Список»: плашка в стиле `b24-tabs--glass`, в кнопках — число и подпись. Нулевой счётчик серый и неактивный.

```js
const panel = createCounterPanel(el, {
  items: [{ id: 'in', label: 'Входящие', count: 0 }, { id: 'late', label: 'Просроченные', count: 5, color: 'danger', title: '…' }],
  maxVisible: 3,            // остальные — в «Ещё ▾» с суммой
  onClick: (id) => setFilter(id),
});
panel.setCounts({ in: 4, late: 0 }); panel.setActive('late');
// в шапке раздела: createPageHeader(host, { views, counterPanel: { items, onClick } }) → header.counterPanel
```

React: `<CounterPanel items onClick active maxVisible />` или `<PageHeader counterPanel={{ items, onClick }} />`.

## Контекстное меню, палитра, таблетка, шапка оболочки

Пример — `demo/overlays.html`, нижний раздел.

- **Контекстное меню** `contextMenu(target, items, options)` / `openContextMenu(x, y, items)`: правая кнопка, долгое нажатие пальцем (≈600 мс, `longPress`), клавиша меню / Shift+F10. Пункты: `{ label, icon, hint, danger, disabled, onClick }`, `{ separator: true }`, `{ title }` (заголовок группы). Одно меню на много строк — `selector` и функция `items(event, target)`. После долгого нажатия отпускание пальца не закрывает меню (`ignoreOutsideMs`, по умолчанию 400) и не кликает по элементу под ним (`suppressClickMs`, 500). Стрелки, Home/End, Esc, клик мимо и прокрутка закрывают; меню не выходит за экран; в полях ввода остаётся меню браузера (`keepNativeOnInputs: false` — убрать). `openContextMenu(x, y, items, { align: 'end', above, className })` — в любой точке; `openMenuUnder(button, items, { side: 'bottom' | 'top', align: 'start' | 'end', offset })` — у кнопки (так открываются все «Ещё ▾» и «•••» кита). Меню ставит фокус на первый пункт и возвращает его на кнопку после закрытия; `{ radio: true }` у отмечаемого пункта — `menuitemradio`.  Пункт со своим содержимым: `{ content: node | (close) => node }` — палитра, поле, мини-форма; позиция пересчитывается, когда меню выросло. Меню и поповеры лежат выше правой панели мессенджера и окон чата (z-index от 1200).
- **Палитра из массива** `createColors(el, { colors, value, custom, onChange })`: разметку `.b24-colors` собирает кит. Галочка на светлых цветах (жёлтый, белый) тёмная, на тёмных белая — и у готовой разметки, и в React `<ColorPicker>`. Подписи цветов: `colors: [{ value: '#2fc6f6', name: 'Голубой' }]` — `name` попадает в подсказку и `aria-label` вместо hex.
- **Таблетка с цветом акцента** `createSegmented(el, { items: [{ value, label, icon, color }], value, onChange })` / `<Segmented options={[{ …, color }]} />`: выбранный пункт заливается цветом бренда, текст подбирается по яркости. Логотип вместо значка: `{ src: '/img/brand.svg' }` — картинка 20 px.
- **Опрос в ленте**: `attachments: [{ type: 'poll', question, options: [{ text, count, mine?, voters? }], multi, anon, voted, votersCount, membersCount, closed, closesAt, canUnvote, canClose, canRemind, notVoted }]`; колбэки `createChatFeed({ onPollVote(id, idx[]), onPollUnvote, onPollClose, onPollRemind, onPollVoters(id, idx) })`, обновление — `feed.update(id, { attachments })`. Создание — `await pollDialog()` → `{ question, options, multi, anon, closesIn (секунд | null), closesAt }`; кнопка в поле ответа — `createChatComposer({ onPoll })`.
- **Шапка оболочки**: `<AppShell title search searchCollapsible>` или разметкой `.b24-shell__title` (после бургера, до меню; одна строка с многоточием) и `.b24-shell__search`. `searchCollapsible` (`.b24-shell__search--collapsible`, `--collapsible-mobile` — только на узком экране): поиск сворачивается в лупу и раскрывается поверх шапки с курсором в поле; Esc, клик мимо и повторный клик сворачивают (`initShellSearch`, `init()` подключает сам). Пустая `.b24-page-header` (без элементов или со всеми пустыми строками) не занимает места. **Меню раздела при прокрутке** (`dockMenuOnScroll`, по умолчанию включено): меню из `<PageHeader menu>`, ушедшее под шапку, встаёт в её полосу после заголовка («Ещё ▾» на узком экране), поиск сворачивается в лупу и раскрывается поверх пунктов, текст сохраняется. В шапке: «заголовок · пункты · Ещё ▾ · 🔍». `<Filter glass>` в `search` работает в обоих режимах, число активных условий показывается счётчиком на лупе. Отступ под шапкой раздела — `--b24-page-header-gap`. Размер заголовка: `.b24-shell__title--lg` (как у заголовка раздела), `titleSize="lg"` в React или `--b24-shell-title-size`. Раскрытое поле поиска не перекрывается лупой (она встаёт справа и становится «×»), обёртка с `min-width: 0` не даёт горизонтальной прокрутки, Esc закрывает и параметры фильтра внутри, и само поле. React `<Filter>` тоже открывает параметры по курсору в строке.
- **Поле для тёмного фона**: `.b24-input--glass`, `.b24-textarea--glass`, `.b24-select--glass`; в React `<Input glass />`.
- **Звонок**: `CallLogItem.avatar` (`true` — инициалы, или URL; направление остаётся значком на углу), `CallLogItem.brand` (`{ label, icon | src, color }`); `createCallCard({ accent, brand })` — полоса и таймер цвета бренда, метка в углу, `setAccent`, `setBrand`, `slots.brand`.

## Планировщик: сотрудники и время

`createScheduler(host, options)` — шкала «сотрудники × время» по мотивам Bryntum Scheduler, на токенах кита. Пример — `demo/scheduler.html`.

- **Строки** — сотрудники (`resources`: `id`, `name`, `avatar`, `meta` — должность, `group` — отдел; отделы сворачиваются). Видимые строки рисуются по мере прокрутки — сотни сотрудников не тормозят. **Статус**: `online: true` или `status: 'online' | 'away'` — точка у аватара, `lastSeen` (дата или строка) — подсказка «Был(а) в сети 5 мин назад»; обновление — `setResources(…)`.
- **Шкала** — день, неделя (с понедельника), N дней от даты (`view: 'days', days: 7, date` — например, «7 дней с сегодня»; «назад / вперёд» листают на N дней; без пересоздания — `setDays(n)`, `setRange(start, n)`, в React — проп `days` / `date`), месяц; кнопки «назад / сегодня / вперёд». В дне и неделе показаны часы `hours: [8, 20]` — ночь не занимает место. Ctrl/⌘ + колесо — масштаб. Линия «сейчас».
- **Рабочие сутки через полночь** — `hours: [8.5, 25]` (дробное начало и конец больше 24): колонка-сутки идёт от 08:30 до 01:00 следующего дня, часы после 24 подписаны 00:00, 01:00 с датой следующего дня над первой ячейкой («27 нояб.»), линия полуночи — акцентная. Событие 21:00–00:40 — одно в своих сутках; события «хвоста» (00:00–01:00 следующего календарного дня) показываются в предыдущих сутках; в месяце событие относится ко дню по началу рабочих суток. Создание, перенос и растягивание через 24:00 работают как обычно. `collapse` — в тех же единицах (`{ from: 23, to: 25 }`). В `load` и `onRangeChange` конец периода сдвинут на хвост (`end + 1 ч` для 25).
- **Хвост строк «Ещё N»** — `resources: [{ …, folded: true }]` и `fold: { label?(count, open, group?), open?: boolean | Record<группа, boolean>, onToggle?(group, open) }`: строки с `folded` прячутся за переключателем, он стоит на месте первой такой строки в своей группе (порядок строк задаёт вызывающий; ключ строк без группы — `''`). Вложен под шапку группы (отступ), без заливки: свёрнуто — синий текст, развёрнуто — серый; кнопка с `aria-expanded`, работает с клавиатуры. Свёрнутая группа прячет и переключатель. `setFold(group, open)` восстанавливает состояние (хранение — на стороне приложения, по `onToggle`). Без `folded` ничего не меняется.
- **Свёрнутые часы** — `collapse: [{ from: 1, to: 8, label?, open? }]` (часы, можно дробные) в дне, неделе и «N дней»: вместо промежутка узкая штрихованная «гармошка» (36 px) с вертикальной подписью «01–08» и кнопкой ⇔ в шапке шкалы. Клик / Enter разворачивает промежуток, кнопка ‹ рядом с ним сворачивает обратно. События и полосы внутри сжимаются в её ширину (подпись и время полные), создать встречу в ней нельзя; линия «сейчас» прилипает к середине гармошки. Состояние (`open`) хранится в хранилище кита под ключом `<id>:collapse` (опция `id` или `id` элемента-хоста). `onCollapseToggle(range, open)`, `setCollapse(list)`.
- **График работы** (`bands`): смены `kind: 'work'` светлые, остальное время приглушено; отпуск, больничный, командировка — штриховкой с подписью. Свой вид — любой `kind` (`'wish'`) с `label`, `color` и `className`: штриховка цветом, подпись, пункт легенды. Встреча поверх своего вида не считается конфликтом; `absent: true` — считается.
- **Встречи** (`events`): перетаскивание по времени и на другого сотрудника, растягивание за края, создание выделением пустого места, шаг привязки `step` (15 минут). С клавиатуры: Alt+←/→ — сдвиг, Alt+Shift+←/→ — длительность, Enter — открыть, Delete — удалить.
- **Окно редактирования** (`editor: true` или `{ fields, comment, duration }`): клик (или Enter, «Изменить» в меню) — название, тип, сотрудник, дата и время начала и конца, «Весь день», комментарий и свои поля (`fields: [{ name, label, type: 'text' | 'textarea' | 'number' | 'select', options, required }]`, значения — в `event.data[name]`). Выделение пустого места тоже открывает окно. Сохранение — `onSave(event, { isNew, previous })`: отклонённый промис оставляет окно открытым и показывает текст ошибки; для новой верните встречу с id сервера. Без `onSave` новые уходят в `onCreate`, изменения — в `onChange`. «Удалить» в окне — через `onDelete`. Есть свой `onClick` — окно по двойному клику или `scheduler.editEvent(id)`.
- **Типы событий** (`eventTypes: [{ id, label, color, allDay, hint }]`, у события — `type`): цвет и «весь день» по умолчанию, легенда (`hint` — подпись «10:00–24:00»), пункт «Тип» в меню и окне. Свои меню и окно — `eventTypesMenu: false`: типы дают только цвет и легенду.
- **Контекстное меню** (правая кнопка, клавиша меню / Shift+F10 на встрече): на встрече — Изменить · Тип · Дублировать · Копировать · Удалить, на пустом месте — Создать (по типам) · Вставить. `contextMenu: (ctx) => items` меняет пункты (`ctx.kind`: `'event'` / `'slot'`, `ctx.items` — пункты по умолчанию), `false` — без меню.
- **Копии**: Ctrl/⌘+C на встрече и Ctrl/⌘+V — на место под курсором, Alt + перетаскивание, «Дублировать» — сразу после оригинала; уходят как новые (`onSave` / `onCreate` с `copyOf`).
- **Масштаб**: кнопки «−», «+», «По размеру» в панели (и Ctrl/⌘ + колесо). Шкала не бывает уже области: «−» после «окна часов на ширину» добавляет часы за пределами `hours` (8–20 → 7–21 → … → сутки 0–24), час становится уже; «+» — обратно, затем шкала шире области и деления «:30», «:15», «:45». «По размеру» — окно `hours` ровно на ширину. API: `zoomIn()`, `zoomOut()`, `zoomToFit()`.
- **Комментарий** (`comment`) — значок на встрече и текст в подсказке. **Оформление из данных**: `variant: 'dashed'` (пожелание, черновик) или `'hatched'`, свой класс — `className`.
- **Снимок всего расписания** (картинка для мессенджера): строки виртуализированы, но рисуются все, что попадают в видимую высоту, — задайте `height` под все строки.
- **Легенда**: типы событий (или «Встреча») и только те виды графика, что есть в `bands`; `legend: 'types'` — только типы, `false` — без легенды.
- **Без времени**: `allDay: true` у события (выходной, отпуск, больничный, которые нужно кликать и двигать) — полоса на свои `start–end`, подпись только названием, не помечается «вне рабочего времени» и «отсутствует». Конец ровно в полночь подписывается «24:00».
- **Создание**: `createWithinDay: true` не даёт протянуть выделение через полночь. **Прокрутка при открытии**: `initialScroll: 'now'` (к сегодня, по умолчанию), `'center'` (сегодняшний день — в дне «сейчас» — по центру) или `'start'` (к началу недели / месяца, в дне — к первому видимому часу). Из кода: `scrollToDate(date, 'center' | 'start')`, `scrollToTime(date, 'third' | 'center' | 'start')`.
- **Сервер решает**: `onChange({ event, start, end, resourceId, previous })` — отклонённый промис откатывает изменение; `onCreate`, `onClick`, `onDelete`. Данные периода — `load({ start, end }, signal)`.
- **Подсказки**: пересечения встреч у одного сотрудника и встречи во время отсутствия — красная рамка, вне рабочего времени — пунктир; загрузка сотрудника за видимый период в процентах.
- Из портала: `bx24SchedulerLoader(userIds)` — занятость из календаря Битрикс24 (`calendar.accessibility.get`).

```js
B24UI.createScheduler(el, {
  resources: [{ id: '1', name: 'Алиса Мельникова', meta: 'Менеджер', group: 'Продажи' }],
  bands: [{ resourceId: '1', start: '2026-10-05T09:00', end: '2026-10-05T18:00', kind: 'work' }],
  events: [
    { id: 'm1', resourceId: '1', start: '2026-10-05T10:00', end: '2026-10-05T11:00', title: 'Демо' },
    { id: 'off', resourceId: '1', start: '2026-10-06T09:00', end: '2026-10-06T18:00', title: 'Выходной', allDay: true },
  ],
  createWithinDay: true, initialScroll: 'start',
  eventTypes: [{ id: 'meeting', label: 'Встреча' }, { id: 'off', label: 'Выходной', color: '#828b95', allDay: true }],
  editor: { fields: [{ name: 'place', label: 'Место', type: 'select', options: [{ value: 'office', label: 'Офис' }, { value: 'online', label: 'Онлайн' }] }] },
  onSave: async (event, { isNew }) => (isNew ? api.createMeeting(event) : api.updateMeeting(event)), // вернуть встречу с id
  onDelete: (event) => api.deleteMeeting(event.id),
  onChange: ({ event, start, end, resourceId }) => api.moveMeeting(event.id, start, end, resourceId),
});
```

React: `<Scheduler resources events bands onChange …>`.

## Структура компании: схема подразделений

`createOrgChart(el, options)` — схема структуры компании как в «Структуре компании» Битрикс24: сверху блок владельцев («к кому с каким вопросом»), ниже дерево карточек подразделений с соединителями, полотно с панорамированием мышью и масштабом (колёсико, кнопки −/+, клик по проценту — 100%), поиск с подсветкой и прокруткой к узлу, «Свернуть всё / Развернуть всё», кнопка «PNG». На телефоне (< 800px, `mobileBreakpoint`) та же структура — вертикальный аккордеон «подразделение → люди», владельцы сверху карточками. DOM + CSS, без canvas; демо — `demo/org.html`.

```js
const org = B24UI.createOrgChart(el, {
  owners: [{ id: 'o1', name: 'Игорь Основателев', role: 'Основатель', zones: 'Маркетинг · Стратегия компании', online: true, onWrite, onCall }],
  data: [{ id: 'site1', type: 'site', title: 'Адрес 1 · ул. Парковая', counters: [{ label: 'на смене 14', tone: 'on' }, { label: 'на маршруте 4', tone: 'way' }, { label: 'всего 52' }],
    children: [{ id: 'orders', title: 'Обработка заказов', me: true, head: { name: 'Ксения Операторова', position: 'Руководитель', online: true }, deputy: { name: 'Елена У.' }, people: 40,
      members: [{ name: 'Елена Управляева', position: 'Старший администратор', online: true }],   // список людей в мобильном аккордеоне (не обязателен)
      collapsed: false, children: [/* … */] }] }],
  menu: (node) => [{ label: 'Назначить руководителя', icon: 'user', onClick }, { label: 'Добавить подразделение', icon: 'plus', onClick }, { label: 'Переименовать', icon: 'edit', onClick }, { separator: true }, { label: 'Удалить', icon: 'trash', danger: true, onClick }],
  onOpen: (node) => openSidePanel(…),          // клик по карточке (и Enter с клавиатуры)
  onOwner: (owner) => openProfile(owner),      // клик по карточке владельца (кнопки «Написать» / «Позвонить» — свои onWrite / onCall)
  onMove: async (nodeId, newParentId, node, parent) => { await api.move(nodeId, newParentId); org.setData(await api.tree()); },   // режим правки
  canDrop: (node, parent) => parent.type !== 'site' || node.type === 'department',
  onToggle: (node, collapsed) => {},
  editable: false, ownersTitle: 'Владельцы компании', ownersHint: 'к кому с каким вопросом', toolbar: true, png: true, pngName: 'Структура компании',
});
org.setData(tree, owners); org.expandAll(); org.collapseAll(); org.toggle('orders'); org.focus('couriers');
org.setEditable(true); org.isEditable(); org.search('курьер') /* → число найденных */; org.setZoom(0.8); org.getZoom();
await org.exportPng() /* Blob | null */; org.destroy();
```

- **Узел** `{ id, type: 'site' | 'department', title, head?: { id, name, avatar, position, online }, deputy?: { name }, counters?: [{ label, tone: 'default' | 'on' | 'way' | 'off' }], people?, children?, collapsed?, me?, members? }`. `type: 'site'` — пунктирная карточка площадки; `me: true` — подсветка и бейдж «Ваше подразделение». Подвал карточки «N подразделений −/+» сворачивает ветку, под свёрнутой веткой — кнопка «+» (развернуть); у узла без детей — «нет подразделений».
- **Меню «···»** — `menu(node)` возвращает пункты контекстного меню кита (`{ label, icon, onClick, danger, separator, disabled, children }`); пустой массив — без кнопки. Открывается кнопкой, правой кнопкой мыши и Shift+F10 / клавишей меню.
- **Режим правки** (`editable` / `setEditable(true)`): у карточек появляется ручка, узел тянется за неё (мышь, перо, палец) под другую карточку; цель подсвечивается зелёным, недопустимая (сам узел, его потомки, текущий родитель, `canDrop → false`) — красным. При отпускании — событие `b24:org-move` (`detail: { nodeId, newParentId, node, parent }`, отменяемое) и `onMove(nodeId, newParentId, node, parent)`. Дерево само не меняется: приложение спрашивает сервер и вызывает `setData`; если `onMove` вернул `true` (или Promise<true>) — перенос применяется локально сразу. Esc во время перетаскивания — отмена.
- **Клавиатура** (`role="tree"`, карточки — `treeitem` с `aria-expanded`): ↑/↓ — по видимым карточкам, → — развернуть / к первому ребёнку, ← — свернуть / к родителю, Home/End, Enter — `onOpen`, пробел — свернуть/развернуть, Shift+F10 — меню. Полотно панорамируется мышью за пустое место, колёсико — масштаб к точке под курсором (0.4–1.6).
- **PNG** — копия схемы (без панели и владельцев) рендерится через SVG `foreignObject` со стилями страницы в canvas; внешние картинки аватаров заменяются инициалами, шрифты — системные (внешние `url()` исключаются: они делают canvas «грязным»). В Safari `foreignObject` → canvas нестабилен — тогда `exportPng()` вернёт `null`, кнопка покажет тост; скрыть кнопку: `png: false`.
- **Мобильный аккордеон** (`.b24-org--mobile`): владельцы в одну колонку, у каждого подразделения — кнопка свернуть/развернуть, руководитель, счётчики, люди из `members`, вложенные подразделения; клик по названию — `onOpen`. Поиск и «Свернуть всё» остаются, масштаб и PNG скрыты.
- Токены: `--b24-org-node-w` (252px), `--b24-org-line` (цвет соединителей; на подложке Air — полупрозрачный белый), `--b24-org-accent`, `--b24-org-canvas-max` (высота полотна, по умолчанию `100dvh − 220px`).

## Сайт и лендинги приложений

Для сайта разработчика и страниц приложений (витрина, описания, политики) есть отдельный набор компонентов. Они работают без JavaScript, так что документы видны и роботу кабинета Битрикс24. JS нужен только лайтбоксу галереи и мобильному меню. На Air-подложке текст белый, элементы «стеклянные». Для светлого фона есть модификаторы `--light` / `--dark`. Пример — `demo/site.html`.

| Класс | Что это |
|---|---|
| `.b24-prose` | длинный текст описаний: абзацы, `h2–h4`, списки, `code`, ссылки |
| `.b24-document` (+ `.b24-document-card`) | политики и соглашения: `h1` + «Редакция от…», `h2`, таблицы с рамками (на ≤640px строки становятся карточками), `blockquote` |
| `.b24-product-card` | карточка приложения: иконка 56px, название, бейдж, описание, подвал со ссылками. Кликабельна вся карточка (растянутая ссылка `__link`), ссылки подвала — отдельные цели |
| `.b24-gallery[data-b24-gallery]` | сетка скриншотов в рамке «как в портале». Без JS ссылка открывает картинку, с JS — лайтбокс (←/→, Esc, подпись, счётчик) |
| `.b24-brand` | знак + название в шапке |
| `.b24-topnav[data-b24-topnav]` | меню сайта: без JS пункты переносятся, с JS на ≤768px прячутся в «☰» |
| `.b24-site-footer` | подвал: колонки (`__row`), `__brand`, `__title`, `__links`, нижняя строка `__bottom` с дисклеймером и credit |
| `.b24-hero` | заголовок `clamp(30px, 5vw, 46px)`, подзаголовок, кнопки, место под скриншот (`__media`) |
| `.b24-features` (`--glass`) | плитки преимуществ: иконка, заголовок, текст |
| `.b24-steps` (`--glass`) | шаги «как это работает»: горизонтально, на ≤768px — столбиком |
| `.b24-linklist` (`--inline`) | список документов: иконка, название, подпись |
| `.b24-section-label` | капс-подпись над группой карточек |
| `.b24-breadcrumbs` (`--glass`) | хлебные крошки (`<ol>`, `aria-current="page"`) |
| `.b24-changelog` | история версий: версия, дата, пункты с бейджами |
| `.b24-site-layout` | две колонки (контент + боковая 320px), на ≤920px — одна |
| `initGallery(root)` | лайтбокс галереи вручную: ссылки `a.b24-gallery__item` или `a[data-b24-gallery-item]`. Handle: `open(index?)`, `destroy()` |
| `initSiteHeader(header)`, `initTopnav(nav)`, `initAnchorNav(nav)` | шапка сайта (бургер на ≤960px, группы меню, плотный фон при прокрутке), верхнее меню («☰ Раздел» на ≤768px) и якорное меню (подсветка секции на экране) вручную; то же делают `[data-b24-site-header]`, `[data-b24-topnav]`, `[data-b24-anchor-nav]`. Возвращают функцию-отписку |
| `initVideo(a)` | видео с постером `a.b24-video[data-b24-video]`: по клику плеер на месте постера (`data-embed` — iframe) |
| `initCookieNotice(el)` | уведомление `[data-b24-cookie]`: показывается, пока не нажата кнопка `[data-b24-cookie-accept]` (выбор запоминается в `localStorage`) |
| `initThemeSwitch(btn)` | переключатель светлой и тёмной темы `[data-b24-theme-switch]`: ставит `data-b24-theme` на `<html>` и запоминает выбор; `applyStoredTheme()` в `<head>` убирает вспышку светлой темы |


### Корпоративный сайт: раскладка и маркетинговые блоки

Полноценная страница сайта — `.b24-site` (Air-подложка на всю страницу) со стопкой секций. Пример — `demo/landing.html`.

| Класс | Что это |
|---|---|
| `.b24-site`, `.b24-container` (`--narrow`, `--wide`) | страница сайта и контейнер по ширине |
| `.b24-section` (`--air`, `--light`, `--white`, `--compact`) + `__head`, `__eyebrow`, `__title`, `__lead` | секции с чередованием подложки и светлого фона, единые отступы |
| `.b24-site-header[data-b24-site-header]` | липкая шапка: бренд, меню `.b24-site-nav` (ссылки и группы `details.b24-site-nav__group` с мегаменю `.b24-megamenu`), кнопки `__actions`. Без JS группы раскрываются кликом. С JS: на ≤960px бургер, Esc и клик мимо закрывают, при прокрутке фон плотнее |
| `.b24-megamenu--panes` > `.b24-megamenu__cat` (`__cat-label` с `input[type=radio]` + `__pane`), `__all`, `__footer` (`__footer-lead`, `__footer-links`) | мегаменю с категориями: слева категории, справа панель выбранной (`__pane-head`, `__grid` с `a.b24-megamenu__item`, `__empty`; под описанием пункта — метки `__tags` > `__tag`, например «for Bitrix24»). Без JS переключается кликом и стрелками ↑/↓ (радиокнопки + `:has()`), с JS — ещё и наведением. На ≤960px — аккордеон. Включается само внутри `data-b24-site-header` |
| `.b24-anchor-nav[data-b24-anchor-nav]` | липкое якорное меню под шапкой, подсвечивает текущую секцию |
| `.b24-site-pagination` (`--glass`) | пагинация сайта ссылками |
| `.b24-cta` (`--glass`, `--accent`, `--center`) | полоса призыва: заголовок, текст, кнопки |
| `.b24-pricing` > `.b24-pricing__period` + `.b24-plans` > `.b24-plan` (`is-featured`) | тарифы. Переключатель «месяц/год» на радиокнопках, без JS: цены `data-period="month|year"` |
| `.b24-compare-wrap` > `table.b24-compare` | сравнение: строки-группы, выделенная колонка, ✓/—, первая колонка липкая |
| `.b24-faq` (`--glass`) > `details.b24-faq__item` | вопросы-ответы на `details/summary` (`name="…"` — открыт один) |
| `.b24-numbers` (`--glass`, `--divided`) > `.b24-number` | крупные цифры с подписями |
| `.b24-quotes` > `figure.b24-quote`, `.b24-logos` (`--glass`) | отзывы и монохромные логотипы |
| `.b24-people` > `.b24-person` | команда |
| `.b24-contacts`, `.b24-channels` > `a.b24-channel`, `a.b24-map` | контакты: каналы связи, реквизиты (`.b24-props`), карта-заглушка (или `iframe` внутри) |
| `a.b24-video[data-b24-video]` | видео с постером: без JS ссылка на ролик, с JS плеер на месте (`data-embed` — iframe) |
| `.b24-display-1/2/3`, `.b24-lead`, `.b24-measure`, `.b24-text-center` | крупные заголовки и утилиты текста |

### Контент сайта: статьи, блог, формы, документы

Страницы читаются без JS; скрипт нужен только для оглавления, cookie-уведомления и переключателя темы. Примеры — `demo/article.html`, `demo/blog.html`, `demo/about.html`, `demo/docs.html`.

| Класс | Что это |
|---|---|
| `.b24-article-layout` > `article.b24-article` + `nav.b24-toc[data-b24-toc]` | статья с липким оглавлением справа. `__header`, `__tags`, `__title`, `__lead`, `__meta` (автор, дата, время чтения), `__cover`, `__footer`. Пустой `<ol>` в оглавлении собирается из h2/h3 блока `data-source`, текущий раздел подсвечивается |
| `figure.b24-figure`, `.b24-table-scroll`, таблицы в `.b24-prose` | иллюстрации с подписью, таблицы с прокруткой на узком экране |
| `.b24-callout` (`--tip`, `--warning`, `--danger`) + `__icon`, `__title` | врезки «совет / внимание» |
| `.b24-posts` > `.b24-post-card` | карточки статей; ссылка `__link` растянута на всю карточку |
| `ol.b24-news` > `.b24-news__item` | лента новостей: дата, заголовок, текст, теги |
| `.b24-arrow-link` (`--glass`) | ссылка «Читать далее →» |
| `.b24-badge--soon/--new/--free/--beta/--hit` (`--glass`) | бейджи «Скоро», «Новое», «Бесплатно» и др. |
| `form.b24-site-form` (`--glass`) + `__title`, `__text`, `__actions` | форма обратной связи. Ошибки полей — `:user-invalid` и `.b24-field__error-hint`, без JS |
| `.b24-consent` | чекбокс согласия на обработку данных |
| `.b24-form-status` (`--success`, `--error`) | результат отправки, который отдаёт сервер. `.is-sent` на форме оставляет только заголовок и статус; статус с `--on-sent` можно положить в разметку заранее — он появится вместе с `.is-sent` |
| `form.b24-subscribe` (`--glass`) | подписка: поле и кнопка в строку |
| `.b24-cookie[data-b24-cookie]` + `[data-b24-cookie-accept]` | уведомление о cookie; согласие хранится в localStorage (ключ — значение атрибута) |
| `nav.b24-lang-switch` | переключатель языка ссылками (`aria-current` у текущего) |
| `button.b24-theme-switch[data-b24-theme-switch]` + `__light`, `__dark` | светлая/тёмная тема, выбор запоминается. Чтобы тема не мигала, до стилей вызовите `applyStoredTheme()` или прочитайте `b24-theme` из localStorage |
| `.b24-page-bar` > `__title` + `__tabs` (`__full`/`__short`) | строка «заголовок + вкладки-пилюли» страницы приложения; на узком экране короткие подписи |
| `.b24-app-intro` > `__icon` (72px), `__body`, `__text` | карточка-вступление приложения: иконка, статус, описание |
| `.b24-props--columns` | реквизиты в колонки |
| `ul.b24-doc-index` > `.b24-doc-index__item` | документы, сгруппированные по приложениям |
| печать | `@media print`: у `.b24-document` и статьи убираются шапка, подвал, оглавление и подложка |

## Приложение во фрейме портала

`B24UI.bx24.autoFitFrame()` подгоняет высоту фрейма под контент в обе стороны, ширина остаётся 100%. Вне фрейма портала (отладка во вкладке) ничего не делает. `bx24.ready(timeoutMs = 3000)` ждёт `BX24.init`, но не дольше таймаута — вне портала не зависнет.
- Рост идёт через `BX24.fitWindow()`. Уменьшение: `BX24.resizeWindow(текущая ширина, h)`, а в его колбэке снова `fitWindow()`, чтобы вернуть ширину 100%. Ширину `'100%'` в `resizeWindow` передавать нельзя: там стоит `parseInt`, и получится 100px.
- На `<html>` ставится класс `b24-in-frame`: у `.b24-app` и `.b24-shell` снимается `min-height: 100vh`, а модалки, `confirm` и тосты появляются у места последнего клика. У фрейма нет своего скролла, поэтому по центру фрейма они ушли бы за экран.
- Фрейм не бывает ниже высоты, которую ему дал портал при открытии: `.b24-app` дотягивается до неё через `--b24-frame-min-height`, поэтому под коротким контентом не проступает подложка портала. Свой предел: `autoFitFrame({ minHeight: 900 })`, без предела: `{ minHeight: 0 }`.
- `ResizeObserver` не срабатывает в фоновой вкладке браузера: фрейм подгоняется, когда вкладка снова отрисовывается. Для пользователя это незаметно, но учитывайте при автотестах.
- Боковая панель (`openSidePanel`) во фрейме пока открывается на всю высоту фрейма, без привязки к месту клика.
- Строка фильтра и поиска — часть шапки раздела (`.b24-page-header__filter`), а не отдельный блок на всю ширину: так приложение выглядит как разделы портала. Пример — в разделе «Фильтр → REST Битрикс24», правила — в [`AGENTS.md`](AGENTS.md).

## Язык подписей

Встроенные подписи компонентов («Закрыть», «Сегодня», «Ничего не найдено», названия месяцев) есть на русском и английском. Язык берётся из `<html lang="…">` (`en*` — английский, иначе русский) или задаётся явно — до отрисовки компонентов:

```js
B24UI.setLocale('en');
// свой язык: ключ — русская фраза, без перевода остаётся русский текст
B24UI.addMessages('kk', { 'Сохранить': 'Сақтау', 'Отмена': 'Бас тарту' });
B24UI.setLocale('kk');
B24UI.t('Выбрано {n} из {m}', { n: 2, m: 5 }); // для своих подписей
```

Внутри портала язык пользователя можно взять из `BX24.getLang()`. Числа и даты форматируются по выбранному языку (`intlLocale()`). `plural()` — только для русского.

**Таблицы:** `initTableSelection(table)` — «выбрать все» (`thead input[data-b24-check-all]`), `aria-selected` строк и событие `b24:selection { count }`; её вызывают и `initSortableTable`, и `initGrid`, так что грид не зависит от `data-b24-sortable`. `syncTableSelection(table)` — пересчитать вручную после замены строк.

## Справочник служебных функций

Мелкие функции и константы, которые кит экспортирует и использует сам. В приложении они нужны редко, но удобны, когда свой экран должен выглядеть и считать так же, как компоненты кита. Основные компоненты описаны в разделах выше.

| Функция | Что делает |
|---|---|
| `escapeHtml(value)` | экранирует `& < > " '` для вставки в HTML-строку; `null` и `undefined` дают пустую строку |
| `copyText(text): Promise<boolean>` | копирует текст в буфер (`navigator.clipboard`, без него — `execCommand`); `true`, если получилось. Её вызывает кнопка `[data-b24-copy]` |
| `destroyable(fn): Destroyable` | делает из функции-отписки объект с тем же `.destroy()`: так `init*` и `enable*` возвращают одинаковый handle |
| `delegateGlobalEvents()` | вешает на документ общие обработчики кликов: `[data-b24-dismiss]`, `[data-b24-copy]`, раскрывающиеся строки таблицы, `[data-b24-shell-toggle]`. Один раз на страницу, `init()` вызывает её сам |
| `getTheme(root?)` | текущая тема контейнера: `light`, `dark` или `auto` (читает `data-b24-theme`, по умолчанию `light`); ставит тему `setTheme(theme, root?)` |
| `getLocale()` | язык подписей: `ru`, `en` или добавленный через `addMessages` (см. «Язык подписей») |
| `readJsonConfig<T>(el, attr = 'b24Filter')` | читает JSON-конфиг из `<script type="application/json">` внутри `el` или из элемента по селектору в атрибуте (`data-b24-filter="#config"`); `null`, если конфига нет |
| `enableVirtualKeyboard(options?)`, `getVirtualKeyboard()` | экранная клавиатура для киосков без системной: панель снизу при фокусе в поле, ввод как настоящий (см. «Сенсорный экран → Экранная клавиатура») |
| `installTouchGuard(options?): () => void`, `hasTouch()` | страж касаний для сенсорных экранов: гасит нажатия при прокрутке и остановке инерции (см. «Сенсорный экран»); `init()` ставит его сам на устройствах с касанием |
| `warnLayout(root?): number` | пишет замечания `checkLayout()` о компоновке шапки в консоль (по разу на элемент) и возвращает их число. `init()` вызывает её сам; выключить — `<html data-b24-layout-check="off">` |
| `scrollIntoCenter(row, item, smooth?)` | прокручивает ряд `row` так, чтобы `item` стоял по центру (у краёв прижимается к началу или концу); так ведёт себя `stagePicker` |
| `autoResize(textarea): () => void` | высота поля по тексту с учётом рамки; прокрутка появляется, только когда поле упёрлось в `max-height`. Возвращает отписку |
| `closeAllSidePanels(): Promise<void[]>` | закрывает все открытые слайдеры `openSidePanel`, начиная с верхнего |
| `clearAirWallpaper(root?)` | снимает обои, поставленные `setAirWallpaper`: убирает переменные `--b24-wp-*`, `--b24-air-bg-image` и `data-b24-wallpaper` |
| `scrimFor(lightest, ratio): number` | степень затемнения, при которой самый светлый пиксель зоны даёт белому тексту контраст `ratio` (внутренняя часть расчёта обоев) |
| `iconNames` | массив имён всех встроенных значков для `icon(name)` (удобно для выбора значка в настройках) |
| `initials(name)` | инициалы из первых букв двух первых слов; слова без букв и цифр (эмодзи, знаки) пропускаются |
| `avatarColor(name)` | стабильный цвет фона аватара по имени |
| `chartColor(i, series?)` | цвет серии графика: `series.color` или `var(--b24-chart-N)`, палитра из шести цветов по кругу |
| `importantColor(c?)` | ключ палитры важного сообщения (`blue`, `green`, `yellow`, `coral`) или CSS-цвет в CSS-цвет; без значения — голубой |
| `notificationsLabel(n)` | «5 уведомлений» со склонением |
| `chatMenuItems(actions, item)` | действия строки (`label`, `icon`, `swatch`, `danger`, `checked`, `separator`, `children`, `onClick`) в пункты контекстного меню |
| `formatChatListTime(value, now?)` | время в списке диалогов: сегодня «14:05», вчера «вчера», за неделю «пн», раньше «12.11», в прошлом году «12.11.25» |
| `formatChatDay(value, now?)` | разделитель дат в ленте: «Сегодня», «Вчера», «16 ноября», «16 ноября 2025» |
| `formatTimelineTime(date, now?)` | время записи ленты сущности: сегодня «14:05», вчера «вчера, 09:12», раньше «12 сентября, 18:00» |
| `formatCallTime(sec)`, `formatAudioTime(sec)`, `formatCallDuration(sec)` | длительность: `125` → «2:05», от часа — «1:02:05». `formatAudioTime` для неизвестной длины даёт «—:—», `formatCallDuration` — пустую строку (строку отдаёт как есть) |
| `formatSize(bytes)` | размер файла: `1536` → «1,5 КБ», `0` → пустая строка |
| `parseTime(value)`, `formatTime(minutes)` | время и минуты от полуночи: `parseTime('930')` → `570`, `'9'` → `540`, `'9:30'`, `'09.30'`, `'9 30'` понимает тоже, непонятное даёт `null`; `formatTime(570)` → «09:30» |
| `quickSendTimes(now?)`, `sendWhen(at, now?)` | быстрые варианты времени отправки и подпись «Завтра, 09:00» (см. «Чаты») |
| `rememberEmoji(e)` | кладёт эмодзи в «недавние» (до 24 штук, хранилище кита); читает их `getRecentEmoji()` |
| `EMOJI_CATEGORIES` | категории панели эмодзи: `[{ id, label, emojis: [{ e, k }] }]`, где `e` — символ, `k` — ключевые слова для поиска |
| `layoutReceipt(lines, width)`, `wrapReceiptText(text, width)` | раскладка ленты чека в ряды фиксированной ширины в «ячейках» принтера (32 для 58 мм, 48 для 80 мм) и перенос текста по словам: слово длиннее строки режется |
| `pickupProgress(order)`, `pickupReady(order)` | процент собранных позиций заказа выдачи и признак «готов» (`order.ready` или все позиции собраны) |
| `itemKey(item)`, `isCreatedItem(item)` | ключ пункта диалога выбора «entityId:id» и признак пункта свободного ввода |
| `loadGridState(key)`, `saveGridState(key, state)`, `clearGridState(key)` | состояние грида (порядок, ширины, скрытые и закреплённые столбцы) в хранилище кита под ключом `b24-grid:<key>`. Без `key` ничего не делают |
| `normalizeGridState(keys, saved?, defaultHidden?, defaultPinned?)` | сводит сохранённое состояние с актуальным набором столбцов: новые идут в конец, пропавшие выбрасываются |
| `moveColumn(order, key, beforeKey)`, `measureColumn(table, key)`, `startColumnResize(e, th, { min, onMove, onEnd })` | перенос ключа столбца перед другим (`null` — в конец), ширина «по содержимому» (двойной клик по границе) и перетаскивание границы столбца |
| `initRepeater(root)`, `initSortableTable(table)`, `initTabs(container, onChange?)` | вручную то, что делают `[data-b24-repeater]`, `table[data-b24-sortable]` и `[data-b24-tabs]` |
| `initEntityOpen()`, `initEmbed()` | клики по `[data-b24-entity-open]` и режим embed; `init()` включает оба сам |
| `REPO_URL` | адрес репозитория кита; на него ведёт подвал `creditHtml()` / `<Credit>` |
| `UPDATE_RULES` | правила обновления поля для `createFieldMapper` (см. «Редакторы полей») |

## Атрибуты data-b24-*

Все атрибуты `data-b24-*`, которые читают скрипты и стили кита. Автоинициализация (`init()`) находит их сама; повторный `B24UI.init(root)` безопасен. Подробности и параметры — в разделах про каждый компонент.

**Автоинициализация компонентов**

| Атрибут | Где ставится | Что делает |
|---|---|---|
| `data-b24-dropdown="#menu"` | кнопка | открывает `.b24-popup` с меню |
| `data-b24-tabs` | контейнер вкладок | вкладки: кнопки `[data-b24-tab="id"]`, панели `[data-b24-tab-panel="id"]`; при смене — событие `b24:tab-change { id }` |
| `data-b24-tab`, `data-b24-tab-panel` | кнопка вкладки, панель | пара вкладка и панель с одним `id` |
| `data-b24-tabs-scope` | общий предок | ограничивает поиск панелей: без него панели ищутся по всему документу |
| `data-b24-sortable` | `table` | сортировка по клику на `th[aria-sort]`; значение ячейки — `data-sort-value` или текст, разбирается `sortKey()`: деньги и единицы («1 990 ₽», «-5%», «3 шт», «от 100 000») — число, «15.11 18:27», «09.12.2025», ISO — дата (без года — текущий), «9:05» — время, «», «—» — пусто и всегда в конце (`th[data-sort-empty="natural"]` — как наименьшее); остальное — текст с `Intl.Collator`. Для относительных дат («вчера») по-прежнему ставьте `data-sort-value` |
| `data-b24-check-all` | `input` в `thead` | «выбрать все»; событие `b24:selection { count }` |
| `data-b24-datepicker` | `input` | календарь; `="range"` — период в одном поле. Параметры: `data-min`, `data-max` (дата или `today`), `data-time` |
| `data-b24-datepicker-toggle` | значок в `.b24-input-group` | клик по значку открывает календарь поля |
| `data-b24-to="#id"` | первое поле периода | второе поле диапазона дат |
| `data-b24-timepicker` | `input` | выбор времени: `data-step`, `data-min`, `data-max`, `data-strict="false"` |
| `data-b24-multi` | контейнер | несколько значений тегами: `data-type`, `data-name`, `data-max`, `data-values` |
| `data-b24-combobox` | `select` | поле с поиском и тегами (для `select.b24-select` не нужен — он и так поле кита); `data-search="false"`, `data-typeahead="false"`, `data-creatable`, `data-counter`; `data-b24-native` — системный список |
| `data-b24-entity-selector` | контейнер | выбор сотрудников и сущностей тегами; конфиг — JSON внутри |
| `data-b24-uploader` | контейнер | загрузчик: `data-name`, `data-url`, `data-accept`, `data-max-size`, `data-single`, `data-view` |
| `data-b24-editor` | контейнер | карточка с полями; конфиг — JSON внутри; событие `b24:editor-save` |
| `data-b24-composer` | блок композера | композер таймлайна; событие `b24:composer-submit { text, tab }` |
| `data-b24-composer-tab="id"` | кнопка вкладки в композере | переключает режим («Комментарий», «Дело»…); `data-placeholder` — подсказка поля |
| `data-b24-composer-submit` | кнопка | отправка |
| `data-b24-composer-cancel` | кнопка | очищает поле и сворачивает композер |
| `data-b24-pin` | кнопка в записи ленты | закрепляет запись вверху ленты |
| `data-b24-filter` | контейнер | фильтр; конфиг — JSON внутри или `="#config-id"` |
| `data-b24-kanban` | доска | drag & drop карточек; событие `b24:kanban-move` |
| `data-b24-grid="ключ"` | `table` | грид: ширины, порядок и видимость столбцов с сохранением |
| `data-b24-grid-config="#id"` | `table` | JSON-конфиг `GridOptions` в отдельном `<script type="application/json">` вместо вложенного в `.b24-table-wrap` |
| `data-b24-rating` | контейнер | оценка звёздами: `data-name`, `data-value`, `data-max`, `data-readonly` |
| `data-b24-check-group` | `.b24-check-group` | счётчик «Выбрано N из M» |
| `data-b24-check-group-all`, `data-b24-check-group-none` | ссылки в группе | «выбрать все» и «очистить» |
| `data-b24-range` | `input.b24-range`, `.b24-range-pair` | закраска дорожки и значение рядом |
| `data-b24-colors` | `.b24-colors` | палитра со своим цветом |
| `data-b24-secret` | `.b24-secret` | поле секрета с «глазом»; `data-saved` — значение уже сохранено |
| `data-b24-repeater` | контейнер | повторяющиеся строки серверной формы |
| `data-b24-repeater-add`, `data-b24-repeater-remove` | кнопки | добавить строку из `<template>` и удалить строку |
| `data-b24-settings` | `.b24-settings` | страница настроек: подсветка раздела, панель сохранения, событие `b24:settings-save` |
| `data-b24-settings-reset` | кнопка | возвращает сохранённые значения формы |
| `data-b24-wizard` | `.b24-wizard` | мастер по шагам; события `b24:wizard-next`, `b24:wizard-finish` |
| `data-b24-wizard-back`, `data-b24-wizard-next`, `data-b24-wizard-finish` | кнопки мастера | назад, «Далее» (проверяет поля шага) и «Готово» (без `preventDefault()` форма отправляется) |
| `data-b24-chart` | контейнер | график: JSON `ChartOptions` внутри или `="#id"` |
| `data-b24-sparkline="3,5,4,8"` | контейнер | спарклайн; `data-color` — свой цвет |
| `data-b24-vendor` | контейнер | блок разработчика; конфиг `VendorOptions` — JSON внутри |
| `data-b24-reorder` | контейнер | перестановка блоков с Ctrl; `="off"` — отключить |
| `data-b24-block="id"` | блок внутри контейнера перестановки | стабильный id блока для сохранения порядка (иначе — заголовок карточки или номер) |
| `data-b24-more` | `.b24-topnav` | не поместившиеся пункты уходят в «Ещё ▾»; `="off"` — отключить (в меню раздела включено само) |
| `data-b24-stages` | `.b24-stages` | кит ставит сам: красит этапы воронки, подсвечивает при наведении, текст — по контрасту с `--stage-color` (тёмный на светлом, белый на тёмном; свой цвет — `--stage-ink`) |
| `data-b24-entity-open="тип:id"` | ссылка или кнопка | переход в карточку сущности; событие `b24:entity-open { type, id, trigger }` |
| `data-b24-copy` | кнопка | копирует блок кода `.b24-code` рядом; `data-b24-copy="текст"` копирует этот текст |
| `data-b24-dismiss` | кнопка | закрывает ближайший `.b24-alert` или `[data-b24-dismissible]` |
| `data-b24-dismissible` | любой блок | даёт `[data-b24-dismiss]` внутри право убрать этот блок |
| `data-b24-shell-toggle` | кнопка | сворачивает сайдбар, на мобильном открывает выезжающее меню (подложка, Esc, свайп — `watchShellMenu()`) |

**Чат**

| Атрибут | Где ставится | Что делает |
|---|---|---|
| `data-b24-chat` | `.b24-chat` | каркас чата: «назад» на телефоне, карточка справа, ширины колонок |
| `data-b24-chat-back` | кнопка | на телефоне возвращает от переписки к списку |
| `data-b24-chat-open` | кнопка | открывает переписку выбранного диалога |
| `data-b24-chat-aside` | кнопка в шапке диалога | показывает и скрывает правую панель |
| `data-b24-chat-pane="id"` | `.b24-chat__pane` | панель общего рейла; показывается, когда выбран пункт рейла с таким `pane` |
| `data-b24-chat-resize-key` | `.b24-chat` | ключ, под которым запоминаются ширины колонок; `""` — не запоминать |
| `data-b24-icon="имя"` | пустая кнопка чата | свой значок вместо стандартного у кнопок «назад», «карточка», «набор» |

**Сайт**

| Атрибут | Где ставится | Что делает |
|---|---|---|
| `data-b24-site-header` | `.b24-site-header` | липкая шапка сайта: бургер на ≤960px, группы меню |
| `data-b24-megamenu-panes` | мегаменю в шапке сайта | мегаменю с панелями (то же, что `.b24-megamenu--panes`) |
| `data-b24-topnav` | `.b24-topnav` | верхнее меню сайта: на ≤768px пункты прячутся в «☰» |
| `data-b24-anchor-nav` | `.b24-anchor-nav` | якорное меню: подсветка секции на экране |
| `data-b24-toc` | `.b24-toc` | оглавление статьи; пустой `<ol>` с `data-source` собирается из `h2` и `h3` |
| `data-b24-gallery` | список ссылок | галерея скриншотов с лайтбоксом |
| `data-b24-gallery-item` | ссылка | пункт галереи, если у ссылки нет класса `.b24-gallery__item` |
| `data-b24-video` | `a.b24-video` | по клику плеер на месте постера; `data-embed` — iframe |
| `data-b24-cookie` | `.b24-cookie` | уведомление о cookie, пока не принято |
| `data-b24-cookie-accept` | кнопка | принимает и скрывает уведомление |
| `data-b24-theme-switch` | кнопка | переключатель светлой и тёмной темы |

**Состояния, служебные и настройки**

| Атрибут | Где ставится | Что делает |
|---|---|---|
| `data-b24-ready`, `data-b24-grid-ready`, `data-b24-reorder-ready` | элемент после инициализации | кит ставит сам: компонент уже подключён, повторный `init()` его пропустит; `destroyAuto(root)` снимает их вместе с обработчиками. Руками не ставьте |
| `data-b24-server-error` | `.b24-field__error` | кит ставит на текст ошибки сервера, добавленный `applyServerErrors`; `clearServerErrors(root)` по нему всё убирает |
| `data-b24-footer-note` | элемент в `footer` слайдера | подпись отдельной строкой под кнопками: в расчёт «в один ряд» не входит |
| `data-b24-keep` | кнопка в `footer` слайдера | на узкой панели остаётся в футере, остальные уходят в «Ещё ▾» |
| `data-b24-tooltip="Текст"` | любой элемент | подсказка при наведении и фокусе (только CSS) |
| `data-b24-tooltip-pos="bottom"` | элемент с подсказкой | подсказка снизу вместо верхней |
| `data-b24-tooltip-align="end"` | элемент с подсказкой | подсказка прижата правым краем к элементу: у правого края экрана не уходит за него |
| `data-b24-theme="light" \| "dark" \| "auto"` | `<html>` или контейнер | тема; `auto` следует за системной |
| `data-b24-air="blue" \| "violet" \| "teal" \| "graphite"` | `<html>` | пресет фона подложки Air |
| `data-b24-wallpaper` | `<html>` | кит ставит сам после `setAirWallpaper`: `light`, `dark` или `unknown` (по яркости обоев) |
| `data-b24-embed` | `<html>` | страница без оболочки; `="off"` — не считать embed |
| `data-b24-layout-check="off"` | `<html>` | выключает проверку компоновки шапки в консоли (только для старых экранов) |
| `data-vk="off" \| "ru" \| "en" \| "num" \| "tel"` | поле или предок | экранная клавиатура: не показывать / принудительная раскладка |
| `data-b24-touch-guard="off"` | `<html>` | не ставить страж касаний из `init()` (см. «Сенсорный экран») |
| `data-b24-pointer` | `<html>` | кит ставит сам: `touch` или `mouse` — последнее устройство ввода |
| `data-b24-storage="Путь.к.объекту"` | `<script src="b24ui.js">` | путь в `window` к хранилищу состояния `{ get, set }` вместо `localStorage` (то же — `window.B24UI_CONFIG = { storage }`) |

## Соглашения по классам

- **Состояние — `is-*`:** `is-active` (текущий пункт: вкладка, раздел, диалог), `is-selected` (выбран в списке/календаре), `is-on` (переключатель-чип включён, рядом с ним всегда `aria-pressed`/`aria-checked`), `is-open`, `is-loading`, `is-error`, `is-done`, `is-disabled` (там, где нет атрибута `disabled`). Где есть семантический атрибут (`aria-selected`, `aria-current`, `:disabled`, `[hidden]`), стили опираются на него, класс — дубль для разметки без JS.
- **Вид и размер — БЭМ-модификатор `--*`:** `--xs/--sm/--lg/--xl`, `--glass` (на подложке Air), `--light` (на светлом), `--primary/--success/--warning/--danger`. Размерная шкала: `.b24-btn` xs/sm/lg, `.b24-input`/`.b24-select`/`.b24-textarea` sm/lg, `.b24-switch--sm`, `.b24-tabs--sm` (и с `--pills`), `.b24-segmented--sm`, `.b24-counter--sm/--lg`, `.b24-badge--sm/--lg`, `.b24-avatar` xs/sm/lg/xl. Стекло: `.b24-input/.b24-select/.b24-textarea/.b24-combobox/.b24-segmented/.b24-tabs/.b24-filter --glass`.
- **Модификаторы для приложения** (кит их не ставит, но поддерживает): `.b24-blockeditor--readonly` — редактор блоков только для чтения; `.b24-card--bordered/--flat`; `.b24-input--lg/.b24-select--lg`.
- **Кнопка в загрузке:** `.b24-btn.is-loading` (кит ставит его сам: сохранение в окнах, действия слайдера задачи, «Показать ещё»); `b24-btn--loading` — алиас, остаётся рабочим. Стили скоупные (`.b24-btn.is-loading`), голого `.is-loading` в ките нет — свои контейнеры можно помечать так же.
- **Handle:** `create*`/`init*`/`enable*` возвращают объект с `destroy()`; функции-отписки (`enableKanbanDnd`, `enableColumnReorder`, `initRepeater`, `initTopnavMore`…) можно и вызвать, и `.destroy()`.
- **`setValue(v)` тихий.** Программная установка значения не зовёт `onChange` и не шлёт событий; с событиями — `setValue(v, { emit: true })` (`rating`, `timepicker`, `multiValue().setValues`), у фильтра — `setState(next, { apply: true })`. Старый `boolean` вторым аргументом тоже принимается.
- **События — `b24:<компонент>-change` с `detail: { value }`** на корне компонента, всплывают: `b24:combobox-change`, `b24:multi-change`, `b24:files-change`, `b24:rating-change`, `b24:tab-change`, `b24:segmented-change`, `b24:colors-change`, `b24:calendar-change`, `b24:tags-change` (у `createTagSelector`; старое `b24:select` остаётся), `b24:tree-select`, `b24:sortable-change` (`{ value: ids, id, from, to }`), `b24:filter-apply`, `b24:kanban-move`, `b24:reorder`. Колбэк `onChange` зовётся всегда, событие — для разметки без кода.
- **Поля формы у множественных значений — `name[]`**, по скрытому полю на значение: `createTagSelector`, `multiValue`, `createUploader`, `createCombobox({ multiple })` (одно поле через запятую — `nameFormat: 'csv'`).
- **Всплывашки — общие хелперы** (`dom.ts`): `onOutside(targets, handler)` — закрытие по `pointerdown` снаружи в фазе перехвата (своими узлами можно назвать элементы, селектор через `closest` или функцию; всплывашки кита, открытые поверх — список select, календарь, меню, у них `data-b24-layer` от `bringToFront` больше нашего — считаются своими и не закрывают); `placeNear(anchor, el, { side: 'bottom' | 'top' | 'auto', align: 'start' | 'end' | 'center', gap, margin, fixed })` — место у якоря с переворотом и учётом высоты фрейма. На них стоят меню, календарь, время, фильтр, подсказка, плавающая панель, диалог сущностей.
- **Перетаскивание — `dragGesture({ root, target, threshold, touchDelay, lockTouchScroll, suppressClick, onStart, onMove, onEnd, onCancel })`** (`drag.ts`): ожидание → порог сдвига мышью или долгое касание пальцем → жест; Esc и `pointercancel` — `onCancel`; клик после перетаскивания глушится. На нём канбан, порядок столбцов грида и сортируемый список.
- **Брейкпоинты:** 480 (узкий телефон), 640 (телефон), 768 (планшет, основной), 1024 (ноутбук), 1100 — только правая панель чата. Таблица — в начале `src/styles/base.css`.

## Токены и кастомизация

Все значения лежат в CSS-переменных, см. `src/styles/tokens.css`. Переопределять можно глобально или на любом контейнере:

```css
:root { --b24-color-primary: #6a4cff; --b24-radius-md: 6px; }
.my-widget { --b24-bg-surface: #fafafa; }
```

Модалки, слайдер, тосты и выпадающие меню вставляются прямо в `<body>`, вне вашего контейнера, поэтому значения, переопределённые на контейнере, до них не дойдут. Тему и общие переопределения ставьте на `:root` / `<html>` (`data-b24-theme`, `data-b24-air` — тоже на `<html>`); на контейнере — только то, что касается его самого.

Фон плашек по статусу (тот же, что у `.b24-alert`, меняется с темой): `--b24-bg-info`, `--b24-bg-success`, `--b24-bg-warning`, `--b24-bg-danger`; цвет текста к ним — `--b24-color-soft-text-blue|green|orange|red`.

Отдельно можно подключить только токены: `airkit-for-b24/tokens.css`.

## Структура

```
src/styles/   tokens.css, themes.css, base.css, components/*.css
src/js/       vanilla-модули + global.ts (IIFE-сборка)
src/react/    React-компоненты
src/icons/    собственный набор иконок (строки SVG + <Icon>)
demo/         витрина (vite)
```

## Альтернатива

Если проект на Vue/Nuxt, посмотрите официальный кит [`@bitrix24/b24ui-nuxt`](https://bitrix24.github.io/b24ui/). Этот пакет закрывает React и серверные шаблоны.

## Лицензия

[MIT](LICENSE) © 2026 Anton Surnin. Кит можно бесплатно использовать в любых проектах, в том числе коммерческих, менять и распространять. Обязательное условие одно: сохранять копирайт и текст лицензии. Копирайт уже стоит в шапке `b24ui.css` и `b24ui.js`, поэтому достаточно их не вырезать.

### Просьба ♥

Лицензия этого не требует, но если кит вам пригодился, оставьте, пожалуйста, в подвале приложения маленькую ссылку на репозиторий. Так о ките узнают другие разработчики, и приложений с нормальным интерфейсом станет больше.

```html
<!-- готовая разметка -->
<footer class="b24-credit-footer">
  <a class="b24-credit" href="https://github.com/surninanton/airkit-for-b24" target="_blank" rel="noopener">
    <!-- иконка GitHub --> <span>Сделано на airkit-for-b24</span> <span class="b24-credit__heart">♥</span>
  </a>
</footer>
```

```js
// vanilla: ссылка с иконкой GitHub и сердечком
footer.innerHTML = B24UI.creditHtml();
```

```tsx
// React
import { Credit } from 'airkit-for-b24/react';
<Credit />
```


## Карточка сущности: заказ, клиент, профиль, звонок

Слайдер `openSidePanel({ air: true, width: 1180, content, footer })`, внутри `.b24-entity`. Эталон — `demo/cards.html` (`cards.html?card=order|contact|profile|call|callmini`).

```
.b24-entity
  .b24-entity__head      аватар/логотип + .b24-entity__ident (.b24-entity__name, .b24-entity__sub с бейджами) + .b24-entity__amount
  .b24-stages            стадии (необязательно)   .b24-entity__stats — плитки .b24-stat
  .b24-entity__cols
    .b24-entity__main    .b24-card с .b24-props.b24-props--rows (название — значение), .b24-table--compact
    .b24-entity__side    .b24-timeline > .b24-timeline__composer (.b24-timeline__icon + .b24-composer) + события
```

- Имя сущности — только в шапке, не в заголовке панели («Звонок», «Клиент», «Мой профиль»; у заказа «ПиР · Заказ №7275» — номер, а не имя). Не повторяйте его в заголовке панели, строке «Клиент» и полях ФИО. Поля правки показывайте по кнопке «Изменить», а «Сохранить / Отмена» в `footer` — только в режиме правки.
- **Переход в другую карточку.** Имя клиента и номера заказов — `<a class="b24-entity-link" data-b24-entity-open="contact:42">`. Клик шлёт `b24:entity-open { type, id, trigger }` (всплывает, `cancelable`); приложение открывает панель поверх: `document.addEventListener('b24:entity-open', (e) => { e.preventDefault(); openSidePanel({ back: true, … }); })`. `back: true` (React — `onBack`) добавляет в шапку «← Назад». Слушатель на документ ставит `initEntityOpen()` (её вызывает `init()`; повторный вызов безопасен).
- **Фото профиля — `.b24-photo`** (`createProfilePhoto(host, { name, src, status, subtitle, phone, onCall, onWrite, onEdit })`, разметка `profilePhotoHtml(...)`, React `<ProfilePhoto>`). Фото занимает весь блок (квадрат, `wide` — 4:3; без фото — инициалы на цвете аватара), статус «в сети» — стеклянная таблетка в левом верхнем углу, карандаш «Изменить» — стеклянная круглая кнопка в правом, снизу поверх фото стеклянная панель: должность и круглые «Позвонить» (`tel:` или `onCall`) / «Написать» (`writeHref` или `onWrite`), свои кнопки — `actions`. В карточке профиля ставьте его первым в левой колонке: `.b24-entity__photo-row` — фото 220–300 px и карточка «Контакты» рядом, на телефоне фото на всю ширину сверху. Аватар в `.b24-entity__head` при этом не нужен, имя остаётся в шапке один раз.
- **Телефон и связь.** `.b24-prop__value--row` с круглой `b24-btn b24-btn--round b24-btn--icon b24-btn--sm b24-btn--success` («Позвонить»). Мессенджеры — `.b24-msgrs > .b24-msgr` с круглой `.b24-btn--channel` (цвет канала в `--_c`) и идентификатором; почта — круглая `b24-btn--secondary` с иконкой `mail`.
- **Рельса ленты** идёт отрезками между значками: от первого значка (событие или композер со значком `.b24-timeline__icon`) до последнего, без хвостов сверху и снизу; разделители-«пилюли» до первого и после последнего значка — без линии. Цвет — `--b24-timeline-rail` (на белом `.b24-timeline--light`).
- **Закрепление в ленте.** Кнопка `[data-b24-pin]` в `.b24-timeline__actions` записи (React: `<TimelineItem pinnable>`, `<Timeline onPin>`) поднимает запись под разделитель «Закреплено» вверху ленты, повторное нажатие возвращает её на место. `initTimelinePin(timeline)` подключается сам; `setTimelinePinned(timeline, item, pinned)` — из кода. Событие `b24:timeline-pin { item, pinned }`. Само закрепление приложению нужно сохранить на сервере.
- **Оплата с фискальным чеком.** Пока чек не пробит — обычный `select` способа. Пробит — `select` отключён, рядом бейдж «Фискальный чек №…» и кнопка «Сделать возврат чека» (с подтверждением); после возврата способ снова меняется, и можно пробить новый чек. Подсказка под полем объясняет, почему поле недоступно.
- **Кто менял.** `.b24-entity__editor`: аватар `--sm` и «изменил Анна О. · 18:52», полное имя в `data-b24-tooltip`.
- **Запись разговора** в записи ленты — `<div class="b24-timeline__record">` + `createAudioPlayer(el, { compact: true, preload: 'none' })`. В журнале звонков — `CallLogItem.record: { src, duration?, download? }`: под строкой встаёт компактный плеер.
- **Компактный вариант** (попап софтфона, панель 360–400 px): `.b24-entity--compact` — одна колонка, аватар 44 px.
- **Узкий экран.** Футер панели сам прячет лишние кнопки в «Ещё ▾» (`footerKeep`, по умолчанию остаются две; главные помечайте `data-b24-keep`). `.b24-stages` прокручивается по горизонтали, а `.b24-stages--fold` оставляет подпись только у текущей стадии.
- **Метка бренда.** `<span class="b24-badge b24-badge--brand" style="--b24-badge-bg:#3b4a8a"><img class="b24-badge__img" src="…">Пицц и Ролл</span>`; цвет текста — `--b24-badge-color` (React: `<Badge color textColor src>`).

### Цвета папок чатов

- `ChatListItem.stripes: [{ color, title? }]` — вертикальные полоски (3 px) по левому краю строки списка, рисуются первые 3; `title` каждой собираются в подсказку строки «Папки: Маркетинг, Смена». Активная строка: синяя полоса идёт правее полосок.
- `ChatRailItem.color` — светлый фон значка пункта рейла (`#9be8dc`), иконка остаётся тёмной; активный пункт — с синей обводкой.
- `swatch: '#9be8dc'` у `ChatMenuAction` и пунктов `contextMenu` — цветной кружок 14 px вместо иконки; для палитры — вложенное меню (`children`) с `checked` у текущего цвета.

### Стикеры в чате

- `createChatComposer(host, { emoji: true, stickers: { packs, onSticker } })` — в панели эмодзи вверху «Эмодзи | Стикеры» (в React — проп `stickers` у `<ChatComposer>`). `packs` — массив `[{ id, label, icon, credit?, items: [{ id, src, label? }] }]` или функция `() => Promise<packs>` (вызывается один раз при первом открытии вкладки; при ошибке — «Повторить»). `src` — PNG или анимированный WebP.
- Вкладка: строка паков (значки 28 px), первая — «Недавние» (хранилище кита, ключ `b24-stickers:recent`, до 20, только из доступных сейчас паков); сетка по 4–5 стикеров (72–80 px) с ленивой загрузкой и подсказкой `label`; поиск по `label` по всем пакам; внизу мелко `credit` пака. Клик → `onSticker(item, pack)` и панель закрывается; последняя вкладка запоминается (`b24-emoji-tab`).
- Лента: вложение `{ type: 'sticker', url, label? }`. Сообщение из одного стикера (без текста, ответа и пересылки) рисуется без пузыря — 150 px, время плашкой поверх нижнего угла (`.b24-chat-msg.is-sticker`); меню, ответ и реакции работают как у обычного сообщения. Без `url` остаётся подпись `label`. В `ChatReplyRef.attachment` — `'sticker'` («Стикер»).

### Панель мессенджера: группы подложками

`createMessengerBar({ groups, groupStyle: 'card' })` — каждая группа на своей скруглённой подложке (полупрозрачный светлый фон, радиус 12 px, отступ между подложками как между аватарами), без значка, подписи и разделителя. `label` группы остаётся в `aria-label` обёртки (`role="list"`, внутри — `listitem`), сумма `counter` показывается бейджем в углу подложки. Элементы без группы идут в конце, вне подложек. По умолчанию `groupStyle: 'divider'` — разделитель со значком, как раньше. `setGroups` / `setItems` / `update` перерисовывают как обычно.

## Полосы прокрутки

Внутри `.b24-root` все прокручиваемые области (панели, карточки сущностей, ленты, списки) получают тонкую полосу без дорожки. На подложке Air (`.b24-sidepanel--air`, `.b24-air-bg`, канбан) ползунок светлый. Цвета меняются переменными `--b24-scrollbar-thumb`, `--b24-scrollbar-thumb-hover`, `--b24-scrollbar-track`.
