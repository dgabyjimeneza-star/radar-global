# Reel Radar Global · guion de lanzamiento (60 s, vertical)

Escrito con la skill *Voz Humana Anti-IA*. Voz: femenina latinoamericana (XTTS-v2, uso no comercial).
Estructura de lanzamiento: **a quién va → el problema → por qué importa → revelación → qué hace → llamado a la acción.**

## 1. Texto final

| # | Bloque | Pantalla | Locución |
|---|---|---|---|
| 1 | A quién va | "Estudios Globales" / "Ciencia Política" como etiquetas que caen | Si estudias Estudios Globales o Ciencia Política, esto te va a sonar. |
| 2 | El problema | Reloj 7:50, mensaje del profe, pestañas que se amontonan | Faltan diez minutos para clase. El profe va a preguntar qué pasó en Sudán. Y tú tienes cuarenta pestañas abiertas… y ninguna respuesta. |
| 3 | Por qué importa | Globo de puntos: África apagada, Europa encendida, "7,5×" | Y no es solo falta de tiempo. La prensa mira poco y mira mal: por cada noticia sobre África, hay siete y media sobre Europa. |
| 4 | Revelación | Barrido de radar, aparece la marca | Por eso hicimos Radar Global. |
| 5 | Qué es | El portal en 3D, cifras clave | Lee diez periódicos de seis regiones, cada seis horas, y te lo ordena por tema y por país. |
| 6 | Función 1 | 01 · El mapa (clic en Nigeria) | Tocas un país en el mapa, y ves qué se está diciendo de él. |
| 7 | Función 2 | 02 · Compara titulares | Abres una historia, y comparas cómo la tituló cada medio. |
| 8 | Función 3 | 03 · Briefing para clase | ¿Tienes cinco minutos? Te arma el briefing para clase. |
| 9 | Función 4 | 04 · Lo que no vemos | Y te muestra lo que casi nadie está cubriendo. |
| 10 | Llamado | Escritorio + celular, marca, enlace | Radar Global. Gratis, sin registrarte. El link está en la bio. |

Cifra (de `analisis_radar.ipynb`): 7,5 notas sobre Europa por cada una sobre África subsahariana, en 9.806 notas de 5 medios (3 oct – 27 nov 2026).

## 2. Qué se cambió y por qué (frente a la versión anterior)

1. **Abre nombrando al público** ("Si estudias…"): el que se reconoce se queda; el resto no era el público.
2. **El problema es una escena, no una estadística:** el profe, el reloj, las cuarenta pestañas. Es la situación real del usuario.
3. **El dato llega después, como agravante** ("y no es solo falta de tiempo"), no como apertura.
4. **La revelación es una frase corta y sola** ("Por eso hicimos Radar Global."), con un silencio antes, como en un lanzamiento.
5. **Funciones como verbos del usuario** ("tocas", "abres", "comparas"), no como lista de características.
6. **Cierre sin adjetivos**: "Gratis, sin registrarte". Lo que el estudiante necesita saber para hacer clic.
7. **Se quitó todo lo de juego y puntos**, que no le habla al problema.

## 3. Ajustes de voz para la próxima vez

1. Si el semillero tiene un "cómo hablamos" (tuteo, muletillas, humor), pásalo y se calca.
2. Probar un gancho con una pregunta del profe real ("¿Alguien leyó lo de Sudán?") grabada por una persona.
3. Para Instagram, versión de 30 s: bloques 1, 2, 4, 6 y 10.

## 4. Versión alternativa (20% más opinión)

> ¿Estudias Estudios Globales o Ciencia Política? Entonces conoces esto: diez minutos antes de clase, cuarenta pestañas, cero idea de qué pasó en Sudán.
> Y el problema no eres tú. La prensa internacional casi no mira medio mundo: por cada noticia sobre África, siete y media sobre Europa.
> Hicimos Radar Global para eso. Diez periódicos, seis regiones, todo ordenado por tema y país. Tocas un país, comparas titulares, te llevas el briefing.
> Gratis. Sin registro. Link en la bio.

## 5. Edición "impacto" (v3)

Mismo guion y voz; cambia el montaje y el sonido para que pegue:

- **Golpes sincronizados imagen + sonido.** `remotion/src/impactos.json` marca los momentos clave de cada escena; `ensamblar.py` los convierte en segundos y los usan la música (boom en pista propia, que no se agacha con la voz) y el video (sacudida, zoom, destello, separación de color).
- **Palabras a pantalla completa:** "10 MINUTOS", "40 PESTAÑAS", "0 RESPUESTAS", "7,5×", "RADAR GLOBAL" letra por letra, y los números 01–04 de cada función.
- **Latigazos** horizontales con desenfoque de movimiento entre escenas; las ventanas del portal caen desde grande.
- **Antes de la revelación:** subida de 2,6 s, corte a negro y silencio total de 0,55 s; luego el golpe más fuerte del video.
- **Ritmo:** desde la escena 2 entra un bombo seco de tensión; después de la revelación, el beat completo y la imagen late con el bombo.
