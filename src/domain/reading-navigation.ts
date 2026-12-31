import { readableSections, type ContentSection } from './library';

export const MAX_READING_TABS = 10;
export const MAX_READING_PAGES = 8;
export function containingSection(contents: ContentSection[], reference: string): ContentSection | null {
 let best: ContentSection | null = null;
 function walk(nodes: ContentSection[]) {
  for (const node of nodes) {
   if (reference === node.reference || reference.startsWith(node.reference + ':') || reference.startsWith(node.reference + ' ')) {
    if (!best || node.reference.length > best.reference.length) best = node;
    walk(node.children);
   }
  }
 }
 walk(contents); return best;
}
export function filterSections(contents: ContentSection[], query: string): ContentSection[] {
 const needle = query.trim().toLocaleLowerCase();
 if (!needle) return contents;
 return contents.flatMap(node => {
  if ((node.reference + ' ' + node.label).toLocaleLowerCase().includes(needle)) return [node];
  const children = filterSections(node.children, query);
  return children.length ? [{ ...node, children }] : [];
 });
}
export function referenceWithin(reference: string, section: string) { return reference === section || reference.startsWith(section + ':'); }
// Complex catalog nodes do not always share a simple textual prefix with
// their descendants. Follow the supplied tree when locating the selection.
export function sectionContainsReference(section: Pick<ContentSection, 'reference' | 'children'>, reference: string): boolean {
 return referenceWithin(reference, section.reference) || section.children.some(child=>sectionContainsReference(child,reference));
}
// undefined means the catalog cannot locate this section; null is an actual
// book boundary. Never manufacture verse numbers across commentary gaps.
export function adjacentSection(contents: ContentSection[], reference: string, direction: -1 | 1): string | null | undefined {
 const current = containingSection(contents, reference), sections = readableSections(contents);
 const index = sections.findIndex(section => section.reference === current?.reference);
 return index < 0 ? undefined : sections[index + direction]?.reference ?? null;
}
