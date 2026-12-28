import * as Print from 'expo-print';
export async function printSourceSheet(html: string) { await Print.printAsync({ html }); }
