import nbformat as nbf

nb = nbf.v4.new_notebook()
C = []
md = lambda s: C.append(nbf.v4.new_markdown_cell(s.strip()))
code = lambda s: C.append(nbf.v4.new_code_cell(s.strip()))

md("""
# Radar Global · Análisis de investigación

Este cuaderno responde las tres preguntas del proyecto con **todas las notas recogidas**:

1. ¿Qué problemas globales y qué países dominan la cobertura internacional?
2. ¿Qué regiones quedan invisibles? (el *mapa de la atención*)
3. ¿Cuentan los medios la misma historia de forma distinta?

Además: validación de la clasificación, termómetro semanal, mapa temático y las figuras para el reel.

**Reglas:** toda cifra de `hallazgos.md` sale de una celda de este cuaderno. Como los medios publican
cantidades muy distintas, comparamos **proporciones** (porcentaje de las notas de cada medio) y
promediamos los medios con el mismo peso, en lugar de sumar conteos.
""")

code("""
import os, glob, re, json, textwrap
from pathlib import Path
import numpy as np, pandas as pd
import plotly.express as px, plotly.graph_objects as go
from radar import db, nlp, validacion as v
from radar.paises import REGION_DE, REGIONES, nombres_iso

pd.set_option("display.width", 200); pd.set_option("display.max_colwidth", 120)
ACENTO, TINTA, GRIS, POB, SUAVE = "#0F7B5F", "#141614", "#7A8079", "#4A63C9", "#A9C7BA"
PAPEL = "#F4F1EA"
ESCALA = ["#D7EBE2", "#7FBFA6", "#0F7B5F", "#053528"]
NOMBRE = nombres_iso()
FIG = Path("figuras"); FIG.mkdir(exist_ok=True)
cands = glob.glob("/opt/pw-browsers/chromium-*/chrome-linux64/chrome")   # navegador para exportar PNG (kaleido)
if cands and "BROWSER_PATH" not in os.environ:
    os.environ["BROWSER_PATH"] = cands[0]

notas = db.cargar_notas()
notas = notas[notas["duplicado_de"].isna()].copy()          # sin casi-duplicados
notas["temas"] = notas["temas"].map(list); notas["paises"] = notas["paises"].map(list)
historias = db.cargar_tabla("historias")
print(f"{len(notas):,} notas únicas · {notas['medio'].nunique()} medios · "
      f"{notas['fecha'].min():%d/%m/%Y} – {notas['fecha'].max():%d/%m/%Y}")
""")

md("""
## 0. Periodo y número de notas por medio

Hay dos tipos de datos:

* **Histórico (sitemaps)**: 5 medios publican *sitemaps* mensuales o diarios con todas sus URLs. De ahí
  sacamos URL + fecha de la sección internacional de las últimas 8 semanas; el titular se reconstruye de
  la URL (`titulo_reconstruido = True`).
* **En vivo (RSS)**: los 10 medios con RSS activo, con título y resumen reales, desde que arrancó el recolector.

Para las preguntas 1 y 2 usamos el **corpus comparable**: los 5 medios con histórico completo (3 oct – 27 nov 2026),
uno por región: EE. UU. (NYT), Europa (DW Español), Oriente Medio (Al Jazeera), Asia (SCMP), América Latina (Infobae).
Para la pregunta 3 usamos las historias recientes, que tienen titulares reales de hasta 10 medios.
""")

code("""
tabla = (notas.groupby(["medio", "pais_medio", "idioma"])
         .agg(notas=("id", "size"), desde=("fecha", "min"), hasta=("fecha", "max"),
              pct_titulo_reconstruido=("titulo_reconstruido", "mean"))
         .reset_index().sort_values("notas", ascending=False))
tabla["desde"] = tabla["desde"].dt.strftime("%d/%m/%Y"); tabla["hasta"] = tabla["hasta"].dt.strftime("%d/%m/%Y")
tabla["pct_titulo_reconstruido"] = (100 * tabla["pct_titulo_reconstruido"]).round(1)
print("Total:", tabla["notas"].sum())
tabla
""")

code("""
HIST = ["Al Jazeera", "The New York Times", "DW Español", "Infobae", "South China Morning Post"]
INI, FIN = pd.Timestamp("2026-10-03", tz="UTC"), pd.Timestamp("2026-11-28", tz="UTC")   # FIN excluido
comp = notas[notas["medio"].isin(HIST) & (notas["fecha"] >= INI) & (notas["fecha"] < FIN)].copy()
n_medio = comp["medio"].value_counts()
print(f"Corpus comparable: {len(comp):,} notas, {INI:%d/%m/%Y} – {(FIN - pd.Timedelta(days=1)):%d/%m/%Y}")
n_medio
""")

md("## 1. ¿Qué problemas globales y qué países dominan la cobertura?")

code("""
def proporciones(df, col):
    \"\"\"% de las notas de cada medio que tienen cada valor de `col` (lista), y promedio entre medios.\"\"\"
    ex = df[["medio", col]].explode(col).dropna()
    t = pd.crosstab(ex["medio"], ex[col]).div(df["medio"].value_counts(), axis=0) * 100
    t = t.T
    t["promedio_medios"] = t.mean(axis=1)
    return t.sort_values("promedio_medios", ascending=False)

temas_pct = proporciones(comp, "temas")
sin_tema = 100 * comp.groupby("medio")["temas"].apply(lambda s: (s.map(len) == 0).mean())
print("Notas sin problema global asignado (promedio de medios): %.1f%%" % sin_tema.mean())
temas_pct.round(1)
""")

code("""
top2 = temas_pct["promedio_medios"].iloc[:2]
ultimo = temas_pct["promedio_medios"].iloc[-1]
r_conf_mig = temas_pct.loc["Conflictos armados y seguridad", "promedio_medios"] / temas_pct.loc["Migración y refugiados", "promedio_medios"]
r_conf_salud = temas_pct.loc["Conflictos armados y seguridad", "promedio_medios"] / temas_pct.loc["Salud global", "promedio_medios"]
r_conf_clima = temas_pct.loc["Conflictos armados y seguridad", "promedio_medios"] / temas_pct.loc["Cambio climático y medio ambiente", "promedio_medios"]
print(f"Los dos temas dominantes suman {top2.sum():.1f}% (promedio de medios): {list(top2.index)}")
print(f"Tema menos cubierto: {temas_pct.index[-1]} ({ultimo:.1f}%)")
print(f"Por cada nota de migración hubo {r_conf_mig:.1f} de conflictos; por cada nota de salud global, {r_conf_salud:.1f}; "
      f"por cada nota de clima, {r_conf_clima:.1f}.")
""")

code("""
paises_pct = proporciones(comp, "paises")
paises_pct.index = [NOMBRE.get(p, p) for p in paises_pct.index]
top15 = paises_pct.head(15).round(1)
top15
""")

code("""
us = paises_pct.loc["Estados Unidos", "promedio_medios"]
cinco = list(paises_pct.index[:5])
iso5 = [k for k, v_ in NOMBRE.items() if v_ in cinco]
algun5 = comp.groupby("medio")["paises"].apply(lambda s: s.map(lambda ps: any(p in iso5 for p in ps)).mean() * 100)
print(f"EE. UU. aparece en {us:.1f}% de las notas (promedio de medios); mínimo {paises_pct.loc['Estados Unidos', HIST].min():.1f}% "
      f"({paises_pct.loc['Estados Unidos', HIST].idxmin()}), máximo {paises_pct.loc['Estados Unidos', HIST].max():.1f}% "
      f"({paises_pct.loc['Estados Unidos', HIST].idxmax()}).")
print(f"Al menos uno de {cinco} aparece en {algun5.mean():.1f}% de las notas (promedio de medios).")
sin_pais = 100 * comp.groupby("medio")["paises"].apply(lambda s: (s.map(len) == 0).mean())
print("Notas sin país detectado (promedio de medios): %.1f%%" % sin_pais.mean())
""")

md("""
## 2. El mapa de la atención: ¿qué regiones quedan invisibles?

Para cada medio calculamos el % de sus notas que menciona al menos un país de cada región y luego
promediamos los 5 medios. Lo comparamos con el % de la población mundial que vive en esa región
(Banco Mundial, indicador `SP.POP.TOTL`, 2024). **Índice de atención** = % de notas / % de población:
1 = atención proporcional a su población; menos de 1 = sub-cubierta.
""")

code("""
reg = comp[["id", "medio", "paises"]].explode("paises").dropna()
reg["region"] = reg["paises"].map(REGION_DE)
reg = reg.dropna().drop_duplicates(["id", "region"])
reg_pct = (pd.crosstab(reg["medio"], reg["region"]).div(n_medio, axis=0) * 100).T
reg_pct["promedio_medios"] = reg_pct.mean(axis=1)

# población (Banco Mundial). Se guarda una copia para que el cuaderno corra sin internet.
ruta_pob = Path("data/poblacion_banco_mundial_2024.csv")
if not ruta_pob.exists():
    import requests
    r = requests.get("https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL",
                     params={"date": "2024", "format": "json", "per_page": 400}, timeout=60)
    pd.DataFrame([(x["countryiso3code"], x["value"]) for x in r.json()[1] if x["value"]],
                 columns=["iso3", "poblacion"]).to_csv(ruta_pob, index=False)
pob = pd.read_csv(ruta_pob)
pob = pob[pob["iso3"].isin(REGION_DE)]
pob["region"] = pob["iso3"].map(REGION_DE)
pob_reg = pob.groupby("region")["poblacion"].sum()
reg_pct["pct_poblacion"] = 100 * pob_reg / pob_reg.sum()
reg_pct["indice_atencion"] = reg_pct["promedio_medios"] / reg_pct["pct_poblacion"]
reg_pct = reg_pct.sort_values("promedio_medios", ascending=False)
reg_pct.round(2)
""")

code("""
R = reg_pct["promedio_medios"]
r_eur_ssa = R["Europa"] / R["África subsahariana"]
r_mena_cam = R["Oriente Medio y Norte de África"] / R["Centroamérica y Caribe"]
r_an_ssa = R["América del Norte"] / R["África subsahariana"]
print(f"Por cada nota sobre África subsahariana hubo {r_eur_ssa:.1f} sobre Europa y {r_an_ssa:.1f} sobre América del Norte.")
print(f"Por cada nota sobre Centroamérica y el Caribe hubo {r_mena_cam:.1f} sobre Oriente Medio y Norte de África.")
ssa = reg_pct.loc["África subsahariana"]
print(f"África subsahariana: {ssa['pct_poblacion']:.1f}% de la población mundial y {ssa['promedio_medios']:.1f}% de las notas "
      f"(índice {ssa['indice_atencion']:.2f}).")
sas = reg_pct.loc["Asia del Sur y Central"]
print(f"Asia del Sur y Central: {sas['pct_poblacion']:.1f}% de la población y {sas['promedio_medios']:.1f}% de las notas "
      f"(índice {sas['indice_atencion']:.2f}).")
""")

md("""
### Sin el "sesgo de casa"
Cada medio cubre más su propia región (Infobae a América Latina, Al Jazeera a Oriente Medio…). Repetimos
el cálculo quitando, para cada medio, su región de origen.
""")

code("""
REGION_MEDIO = {"Al Jazeera": "Oriente Medio y Norte de África", "The New York Times": "América del Norte",
                "DW Español": "Europa", "Infobae": "Sudamérica", "South China Morning Post": "Asia Oriental"}
casa = pd.DataFrame({m: reg_pct.loc[REGION_MEDIO[m], m] for m in HIST}, index=["% notas sobre su propia región"]).T
otros = pd.DataFrame({m: reg_pct.loc[REGION_MEDIO[m], [x for x in HIST if x != m]].mean() for m in HIST},
                     index=["% que le dan los otros 4 medios a esa región"]).T
display(pd.concat([casa, otros], axis=1).round(1))
sin_casa = reg_pct[HIST].copy()
for m in HIST:
    sin_casa.loc[REGION_MEDIO[m], m] = np.nan
sin_casa["promedio_sin_casa"] = sin_casa.mean(axis=1)
sin_casa = sin_casa.sort_values("promedio_sin_casa", ascending=False)
sin_casa[["promedio_sin_casa"]].round(1)
""")

code("""
menc = comp[["id", "paises"]].explode("paises").dropna().drop_duplicates()
cnt = menc["paises"].value_counts()
todos = pob.set_index("iso3")["poblacion"]
invis = todos[~todos.index.isin(cnt.index)].sort_values(ascending=False)
print(f"Países (de {len(todos)} con población registrada) que NO aparecen ni una vez en {len(comp):,} notas: {len(invis)}")
print("Los más poblados entre ellos:", ", ".join(f"{NOMBRE.get(i, i)} ({p/1e6:.0f} M)" for i, p in invis.head(8).items()))
pocos = todos[todos.index.isin(cnt[cnt < 5].index) | ~todos.index.isin(cnt.index)]
print(f"Países con entre 1 y 4 notas: {len(pocos) - len(invis)}")
print(f"Países con menos de 5 notas: {len(pocos)}, donde viven {pocos.sum()/1e9:.2f} mil millones de personas "
      f"({100*pocos.sum()/todos.sum():.1f}% de la población mundial).")
ng = cnt.get("NGA", 0); jor = cnt.get("JOR", 0)
print(f"Nigeria (≈{todos['NGA']/1e6:.0f} M hab.): {ng} notas · Ucrania (≈{todos['UKR']/1e6:.0f} M hab.): {cnt.get('UKR',0)} notas · "
      f"Israel (≈{todos['ISR']/1e6:.0f} M hab.): {cnt.get('ISR',0)} notas")
ssa_top = cnt[[i for i in cnt.index if REGION_DE.get(i) == "África subsahariana"]].head(8)
print("Lo que sí se ve de África subsahariana:", ", ".join(f"{NOMBRE.get(i,i)} {n}" for i, n in ssa_top.items()))
""")

code("""
mapa = cnt.rename_axis("iso3").reset_index(name="notas")
mapa["pais"] = mapa["iso3"].map(lambda p: NOMBRE.get(p, p))
mapa["log"] = np.log10(mapa["notas"])
fig = px.choropleth(mapa, locations="iso3", color="log", hover_name="pais", hover_data={"notas": True, "log": False},
                    color_continuous_scale=ESCALA)
fig.update_geos(showcountries=True, countrycolor="#BBBBBB", showframe=False, projection_type="natural earth",
                landcolor="#E0DBCF", showland=True, showocean=True, oceancolor="#EAF1F7")
fig.update_layout(height=480, margin=dict(l=0, r=0, t=40, b=0), title="Notas que mencionan cada país (escala logarítmica)",
                  coloraxis_colorbar=dict(title="notas", tickvals=[0, 1, 2, 3], ticktext=["1", "10", "100", "1000"]))
fig.show()
""")

md("""
## 3. ¿Cuentan los medios la misma historia de forma distinta?

Buscamos historias (notas agrupadas por similitud de embeddings, ventana de 3 días) cubiertas por medios de
al menos 4 países, con titulares reales (de RSS, no reconstruidos).
""")

code("""
idx_n = notas.set_index("id")
historias["n_paises_medio"] = historias["paises_medios"].map(len)
historias["n_reales"] = historias["ids"].map(lambda ids: sum(not idx_n.loc[i, "titulo_reconstruido"] for i in ids if i in idx_n.index))
cand = historias[historias["n_paises_medio"] >= 4].sort_values(["n_reales", "n_paises_medio"], ascending=False)
print(f"Historias cubiertas por medios de 4+ países: {len(cand)}; de 2+ medios: {(historias['n_medios'] >= 2).sum()} de {len(historias)}")
def mostrar(hid):
    h = historias.set_index("historia_id").loc[hid]
    g = notas[notas["id"].isin(h["ids"])].sort_values(["medio", "fecha"]).drop_duplicates("medio")
    print(f"\\n=== {h['titulo']}  ({h['n_medios']} medios, {h['fecha_inicio']:%d/%m/%Y})")
    for r in g.itertuples():
        print(f"  [{r.medio} · {r.pais_medio}]{' (título reconstruido)' if r.titulo_reconstruido else ''}\\n     {r.titulo}")
cand[["historia_id", "titulo", "n_medios", "n_paises_medio", "n_reales"]].head(8)
""")

code("""
# Ejemplo 1: la relatora de la ONU Francesca Albanese y Costa Rica
ej1 = cand[cand["titulo"].str.contains("Albanese", case=False)].iloc[0]["historia_id"]
mostrar(ej1)
""")

code("""
# Ejemplo 2: Zelenski y la "amistad" entre Trump y Putin
ej2 = cand[cand["titulo"].str.contains("Zelens", case=False) & cand["titulo"].str.contains("Putin")].iloc[0]["historia_id"]
mostrar(ej2)
""")

code("""
# Ejemplo 3 (de reserva): el ataque con drones en Kuwait — ¿quién es el sujeto del titular?
ej3 = cand[cand["titulo"].str.contains("Kuwait", case=False)].iloc[0]["historia_id"]
mostrar(ej3)
""")

md("""
### Una medida cuantitativa del encuadre: la palabra "genocidio"
Entre las notas de cada medio que mencionan Palestina (Gaza / Cisjordania), ¿qué porcentaje usa
"genocidio / genocide" en el titular o resumen?
""")

code("""
pal = comp[comp["paises"].map(lambda ps: "PSE" in ps)].copy()
pal["genocidio"] = (pal["titulo"] + " " + pal["resumen_rss"].fillna("")).str.contains(r"genoc[ií]d", case=False, regex=True)
gen = pal.groupby("medio").agg(notas_palestina=("id", "size"), pct_genocidio=("genocidio", "mean"))
gen["pct_genocidio"] = (100 * gen["pct_genocidio"]).round(1)
gen.sort_values("pct_genocidio", ascending=False)
""")

md("""
## 4. Validación de la clasificación por problema global

200 notas al azar etiquetadas a mano (`validacion/muestra_200.csv`), sin ver la predicción del modelo:
* **desarrollo (100)**: se usaron para escoger modelo, umbral y ajustes.
* **prueba (100)**: no se usaron para ajustar nada → esta es la cifra que reportamos.

Acierto = el tema principal del modelo está entre los temas de la etiqueta manual (o ambos dicen "ninguno").
""")

code("""
m = pd.read_csv("validacion/muestra_200.csv", keep_default_na=False)
punt = db.cargar_tabla("puntajes_tema").set_index("id").loc[m["id"]].reset_index(drop=True)
pred = pd.Series(nlp.asignar_temas(punt))
res = {c: v.evaluar(m.loc[m.conjunto == c, "etiqueta_manual"].reset_index(drop=True),
                    pred[(m.conjunto == c).values].reset_index(drop=True)) for c in ["desarrollo", "prueba"]}
display(pd.DataFrame(res).T)
k = (m.conjunto == "prueba").values
v.por_tema(m.loc[k, "etiqueta_manual"].reset_index(drop=True), pred[k].reset_index(drop=True)).round(2)
""")

md("""
### ¿Cómo llegamos a este modelo? (todo medido en las 100 notas de desarrollo)
Comparamos: (a) MiniLM multilingüe con las descripciones de cada tema, (b) Qwen3-Embedding-0.6B con
instrucción, sin la categoría comodín, y (c) el modelo final (Qwen3 + categoría "Otros" + ajustes).
Para (a) y (b) usamos el mejor umbral posible en desarrollo, para no ponerlos en desventaja.
""")

code("""
dev = (m.conjunto == "desarrollo").values
oro_dev = m.loc[dev, "etiqueta_manual"].reset_index(drop=True)

def mejor_umbral(P):
    return max((v.evaluar(oro_dev, pd.Series(nlp.asignar_temas(P, u, 0.0)))["acierto"], round(u, 2))
               for u in np.arange(0.10, 0.90, 0.01))

# (a) MiniLM: vectores guardados de las notas + descripciones de cada tema
from radar.nlp import modelo
E_mini, ids_mini = db.cargar_embeddings("emb", 384)
pos = {k: i for i, k in enumerate(ids_mini)}
E = E_mini[[pos[i] for i in m.loc[dev, "id"]]]
cols = {t: np.sort(E @ modelo().encode(ds, normalize_embeddings=True).T, axis=1)[:, -2:].mean(1) for t, ds in nlp.TEMAS.items()}
a = mejor_umbral(pd.DataFrame(cols))
# (b) Qwen3 sin comodín ni ajustes
aj, nlp.AJUSTES = nlp.AJUSTES, {}
b = mejor_umbral(punt[dev].reset_index(drop=True).drop(columns="_otros"))
nlp.AJUSTES = aj
# (c) final
c = res["desarrollo"]["acierto"]
pd.DataFrame({"acierto_desarrollo": [a[0], b[0], c], "umbral": [a[1], b[1], nlp.UMBRAL]},
             index=["(a) MiniLM", "(b) Qwen3 + instrucción", "(c) Qwen3 + 'Otros' + ajustes (final)"])
""")

md("## 5. Termómetro: ¿cómo sube o baja cada problema global semana a semana?")

code("""
semanal = comp[comp["fecha"] < pd.Timestamp("2026-11-23", tz="UTC")].copy()   # semanas completas (lun–dom)
semanal = semanal[semanal["fecha"] >= pd.Timestamp("2026-10-05", tz="UTC")]
semanal["semana"] = semanal["fecha"].dt.tz_localize(None).dt.to_period("W-SUN").dt.start_time
# proporción por medio y semana, luego promedio de medios (cada medio pesa igual)
ex = semanal[["semana", "medio", "temas"]].explode("temas").dropna()
num = ex.groupby(["semana", "medio", "temas"]).size()
den = semanal.groupby(["semana", "medio"]).size()
termo = (num / den * 100).unstack("temas").fillna(0).groupby("semana").mean()
fig = px.line(termo.reset_index().melt("semana", var_name="tema", value_name="pct"), x="semana", y="pct", color="tema",
              markers=True, labels={"pct": "% de notas (promedio de medios)", "semana": "semana que empieza el"})
fig.update_layout(height=480, legend=dict(orientation="h", y=-0.3)); fig.show()
cambio = (termo.iloc[-1] - termo.iloc[0]).sort_values()
print("Cambio entre la primera y la última semana completa (puntos porcentuales):"); print(cambio.round(1))
pico = termo.idxmax().dt.strftime("%d/%m"); print("\\nSemana pico de cada tema:"); print(pico)
""")

md("""
## 6. Mapa temático (K-means + c-TF-IDF + UMAP)
Agrupamos todas las notas por sus embeddings sin usar nuestras categorías (`mapa_tematico.py`, k = 30) y
miramos qué grupos quedan mayoritariamente **sin** problema global: temas que nuestras 10 categorías no capturan.
""")

code("""
mt = db.cargar_tabla("mapa_tematico").merge(notas[["id", "temas", "titulo"]], on="id")
pal_mt = db.cargar_tabla("mapa_tematico_palabras").set_index("cluster")
g = mt.groupby("cluster").agg(notas=("id", "size"), pct_sin_tema=("temas", lambda s: 100 * (s.map(len) == 0).mean()),
                              tema_mas_comun=("temas", lambda s: pd.Series([t for ts in s for t in ts]).mode().iat[0] if any(len(t) for t in s) else "—"))
g["palabras"] = pal_mt["palabras"]
display(g.sort_values("pct_sin_tema", ascending=False).round(1))
fig = px.scatter(mt.sample(min(6000, len(mt)), random_state=1), x="x", y="y", color="etiqueta", hover_name="titulo", opacity=0.5)
fig.update_traces(marker=dict(size=3)); fig.update_layout(height=650, showlegend=False, xaxis_visible=False, yaxis_visible=False)
fig.show()
""")

md("## 7. Las cifras para abrir el video")

code("""
f1 = f"Por cada nota sobre África subsahariana hubo {r_eur_ssa:.1f} sobre Europa.".replace(".", ",", 1) if False else f"Por cada nota sobre África subsahariana hubo {r_eur_ssa:.1f} sobre Europa."
f2 = (f"Nigeria ({todos['NGA']/1e6:.0f} millones de habitantes) apareció en {cnt.get('NGA', 0)} notas; "
      f"Israel ({todos['ISR']/1e6:.0f} millones) en {cnt.get('ISR', 0)}.")
f3 = f"Por cada nota sobre migración hubo {r_conf_mig:.0f} sobre guerras y seguridad."
f4_ = f"Asia del Sur y Central tiene el {sas['pct_poblacion']:.0f}% de la población mundial y recibió el {sas['promedio_medios']:.1f}% de las notas."
f5_ = f"EE. UU. aparece en {us:.0f} de cada 100 notas internacionales."
for f in (f1, f2, f3, f4_, f5_): print("•", f)
""")

md("""
## 8. Figuras para el reel (1080×1920) y el Substack (1600×900)
Una idea por imagen, letra grande, paleta del semillero.
""")

code("""
def guardar(fig, nombre, vertical):
    w, h = (1080, 1920) if vertical else (1600, 900)
    fig.write_image(FIG / f"{nombre}_{'vertical' if vertical else 'horizontal'}.png", width=w, height=h, scale=1)

def estilo(fig, vertical, titulo, subtitulo):
    base = 34 if vertical else 24
    fig.update_layout(template="simple_white", font=dict(family="Schibsted Grotesk, Arial", size=base, color=TINTA),
                      title=dict(text=f"{titulo}<br><span style='font-size:{int(base*0.8)}px;color:{GRIS}'>{subtitulo}</span>",
                                 x=0.04, y=0.97 if vertical else 0.95, font=dict(family="Gloock, Georgia", size=int(base * 1.7), color=TINTA)),
                      margin=dict(l=60 if not vertical else 40, r=60, t=300 if vertical else 170, b=170 if vertical else 110),
                      showlegend=False, paper_bgcolor=PAPEL, plot_bgcolor=PAPEL)
    fig.add_annotation(text="Radar Global · Semillero de Estudios Globales", xref="paper", yref="paper", x=0, y=-0.12 if vertical else -0.17,
                       showarrow=False, font=dict(size=int(base * 0.7), color=GRIS), xanchor="left")
    return fig

# --- Figura 1: mapa de la atención (regiones: % notas vs % población)
orden = reg_pct.sort_values("promedio_medios")
for vert in (True, False):
    etiquetas = [r.replace(" y ", " y<br>") if vert else r for r in orden.index]
    fig = go.Figure()
    fig.add_bar(y=etiquetas, x=orden["pct_poblacion"], orientation="h", name="% población mundial", marker_color=POB)
    fig.add_bar(y=etiquetas, x=orden["promedio_medios"], orientation="h", name="% de las notas", marker_color=ACENTO,
                text=[f"{x:.0f}%" for x in orden["promedio_medios"]], textposition="outside")
    fig.update_layout(barmode="group", bargap=0.25)
    estilo(fig, vert, "El mapa de la atención", f"% de las notas internacionales (verde) vs. % de la población (azul)<br>{len(comp):,} notas · 5 medios · 3 oct – 27 nov 2026".replace(",", "."))
    fig.update_layout(showlegend=True, legend=dict(orientation="h", y=1.04 if vert else 1.08, x=0))
    fig.update_xaxes(title="%", showgrid=True, gridcolor="#EEE", range=[0, orden[["pct_poblacion", "promedio_medios"]].max().max() * 1.15])
    guardar(fig, "1_mapa_atencion", vert)
fig.show()
""")

code("""
# --- Figura 2: top de problemas globales
tp = temas_pct["promedio_medios"].sort_values()
for vert in (True, False):
    etiquetas = [t.replace(", ", ",<br>").replace(" y ", " y<br>") if vert else t for t in tp.index]
    colores = [ACENTO if t in tp.index[-2:] else SUAVE for t in tp.index]
    fig = go.Figure(go.Bar(y=etiquetas, x=tp.values, orientation="h", marker_color=colores,
                           text=[f"{x:.0f}%" for x in tp.values], textposition="outside"))
    estilo(fig, vert, "¿De qué habla la prensa internacional?", "% de las notas sobre cada problema global (promedio de 5 medios)")
    fig.update_xaxes(visible=False, range=[0, tp.max() * 1.15])
    guardar(fig, "2_top_problemas", vert)
fig.show()
""")

code("""
# --- Figura 3: la misma historia en tres medios
h = historias.set_index("historia_id").loc[ej1]
g = notas[notas["id"].isin(h["ids"])].drop_duplicates("medio").set_index("medio")
tres = [m_ for m_ in ["The Hindu", "El País", "Al Jazeera"] if m_ in g.index][:3]
for vert in (True, False):
    fig = go.Figure(); fig.update_xaxes(visible=False, range=[0, 1]); fig.update_yaxes(visible=False, range=[0, 1])
    ancho = 30 if vert else 72
    alto = 0.27 if vert else 0.27
    for k, m_ in enumerate(tres):
        top = 0.97 - k * (alto + 0.06)
        fig.add_shape(type="rect", x0=0.0, x1=1.0, y0=top - alto, y1=top, line=dict(width=0), fillcolor="#FBF9F4", opacity=1, layer="below")
        fig.add_shape(type="rect", x0=0.0, x1=0.018, y0=top - alto, y1=top, line=dict(width=0), fillcolor=ACENTO, opacity=1, layer="below")
        fig.add_annotation(x=0.05, y=top - 0.025, yanchor="top", text=f"<b>{m_}</b> · {g.loc[m_, 'pais_medio']}", showarrow=False,
                           xanchor="left", font=dict(family="Schibsted Grotesk, Arial", size=36 if vert else 26, color=ACENTO))
        tit = g.loc[m_, "titulo"].strip().strip('"“”')
        fig.add_annotation(x=0.05, y=top - (0.075 if vert else 0.095), yanchor="top", text="<br>".join(textwrap.wrap("“" + tit + "”", ancho)),
                           showarrow=False, xanchor="left", align="left", font=dict(family="Gloock, Georgia", size=48 if vert else 34, color=TINTA))
    estilo(fig, vert, "La misma noticia, tres miradas", f"Costa Rica le niega la entrada a la relatora de la ONU para Palestina · {h['fecha_inicio']:%d/%m/%Y}")
    guardar(fig, "3_misma_historia", vert)
fig.show()
""")

code("""
# --- Figura 4 (extra): mapa del mundo
for vert in (True, False):
    f4 = px.choropleth(mapa[mapa["iso3"] != "ATA"], locations="iso3", color="log", color_continuous_scale=ESCALA)
    f4.update_geos(showcountries=True, countrycolor="#FFFFFF", showframe=False, projection_type="natural earth",
                   landcolor="#D9D9D9", showland=True, showocean=True, oceancolor="#EAF1F7", lataxis_range=[-57, 84], showcoastlines=False)
    estilo(f4, vert, "¿Dónde mira la prensa?", "Notas que mencionan cada país · más oscuro = más notas · gris = ninguna")
    f4.update_layout(coloraxis_showscale=True, coloraxis_colorbar=dict(title="notas", tickvals=[0, 1, 2, 3], ticktext=["1", "10", "100", "1000"],
                     orientation="h", y=0.02 if vert else -0.02, yanchor="top", len=0.6, x=0.5, thickness=18))
    guardar(f4, "4_mapa_mundo", vert)
print(sorted(p.name for p in FIG.glob("*.png")))
""")

nb["cells"] = C
nb["metadata"]["kernelspec"] = {"name": "python3", "display_name": "Python 3", "language": "python"}
nbf.write(nb, str(__import__("pathlib").Path(__file__).resolve().parent.parent / "analisis_radar.ipynb"))
print("ok", len(C))
