import { describe, expect, it } from 'vitest';
import { adjacentSection, containingSection, filterSections, MAX_READING_PAGES, MAX_READING_TABS, referenceWithin, sectionContainsReference } from '../src/domain/reading-navigation';
import { parseWorkspace, serializeWorkspace, type ReadingTab } from '../src/domain/reader';
import type { ContentSection } from '../src/domain/library';

const leaf = (reference: string): ContentSection => ({ reference, label: reference, sample: reference + ':1', segments: 3, children: [] });
const tree: ContentSection[] = [{ ...leaf('Rashi on Genesis 1'), children: [leaf('Rashi on Genesis 1:1'), leaf('Rashi on Genesis 1:2')] }, { ...leaf('Rashi on Genesis 2'), children: [leaf('Rashi on Genesis 2:1')] }];
const id = (n: number) => `10000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const tab: ReadingTab = { id: id(1), workId: id(2), title: 'Fixture', reference: 'Fixture 1', hebrew: null, english: null, hitIds: [id(3)], scrollY: 250 };
describe('chapter and passage navigation', () => {
 it('keeps commentary chapter groups with their provider verse sections', () => { expect(filterSections(tree, '')).toBe(tree); expect(tree.map(c => c.children.length)).toEqual([2, 1]); });
 it('finds the bottom-level section for an exact commentary passage', () => { expect(containingSection(tree, 'Rashi on Genesis 1:2:3')?.reference).toBe('Rashi on Genesis 1:2'); });
 it('loads a complete primary chapter around a selected verse', () => { expect(containingSection([leaf('Genesis 1')], 'Genesis 1:20')?.reference).toBe('Genesis 1'); });
 it('keeps Talmud side addressing without renumbering it', () => { expect(containingSection([leaf('Berakhot 2a'), leaf('Berakhot 2b')], 'Berakhot 2b:4')?.reference).toBe('Berakhot 2b'); });
 it('does not confuse chapter 1 with 10 or a different work', () => { expect(containingSection([leaf('Genesis 1')], 'Genesis 10:1')).toBeNull(); expect(containingSection(tree, 'Genesis 1:1')).toBeNull(); expect(referenceWithin('Genesis 10:1', 'Genesis 1')).toBe(false); });
 it('filters a distant verse while retaining its chapter ancestor', () => { const filtered = filterSections(tree, 'Genesis 2:1'); expect(filtered).toHaveLength(1); expect(filtered[0].reference).toBe('Rashi on Genesis 2'); expect(filtered[0].children.map(c => c.reference)).toEqual(['Rashi on Genesis 2:1']); });
 it('searching a chapter keeps all of its children in original order', () => { expect(filterSections(tree, 'Genesis 1')[0].children.map(c => c.reference)).toEqual(['Rashi on Genesis 1:1', 'Rashi on Genesis 1:2']); });
 it('allows ten independent tabs and restores their reading positions', () => { const tabs = Array.from({ length: 12 }, (_, n) => ({ ...tab, id: id(n + 10), scrollY: n * 100 })); const restored = parseWorkspace(serializeWorkspace({ tabs, activeId: id(19) })); expect(MAX_READING_TABS).toBe(10); expect(restored.tabs).toHaveLength(10); expect(restored.activeId).toBe(id(19)); expect(restored.tabs[9].scrollY).toBe(900); });
 it('rejects duplicate tab identities rather than rendering ambiguous tabs', () => { expect(parseWorkspace(JSON.stringify({ tabs: [tab, tab] })).tabs).toHaveLength(1); });
 it('persists bounded section pointers and exact reading place without text', () => { const pages = Array.from({ length: MAX_READING_PAGES }, (_, n) => ({ reference: `Fixture ${n + 1}`, hitIds: [id(n + 100)], retrieved_text: 'PRIVATE QUOTE' })); const raw = serializeWorkspace({ tabs: [{ ...tab, pages, positionRef: 'Fixture 4:7' }], activeId: tab.id }); expect(raw).not.toContain('PRIVATE QUOTE'); const restored = parseWorkspace(raw).tabs[0]; expect(restored.pages).toHaveLength(MAX_READING_PAGES); expect(restored.positionRef).toBe('Fixture 4:7'); });
 it('ignores forged or oversized saved page lists and retains the legacy tab', () => { expect(parseWorkspace(JSON.stringify({ tabs: [{ ...tab, pages: [{ reference: 'Fixture 1', hitIds: ['forged'] }] }] })).tabs[0].pages).toBeUndefined(); expect(parseWorkspace(JSON.stringify({ tabs: [{ ...tab, pages: Array(9).fill({ reference: 'Fixture 1', hitIds: [id(3)] }) }] })).tabs[0].pages).toBeUndefined(); });
 it('continues across commentary gaps using actual provider sections', () => { const sparse = [leaf('Rashi on Genesis 2:9'), leaf('Rashi on Genesis 2:11')]; expect(adjacentSection(sparse, 'Rashi on Genesis 2:9:1', 1)).toBe('Rashi on Genesis 2:11'); expect(adjacentSection(sparse, 'Rashi on Genesis 2:11', -1)).toBe('Rashi on Genesis 2:9'); });
 it('distinguishes book boundaries from unavailable navigation metadata', () => { expect(adjacentSection(tree, 'Rashi on Genesis 1:1', -1)).toBeNull(); expect(adjacentSection(tree, 'Rashi on Genesis 2:1', 1)).toBeNull(); expect(adjacentSection(tree, 'Unknown 1', 1)).toBeUndefined(); });
});

describe('large and nested catalog selection',()=>{
 it('keeps long Talmud side lists in supplied order, including later dapim',()=>{
  const sides=Array.from({length:130},(_,i)=>leaf(`Fixture Talmud ${2+Math.floor(i/2)}${i%2?'b':'a'}`));
  expect(filterSections(sides,'')).toBe(sides);expect(filterSections(sides,'Fixture Talmud 66b').map(n=>n.reference)).toEqual(['Fixture Talmud 66b']);
 });
 it('retains all children in a large commentary chapter and its actual gaps',()=>{
  const children=Array.from({length:100},(_,i)=>leaf(`Fixture Commentary 1:${i*2+1}`));const parent={...leaf('Fixture Commentary 1'),children};
  expect(filterSections([parent],'Fixture Commentary 1')[0].children).toHaveLength(100);
  expect(filterSections([parent],'Fixture Commentary 1:199')[0].children.map(n=>n.reference)).toEqual(['Fixture Commentary 1:199']);
 });
 it('retains the ancestry of deeply nested complex-work sections',()=>{
  const deep={...leaf('Complex Fixture, Part One'),children:[{...leaf('Complex Fixture, Part One, Gate'),children:[leaf('Complex Fixture, Part One, Gate 75')]}]};
  const result=filterSections([deep],'Gate 75');expect(result[0].children[0].children[0].reference).toBe('Complex Fixture, Part One, Gate 75');
 });
});

it('finds the current choice through actual complex-work ancestry',()=>{
 const parent={...leaf('Fixture, Part One'),children:[leaf('Fixture, Part One, Gate 75')]};
 expect(sectionContainsReference(parent,'Fixture, Part One, Gate 75:2')).toBe(true);
 expect(sectionContainsReference(parent,'Fixture, Part One, Gate 750:2')).toBe(false);
});
