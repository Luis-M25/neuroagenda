const COLORS = [
  '#4f46e5', '#db2777', '#0891b2', '#ea580c', '#7c3aed',
  '#059669', '#ca8a04', '#dc2626', '#2563eb', '#9333ea',
];

export function hashColor(key: string): string {
  let hash = 0;
  for (let index = 0; index < key.length; index++) {
    hash = ((hash << 5) - hash) + key.charCodeAt(index);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}
