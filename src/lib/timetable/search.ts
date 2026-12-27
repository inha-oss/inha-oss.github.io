import type { Offering } from './catalog';

const WHITESPACE = /\s/gu;
const SYLLABLE_START = 0xac00;
const SYLLABLE_COUNT = 11172;
const SYLLABLES_PER_INITIAL = 588;
const CHOSEONG_START = 0x1100;

const normalize = (text: string): string =>
  text.normalize('NFKC').toLowerCase().replace(WHITESPACE, '');

const initials = (text: string): string =>
  Array.from(text, (char) => {
    const offset = (char.codePointAt(0) ?? 0) - SYLLABLE_START;
    return offset >= 0 && offset < SYLLABLE_COUNT
      ? String.fromCodePoint(CHOSEONG_START + Math.floor(offset / SYLLABLES_PER_INITIAL))
      : char;
  }).join('');

export interface Match {
  course: Offering;
  sections: Offering['sections'];
}

export function createSearch(courses: Offering[]) {
  const index = courses.map((course) => {
    const name = normalize(course.name);
    const code = normalize(course.code);
    return {
      course,
      keys: [name, initials(name), code],
      sections: course.sections.map(section => ({
        section,
        key: `${code}-${normalize(section.name)}`,
        listings: section.listings.map(listing => ({
          listing,
          departments: listing.departments.map(normalize),
        })),
      })),
    };
  });

  const all = courses.map(course => ({course, sections:course.sections}));
  return (query: string, department: string, category = ''): Match[] => {
    const pattern = normalize(query);
    const dept = normalize(department);
    if (!pattern && !dept && !category) return all;

    const matches: Match[] = [];
    for (const {course, keys, sections} of index) {
      const courseMatch = !pattern || keys.some(key => key.includes(pattern));
      if (courseMatch && !dept && !category) {
        matches.push({course,sections:course.sections});
        continue;
      }
      let kept: Offering['sections'] | undefined;
      for (const {section, key, listings} of sections) {
        if (!courseMatch && !key.includes(pattern)) continue;
        const matched = listings.filter(({listing,departments}) =>
          (!dept || departments.some(name => name.includes(dept))) &&
          (!category || listing.categories.includes(category)));
        if (!matched.length) continue;
        (kept ??= []).push(matched.length === listings.length ? section :
          {...section,listings:matched.map(m => m.listing)});
      }
      if (kept) matches.push({course,sections:kept});
    }
    return matches;
  };
}
