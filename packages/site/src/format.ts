import type { LigneCourse } from '@batchcooking/engine';

export function duree(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export const horloge = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;

const nombre = (n: number, decimales = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: decimales });

export function quantite(q: number, unite: LigneCourse['unite']): string {
  if (unite === 'piece') return nombre(q, 0);
  if (q < 1) return 'une pincée';
  if (unite === 'ml') return q >= 1000 ? `${nombre(q / 1000)} L` : `${nombre(q, 0)} ml`;
  return q >= 1000 ? `${nombre(q / 1000)} kg` : `${nombre(q, 0)} g`;
}

/** Quantité d'un ingrédient dans une recette (grammes nets). */
export function grammes(g: number): string {
  if (g < 1) return 'une pincée';
  if (g < 10) return `${nombre(g)} g`;
  return g >= 1000 ? `${nombre(g / 1000)} kg` : `${nombre(Math.round(g / 5) * 5, 0)} g`;
}

const fmtJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export function dansJours(n: number, depuis = new Date()): Date {
  const d = new Date(depuis);
  d.setDate(d.getDate() + n);
  return d;
}

export function dansMois(n: number, depuis = new Date()): Date {
  const d = new Date(depuis);
  d.setMonth(d.getMonth() + n);
  return d;
}

export const jour = (d: Date) => fmtJour.format(d);
export const date = (d: Date) => fmtDate.format(d);

export const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
