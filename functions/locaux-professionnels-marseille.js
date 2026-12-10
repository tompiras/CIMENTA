// CIMENTA CONSTRUCTION — pages services : la section « Réalisations » se remplit toute seule.
// Source unique : le bloc <script id="rv-data"> de la page d'accueil (même ordre, première photo de chaque chantier).
// - Locaux professionnels : tout chantier dont la ligne « m » commence par « Professionnel ».
// - Rénovation d'appartement : chantiers « Particulier » dont le titre commence par « Appartement ».
// Si quelque chose échoue, la page part telle quelle (version écrite dans le HTML).

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const FILTERS = {
  pro: (p) => /^Professionnel\b/.test(p.m || ''),
  appart: (p) => /^Particulier\b/.test(p.m || '') && /^Appartement\b/.test(p.t || ''),
};

export function pickProjects(indexHtml, filter) {
  const m = indexHtml.match(/<script type="application\/json" id="rv-data">([\s\S]*?)<\/script>/);
  if (!m) return [];
  return JSON.parse(m[1]).filter((p) => filter(p) && Array.isArray(p.o) && p.o.length);
}

export function renderCards(list) {
  return list.map((p) => {
    const meta = p.m.split(' · ').slice(1);
    const lieu = meta[0] || '';
    const img = `/assets/realisations/${p.s}-${p.o[0]}-1000.webp`;
    return `<a class="pg-apt" href="/#rx-${esc(p.s)}"><figure><img src="${img}" alt="${esc(p.t + (lieu ? ', ' + lieu : ''))}" width="1000" height="667" loading="lazy" decoding="async"></figure><h3>${esc(p.t)}</h3><p>${esc(meta.join(' · '))}</p></a>`;
  }).join('');
}

export const gridClass = (n) => `mgrid ${n % 2 === 0 && n % 3 !== 0 ? 'c2' : 'c3'} pg-apts pg-auto`;

export function autoFill(sectionId, filter) {
  return async ({ request, env, next }) => {
    const page = await next();
    try {
      const idx = await env.ASSETS.fetch(new URL('/', request.url));
      const list = pickProjects(await idx.text(), filter);
      if (!list.length) return page;
      return new HTMLRewriter()
        .on(`#${sectionId} .pg-apts`, { element(el) { el.setAttribute('class', gridClass(list.length)); el.setInnerContent(renderCards(list), { html: true }); } })
        .on(`#${sectionId} .pg-cap`, { element(el) { el.remove(); } })
        .transform(page);
    } catch (e) {
      return page;
    }
  };
}

export const onRequestGet = autoFill('realisations-pro', FILTERS.pro);
