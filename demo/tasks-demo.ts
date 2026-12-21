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
  ];
  w.__task_calls = [];
  // форма задачи и редактор шаблона
  const taskStaff = [{ id: '1', name: 'Иван Примеров', caption: 'Оператор' }, { id: '2', name: 'Пётр Тестов', caption: 'Повар' }, { id: '3', name: 'Анна Выдумкина', caption: 'Кассир' }, { id: '4', name: 'Олег Вымыслов', caption: 'Курьер' }];
  const taskPositions = [{ id: 'op', name: 'Оператор' }, { id: 'cook', name: 'Повар' }, { id: 'cash', name: 'Кассир' }];
  const formCommon = {
    people: async (q) => taskStaff.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())),
    positions: taskPositions,
    shift: () => new Promise((r) => setTimeout(() => r(taskStaff.slice(0, 2)), 150)),
    showPay: true,
  };
  w.__taskForm = null;
  // шаблоны задач: «Закрытие смены» грузится (loadTemplate) и приносит поля ввода, «Приёмка овощей» — с готовыми данными
  const taskTemplates = [{ id: 'close', name: 'Закрытие смены' }, { id: 'veg', name: 'Приёмка овощей', data: { title: 'Принять поставку овощей', checklist: [{ text: 'Проверить накладную', required: true }, { text: 'Взвесить', needPhoto: true }] } }];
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
  w.__newTemplate = (value) => { w.__taskForm = B24UI.templateEditor({ ...formCommon, value, onDelete: () => true }).then((d) => { w.__task_result = d; return d; }); };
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
      actions: ['done', 'return', 'decline', 'edit'],
      canEditTitle: true,
      onTitleChange: (v) => w.__task_calls.push(`title:${v}`),
      onAction: (a) => { w.__task_calls.push(`action:${a}`); if (a === 'done') return new Promise((r) => setTimeout(r, 300)).then(() => w.__ts.setTask({ status: 'review', history: [...w.__ts.getTask().history, { type: 'review', at: Date.now(), by: 'Иван Примеров' }] })); },
      onItemToggle: (cid, done) => w.__task_calls.push(`item:${cid}:${done}`),
      onItemPhoto: (cid, f) => { w.__task_calls.push(`photo:${cid}`); return photo(f); },
      onFieldChange: (code, v) => w.__task_calls.push(`field:${code}:${v instanceof File ? 'file' : v}`),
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
