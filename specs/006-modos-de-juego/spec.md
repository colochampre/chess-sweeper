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
- **AC-404** El tablero de 99 minas va de pie, 30x16, cuando la pantalla es mas alta que ancha o no
  llega a 540px, y tumbado en las demas. Es solo como se dibuja: girar el telefono o cambiar el tamano
  de la ventana lo recoloca al momento, sin tocar la partida.
- **AC-405** El tablero del menu se juega directamente, sin una accion para empezar. Irse a una
  carrera o a otro juego abandona la partida. La accion primaria, como en los otros dos juegos, es
  jugar contra alguien: la carrera online.
- **AC-406** A lo ancho el tablero se ve siempre entero. Si no cabe, primero cede el riel, hasta 280px,
  y despues las casillas.
- **AC-407** Lo que va debajo del tablero, el boton y la ayuda, empieza y termina donde el, sea cual sea
  el nivel.
- **AC-408** Los 3 mejores tiempos de cada nivel se guardan en el navegador, sin servidor. Cuentan
  los del individual y los de las carreras ganadas limpiando el tablero. Un dato guardado que no tiene
  la forma esperada se ignora, y sin almacenamiento se juega igual.
- **AC-409** Al terminar, gane o pierda, sale un cartel sobre el tablero con los mejores tiempos del
  nivel y su fecha. Al ganar lleva una cara riendo y el tiempo en segundos con dos decimales, con el
  recien hecho resaltado, y la frase bajo el tablero dice el mismo tiempo. Al perder lleva una cara
  vendada y cuanto se habia destapado, sin resaltar ninguno, y si no hay tiempos no hay lista.
  Perder no guarda nada.
- **AC-410** El cartel dice record cuando el tiempo es menor que alguno de los que ya estaban
  guardados en ese nivel, tambien al ganar una carrera. Ni la primera victoria, ni llenar un puesto
  libre, ni empatar lo son. Se compara en centesimas, lo mismo que se ve.
- **AC-411** El cartel permite ver el tablero, que lo cierra y deja la partida como quedo, y empezar
  una partida nueva del mismo nivel. Una flecha pegada a ese boton despliega los tres niveles, con el
  actual marcado, y elegir uno empieza una partida en el. Ningun boton toma el foco solo.
- **AC-412** Lo destapado al perder son las casillas sin mina abiertas sobre todas las sin mina, en
  tanto por ciento con dos decimales. La mina pisada no cuenta.
- **AC-413** El cartel tarda 700 ms en salir, para que se vea como quedo el tablero y nadie pulse un
  boton sin querer. Con menos movimiento sale sin fundido, pero espera igual.

AC-404 esta cubierto en parte en `packages/client/tests/sweeper.test.ts`: que la partida no depende de
la pantalla. Como se coloca, AC-406 y AC-407 son maquetado y se comprueban a mano.
AC-408 a AC-413 estan en `packages/client/tests/sweeperRecords.test.ts`: la tabla, lo guardado, el
porcentaje, el estado al terminar, lo que pinta el cartel y que la hoja de estilos pide la espera. Su
aspecto, que quepa sobre el tablero, hacia donde abre el desplegable, la espera en el navegador y el
foco al pulsar se comprueban a mano. Que las carreras ganadas cuenten (AC-408 y AC-410) esta en
`packages/client/tests/raceCard.test.ts`.

## FR-5 · Carrera

Dos jugadores en una sala, cada uno con su tablero. Gana el primero que lo limpia.

- **AC-501** Empieza cuando los dos han pulsado Listo, tras una cuenta atras de 3 segundos.
- **AC-502** Hasta que la cuenta termina ningun tablero responde. Lo decide el servidor.
- **AC-503** El primero que limpia su tablero gana y la carrera termina.
- **AC-504** Si uno explota, el otro sigue. Si explotan los dos, gana el que mas casillas sin mina
  destapo, que con campos iguales es el de mayor porcentaje; con las mismas es empate.
- **AC-505** Cada jugador solo puede tocar su tablero. El del rival se ve, pero no responde.
- **AC-506** Los dos campos tienen las mismas minas y el mismo tamano, pero repartidas de forma
  distinta: con el mismo campo, mirar el tablero del rival seria copiar.
- **AC-507** El tablero de 99 minas es de 30x16, de pie. Con la pantalla apaisada el propio se dibuja
  tumbado, para jugarlo mas grande, y el del rival sigue de pie a su lado, con el mismo alto: esta para
  verlo de reojo.
- **AC-508** Encima de cada tablero van su contador y su cara. La cara informa: no se puede pulsar.
  No hay cronometro.
- **AC-509** Las minas viven en el servidor y no salen de el mientras ese tablero siga en juego. Los
  numeros de las casillas tapadas tampoco, salvo los de AC-521.
  Se sortean sin semilla, como las de una sala (AC-205 de 003).
- **AC-510** Irse, o ausentarse mas de `ABSENCE_FORFEIT_MS`, con el tablero en juego da la victoria
  al rival; si el rival ya habia explotado, gana solo si habia destapado mas, y si no es empate. Quien
  se va o agota la ausencia nunca gana: quien ya exploto puede irse sin terminar la carrera del otro,
  pero si este explota despues con menos destapado es empate. El aviso al salir dice cual de las dos
  cosas va a pasar.
- **AC-511** Irse o perder la conexion durante la cuenta atras la cancela: todavia no se jugaba.
- **AC-512** La revancha es volver a pulsar Listo los dos. Tableros nuevos y cuenta atras nueva.
- **AC-513** Se entra por codigo o por emparejamiento, y solo se empareja a igual cantidad de minas.
- **AC-514** En un telefono se ve un tablero cada vez, el propio. El del rival se puede consultar
  cuando el tuyo ya no se juega: porque explotaste o porque la carrera termino. La revancha
  devuelve al propio.
- **AC-515** Mientras falte alguien por pulsar Listo se dice que la carrera empieza cuando lo esten los
  dos; y con el tuyo ya pulsado, que falta el del rival.
- **AC-516** En la barra, encima de los tableros, Listo o la revancha va a la izquierda, el marcador en
  el centro con esa frase debajo, y salir a la derecha con un color propio (AC-1312 de 004).
  Nada se mueve ni cambia de alto cuando aparece el boton o cambia lo que dicen. En un telefono la
  frase va arriba, y debajo salir a la derecha y Listo con el resto de la fila; sin Listo, la frase y
  salir van en una fila del mismo alto, y salir no queda donde estaba Listo.
- **AC-517** El codigo de sala se ve en el sitio del tablero del rival, y solo hasta que llega.
- **AC-518** Al pulsar Listo, si el tablero queda cortado por abajo, la pagina baja hasta el con una
  animacion suave, o sin ella si el sistema pide menos movimiento. En un telefono de pie el tablero de 99
  minas mide como mucho lo que la pantalla, para que ahi se vea entero, con casillas de 16px como minimo.
- **AC-519** Al terminar la carrera, si el resultado y la revancha quedaron fuera de la vista, la pagina
  sube hasta el cartel, o hasta la barra si no lo hay, igual de suave. Espera un momento antes: deja ver
  el tablero, y quien seguia tocando casillas no pulsa un boton sin querer.
- **AC-520** Tus jugadas se ven y suenan en el acto, sin esperar la ida y vuelta al servidor: las
  banderas siempre, y al destapar, si con lo que se ve ya se podia deducir que la casilla era segura.
  Solo esperan la primera casilla, lo que hay que adivinar y las deducciones mas dificiles.
- **AC-521** Para eso el servidor adelanta a cada jugador los numeros que su propio tablero ya permite
  deducir, hasta dos deducciones seguidas. Nunca una mina ni una casilla que habria que adivinar, y al
  rival no le llegan. Quien los lea en el cable sabe lo mismo que destapando esas casillas sin riesgo.
- **AC-522** Manda el servidor. Contesta a cada jugada, cambie algo o no, y lo que diga sustituye a lo
  dibujado. Lo que siga de camino se conserva mientras tanto, y que se gana o se pierde solo lo dice el.
  Si se cae la conexion se vuelve a lo ultimo que confirmo, y lo que se pulse sin ella se le manda al volver.
- **AC-523** A quien ve terminar la carrera le sale sobre su tablero el cartel del individual, tambien
  si la ve terminar al recuperar la conexion, pero no al recargar la pagina despues. Ganando limpio
  lleva su tiempo, medido por el servidor desde el fin de la cuenta atras, y lo guarda una vez. Ganando
  de otra manera, perdiendo o empatando lleva cuanto destapo, segun lo ultimo que dijo el servidor, y
  no guarda nada. El empate tiene su titulo, y tambien ganar habiendo explotado: dice que llegaste mas
  lejos, no que lo hiciste bien. Se quita al cerrarlo, con la carrera siguiente, al llegar un rival
  nuevo y al salir. En un telefono, quien miraba el tablero del rival vuelve al suyo.
- **AC-524** El cartel de la carrera permite ver el tablero y pedir la revancha, sin niveles. Pedida,
  el cartel sigue y el boton espera al rival; si la pidio el, es para aceptarla. Si el rival se fue no
  hay boton. Aqui y en el individual, los botones van en una fila y ocupan el ancho del cartel.
- **AC-525** Cada jugador lleva la cuenta de las carreras que gano mientras el rival sea el mismo:
  limpiando, por porcentaje o porque el otro se fue. El empate no suma. La revancha la conserva, y
  tambien volver a una carrera en juego tras una caida o una recarga; con la carrera terminada no se
  vuelve (AC-1008 de 003). Con un rival nuevo empieza de cero para los dos, y tambien lo es quien se
  fue y vuelve a entrar con el codigo. Si el rival se fue, se sigue viendo hasta que llega otro. En
  ancho va en la barra, con tu numero a la izquierda como tu tablero; en un telefono, cada numero en
  la pestana de su jugador. Antes de que llegue el rival no hay marcador.

AC-501 a AC-515 y AC-525 estan en `packages/engine/tests/race.test.ts`, salvo lo que es de pantalla.
Donde salen el marcador y los botones, en `packages/client/tests/raceBar.test.ts`. AC-520 a
AC-522, en `packages/client/tests/raceAhead.test.ts`. AC-523, AC-524, las frases de la barra y el aviso
al salir, en `packages/client/tests/raceCard.test.ts`. La colocacion de los tableros y del cartel, hacia
donde se desplaza la pagina y la vuelta al tablero propio se comprueban a mano.

## FR-6 · Sonido al destapar y al contar

- **AC-601** Destapar suena con un solo beep, sean una casilla o muchas. Cuantas mas se destapan, mas
  fuerte, hasta un tope.
- **AC-602** Una bandera no suena, ni un clic sin efecto. Al pisar una mina suena solo la explosion,
  y al ganar, solo la victoria.
- **AC-603** En la carrera suena lo que destapas vos, no lo que destapa el rival.
- **AC-604** En el ajedrez minado suena al despejarse la niebla, salvo si la jugada hizo explotar una
  mina. El ajedrez normal no tiene niebla y no suena.
- **AC-605** El audio se prepara con la primera pulsacion o tecla en la pagina, sea donde sea. Hacerlo
  con el primer sonido retrasaba mas de 30 ms la primera casilla, a solas y en la carrera.
- **AC-606** La cuenta atras de la carrera suena a los dos: un aviso con cada numero y, al poder jugar,
  otro mas agudo y mas largo. Si se cancela, el de empezar no suena.

## FR-7 · Controles del buscaminas

Los del buscaminas de Windows 7, salvo que en un numero basta un clic. Valen para el individual y para
la carrera.

- **AC-701** Con el dedo, un toque destapa y mantenerlo 220 ms pone o quita la bandera. Un toque en un
  numero destapa alrededor.
- **AC-702** Con el raton, el izquierdo destapa al soltar, en la casilla en que se suelte. El derecho
  pone o quita la bandera al pulsar.
- **AC-703** Un clic izquierdo en un numero destapa alrededor al soltar, y los dos botones a la vez
  tambien. Si al numero le faltan banderas, no hace nada (AC-304).
- **AC-704** La casilla bajo el raton se ilumina. Con un numero pulsado, o con los dos botones, se
  iluminan las tapadas de alrededor, menos las que llevan bandera, y se destapan al soltar.
- **AC-705** Las flechas recorren el tablero tal como se ve, tambien de pie, y la casilla activa se
  ilumina como con el raton encima.
  Enter destapa y Shift+Enter, con cualquiera de los dos Shift, pone o quita la bandera. La barra
  espaciadora hace lo mismo que Enter, sola o con Shift.
- **AC-706** En un numero, Shift con Enter o Espacio equivale a los dos botones a la vez: ilumina las de alrededor
  mientras se mantiene y las destapa al soltar.
- **AC-707** En el Ajedrez Minado el dedo pone la bandera igual: manteniendo los mismos 220 ms sobre una
  casilla tapada, sin mover al levantarse. En las demas, tocar despacio es tocar.
- **AC-708** La ayuda bajo el tablero, en los dos juegos con minas, cuenta los controles de aquello con lo
  que se apunta, el raton o el dedo. Lo dice el navegador (`pointer`), no el tamano de la pantalla.
