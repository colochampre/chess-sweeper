# Modos de juego
Objetivo: elegir entre el combinado, ajedrez y buscaminas (individual y carrera online).
Rama: `feat/modos-de-juego` · Entrega: commits por unidad; el corte en PRs lo decide el usuario · Tests: `npm test`, `npm run typecheck`

## Specs
Los criterios detallados viven en `specs/006-modos-de-juego/spec.md` (convencion del repo).
- S1 "cambiar el icono del titulo de la app (la mina) por un boton con icono que sea desplegable para seleccionar el modo de juego" → FR-1
- S2 "Para el modo ajedrez [...] sin las minas y sin las configuraciones para agrandar el tablero. Revisar si hace falta ajustar algun comportamiento" → FR-2
- S3 "10 minas, 9x9, 40 minas 16x16 y 99 minas 16x30 (o 30x16 en el modo carrera [...])" → FR-3
- S4 "en el caso del modo individual, el cronometro [...] estilo de siete segmentos [...] la cara es un boton que se puede usar para reiniciar la partida" → FR-4
- S5 "los dos le dan a Listo, comience una cuenta regresiva de 3s [...] el que primero lo logra, gana. Si uno explota, el otro puede seguir. Si ambos explotan es empate. El tablero del rival no se puede tocar" → FR-5
- Supuestos: campos distintos por jugador; carrera tambien por emparejamiento; revancha pulsando Listo.

## Tasks
- [x] T1 (S2, inline) Ajedrez en motor, protocolo, transportes y maquina · 0c35697, 24c6a45
- [x] T2 (S3, inline) Motor del buscaminas · 3ba5f59
- [x] T3 (S5, inline, riesgo: contrato y concurrencia) Sala de carrera y transportes · 0c35697
- [x] T4 (S1 S2, inline) Selector de juego y ajedrez en la interfaz · 80145da
- [x] T5 (S3 S4 S5, inline) Buscaminas en la interfaz: individual y carrera · 80145da
- [x] T6 (inline) Documentacion y comprobacion en navegador · 7a01a59

## Log
### L1 · Pedido original
> Actualmente mi juego combina el ajedrez con el buscaminas, con opción de interfaz en ingles y español.
>
> Quiero cambiar el ícono del título de la app (la mina) por un botón con ícono que sea desplegable para seleccionar el modo de juego. Los modos de juego serían el actual Chess Sweeper, el modo Ajedrez y el modo Buscaminas. Es decir, cada juego original. Así el usuario decide cuál quiere jugar. Actualmente solo está hecho el que combina ambos.
> Hay un sistema online para que dos usuarios puedan jugar entre sí. Quiero aprovecharlo para agregar un modo carrera en el buscaminas, en el que dos jugadores se unen a una sala, los dos le dan a Listo, comience una cuenta regresiva de 3s y en una pantalla dividida, con dos tableros de buscaminas, cada jugador intente ganar en el suyo, y el que primero lo logra, gana. Si uno explota, el otro puede seguir. Si ambos explotan es empate. El tablero del rival no se puede tocar. Tampoco se puede tocar hasta que la cuenta regresiva empieza el juego. Además del modo carrera, debe haber modo individual, sin cuenta regresiva. El tablero se debe poder configurar con cantidad de minas, lo cual agranda la cantidad de casilleros. Un ejemplo de opciones puede ser 10 minas, 9x9, 40 minas 16x16 y 99 minas 16x30 (o 30x16 en el modo carrera, ya que se tiene que dividir la pantalla).
> El tablero debe tener el contador de minas, el indicador de estado con el icono de cara amarilla para cada jugador, y en el caso del modo individual, el cronometro. El contador y cronometro con el estilo de siete segmentos. En el modo individual, la cara es un botón que se puede usar para reiniciar la partida, pero que en el modo carrera aparezca presionado o que no se pueda cliquear
>
> Para el modo ajedrez, seguiría una lógica muy similar a la principal, del juego combinado, pero sin las minas y sin las configuraciones para agrandar el tablero. Revisar si hace falta ajustar algún comportamiento

### L2 · 2026-12-22
`main` local estaba en el PR #16 y se adelanto hasta el #27 antes de ramificar. RDD desactivado (global).

### L3 · 2026-12-22
329 tests y typecheck de los cinco paquetes en verde. En Chrome: los tres juegos, carrera con dos
navegadores contra el servidor de LAN y contra `wrangler dev` (ganar, perder, empate, recarga,
abandono), coronacion, bandera con el dedo y ancho de movil. Pendiente: verificacion independiente
de T3 (contrato y concurrencia).

### L4 · 2026-12-22 · Verificacion independiente
Un bloqueo: el cliente no se reconectaba tras una caida en una carrera (`online.ts` solo contaba
`seated`, no `race-seated`). RED en `reconnect.test.ts`, corregido, y la sonda del verificador pasa.
331 tests en verde. Queda sabido: quien cierra la pestana en la sala de una carrera, antes de
empezar, conserva el asiento.

### L5 · 2026-12-22 · Entrega
Tres PRs encadenados hacia `main`, en orden: `feat/buscaminas-motor`, `feat/salas-ajedrez-carrera`, `feat/modos-de-juego`.
