import { describe, expect, it } from 'vitest';
import { browseSources, groupApprovedWorks, isCommentaryWork, type ReadingWork } from '../src/domain/source-browser';

const works: ReadingWork[] = [
 { id: 'w1', title: 'Genesis', he_title: 'בראשית', paths: [['Tanakh', 'Torah']], category_order: 1 },
 { id: 'w2', title: 'Exodus', he_title: 'שמות', paths: [['Tanakh', 'Torah']], category_order: 2 },
 { id: 'w3', title: 'Joshua', he_title: 'יהושע', paths: [['Tanakh', 'Prophets']], category_order: 10 },
 { id: 'w4', title: 'Rashi on Genesis', he_title: 'רש"י על בראשית', paths: [['Tanakh', 'Rishonim on Tanakh', 'Rashi', 'Torah']], base_titles: ['Genesis'], category_order: 20 },
 { id: 'w5', title: 'Berakhot', he_title: 'ברכות', paths: [['Talmud', 'Bavli']], category_order: 30 },
];

describe('approved source browser and grid grouping', () => {
 it('identifies commentaries from base_titles or commentary category paths', () => {
  expect(isCommentaryWork(works[0])).toBe(false);
  expect(isCommentaryWork(works[3])).toBe(true);
  expect(isCommentaryWork({ id: 'w6', title: 'Custom', he_title: '', paths: [['Talmud', 'Commentary']] })).toBe(true);
 });

 it('groups only supplied approved works in canonical root and sub-category order', () => {
  const { roots, groups } = groupApprovedWorks(works, '', 'PRIMARY');
  expect(roots).toEqual(['Tanakh', 'Talmud']);
  expect(groups.map(g => g.title)).toEqual(['Torah', 'Prophets', 'Bavli']);
  expect(groups[0].works.map(w => w.title)).toEqual(['Genesis', 'Exodus']);
 });

 it('filters by root category and search query across English and Hebrew titles', () => {
  const talmudOnly = groupApprovedWorks(works, '', 'ALL', 'Talmud');
  expect(talmudOnly.groups).toHaveLength(1);
  expect(talmudOnly.groups[0].works.map(w => w.title)).toEqual(['Berakhot']);

  const hebrewSearch = groupApprovedWorks(works, 'שמות', 'ALL');
  expect(hebrewSearch.groups.flatMap(g => g.works).map(w => w.title)).toEqual(['Exodus']);
 });

 it('preserves tree browsing for the left library menu', () => {
  const rootBrowse = browseSources(works, [], '', 'PRIMARY');
  expect(rootBrowse.categories.map(c => c.title)).toEqual(['Tanakh', 'Talmud']);
 });
});

it('keeps alternate approved category paths available without inventing works',()=>{
 const shared:ReadingWork={id:'shared',title:'Shared fixture',he_title:'',paths:[['Midrash','Aggadah'],['Tanakh','Commentary']],base_titles:['Genesis']};
 const result=groupApprovedWorks([shared],'','ALL','Tanakh');
 expect(result.roots).toEqual(['Tanakh','Midrash']);expect(result.groups.flatMap(g=>g.works).map(w=>w.id)).toEqual(['shared']);
 expect(groupApprovedWorks([],'','ALL').groups).toEqual([]);
});
