/** <6 → "Buenas"; 6-11 → "Buen día"; 12-19 → "Buenas tardes"; ≥20 → "Buenas noches". Based on device local time. */
export function getGreeting(hour: number = new Date().getHours()): string {
  if (hour < 6) return 'Buenas';
  if (hour < 12) return 'Buen día';
  if (hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

export function formatCookedDate(iso: string, now: Date = new Date()): string {
  const cookedAt = new Date(iso);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfCooked = new Date(cookedAt.getFullYear(), cookedAt.getMonth(), cookedAt.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfCooked.getTime()) / 86_400_000);

  if (diffDays === 0) return 'Hoy';
  if (diffDays === 1) return 'Ayer';

  const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  if (diffDays > 1 && diffDays < 7) {
    return `${WEEKDAYS[cookedAt.getDay()]}`;
  }
  return `${WEEKDAYS[cookedAt.getDay()]} ${cookedAt.getDate()}`;
}
