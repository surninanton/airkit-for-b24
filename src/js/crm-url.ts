/* ── Ссылки на CRM ── */
/* ── Ссылки на CRM ─────────────────────────────────────────
 * crmEntityUrl('deal', 15) → /crm/deal/details/15/; смарт-процесс: crmEntityUrl('dynamic', 7, 128) → /crm/type/128/details/7/.
 * Тип можно передать и числом entityTypeId (1 лид, 2 сделка, 3 контакт, 4 компания, 7 предложение, 31 счёт, ≥128 — смарт-процесс).
 * base — адрес портала для ссылок вне фрейма (https://portal.bitrix24.ru).
 */
export type CrmEntityType = 'lead' | 'deal' | 'contact' | 'company' | 'quote' | 'invoice' | 'dynamic' | number;
const CRM_BY_ID: Record<number, string> = { 1: 'lead', 2: 'deal', 3: 'contact', 4: 'company', 7: 'quote', 31: 'invoice' };

export function crmEntityUrl(type: CrmEntityType, id: string | number, typeId?: number, base = ''): string {
  const prefix = base.replace(/\/+$/, '');
  let kind = typeof type === 'number' ? CRM_BY_ID[type] : type;
  let dynamicId = typeId;
  if (typeof type === 'number' && !kind) { kind = 'dynamic'; dynamicId = type; }
  if (kind === 'invoice') { kind = 'dynamic'; dynamicId = 31; }
  if (kind === 'dynamic') {
    if (!dynamicId) throw new Error('crmEntityUrl: для смарт-процесса нужен entityTypeId');
    return `${prefix}/crm/type/${dynamicId}/details/${encodeURIComponent(String(id))}/`;
  }
  return `${prefix}/crm/${kind}/details/${encodeURIComponent(String(id))}/`;
}

