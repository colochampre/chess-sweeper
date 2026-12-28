# Barra de la carrera con marcador
Objetivo: que la barra de arriba de la carrera se lea de un vistazo: como va la serie, que pasa ahora, que se puede hacer y por donde se sale.
Rama: `feat/barra-carrera`, encima de `feat/sonido-cuenta-atras` · Entrega: un PR, encadenado detras del de esa rama · Prevision: unas 300 lineas · Tests: `npm test`, `npm run typecheck` · TDD: si (CLAUDE.md del usuario) · RDD: desactivado (global)

## Specs
- S1 "El boton de Menu que se usa para salir podria ir con un color que indique mejor que es para salir. Actualmente tiene el mismo color que el color de su contenedor" → 004 AC-1312
- S2 "un contador de score que indique cuantas victorias tiene cada jugador durante el ciclo de vida de la sala" → 006 AC-525
- S3 "una distribucion del boton de Listo/Revancha, los textos explicativos, el Menu y el score de una mejor manera" → 006 AC-516
- Diseno: en ancho, una rejilla de tres zonas: Listo o Revancha a la izquierda, marcador con la frase debajo en el
  centro, encima del hueco entre los dos tableros, y salir a la derecha (al reves en la primera version, ver L3). En un telefono el marcador va en las pestanas,
  que ya nombran a los dos y estan justo debajo, y la barra conserva sus dos filas: frase, y salir con Listo.
- Supuestos: cuenta cada carrera ganada, tambien por porcentaje o porque el rival se fue; un empate no suma. Un rival
  nuevo empieza el marcador de cero para los dos, y tambien quien se fue y vuelve a entrar con el codigo, que para la
  sala es alguien nuevo. Una caida o una recarga con la carrera en juego no lo tocan. El boton sigue diciendo "Menu",
  como en el resto.
- Fuera de alcance: el boton Menu del ajedrez y un marcador en el ajedrez.

## Tasks
- [x] T1 (S2, delegada: varios archivos, riesgo: contrato del protocolo) Victorias de cada asiento en el motor y en la vista · d2f90cf
- [x] T2 (S1 S2 S3, delegada, junto con T1) La barra nueva, el marcador en las pestanas y el color de salir · d2f90cf
- [x] T3 (inline) Comprobacion con dos navegadores contra el servidor de LAN y contra `wrangler dev`: temas, idiomas y tamanos · d2f90cf
- [x] T4 (inline, pedido del usuario) Exploto como pildora roja, y Listo y salir intercambiados · 6eae832
- [x] T5 (inline, decidido con el usuario) Exploto en ambar: verde en orden, ambar todavia puede ganar, rojo ya no · 84fc1e7

## Log
### L1 · 2026-12-27 · Pedido original
> A continuacion quiero emprolijar la barra panel race-bar. Actualmente no me convence. El botón de Menu que se usa para salir podría ir en con un color que indique mejor que es para salir. Actualmente tiene el mismo color que el color de su contenedor. Ademas si se puede, agregar un contador de score que indique cuantas victorias tiene cada jugador durante el ciclo de vida de la sala. Probablemente un buen lugar para mostrarla sea en el mismo panel superior, pero si se te ocurre uin lugar mejor, proponelo. Si va a la barra superior, me gustaría una distribución del boton de Listo/Revancha, los textos explicativos, el Menu y el score de una mejor manera

### L2 · 2026-12-27 · Comprobacion
522 tests (16 nuevos), typecheck y compilacion en verde. En Edge, con dos navegadores, 6 salas contra el servidor
de LAN y 3 contra `wrangler dev`, cuatro carreras en cada una, de 320 a 1920 px, con los dos temas y los dos idiomas:
el marcador coincide con lo que manda el servidor en cada paso, nada se mueve entre fases y ningun texto se sale.
Incluye recarga y caida en juego, rival que se va y rival nuevo. Corregido al mirarlo: numeros mas grandes, y el
criterio de la recarga. La barra pasa de 48 a 54 px; de 761 a 980 px, a 72 para una frase de dos lineas.
Una pasada de la suite fallo en AC-103 (IA, sin tocar): 9 s con limite de 5. Repetida, en verde.
Riesgo nativo: sin revision por estar RDD desactivado. Sin probar: el Worker desplegado, Firefox, Safari ni un
telefono real. A 320 px, un marcador de dos cifras quedaria pegado a "Disconnected (120s)".
Pendiente, ya estaba: terminada la carrera, quien se cae o recarga no puede volver a la sala (AC-1008 de 003), y con
el pierde la serie.

### L3 · 2026-12-27 · Ajustes pedidos por el usuario
> Falta poner en formato pildora el texto de Explotó cuando El jugador o el rival explotan.
> Me resulta raro el boton de Menu para salir del lado izquierdo. Esperaba verlo del lado derecho. Probamos intercambiarlo de lugar con el botón de Listo? Si queda mejor lo dejamos asi, sino te pido una propuesta

Se deja intercambiado: Listo cae del lado de tu tablero. Al mirarlo en el telefono, salir se estiraba a toda la fila
al desaparecer Listo y quedaba bajo el dedo; ahora sigue a la derecha, con la frase al lado y el mismo alto.
524 tests, typecheck y compilacion en verde. En Edge contra LAN, 6 salas de 320 a 1920 px: nada se mueve entre fases y
salir nunca queda donde estaba Listo. No se repitio contra `wrangler dev`: solo cambia el cliente.
