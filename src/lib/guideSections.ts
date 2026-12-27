interface GuideItem { title: string; id?: string; text: string; label: string; href: string }
export function guideSections(items: GuideItem[]) {
  return items.map((item, i) => ({ ...item, id: item.id ?? `section-${i + 1}` }));
}
