import { requireSupabase } from '../../lib/supabase';
import { sheetPointers, type SheetEntry, type SheetSummary, type SourceSheet } from '../../domain/source-sheets';

function failure(error: { code?: string; message: string } | null) {
 if (error?.code === 'PT409') throw new Error('This sheet changed in another window. Your draft is here; reload the saved sheet before making further changes.');
 if (error) throw new Error(error.message);
}
export async function listSourceSheets(): Promise<SheetSummary[]> {
 const { data, error } = await requireSupabase().rpc('source_sheet_list'); failure(error); return data as unknown as SheetSummary[];
}
export async function openSourceSheet(id: string): Promise<SourceSheet> {
 const { data, error } = await requireSupabase().rpc('source_sheet_open', { p_id: id }); failure(error); return data as unknown as SourceSheet;
}
export async function saveSourceSheet(id: string | null, revision: number | null, title: string, introduction: string, entries: SheetEntry[]) {
 const { data, error } = await requireSupabase().rpc('source_sheet_save', { p_id: id!, p_revision: revision!, p_title: title.trim(), p_introduction: introduction, p_entries: sheetPointers(entries).map(entry => ({ ...entry })) });
 failure(error); return data as unknown as { id: string; revision: number };
}
