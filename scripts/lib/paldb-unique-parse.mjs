/** 从 paldb Breeding Farm 页面解析特殊配种 */

export function extractLinks(cellHtml) {
  const links = [];
  const re = /href="([^"]+)"[^>]*>(?:<img[^>]*\/?>)?([^<]+)<\/a>/g;
  let m;
  while ((m = re.exec(cellHtml)) !== null) {
    const slug = m[1].replace(/^\//, '').split('?')[0];
    links.push({ slug, nameEn: m[2].trim() });
  }
  return links;
}

export function parseBreedUniqueTable(html) {
  const section = html.match(/id="BreedUnique"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
  if (!section) return [];

  const combos = [];
  const trRe = /<tr>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = trRe.exec(section[1])) !== null) {
    const cells = [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1]);
    if (cells.length < 2) continue;
    const parents = extractLinks(cells[0]);
    const children = extractLinks(cells[1]);
    if (parents.length === 2 && parents[0].slug !== parents[1].slug && children[0]) {
      combos.push({
        type: 'unique',
        parentANameEn: parents[0].nameEn,
        parentBNameEn: parents[1].nameEn,
        childNameEn: children[0].nameEn,
      });
    } else if (
      (parents.length === 1 || (parents.length === 2 && parents[0].slug === parents[1].slug)) &&
      children[0]
    ) {
      combos.push({
        type: 'same_species',
        parentANameEn: parents[0].nameEn,
        parentBNameEn: parents[0].nameEn,
        childNameEn: children[0].nameEn,
      });
    }
  }
  return combos;
}

/** 1.0 新增、仅在 Unique Combo 列表中的条目（逐 li 解析，避免跨行误匹配） */
export function parseUniqueComboList(html) {
  const combos = [];
  const liRe = /<li>([\s\S]*?)<\/li>/g;
  const comboRe =
    /href="([^"]+)"[^>]*>(?:<img[^>]*\/?>)?([^<]+)<\/a>\+<a[^>]*href="([^"]+)"[^>]*>(?:<img[^>]*\/?>)?([^<]+)<\/a>=<a[^>]*href="([^"]+)"[^>]*>(?:<img[^>]*\/?>)?([^<]+)<\/a>/;
  let li;
  while ((li = liRe.exec(html)) !== null) {
    const m = comboRe.exec(li[1]);
    if (!m) continue;

    const parentA = {
      slug: m[1].replace(/^\//, '').split('?')[0],
      nameEn: m[2].trim(),
    };
    const parentB = {
      slug: m[3].replace(/^\//, '').split('?')[0],
      nameEn: m[4].trim(),
    };
    const child = {
      slug: m[5].replace(/^\//, '').split('?')[0],
      nameEn: m[6].trim(),
    };

    if (parentA.slug === parentB.slug) {
      combos.push({
        type: 'same_species',
        parentANameEn: parentA.nameEn,
        parentBNameEn: parentB.nameEn,
        childNameEn: child.nameEn,
      });
    } else {
      combos.push({
        type: 'unique',
        parentANameEn: parentA.nameEn,
        parentBNameEn: parentB.nameEn,
        childNameEn: child.nameEn,
      });
    }
  }
  return combos;
}

export function mergeUniqueCombos(...lists) {
  const merged = [];
  const seen = new Set();
  for (const list of lists) {
    for (const c of list) {
      const key = `${c.type}|${c.parentANameEn}|${c.parentBNameEn}|${c.childNameEn}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(c);
    }
  }
  return merged;
}
