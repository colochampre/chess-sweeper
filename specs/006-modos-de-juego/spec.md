# 006 — Modos de juego

Estado: **activo** · Nucleo: `@cm/engine/sweeper`, `@cm/engine/race` · Transportes: `@cm/worker` y
`@cm/server` · Interfaz: `@cm/client`

El juego nacio combinando el ajedrez con el buscaminas. Aqui se ofrecen ademas los dos juegos
originales, cada uno por separado.

## FR-1 · Elegir a que se juega

- **AC-101** El icono del titulo es un boton que despliega los tres juegos: el combinado, el
  ajedrez y el buscaminas. El icono y el titulo son los del juego elegido.
- **AC-102** La eleccion se recuerda en el navegador. Un valor guardado que no existe se ignora y
  se abre el combinado.
- **AC-103** Cambiar de juego en mitad de una partida online cuesta lo mismo que salir de ella, asi
  que pasa por la misma pregunta.
- **AC-104** Entrar por codigo lleva al juego de esa sala, sea cual sea el elegido en el menu.

## FR-2 · Ajedrez

Es el mismo motor sin minas, no una segunda copia de las reglas.

- **AC-201** No hay minas, ni niebla, ni numeros: el tablero entero esta revelado desde el inicio.
- **AC-202** Siempre es de 8x8. El servidor ignora cualquier otro tamano, y la interfaz no ofrece ni
  la cantidad de minas ni el panel de balance.
- **AC-203** Al coronar se elige la pieza. En el combinado sigue siendo dama siempre.
- **AC-204** La maquina no repite la misma partida. En el combinado la variedad la ponen las minas;
  aqui hace falta una pizca de azar, siempre por debajo del valor de medio peon.
- **AC-205** El emparejamiento no mezcla juegos: quien pide ajedrez juega con quien pide ajedrez.

## FR-3 · Buscaminas

- **AC-301** Tres tableros, elegidos por cantidad de minas: 10 en 9x9, 40 en 16x16 y 99 en 16x30.
- **AC-302** La primera casilla nunca es una mina, y sus vecinas tampoco si hay sitio: las minas se
  reparten al destaparla.
- **AC-303** Destapar una casilla sin minas alrededor destapa a sus vecinas en cascada. Las que
  tienen bandera no se destapan, ni a mano ni en cascada.
- **AC-304** Destapar alrededor de un numero con todas sus banderas puestas destapa el resto de sus
  vecinas. Si una
  bandera estaba mal, explota.
- **AC-305** Se gana al destapar todas las casillas sin mina, y entonces las minas quedan marcadas.
  Se pierde al destapar una mina, y entonces se ven todas y las banderas equivocadas.
- **AC-306** Terminada la partida el tablero no responde.
- **AC-307** Mientras se juega, lo que se muestra no dice donde estan las minas.

## FR-4 · Buscaminas individual

- **AC-401** Encima del tablero van el contador de minas, la cara y el cronometro. El contador y el
  cronometro son de siete segmentos.
- **AC-402** El contador es minas menos banderas y puede ser negativo. El cronometro arranca con la
  primera casilla y se para al terminar. Los dos se quedan en el limite de sus tres cifras.
- **AC-403** La cara es un boton que reinicia la partida.
- **AC-404** En un telefono el tablero de 99 minas va de pie, 30x16: tumbado no entra.
- **AC-405** El tablero del menu se juega directamente, sin una accion para empezar. Irse a una
  carrera o a otro juego abandona la partida. La accion primaria, como en los otros dos juegos, es
  jugar contra alguien: la carrera online.

## FR-5 · Carrera

Dos jugadores en una sala, cada uno con su tablero. Gana el primero que lo limpia.

- **AC-501** Empieza cuando los dos han pulsado Listo, tras una cuenta atras de 3 segundos.
- **AC-502** Hasta que la cuenta termina ningun tablero responde. Lo decide el servidor.
- **AC-503** El primero que limpia su tablero gana y la carrera termina.
- **AC-504** Si uno explota, el otro sigue. Si explotan los dos, es empate.
- **AC-505** Cada jugador solo puede tocar su tablero. El del rival se ve, pero no responde.
- **AC-506** Los dos campos tienen las mismas minas y el mismo tamano, pero repartidas de forma
  distinta: con el mismo campo, mirar el tablero del rival seria copiar.
- **AC-507** El tablero de 99 minas va de pie, 30x16, porque la pantalla se parte en dos.
- **AC-508** Encima de cada tablero van su contador y su cara. La cara informa: no se puede pulsar.
  No hay cronometro.
- **AC-509** Las minas viven en el servidor y no salen de el mientras ese tablero siga en juego.
  Se sortean sin semilla, como las de una sala (AC-205 de 003).
- **AC-510** Irse, o ausentarse mas de `ABSENCE_FORFEIT_MS`, con el tablero en juego da la victoria
  al rival; si el rival ya habia explotado, es empate. Quien ya exploto puede irse sin alterar nada.
- **AC-511** Irse o perder la conexion durante la cuenta atras la cancela: todavia no se jugaba.
- **AC-512** La revancha es volver a pulsar Listo los dos. Tableros nuevos y cuenta atras nueva.
- **AC-513** Se entra por codigo o por emparejamiento, y solo se empareja a igual cantidad de minas.
- **AC-514** En un telefono se ve un tablero cada vez, el propio. El del rival se puede consultar
  cuando el tuyo ya no se juega: porque explotaste o porque la carrera termino. La revancha
  devuelve al propio.

## FR-6 · Sonido al destapar

- **AC-601** Destapar suena con un solo beep, sean una casilla o muchas. Cuantas mas se destapan, mas
  fuerte, hasta un tope.
- **AC-602** Una bandera no suena, ni un clic sin efecto. Al pisar una mina suena solo la explosion,
  y al ganar, solo la victoria.
- **AC-603** En la carrera suena lo que destapas vos, no lo que destapa el rival.
- **AC-604** En el ajedrez minado suena al despejarse la niebla, salvo si la jugada hizo explotar una
  mina. El ajedrez normal no tiene niebla y no suena.

## FR-7 · Controles del buscaminas

Los del buscaminas de Windows 7. Valen para el individual y para la carrera.

- **AC-701** Con el dedo, un toque destapa y mantenerlo 220 ms pone o quita la bandera. Un toque en un
  numero destapa alrededor.
- **AC-702** Con el raton, el izquierdo destapa al soltar, en la casilla en que se suelte. El derecho
  pone o quita la bandera al pulsar.
- **AC-703** Destapar alrededor de un numero pide doble clic izquierdo o los dos botones a la vez. Un
  clic suelto en un numero no hace nada.
- **AC-704** La casilla bajo el raton se ilumina. Con los dos botones pulsados se iluminan las tapadas
  de alrededor, menos las que llevan bandera, y se destapan al soltar.
- **AC-705** Las flechas recorren el tablero, y la casilla activa se ilumina como con el raton encima.
  Enter destapa y Shift+Enter, con cualquiera de los dos Shift, pone o quita la bandera.
- **AC-706** En un numero, Shift+Enter equivale a los dos botones a la vez: ilumina las de alrededor
  mientras se mantiene y las destapa al soltar.
