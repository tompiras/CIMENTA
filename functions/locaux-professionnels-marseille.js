// CIMENTA CONSTRUCTION — page Locaux professionnels : la section « Réalisations » se remplit toute seule.
// Source unique : le bloc <script id="rv-data"> de la page d'accueil. Tout chantier dont la ligne
// « m » commence par « Professionnel » y apparaît, dans le même ordre, avec sa première photo.
// Si quelque chose échoue, la page part telle quelle (version écrite dans le HTML).

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function proProjects(indexHtml) {
  const m = indexHtml.match(/<script type="application\/json" id="rv-data">([\s\S]*?)<\/script>/);
  if (!m) return [];
  return JSON.parse(m[1]).filter((p) => /^Professionnel\b/.test(p.m || '') && Array.isArray(p.o) && p.o.length);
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

export async function onRequestGet({ request, env, next }) {
  const page = await next();
  try {
    const idx = await env.ASSETS.fetch(new URL('/', request.url));
    const list = proProjects(await idx.text());
    if (!list.length) return page;
    return new HTMLRewriter()
      .on('#realisations-pro .pg-apts', { element(el) { el.setAttribute('class', gridClass(list.length)); el.setInnerContent(renderCards(list), { html: true }); } })
      .on('#realisations-pro .pg-cap', { element(el) { el.remove(); } })
      .transform(page);
  } catch (e) {
    return page;
  }
}
