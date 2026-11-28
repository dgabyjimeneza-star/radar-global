"""Radar Global · app Streamlit.

  streamlit run app.py
"""
from __future__ import annotations

from datetime import timedelta

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from radar import db
from radar.nlp import TEMAS
from radar.paises import REGION_DE, REGIONES, nombres_iso

NARANJA, AZUL, GRIS, VERDE = "#0F7B5F", "#141614", "#7A8079", "#4A63C9"  # NARANJA = acento esmeralda (nombre heredado)
PALETA = ["#0F7B5F", "#4A63C9", "#7A8079", "#A9C7BA", "#053528", "#8B9DF4", "#D7EBE2", "#141614", "#5EE2B3", "#2E3E8F"]
ICONO_TEMA = {
    "Conflictos armados y seguridad": "⚔️", "Migración y refugiados": "🧳",
    "Cambio climático y medio ambiente": "🌱", "Democracia, elecciones y autoritarismo": "🗳️",
    "Derechos humanos": "⚖️", "Economía global, comercio y aranceles": "📈",
    "Energía y recursos": "⚡", "Salud global": "🩺",
    "Tecnología, IA y gobernanza digital": "💻", "Organismos multilaterales y diplomacia": "🤝",
}

st.set_page_config(page_title="Radar Global", page_icon="🧭", layout="wide")
st.markdown(f"""
<style>
  .block-container {{padding-top: 1.6rem;}}
  h1, h2, h3 {{color: {AZUL};}}
  .tarjeta {{border-left: 5px solid {NARANJA}; background: rgba(15,123,95,0.05);
             padding: 0.8rem 1rem; border-radius: 6px; margin-bottom: 0.4rem;}}
  .tarjeta h4 {{margin: 0 0 0.3rem 0; color: {AZUL};}}
  .meta {{color: {GRIS}; font-size: 0.85rem;}}
  .chip {{display:inline-block; background:{VERDE}; color:white; border-radius:12px;
          padding:1px 9px; font-size:0.75rem; margin-right:4px;}}
  .chip-medio {{background:{AZUL};}}
  .aviso {{color:{GRIS}; font-size:0.8rem;}}
</style>""", unsafe_allow_html=True)


# ------------------------------------------------------------------ datos
@st.cache_data(ttl=3600, show_spinner="Cargando notas…")
def cargar():
    notas = db.cargar_notas().drop(columns=["texto"], errors="ignore")
    notas = notas[notas["duplicado_de"].isna()].copy()
    notas["temas"] = notas["temas"].map(lambda x: list(x) if x is not None else [])
    notas["paises"] = notas["paises"].map(lambda x: list(x) if x is not None else [])
    historias = db.cargar_tabla("historias")
    for c in ("medios", "temas", "paises", "ids", "paises_medios"):
        historias[c] = historias[c].map(list)
    nota_pais = db.cargar_tabla("nota_pais")
    return notas, historias, nota_pais


@st.cache_resource(show_spinner="Cargando modelo de búsqueda…")
def modelo_busqueda():
    from radar.nlp import modelo
    return modelo()


@st.cache_data(ttl=3600, show_spinner=False)
def embeddings_busqueda():
    mat, ids = db.cargar_embeddings("emb", 384)
    return mat, {k: i for i, k in enumerate(ids)}


notas, historias, nota_pais = cargar()
NOMBRE = nombres_iso()
if notas.empty:
    st.error("Todavía no hay datos. Corre `python recolectar.py` y `python procesar.py`.")
    st.stop()

# ------------------------------------------------------------------ filtros
st.sidebar.title("🧭 Radar Global")
st.sidebar.caption("Noticias internacionales organizadas por problema global y país.")
fmin, fmax = notas["fecha"].min().date(), notas["fecha"].max().date()
rango = st.sidebar.date_input("Rango de fechas", value=(max(fmin, fmax - timedelta(days=6)), fmax),
                              min_value=fmin, max_value=fmax, format="DD/MM/YYYY")
if isinstance(rango, tuple) and len(rango) == 2:
    desde, hasta = rango
else:
    desde = hasta = rango[0] if isinstance(rango, tuple) else rango
temas_sel = st.sidebar.multiselect("Problema global", list(TEMAS), placeholder="Todos")
region_sel = st.sidebar.selectbox("Región", ["Todas"] + list(REGIONES))
paises_disp = sorted({p for ps in notas["paises"] for p in ps if region_sel == "Todas" or REGION_DE.get(p) == region_sel},
                     key=lambda p: NOMBRE.get(p, p))
paises_sel = st.sidebar.multiselect("País", paises_disp, format_func=lambda p: NOMBRE.get(p, p),
                                    placeholder="Todos", key="paises_sel")
medios_sel = st.sidebar.multiselect("Medio", sorted(notas["medio"].unique()), placeholder="Todos")
incluir_slug = st.sidebar.toggle("Incluir notas del histórico (título reconstruido de la URL)", value=True,
                                 help="Las notas anteriores a la puesta en marcha del recolector vienen de los "
                                      "sitemaps de cada medio: solo tenemos URL y fecha, y el título se reconstruye "
                                      "del enlace (sin tildes en algunos medios).")


def filtrar(df: pd.DataFrame, con_fecha: bool = True, con_temas: bool = True) -> pd.DataFrame:
    m = pd.Series(True, index=df.index)
    if con_fecha:
        m &= df["fecha"].dt.date.between(desde, hasta)
    if temas_sel and con_temas:
        m &= df["temas"].map(lambda ts: any(t in ts for t in temas_sel))
    if region_sel != "Todas":
        m &= df["paises"].map(lambda ps: any(REGION_DE.get(p) == region_sel for p in ps))
    if paises_sel:
        m &= df["paises"].map(lambda ps: any(p in ps for p in paises_sel))
    if medios_sel:
        m &= df["medio"].isin(medios_sel)
    if not incluir_slug:
        m &= ~df["titulo_reconstruido"].astype(bool)
    return df[m]


sel = filtrar(notas)
st.sidebar.markdown(f"**{len(sel):,}** notas · **{sel['medio'].nunique()}** medios".replace(",", "."))
st.sidebar.markdown(f"<span class='aviso'>Datos del {fmin:%d/%m/%Y} al {fmax:%d/%m/%Y}. "
                    "Resúmenes automáticos (extractivos): pueden contener errores. Siempre abre la nota original.</span>",
                    unsafe_allow_html=True)


def chips(lista, clase="chip"):
    return "".join(f"<span class='{clase}'>{x}</span>" for x in lista)


def tarjeta_historia(h: pd.Series, notas_h: pd.DataFrame, abierta: bool = False):
    temas_h = [f"{ICONO_TEMA.get(t, '')} {t}" for t in h["temas"][:2]]
    paises_h = ", ".join(NOMBRE.get(p, p) for p in h["paises"][:4])
    fecha = h["fecha_inicio"].strftime("%d/%m") + ("" if h["fecha_inicio"].date() == h["fecha_fin"].date()
                                                   else " – " + h["fecha_fin"].strftime("%d/%m"))
    resumen = h["resumen"] if isinstance(h["resumen"], str) and h["resumen"] != h["titulo"] else ""
    st.markdown(f"""<div class='tarjeta'><h4>{h['titulo']}</h4>
      <div class='meta'>{fecha} · {h['n_notas']} notas en {h['n_medios']} medio(s) · {paises_h}</div>
      <div style='margin:6px 0'>{chips(temas_h)}</div>
      <div>{resumen}</div>
      <div style='margin-top:6px'>{chips(h['medios'], 'chip chip-medio')}</div></div>""", unsafe_allow_html=True)
    with st.expander(f"Ver las {len(notas_h)} notas originales", expanded=abierta):
        for _, n in notas_h.sort_values("fecha").iterrows():
            marca = " ⓡ" if n["titulo_reconstruido"] else ""
            st.markdown(f"- **{n['medio']}** ({n['fecha']:%d/%m}): [{n['titulo']}]({n['url']}){marca}")


def historias_de(df_notas: pd.DataFrame) -> pd.DataFrame:
    ids = set(df_notas["id"])
    h = historias[historias["ids"].map(lambda xs: any(i in ids for i in xs))].copy()
    h["n_sel"] = h["ids"].map(lambda xs: sum(i in ids for i in xs))
    return h.sort_values(["n_medios", "n_notas", "fecha_fin"], ascending=False)


st.title("Radar Global")
st.caption("Qué está pasando en el mundo, según periódicos de distintas regiones · Semillero de Estudios Globales")

tabs = st.tabs(["📰 Historias", "🗺️ Mapa", "🔎 Buscar", "🆚 Comparar medios", "🌡️ Termómetro",
                "📋 Briefing para clase", "🧩 Mapa temático", "ℹ️ Acerca de"])

# ------------------------------------------------------------------ historias
with tabs[0]:
    hs = historias_de(sel)
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Notas", f"{len(sel):,}".replace(",", "."))
    c2.metric("Historias", f"{len(hs):,}".replace(",", "."))
    c3.metric("Cubiertas por 2+ medios", f"{int((hs['n_medios'] >= 2).sum()):,}".replace(",", "."))
    top_p = pd.Series([p for ps in sel["paises"] for p in ps]).value_counts()
    c4.metric("País más mencionado", NOMBRE.get(top_p.index[0], top_p.index[0]) if len(top_p) else "—")
    solo_multi = st.checkbox("Solo historias cubiertas por 2 o más medios", value=True)
    if solo_multi:
        hs = hs[hs["n_medios"] >= 2]
    n_mostrar = st.slider("Cuántas historias mostrar", 5, 50, 12)
    for _, h in hs.head(n_mostrar).iterrows():
        tarjeta_historia(h, notas[notas["id"].isin(h["ids"])])
    if hs.empty:
        st.info("No hay historias con estos filtros. Prueba ampliar el rango de fechas o quitar filtros.")

# ------------------------------------------------------------------ mapa
with tabs[1]:
    st.subheader("¿Dónde se concentra la atención?")
    ids_sel = set(sel["id"])
    np_sel = nota_pais[nota_pais["id"].isin(ids_sel)]
    conteo = np_sel.groupby("iso3")["id"].nunique().reset_index(name="notas")
    conteo["pais"] = conteo["iso3"].map(lambda p: NOMBRE.get(p, p))
    conteo["porcentaje"] = 100 * conteo["notas"] / max(len(sel), 1)
    escala = st.radio("Escala de color", ["Lineal", "Logarítmica (muestra mejor a los países con pocas notas)"],
                      horizontal=True)
    conteo["color"] = np.log10(conteo["notas"]) if escala.startswith("Log") else conteo["notas"]
    conteo = conteo[conteo["iso3"] != "ATA"]
    fig = px.choropleth(conteo, locations="iso3", color="color", hover_name="pais",
                        hover_data={"notas": True, "porcentaje": ":.1f", "iso3": False, "color": False},
                        color_continuous_scale=["#D7EBE2", "#7FBFA6", "#0F7B5F", "#053528"],
                        labels={"color": "notas" if escala == "Lineal" else "log₁₀ notas"})
    fig.update_geos(showcountries=True, countrycolor="#FFFFFF", showframe=False, projection_type="natural earth",
                    showocean=True, oceancolor="#EAF1F7", landcolor="#D9D9D9", showland=True, showcoastlines=False,
                    projection_rotation=dict(lon=0), lataxis_range=[-57, 84], lonaxis_range=[-180, 180])
    fig.update_layout(height=520, margin=dict(l=0, r=0, t=10, b=0), coloraxis_colorbar=dict(title=""))
    evento = st.plotly_chart(fig, use_container_width=True, on_select="rerun", key="mapa",
                             selection_mode="points")
    st.caption("Cada nota cuenta una vez por cada país que menciona (título o resumen). Gris = ninguna nota. "
               "Haz clic en un país para ver sus historias, o elígelo abajo.")
    pais_click = None
    try:
        pts = evento.selection.points if evento else []
        if pts:
            pais_click = pts[0].get("location")
    except Exception:
        pais_click = None
    opciones = conteo.sort_values("notas", ascending=False)["iso3"].tolist()
    pais_elegido = st.selectbox("País", opciones, index=opciones.index(pais_click) if pais_click in opciones else 0,
                                format_func=lambda p: f"{NOMBRE.get(p, p)} ({int(conteo.set_index('iso3').loc[p, 'notas'])} notas)") if opciones else None
    if pais_elegido:
        cA, cB = st.columns([1, 2])
        with cA:
            st.markdown(f"#### {NOMBRE.get(pais_elegido, pais_elegido)}")
            sub = sel[sel["paises"].map(lambda ps: pais_elegido in ps)]
            temas_p = pd.Series([t for ts in sub["temas"] for t in ts]).value_counts()
            if len(temas_p):
                f2 = px.bar(temas_p.iloc[::-1], orientation="h", color_discrete_sequence=[AZUL],
                            labels={"value": "notas", "index": ""})
                f2.update_layout(height=320, showlegend=False, margin=dict(l=0, r=0, t=0, b=0), yaxis_title="")
                st.plotly_chart(f2, use_container_width=True)
            st.markdown("**Medios que más lo cubren**")
            st.dataframe(sub["medio"].value_counts().rename("notas"), use_container_width=True)
        with cB:
            for _, h in historias_de(sub).head(6).iterrows():
                tarjeta_historia(h, notas[notas["id"].isin(h["ids"])])
    with st.expander("Atención por región"):
        reg = np_sel.assign(region=np_sel["iso3"].map(REGION_DE)).groupby("region")["id"].nunique()
        reg = (100 * reg / max(len(sel), 1)).sort_values()
        f3 = px.bar(reg, orientation="h", color_discrete_sequence=[NARANJA], labels={"value": "% de notas", "region": ""})
        f3.update_layout(height=360, showlegend=False)
        st.plotly_chart(f3, use_container_width=True)

# ------------------------------------------------------------------ búsqueda
with tabs[2]:
    st.subheader("Búsqueda por significado")
    st.caption("Escribe una idea: encuentra notas aunque no usen esas palabras, en español o inglés.")
    q = st.text_input("¿Qué quieres buscar?", placeholder="tensiones comerciales entre China y EE. UU.")
    ignorar_filtros = st.checkbox("Buscar en todo el periodo (ignorar filtros)", value=False)
    if q:
        mat, idx = embeddings_busqueda()
        base = notas if ignorar_filtros else sel
        base = base[base["id"].isin(idx)]
        if base.empty:
            st.info("No hay notas para buscar con estos filtros.")
        else:
            qv = modelo_busqueda().encode([q], normalize_embeddings=True)[0]
            E = mat[[idx[i] for i in base["id"]]]
            sims = E @ qv
            orden = np.argsort(-sims)[:25]
            for k in orden:
                n = base.iloc[k]
                temas_n = ", ".join(n["temas"][:2]) or "sin tema"
                st.markdown(f"**{sims[k]:.2f}** · [{n['titulo']}]({n['url']}) — *{n['medio']}*, "
                            f"{n['fecha']:%d/%m/%Y} · <span class='meta'>{temas_n}</span>", unsafe_allow_html=True)

# ------------------------------------------------------------------ comparar
with tabs[3]:
    st.subheader("¿Cuentan los medios la misma historia de forma distinta?")
    multi = historias_de(sel)
    multi = multi[multi["n_medios"] >= 3].head(60)
    if multi.empty:
        st.info("No hay historias cubiertas por 3+ medios con estos filtros.")
    else:
        elegido = st.selectbox("Historia", multi["historia_id"],
                               format_func=lambda h: f"{multi.set_index('historia_id').loc[h, 'titulo'][:90]} "
                                                     f"({multi.set_index('historia_id').loc[h, 'n_medios']} medios)")
        h = multi.set_index("historia_id").loc[elegido]
        nh = notas[notas["id"].isin(h["ids"])].sort_values("fecha")
        st.markdown(f"<span class='aviso'>{h['resumen']}</span>", unsafe_allow_html=True)
        cols = st.columns(min(4, nh["medio"].nunique()))
        for k, (medio, g) in enumerate(nh.groupby("medio")):
            with cols[k % len(cols)]:
                st.markdown(f"<div class='tarjeta'><div class='meta'>{medio} · {g.iloc[0]['pais_medio']}</div>"
                            + "".join(f"<p><a href='{r.url}' target='_blank'>{r.titulo}</a><br>"
                                      f"<span class='meta'>{r.fecha:%d/%m %H:%M}{' · ⓡ' if r.titulo_reconstruido else ''}</span></p>"
                                      for r in g.itertuples()) + "</div>", unsafe_allow_html=True)
    st.markdown("---")
    st.markdown("#### ¿Qué peso le da cada medio a cada problema global?")
    st.caption("Porcentaje de las notas de cada medio (en el periodo) que tratan cada tema. Se comparan proporciones, "
               "no conteos, porque los medios publican cantidades muy distintas.")
    base = filtrar(notas, con_temas=False)
    ex = base[["medio", "temas"]].explode("temas").dropna()
    tabla = (pd.crosstab(ex["medio"], ex["temas"]).div(base["medio"].value_counts(), axis=0) * 100).round(1)
    if not tabla.empty:
        fig = px.imshow(tabla, color_continuous_scale=["#F4F1EA", "#A9C7BA", "#0F7B5F", "#053528"], aspect="auto",
                        text_auto=".0f", labels={"color": "% notas"})
        fig.update_layout(height=420, xaxis_title="", yaxis_title="", margin=dict(l=0, r=0, t=10, b=0))
        fig.update_xaxes(tickangle=-30)
        st.plotly_chart(fig, use_container_width=True)

# ------------------------------------------------------------------ termómetro
with tabs[4]:
    st.subheader("Termómetro: cómo sube o baja cada problema global")
    base = filtrar(notas, con_fecha=False)
    base = base.assign(semana=base["fecha"].dt.tz_localize(None).dt.to_period("W-SUN").dt.start_time)
    tot = base.groupby("semana").size()
    ex = base[["semana", "temas"]].explode("temas").dropna()
    serie = (ex.groupby(["semana", "temas"]).size().unstack(fill_value=0).div(tot, axis=0) * 100)
    ver = st.multiselect("Temas a mostrar", list(TEMAS), default=temas_sel or list(TEMAS)[:5], key="termo")
    if not serie.empty and ver:
        larga = serie[[c for c in ver if c in serie]].reset_index().melt("semana", var_name="tema", value_name="pct")
        fig = px.line(larga, x="semana", y="pct", color="tema", markers=True, color_discrete_sequence=PALETA,
                      labels={"pct": "% de las notas de la semana", "semana": "semana que empieza el"})
        fig.update_layout(height=460, legend=dict(orientation="h", y=-0.25))
        st.plotly_chart(fig, use_container_width=True)
        st.caption("Ojo: la última semana puede estar incompleta, y antes de que arrancara el recolector solo hay "
                   "histórico para 5 medios. El porcentaje se calcula sobre todas las notas de la semana.")

# ------------------------------------------------------------------ briefing
with tabs[5]:
    st.subheader("Briefing para clase (lectura de 5 minutos)")
    cA, cB, cC = st.columns(3)
    modo = cA.radio("Sobre", ["Un problema global", "Un país"], horizontal=False)
    if modo == "Un problema global":
        foco = cB.selectbox("Tema", list(TEMAS))
    else:
        top_paises = pd.Series([p for ps in notas["paises"] for p in ps]).value_counts().index.tolist()
        foco = cB.selectbox("País", top_paises, format_func=lambda p: NOMBRE.get(p, p))
    dias = cC.selectbox("Periodo", [7, 14, 30], format_func=lambda d: f"últimos {d} días")
    fin = notas["fecha"].max()
    sub = notas[notas["fecha"] >= fin - pd.Timedelta(days=dias)]
    sub = sub[sub["temas"].map(lambda ts: foco in ts)] if modo == "Un problema global" else sub[sub["paises"].map(lambda ps: foco in ps)]
    nombre_foco = foco if modo == "Un problema global" else NOMBRE.get(foco, foco)
    hs = historias_de(sub).head(5)
    lineas = [f"### Briefing: {nombre_foco}",
              f"*{(fin - pd.Timedelta(days=dias)):%d/%m/%Y} – {fin:%d/%m/%Y} · {len(sub)} notas de {sub['medio'].nunique()} medios*", ""]
    if modo == "Un problema global":
        pp = pd.Series([p for ps in sub["paises"] for p in ps]).value_counts().head(5)
        lineas.append("**Países más mencionados:** " + ", ".join(f"{NOMBRE.get(p, p)} ({n})" for p, n in pp.items()))
    else:
        tt = pd.Series([t for ts in sub["temas"] for t in ts]).value_counts().head(4)
        lineas.append("**Temas principales:** " + ", ".join(f"{t} ({n})" for t, n in tt.items()))
    lineas += ["", "#### Las historias más cubiertas", ""]
    for k, (_, h) in enumerate(hs.iterrows(), 1):
        resumen = h["resumen"] if isinstance(h["resumen"], str) and h["resumen"] != h["titulo"] else ""
        lineas.append(f"**{k}. {h['titulo']}** ({h['n_medios']} medios: {', '.join(h['medios'])})")
        if resumen:
            lineas.append(f"> {resumen}")
            lineas.append("")
        enl = notas[notas["id"].isin(h["ids"])].drop_duplicates("medio").head(3)
        lineas.append("Leer: " + " · ".join(f"[{r.medio}]({r.url})" for r in enl.itertuples()))
        lineas.append("")
    lineas += ["#### Para discutir en clase",
               f"- ¿Qué medios cubren más «{nombre_foco}» y desde qué país escriben?",
               "- Compara dos titulares de la misma historia: ¿qué palabras eligen? ¿a quién citan?",
               "- ¿Qué actores aparecen y cuáles faltan?", "",
               "*Resumen automático (extractivo) generado por Radar Global. Verifica en las notas originales.*"]
    texto = "\n".join(lineas)
    st.markdown(texto)
    st.download_button("⬇️ Descargar briefing (.md)", texto, file_name=f"briefing_{nombre_foco}.md".replace(" ", "_"))

# ------------------------------------------------------------------ mapa temático
with tabs[6]:
    st.subheader("Mapa temático: ¿de qué se habla, sin categorías previas?")
    mt = db.cargar_tabla("mapa_tematico")
    if mt.empty:
        st.info("Corre `python mapa_tematico.py` para calcularlo (K-means + c-TF-IDF + UMAP).")
    else:
        mt = mt.merge(notas[["id", "titulo", "medio", "fecha"]], on="id")
        mt = mt[mt["fecha"].dt.date.between(desde, hasta)] if st.checkbox("Aplicar el rango de fechas", value=False) else mt
        fig = px.scatter(mt, x="x", y="y", color="etiqueta", hover_name="titulo", hover_data={"medio": True, "x": False, "y": False},
                         opacity=0.55, color_discrete_sequence=px.colors.qualitative.Safe + px.colors.qualitative.Pastel)
        fig.update_traces(marker=dict(size=4))
        fig.update_layout(height=640, legend=dict(font=dict(size=10)), xaxis_visible=False, yaxis_visible=False)
        st.plotly_chart(fig, use_container_width=True)
        st.dataframe(mt.groupby("etiqueta").size().sort_values(ascending=False).rename("notas"), use_container_width=True)

# ------------------------------------------------------------------ acerca de
with tabs[7]:
    st.markdown(f"""
### Cómo funciona
1. **Recolección** cada 6 horas (GitHub Actions): RSS de la sección internacional de cada medio, más el
   histórico de 8 semanas desde los *sitemaps* oficiales de 5 medios.
2. **Limpieza**: URLs normalizadas, duplicados por URL y casi-duplicados por similitud de embeddings.
3. **Países**: spaCy + diccionario español/inglés → ISO-3 (nombres, gentilicios, capitales, líderes).
4. **Problemas globales**: similitud de embeddings (Qwen3-Embedding-0.6B) con descripciones de cada tema.
   Acierto en 100 notas etiquetadas a mano que no se usaron para ajustar: ver `hallazgos.md`.
5. **Historias**: notas sobre el mismo hecho (ventana de 3 días) agrupadas con embeddings multilingües.
6. **Resumen**: 2–3 frases de los resúmenes de los medios más cercanas al centro de la historia.

### Reglas
- Respetamos robots.txt y los términos de cada sitio; no descargamos el texto de las notas.
- Mostramos título, resumen corto y **enlace al original**. ⓡ = título reconstruido desde la URL.
- Los resúmenes y clasificaciones son automáticos y pueden equivocarse.

### Medios
{", ".join(sorted(notas['medio'].unique()))}.
""")
