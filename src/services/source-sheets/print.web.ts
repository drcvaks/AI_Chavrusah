// A separate same-origin print frame prints the sheet without app navigation.
// Remove its in-memory source document after the print dialog closes.
export async function printSourceSheet(html: string) {
 const frame = document.createElement('iframe');
 frame.title = 'Source sheet print preview';
 frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10000px;border:0';
 document.body.appendChild(frame);
 try {
  const doc = frame.contentDocument, target = frame.contentWindow;
  if (!doc || !target) throw new Error('Print preview could not be opened.');
  doc.open(); doc.write(html); doc.close();
  if (doc.fonts) await doc.fonts.ready;
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  target.focus(); target.print();
 } finally { frame.remove(); }
}
