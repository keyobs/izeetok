export const formatDate = (isoDate: string): string => isoDate.split('-').reverse().join('/');

export const formatDecimal = (value: number, digits: number): string =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const formatCount = (count: number, noun: string): string => `${count} ${noun}${count > 1 ? 's' : ''}`;
