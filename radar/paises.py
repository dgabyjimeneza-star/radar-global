"""Detección de países mencionados en una nota.

Combina tres cosas:
1. Un diccionario español/inglés -> ISO-3: nombres oficiales (pycountry, con
   traducciones al español), nombres comunes, gentilicios ("ucraniano" -> UKR),
   capitales y ciudades frecuentes en la prensa ("Jartum" -> SDN), y algunos
   líderes y actores muy ligados a un país ("Putin" -> RUS, "hutíes" -> YEM).
2. spaCy (es_core_news_md / en_core_web_md) para extraer entidades de lugar,
   personas y organizaciones, y para desambiguar palabras dudosas: en inglés
   "Georgia", "Jordan", "Chad" o "Turkey" solo cuentan si spaCy las marca como
   lugar.
3. Un peso por mención: título x2, resumen x1; líderes y ciudades valen la
   mitad que el nombre del país. El país principal es el de mayor peso.
"""
from __future__ import annotations

import gettext
import re
from collections import defaultdict
from functools import lru_cache

import pycountry

from .limpieza import normalizar_para_comparar

# ------------------------------------------------------------------ términos
# Expresiones regulares sobre texto normalizado (minúsculas, sin tildes).
# Sufijos de gentilicio: (o|a|os|as), (es|esa|eses|esas), etc.
O = "(o|a|os|as)"
ES = "(es|esa|eses|esas)"
I = "(i|ies|is)"
EN_S = "(s)?"

NOMBRES_EXTRA = {
    "USA": ["estados unidos", "ee uu", "eeuu", "united states", "america's", "u s a"],
    "GBR": ["reino unido", "gran bretana", "britain", "great britain", "united kingdom", "inglaterra", "england", "escocia", "scotland", "gales", "wales", "irlanda del norte", "northern ireland"],
    "RUS": ["rusia", "russia", "federacion rusa"],
    "UKR": ["ucrania", "ukraine"],
    "CHN": ["china", "republica popular china"],
    "TWN": ["taiwan", "taiwan's"],
    "KOR": ["corea del sur", "south korea", "korea"],
    "PRK": ["corea del norte", "north korea"],
    "IRN": ["iran", "persia"],
    "SYR": ["siria", "syria"],
    "PSE": ["palestina", "palestine", "territorios palestinos", "palestinian territories", "franja de gaza", "gaza strip", "gaza", "cisjordania", "west bank"],
    "ISR": ["israel"],
    "VEN": ["venezuela"],
    "BOL": ["bolivia"],
    "COD": ["republica democratica del congo", "democratic republic of the congo", "democratic republic of congo", "rd congo", "rdc", "congo"],
    "COG": ["republica del congo", "republic of the congo", "congo brazzaville"],
    "CIV": ["costa de marfil", "ivory coast", "cote d ivoire"],
    "CZE": ["republica checa", "chequia", "czech republic", "czechia"],
    "TUR": ["turquia", "turkiye", "turkey"],
    "MMR": ["myanmar", "birmania", "burma"],
    "NLD": ["paises bajos", "holanda", "netherlands", "holland"],
    "VAT": ["vaticano", "vatican", "santa sede", "holy see"],
    "XKX": ["kosovo"],
    "LAO": ["laos"],
    "VNM": ["vietnam", "viet nam"],
    "MDA": ["moldavia", "moldova"],
    "SWZ": ["esuatini", "eswatini", "suazilandia"],
    "CPV": ["cabo verde", "cape verde"],
    "TLS": ["timor oriental", "east timor", "timor leste"],
    "MKD": ["macedonia del norte", "north macedonia"],
    "BIH": ["bosnia"],
    "ARE": ["emiratos arabes unidos", "emiratos arabes", "united arab emirates", "emiratos", "emirates"],
    "SAU": ["arabia saudita", "arabia saudi", "saudi arabia"],
    "SSD": ["sudan del sur", "south sudan"],
    "ZAF": ["sudafrica", "south africa"],
    "CAF": ["republica centroafricana", "central african republic"],
    "DOM": ["republica dominicana", "dominican republic"],
    "GNQ": ["guinea ecuatorial", "equatorial guinea"],
    "PNG": ["papua nueva guinea", "papua new guinea"],
    "GNB": ["guinea bissau"],
    "TTO": ["trinidad y tobago", "trinidad and tobago"],
    "BRN": ["brunei"],
    "SYC": ["seychelles"],
    "FSM": ["micronesia"],
    "HKG": ["hong kong"],
    "PRI": ["puerto rico"],
    "GRL": ["groenlandia", "greenland"],
}

ABREVIATURAS_MAYUS = {  # solo cuentan escritas en mayúsculas (o en slugs)
    "USA": ["US", "U.S.", "USA", "EE.UU.", "EE. UU.", "EEUU"],
    "GBR": ["UK", "U.K."],
    "ARE": ["UAE", "EAU"],
    "COD": ["DRC", "RDC"],
}

GENTILICIOS = {
    "USA": ["estadounidense(s)?", "norteamerican" + O, "(?<!latin )(?<!south )(?<!central )(?<!north )(?<!latin-)american" + EN_S],
    "GBR": ["britanic" + O, "british", "ingl" + ES, "english"],
    "RUS": ["rus" + O, "russian" + EN_S],
    "UKR": ["ucranian" + O, "ukrainian" + EN_S],
    "CHN": ["chin" + O, "chinese"],
    "TWN": ["taiwan" + ES, "taiwanese"],
    "KOR": ["surcoreano(s)?", "surcoreana(s)?", "south korean" + EN_S],
    "PRK": ["norcorean" + O, "north korean" + EN_S],
    "JPN": ["japon" + ES, "japanese"],
    "IND": ["indi" + O, "(?<!native )indian" + EN_S],
    "PAK": ["paquistani(es)?", "pakistani(es)?", "pakistani" + EN_S],
    "AFG": ["afgan" + O, "afghan" + EN_S],
    "IRN": ["iran" + I, "iranian" + EN_S],
    "IRQ": ["iraqu" + I, "iraqi" + EN_S],
    "SYR": ["siri" + O, "syrian" + EN_S],
    "ISR": ["israel" + I, "israeli" + EN_S],
    "PSE": ["palestin" + O, "palestinian" + EN_S, "gazati(es)?", "gazan" + EN_S],
    "LBN": ["liban" + ES, "lebanese"],
    "JOR": ["jordan" + O, "jordanian" + EN_S],
    "SAU": ["saud" + I, "saudi" + EN_S],
    "YEM": ["yemen" + I, "yemeni" + EN_S],
    "TUR": ["turc" + O, "turkish"],
    "EGY": ["egipci" + O, "egyptian" + EN_S],
    "LBY": ["libi" + O, "libyan" + EN_S],
    "SDN": ["sudan" + ES, "sudanese"],
    "SSD": ["sursudan" + ES, "south sudanese"],
    "ETH": ["etiope(s)?", "ethiopian" + EN_S],
    "SOM": ["somali(es)?", "somali" + EN_S],
    "KEN": ["kenian" + O, "keniata(s)?", "kenyan" + EN_S],
    "NGA": ["nigerian" + O, "nigerian" + EN_S],
    "NER": ["nigerin" + O, "nigerien" + EN_S],
    "MLI": ["malien" + ES, "malian" + EN_S],
    "BFA": ["burkines" + ES, "burkinabe(s)?"],
    "COD": ["congole" + ES, "congolese"],
    "ZAF": ["sudafrican" + O, "south african" + EN_S],
    "DZA": ["argelin" + O, "algerian" + EN_S],
    "MAR": ["marroqu" + I, "moroccan" + EN_S],
    "TUN": ["tunecin" + O, "tunisian" + EN_S],
    "FRA": ["frances", "francesa", "franceses", "francesas", "french"],
    "DEU": ["aleman", "alemana", "alemanes", "alemanas", "german" + EN_S],
    "ESP": ["espanol", "espanola", "espanoles", "espanolas", "spanish"],
    "ITA": ["italian" + O, "italian" + EN_S],
    "POL": ["polac" + O, "polish"],
    "HUN": ["hungar" + O, "hungarian" + EN_S],
    "SRB": ["serbi" + O, "serbian" + EN_S],
    "GRC": ["grieg" + O, "greek"],
    "BLR": ["bielorrus" + O, "belarusian" + EN_S],
    "GEO": ["georgian" + O, "georgian" + EN_S],
    "ARM": ["armeni" + O, "armenian" + EN_S],
    "AZE": ["azerbaiyan" + O, "azerbaijani" + EN_S],
    "MEX": ["mexican" + O, "mexican" + EN_S],
    "GTM": ["guatemaltec" + O, "guatemalan" + EN_S],
    "HND": ["hondure(n|na|nos|nas)", "honduran" + EN_S],
    "SLV": ["salvadore(n|na|nos|nas)", "salvadoran" + EN_S],
    "NIC": ["nicaraguense(s)?", "nicaraguan" + EN_S],
    "CRI": ["costarricense(s)?", "costa rican" + EN_S],
    "PAN": ["panamen" + O, "panamanian" + EN_S],
    "CUB": ["cuban" + O, "cuban" + EN_S],
    "HTI": ["haitian" + O, "haitian" + EN_S],
    "DOM": ["dominican" + O],
    "COL": ["colombian" + O, "colombian" + EN_S],
    "VEN": ["venezolan" + O, "venezuelan" + EN_S],
    "ECU": ["ecuatorian" + O, "ecuadorian" + EN_S],
    "PER": ["peruan" + O, "peruvian" + EN_S],
    "BOL": ["bolivian" + O, "bolivian" + EN_S],
    "BRA": ["brasilen" + O, "brazilian" + EN_S],
    "ARG": ["argentin" + O, "argentine(s)?", "argentinian" + EN_S],
    "CHL": ["chilen" + O, "chilean" + EN_S],
    "URY": ["urugay" + O, "uruguay" + O, "uruguayan" + EN_S],
    "PRY": ["paraguay" + O, "paraguayan" + EN_S],
    "CAN": ["canadiense(s)?", "canadian" + EN_S],
    "AUS": ["australian" + O, "australian" + EN_S],
    "IDN": ["indonesi" + O, "indonesian" + EN_S],
    "PHL": ["filipin" + O, "filipino(s)?", "philippine"],
    "VNM": ["vietnamita(s)?", "vietnamese"],
    "THA": ["tailand" + ES, "thai"],
    "MMR": ["birman" + O, "burmese"],
    "BGD": ["bangladesi(es)?", "bangladeshi" + EN_S],
    "QAT": ["catar" + I, "qatari" + EN_S],
    "ARE": ["emirati(es)?", "emirati" + EN_S],
    "KWT": ["kuwait" + I],
    "HKG": ["hongkones" + ES],
}

LUGARES = {  # capitales, ciudades y regiones frecuentes (peso 0.5)
    "UKR": ["kiev", "kyiv", "jarkov", "kharkiv", "odesa", "odessa", "zaporiyia", "zaporizhzhia", "jerson", "kherson", "donbas", "donbass", "donetsk", "lugansk", "luhansk", "pokrovsk", "crimea", "dnipro", "lviv", "leopolis"],
    "RUS": ["moscu", "moscow", "kremlin", "kremlin's", "san petersburgo", "st petersburg", "kursk", "belgorod"],
    "CHN": ["pekin", "beijing", "shanghai", "xinjiang", "tibet"],
    "TWN": ["taipei"],
    "IRN": ["teheran", "tehran"],
    "ISR": ["tel aviv", "jerusalen", "jerusalem", "knesset"],
    "PSE": ["ramala", "ramallah", "rafah", "jan yunis", "khan younis", "yenin", "jenin", "hamas"],
    "LBN": ["beirut", "hezbola", "hezbollah", "hizbula"],
    "SYR": ["damasco", "damascus", "alepo", "aleppo", "idlib"],
    "IRQ": ["bagdad", "baghdad", "mosul", "erbil"],
    "YEM": ["sana", "sanaa", "aden", "huties", "huthies", "houthi", "houthis", "huthi"],
    "AFG": ["kabul", "taliban", "talibanes", "talibán"],
    "PAK": ["islamabad", "karachi", "lahore"],
    "IND": ["nueva delhi", "new delhi", "bombay", "mumbai", "cachemira", "kashmir"],
    "BGD": ["daca", "dhaka"],
    "SDN": ["jartum", "khartoum", "darfur", "el fasher", "al fashir", "el fashir", "kordofan"],
    "ETH": ["addis abeba", "addis ababa", "tigray"],
    "KEN": ["nairobi"],
    "COD": ["kinshasa", "goma", "kivu"],
    "SOM": ["mogadiscio", "mogadishu", "al shabaab", "al shabab"],
    "NGA": ["abuya", "abuja", "lagos"],
    "EGY": ["el cairo", "cairo"],
    "TUR": ["ankara", "estambul", "istanbul"],
    "VEN": ["caracas"],
    "COL": ["bogota", "medellin"],
    "CUB": ["la habana", "havana"],
    "NIC": ["managua"],
    "HND": ["tegucigalpa"],
    "SLV": ["san salvador"],
    "GTM": ["ciudad de guatemala", "guatemala city"],
    "HTI": ["puerto principe", "port au prince"],
    "ARG": ["buenos aires", "casa rosada"],
    "BRA": ["brasilia", "sao paulo", "rio de janeiro", "amazonia brasilena"],
    "ECU": ["quito", "guayaquil"],
    "URY": ["montevideo"],
    "MEX": ["ciudad de mexico", "mexico city", "sinaloa", "tijuana", "monterrey", "guadalajara"],
    "PER": ["lima"],
    "CAN": ["ottawa"],
    "USA": ["washington", "casa blanca", "white house", "pentagono", "pentagon", "nueva york", "new york"],
    "GBR": ["londres", "london", "downing street"],
    "FRA": ["paris", "eliseo", "elysee"],
    "DEU": ["berlin"],
    "ESP": ["madrid", "barcelona", "moncloa"],
    "ITA": ["roma", "rome"],
    "POL": ["varsovia", "warsaw"],
    "HUN": ["budapest"],
    "BLR": ["minsk"],
    "SRB": ["belgrado", "belgrade"],
    "GEO": ["tiflis", "tbilisi"],
    "ARM": ["erevan", "yerevan"],
    "AZE": ["baku"],
    "JPN": ["tokio", "tokyo", "okinawa"],
    "KOR": ["seul", "seoul"],
    "PRK": ["pyongyang"],
    "PHL": ["manila"],
    "IDN": ["yakarta", "jakarta"],
    "THA": ["bangkok"],
    "VNM": ["hanoi"],
    "MMR": ["naipyido", "naypyidaw", "yangon", "rangun"],
    "AUS": ["canberra", "sidney", "sydney", "melbourne"],
    "SAU": ["riad", "riyadh"],
    "QAT": ["doha"],
    "ARE": ["abu dabi", "abu dhabi", "dubai"],
    "JOR": ["amman"],
    "LBY": ["tripoli", "bengasi", "benghazi"],
    "XKX": ["pristina"],
}

LIDERES = {  # personas/actores muy ligados a un país (peso 0.5)
    "RUS": ["putin", "lavrov", "peskov"],
    "UKR": ["zelenski", "zelensky", "zelenskyy", "zelenskiy"],
    "USA": ["trump", "rubio", "vance", "hegseth"],
    "ISR": ["netanyahu", "netanyahu's", "idf"],
    "CHN": ["xi jinping", "xi"],
    "TWN": ["lai ching te"],
    "IND": ["narendra modi", "modi"],
    "TUR": ["erdogan"],
    "VEN": ["maduro", "machado", "edmundo gonzalez"],
    "ARG": ["milei"],
    "BRA": ["lula", "bolsonaro"],
    "MEX": ["sheinbaum"],
    "COL": ["gustavo petro", "petro"],
    "SLV": ["bukele"],
    "ECU": ["noboa"],
    "CHL": ["boric", "kast"],
    "GTM": ["arevalo"],
    "CUB": ["diaz canel"],
    "GBR": ["starmer"],
    "FRA": ["macron"],
    "DEU": ["merz"],
    "ESP": ["pedro sanchez"],
    "ITA": ["meloni"],
    "HUN": ["orban"],
    "IRN": ["jamenei", "khamenei", "pezeshkian"],
    "PRK": ["kim jong un"],
    "JPN": ["takaichi", "ishiba"],
    "CAN": ["carney"],
    "ZAF": ["ramaphosa"],
    "NGA": ["tinubu"],
    "KEN": ["ruto"],
    "SDN": ["burhan", "hemedti", "rsf sudan"],
    "EGY": ["al sisi", "sisi"],
    "SAU": ["bin salman"],
    "SYR": ["al sharaa", "sharaa", "assad"],
    "BLR": ["lukashenko"],
    "PAK": ["shehbaz sharif", "asim munir"],
    "IDN": ["prabowo"],
    "AUS": ["albanese"],
}

# palabras que en inglés solo cuentan si spaCy dice que son un lugar
# (se confirman si spaCy reconoce la palabra dentro de alguna entidad)
AMBIGUAS_EN = {"georgia", "jordan", "chad", "turkey", "guinea", "niger", "lima", "roma", "rome",
               "american", "americans", "sana", "aden", "xi", "petro", "machado", "albanese",
               "rubio", "vance", "new york", "english", "polish", "kast", "lula", "ruto"}
AMBIGUAS_ES = {"lima", "roma", "sana", "aden", "machado", "rubio", "xi", "indio", "indios",
               "indias", "georgia", "nueva york", "kast", "ruto", "vance"}

EXCLUIR = ["oceano indico", "indian ocean", "indias occidentales", "gulf of mexico", "golfo de mexico",
           "new mexico", "nuevo mexico", "turkey day", "georgia state", "jordan peterson", "michael jordan"]

# ------------------------------------------------------------------ regiones
REGIONES = {
    "América del Norte": "USA CAN MEX",
    "Centroamérica y Caribe": "GTM BLZ HND SLV NIC CRI PAN CUB HTI DOM JAM PRI TTO BHS BRB DMA GRD KNA LCA VCT ATG",
    "Sudamérica": "COL VEN ECU PER BOL BRA ARG CHL URY PRY GUY SUR",
    "Europa": "GBR IRL FRA DEU ESP PRT ITA NLD BEL LUX CHE AUT POL CZE SVK HUN ROU BGR GRC SRB HRV SVN BIH MNE MKD ALB XKX DNK SWE NOR FIN ISL EST LVA LTU UKR BLR MDA RUS VAT MLT CYP AND MCO SMR LIE GRL",
    "Oriente Medio y Norte de África": "ISR PSE LBN SYR JOR IRQ IRN SAU YEM OMN ARE QAT BHR KWT TUR EGY LBY TUN DZA MAR ESH",
    "África subsahariana": "SDN SSD ETH ERI DJI SOM KEN UGA TZA RWA BDI COD COG GAB CMR CAF TCD NGA NER MLI BFA SEN GMB GNB GIN SLE LBR CIV GHA TGO BEN MRT CPV STP GNQ AGO ZMB ZWE MWI MOZ NAM BWA ZAF LSO SWZ MDG MUS COM SYC",
    "Asia del Sur y Central": "IND PAK AFG BGD LKA NPL BTN MDV KAZ UZB TKM KGZ TJK GEO ARM AZE",
    "Asia Oriental": "CHN TWN HKG MAC JPN KOR PRK MNG",
    "Sudeste Asiático": "IDN PHL VNM THA MMR KHM LAO MYS SGP BRN TLS",
    "Oceanía": "AUS NZL PNG FJI SLB VUT WSM TON KIR FSM MHL PLW NRU TUV",
}
REGION_DE = {iso: reg for reg, s in REGIONES.items() for iso in s.split()}


@lru_cache(maxsize=1)
def nombres_iso() -> dict[str, str]:
    """ISO-3 -> nombre en español (para mostrar)."""
    es = gettext.translation("iso3166-1", pycountry.LOCALES_DIR, languages=["es"])
    out = {c.alpha_3: es.gettext(getattr(c, "common_name", None) or c.name) for c in pycountry.countries}
    out.update({"XKX": "Kosovo", "PSE": "Palestina", "TWN": "Taiwán", "IRN": "Irán", "RUS": "Rusia",
                "KOR": "Corea del Sur", "PRK": "Corea del Norte", "SYR": "Siria", "VEN": "Venezuela",
                "BOL": "Bolivia", "COD": "RD del Congo", "COG": "Congo", "USA": "Estados Unidos",
                "GBR": "Reino Unido", "VNM": "Vietnam", "LAO": "Laos", "TZA": "Tanzania", "MDA": "Moldavia",
                "CZE": "Chequia", "VAT": "Vaticano", "HKG": "Hong Kong", "TUR": "Turquía"})
    return out


@lru_cache(maxsize=1)
def _patrones():
    """Construye una sola expresión regular por tipo de término."""
    es = gettext.translation("iso3166-1", pycountry.LOCALES_DIR, languages=["es"])
    termino_pyc = defaultdict(set)
    for c in pycountry.countries:
        for n in {c.name, getattr(c, "common_name", c.name), getattr(c, "official_name", c.name), es.gettext(c.name)}:
            n = normalizar_para_comparar(re.sub(r",.*$|\(.*\)", "", n))
            if len(n) > 3:
                termino_pyc[re.escape(n)].add(c.alpha_3)
    # términos que pycountry asigna a dos países ("congo", "korea") se descartan
    # y deciden los NOMBRES_EXTRA
    unico = {t: next(iter(isos)) for t, isos in termino_pyc.items() if len(isos) == 1}
    for iso, lst in NOMBRES_EXTRA.items():
        for x in lst:
            unico[re.escape(normalizar_para_comparar(x))] = iso
    nombres = defaultdict(set)
    for t, iso in unico.items():
        nombres[iso].add(t)
    grupos = {"nombre": (nombres, 1.0), "gentilicio": (GENTILICIOS, 1.0),
              "lugar": (LUGARES, 0.5), "lider": (LIDERES, 0.5)}
    salida = []
    for tipo, (dic, peso) in grupos.items():
        termino_iso = {}
        for iso, terms in dic.items():
            for t in terms:
                t = t if tipo == "gentilicio" or tipo == "nombre" else re.escape(normalizar_para_comparar(t))
                termino_iso[t] = iso
        orden = sorted(termino_iso, key=len, reverse=True)
        # en slugs el posesivo inglés pierde el apóstrofo: "yemen's" -> "yemens"
        cola = r"(?:s)?" if tipo == "nombre" else ""
        rx = re.compile(r"\b(" + "|".join(f"(?:{t})" for t in orden) + r")" + cola + r"\b")
        salida.append((tipo, peso, rx, [(re.compile(rf"^(?:{t})$"), termino_iso[t]) for t in orden]))
    excl = re.compile(r"\b(" + "|".join(re.escape(e) for e in EXCLUIR) + r")\b")
    return salida, excl


def _abreviaturas(texto: str, slug: bool) -> list[str]:
    hall = []
    for iso, abrevs in ABREVIATURAS_MAYUS.items():
        for a in abrevs:
            if re.search(r"(?<![\w.])" + re.escape(a) + r"(?![\w])", texto):
                hall.append(iso)
            elif slug and re.search(r"\b" + re.escape(a.lower().replace(".", "").replace(" ", "")) + r"\b", texto.lower()):
                hall.append(iso)
    return hall


def paises_en_texto(texto: str, *, slug: bool = False, lugares_spacy: set[str] | None = None,
                    idioma: str = "en") -> dict[str, float]:
    """Devuelve {ISO3: peso} para un fragmento de texto.

    lugares_spacy: palabras (normalizadas) que forman parte de entidades
    detectadas por spaCy; sirven para confirmar términos ambiguos."""
    patrones, excl = _patrones()
    norm = excl.sub(" ", normalizar_para_comparar(texto))
    amb = AMBIGUAS_EN if idioma == "en" else AMBIGUAS_ES
    pesos: dict[str, float] = defaultdict(float)
    for tipo, peso, rx, lista in patrones:
        for m in rx.finditer(norm):
            term = m.group(1)
            if lugares_spacy is not None and not slug and term in amb and term not in lugares_spacy:
                continue  # palabra dudosa que spaCy no reconoce como lugar
            for prx, iso in lista:
                if prx.match(term):
                    pesos[iso] = max(pesos[iso], peso)
                    break
    for iso in _abreviaturas(texto, slug):
        pesos[iso] = max(pesos[iso], 1.0)
    return dict(pesos)


def paises_de_nota(titulo: str, resumen: str, *, slug: bool, idioma: str,
                   lugares_spacy: set[str] | None = None) -> list[tuple[str, float, bool]]:
    """Lista de (ISO3, peso, es_principal) ordenada por peso."""
    total: dict[str, float] = defaultdict(float)
    for texto, mult in ((titulo, 2.0), (resumen, 1.0)):
        if texto:
            for iso, p in paises_en_texto(texto, slug=slug, lugares_spacy=lugares_spacy, idioma=idioma).items():
                total[iso] += p * mult
    if not total:
        return []
    orden = sorted(total.items(), key=lambda x: -x[1])
    maximo = orden[0][1]
    return [(iso, round(p, 2), p == maximo) for iso, p in orden]
