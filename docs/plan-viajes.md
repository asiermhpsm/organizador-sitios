# Plan: viajes

Estado: plan y maquetas aprobados el 2026-12-24. Fase 1 aprobada en el iPhone el 2026-12-24. Fase 2 aprobada en el iPhone el 2026-12-24. Fase 3 aprobada en el iPhone el 2026-12-24. Retoque de la línea temporal (banderas y nombres) aprobado en el iPhone el 2026-12-25.

## Objetivo
Registrar los viajes ya hechos (países, ciudades y fechas) y ver resúmenes de dónde ha estado el usuario, en la línea de la aplicación Been.

## Decidido por el usuario
- Solo viajes pasados. Descartado todo lo de preparar viajes: plan por días, alojamiento, rutas, reservas, listas de cosas, gastos, documentos y diario. También los logros y las listas como Patrimonio de la Humanidad.
- Pestaña nueva, "Viajes". Se hace en tres fases; cada una se publica y se prueba en el iPhone antes de la siguiente.
- Un viaje solo necesita un país. Nombre, ciudades y fechas son opcionales. La fecha puede ser exacta, de mes o de año.
- Se puede marcar un país como visitado sin crear un viaje.
- Ciudades: lista incluida en la app. Pueblos: "Buscar por nombre", con internet.
- Cuentan 195 países: los 193 de la ONU, el Vaticano y Palestina. El resto de territorios se pueden marcar, pero no cuentan para el porcentaje.
- Se registran también los viajes por España, que cuenta como país.
- Tiene entre 30 y 40 viajes en Been: añadirlos debe ser muy rápido.
- 124: América cuenta como dos continentes, Norte y Sur, con Centroamérica y el Caribe en el Norte. La Antártida solo sale si se ha visitado.
- 125: rojo para lo visitado, aunque en Sitios el rojo indica lo pendiente.
- 126: añadir un sitio de Rincones a un viaje lo marca como visitado (fase 2).

Maquetas: https://claude.ai/artifact/XobcCtim6rHD1mi4BJEvCT (privadas, con viajes inventados).

## Fases
1. **Registro y mapa:** añadir, editar y borrar viajes; marcar países; mapa plano; resumen; ficha de país; lista de viajes; copias de seguridad.
2. **Historia:** línea temporal, mapa por años, datos curiosos y sitios de Rincones visitados en cada viaje.
3. **Extras:** España por provincias, países a los que se quiere ir, foto de portada, valoración y notas, imagen para compartir y globo.

## Comportamiento
### Pestaña Viajes
- Tres partes: **Resumen**, **Viajes** y **Países**. El botón "+" añade un viaje.
- **Resumen:** mapa, países y porcentaje del mundo, continentes, ciudades, viajes y días fuera. Los días solo suman los viajes con fechas exactas, contando el de ida y el de vuelta, y el texto lo dice.
- **Viajes:** del más reciente al más antiguo. Dentro de un año, los que solo tienen el año van al final. Los que no tienen fecha, en un grupo "Sin fecha". Buscador por nombre, ciudad y país.
- **Países:** por continentes, con buscador. El círculo marca o desmarca un país. Si tiene viajes, sale marcado y no se puede desmarcar sin cambiarlos.

### Añadir un viaje
- Una sola búsqueda para ciudades y países. Elegir una ciudad añade su país. Primero, las que empiezan por lo escrito y las más pobladas; no importan las tildes y vale el nombre español o el original.
- "Cuándo": días, mes, año o "No lo sé". No se admiten fechas futuras ni una vuelta anterior a la ida.
- "Guardar y añadir otro" deja el formulario vacío para el siguiente, con el mismo tipo de fecha.
- El nombre es el primer campo y es opcional. Sin él, el viaje se llama como sus ciudades o, si no tiene, como sus países. Con tres ciudades o más solo dice la primera: "Roma y 3 ciudades más".
- Borrar un viaje pide confirmación. Los países que solo estaban en ese viaje dejan de salir como visitados, salvo que se hubieran marcado a mano.

### Mapa
- Países visitados en rojo y el resto en gris. Se amplía con dos dedos. Tocar un país abre su ficha.
- Los países muy pequeños se abren desde la lista. Los que no tienen contorno salen como un círculo.
- Guayana Francesa, Groenlandia y otros territorios van aparte de su país.
- Funciona sin conexión y no se conecta con ningún servicio.
- **Por años (fase 2):** al mover el año, los países nuevos salen en rojo y los anteriores en un tono más claro. Los que no tienen fecha no salen y un texto lo dice.
- **Globo (fase 3):** mismo mapa, cambiando entre "Plano" y "Globo".

### Historia (fase 2)
- **Datos curiosos:** lo más lejos de casa, país y año con más viajes, ciudad más al norte y primer viaje. Si hay empate se nombran todos. Los que no se pueden calcular no salen.
- **Casa** es una ciudad que elige el usuario una vez.
- **Sitios de Rincones:** se eligen entre los guardados, con los más cercanos a las ciudades del viaje primero. La ficha del sitio dice en qué viajes se visitó. Borrar un sitio lo quita de sus viajes.

### Extras (fase 3)
- **España:** las ciudades de los viajes marcan su provincia; las demás se marcan a mano. Cuentan 50 provincias y 17 comunidades; Ceuta y Melilla se pueden marcar aparte.
- **Quiero ir:** en azul. Al visitar el país, deja de estar pendiente.
- **Imagen para compartir:** solo mapa y cifras. Se crea en el móvil y se abre el menú de compartir del iPhone.
- **Foto de portada:** una por viaje, con las mismas reglas que las demás fotos.

## Detalles decididos al programar la fase 1
Propuestos por el asistente; el usuario puede cambiarlos.

- Los territorios que no cuentan entre los 195 van en un último grupo de Países, "Otros territorios", y en una fila propia del resumen. Sí cuentan para los continentes visitados.
- La ficha de un país sin viajes permite marcarlo y desmarcarlo.
- Al elegir la ida, la vuelta se rellena con el mismo día si estaba vacía.
- Buscar un pueblo por internet solo envía el texto, nunca la zona del usuario.
- La lista no incluye barrios ni pueblos desaparecidos. Las ciudades que se llaman igual dentro de un país dicen su región.
- Una ciudad se encuentra por su nombre español o en los idiomas de su país: Florencia y Firenze, Bruselas, Bruxelles y Brussel.
- La isla Bouvet y las islas menores de Estados Unidos no están: no tienen población.
- Natural Earth dibuja Crimea dentro de Rusia.

## Detalles decididos al programar la fase 2
Propuestos por el asistente; el usuario puede cambiarlos.

- **Ficha del viaje:** nombre, países, fechas y sitios. Si el viaje tiene nombre, también sus ciudades. Al guardar un viaje nuevo se vuelve a la lista, como hasta ahora.
- **Sitios de un viaje:** se marcan en una lista y nada cambia hasta pulsar "Guardar". Los que se añaden pasan a visitados. Al quitar uno del viaje, sigue como visitado. Solo sitios, no ideas.
- **Mapa por años:** el mapa grande tiene dos vistas, "Todos" y "Por años". Los años van del primer viaje al último, y "Reproducir" los pasa solos, a uno cada 1,2 segundos. Un viaje cuenta en el año en que empezó.
- Los países sin fecha se nombran si son tres o menos; si son más, solo se cuentan.
- **Datos curiosos:** el país y el año con más viajes solo salen si tienen al menos dos. Entre los viajes del mismo año, el que solo tiene el año cuenta como el más antiguo, igual que en la lista.
- **Casa** se elige y se cambia debajo de los datos curiosos. Si es un pueblo que no está en la lista, se busca por internet enviando solo el texto. Va en las copias de seguridad.

## Detalles decididos al programar la fase 3
Propuestos por el asistente; el usuario puede cambiarlos.

- **Plano y Globo** van junto a "Todos" y "Por años", en una fila, y no en lugar del título como en la maqueta. El globo también sirve por años y se recuerda al volver de la ficha de un país.
- **Imagen para compartir:** solo los países visitados, sin los que se quiere visitar, porque sin leyenda se confundirían. Siempre con fondo claro. No lleva fechas, notas, nombres de viajes ni fotos.
- **Quiero ir** se marca en la ficha del país. En Países hay un filtro nuevo. En azul en el mapa del resumen y en "Todos", no en "Por años". Si se borra el viaje que lo visitaba, vuelve a estar pendiente.
- **España:** marcar una provincia cuenta España como visitada, y España no se puede desmarcar mientras tenga provincias marcadas. Las provincias de los viajes no se pueden desmarcar. Se tocan en el mapa o en la lista. Un pueblo buscado por internet recibe la provincia que corresponde a su posición. Los nombres son los de la lista de ciudades.
- La pantalla de España se abre desde el resumen, que solo sale cuando hay algún viaje o país marcado.
- **Foto, valoración y notas:** la foto sale en pequeño a la derecha en las listas de viajes y a pantalla completa al tocarla. La valoración se cambia en la propia ficha. "Más detalles" sale abierto si el viaje tiene alguno.
- Ajustes y las copias cuentan las provincias aparte de los países.

## Retoque de la línea temporal (2026-12-25)
Pedido por el usuario: ver las banderas de los países y un nombre en lugar de todas las ciudades.

- Las banderas van detrás del nombre, una por país, solo en la lista de viajes. Son emojis: no hace falta ninguna librería ni archivo. En Windows se ven como dos letras, porque no trae esos dibujos.
- El nombre pasa de "Más detalles" a ser el primer campo del formulario. Sigue siendo opcional (confirmado por el usuario el 2026-12-25).
- La ficha dice todas las ciudades siempre que no estén ya en el título.
- No cambian la base de datos ni las copias.

## Datos
Se diseña entero ahora para cambiar la base de datos una sola vez.

**Trip:** `id`, `countries` (códigos ISO de dos letras, al menos uno), `cities`, `createdAt`, `updatedAt`. Opcionales: `name`, `dates`, `placeIds`, `photos`, `rating`, `notes`.

- `cities`: nombre, país, posición y, si es de España, provincia. Los lugares que no son ciudades llevan `kind: 'place'` (`docs/plan-google-maps.md`). Se copian en el viaje, para que una actualización de la lista de ciudades no lo cambie.
- `dates`: `start` y `end`, como `2025`, `2025-10` o `2025-10-05`, igual de precisas las dos.

**Mark:** `id` (código de país o provincia), `state` (`visited` o `wanted`), `updatedAt`.

La versión 4 de la base de datos añade las tablas `trips`, `marks` y `settings` (la ciudad de casa) y no toca las demás.

### Copias de seguridad
- El formato pasa a 4 e incluye viajes, marcas y casa. Los formatos 1 a 3 se siguen pudiendo restaurar: se leen como copias sin viajes.
- Mezclar: si un viaje o una marca está en ambos lados, queda lo modificado más recientemente.
- Reemplazar con una copia antigua borra los viajes, como ya pasa con las ideas. La pantalla y la confirmación dicen cuántos se perderían.

### Datos geográficos
Van dentro de la app, así que no hace falta conexión, servidor ni cuenta. Un script del repositorio los prepara y se guardan ya reducidos en `src/geo/`. En total, cerca de 0,9 MB comprimidos más. Para renovarlos: `python scripts/geography.py CARPETA`, que descarga unos 210 MB en esa carpeta.

| Dato | Fuente | Comprimido |
|---|---|---|
| Contornos de 247 países y territorios | [Natural Earth](https://github.com/nvkelso/natural-earth-vector) 1:50 millones, dominio público | 434 kB |
| 31.850 ciudades con nombre español y local, país y posición | [GeoNames](https://download.geonames.org/export/dump/readme.txt), CC BY 4.0 | 462 kB |
| 50 provincias, Ceuta y Melilla | [es-atlas](https://www.npmjs.com/package/es-atlas) 0.6.0, con datos del Instituto Geográfico Nacional | 35 kB |
| Nombres de países en español | Incluidos en el navegador | 0 |

- Ajustes tiene una línea con los créditos que exigen GeoNames y el IGN.
- La licencia del IGN es CC BY 4.0 y permite obras derivadas. Pide un texto concreto a la vista junto al mapa: "Obra derivada de BDLJE Continua CC-BY 4.0 ign.es" (la BDLJE es su producto de límites; "Continua", su fecha). Va debajo del mapa de España y en Ajustes; no se puede quitar.
- La lista de ciudades se carga al abrir la búsqueda, y los contornos, al abrir Viajes.
- Las fronteras y los territorios en disputa son los de Natural Earth. Se unen Somalilandia a Somalia y el norte de Chipre a Chipre, que no tienen código propio.
- Kosovo y Taiwán se pueden marcar, pero no están entre los 195.

### Prototipo del 2026-12-24
Con el motor de Safari para ordenador y tamaño de iPhone:

- MapLibre, que la app ya usa, dibuja el mapa plano y el globo solo con estos datos y sin ninguna conexión externa. Tarda entre 2 y 3 segundos la primera vez. No hace falta ninguna librería nueva.
- `world-atlas` no sirve: deja rayas horizontales en el mapa plano y une los territorios de ultramar a su país. Con los archivos originales de Natural Earth no pasa.
- 6.668 ciudades tienen nombre propio en español (Londres, Pekín, Burdeos); el resto usa el original.
- Been exporta una copia `.been`, pero su contenido no se distingue de datos aleatorios: casi seguro está cifrada, y no hay documentación del formato (comprobado el 2026-12-24). No se puede importar. Descartado por el usuario el 2026-12-25, también la alternativa de prepararlo con capturas.

## Datos reales del usuario
Es el tercer cambio de formato con datos reales en el iPhone. Mismas precauciones: prueba de actualización desde la versión publicada, en los motores de Safari y Chrome, y copia de seguridad antes de actualizar.

## Privacidad
Los viajes no salen del iPhone, salvo en las copias, que no van cifradas, y en la imagen si el usuario la comparte. "Buscar por nombre" envía el texto del pueblo, como hasta ahora. En pruebas y maquetas, solo viajes inventados.

## Código
- `src/domain/trip.ts`, `tripForm.ts`, `tripDates.ts`, `countries.ts`, `cities.ts`, `travelStats.ts`: datos, formulario, fechas, búsqueda y cifras. Funciones puras.
- `src/domain/travelFacts.ts`, `travelYears.ts` y `tripPlaces.ts`: datos curiosos, mapa por años y sitios de cada viaje.
- `src/domain/provinces.ts`, `spain.ts` y `worldMap.ts`: comunidades, provincia de cada ciudad, dibujo de España y del mundo.
- `src/platform/travelImage.ts`: imagen para compartir.
- `src/data/trips.ts`, `marks.ts` y `settings.ts`: guardar, editar y borrar. `database.ts`: versión 4. `backup.ts` y `library.ts`: formato 4.
- `scripts/`: preparación de los datos geográficos.
- `src/ui/`: pantallas de Viajes y `WorldMap.tsx`, separado del mapa de sitios porque no usa el servicio de mapas.

## Pasos de la fase 1
Hechos.

1. Datos geográficos y sus pruebas.
2. Base de datos, copias y actualización desde la versión publicada.
3. Añadir, editar y borrar viajes; marcar países.
4. Mapa, resumen y ficha de país.
5. Todas las comprobaciones, capturas, publicación y prueba en el iPhone.

## Pasos de la fase 2
Hechos. No cambian la base de datos ni el formato de las copias: los sitios de un viaje y la casa ya estaban previstos en la versión 4.

1. Línea temporal y ficha del viaje.
2. Sitios de cada viaje, y viajes en la ficha de cada sitio.
3. Ciudad de casa y datos curiosos.
4. Mapa por años.
5. Todas las comprobaciones, capturas, publicación y prueba en el iPhone.

## Pasos de la fase 3
Hechos los cinco primeros. Del sexto falta la prueba en el iPhone. Tampoco cambian la base de datos ni el formato de las copias.

1. Licencia del IGN y contornos de las provincias.
2. España por provincias.
3. Países a los que se quiere ir.
4. Foto de portada, valoración y notas.
5. Globo e imagen para compartir.
6. Todas las comprobaciones, capturas, publicación y prueba en el iPhone.

## Pruebas
| Tipo | Qué comprueba |
|---|---|
| Datos geográficos | Están los 195 países, cada uno con continente y nombre; todas las ciudades tienen un país que existe; los contornos no cruzan el mapa de lado a lado |
| Unitarias | Fechas de cada tipo y erróneas, días contados, orden, nombre automático, búsqueda con y sin tildes, cada cifra, empates |
| Propiedades | Exportar y restaurar devuelve lo mismo; un país visitado se cuenta una vez aunque tenga varios viajes; la suma por continentes es el total |
| Migraciones | Bases de datos y copias de las versiones 1 a 3 se abren sin perder ni cambiar nada. Se guardan muestras de la versión 4 |
| Datos | Guardar, editar, borrar y restaurar entero o nada |
| Pantallas | Cada pantalla y mensaje; "Guardar y añadir otro"; no se puede desmarcar un país con viajes |
| Funcionales | Añadir varios viajes seguidos, marcar países, ver el resumen y el mapa, tocar un país, copia en un móvil nuevo |
| Actualización | Una base de datos de la versión 3 se abre sin perder nada, en los motores de Safari y Chrome |
| Sin conexión | Todo menos "Buscar por nombre" |
| Historia (fase 2) | Cada dato curioso y sus empates; en qué año es nuevo cada país; los sitios añadidos pasan a visitados y los borrados salen de sus viajes, entero o nada; los colores del mapa de cada año |
| Extras (fase 3) | Cada ciudad española de la lista cae en su provincia; provincias y comunidades contadas; la foto cambiada o de un viaje borrado no se queda guardada; azul que pasa a rojo al viajar; el globo y los toques en él; tamaño y colores del PNG, sin textos de los viajes |
| Volumen | 1.000 viajes sin retrasos, búsqueda de ciudades fluida y elección entre 1.000 sitios |
| Accesibilidad y visuales | Todas las pantallas nuevas, en claro y oscuro |

Cambian las pruebas del comportamiento que cambia: la barra inferior con cuatro pestañas, el formato de las copias, los textos de Ajustes y de restaurar, y las capturas en las que sale la barra. En la fase 2, las que tocaban un viaje, que ahora abre su ficha, y las cifras del resumen, que tiene una sección más. En la fase 3: una provincia marcada a mano, que antes no contaba, ahora hace visitada a España; editar un viaje cambia también sus notas y su valoración, que antes conservaba porque el formulario no las mostraba; el resumen tiene dos filas más, y los recuentos dicen las provincias. En el retoque de la línea temporal: las filas de la lista llevan banderas, el nombre ya no se busca en "Más detalles" y un viaje con tres ciudades o más ya no las dice todas en el título.

## Solo se puede comprobar en el iPhone
- La fluidez del mapa y del globo, y la memoria que usan.
- Lo cómodo que es añadir 30 o 40 viajes seguidos.

## Velocidad
Con 1.000 viajes, el resumen tarda 0,15 segundos en salir; buscar un viaje, un país o una ciudad, menos de 0,05; pasar al mapa por años, 0,02. Con 1.000 sitios, la lista para elegir los de un viaje se abre en 0,3 segundos. Con viajes a 1.000 pueblos de España sin provincia, el resumen y el mapa de España tardan 0,2 segundos cada uno.
