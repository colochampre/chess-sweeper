# Chess Minesweeper

Ajedrez mezclado con Buscaminas. Hay minas escondidas en el centro del tablero: la pieza que
pisa una vuela por los aires con todo lo que tenga alrededor, sea tuyo o del rival.

**[Jugar ahora](https://chess-sweeper.cm-worker.workers.dev/)**, sin instalar nada ni crear una
cuenta. Funciona en el ordenador y en el teléfono, en español y en inglés.

![Chess Minesweeper](packages/client/public/og-image.png)

## Los tres juegos

- **Ajedrez Minado:** la mezcla de los dos.
- **Ajedrez:** el de siempre, sin minas.
- **Buscaminas:** a solas contra el cronómetro, o en una carrera online en la que gana el primero que
  limpia su tablero; si explotan los dos, el que más haya destapado.

Se cambia de uno a otro con el icono que está junto al título. A los dos ajedreces se juega online,
contra la máquina o de a dos en el mismo dispositivo. Para jugar online con un amigo basta con
pasarle el código de la sala.

Arriba a la derecha se elige el tema, claro u oscuro, y el idioma.

## Cómo se juega al Ajedrez Minado

Valen las reglas del ajedrez, con estos añadidos:

- **Los números avisan.** Dicen cuántas minas hay alrededor de esa casilla, como en el Buscaminas.
- **Las piezas van despejando el tablero** a medida que avanzan.
- **También se explota por el camino.** Una torre que cruza el centro puede no llegar a su destino. El
  caballo salta: solo se arriesga donde cae.
- **La explosión alcanza a las casillas vecinas**, y si ahí hay otra mina, también estalla.
- **Si tu rey vuela, pierdes.** Si vuelan los dos a la vez, es empate.
- **El clic derecho pone una bandera** donde sospechas que hay una mina; en el teléfono, mantener
  pulsada la casilla. El rival no la ve.

## Controles del Buscaminas

| Acción | Ratón | Teclado | Teléfono |
|---|---|---|---|
| Destapar | Clic | Flechas, y Enter o Espacio | Tocar |
| Poner o quitar una bandera | Clic derecho | Shift + Enter o Espacio | Mantener pulsado |
| Destapar alrededor de un número | Clic en el número, o los dos botones | Shift + Enter o Espacio | Tocar el número |

Destapar alrededor funciona cuando el número ya tiene todas sus banderas puestas.

## Correrlo en tu ordenador

Hace falta [Node.js](https://nodejs.org) 22.12 o posterior. Desde la carpeta del proyecto:

```bash
npm install
npm start
```

Después abre <http://localhost:8787>. Desde otro dispositivo de la misma red, entra con la IP de ese
ordenador en lugar de `localhost`.

## Créditos

Las piezas son el set **cburnett**, de Colin M.L. Burnett
([licencia](packages/client/public/assets/pieces/cburnett/LICENSE.md)).
