function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().trim();
}

export function queryTerms(value: string) {
  const text = normalize(value);
  return text ? text.split(/\s+/u) : [];
}

// Keep field boundaries so words cannot straddle the title and its summary.
export function indexUpdate(fields: string[]) {
  return fields.map(field => normalize(field).replace(/\s+/gu, '')).join(' ');
}

export function matchesUpdate(index: string, terms: readonly string[]) {
  return terms.every(term => index.includes(term));
}
