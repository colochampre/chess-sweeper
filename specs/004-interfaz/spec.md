# 004 — La interfaz

Estado: **activo** · Cliente: `@cm/client` · Tests: `packages/client/tests/preview.test.ts`

`packages/client` no tiene montaje de DOM en los tests. Igual que con `planConnect`,
`drawButton`, `clockRemaining` y `formatClock`, lo que se puede sacar a una funcion pura se
saca y se prueba; lo que es maquetado se comprueba a mano y se dice cual es cual.

## FR-1 · El menu muestra el juego, no un formulario

El menu abria con un parrafo que explicaba las reglas y catorce controles. Lo que uno viene a
hacer no estaba en pantalla: estaba despues de contestar un cuestionario.

- **AC-101** El menu dibuja un tablero en la posicion inicial, con la niebla puesta. No es un
  dibujo: sale del mismo motor que una partida, asi que el dia que cambien las piezas, la
  cascada de revelado o el tamano por defecto, el menu cambia solo.
- **AC-102** El tablero del menu se arma desde `PlayerView`, nunca desde `GameState`. Nadie
  esta jugando, asi que filtrar las minas "no pasa nada" — y esa es exactamente la frase con
  la que el modo online heredo los supuestos de un solo jugador. La garantia es estructural
  en todos los consumidores o no es una garantia.
- **AC-103** El tablero del menu se dibuja con una semilla fija. Una semilla al azar cambiaria
  el menu en cada visita sin que nadie lo haya pedido, y dejaria el test sin nada que afirmar.
- **AC-104** El tablero del menu no responde al clic ni al clic derecho.
- **AC-105** El tablero del menu no registra sus piezas en el reproductor de animaciones. El
  registro es global y por `id`: dos tableros vivos a la vez se pisarian las referencias.

- **AC-106** El tablero del menu se dibuja con la dificultad elegida: subirla espesa la
  niebla y bajarla la afloja. La eleccion se ve en el tablero, que es donde va a importar, en
  vez de en un porcentaje escrito debajo de un boton.

## FR-2 · El tablero se dibuja en un componente sin estado

Hasta ahora `Board` leia del store y devolvia `null` sin partida, asi que el tablero solo
podia existir dentro de una partida en curso.

- **AC-201** `BoardView` recibe todo lo que dibuja por props y no importa el store.
- **AC-202** `Board` sigue siendo el unico que habla con el store: arma la escena y se la pasa.
  Un solo sitio que sepa de estado, un solo sitio que sepa de pintura.

## FR-3 · Una sola accion primaria

- **AC-301** El menu ofrece una unica accion primaria. Las demas maneras de empezar son
  visiblemente secundarias.
- **AC-302** Cantidad de minas, color y fuerza de la maquina abren plegadas y con su valor por
  defecto puesto. Se puede empezar una partida sin abrirlas.
- **AC-303** El tamano del tablero desaparece del menu. Ya vivia en el panel de balance
  (`BalancePanel.tsx`), con el mismo rango 6-12, y su propia ayuda decia que era para pruebas.
  Un control de desarrollo duplicado al lado de la eleccion principal.
- **AC-304** La etiqueta de la accion primaria dice lo que hace, y no promete lo que no hay.
  Mientras la unica accion fue crear una sala y esperar a que alguien apareciese con un
  codigo, "Empezar partida" era mentira y la primaria decia "Crear sala".
  Con el emparejamiento (AC-503 de 005) SI hay rival del otro lado, asi que la primaria pasa
  a ser "Empezar partida" y "Crear sala" baja a secundaria como "Jugar con un amigo". El
  criterio no cambia —la etiqueta sigue teniendo que ser exacta—, cambia lo que es exacto.
- **AC-305** La caja del codigo y su boton estan a la vista, y la caja se explica sola: lleva
  "Entrar con un codigo" dentro y no encima. Empezo siendo un boton que desplegaba la caja al
  pulsarlo —decia que hacia falta un codigo sin ensenar donde ponerlo, asi que lo que pedia la
  opcion se descubria DESPUES de elegirla— y despues una caja con etiqueta aparte, que decia
  lo mismo dos veces. Un control que hay que abrir para saber que pide no explica nada, y el
  sitio donde se escribe el codigo es la explicacion.
- **AC-306** El menu no lleva notas de desarrollo. Habia una diciendo con que comando se
  levanta el servidor en local, que es informacion para quien programa esto y no para quien
  viene a jugar. Vive en el README, en `docs/deploy.md` y en `openspec/config.yaml`: el menu
  era el cuarto sitio y el unico de cara al jugador.
  Un texto de ayuda dentro de la caja NO es una etiqueta: desaparece al escribir y no se
  anuncia igual, asi que el campo lleva ademas un nombre accesible. Y ese texto lleva su
  propio estilo, porque el de la caja esta pensado para que un codigo se lea como un codigo.

AC-301, AC-302 y de AC-304 a AC-306 son decisiones de maquetado y de texto: se comprueban a
mano, igual
que AC-1313 de 003. AC-303 si se puede leer del codigo.

## FR-4 · El menu propone, no impone

El menu abria en "Sin reloj" porque era lo que hacian todas las partidas el dia que se
escribio FR-14: el reloj no existia todavia. Ya existe, y un menu que propone la opcion de no
usarlo esta proponiendo la de antes.

- **AC-401** El reloj se enciende con una casilla y se elige con botones. La casilla viene
  marcada; los botones —5m, 10m, 15m, 30m y 1h— van de la mas corta a la mas larga y se
  ofrecen a la vista y no en un desplegable: son cortos y caben, asi que esconderlos detras de
  un clic solo anadia un paso para leer lo mismo. Las etiquetas van abreviadas para que los
  cinco entren en una fila: partidas en dos lineas se leen peor que abreviadas.
  Jugar sin reloj NO es uno de los botones. Puesto entre ellos, elegirlo borraba de paso el
  control que tenias puesto; como casilla, apagar y volver a encender lo recuerda. Y sigue
  existiendo, que es lo que importa: proponer no es imponer, y contra la maquina y en dos
  jugadores tampoco hay reloj.
- **AC-402** El valor por defecto de cada lista del menu es una constante con nombre, no "el
  primero del array". Reordenar una lista es una decision de maquetado; cambiar lo que viene
  marcado es una decision de producto. Atadas, la primera hacia la segunda en silencio, que es
  exactamente como este cambio habria pasado sin que ningun test dijese nada.
- **AC-403** Lo que el menu propone no toca lo que el servidor asume. Un `create` sin control
  de tiempo sigue creando una sala sin reloj (AC-1401 de 003): el defecto de la pantalla y el
  del cable son dos cosas, y solo el segundo es una garantia.
- **AC-404** Cada boton dice los minutos, y lo que dice es cierto: los controles que ofrece el
  menu NO llevan incremento. Un boton que dijese "10 min" sobre un control de 10+5 sumaria
  cinco segundos por jugada, y la partida duraria bastante mas de diez minutos: seria la misma
  clase de mentira que AC-304 prohibe en la accion primaria.
  El motor sigue teniendo los controles con incremento y el cable los sigue aceptando; lo que
  no hace el menu es ofrecerlos con una etiqueta que no los describe.

De AC-401 a AC-404 estan cubiertos en `packages/client/tests/menuOptions.test.ts`. Que se
dibujen como botones es maquetado y se comprueba a mano.

## FR-5 · Las tres pantallas son la misma aplicacion

Cada pantalla traia su propio armazon: el menu con el titulo "Chess Minesweeper", el lobby
con otro que decia "Sala online", y la partida sin ninguno. Ademas el riel cambiaba de ancho
al entrar a jugar. Pasar de una a otra parecia cambiar de aplicacion.

- **AC-501** La cabecera es una sola y vive en `App`, no en cada pantalla. Menu, lobby y
  partida no la declaran ni la pueden contradecir.
- **AC-502** Las tres usan la misma rejilla: tablero a la izquierda, riel de 340px a la
  derecha, mismo hueco y mismo ancho maximo. Lo unico que cambia entre pantallas es el
  contenido del riel, que es lo unico que de verdad cambia.
- **AC-503** Lo que se cuenta del tablero va debajo del tablero, en el mismo sitio en las
  tres. La ayuda del clic derecho estaba al final del HUD, que es la columna de al lado.
- **AC-504** El velo de fin de partida se cine al tablero y no a la columna. Con la columna
  mas ancha que el tablero, se salia por el lado.
- **AC-505** El titulo empieza donde empieza el tablero, y el tablero sigue centrado en su
  columna. Se centraba dentro de una columna mas ancha que el, asi que arrancaba unos cien
  pixeles a la derecha del titulo y nada de la pantalla compartia un borde.
  Se alinean moviendo el TITULO y no el tablero. Llevar el tablero al borde de su columna los
  alineaba igual, pero le echaba encima toda la holgura por el otro lado y lo dejaba media
  pantalla lejos del riel: se arreglaba una alineacion rompiendo la del conjunto. El titulo se
  desplaza la mitad de lo que le sobra a la columna, que es exactamente donde cae el borde
  izquierdo del tablero.
  Las medidas que entran en esa cuenta —el riel, el hueco entre columnas y los dos topes del
  tablero— viven en un solo sitio y las usan tanto la rejilla como el desplazamiento. Escritas
  dos veces se separarian a la primera de cambio, y la unica senal seria que el titulo deja de
  alinear. En pantallas pequenas no hay dos columnas que compensar y el desplazamiento es cero.

## FR-6 · El HUD separa lo que decide de lo que solo se mira

Nueve controles en una lista plana, donde "Ofrecer tablas" —que puede terminar la partida—
quedaba entre "Girar tablero" y una casilla de sonido.

- **AC-601** Las acciones de partida y las preferencias van en paneles distintos y con
  titulo. Girar el tablero o apagar el sonido no cambian la partida de nadie; ofrecer tablas,
  abandonar o reiniciar, si.
- **AC-602** Las tablas van primero dentro de su panel: son lo unico de ahi que decide la
  partida, y cuando llega una oferta hay que contestarla. Siguen viviendo en el HUD y durante
  la partida (AC-1313 de 003), que es lo que este reordenamiento no puede tocar.

AC-501 a AC-602 son decisiones de maquetado: se comprueban a mano.

## FR-7 · Cada jugador con lo suyo al lado

Los relojes y los dos cementerios vivian en el riel, que se iba de alto y desbordaba la
pantalla. Y obligaban a mirar a la columna de al lado para saber cuanto le queda al rival,
que es justo lo que no se puede dejar de mirar mientras se piensa una jugada.

Ahora el tablero lleva una tira por jugador: el rival arriba, vos abajo.

- **AC-701** El botin de un jugador son las piezas del OTRO color, de la mas valiosa a la
  menos. Antes eran dos listas de "perdidas" al lado de un jugador que no las capturo, y
  habia que darles la vuelta mentalmente.
- **AC-702** La ventaja material se escribe en un solo lado, el que va ganando. Escribirla en
  los dos —"+3" arriba y "-3" abajo— es decir lo mismo dos veces y obligar a leer un signo
  para saber quien gana.
- **AC-703** Abajo va quien tiene el tablero orientado hacia si, no quien sea el humano. Asi
  en hotseat las tiras se dan la vuelta con el tablero y siguen diciendo la verdad.
- **AC-704** Los dos relojes se dibujan del MISMO instante: el latido vive en el padre de las
  dos tiras, no uno por tira. Dos intervalos leyendo dos `Date.now()` distintos pintan dos
  relojes que no cuadran entre si.
- **AC-705** En escritorio la partida entera cabe en la pantalla sin desplazar, y la ocupa. El
  ancho del tablero sale del ALTO disponible —la pantalla menos la cabecera, las dos tiras, la
  ayuda y los margenes— en vez de un tamano fijo: asi crece con la pantalla en lugar de dejar
  hueco debajo. El riel mide lo que el tablero (FR-11).
- **AC-706** Las tiras aparecen donde aparece el tablero: menu, lobby y partida. No son de la
  pantalla de juego, son de la mesa. Si en el menu no estuviesen, empezar una partida moveria
  el tablero de sitio, que es la costura que este spec vino a quitar (AC-502).
- **AC-707** El control de tiempo elegido se ve en las tiras del menu, con su valor inicial
  puesto. Elegir 10+5 y leer 10:00 a los dos lados es la misma idea que ver espesarse la
  niebla al subir las minas (AC-106): la eleccion se ve donde va a importar, no en una lista.
  Ninguno de los dos corre: el reloj arranca con la primera jugada de las blancas (AC-1403).
- **AC-708** Elegir negras da la vuelta al tablero del menu, y la tira de abajo pasa a ser la
  negra. Sin esto la tira decia "Vos" en negro debajo de un tablero con las blancas abajo, que
  es la unica de las tres elecciones del menu que no se veia en ninguna parte. "Al azar" se
  dibuja con las blancas abajo: todavia no hay un lado que ensenar.
- **AC-709** Quien juega con las negras ve derecho todo lo que hay en el tablero: piezas, numeros,
  banderas y minas.

AC-701 y AC-702 son puros y estan cubiertos en `packages/client/tests/players.test.ts`. AC-709, en
`packages/client/tests/boardFlip.test.ts`.
AC-703 y de AC-705 a AC-708 se comprueban a mano; AC-704 es estructural y se lee del
codigo.

## FR-8 · Los botones dicen lo que hacen

- **AC-801** El boton de tablas nombra las tablas. Decia "Ofrecer con tu jugada": contaba
  CUANDO iba a salir la oferta y nunca QUE se ofrecia. Ahora dice "Ofrecer tablas al mover",
  que es la secuencia FIDE de AC-1413 escrita entera.
- **AC-802** Con la oferta armada, el boton dice la accion y no el estado: "Cancelar la
  oferta", no "Tablas con tu jugada". Que este armada ya se ve en que el boton pasa a
  principal; un control esta para decidir, y un hecho puesto donde va una decision no se
  distingue de un boton que solo informa.

Los dos estan cubiertos dentro de `packages/client/tests/draw.test.ts`, en los tests que
citan AC-1413: la etiqueta y la accion se afirman juntas porque son el mismo boton.

## FR-9 · El limite que si existe

El contador de jugada pedia un denominador: "Jugada 1/n", para que se supiera de entrada
hasta donde llega una partida. No hay tal numero. `fullmove` no tiene techo: una partida
puede llegar a la 200 sin acercarse a nada, porque el unico limite del motor es la regla de
las cincuenta jugadas (AC-707 de 001) y ese contador **se reinicia** con cada peon, cada
captura y cada detonacion.

Y la regla no dice que una partida dure cincuenta jugadas: dice que son tablas si pasan
cincuenta de cada bando SIN mover un peon y SIN capturar. En una apertura el contador no
despega, porque los peones se mueven todo el tiempo. Sube en los finales, cuando dos
jugadores mueven piezas de un lado a otro sin decidir nada, que es lo que la regla corta.

- **AC-901** Las jugadas sin avance tienen su propio contador, separado del numero de jugada.
  Ponerle un denominador a `fullmove` seria escribir un limite que no existe: ni el numerador
  ni el denominador serian lo que parecen.
- **AC-902** El contador no se ensena mientras no diga nada: aparece a partir de veinte
  jugadas sin avance. Que aparezca ES el dato — si esta en pantalla, la partida se estanco.
  Un `0/50` fijo desde la primera jugada se pasaria la partida entera en cero y lo unico que
  ensenaria es a no mirar esa esquina.
- **AC-903** Se cuenta en jugadas completas y no en medias, porque la regla se conoce por ese
  nombre: el motor corta a las cien medias, que son las cincuenta de toda la vida.
- **AC-904** Cuando quedan diez o menos, el contador cambia de color. Hasta ahi es un dato;
  a partir de ahi es un aviso, y la diferencia entre las dos cosas es si hay que hacer algo.
- **AC-905** La etiqueta dice QUE se cuenta, no como se llama el numero. "Sin avance" solo se
  entiende si ya sabes la regla, y quien ya la sabe no necesita el contador.

De AC-902 a AC-904 estan cubiertos en `packages/client/tests/counters.test.ts`. AC-901, AC-905 y
donde se coloca el contador son texto y maquetado: se comprueban a mano.

## FR-10 · El telefono

El juego es sobre todo de escritorio, pero en un telefono el tablero tiene que ser lo mas grande
que quepa. Por debajo de 900px manda esta seccion sobre AC-502.

- **AC-1101** El tablero ocupa todo el ancho y mide lo mismo en el menu y en la partida.
- **AC-1102** El riel es un cajon que entra desde la derecha con el boton de la cabecera. Se cierra
  con su boton, con Escape, pulsando fuera y al elegir algo cuyo efecto se ve en el tablero.
- **AC-1103** Nada que haga falta queda solo dentro del cajon. En el menu, la accion primaria y el
  asiento guardado estan tambien bajo el tablero.
- **AC-1104** La sala de espera no tiene cajon: su riel es lo unico que hay que leer.
- **AC-1105** Jugando, bajo el tablero se ven el turno, las minas, los errores y la oferta de tablas
  del rival; y mientras el rival no esta, el codigo de sala.
- **AC-1106** Si sobra alto, el tablero queda en medio de la pantalla, y en el mismo sitio en el menu
  y en la partida. Debajo van la accion primaria y la ayuda, que ocupa dos lineas como mucho.
- **AC-1107** Lo que se despliega (el cajon, el selector de juego y las opciones de partida) lo hace
  con la misma animacion, y sin ella si el sistema pide menos movimiento.
- **AC-1108** El tema y el idioma van arriba del cajon, y no en la cabecera. En la sala de espera y en la
  carrera, que no tienen cajon, siguen en la cabecera. Escape cierra primero el desplegable del tema y
  despues el cajon.

## FR-11 · El riel mide lo que el tablero

- **AC-1201** En escritorio el riel es una sola pieza con el mismo alto y en el mismo sitio en todos los
  juegos, tamanos y pantallas: lo que mide el tablero de ajedrez, y 536px como poco. Lo que no quepa, como
  las opciones abiertas, se desplaza dentro de el.
- **AC-1202** Las preferencias siguen a las acciones, no se pegan al fondo.
- **AC-1203** Los relojes son de siete segmentos, como los del buscaminas, y las tiras tienen alto
  fijo: encender o apagar el reloj, o que este en pausa, no mueve el tablero.
- **AC-1204** En escritorio el tablero, con su ayuda debajo, y el riel quedan en medio del alto que deja
  la cabecera.

AC-1203 esta cubierto en parte en `packages/client/tests/sweeper.test.ts`; el resto es maquetado y
se comprueba a mano.

## FR-12 · Los temas de color

La interfaz era oscura y el buscaminas gris claro, siempre. Ahora hay un tema oscuro y uno claro, y
sitio para mas: un tema es un bloque de variables en `themes.css` y una entrada en `COLOR_THEMES`.

- **AC-1301** El tema se elige en un desplegable de la cabecera, el mismo control que el del juego. En un
  telefono esta en el cajon (AC-1108).
  Cada tema tiene nombre e icono propios.
- **AC-1302** El tema elegido se aplica al momento, sin tocar la partida, y se recuerda. Sin nada
  guardado, o si lo guardado ya no existe, es el oscuro.
- **AC-1303** Lo guardado se aplica antes del primer pintado: quien eligio el claro no ve un
  destello oscuro al entrar.
- **AC-1304** Todos los temas definen las mismas variables, y ninguna la pisa el tema por defecto.
  Una que falte no da error: se cuela el color de otro tema.
- **AC-1305** El tablero de ajedrez y sus piezas no cambian con el tema.
- **AC-1306** Los numeros dependen de donde se pintan. Los del buscaminas siguen al tema; los del
  Ajedrez Minado van sobre el verde y el crema, y son los clasicos con cualquiera. Las casillas
  tapadas si son las del tema en los dos juegos.
- **AC-1307** El texto se lee: contraste de 4.5 o mas sobre cada fondo de cada tema.
- **AC-1308** En el Ajedrez Minado cada casilla tapada lleva un toque del color de la que tapa, crema
  o verde, tambien en el bisel: el damero se sigue leyendo bajo la niebla. Cuanto, lo dice cada tema.
- **AC-1309** Las minas, negras, y las banderas, rojas, son las mismas en todos los temas y en los dos
  juegos.
- **AC-1310** En un cartel, los botones que no son el principal tienen un color propio, distinto del
  fondo del cartel en todos los temas: el final del ajedrez, el del buscaminas y el aviso al salir.
- **AC-1311** El estado de un jugador va en una pildora junto a su nombre, y el color dice como esta:
  verde, todo en orden (listo); ambar, en problemas pero todavia puede ganar (sin conexion, o exploto y
  puede haber destapado mas); roja, ya no puede (se fue). Las del rival ausente salen en los tres juegos;
  listo y exploto, en la carrera, para vos y para tu rival. Se lee (4.5 o mas), se distingue de la
  pagina (3 o mas) en todos los temas, y no cambia el alto de la tira ni mueve el tablero.
- **AC-1312** El boton de salir de la carrera tiene un color propio, un rojo tenue con borde rojo,
  distinto de la barra, tambien cuando se gano, y mas fuerte al pasar el raton. Se lee (4.5 o mas) y
  el borde se distingue de la barra (3 o mas) en todos los temas.

De AC-1301 a AC-1307, y de AC-1309 a AC-1312, estan cubiertos en `packages/client/tests/colorTheme.test.ts`;
donde sale la pildora, en `packages/client/tests/presence.test.ts`. AC-1308, el alto de la tira
y como quedan los colores se comprueban a mano. AC-1307 no cuenta los numeros del buscaminas oscuro, que son
a proposito mas apagados.

## Lo que no cambia

Estos criterios de [003-online](../003-online/spec.md) atan esta interfaz. Se enumeran aqui
porque moverlos de sitio los rompe en silencio y sin fallar ningun test:

- **AC-1004** El asiento guardado se ofrece nada mas abrir el menu, arriba de todo y sin
  elegir antes el modo online. No entra en ningun plegado.
- **AC-1006** El codigo de sala se normaliza y se valida al escribirlo, no al enviarlo.
- **AC-1313** El boton de tablas vive en el HUD, durante la partida. FR-12 quito de ahi el de
  revancha por un motivo que no aplica a este.
- **AC-1401** Un `create` que no manda control de tiempo crea una sala sin reloj. Lo que el
  menu ofrece marcado ya no lo fija este AC: lo fija AC-401 de arriba, y son cosas distintas.
- **AC-1412** El reloj se dibuja de lo que manda el servidor; el cliente no lleva su cuenta.
