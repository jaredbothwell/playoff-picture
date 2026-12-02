import type { ErrorComponentProps } from '@tanstack/react-router';
import text from '../ui/text.module.css';

export function Pending() {
  return <p className={`${text.muted} ${text.empty}`}>Loading league…</p>;
}

export function Failed({ error }: ErrorComponentProps) {
  const message = error instanceof Error ? error.message : String(error);
  return <p className={`${text.error} ${text.empty}`}>Couldn't load league: {message}</p>;
}
