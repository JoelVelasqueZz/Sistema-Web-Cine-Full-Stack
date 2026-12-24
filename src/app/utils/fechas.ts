/** Lee solo el día de una fecha de la API («2027-01-07» o «2027-01-07T05:00:00Z») sin que la zona horaria la corra. */
export function soloDia(fecha: string): Date {
  return new Date((fecha || '').substring(0, 10) + 'T00:00:00');
}

/** Días que faltan desde hoy; 0 si es hoy, negativo si ya pasó. */
export function diasHasta(fecha: string): number {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((soloDia(fecha).getTime() - hoy.getTime()) / 86400000);
}
