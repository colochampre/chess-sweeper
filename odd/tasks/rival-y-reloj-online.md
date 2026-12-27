# Saber que el rival se fue, y el reloj parado al terminar
Objetivo: que en el ajedrez online se vea que el rival se fue o esta sin conexion, como en la carrera pero mas visible, y que ningun final deje un reloj corriendo.
Rama: `fix/rival-y-reloj-online`, encima de `feat/cartel-carrera` · Entrega: un PR, el tercero de la cadena · Tests: `npm test`, `npm run typecheck` · TDD: si (CLAUDE.md del usuario) · RDD: desactivado (global)

## Causa
- Las tablas acordadas y la salida voluntaria mandan el final pero no el reloj, y no cobran lo gastado en el turno.
- `leaveRoom` con la partida terminada devuelve error y no suelta el asiento: el rival solo ve una desconexion.
- Al irse en mitad de la partida el asiento se suelta, y la presencia no se vuelve a mandar: sigue "Rival conectado".

## Specs
- S1 "el texto de Se fue es muy sutil. Que tal poner ese texto en una pildora con un color acorde" → 004 AC-1311
- S2 "la cuenta atras del jugador que acepto sigue corriendo" → 003 AC-1414
- S3 "si uno se va, por ejemplo luego de aceptar tablas, el otro jugador no se entera" → 003 AC-1106, AC-1108, AC-1110, AC-1111
- Supuestos: "Se fue" en rojo y "Sin conexion" en ambar, en los tres juegos; con el rival fuera no se ofrece la
  revancha, como en la carrera; quien se va con la partida terminada suelta el asiento, y el resultado no cambia.

## Tasks
- [x] T1 (S2 S3, delegada: varios archivos, riesgo: contrato del protocolo) Motor y los dos servidores: todo final para el reloj, y salir siempre se avisa · 3aa053b
- [x] T2 (S1 S3, delegada, junto con T1) Pildora compartida, estado del rival y cartel de final sin revancha si se fue · 3aa053b
- [x] T3 (inline) Comprobacion con dos navegadores contra el servidor de LAN y contra `wrangler dev` · 3aa053b
- [x] T4 (inline, hallazgo de T1) El Worker guarda el final por tiempo: sin eso, al dormirse la sala la partida volvia a estar en curso · 3aa053b
- [x] T5 (inline, pedido del usuario) Listo como pildora verde en la carrera, AC-1311 de 004 · de300b2

## Log
### L1 · 2026-12-27 · Pedido original
"Cuando el rival abandona la partida, el texto de Se fue es muy sutil. [...] Al acordar las tablas [...] la cuenta
atras del jugador que acepto sigue corriendo. Cuando llega a 0 no pasa nada. [...] si uno se va, por ejemplo luego
de aceptar tablas, el otro jugador no se entera como en el buscaminas"

### L2 · 2026-12-27 · Comprobacion
501 tests, typecheck y compilacion en verde. Antes del arreglo, la misma prueba con dos navegadores reproducia los
dos fallos. Despues, 13 partidas contra el servidor de LAN y 31 contra `wrangler dev`, de ajedrez y ajedrez minado
y de 320 a 1366 px: tablas, abandono, desconexion, vuelta y revancha. El reloj queda quieto y sin saltos, y la
pildora no mueve el tablero ni la tira. Tambien 2 carreras en las que el rival se va. Riesgo nativo: medio, sin
revision por estar RDD desactivado.
Una vez, contra `wrangler dev`, el aviso de desconexion no habia llegado a los 500 ms; en 8 repeticiones llego entre
40 y 130 ms y no se supo la causa.
Sin probar: el final por tiempo en un navegador (minimo cinco minutos; lo cubre un test), el Worker desplegado,
Firefox, Safari ni un telefono real.
Pendiente, ya estaba: quien vuelve tras una caida no ve si el rival habia pedido la revancha.

### L3 · 2026-12-27 · Listo como pildora
502 tests, typecheck y compilacion en verde. En Edge contra LAN, 4 salas de 320 a 1366 px con los dos temas y
idiomas: sale en cada lado, se quita al cancelar, no mueve nada y no queda atenuada. Se repitieron 3 finales de
ajedrez y una carrera en la que el rival se va. "Exploto" sigue como texto.
