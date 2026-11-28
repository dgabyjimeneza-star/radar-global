"""Embeddings, clasificación por problema global, historias y resúmenes.

Modelo por defecto: paraphrase-multilingual-MiniLM-L12-v2 (384 dimensiones,
corre en CPU, entiende español e inglés en el mismo espacio: una nota en
inglés y otra en español sobre el mismo hecho quedan cerca).
"""
from __future__ import annotations

import os
from functools import lru_cache

import numpy as np
import pandas as pd

MODELO = os.environ.get("RADAR_MODELO", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")

# ---------------------------------------------------------------- categorías
# Cada problema global tiene varias descripciones (español e inglés). El
# puntaje de una nota para una categoría es el promedio de sus 2 descripciones
# más parecidas: así una categoría amplia ("derechos humanos") puede cubrir
# varias caras sin diluirse.
TEMAS = {
    "Conflictos armados y seguridad": [
        "guerra, combates, ataques militares, bombardeos y ofensivas entre ejércitos",
        "conflicto armado, milicias, grupos rebeldes, terrorismo y víctimas civiles",
        "alto el fuego, tregua y negociaciones de paz para terminar una guerra",
        "war, airstrikes, troops, drones and missile attacks killing people",
        "armed conflict, insurgents, militants, terror attack, ceasefire talks",
        "defensa nacional, gasto militar, armas, misiles y tensiones de seguridad",
        "espionaje, sabotaje, narcotráfico, crimen organizado y amenazas a la seguridad nacional",
        "spies, espionage, sabotage of infrastructure, drug cartels, organized crime",
    ],
    "Migración y refugiados": [
        "migrantes y refugiados cruzan la frontera, deportaciones y asilo",
        "crisis migratoria, desplazados internos y campamentos de refugiados",
        "naufragio de una embarcación con migrantes en el mar",
        "migrants, asylum seekers, deportation flights and border crossings",
        "refugees and displaced people fleeing violence, UNHCR",
        "política migratoria, visados, redadas contra inmigrantes indocumentados",
    ],
    "Cambio climático y medio ambiente": [
        "cambio climático, calentamiento global, emisiones de carbono y la COP",
        "inundaciones, sequías, olas de calor, huracanes y desastres naturales extremos",
        "deforestación, biodiversidad, contaminación y protección del medio ambiente",
        "climate change, global warming, carbon emissions, climate summit",
        "extreme weather, floods, wildfires, drought, storms and climate disasters",
        "environment, pollution, deforestation, wildlife and conservation",
    ],
    "Democracia, elecciones y autoritarismo": [
        "elecciones presidenciales, votación, campaña electoral, candidatos y resultados",
        "golpe de Estado, autoritarismo, represión de la oposición y crisis política",
        "parlamento, gobierno, primer ministro, coalición y crisis de gobierno",
        "elections, voters, ballots, polls, campaign and election results",
        "coup, authoritarian regime, opposition leaders jailed, protests against government",
        "political crisis, parliament vote, impeachment, prime minister resigns",
    ],
    "Derechos humanos": [
        "violaciones de derechos humanos, tortura, desapariciones y ejecuciones",
        "libertad de prensa, periodistas detenidos, presos políticos y censura",
        "derechos de las mujeres, minorías, población LGBT e indígenas; discriminación",
        "human rights abuses, torture, political prisoners and crackdown on activists",
        "genocide, war crimes, international criminal court, accountability",
        "women's rights, minorities, freedom of speech, discrimination",
    ],
    "Economía global, comercio y aranceles": [
        "aranceles, guerra comercial, acuerdos de libre comercio y exportaciones",
        "inflación, crecimiento económico, recesión, bancos centrales y tasas de interés",
        "deuda, FMI, mercados financieros, inversión y crisis económica",
        "tariffs, trade war, trade deal, exports, imports and sanctions",
        "economy, inflation, GDP growth, interest rates, recession, markets",
        "sanciones económicas, empresas, cadenas de suministro y presupuesto público",
    ],
    "Energía y recursos": [
        "petróleo, gas, OPEP, precios de la energía y oleoductos",
        "minería, litio, tierras raras, agua y recursos naturales estratégicos",
        "energía nuclear, renovables, electricidad y transición energética",
        "oil, gas, OPEC, energy prices, pipelines and LNG",
        "critical minerals, mining, lithium, rare earths and natural resources",
        "nuclear power plant, renewables, solar, power grid, energy security",
    ],
    "Salud global": [
        "epidemia, brote de enfermedad, vacunas y la Organización Mundial de la Salud",
        "hospitales, sistemas de salud, hambre, desnutrición y crisis sanitaria",
        "cólera, dengue, mpox, ébola, gripe aviar y pandemias",
        "disease outbreak, vaccine, WHO, epidemic and public health",
        "hospitals, health care, famine, malnutrition and medical aid",
        "drogas, salud mental, cáncer, medicamentos y tratamientos",
    ],
    "Tecnología, IA y gobernanza digital": [
        "inteligencia artificial, regulación de la IA, chips y semiconductores",
        "ciberataques, hackers, desinformación, redes sociales y privacidad",
        "grandes tecnológicas, internet, satélites, espacio y carrera tecnológica",
        "artificial intelligence, AI regulation, chips, semiconductors",
        "cyberattack, hacking, disinformation, social media platforms, data privacy",
        "big tech companies, tech rivalry, space launch, satellites, internet shutdown",
    ],
    "Organismos multilaterales y diplomacia": [
        "Naciones Unidas, Consejo de Seguridad, OTAN, Unión Europea, BRICS, OEA",
        "cumbre de líderes, visita oficial, reunión diplomática y relaciones bilaterales",
        "embajadores, cancilleres, acuerdos internacionales y negociaciones diplomáticas",
        "United Nations, Security Council, NATO, European Union, G20 summit",
        "diplomatic talks, foreign minister visit, summit, bilateral relations",
        "international agreement, treaty, envoy, peace mediation, diplomacy",
    ],
}
# Categoría "comodín": si una nota se parece más a esto que a cualquier
# problema global, no recibe tema (sucesos, farándula, deportes, curiosidades).
OTROS = [
    "crimen local, asesinato, robo, accidente de tránsito, policía y sucesos",
    "famosos, farándula, música, cine, premios, deportes y fútbol",
    "curiosidades científicas, animales, salud personal, estilo de vida y viajes",
    "el papa, religión, cultura, libros, historia, aniversarios y obituarios",
    "local crime, murder trial, accident, celebrity news, sports results",
    "science curiosity, animals, lifestyle, culture, religion, obituary",
    "terremoto, sismo, incendio, accidente aéreo o rescate de personas",
]
# Calibración ajustada SOLO con las 100 notas de "desarrollo" (validacion/):
# el modelo tendía a meter sucesos y notas de interés humano en Migración y
# Derechos humanos, y casi nunca decía "ninguno".
SESGO_OTROS = 0.08
AJUSTES = {"Migración y refugiados": -0.05, "Derechos humanos": -0.04}
UMBRAL = float(os.environ.get("RADAR_UMBRAL", "0.42"))     # puntaje mínimo
MARGEN = float(os.environ.get("RADAR_MARGEN", "0.02"))     # otras categorías cercanas a la mejor


@lru_cache(maxsize=1)
def modelo():
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(MODELO, device="cpu")


def embeber(textos: list[str], batch: int = 128) -> np.ndarray:
    if not textos:
        return np.zeros((0, 384), dtype=np.float32)
    return modelo().encode(textos, batch_size=batch, normalize_embeddings=True,
                           show_progress_bar=len(textos) > 2000).astype(np.float32)


def texto_para_embedding(titulo: str, resumen: str) -> str:
    return f"{titulo}. {resumen}".strip(". ") if resumen else titulo


# ---------------------------------------------------------------- clasificación
# ---- modelo para clasificar: Qwen3-Embedding-0.6B (mejor acierto en la
# validación; ver validacion/). Necesita una instrucción delante del texto.
MODELO_TEMAS = os.environ.get("RADAR_MODELO_TEMAS", "Qwen/Qwen3-Embedding-0.6B")
INSTRUCCION = "Instruct: Identify the global political issue this news headline is about\nQuery: "


@lru_cache(maxsize=1)
def modelo_temas():
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(MODELO_TEMAS, device="cpu")


def embeber_para_temas(textos: list[str], batch: int = 32) -> np.ndarray:
    if not textos:
        return np.zeros((0, 1024), dtype=np.float32)
    return modelo_temas().encode([INSTRUCCION + t for t in textos], batch_size=batch,
                                 normalize_embeddings=True, show_progress_bar=len(textos) > 1000).astype(np.float32)


@lru_cache(maxsize=1)
def _prototipos() -> tuple[list[str], list[np.ndarray]]:
    nombres = list(TEMAS) + ["_otros"]
    descr = {**TEMAS, "_otros": OTROS}
    m = modelo_temas()
    return nombres, [m.encode(descr[n], normalize_embeddings=True) for n in nombres]


def puntajes_temas(emb_temas: np.ndarray) -> pd.DataFrame:
    """Matriz notas x temas con la similitud (promedio de las 2 descripciones
    más parecidas de cada tema). Incluye la columna "_otros"."""
    nombres, protos = _prototipos()
    cols = {}
    for n, P in zip(nombres, protos):
        s = emb_temas @ P.T
        cols[n] = np.sort(s, axis=1)[:, -2:].mean(axis=1)
    return pd.DataFrame(cols)


def asignar_temas(punt: pd.DataFrame, umbral: float = UMBRAL, margen: float = MARGEN) -> list[list[str]]:
    """Una nota recibe la mejor categoría si supera el umbral, más las que
    estén a menos de `margen` de la mejor (puede tener varias o ninguna).
    Si gana la categoría comodín "_otros", la nota queda sin tema."""
    otros = punt["_otros"].to_numpy() + SESGO_OTROS if "_otros" in punt else np.full(len(punt), -1.0)
    punt = punt[[c for c in punt.columns if c != "_otros"]].copy()
    for tema, aj in AJUSTES.items():
        if tema in punt:
            punt[tema] = punt[tema] + aj
    M = punt.to_numpy()
    nombres = list(punt.columns)
    mejor = M.max(axis=1)
    salida = []
    for i in range(len(M)):
        if mejor[i] < umbral or otros[i] > mejor[i]:
            salida.append([])
            continue
        idx = np.where((M[i] >= umbral) & (M[i] >= mejor[i] - margen))[0]
        idx = idx[np.argsort(-M[i, idx])]
        salida.append([nombres[j] for j in idx])
    return salida


# ---------------------------------------------------------------- historias
def agrupar_historias(df: pd.DataFrame, emb: np.ndarray, umbral: float = 0.66,
                      ventana_dias: int = 3) -> np.ndarray:
    """Agrupamiento en línea: las notas se recorren por fecha y cada una se une
    a la historia activa (abierta hace menos de `ventana_dias`) cuyo centro
    sea más parecido, si la similitud supera `umbral`; si no, abre una
    historia nueva. La ventana se cuenta desde la primera nota de la historia
    para que un tema largo (p. ej. la guerra en Ucrania) no se vuelva una sola
    "historia" infinita. El id de la historia sale de su primera nota, así que es
    estable entre corridas.

    df debe estar ordenado por fecha y alineado con emb."""
    n, d = emb.shape
    fechas = pd.to_datetime(df["fecha"], utc=True).dt.tz_localize(None).to_numpy().astype("datetime64[s]").astype(np.int64)
    ventana = ventana_dias * 86400
    sumas = np.zeros((n, d), dtype=np.float32)
    centros = np.zeros((n, d), dtype=np.float32)
    inicio = np.zeros(n, dtype=np.int64)
    ids_h: list[str] = []
    asign = np.empty(n, dtype=object)
    nh = 0
    for i in range(n):
        e = emb[i]
        j_mejor, mejor = -1, -1.0
        if nh:
            activos = np.nonzero(fechas[i] - inicio[:nh] <= ventana)[0]
            if len(activos):
                sims = centros[activos] @ e
                k = int(np.argmax(sims))
                mejor, j_mejor = float(sims[k]), int(activos[k])
        if mejor >= umbral:
            sumas[j_mejor] += e
            centros[j_mejor] = sumas[j_mejor] / np.linalg.norm(sumas[j_mejor])
            asign[i] = ids_h[j_mejor]
        else:
            sumas[nh] = e
            centros[nh] = e
            inicio[nh] = fechas[i]
            ids_h.append(f"h{pd.Timestamp(df['fecha'].iloc[i]).strftime('%Y%m%d')}-{df['id'].iloc[i][:8]}")
            asign[i] = ids_h[-1]
            nh += 1
    return asign


# ---------------------------------------------------------------- resumen
def resumen_extractivo(frases: list[str], emb_frases: np.ndarray, centro: np.ndarray,
                       k: int = 3, max_sim: float = 0.75) -> list[str]:
    """Escoge hasta k frases cercanas al centro de la historia, evitando
    frases casi repetidas (MMR simple)."""
    if not frases:
        return []
    orden = np.argsort(-(emb_frases @ centro))
    elegidas: list[int] = []
    for i in orden:
        if all(float(emb_frases[i] @ emb_frases[j]) < max_sim for j in elegidas):
            elegidas.append(int(i))
        if len(elegidas) == k:
            break
    return [frases[i] for i in elegidas]
