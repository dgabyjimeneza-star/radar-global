# Leí 10.000 noticias internacionales para saber qué le cuentan los periódicos a la gente (y qué no)

*Radar Global, proyecto del semillero de Estudios Globales y Ciencia Política*

Empiezo por una confesión: casi nunca llegaba a clase sabiendo bien qué había pasado en el mundo esa semana. Leía algo en el celular, abría una pestaña, después otra, y al final tenía cuarenta pestañas abiertas y la sensación de no saber nada. Hay demasiadas noticias, de demasiados países, en varios idiomas. Nadie las lee todas.

Así que hice una herramienta que las lee por mí. Se llama Radar Global y se puede usar gratis, sin registrarse: [dgabyjimeneza-star.github.io/radar-global](https://dgabyjimeneza-star.github.io/radar-global/). El código está abierto en [GitHub](https://github.com/dgabyjimeneza-star/radar-global).

En este texto cuento qué es, con qué datos lo armé, cómo funciona por dentro y qué encontré. También cuento lo que todavía no funciona bien, que es bastante.

## La idea

Radar Global recoge todos los días las noticias de política internacional de varios periódicos grandes. Las ordena por problema global (guerra, elecciones, clima, migración y otros seis temas) y por país. Junta las notas que cuentan el mismo hecho y hace un resumen corto. Todo eso se ve en un mapa: tocas un país y ves qué se está diciendo de él.

La pregunta de fondo era simple. Si leyera solo la prensa internacional, ¿qué mundo vería? Quería saber tres cosas:

1. Qué problemas y qué países se llevan la atención.
2. Qué regiones quedan casi invisibles.
3. Si los periódicos cuentan la misma historia de forma distinta.

## Los datos

Usé diez periódicos de seis regiones: The New York Times (Estados Unidos), Al Jazeera (Catar), DW en español (Alemania), South China Morning Post (Hong Kong), Infobae (Argentina), The Guardian y BBC Mundo (Reino Unido), El País (España), The Hindu (India) y Africanews. Desde esta semana el radar suma dos periódicos nuevos cada semana: empezaron Euronews y Dawn (Pakistán), y en diciembre siguen Daily Maverick (Sudáfrica), The Japan Times, El Tiempo (Colombia), La Jornada (México) y otros.

De cada nota guardo solo el titular, el resumen que publica el propio medio, la fecha y el enlace. Nunca el texto completo, porque no es mío. Antes de leer un sitio, el programa revisa su archivo robots.txt, que es donde cada periódico dice qué partes se pueden leer automáticamente, y nunca hace más de una petición por segundo al mismo sitio. Con France 24 eso tuvo un costo: su robots.txt bloquea al agente que usé para programar, así que en el análisis no está.

El radar ya pasa de 19.000 notas, desde agosto. Para el análisis, sin embargo, usé un corte más limpio: 9.806 notas de los cinco medios que tienen archivo completo de ocho semanas, del 3 de octubre al 27 de noviembre de 2026, uno por región. Los otros medios solo tienen los días que alcancé a leer en vivo, y mezclarlos habría inflado a los que publican más.

Para comparar la atención con el tamaño de cada región usé la población de 2024 del Banco Mundial.

## Cómo funciona

Cada seis horas un programa en Python lee los RSS de los periódicos. Para el pasado usé los sitemaps, que son los índices de URL que los mismos medios publican para los buscadores. Un detalle que me costó: en ese archivo histórico muchos titulares no existen como tal y hubo que reconstruirlos a partir de la dirección web. Por eso algunos salen sin tildes.

Después vienen cuatro pasos.

Primero, los países. Un modelo de lenguaje para español y otro para inglés (spaCy) encuentran nombres de lugares, personas y organizaciones, y un diccionario los convierte en países. "Trump" cuenta para Estados Unidos, "Kremlin" para Rusia.

Segundo, el tema. Cada titular se convierte en una lista de números (un "embedding") con un modelo abierto llamado Qwen3-Embedding, y se compara con la descripción de diez problemas globales. Si ninguno se parece lo suficiente, la nota queda sin tema. Tuve que agregar una categoría comodín para sucesos, deportes y farándula, porque sin ella el modelo metía cualquier accidente en "migración".

Tercero, las historias. Las notas que dicen lo mismo, en cualquier idioma, se agrupan si sus embeddings se parecen y salieron con pocos días de diferencia. En el corte que analicé (10.069 notas) salieron 6.953 historias, y 975 las contaron dos o más medios. Con el histórico desde agosto, el radar ya va en casi 14.000.

Cuarto, el resumen. No lo escribe una IA generativa: el programa elige las frases más representativas de los resúmenes que publicaron los medios. Es menos elegante, pero no inventa nada.

¿Funciona? Para medirlo, se etiquetaron a mano 200 notas al azar. Con 100 elegí el modelo y el umbral, y las otras 100 las guardé sin tocar para la prueba final. En esas 100, el tema principal del modelo coincide con la etiqueta manual en el 79% de los casos. Ocho de cada diez, más o menos. Le va peor en diplomacia y derechos humanos, donde encuentra menos de la mitad de los casos reales.

Las preguntas y las cifras salen de un cuaderno de Jupyter (`analisis_radar.ipynb`) que está en el repositorio. Ninguna cifra de este texto está escrita a mano: cada una sale de una celda.

## Lo que encontré

Guerra y elecciones son más de la mitad de todo. "Conflictos armados" tiene el 27,6% de las notas y "democracia, elecciones y autoritarismo", el 27,5%. Lo lento casi no aparece: salud global es el tema menos cubierto, con el 2,6%. Por cada nota sobre salud hubo casi once sobre conflictos.

Estados Unidos aparece en una de cada cinco notas (19,2%), en todos los periódicos, también en los que no son estadounidenses. Le siguen China (10,1%) y Rusia (9,6%). Si se suman los cinco países más nombrados (Estados Unidos, China, Rusia, Ucrania e Israel), al menos uno sale en el 39% de las noticias.

La parte que más me sorprendió fue la de las regiones. Comparé qué porcentaje de las notas menciona cada región con qué porcentaje de la humanidad vive allí. En Asia del Sur y Central vive el 25,5% de la población mundial y recibió el 3,3% de las notas. Por cada nota sobre África subsahariana hubo 7,5 sobre Europa. Nigeria, con 233 millones de habitantes, salió en 28 notas en ocho semanas; Israel, con 10 millones, en 587. Y 35 países no aparecieron ni una vez.

Pensé que eso se explicaría porque cada medio cubre su región, pero no. Quité a cada periódico su propia región y el resultado casi no cambió.

La tercera pregunta, la de las miradas, es la que más disfruté. El 27 de noviembre, siete medios contaron que Costa Rica le negó la entrada a Francesca Albanese, la relatora de la ONU para los territorios palestinos. The Hindu puso en el titular la acusación del gobierno: "vínculos con actos terroristas". El País puso la frase de ella: "Nunca me había sentido tan humillada". Mismo hecho, mismo día, y un lector de cada periódico se queda con una historia distinta. Con el ataque con drones que mató a dos italianos en Kuwait pasó algo parecido: unos medios abrieron con "Irán niega", otros atribuyeron el ataque a Irán y uno no nombró a ningún responsable.

## Lo que todavía no funciona

Son ocho semanas, y una guerra nueva o una elección grande cambiaría el ranking. Solo leo español e inglés: no hay prensa en árabe, chino, francés, hindi o suajili, y eso seguramente agranda la invisibilidad de África y Asia del Sur. Cinco periódicos no son "la prensa mundial". El 16% de las notas no tiene país detectado, y contar a los líderes como su país infla a Estados Unidos. Y hay un 21% de error en los temas.

Sobre la validación tengo que ser honesta: las etiquetas de las 200 notas las hizo el asistente de IA con el que programé el proyecto (Claude Code), leyendo cada titular sin ver lo que había dicho el modelo. Todavía me falta revisarlas a mano una por una. Si cambian, cambia el 79%, y lo voy a actualizar aquí.

## Por qué me importa

Estudio Estudios Globales y lo que leo de la prensa termina siendo mi idea del mundo. Después de hacer esto, cada vez que abro un periódico me pregunto qué países no están ahí. No tengo una respuesta sobre qué debería cubrir la prensa, y probablemente no sea "lo mismo para todos según su población". Pero ahora sé que el mapa que me llega está torcido, y sé más o menos hacia dónde.

Y si lees en inglés o en español, da igual: cada titular se traduce solo al idioma que elijas, con el original al lado.

Si quieres probarlo: elige un tema en "Aprende jugando" y responde diez preguntas hechas con las noticias reales del radar. Después de cada respuesta te cuenta la historia detrás. O toca un país en el mapa y mira qué se dijo de él esta semana.

[Entrar a Radar Global](https://dgabyjimeneza-star.github.io/radar-global/)
