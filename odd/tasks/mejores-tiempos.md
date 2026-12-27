# Mejores tiempos del buscaminas
Objetivo: que el jugador tenga un registro propio de sus 3 mejores tiempos, sin base de datos, y un cartel al ganar.
Rama: `feat/mejores-tiempos` · Entrega: un PR · Tests: `npm test`, `npm run typecheck` · TDD: si (CLAUDE.md del usuario) · RDD: desactivado (global)

## Specs
Los criterios viven en `specs/006-modos-de-juego/spec.md`, FR-4 (AC-408 a AC-411).
- S1 "guardar los mejores 3 tiempos en el navegador del usuario [...] no depender de una base de datos" → AC-408
- S2 "un cartel al terminar una partida al estilo de Tablas acordadas [...] una carita feliz [...] el score con el tiempo realizado con dos decimales, los 3 mejores tiempos del usuario, y dos botones, uno para ver el tablero y otro de nuevo juego" → AC-409, AC-411
- S3 "un mensaje 'Well done!' o 'New record!'" y "cuando supera cualquiera de sus mejores 3 tiempos" → AC-410
- Supuestos: un registro por nivel; solo el individual, no la carrera; el cartel sale al ganar, no al perder;
  es record si es menor que alguno de los tiempos ya guardados, asi que llenar un hueco libre no lo es
  (coincide con la imagen de ejemplo); se guarda la fecha, como en la imagen.
- Fuera de alcance: porcentaje de victorias, racha y el desplegable de "New Game" de la imagen.

## Tasks
- [x] T1 (S1 S3, delegada: escritura de varios archivos) Registro de tiempos y su sitio en el store · 0b9a74f
- [x] T2 (S2 S3, delegada, junto con T1) Cartel, textos en los dos idiomas y estilos · 0b9a74f
- [x] T3 (S2, inline) Comprobacion en navegador: temas, idiomas, niveles, movil y escritorio · 0b9a74f

## Log
### L1 · 2026-12-27 · Pedido original
> Se pueden guardar los mejores 3 tiempos en el navegador del usuario? Y mostrar un cartel en el modo individual cuando supera cualquiera de sus mejores 3 tiempos? La idea es no depender de una base de datos, pero que el jugador siga teniendo algún registro propio
> Si se puede, la idea es agregar en buscaminas un cartel al terminar una partida al estilo de Tablas acordadas del chess. Debe mostrar una carita feliz, un mensaje 'Well done!' o 'New record!', el score con el tiempo realizado con dos decimales, los 3 mejores tiempos del usuario, y dos botones, uno para ver el tablero y otro de nuevo juego. Adjunto imagen de ejemplo

### L2 · 2026-12-27 · Comprobacion
423 tests (20 nuevos), typecheck y compilacion en verde. En Edge, 12 partidas ganadas de verdad entre
320 y 1920 px, con los tres niveles, los dos temas y los dos idiomas: el tablero no cambia de sitio ni
de tamano respecto a `main` y el cartel se ve entero. Corregido al mirarlo: columnas desalineadas, el
cartel fuera de la vista con el telefono tumbado, y records por milisegundos que no se ven.
Riesgo nativo: medio, sin revision por estar RDD desactivado. Sin probar en Firefox, Safari ni en un
telefono real.
