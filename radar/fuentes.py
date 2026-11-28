"""Catálogo de fuentes de Radar Global.

Cada fuente declara de dónde se leen las notas (RSS, API o sitemap) y los
metadatos del medio. Mezclamos medios de varias regiones a propósito, para no
ver el mundo solo desde EE. UU. y Europa.

Campos:
- medio: nombre corto que aparece en la app.
- pais_medio: ISO-3 del país sede del medio.
- region_medio: región del medio (para comparar miradas).
- idioma: "es" o "en".
- rss: lista de URLs de RSS de la sección internacional.
- sitemaps: cómo leer el histórico desde los sitemaps oficiales (los que el
  propio robots.txt del medio publica para rastreadores). Solo se usan para
  saber URL + fecha; el título se reconstruye del "slug" de la URL.
- patron_url: expresión regular; solo se guardan URLs de secciones
  internacionales.
- activo_local: False si el robots.txt bloquea a agentes como "Claude-Code"
  (ver README). El recolector de GitHub Actions usa RADAR_AGENTES_EXTRA="" y
  sí puede leerlas si el equipo lo decide.
"""

FUENTES = {
    "bbc_mundo": dict(
        medio="BBC Mundo", pais_medio="GBR", region_medio="Europa", idioma="es",
        rss=["https://feeds.bbci.co.uk/mundo/rss.xml"],
    ),
    "el_pais": dict(
        medio="El País", pais_medio="ESP", region_medio="Europa", idioma="es",
        rss=["https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/internacional/portada"],
    ),
    "dw_es": dict(
        medio="DW Español", pais_medio="DEU", region_medio="Europa", idioma="es",
        rss=["https://rss.dw.com/rdf/rss-sp-all"],
        sitemaps=dict(tipo="dw", url="https://www.dw.com/es/article-sitemap.xml"),
        patron_url=r"dw\.com/es/",
    ),
    "france24_es": dict(
        medio="France 24 Español", pais_medio="FRA", region_medio="Europa", idioma="es",
        rss=["https://www.france24.com/es/rss"],
        sitemaps=dict(tipo="mensual", url="https://www.france24.com/sitemaps/es/{yyyy}/contents_{yyyy}{mm}.xml"),
        patron_url=r"france24\.com/es/(am%C3%A9rica-latina|europa|medio-oriente|asia-pac%C3%ADfico|%C3%A1frica|ee-uu-canad%C3%A1|minuto-a-minuto|mundo)",
    ),
    "al_jazeera": dict(
        medio="Al Jazeera", pais_medio="QAT", region_medio="Oriente Medio", idioma="en",
        rss=["https://www.aljazeera.com/xml/rss/all.xml"],
        sitemaps=dict(tipo="mensual", url="https://www.aljazeera.com/sitemaps/article-archive/{yyyy}/{mm}.xml"),
        patron_url=r"aljazeera\.com/news/\d{4}/",
    ),
    "the_hindu": dict(
        medio="The Hindu", pais_medio="IND", region_medio="Asia", idioma="en",
        rss=["https://www.thehindu.com/news/international/feeder/default.rss"],
    ),
    "scmp": dict(
        medio="South China Morning Post", pais_medio="HKG", region_medio="Asia", idioma="en",
        rss=["https://www.scmp.com/rss/91/feed", "https://www.scmp.com/rss/4/feed"],
        sitemaps=dict(tipo="scmp", url="https://www.scmp.com/sitemap/archives/articles/{yyyy}_{mon}.xml",
                      reciente="https://www.scmp.com/sitemap/articles.xml"),
        patron_url=r"scmp\.com/news/(world|china|asia)/",
    ),
    "africanews": dict(
        medio="Africanews", pais_medio="COG", region_medio="África", idioma="en",
        rss=["https://www.africanews.com/feed/rss"],
    ),
    "infobae": dict(
        medio="Infobae", pais_medio="ARG", region_medio="América Latina", idioma="es",
        rss=["https://www.infobae.com/arc/outboundfeeds/rss/category/america/"],
        sitemaps=dict(tipo="diario", url="https://www.infobae.com/arc/outboundfeeds/sitemap2/{yyyy}-{mm}-{dd}/"),
        patron_url=r"infobae\.com/america/(mundo|america-latina|medio-ambiente)/",
    ),
    "nyt": dict(
        medio="The New York Times", pais_medio="USA", region_medio="América del Norte", idioma="en",
        rss=["https://rss.nytimes.com/services/xml/rss/nyt/World.xml"],
        sitemaps=dict(tipo="mensual", url="https://www.nytimes.com/sitemaps/new/sitemap-{yyyy}-{mm}.xml.gz"),
        patron_url=r"nytimes\.com/\d{4}/\d{2}/\d{2}/world/",
        api="nyt",  # solo si existe NYT_API_KEY
    ),
    "guardian": dict(
        medio="The Guardian", pais_medio="GBR", region_medio="Europa", idioma="en",
        rss=["https://www.theguardian.com/world/rss"],
        api="guardian",  # API solo si existe GUARDIAN_API_KEY (la clave "test" ya no funciona)
    ),
}

# Dominios para GDELT (respaldo para medios sin histórico en sitemaps).
GDELT_DOMINIOS = {
    "bbc_mundo": "domain:bbc.com sourcelang:spanish",
    "el_pais": "domainis:elpais.com",
    "the_hindu": "domain:thehindu.com",
    "africanews": "domain:africanews.com",
    "scmp": "domain:scmp.com",
}
