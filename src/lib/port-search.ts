import { useEffect, useState } from "preact/hooks";

// The ports page's name search, shared by its two tables: the box is in the
// main table's filters, and the supply ports' table below follows it. Both
// islands load this one module, so they see the same value.

let query = "";
const listeners = new Set<(query: string) => void>();

export function setPortSearch(next: string): void {
  query = next;
  for (const listener of listeners) listener(next);
}

export function usePortSearch(): string {
  const [value, setValue] = useState(query);
  useEffect(() => {
    listeners.add(setValue);
    setValue(query);
    return () => void listeners.delete(setValue);
  }, []);
  return value;
}

// Lower case without accents, so "sao" finds São Jorge.
const folded = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Whether a port's name matches the search. */
export const matchesSearch = (name: string, search: string) =>
  folded(name).includes(folded(search.trim()));
