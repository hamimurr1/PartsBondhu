import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const t = (lang, enText, bnText) => {
  return lang === 'bn' ? (bnText || enText) : enText;
};
