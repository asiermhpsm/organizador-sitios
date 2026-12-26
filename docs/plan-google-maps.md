# Plan: añadir sitios desde Google Maps

Estado: aprobado el 2026-12-25, sin maquetas. Programado el 2026-12-25 y aprobado en el iPhone el 2026-12-26.

Desde el 2026-12-26, el código se pega en el cuadro con el que se busca un sitio, la tienda de una idea o un lugar de un viaje (`docs/plan-anadir.md`).

## Objetivo
Guardar un sitio con su ubicación exacta a partir de lo que se ve en Google Maps, sin pagar, sin cuenta y sin servidor.

## Decidido por el usuario
- Ningún Atajo del iPhone. Eso descarta el enlace corto de compartir.
- Poder añadir un sitio con el Plus Code que enseña Google Maps, si es viable. Lo es.
- Las recomendaciones de las preguntas 140 a 143.
- Usar el código también en los viajes, para lugares que no son ciudades ni pueblos. Cuentan aparte y se añaden con el buscador o con el código.

## Qué hace
### Plus Codes
Un Plus Code es una dirección corta con letras y números, como "C875+G4 Madrid" (Museo del Prado). El sistema es abierto y se calcula sin internet. En la app de Google Maps, al tocarlo se copia.

- Se pega en el mismo cuadro "Ubicación" de sitios e ideas, que pasa a decir "O pega un Plus Code o coordenadas".
- Al pegarlo, o al salir del cuadro si se escribe a mano, se cambia por sus coordenadas y encima sale qué se ha entendido: "Plus Code leído: Madrid, España, a 1,2 km de ti".
- Vale el corto con su ciudad ("C875+G4 Madrid", también con país detrás) y el completo ("8CGRC875+G4"), en mayúsculas o minúsculas.
- La ciudad se busca en la lista que ya va dentro de la app, así que en la mayoría de los casos funciona sin conexión y no se envía nada a nadie.
- Sin ciudad ("C875+G4"), se usa la ubicación del usuario y el texto lo dice. Si no se conoce, se pide añadir la ciudad.
- No rellena el nombre ni "Zona o dirección": el código no los lleva.
- Guardar con un código que no se entiende explica qué falta, como con unas coordenadas mal escritas.
- Pegar un código sin ciudad no lo lee hasta salir del cuadro, por si se escribe la ciudad detrás.
- En sitios e ideas no cambian los datos: se guardan coordenadas, como siempre.

### Botón "Buscar en Google Maps"
Junto a "Buscar por nombre". Abre Google Maps con el nombre escrito, con el enlace oficial que ya usa "Ver en Google Maps". Allí se toca el Plus Code, se vuelve a Rincones y se pega. Solo sale si hay un nombre escrito.

### Lugares de un viaje que no son ciudades
Una cascada, un mirador o un parque natural.

- En "Dónde", el enlace "No está: buscar por internet o con un Plus Code" busca cualquier lugar, no solo pueblos. Cada resultado dice si es "Ciudad o pueblo" u "Otro lugar".
- En el mismo cuadro se puede pegar un Plus Code. La app dice dónde está y en qué país, y solo pide el nombre.
- El país sale del mapa que va dentro de la app. Al lado de una frontera puede equivocarse: se corrige escribiendo el país detrás del código. En 6.814 ciudades repartidas por el mundo acertó el 99,6 %.
- Aquí hace falta la ciudad del código o el código completo: la ubicación actual del usuario no dice nada de un viaje pasado. Entre ciudades con el mismo nombre se elige la más cercana a la última del viaje.
- Cuentan aparte: fila "Otros lugares" en el resumen, en el viaje y en el país. La cifra de ciudades no cambia. También salen en el mapa del país.
- "Buscar tu ciudad" sigue buscando solo pueblos.

Detalles propuestos por el asistente; el usuario puede cambiarlos:
- Cuentan para "Lo más lejos de casa" y para las provincias de España, pero no para "Ciudad más al norte" ni para la imagen de compartir.
- Un viaje sin nombre y con tres o más dice "Roma y 2 lugares más" si hay alguno entre los que no nombra.
- Lo que ya estaba guardado sigue contando como ciudad.

**Datos:** `cities` gana un campo opcional `kind: 'place'`. La base de datos sigue en la versión 4. Las copias pasan al formato 6; las de los formatos 1 a 5 se siguen restaurando. Una copia nueva no se abre con la app sin actualizar.

## Preguntas
- **140. Buscar por nombre con los resultados de Google.** Aprobado: no hacerlo (motivos abajo) y dejar "Buscar por nombre" con OpenStreetMap.
- **141. Botón "Buscar en Google Maps".** Aprobado: sí.
- **142. Ciudades con el mismo nombre** (Madrid también está en Colombia; Valencia, en Venezuela). Aprobado: elegir la más cercana al usuario, decir cuál es y dar un botón para cambiarla. Si no se conoce su ubicación, la más poblada.
- **143. Pueblos que no están en la lista.** La lista tiene 544 ciudades y pueblos de España. Aprobado: buscar el pueblo con el buscador actual, enviando solo su nombre, nunca el código. Sin conexión, el texto propone escribir una ciudad cercana de la lista. En España el resultado es el mismo a menos de unos 40 km; más al norte la distancia se reduce, así que la app dice 20.

## Por qué no usar los resultados de Google
Técnicamente funciona: la página para insertar mapas (`/maps/embed`) devuelve nombre, dirección y coordenadas exactas, y con 23 sitios conocidos de Madrid acertó siempre a la primera (OpenStreetMap, 20 de 23). Pero, revisado el 2026-12-25:

- Las [condiciones de Google Maps](https://www.google.com/help/terms_maps/) prohíben copiar su contenido.
- Las [condiciones generales](https://policies.google.com/terms) prohíben el acceso automático en contra de lo que diga su `robots.txt`, y [este](https://www.google.com/robots.txt) no permite `/maps/embed`.
- Puede cambiar o cortarse sin avisar.
- La vía oficial (Places API) pide cuenta de facturación y una clave, que quedaría a la vista en un repositorio público.

## Comprobado
- **Plus Codes (2026-12-25):** un prototipo pasa las 420 pruebas oficiales de lectura y las 19 de códigos cortos. Con 1.632 puntos alrededor de las 544 localidades españolas de la lista, ninguno se fue a otra zona; el error típico es de 5 m y el máximo, de 9 m.
- **Nombres repetidos:** de 693 nombres españoles de la lista, 60 están también en otro país y uno, repetido en España (El Escorial).
- **Enlace corto de Google** (`maps.app.goo.gl`) y **de Mapas de Apple** (`maps.apple/p/…`): llevan a la posición o a un identificador, pero ninguno deja que otra web lo lea.
- **Identificador del enlace largo de Google:** no basta, su posición se desvía de 0 m a 6 km.
- iOS no permite que una app web aparezca en el menú de compartir.

## Código
- `src/domain/plusCode.ts`: reconocer, leer y completar un código. Unas 60 líneas propias. La [librería oficial](https://github.com/google/open-location-code) no hace falta.
- `src/domain/town.ts`: leer la ciudad escrita detrás y encontrar las que pueden ser, en la lista o entre los resultados de internet.
- `src/domain/plusCodeReading.ts`: explicar lo entendido y cambiar de ciudad.
- `src/platform/plusCodes.ts`: une lo anterior con la lista de ciudades, el buscador y el mapa de países.
- `src/ui/TownChoice.tsx` y `CodePlaceForm.tsx`: cambiar de ciudad y poner nombre a un lugar de un viaje.
- `src/domain/maps.ts`: el enlace del botón ya existe (`placePageUrl`).
- `src/ui/LocationField.tsx`: pegar, mensaje y botones. Sirve a sitios e ideas.

## Pasos
Hechos.

1. Lectura de los códigos, con las pruebas oficiales.
2. Elección de la ciudad, con y sin ubicación, y pueblos fuera de la lista.
3. Cuadro "Ubicación" en sitios, con varias ubicaciones, y en ideas.
4. Botón "Buscar en Google Maps".
5. Otros lugares en los viajes, con el formato 6 de las copias.
6. Todas las comprobaciones, capturas, publicación y prueba en el iPhone.

## Pruebas
| Tipo | Qué comprueba |
|---|---|
| Unitarias | Las 439 pruebas oficiales; minúsculas, espacios, país y códigos incompletos o erróneos; nombres repetidos, con tildes y en otro idioma |
| Propiedades | Convertir un punto en código y leerlo se desvía menos de 10 m; ningún texto, por raro que sea, rompe la app; unas coordenadas nunca se toman por un código |
| Pantallas | Pegar, escribir a mano, cambiar de ciudad, cada mensaje; una respuesta tardía no pisa lo escrito después; cada ubicación de un sitio con varias |
| Funcionales | Pegar un código, guardar y ver la distancia, en sitios e ideas; con una ciudad de la lista no hay ninguna llamada a internet; con un pueblo de fuera, solo se envía su nombre |
| Viajes | Lugar encontrado por su nombre y con código; país escrito y país del mapa; cifras aparte; copias de los formatos 1 a 6 |
| Sin conexión | Código con ciudad de la lista; mensaje con un pueblo de fuera; país de un código completo |
| Accesibilidad y visuales | El cuadro con código entendido, con error y con ciudad para cambiar, en claro y oscuro |

Cambian las pruebas del comportamiento que cambia: el botón "Añadir ciudad, país o lugar", el buscador de los viajes, que ya no pide solo pueblos, el número de formato de las copias y las capturas de los formularios.

## Solo se puede comprobar en el iPhone
- Qué copia exactamente Google Maps al tocar el Plus Code.
- Que lo escrito en el formulario sigue ahí al volver de Google Maps: iOS puede cerrar una app web en segundo plano si le falta memoria.
