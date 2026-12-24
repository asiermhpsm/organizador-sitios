# Plan: mapa

Estado: aprobado y programado el 2026-12-24. Falta probarlo en el iPhone.

## Objetivo
Ver los sitios guardados sobre un mapa, saber cuáles están cerca y abrir su ficha.

## Servicio y librería
**OpenFreeMap** (`https://tiles.openfreemap.org`), mapas con datos de OpenStreetMap. Consultado el 2026-12-24:

- Gratis, sin cuenta, sin clave y [sin límite de uso](https://openfreemap.org/). Se mantiene con donaciones.
- No garantiza estar disponible y [puede cerrar sin aviso](https://openfreemap.org/tos/).
- Exige citar a OpenMapTiles y OpenStreetMap. La librería lo añade sola.

**MapLibre GL JS 6.23.1** (licencia BSD-3), la librería que dibuja el mapa. Es nueva en el proyecto. Suma unos 425 kB comprimidos (1,6 MB sin comprimir) a los archivos de la app.

Prototipo hecho fuera del repositorio, con el motor de Safari en Windows y puntos inventados:

- Funciona, y abrirlo descarga entre 300 y 450 kB de mapa. Tras mover y acercar, entre 0,7 y 1 MB en total.
- El estilo oscuro del servicio casi no se lee. Aclarándolo desde la app se ve bien.
- Funciona en las máquinas de GitHub que hacen las pruebas, con los dos navegadores.

## Comportamiento
- El botón "Mapa" de la lista cambia al mapa, y ahí mismo hay un botón "Lista" para volver. La barra inferior sigue visible.
- Salen los sitios que cumplen la búsqueda y los filtros de la lista. "Filtros" abre el mismo panel y al cerrarlo se vuelve al mapa.
- Un texto indica cuántos sitios no salen por no tener ubicación o por faltarles un dato filtrado.
- Cada sitio es un círculo con el dibujo de su categoría: rojo si está pendiente, gris si está visitado. Un punto azul marca al usuario.
- Si hay una búsqueda, se indica encima del mapa.
- Los sitios que se tocarían entre sí se juntan en un círculo con su número, rojo si queda alguno pendiente. Al pulsarlo, el mapa se acerca. Si ya no puede separarlos, muestra la lista de esos sitios.
- Al pulsar un sitio sale abajo una tarjeta con nombre, categoría, precio, valoración, distancia y estado. Al pulsar la tarjeta se abre la ficha, y al volver el mapa sigue donde estaba.
- Si la tarjeta fuera a tapar el sitio pulsado, el mapa sube un poco. Pulsar fuera la cierra.
- Vista inicial: el usuario y sus cinco sitios más cercanos. Sin ubicación, todos los sitios. Sin ninguna de las dos cosas, España. Volver a abrir el mapa desde la lista empieza otra vez por aquí.
- Un botón vuelve a centrar en el usuario.
- El norte queda siempre arriba: el mapa no se gira ni se inclina.
- Claro u oscuro según el iPhone.
- Sin conexión: los sitios y la distancia se siguen viendo sobre un fondo liso, con un aviso. No se guardan mapas para usarlos sin conexión.
- No cambia el formato de la base de datos ni el de las copias.

No incluye añadir un sitio pulsando el mapa, un mapa dentro de la ficha ni rutas: "Cómo llegar" sigue abriendo Google Maps.

## Privacidad
- No se conecta con el servicio hasta abrir el mapa.
- El servicio recibe qué trozos de mapa se están viendo. Como el mapa se abre centrado en el usuario, eso revela aproximadamente en qué zona está. También ve la dirección IP y la de la app.
- Según su [política](https://openfreemap.org/privacy/), sus registros de acceso no guardan la IP ni la dirección pedida, y se borran a los 7 días. Los de errores sí pueden incluirlas. El tráfico pasa por Cloudflare.
- No se envían los sitios, sus nombres ni la posición exacta: los círculos se dibujan en el móvil.

## Código
- `src/domain/map.ts`: qué sitios salen, cómo se agrupan y qué zona se enseña al abrir. Funciones puras.
- `src/ui/MapScreen.tsx`: pantalla, tarjeta y avisos.
- `src/ui/MapCanvas.tsx`: única parte que usa MapLibre. Se carga solo al abrir el mapa. Dibuja los sitios de la zona visible y sus alrededores, para que 1.000 sitios no lo retrasen.
- `src/ui/MapBoundary.tsx`: si el mapa falla, muestra un aviso y el resto de la app sigue funcionando.
- Los círculos son botones normales de la web, para que funcionen con lector de pantalla.

## Pasos
1. Dibujar un mapa mínimo y pasar sus pruebas en GitHub, en una rama temporal. Si no funciona, se replantea antes de seguir.
2. Agrupación, vista inicial y sus pruebas.
3. Pantalla completa, tarjeta, avisos y modo oscuro.
4. Todas las comprobaciones, capturas, publicación y prueba en el iPhone.

## Pruebas
Ninguna prueba llama al servicio real: se usa un mapa inventado.

| Tipo | Qué comprueba |
|---|---|
| Unitarias | Qué sitios salen, agrupación, sitios en el mismo punto, vista inicial con y sin ubicación, sin sitios y a ambos lados del meridiano 180 |
| Propiedades | Ningún sitio se pierde ni se repite al agrupar; la vista inicial contiene los sitios que debe |
| Pantallas | Tarjeta, grupos, contador de los que faltan, cada aviso, volver de la ficha y de los filtros |
| Funcionales | Recorrido completo; ninguna llamada antes de abrir el mapa; ninguna llamada contiene nombres ni la posición exacta |
| Volumen | 1.000 sitios sin retrasos |
| Sin conexión | El mapa abre con sus círculos y un aviso |
| Accesibilidad y visuales | Mapa con sitios, con tarjeta y sin sitios, en claro y oscuro |

En el iPhone: mover y acercar con los dedos, abrir un sitio y volver, centrar, cambiar a oscuro, modo avión, y dejar la app un rato en segundo plano y volver (Safari puede descartar el dibujo del mapa).

## Decidido por el usuario
1. Estilo claro: en color.
2. Vista inicial: el usuario y sus cinco sitios más cercanos.
3. Añadir la librería MapLibre al proyecto.
