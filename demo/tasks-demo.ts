// @ts-nocheck
// Демо задач: общие данные и окна для chat.html и tasks.html
/* eslint-disable */
export function installTaskDemo(B24UI: any) {
  const w = window as any;
  // задачи: список, плашки, слайдер, форма
  const H = 3600e3;
  const today = (hh, mm = 0) => { const d = new Date(); d.setHours(hh, mm, 0, 0); return d.getTime(); };
  w.__tasks = [
    { id: 't1', title: 'Пересчитать кассу перед закрытием смены', author: { name: 'Мария Образцова' }, urgent: true, status: 'progress', assignee: { name: 'Иван Примеров' }, deadline: Date.now() - 2 * H, progress: { done: 2, total: 5 } },
    { id: 't2', title: 'Принять поставку овощей и проверить накладную', author: { name: 'Мария Образцова' }, status: 'new', assigneeLabel: 'Повар', takenBy: { name: 'Пётр Тестов' }, deadline: today(23, 30), progress: { done: 3, total: 6 } },
    { id: 't3', title: 'Протереть витрину холодильника', status: 'new', assigneeLabel: 'Оператор', deadline: Date.now() + 26 * H },
    { id: 't4', title: 'Обновить ценники на напитки', status: 'review', assignee: { name: 'Анна Выдумкина' }, progress: { done: 4, total: 4 } },
    { id: 't5', title: 'Заменить картридж в принтере чеков', status: 'done', assignee: { name: 'Олег Вымыслов' }, deadline: Date.now() - 20 * H },
    // рекламация по шаблону «Компенсация клиенту»: бейдж, скидка выше порога → «На согласовании»
    { id: 't6', title: 'Рекламация: заказ №9064', badge: { text: 'Рекламация', color: '#e5483f' }, author: { name: 'Мария Образцова' }, status: 'approval', assigneeLabel: 'Управляющий', deadline: today(23, 45) },
  ];
  // рекламация: данные для формы (открытие с карточки заказа) и для карточки
  w.__claimFields = [
    { code: 'kind', label: 'Что делаем', type: 'select', required: true, options: [{ value: 'promo', label: 'Промокод' }, { value: 'redelivery', label: 'Довоз' }, { value: 'refund', label: 'Возврат денег' }, { value: 'discount', label: 'Скидка на следующий заказ' }] },
    { code: 'discount', label: 'Скидка', type: 'select', required: true, options: [{ value: '10', label: '10%' }, { value: '20', label: '20%' }, { value: '30', label: '30%' }] },
    { code: 'reason', label: 'Причина', type: 'select', options: [{ value: 'late', label: 'Опоздание' }, { value: 'cold', label: 'Холодная пицца' }, { value: 'wrong', label: 'Перепутали заказ' }, { value: 'quality', label: 'Качество' }, { value: 'other', label: 'Другое' }] },
    { code: 'term', label: 'Срок действия', type: 'term', required: true, modes: ['date', 'until_used'] },
  ];
  w.__claimInit = {
    title: 'Рекламация: заказ №9064', badge: { text: 'Рекламация', color: '#e5483f' }, templateId: 'claim',
    links: [{ type: 'order', id: '9064', title: 'Заказ №9064' }, { type: 'dialog', id: 'd12', title: 'Диалог: Гульнара Шакирова' }, { type: 'call', id: 'c77', title: 'Звонок 14:02' }],
    clientPhone: '+79170004455', assignee: { type: 'position', id: 'mgr', name: 'Управляющий' },
    fields: w.__claimFields,
  };
  w.__task_calls = [];
  // форма задачи и редактор шаблона
  const taskStaff = [{ id: '1', name: 'Иван Примеров', caption: 'Оператор' }, { id: '2', name: 'Пётр Тестов', caption: 'Повар' }, { id: '3', name: 'Анна Выдумкина', caption: 'Кассир' }, { id: '4', name: 'Олег Вымыслов', caption: 'Курьер' }];
  const taskPositions = [{ id: 'op', name: 'Оператор' }, { id: 'cook', name: 'Повар' }, { id: 'cash', name: 'Кассир' }, { id: 'adm', name: 'Администратор' }, { id: 'mgr', name: 'Управляющий' }];
  const formCommon = {
    people: async (q) => taskStaff.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())),
    positions: taskPositions,
    shift: () => new Promise((r) => setTimeout(() => r(taskStaff.slice(0, 2)), 150)),
    showPay: true,
  };
  w.__taskForm = null;
  // шаблоны задач: «Закрытие смены» грузится (loadTemplate) и приносит поля ввода, «Приёмка овощей» — с готовыми данными
  const taskTemplates = [{ id: 'close', name: 'Закрытие смены' }, { id: 'veg', name: 'Приёмка овощей', data: { title: 'Принять поставку овощей', checklist: [{ text: 'Проверить накладную', required: true }, { text: 'Взвесить', needPhoto: true }] } },
    { id: 'claim', name: 'Компенсация клиенту', data: { title: 'Рекламация', badge: { text: 'Рекламация', color: '#e5483f' }, assignee: { type: 'position', id: 'mgr', name: 'Управляющий' }, fields: w.__claimFields } }];
  // шаблон «Компенсация клиенту» в редакторе: бейдж, поля-списки, срок действия, согласование «Скидка > 10% — Администратор, Управляющий»
  w.__claimTemplate = () => w.__newTemplate({
    name: 'Компенсация клиенту', title: 'Рекламация', description: 'Что случилось и что обещали клиенту', badge: { text: 'Рекламация', color: '#e5483f' },
    assignee: { type: 'position', id: 'mgr', name: 'Управляющий' }, deadline: { type: 'hours', hours: 24 },
    steps: w.__claimFields.map((f) => ({ kind: 'field', ...f })), approval: { field: 'discount', gt: 10, groups: ['adm', 'mgr'] }, places: ['order', 'client'], tab: true, behavior: { discount: { field: 'discount', term: 'term', type: 'kind' } },
  });
  // форма рекламации с карточки заказа: уже заполнена связями, телефоном и полями шаблона
  w.__claimForm = (quick, fieldsMode) => {
    const opts = { ...formCommon, author: { id: '0', name: 'Мария Образцова' }, templates: taskTemplates, loadTemplate, value: w.__claimInit, editing: false, fieldsMode, uploadPhoto: (f) => new Promise((r) => setTimeout(() => r({ url: URL.createObjectURL(f), name: f.name }), 200)) };
    w.__taskForm = (quick ? B24UI.quickTaskForm(opts) : B24UI.openTaskForm(opts)).then((d) => { w.__task_result = d; return d; });
  };
  const loadTemplate = async (id) => ({ title: 'Закрыть смену', urgent: true, needPhoto: true, assignee: { type: 'position', id: 'op', name: 'Оператор' }, checklist: [{ text: 'Снять Z-отчёт', required: true }, { text: 'Вынести мусор' }], fields: [{ code: 'cash', label: 'Наличные в кассе, ₽', type: 'money', required: true }, { code: 'zphoto', label: 'Фото Z-отчёта', type: 'photo' }] });
  // быстрая форма (как «+» в чатах задач Б24): исполнитель — я, срок — завтра 19:00; «Полная форма» — taskForm с набранным
  // полная форма в слайдере (как «Новая задача» в Б24); с value — правка
  w.__fullTask = (value) => {
    w.__taskForm = B24UI.openTaskForm({
      ...formCommon, shiftEnd: today(23, 0), author: { id: '0', name: 'Мария Образцова' },
      value: value ?? { assignee: { type: 'user', id: '1', name: 'Иван Примеров' }, deadline: today(23, 0) },
      templates: [{ id: 'veg', name: 'Приёмка овощей', data: { title: 'Принять поставку овощей', checklist: [{ text: 'Проверить накладную', required: true }, { text: 'Взвесить', needPhoto: true }] } }],
    }).then((d) => { w.__task_result = d; return d; });
  };
  w.__quickTask = () => {
    const tm = new Date(); tm.setDate(tm.getDate() + 1); tm.setHours(19, 0, 0, 0);
    w.__taskForm = B24UI.quickTaskForm({ ...formCommon, shiftEnd: today(23, 0), author: { id: '0', name: 'Мария Образцова' }, templates: taskTemplates, loadTemplate, value: { assignee: { type: 'user', id: '1', name: 'Иван Примеров' }, deadline: tm.getTime() } }).then((d) => { w.__task_result = d; return d; });
  };
  w.__newTask = () => { w.__taskForm = B24UI.taskForm({
    ...formCommon,
    shiftEnd: today(23, 0),
    templates: taskTemplates, loadTemplate,
  }).then((d) => { w.__task_result = d; return d; }); };
  // секция «Где показывать»: карточки, в которых предлагать шаблон, и «Отдельной вкладкой в карточке»
  w.__templatePlaces = [{ value: 'order', label: 'Карточка заказа' }, { value: 'client', label: 'Карточка клиента' }, { value: 'call', label: 'Карточка звонка' }];
  w.__newTemplate = (value) => { w.__taskForm = B24UI.templateEditor({ ...formCommon, places: w.__templatePlaces, value, onDelete: () => true }).then((d) => { w.__task_result = d; return d; }); };
  // слайдер задачи: чек-лист с фото, поля, фото результата, хронология, обсуждение
  // сообщения чата задачи: «создал задачу» с карточкой, обсуждение, напоминания о сроке
  w.__taskChatMessages = (id) => {
    const tk = w.__tasks.find((x) => x.id === id);
    const at = (h) => new Date(Date.now() - h * H);
    const out = [
      { id: `${id}-c`, dir: 'in', author: tk.author?.name ?? 'Мария Образцова', time: at(5), text: 'Поставила задачу', attachments: [{ type: 'task', ...tk }] },
      { id: `${id}-1`, dir: 'in', author: 'Мария Образцова', time: at(2), text: 'Иван, не хватает фото ящика' },
      { id: `${id}-2`, dir: 'out', author: 'Иван Примеров', time: at(1), text: 'Сейчас доснять', status: 'read' },
    ];
    if (B24UI.taskOverdue(tk)) out.push({ id: `${id}-s`, dir: 'system', tone: 'danger', time: at(0.5), text: `Задача просрочена: срок был ${B24UI.formatTaskDeadline(tk.deadline)}. Завершите её или измените крайний срок.` });
    return out;
  };
  // полная задача для слайдера и панели деталей
  w.__taskFull = (id) => {
    const base = w.__tasks.find((x) => x.id === id) ?? w.__tasks[0];
    const author = { name: 'Мария Образцова' };
    if (id === 't6') return {
      ...base, author, createdAt: Date.now() - 1 * H, needReview: false,
      description: 'Пицца приехала холодной, клиент просит компенсацию. Обещали скидку на следующий заказ.',
      links: w.__claimInit.links, clientPhone: w.__claimInit.clientPhone,
      fields: w.__claimFields.map((f) => ({ ...f, value: f.code === 'kind' ? 'discount' : f.code === 'discount' ? '20' : f.code === 'reason' ? 'cold' : null })),
      approval: { field: 'discount', gt: 10, groups: ['adm', 'mgr'], groupNames: ['Администратор', 'Управляющий'], approvedBy: null, approvedAt: null, canApprove: true, pending: true },
      history: [{ type: 'created', at: Date.now() - 1 * H, by: author.name }],
    };
    return {
      ...base, author, createdAt: Date.now() - 5 * H, needPhoto: true, needReview: true, pay: 300,
      description: 'Пересчитайте наличные в кассе и сверьте с отчётом смены.\n**Расхождение больше 100 ₽** — сообщите управляющему.',
      checklist: [
        { id: 'c1', text: 'Снять X-отчёт', done: true, required: true, doneBy: 'Иван Примеров, 14:20' },
        { id: 'c2', text: 'Пересчитать купюры', done: true },
        { id: 'c3', text: 'Сфотографировать денежный ящик', required: true, needPhoto: true },
        { id: 'c4', text: 'Положить выручку в сейф', required: true },
        { id: 'c5', text: 'Закрыть кассовую смену' },
      ],
      fields: [
        { code: 'cash', label: 'Наличные в кассе', type: 'money', required: true },
        { code: 'diff', label: 'Расхождение', type: 'number', placeholder: '0' },
        { code: 'note', label: 'Комментарий', type: 'text' },
        { code: 'act', label: 'Фото акта', type: 'photo' },
      ],
      resultPhotos: [],
      history: [
        { type: 'created', at: Date.now() - 5 * H, by: author.name },
        { type: 'taken', at: Date.now() - 4 * H, by: 'Иван Примеров' },
        { type: 'returned', at: Date.now() - 2 * H, by: author.name, comment: 'Нет фото ящика' },
      ],
    };
  };
  w.__openTask = (id) => {
    const full = w.__taskFull(id);
    const photo = (f) => new Promise((r) => setTimeout(() => r({ url: URL.createObjectURL(f), name: f.name }), 300));
    w.__ts = B24UI.openTaskSlider({
      task: full,
      actions: full.status === 'approval' ? ['approve', 'reject', 'cancel', 'edit'] : ['done', 'return', 'decline', 'edit'],
      positions: taskPositions,
      canEditTitle: true,
      onTitleChange: (v) => w.__task_calls.push(`title:${v}`),
      onLinkClick: (l) => w.__task_calls.push(`link:${l.type}:${l.id}`),
      onAction: (a) => {
        w.__task_calls.push(`action:${a}`);
        if (a === 'done') return new Promise((r) => setTimeout(r, 300)).then(() => w.__ts.setTask({ status: 'review', history: [...w.__ts.getTask().history, { type: 'review', at: Date.now(), by: 'Иван Примеров' }] }));
        if (a === 'approve') { const tk = w.__ts.getTask(); w.__ts.setTask({ status: 'new', approval: { ...tk.approval, approvedBy: { name: 'Мария Образцова' }, approvedAt: Date.now(), pending: false }, history: [...tk.history, { type: 'approved', at: Date.now(), by: 'Мария Образцова' }] }); w.__ts.setActions(['take', 'cancel', 'edit']); }
        if (a === 'reject') { const tk = w.__ts.getTask(); w.__ts.setTask({ status: 'declined', approval: { ...tk.approval, rejectedBy: { name: 'Мария Образцова' }, rejectedAt: Date.now(), reason: 'Хватит 10%', pending: false }, history: [...tk.history, { type: 'rejected', at: Date.now(), by: 'Мария Образцова', comment: 'Хватит 10%' }] }); w.__ts.setActions([]); }
      },
      onItemToggle: (cid, done) => w.__task_calls.push(`item:${cid}:${done}`),
      onItemPhoto: (cid, f) => { w.__task_calls.push(`photo:${cid}`); return photo(f); },
      onFieldChange: (code, v) => w.__task_calls.push(`field:${code}:${v instanceof File ? 'file' : v && typeof v === 'object' ? JSON.stringify(v) : v}`),
      onResultPhoto: (f) => { w.__task_calls.push('result'); return photo(f); },
      onResultPhotoRemove: (i) => w.__task_calls.push(`result-x:${i}`),
      discussion: {
        count: 2,
        feed: { formatting: true, messages: [
          { id: 'tm1', dir: 'in', author: 'Мария Образцова', time: new Date(Date.now() - 2 * H), text: 'Иван, не хватает фото ящика' },
          { id: 'tm2', dir: 'out', author: 'Иван Примеров', time: new Date(Date.now() - H), text: 'Сейчас доснять', status: 'read' },
        ] },
        composer: { onSend: (text) => { w.__ts.feed.append([{ id: `tm${Date.now()}`, dir: 'out', author: 'Иван Примеров', time: new Date(), text, status: 'sent' }]); } },
      },
      onDiscussionOpen: () => w.__task_calls.push('discussion'),
    });
  };
}
