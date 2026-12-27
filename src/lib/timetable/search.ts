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

export function createSearch(courses: Offering[]) {
  const index = courses.map((course) => {
    const name = normalize(course.name);
    const code = normalize(course.code);
    return {
      course,
      keys: [name, initials(name), code, ...course.sections.map((section) => `${code}-${normalize(section.name)}`)],
      departments: course.departments.map((department) => normalize(department)),
    };
  });

  return (query: string, department: string) => {
    const pattern = normalize(query);
    const departmentPattern = normalize(department);
    if (!pattern && !departmentPattern) return courses;

    const matches: Offering[] = [];
    for (const entry of index) {
      if (pattern && !entry.keys.some(key => key.includes(pattern))) continue;
      if (departmentPattern && !entry.departments.some(name => name.includes(departmentPattern))) continue;
      matches.push(entry.course);
    }
    return matches;
  };
}
