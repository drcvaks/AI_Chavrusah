import type { SheetSummary } from './source-sheets';

export function recentSheets(sheets: SheetSummary[]): SheetSummary[] {
 return [...sheets].sort((a, b) => (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0) || a.id.localeCompare(b.id));
}
