# 🧭 Radar Global

**Noticias de política internacional de periódicos de distintas regiones, organizadas por problema global y por país, con resumen y mapa, para que estudiantes de Estudios Globales y Ciencia Política lleguen a clase informados.**

Proyecto del Semillero de Estudios Globales. Además de la herramienta, el repositorio responde tres preguntas de investigación. Ver [`hallazgos.md`](hallazgos.md) y [`analisis_radar.ipynb`](analisis_radar.ipynb).

| | |
|---|---|
| Datos actuales | 10.069 notas únicas de 10 medios · 3/10/2026 – 28/11/2026 |
| Acierto de la clasificación por tema | 79% en 100 notas de prueba etiquetadas a mano |
| **Demo en vivo** | **https://dgabyjimeneza-star.github.io/radar-global/** (pública, sin inicio de sesión) |
| Panel de análisis | Streamlit (ver [Publicar la app](#publicar-la-app)) |

---

## La web (demo pública)

La carpeta `web/` es un sitio estático (HTML, CSS y JavaScript, sin servidor) que GitHub Pages publica gratis. Cada 6 horas el recolector actualiza los datos y el sitio se vuelve a publicar solo (`.github/workflows/pages.yml`).

- **Todo tiene enlace propio:** `#/historia/<id>`, `#/pais/<ISO3>`, `#/tema/<id>`, `#/briefing`, `#/juega`. Se pueden compartir y abren directo.
- **Modo claro/oscuro y español/inglés, con titulares traducidos.** Cada titular y resumen se traduce al idioma elegido con los modelos abiertos Helsinki-NLP opus-mt (`radar/traduccion.py`, caché en `data/traducciones.parquet`); al comparar medios se ve también el original.
- **El mapa primero:** mapa grande al abrir la página, con filtros combinables de periodo, tema, región y país. Al elegir una región la cámara se acerca; al tocar un país aparece su ficha (notas, tema principal, página y briefing). En "Lo que no vemos", cada región del gráfico se puede tocar para ver sus historias más cubiertas.
- **Aprende jugando:** eliges un tema y respondes 10 preguntas generadas con las noticias reales (de qué país habla un titular, qué medio lo publicó, qué historia contaron más periódicos, en qué región pasa, verdadero o falso…). Después de cada respuesta se explica la historia y se enlaza. Cada ronda es distinta. También está "Compara dos países".
- **Briefing descargable** para llegar a clase.
- **Búsqueda por significado** dentro del navegador: el modelo MiniLM multilingüe se descarga la primera vez (~120 MB) y compara tu frase con los vectores de las notas.
- **Diseño:** "atlas editorial". Gloock para titulares, Schibsted Grotesk para la interfaz, IBM Plex Mono para los datos; papel y tinta con un solo acento verde esmeralda (`#0F7B5F` / `#3DD6A3`), grilla de 8 px, radios de 0 y 4 px.

**Publicación:** el workflow "Publicar web (GitHub Pages)" exporta los datos y sube la carpeta `web/` a la rama `gh-pages`, que GitHub sirve gratis (el repositorio debe ser público). Si la página no aparece, revisa en *Settings → Pages* (https://github.com/dgabyjimeneza-star/radar-global/settings/pages) que la fuente sea *Deploy from a branch → gh-pages → / (root)*.

**Verla en tu computador:**

```bash
python exportar_web.py && python -m http.server 8000 --directory web
```

y abre http://localhost:8000.

## Qué hace

```
 Fuentes (RSS + sitemaps + APIs) → recolectar.py (cada 6 h) → procesar.py (NLP) → data/*.parquet → app.py (Streamlit)
                                                                                         ↓
                                                         enviar_resumen.py: webhook diario al canal del curso
```

La app (`streamlit run app.py`) tiene:
- **Filtros:** problema global, región, país, medio, fechas.
- **Historias:** tarjetas con resumen de 2–3 frases, medios que la cubrieron y enlaces a los originales.
- **Mapa** coroplético: haz clic en un país y verás sus historias.
- **Búsqueda por significado:** "tensiones comerciales entre China y EE. UU." encuentra notas aunque no usen esas palabras, en español o inglés.
- **Comparar medios:** titulares lado a lado, más el peso que le da cada medio a cada tema.
- **Termómetro** semanal por tema.
- **Briefing para clase** descargable en .md.
- **Mapa temático** (K-means + c-TF-IDF + UMAP).

## Las herramientas del semestre, y dónde aparecen

| Lo que aprendimos | Dónde aparece |
|---|---|
| **APIs** | `radar/recolectores.py`: The Guardian Open Platform y NYT Top Stories (si hay clave), GDELT DOC 2.0, Banco Mundial (población, en el cuaderno) |
| **Web scraping** | Lectura de RSS (`feedparser`) y de *sitemaps* XML oficiales para el histórico. Respeta robots.txt con su propio User-Agent, va a 1 petición/s por sitio y no descarga el cuerpo de las notas (`radar/http.py`) |
| **Webhooks y automatización** | `enviar_resumen.py` (Discord, Slack, Telegram, con suscripciones por tema o país) y `.github/workflows/` (recolección cada 6 h, resumen diario, mapa temático semanal) |
| **Limpieza y tokenización** | `radar/limpieza.py`: URLs normalizadas, HTML fuera, titulares reconstruidos de la URL, normalización sin tildes. Duplicados por URL y casi-duplicados por embeddings (≥0,95, mismo medio, ±2 días) |
| **spaCy (entidades)** | `procesar.py` + `radar/paises.py`: `es_core_news_md` / `en_core_web_md` para personas, organizaciones y lugares. Además desambiguan palabras dudosas ("Georgia", "Jordan", "Chad") y se combinan con un diccionario español/inglés → ISO-3 (pycountry + gentilicios + capitales + líderes) |
| **Embeddings** | `radar/nlp.py`: clasificación por problema global (Qwen3-Embedding-0.6B), historias (agrupamiento en línea con ventana de 3 días), resumen extractivo y búsqueda semántica (MiniLM multilingüe) |
| **Mapa temático (K-means, c-TF-IDF, UMAP)** | `mapa_tematico.py` y la pestaña "Mapa temático" |
| **Termómetro de conceptos** | Pestaña "Termómetro" y sección 5 del cuaderno: % semanal de notas por tema |
| **Visualización (Plotly)** | Mapa del mundo, barras, líneas y matriz medio × tema en la app; figuras del reel en `figuras/` |

## Cómo correrlo

```bash
python -m venv .venv
```

```bash
source .venv/bin/activate
```

```bash
pip install -r requirements-pipeline.txt
```

```bash
python -m spacy download es_core_news_md && python -m spacy download en_core_web_md
```

```bash
python recolectar.py
```

```bash
python procesar.py
```

```bash
streamlit run app.py
```

El repositorio ya trae los datos procesados en `data/`. Para ver la app basta con `pip install -r requirements.txt` y `streamlit run app.py`.

Otros comandos:

| Comando | Qué hace |
|---|---|
| `python recolectar.py --historico 2026-10-03 2026-11-28` | Rellena el histórico desde los sitemaps |
| `python recolectar.py --gdelt 2026-10-03 2026-11-28 --solo bbc_mundo,el_pais` | Intenta el respaldo de GDELT |
| `python procesar.py --todo` | Reprocesa todo (p. ej. tras cambiar el diccionario de países) |
| `python mapa_tematico.py --k 30` | Recalcula el mapa temático |
| `python enviar_resumen.py --probar` | Muestra el mensaje del webhook sin enviarlo |
| `python -m radar.db` | Exporta todo a `data/radar.db` (SQLite) para consultar con SQL |
| `jupyter nbconvert --to notebook --execute --inplace analisis_radar.ipynb` | Rehace el análisis y las figuras |

Variables de entorno opcionales: `GUARDIAN_API_KEY`, `NYT_API_KEY`, `DISCORD_WEBHOOK_URL`, `SLACK_WEBHOOK_URL`, `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`, `RADAR_APP_URL`, `RADAR_AGENTES_EXTRA` (ver robots.txt abajo).

## Fuentes

| Medio | País | Idioma | Cómo se lee | Histórico |
|---|---|---|---|---|
| The New York Times | EE. UU. | en | RSS World + sitemap mensual (`/world/`); API si hay `NYT_API_KEY` | ✅ 8 semanas |
| Al Jazeera | Catar | en | RSS + sitemap mensual (`/news/`) | ✅ |
| DW Español | Alemania | es | RSS + sitemap de artículos | ✅ (fecha = última modificación) |
| Infobae | Argentina | es | RSS América + sitemap diario (`/america/mundo`, `/america-latina`, `/medio-ambiente`) | ✅ |
| South China Morning Post | Hong Kong | en | RSS World/China + sitemap (`/news/world|china|asia`) | ✅ (octubre + recientes) |
| BBC Mundo | R. Unido | es | RSS | solo en vivo |
| El País | España | es | RSS Internacional | solo en vivo |
| The Guardian | R. Unido | en | RSS World; API si hay `GUARDIAN_API_KEY` | solo en vivo |
| The Hindu | India | en | RSS International | solo en vivo |
| Africanews | Congo | en | RSS | solo en vivo |
| France 24 Español | Francia | es | RSS + sitemap mensual | ⚠️ no recolectado (ver abajo) |
| Euronews | Francia | es | RSS | en vivo desde el 28/11/2026 |
| Dawn | Pakistán | en | RSS World | en vivo desde el 28/11/2026 |

**Dos periódicos nuevos por semana.** `radar/fuentes.py` tiene una cola con fecha de alta (`alta=`): el recolector solo lee las fuentes cuya fecha ya pasó, así que entran solas. Próximas: Daily Maverick (Sudáfrica) y The Japan Times (7/12), Middle East Eye y El Tiempo (Colombia) (14/12), La Jornada (México) y NPR (21/12), Premium Times (Nigeria) y Clarín (28/12), MercoPress y France 24 en inglés (4/1), RFI Español (11/1). Todas tienen RSS público y su robots.txt lo permite (France 24 y RFI solo desde GitHub Actions). Para sumar otra basta con agregar una entrada con `alta=` en la fecha que toque.

El histórico de los 5 medios con sitemap va desde el 1 de agosto de 2026. El análisis de `hallazgos.md` sigue usando su ventana fija (3/10 – 27/11), así que sus cifras no cambian al sumar notas.

Lo que se guarda de cada nota (`data/notas/AAAA-MM.parquet`): `id, medio, pais_medio, idioma, fecha, titulo, resumen_rss, url, texto (siempre vacío), origen, titulo_reconstruido`, además de temas, países e historia.

### Reglas legales y éticas
- **robots.txt:** se revisa antes de cada petición, con el User-Agent `RadarGlobal/0.1`. Seguimos la RFC 9309: un 4xx significa que no hay reglas, y un 5xx significa no entrar.
- **France 24:** su robots.txt bloquea explícitamente a agentes de IA, entre ellos `Claude-Code`. Este repositorio lo construyó Claude Code, así que la recolección inicial se hizo con `RADAR_AGENTES_EXTRA=Claude-Code` y France 24 quedó fuera. El recolector del equipo (GitHub Actions, `RADAR_AGENTES_EXTRA=""`) usa el User-Agent propio, que robots.txt permite. Decidan en el semillero si lo incluyen, teniendo en cuenta que el medio pide contactar a syndication@francemm.com para usos de IA.
- **Sin texto completo:** no descargamos el cuerpo de las notas, ni en la app ni en el repositorio. Mostramos título, nuestro resumen corto (frases del resumen que el propio medio publica en su RSS, recortado a 400 caracteres) y el enlace.
- **Ritmo:** máximo 1 petición por segundo por sitio; GDELT, una cada 8 s.

### Limitaciones de las fuentes (resumen; detalle en `hallazgos.md`)
- **Títulos reconstruidos:** el histórico de 8 semanas viene de *sitemaps*, que solo dan URL y fecha. El titular se reconstruye de la URL (marca ⓡ en la app): sin tildes en Infobae y en forma de palabras clave en el NYT.
- **APIs que no funcionaron:** la clave "test" del Guardian ya no sirve (401), la API del NYT requiere clave, y GDELT respondió con 429 (límite de peticiones) casi siempre desde nuestra red.
- **Medios ausentes:** AP y Reuters no ofrecen RSS público.
- **Idiomas:** solo español e inglés.

## Cómo funciona el NLP

1. **Países:** diccionario + spaCy. Peso 2 si el país está en el título y 1 si está en el resumen; ciudades y líderes valen la mitad. El país principal es el de mayor peso. Regiones propias en `radar/paises.py` (incluye "Centroamérica y Caribe" y "África subsahariana").
2. **Problemas globales:** cada tema tiene 6–8 descripciones en español e inglés (`radar/nlp.py`).
   - La nota recibe el tema más cercano si supera el umbral (0,42), más los que estén a menos de 0,02 del mejor.
   - Una categoría comodín "Otros" (sucesos, farándula, deportes) deja la nota sin tema si gana.
   - Calibración hecha solo con las 100 notas de desarrollo.
3. **Historias:** agrupamiento en línea con MiniLM multilingüe. Una nota se une a la historia más parecida (similitud ≥ 0,66) abierta hace menos de 3 días; funciona entre idiomas.
4. **Resumen extractivo:** 2–3 frases de los resúmenes RSS más cercanas al centro de la historia, sin frases casi repetidas (MMR). No usa ninguna API de pago. Siempre lleva el aviso de que es automático.
5. **Validación:** `validacion/muestra_200.csv` tiene 200 notas al azar, 100 de desarrollo y 100 de prueba. La primera pasada de etiquetas la hizo Claude leyendo los titulares sin ver la predicción; después la autora revisó las 200 a mano y las confirmó todas (columna `etiqueta_revisada_estudiante`). Acierto en las 100 de prueba: 79%.

Hay dos modelos de embeddings. Qwen3-Embedding-0.6B (1,2 GB) clasifica los temas en el recolector, donde la memoria sobra. MiniLM (≈470 MB) se usa en la app para la búsqueda, porque tiene que caber en Streamlit Community Cloud. Los vectores se guardan en `data/emb*/`, un archivo por día, para no recalcular.

## Automatización (GitHub Actions)

| Workflow | Cuándo | Qué hace |
|---|---|---|
| `recolectar.yml` | cada 6 h | recolecta, procesa y hace commit de `data/` |
| `resumen_diario.yml` | 12:17 UTC (7:17 Bogotá) | envía las 5 historias más cubiertas al canal |
| `mapa_tematico.yml` | lunes | recalcula el mapa temático |

**Secrets** (Settings → Secrets and variables → Actions): `DISCORD_WEBHOOK_URL` o `SLACK_WEBHOOK_URL` o `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`. Opcionales: `GUARDIAN_API_KEY` y `NYT_API_KEY`. **Variable:** `RADAR_APP_URL`.

**Suscripciones por tema o país:**
1. Copia `suscripciones.ejemplo.json` a `suscripciones.json`.
2. Pon en cada entrada el nombre del secret que guarda el webhook de la persona.
3. Añade esos secrets al workflow.

Sobre el tamaño del repositorio: cada corrida reescribe `historias.parquet` y `puntajes_tema.parquet` (≈2,5 MB). Si el historial de git crece demasiado durante el semestre, muevan los commits de datos a una rama `datos` o recolecten cada 12 h.

## Publicar la app

1. Sube este repositorio a GitHub (público o privado).
2. Entra a [share.streamlit.io](https://share.streamlit.io) con tu cuenta de GitHub → **New app**.
3. Elige el repositorio, la rama `main` y el archivo `app.py`. En *Advanced settings* elige Python 3.12.
4. Streamlit instala `requirements.txt` (torch CPU incluido) y publica en `https://<nombre>.streamlit.app`.
5. Pon esa URL en la variable `RADAR_APP_URL` del repositorio.

## Material para el reel y el Substack

### Reel (58 s, vertical 1080×1920): `reel/reel_radar_global.mp4`

Video narrado con **la voz de la autora** y hecho con código en [Remotion](https://www.remotion.dev/) (`reel/remotion/src/ReelV3.tsx`). Responde lo que pide la entrega:
1. **Gancho:** "10 periódicos, 8 semanas, 10.000 noticias sobre el mundo. ¿Quién lee todo eso? Absolutamente nadie." Titulares reales que caen hasta tapar la pantalla, corte a papel y silencio.
2. **Idea:** "Por eso hice Radar Global": los titulares se ordenan por tema, por país, y aparece el portal.
3. **Datos:** globo de puntos con las sedes de los 10 medios; la cámara gira del New York Times a Al Jazeera. Solo titulares y resúmenes, robots.txt.
4. **Métodos:** una noticia pasa por 4 estaciones (países → tema → historia → resumen) y la validación (79 de 100).
5. **Conclusiones:** 10.069 notas → 6.953 historias, 10 temas y un mapa; guerra + elecciones = 55%; EE. UU., Rusia y China.
6. **Llamado:** "Lo puedes probar en el link… en el Substack".

| Pieza | Cómo se hizo |
|---|---|
| **Voz** | Grabación propia. `reel/ensamblar_v3.py` la limpia (filtro de graves, compresión suave) y la nivela a −16 LUFS. Whisper-small da el tiempo de cada palabra (`reel/voz/propia/palabras.json`) para los subtítulos tipo karaoke y para que cada cambio visual caiga en la palabra. La grabación original no se sube al repositorio. |
| **Música** | Original, sintetizada por código (`reel/musica.py`): bombo de tensión en el gancho, subida y silencio seco antes de "Radar Global", y un golpe ("boom", en pista propia que no baja con la voz) en cada palabra clave. Sin muestras ni derechos de terceros. |
| **Imagen** | Sacudida de cámara, zoom y destello en cada golpe; latigazos entre secciones; titulares reales (`datosV3.json`); globo de puntos que gira hacia cada medio y cada país. Render con `--concurrency=1` (con más pestañas Chrome corrompía algunos cuadros). |

Para regenerarlo:

```bash
python reel/ensamblar_v3.py
```

```bash
cd reel/remotion && npm install && npx remotion render RadarGlobalV3 ../reel_radar_global.mp4 --concurrency=1
```

La versión anterior (voz sintética XTTS-v2, guion de lanzamiento) sigue en `reel/guion.md`, `reel/ensamblar.py` y la composición `RadarGlobalReel`.

### Texto para Substack: `substack_radar_global.md`

Responde en detalle la idea, los datos, los métodos y las conclusiones, con las cifras de `hallazgos.md`, y cuenta las limitaciones. Pasado por la skill *humanizer* (`.claude/skills/humanizer`) para quitar los tics de texto generado.

### Figuras: `figuras/`

Cuatro figuras, cada una en vertical (`*_vertical.png`, 1080×1920) y en horizontal (`*_horizontal.png`, 1600×900):
1. el mapa de la atención;
2. el top de problemas globales;
3. la misma historia en tres medios;
4. el mapa del mundo.

Usan la paleta verde y las fuentes de la web. Para regenerarlas hacen falta Gloock y Schibsted Grotesk instaladas en el sistema (las usa el exportador de Plotly):

```bash
python scripts/construir_notebook.py && jupyter nbconvert --to notebook --execute --inplace analisis_radar.ipynb
```

## Estructura

```
recolectar.py  procesar.py  mapa_tematico.py  enviar_resumen.py  app.py
radar/  fuentes.py  http.py  limpieza.py  recolectores.py  paises.py  nlp.py  db.py  validacion.py
data/   notas/  emb/  emb_temas/  historias  nota_pais  nota_tema  nota_entidad  puntajes_tema  mapa_tematico*
validacion/muestra_200.csv   analisis_radar.ipynb   hallazgos.md   figuras/   .github/workflows/
web/    index.html  css/  js/ (app, i18n, progreso)  vendor/      ← la demo pública
reel/   guion.md  musica.py  ensamblar.py  voz/  remotion/  reel_radar_global.mp4
scripts/construir_notebook.py   exportar_web.py
```
