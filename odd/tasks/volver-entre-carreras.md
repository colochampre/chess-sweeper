# Volver a la sala entre carreras
Objetivo: que una recarga o un corte con la carrera terminada no te saque de la sala ni te cueste el marcador.
Rama: `fix/volver-entre-carreras`, encima de `feat/barra-carrera` · Entrega: un PR, el tercero de la cadena · Prevision: unas 200 lineas · Tests: `npm test`, `npm run typecheck` · TDD: si (CLAUDE.md del usuario) · RDD: desactivado (global)

## Causa
Al terminar la carrera el cliente borra el asiento guardado (003 AC-1008), porque un asiento guardado bloquea el resto
del menu (AC-1007). Sin el, tras un corte no se reintenta, y tras recargar no hay con que volver. El servidor si guarda
el sitio y el marcador.

## Specs
- S1 "si recargas o se corta la conexion, no podes volver a la sala y se pierde el marcador" → 003 AC-1008, AC-1009, AC-1010; 006 AC-525
- Diseno: con la carrera terminada, el asiento pasa de `localStorage` a `sessionStorage`. Sobrevive a recargar, no lo
  comparten las pestanas y se va al cerrarla: no ofrece al dia siguiente una sala que ya no existe. El menu lo ofrece
  sin bloquear lo demas.
- Fuera de alcance: el ajedrez, donde pasa lo mismo entre partida y revancha.

## Tasks
- [x] T1 (S1, inline: pocas lineas en cada archivo, ya leidos y con el diseno cerrado) Asiento entre carreras, reintento y menu · 4b6782a
- [x] T2 (inline) Comprobacion con navegadores contra el servidor de LAN y contra `wrangler dev`
- [x] T3 (inline, salio de T2) El mismo asiento en dos pestanas (003 AC-1010) y la sala que ya no existe · 4b6782a

## Log
### L1 · 2026-12-27 · Pedido
El usuario acepta la propuesta: "Dale, pasalo a ámbar y seguí con el arreglo".

### L2 · 2026-12-27 · Lo que aparecio al comprobar
- LAN: dos pestanas con el mismo asiento se echaban sin parar, 14 reconexiones en 6 s. Ahora 0.
- Worker: nunca cerraba la conexion reemplazada, porque buscaba la anterior con la sesion nueva del asiento. Y rechazaba
  con 1008, que el cliente reintenta, en vez de con CLOSE_REFUSED.
- `saveSeat` borraba antes de escribir y otra pestana llego a leer el hueco. Ahora escribe encima.

### L3 · 2026-12-27 · Comprobacion
540 pruebas, typecheck y build bien. Navegadores (Edge) contra LAN y `wrangler dev`, sin problemas: corte y recarga entre
carreras con revancha y marcador, otra sala, pestana cerrada, sala inexistente, dos pestanas en carrera y en ajedrez.
Sin probar: el Worker desplegado, Firefox, Safari y un telefono de verdad.

## Siguiente
Subir las tres ramas y abrir los PRs encadenados, cuando el usuario lo pida.
