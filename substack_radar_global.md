Cuarenta pestañas y ninguna respuesta

Había una escena que se repetía casi todas las semanas. Faltaban diez minutos para clase, el profe iba a preguntar por algo que había pasado al otro lado del mundo, y yo tenía cuarenta pestañas abiertas en el celular sin haber entendido nada. No era pereza. Hay demasiadas noticias y llegan de demasiados lados.

Un día me hice otra pregunta. Si casi todo lo que sé del mundo me llega por la prensa internacional, ¿qué mundo me está mostrando esa prensa? Para responderla hice Radar Global, una página que lee las noticias por mí, las ordena por tema y por país y las pone en un mapa.

Lo primero fue conseguir las noticias sin romper ninguna regla. Con web scraping leo los RSS de diez periódicos de seis regiones, entre ellos The New York Times, Al Jazeera, Infobae, DW, El País y el South China Morning Post. Para los meses anteriores usé los sitemaps que los mismos medios publican para los buscadores. De cada nota guardo solo el titular, el resumen, la fecha y el enlace, reviso el robots.txt de cada sitio y nunca hago más de una petición por segundo. Las APIs aparecieron por otro lado. Con la del Banco Mundial saqué la población de cada país, y con la de The Guardian intenté traer más notas, aunque la clave de prueba ya no sirve.

Después vino la parte que más me enseñó. Limpiar y tokenizar los titulares costó más de lo que pensaba, porque muchos del archivo había que reconstruirlos desde la dirección web y salían sin tildes. Con spaCy encontré las personas, los lugares y las organizaciones de cada nota para saber de qué país habla. Con embeddings convertí cada titular en números, y eso me sirvió para clasificarlo en diez problemas globales, para juntar las notas que cuentan el mismo hecho aunque estén en otro idioma y para armar resúmenes con frases de los propios medios.

Quería saber también qué se me estaba escapando. Hice un mapa temático con K-means, c-TF-IDF y UMAP, y salieron grupos que ninguna de mis categorías nombraba, como el papa León XIV o un escándalo bancario en Paraguay. Con el termómetro de conceptos vi cómo sube y baja cada tema semana a semana, y la diplomacia se disparó justo la semana de la cumbre de Trump, Xi y Putin en Shenzhen. Todo se actualiza solo cada seis horas con GitHub Actions, un webhook puede mandar el resumen del día a Discord o Telegram, y las gráficas de la app las hice con Plotly.

¿Funciona? Revisé a mano 200 noticias al azar. En las cien que guardé para la prueba final, el modelo acierta el tema en 79, casi ocho de cada diez.

Con eso analicé 9.806 notas de cinco periódicos entre octubre y noviembre. Lo primero que salta es que la guerra y las elecciones se llevan más de la mitad de todo, el 55%. La salud global casi no existe, con el 2,6%. Estados Unidos aparece en una de cada cinco noticias, también en los periódicos que no son estadounidenses.

Lo que me dejó pensando fue comparar la atención con la gente. En Asia del Sur vive una de cada cuatro personas del planeta y le tocó el 3,3% de las notas. Nigeria, con 233 millones de habitantes, salió 28 veces en ocho semanas. Israel, con diez millones, 587. Pensé que era porque cada medio cubre su propia región, así que quité ese efecto, y el resultado casi no se movió.

Y cuando algo sí se cubre, no se cuenta igual. El 27 de noviembre siete periódicos informaron que Costa Rica no dejó entrar a Francesca Albanese, la relatora de la ONU para los territorios palestinos. The Hindu llevó al titular la acusación de terrorismo. El País llevó la frase de ella diciendo que nunca se había sentido tan humillada. Mismo día, mismo hecho, y dos historias que dejan una idea muy distinta en quien las lee.

Ocho semanas es poco, solo leo español e inglés y cinco periódicos no son toda la prensa del mundo, así que lo tomo como una foto de dos meses. No sé qué debería cubrir la prensa, y repartir las noticias según la población tampoco tendría sentido. Lo que sí sé ahora es que el mapa que me llega está torcido, y más o menos hacia dónde.

Si quieres verlo, entra a dgabyjimeneza-star.github.io/radar-global, toca un país o elige un tema en Aprende jugando. Los titulares se traducen solos al idioma que elijas.

Lo ejecuté con asistencia de Claude Code.
