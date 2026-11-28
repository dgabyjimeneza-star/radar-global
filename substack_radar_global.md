Nadie lee todas las noticias del mundo, así que hice un programa que lo intenta

Voy a empezar con algo que me da un poco de pena admitir. Estudio Estudios Globales y la mayoría de las veces llegaba a clase sin tener muy claro qué había pasado en el mundo esa semana. No por falta de ganas. Abría una noticia en el celular, de ahí saltaba a otra, después a un hilo, y a los veinte minutos tenía cuarenta pestañas abiertas y la cabeza igual de vacía. Hay demasiadas noticias, de demasiados países, en varios idiomas, y una persona normal no alcanza.

De esa frustración salió Radar Global. Es una página que lee la prensa internacional por mí, la ordena y me deja verla en un mapa. Se puede usar gratis y sin registrarse en dgabyjimeneza-star.github.io/radar-global, y el código está abierto en GitHub para quien quiera revisarlo o copiarlo.

La idea es sencilla de contar. Todos los días el programa recoge las noticias de política internacional de varios periódicos grandes, las clasifica por problema global (guerra, elecciones, clima, migración, salud y otros cinco temas) y por país, junta las que cuentan el mismo hecho y saca un resumen corto. Después todo eso aparece en un mapa. Tocas un país y ves qué se dijo de él esta semana. Si un titular está en inglés y tú lees en español, la página te lo traduce, y al revés también.

Pero detrás de la herramienta había una pregunta que me interesaba más que la herramienta misma. Si yo me informara solo con la prensa internacional, ¿qué mundo vería? Quería saber qué temas y qué países se llevan la atención, qué partes del planeta casi no aparecen y si los periódicos cuentan la misma historia de formas distintas.

Para responder eso usé diez periódicos de seis regiones. Están The New York Times, Al Jazeera, DW en español, el South China Morning Post de Hong Kong, Infobae de Argentina, The Guardian, BBC Mundo, El País, The Hindu de India y Africanews. Esta semana entraron Euronews y Dawn, un periódico de Pakistán, y la idea es sumar dos medios nuevos cada semana hasta enero, con periódicos de Sudáfrica, Japón, Colombia, México y Nigeria, entre otros.

Una regla que me puse desde el principio fue no guardar nunca el texto completo de las noticias, porque no es mío. Del artículo solo me quedo con el titular, el resumen que publica el propio medio, la fecha y el enlace. Antes de leer cualquier sitio, el programa revisa el archivo donde cada periódico dice qué se puede leer de forma automática, y nunca le hace más de una petición por segundo. Eso tuvo un costo. France 24 bloquea justo al tipo de programa que usé, así que se quedó por fuera del análisis.

Hoy el radar tiene casi veinte mil noticias, desde agosto. Para el análisis fui más estricta y usé 9.806 notas de los cinco periódicos que tienen archivo completo entre el 3 de octubre y el 27 de noviembre, uno por región. Los demás solo tienen los días que alcancé a leer en vivo, y mezclarlo todo habría inflado a los medios que publican más. Para comparar la atención con el tamaño de cada región usé los datos de población del Banco Mundial.

Ahora, cómo funciona por dentro, que fue la parte en la que más me equivoqué y más aprendí.

Cada seis horas un programa en Python lee las páginas de noticias de cada medio. Para el pasado usé los índices que los periódicos publican para que Google los encuentre, y ahí me llevé una sorpresa fea, porque en ese archivo muchos titulares no existen como tal y toca reconstruirlos a partir de la dirección web. Por eso algunos titulares viejos salen sin tildes. No es lo ideal, pero era eso o no tener historia.

Con cada noticia el programa hace varias cosas. Busca nombres de lugares, personas y organizaciones con unos modelos de lenguaje para español e inglés, y los convierte en países, de modo que Trump cuenta para Estados Unidos y el Kremlin para Rusia. Después convierte cada titular en una especie de huella numérica con un modelo abierto que se llama Qwen3 y la compara con la descripción de los diez temas. Si ninguno se parece lo suficiente, la nota se queda sin tema, y me pareció más honesto así que forzarla. Al principio el modelo metía cualquier accidente de tránsito en migración, no sé muy bien por qué, y tuve que crear una categoría de relleno para sucesos y farándula. Luego agrupa las notas que dicen lo mismo, aunque estén en idiomas distintos, si sus huellas se parecen y salieron con pocos días de diferencia. El resumen no lo escribe una inteligencia artificial que se inventa cosas. El programa escoge las frases más representativas de lo que ya publicaron los medios, lo cual es menos bonito pero no se inventa nada.

Lo programé con ayuda de un asistente de inteligencia artificial, Claude Code, y no me da pena decirlo. Las preguntas, las decisiones sobre qué medir y la revisión fueron mías.

Lo que más me preocupaba era saber si la clasificación servía para algo. Así que tomamos 200 noticias al azar y las etiquetamos a mano. La primera pasada la hizo el asistente, y después yo las revisé una por una. Con la mitad ajusté el modelo y la otra mitad la guardé sin tocar para la prueba final. En esas cien, el modelo acierta el tema principal 79 veces, o sea, casi ocho de cada diez. Me parece bien para empezar, aunque le va mal en diplomacia y en derechos humanos, donde encuentra menos de la mitad de los casos reales.

Y ahora sí, lo que encontré.

La guerra y las elecciones se comen la mitad de todo. Los conflictos armados ocupan el 27,6% de las notas y la política electoral el 27,5%. Lo que pasa despacio casi no existe. La salud global es el tema menos cubierto, con 2,6%, y por cada noticia sobre salud hay casi once sobre conflictos. Eso me hizo pensar en cuánta gente se muere por cosas que nunca llegan a ser titular.

Estados Unidos aparece en una de cada cinco noticias, en todos los periódicos, también en los que no son estadounidenses. Después vienen China y Rusia, con un 10% cada uno. Si se juntan Estados Unidos, China, Rusia, Ucrania e Israel, al menos uno de esos cinco países sale en casi cuatro de cada diez noticias.

Lo que más me impactó fue comparar la atención con la cantidad de gente. En Asia del Sur vive una de cada cuatro personas del planeta, y esa región aparece en apenas el 3,3% de las notas. Por cada noticia sobre África subsahariana hubo siete y media sobre Europa. Nigeria, con 233 millones de habitantes, salió 28 veces en ocho semanas, e Israel, con diez millones, 587 veces. Hay 35 países que no aparecieron ni una sola vez. Yo pensaba que esto se explicaba porque cada periódico cubre su propia región, así que hice la prueba de quitarle a cada uno su región, y el resultado casi no se movió.

La tercera pregunta fue la que más disfruté. El 27 de noviembre siete periódicos contaron que Costa Rica no dejó entrar a Francesca Albanese, la relatora de la ONU para los territorios palestinos. The Hindu puso en el titular la acusación del gobierno, que hablaba de vínculos con actos terroristas. El País puso la frase de ella diciendo que nunca se había sentido tan humillada. Es el mismo hecho, el mismo día, y quien lee uno u otro periódico se queda con una historia muy distinta en la cabeza. Con el ataque con drones que mató a dos italianos en Kuwait pasó algo parecido, porque unos medios abrieron con que Irán lo negaba, otros le atribuyeron el ataque a Irán y uno ni siquiera dijo quién había sido.

También quiero ser clara con lo que no funciona. Ocho semanas es poco, y una guerra nueva o una elección grande cambiaría el ranking. Solo leo español e inglés, y sin prensa en árabe, chino, francés, hindi o suajili es muy probable que África y Asia del Sur se vean todavía más invisibles de lo que son. Cinco periódicos no son la prensa mundial. Un 16% de las notas no tiene país detectado, y contar a los presidentes como su país infla a Estados Unidos. Y el modelo se equivoca en una de cada cinco noticias.

No tengo una respuesta sobre qué debería cubrir la prensa. Tampoco creo que la solución sea repartir las noticias según la población, eso sería absurdo. Pero después de este proyecto ya no leo un periódico igual. Ahora me pregunto qué países faltan, y sé más o menos hacia dónde está torcido el mapa que me llega.

Si quieres probarlo, entra a la página y busca la sección Aprende jugando. Eliges un tema que te interese y respondes diez preguntas hechas con noticias reales, y después de cada respuesta te cuenta la historia que hay detrás. O toca cualquier país del mapa y mira qué se dijo de él esta semana. A mí me sigue sorprendiendo lo poco que aparecen algunos.

dgabyjimeneza-star.github.io/radar-global
