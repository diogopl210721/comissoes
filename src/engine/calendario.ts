// Competências (AAAA-MM), feriados e DSR.

export const FERIADOS_NACIONAIS = [
  '2025-01-01', '2025-04-18', '2025-04-21', '2025-05-01', '2025-09-07', '2025-10-12', '2025-11-02',
  '2025-11-15', '2025-11-20', '2025-12-25',
  '2026-01-01', '2026-04-03', '2026-04-21', '2026-05-01', '2026-09-07', '2026-10-12', '2026-11-02',
  '2026-11-15', '2026-11-20', '2026-12-25',
  '2027-01-01', '2027-03-26', '2027-04-21', '2027-05-01', '2027-09-07', '2027-10-12', '2027-11-02',
  '2027-11-15', '2027-11-20', '2027-12-25',
];

export function proximaComp(comp: string): string {
  const [a, m] = comp.split('-').map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
}
export function compAnterior(comp: string): string {
  const [a, m] = comp.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}
export function compsEntre(ini: string, fim: string): string[] {
  const r: string[] = [];
  let c = ini;
  while (c <= fim) { r.push(c); c = proximaComp(c); }
  return r;
}
export function compDe(data: string | null | undefined): string | null { return data ? data.slice(0, 7) : null; }

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function nomeComp(comp: string, longo = false): string {
  const [a, m] = comp.split('-').map(Number);
  return longo ? `${MESES_LONGOS[m - 1]}/${a}` : `${MESES[m - 1]}/${String(a).slice(2)}`;
}
export function trimestreDe(comp: string): string {
  const [a, m] = comp.split('-').map(Number);
  return `${a}-T${Math.ceil(m / 3)}`;
}

/** Dias de descanso (domingos + feriados) e dias úteis (seg–sáb) de uma competência. */
export function diasDoMes(comp: string, feriados: string[] = FERIADOS_NACIONAIS) {
  const [a, m] = comp.split('-').map(Number);
  const n = new Date(Date.UTC(a, m, 0)).getUTCDate();
  let descanso = 0, uteis = 0;
  for (let d = 1; d <= n; d++) {
    const iso = `${comp}-${String(d).padStart(2, '0')}`;
    const dow = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
    if (dow === 0 || feriados.includes(iso)) descanso++; else uteis++;
  }
  return { descanso, uteis };
}

/** DSR de uma competência = descanso ÷ úteis do MÊS SEGUINTE (regra observada no fechamento de out/26). */
export function dsrDaCompetencia(comp: string, manual?: Record<string, number>, modo: 'auto' | 'manual' = 'auto') {
  if (modo === 'manual' && manual && manual[comp] != null) {
    return { pct: manual[comp], memoria: `Informado manualmente para ${nomeComp(comp)}`, referencia: comp };
  }
  const ref = proximaComp(comp);
  const { descanso, uteis } = diasDoMes(ref);
  return {
    pct: Math.round((descanso / uteis) * 10000) / 10000,
    memoria: `Calendário de ${nomeComp(ref)}: ${descanso} dias de descanso ÷ ${uteis} dias úteis`,
    referencia: ref,
  };
}

export const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
