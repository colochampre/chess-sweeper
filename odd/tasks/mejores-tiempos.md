# Mejores tiempos del buscaminas
Objetivo: que el jugador tenga un registro propio de sus 3 mejores tiempos, sin base de datos, y un cartel al ganar.
Rama: `feat/mejores-tiempos` · Entrega: un PR · Tests: `npm test`, `npm run typecheck` · TDD: si (CLAUDE.md del usuario) · RDD: desactivado (global)

## Specs
Los criterios viven en `specs/006-modos-de-juego/spec.md`, FR-4 (AC-408 a AC-413).
- S1 "guardar los mejores 3 tiempos en el navegador del usuario [...] no depender de una base de datos" → AC-408
- S2 "un cartel al terminar una partida al estilo de Tablas acordadas [...] una carita feliz [...] el score con el tiempo realizado con dos decimales, los 3 mejores tiempos del usuario, y dos botones, uno para ver el tablero y otro de nuevo juego" → AC-409, AC-411
- S3 "un mensaje 'Well done!' o 'New record!'" y "cuando supera cualquiera de sus mejores 3 tiempos" → AC-410
- S4 "En el caso de perder, el cartel se muestra, pero distinto" (imagen: cara con venda, "You lost this one", "Game 67.61% complete", mejores tiempos) → AC-409, AC-412
- S5 "la idea del boton desplegable con las dificultades lo podemos incorporar" → AC-411
- Supuestos: un registro por nivel; solo el individual, no la carrera;
  es record si es menor que alguno de los tiempos ya guardados, asi que llenar un hueco libre no lo es
  (coincide con la imagen de ejemplo); se guarda la fecha, como en la imagen.
  El porcentaje al perder son las casillas libres destapadas sobre el total: 48 de 71 da el 67,61 % de la imagen.
- Fuera de alcance: porcentaje de victorias y racha.

## Tasks
- [x] T1 (S1 S3, delegada: escritura de varios archivos) Registro de tiempos y su sitio en el store · 0b9a74f
- [x] T2 (S2 S3, delegada, junto con T1) Cartel, textos en los dos idiomas y estilos · 0b9a74f
- [x] T3 (S2, inline) Comprobacion en navegador: temas, idiomas, niveles, movil y escritorio · 0b9a74f
- [x] T4 (S4 S5, delegada: escritura de varios archivos) Cartel al perder y desplegable de niveles, con su comprobacion en navegador · 210a9c2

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

### L3 · 2026-12-27 · Cambio de alcance pedido por el usuario
> En el caso de perder, el cartel se muestra, pero distinto: [imagen]
> Como dijiste, el porcentaje de victorias y la racha quedan afuera, pero la idea del boton desplegable con las dificultades lo podemos incorporar. Se puede?

### L4 · 2026-12-27 · Comprobacion de T4
433 tests (10 nuevos), typecheck y compilacion en verde. En Edge, 11 partidas mas entre 320 y 1920 px,
9 perdidas y 2 ganadas: porcentaje correcto, menu a la vista y pulsable, cartel entero y sin mover el
tablero, espera de unos 700 ms sin poder pulsarlo, tambien con menos movimiento. Corregido al mirarlo:
los botones no cabian en una fila y el cartel se salia con el telefono tumbado.
Sin probar en Firefox, Safari ni en un telefono real.
