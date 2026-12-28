# Cartel de resultado en la carrera
Objetivo: que cada jugador vea al terminar la carrera el mismo cartel que en el individual, y que un empate lo decida el porcentaje.
Rama: `feat/cartel-carrera`, encima de `feat/mejores-tiempos` · Entrega: un PR, encadenado detras del de esa rama · Tests: `npm test`, `npm run typecheck` · TDD: si (CLAUDE.md del usuario) · RDD: desactivado (global)

## Specs
Los criterios viven en `specs/006-modos-de-juego/spec.md`, FR-5.
- S1 "el que gana ve el cartel de ganador con su tiempo y sus mejores 3 tiempos, y el que pierde ve el porcentaje del tablero completado y sus mejores 3 tiempos" → AC-523
- S2 "En el caso de empate, gana el que mayor porcentaje completo, y se muestra el porcentaje en lugar del tiempo realizado" → AC-504, AC-523
- S3 "los botones al final del cartel son el de ver el tablero y Revancha" → AC-524
- S4 "centrar el contenido textual de la tabla para que queden espaciados de manera uniforme" → hecho en `feat/mejores-tiempos`
- Supuestos: mismo porcentaje exacto sigue siendo empate, con su propio cartel; quien se va nunca gana, aunque
  llevara mas; el tiempo va del final de la cuenta atras a la ultima casilla y lo mide el servidor; ganar limpiando
  el tablero cuenta para los mismos 3 mejores tiempos del nivel; ganar por porcentaje o por abandono no guarda nada;
  tras recargar la pagina con la carrera ya terminada no vuelve a salir el cartel, pero si el resultado en la barra.

## Tasks
- [x] T1 (S2, delegada: escritura de varios archivos, riesgo: contrato del protocolo) Desempate por porcentaje y tiempo del ganador en el motor · a4b0002
- [x] T2 (S1 S3, delegada, junto con T1) Cartel en la pantalla de la carrera · a4b0002
- [x] T3 (inline) Comprobacion con dos navegadores contra el servidor de LAN y contra `wrangler dev` · a4b0002
- [x] T4 Titulo propio al ganar habiendo explotado, etiquetas cortas de la revancha y botones a lo ancho (pedido del usuario) · 738cc4e
- [x] T5 Color propio para los botones secundarios de todos los carteles, AC-1310 de 004 (pedido del usuario) · 8fb9e36

## Log
### L1 · 2026-12-27 · Pedido original
> Quedó bien! Vamos con el modo carrera:
> - En el modo carrera también se muestra el cartel a cada jugador: el que gana ve el cartel de ganador con su tiempo y sus mejores 3 tiempos, y el que pierde ve el porcentaje del tablero completado y sus mejores 3 tiempos.
> - En el caso de empate, gana el que mayor porcentaje completó, y se muestra el porcentaje en lugar del tiempo realizado.
> - En ambos casos los botones al final del cartel son el de ver el tablero y Revancha.
> Un pequeño ajuste a la tabla de tiempos, centrar el contenido textual de la tabla para que queden espaciados de manera uniforme, como en las imagenes de ejemplo

### L2 · 2026-12-27 · Comprobacion
473 tests (40 nuevos), typecheck y compilacion en verde. En Edge, 22 carreras entre dos navegadores: 14
contra el servidor de LAN y 8 contra `wrangler dev`, con los tres niveles y pantallas de 360 a 1920 px.
Cada cartel se comparo con lo que mando el servidor: resultado, porcentaje, tiempo, lo guardado una sola
vez, revancha, abandono, recarga y dos empates con lo mismo destapado. Corregido al mirarlo: el fondo
oscuro tapaba toda la columna y el titulo no iba en mayusculas como en el individual.
Riesgo nativo: medio, sin revision por estar RDD desactivado. Sin probar: el Worker desplegado, Firefox,
Safari ni un telefono real.

### L3 · 2026-12-27 · Ajustes del cartel
Ganar habiendo explotado dice "Llegaste mas lejos!"; "Bien hecho!" queda para quien no exploto. En el
cartel, la revancha dice "Aceptar revancha" o "Esperando…"; la barra conserva sus frases.
475 tests en verde con la suite sola. A la vez que typecheck y build, AC-103 (IA, sin tocar) paso su limite
de 5 s por 30 ms; sola tarda 3,2 s. En Edge, contra LAN, 7 carreras y 11 partidas del individual de 320 a
1920 px, en los dos idiomas: una fila, de borde a borde y sin texto cortado.

### L4 · 2026-12-27 · Botones de los carteles
El boton secundario tenia el color del cartel (`--bg-soft`). Ahora usa `--raised`, que define cada tema.
476 tests, typecheck y compilacion en verde. Visto en Edge con los dos temas en el final del ajedrez, el
del ajedrez minado, el aviso al salir y el buscaminas, y en 3 carreras contra el servidor de LAN.
