export const formatIdr = (amount: number) => `Rp ${amount.toLocaleString('id-ID')}`;

// Dates are shown in WIB (UTC+7), like the Order number and the Store's emails.
const wib = (iso: string, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hourCycle: 'h23', ...options }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
// 27 Nov 2026
export const formatDay = (iso: string) => {
  const p = wib(iso, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${p.day} ${p.month} ${p.year}`;
};
// 27 Nov, 10:42
export const formatTime = (iso: string) => {
  const p = wib(iso, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return `${p.day} ${p.month}, ${p.hour}:${p.minute}`;
};
// 28 Nov 2026, 10:30 WIB
export const formatDeadline = (iso: string) => {
  const p = wib(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} WIB`;
};
// 27 Nov 2026, 10:38
export const formatDayTime = (iso: string) => {
  const p = wib(iso, { hour: '2-digit', minute: '2-digit' });
  return `${formatDay(iso)}, ${p.hour}:${p.minute}`;
};
