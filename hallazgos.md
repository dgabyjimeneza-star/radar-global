# Radar Global · Hallazgos

*Todas las cifras salen de `analisis_radar.ipynb` (el número entre corchetes indica la sección del cuaderno).*
*Comparamos proporciones (% de las notas de cada medio) y promediamos los medios con el mismo peso, porque publican cantidades muy distintas.*

## Con qué datos

- **10.069 notas únicas** de 10 medios, del 3/10/2026 al 28/11/2026 [0].
- Para las preguntas 1 y 2 usamos el **corpus comparable**: **9.806 notas** de los 5 medios con histórico completo de 8 semanas (3/10 – 27/11/2026), uno por región [0]:

| Medio | País | Notas |
|---|---|---|
| Infobae | Argentina | 2.903 |
| Al Jazeera | Catar | 2.392 |
| DW Español | Alemania | 1.852 |
| South China Morning Post | Hong Kong | 1.763 |
| The New York Times | EE. UU. | 896 |

- Los otros 5 medios (The Hindu 60, Africanews 50, The Guardian 45, BBC Mundo 34, El País 24) solo tienen los días de RSS en vivo. Los usamos para la pregunta 3, donde hacen falta titulares reales [0].

---

## 1. ¿Qué problemas globales y qué países dominan?

**Guerra y política electoral se llevan más de la mitad de la cobertura.** *Conflictos armados y seguridad* (27,6%) y *Democracia, elecciones y autoritarismo* (27,5%) suman el **55,1%** de las notas [1]. Les siguen diplomacia (10,5%), clima (8,0%) y economía (7,3%).

Los grandes problemas "lentos" casi no aparecen: **salud global es el tema menos cubierto (2,6%)**, seguido de migración (2,9%) y derechos humanos (3,2%) [1].
- Por cada nota sobre migración hubo **9,4** sobre conflictos.
- Por cada nota sobre salud global hubo **10,8** sobre conflictos [1].

**Un puñado de países concentra la atención.** EE. UU. aparece en el **19,2%** de las notas, y en todos los medios es el país más mencionado o casi: del 12,0% en Infobae al 27,6% en el SCMP. Le siguen China (10,1%), Rusia (9,6%), Ucrania (6,9%), Israel (6,2%) e Irán (5,0%) [1]. **Al menos uno de esos cinco primeros países (EE. UU., China, Rusia, Ucrania, Israel) aparece en el 39,0% de todas las notas** [1].

Cada medio tiene además su propio foco. China aparece en el 34,9% de las notas del SCMP, Brasil en el 9,4% de las de Infobae y Palestina en el 7,4% de las de Al Jazeera [1].

## 2. ¿Qué regiones quedan invisibles? (el mapa de la atención)

Comparamos el % de notas que menciona cada región con el % de la población mundial que vive allí (Banco Mundial 2024) [2]:

| Región | % de las notas | % de la población | Índice de atención* |
|---|---|---|---|
| Europa | 26,0 | 9,2 | 2,83 |
| América del Norte | 21,2 | 6,3 | 3,37 |
| Oriente Medio y Norte de África | 18,0 | 7,4 | 2,42 |
| Asia Oriental | 14,0 | 20,0 | 0,70 |
| Sudamérica | 11,5 | 5,4 | 2,15 |
| **África subsahariana** | **3,5** | **15,9** | **0,22** |
| **Asia del Sur y Central** | **3,3** | **25,5** | **0,13** |
| Sudeste Asiático | 3,3 | 8,6 | 0,38 |
| Centroamérica y Caribe | 2,9 | 1,2 | 2,45 |
| Oceanía | 1,5 | 0,6 | 2,58 |

\* % de notas ÷ % de población. 1 = atención proporcional a su población.

- **Por cada nota sobre África subsahariana hubo 7,5 sobre Europa y 6,1 sobre América del Norte** [2].
- **Asia del Sur y Central es la región más invisible respecto a su tamaño:** allí vive el 25,5% de la humanidad (India, Pakistán, Bangladés…) y recibió el 3,3% de las notas [2].
- **Centroamérica y el Caribe tienen poca cobertura en términos absolutos**: por cada nota sobre ellos hubo 6,3 sobre Oriente Medio y Norte de África. En proporción a su población, sin embargo, no están sub-cubiertos (índice 2,45). En cifras crudas sí son de las regiones menos vistas [2].
- **35 países no aparecen ni una sola vez** en 9.806 notas. Los más poblados entre ellos son Angola (38 M), Costa de Marfil (32 M) y Burundi (14 M). Otros 54 tienen entre 1 y 4 notas. En total, en los **89 países con menos de 5 notas viven 640 millones de personas (7,9% de la humanidad)** [2].
- **Nigeria (233 M de habitantes) apareció en 28 notas; Israel (10 M) en 587 y Ucrania (38 M) en 683** [2].
- De África subsahariana solo se ven sus crisis: RD del Congo (57 notas), Kenia (47), Sudán (43), Etiopía (39) [2].

Quitamos a cada medio su propia región (el "sesgo de casa") y el orden apenas cambia: África subsahariana queda en 3,5% y Asia del Sur y Central en 3,3% [2]. El sesgo de casa existe, pero es local:
- El SCMP dedica el 44,2% de sus notas a Asia Oriental; los otros 4 medios, el 6,4%.
- Infobae dedica el 27,6% a Sudamérica; los otros, el 7,5% [2].

## 3. ¿Cuentan los medios la misma historia de forma distinta?

De 6.953 historias detectadas, 975 fueron cubiertas por 2 o más medios y 131 por medios de 4 o más países [3]. Dos ejemplos con titulares reales:

### Ejemplo 1 · Costa Rica le niega la entrada a Francesca Albanese, relatora de la ONU para Palestina (27/11/2026, 7 medios) [3]

| Medio | Titular | Qué subraya |
|---|---|---|
| The Hindu (India) | "Costa Rica bars entry to UN rapporteur over 'links to terrorist acts'" | la acusación del gobierno |
| El País (España) | "…relatora de la ONU: 'Nunca me había sentido tan humillada'" | la voz de Albanese |
| BBC Mundo (R. Unido) | "'Ni EE.UU. llegó tan lejos': por qué Costa Rica le impidió la entrada…" | lo excepcional de la medida |
| DW Español (Alemania) | "Relatora de la ONU advierte que Costa Rica deberá rendir cuentas por acusaciones 'falsas' de terrorismo" | la respuesta de Albanese |
| Al Jazeera (Catar) | "UN Gaza rapporteur Francesca Albanese denied entry into Costa Rica" | la identifica por Gaza |
| SCMP (Hong Kong) | "Costa Rica bars UN-picked human rights expert on Palestinian territories" | "experta en derechos humanos" |
| Infobae (Argentina) | "'El Gobierno responderá': Francesca Albanese recibe doctorado de la UCR por videoconferencia desde el aeropuerto…" | el episodio del doctorado |

Es el mismo hecho, pero un medio pone en el titular la palabra "terroristas" y otro la palabra "humillada".

### Ejemplo 2 · Zelenski y la "amistad" entre Trump y Putin (27/11/2026, 6 medios) [3]

- **El País** y el **SCMP** llevan la comparación con Hitler al titular: "Zelenski compara la amistad entre Trump y Putin con la que alguien podría tener con Hitler".
- **BBC Mundo** ("critica la 'extraña' amistad") y **DW** ("critica a Trump por llamar 'amigo' a Putin") lo cuentan sin Hitler.
- **The Hindu** pone primero la petición de Zelenski: "Zelenskyy urges U.S. to pressure Russia…".

Ejemplo de reserva [3]: en el ataque con drones que mató a dos italianos en Kuwait (26/11, 7 medios), cambia el sujeto del titular:
- Africanews y el SCMP abren con "Iran denies…".
- El NYT y DW atribuyen el ataque a Irán.
- The Hindu no nombra a ningún responsable.

**Una medida de encuadre:** entre las notas sobre Palestina, el 4,5% de las de Al Jazeera (178 notas) usa "genocidio/genocide", frente a 0% en el NYT (23) e Infobae (19) [3]. Las muestras son pequeñas y casi todo son titulares reconstruidos, así que es solo una pista.

---

## Las 3 cifras para abrir el video [7]

1. **Por cada nota sobre África subsahariana hubo 7,5 sobre Europa.**
2. **Nigeria, con 233 millones de habitantes, salió en 28 notas; Israel, con 10 millones, en 587.**
3. **En Asia del Sur vive 1 de cada 4 personas del planeta, y recibió 3 de cada 100 notas.**

*(Otras opciones: "EE. UU. aparece en 19 de cada 100 notas internacionales"; "por cada nota sobre migración hubo 9 sobre guerras".)*

## Termómetro (semanas completas del 5/10 al 22/11) [5]

- **Diplomacia** subió **+9,6 puntos** entre la primera y la última semana, con pico la semana del 16/11; esa semana coincide con la cumbre Trump–Xi–Putin en Shenzhen, una de las historias más cubiertas del periodo.
- **Democracia y elecciones** bajó **−9,0 puntos** después de su pico la semana del 26/10.

## Mapa temático (sin categorías previas) [6]

K-means (k = 30) + c-TF-IDF encontró grupos que nuestras 10 categorías no capturan bien:
- premios Nobel y curiosidades (63,5% sin tema);
- el papa León XIV (50,9%);
- sucesos con muertos (50,0%);
- casos judiciales y policiales (37,6%);
- especies y animales (35,7%).

Además apareció una historia regional con grupo propio que ninguna categoría nombraba: el escándalo del banco Ueno en Paraguay (palabras clave «paraguay, ueno, pena»).

## Validación de la clasificación [4]

Etiquetamos a mano 200 notas al azar:
- 100 de **desarrollo**, para escoger modelo y umbral;
- 100 de **prueba**, que no se tocaron para ajustar nada.

**Acierto en las 100 de prueba: 79%.** Cuenta como acierto que el tema principal del modelo esté entre los temas de la etiqueta manual, o que ambos digan "ninguno". La coincidencia exacta del conjunto de temas es 56%. En desarrollo: 85% y 63%.

- Cómo llegamos ahí (todo medido en desarrollo):
  - con MiniLM se acertaba el 67%;
  - con Qwen3-Embedding-0.6B y una instrucción, el 78%;
  - con una categoría comodín "Otros" (sucesos, farándula, deportes) más dos ajustes, el 85%.
- **Puntos débiles en prueba:**
  - Organismos y diplomacia: el modelo encuentra 43% de los casos reales (cobertura).
  - Derechos humanos: 36% de cobertura.
  - Migración: solo 3 casos en la muestra, así que no hay base para medirla.
  - Algunos accidentes caen en "clima"; el incendio del Cairo, por ejemplo.
- **Quién etiquetó:** la primera pasada la hizo Claude (el asistente de IA que construyó el proyecto) leyendo cada titular sin ver la predicción del modelo. Después la autora revisó a mano las 200 notas y confirmó todas las etiquetas (columna `etiqueta_revisada_estudiante` en `validacion/muestra_200.csv`), así que el **79%** se mantiene y queda validado por una persona.

## Limitaciones

- **Medios que faltan:**
  - **France 24** está en el código, pero no se recolectó desde la sesión de Claude Code: su robots.txt bloquea a ese agente. El recolector del equipo sí puede leerla.
  - **AP y Reuters** no tienen RSS público.
  - **NYT y The Guardian por API** requieren clave (la clave "test" del Guardian ya no funciona).
  - **GDELT** respondió casi siempre con error 429 (límite de peticiones), así que no aportó notas.
  - Para Asia y África solo hay un medio de cada región con histórico (SCMP) o ninguno (The Hindu y Africanews solo en vivo).
- **Periodo corto:** 8 semanas (3/10 – 27/11/2026) para 5 medios, y unos pocos días para los otros 5. Un mes con otra guerra o elección cambiaría el ranking.
- **Idioma:** solo español e inglés. No hay prensa en árabe, chino, francés, portugués, hindi o suajili, y eso probablemente agranda la invisibilidad de África y Asia del Sur.
- **Sesgo de las fuentes:** son secciones *internacionales*, así que cada medio cubre poco su propio país. Además, 5 medios no representan "la prensa mundial".
- **Titulares reconstruidos:** el 93–99% de las notas del histórico tiene título rehecho a partir de la URL (sin tildes en Infobae; resumidos en el NYT). Eso baja la calidad de países, temas e historias en ese tramo.
- **Fechas aproximadas en DW:** su sitemap da la fecha de última modificación, no la de publicación.
- **Países:**
  - el 16,2% de las notas no tiene país detectado;
  - los líderes cuentan para su país ("Trump" → EE. UU.), lo que infla a EE. UU.;
  - hay ambigüedades: "Georgia", "Congo" se asigna a la RD del Congo, Hong Kong va aparte de China.
- **Errores de clasificación:** 21% de error en prueba; peor en diplomacia, derechos humanos y migración.
- **Historias:** el agrupamiento a veces mezcla hechos cercanos. En "De Yalta a Shenzhen" se juntan varias notas sobre la cumbre; en "Elecciones España 2026" entra una nota sobre inmigración.
- **Resúmenes automáticos:** son extractivos (frases de los propios resúmenes de los medios). Pueden repetir información, mezclar idiomas o quedarse en el título si el medio no publica resumen. Siempre enlazamos la nota original.
