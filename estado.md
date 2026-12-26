# Estado del proyecto: Rincones

Última actualización: 2026-12-26
Fase: versión mínima completa y aprobada en el iPhone (fases 1 a 5). Búsqueda por nombre aprobada en el iPhone el 2026-12-24 (`docs/plan-busqueda.md`). Mapa aprobado en el iPhone el 2026-12-24 (`docs/plan-mapa.md`). Ideas aprobado en el iPhone el 2026-12-24 (`docs/plan-ideas.md`). Fotos probado en el iPhone el 2026-12-24 (`docs/plan-fotos.md`). Viajes: registro de viajes ya hechos con resúmenes, en tres fases; fase 1 (registro y mapa) aprobada en el iPhone el 2026-12-24; fase 2 (historia) aprobada en el iPhone el 2026-12-24; fase 3 (extras) aprobada en el iPhone el 2026-12-24 (`docs/plan-viajes.md`). Varias ubicaciones por sitio y aviso de duplicados: aprobado en el iPhone el 2026-12-25 (`docs/plan-ubicaciones.md`). Retoque de la línea temporal de Viajes: aprobado en el iPhone el 2026-12-25. Plus Codes de Google Maps en sitios, ideas y viajes: aprobado en el iPhone el 2026-12-26 (`docs/plan-google-maps.md`). Rehacer «Añadir sitio» y otras mejoras: aprobado el 2026-12-26 en cuatro fases; fase 1 (posición de las listas, borradores y gesto de volver) aprobada en el iPhone el 2026-12-26; fase 2 (añadir primero el sitio) aprobada en el iPhone el 2026-12-26; fase 3 (la misma búsqueda en ideas y viajes) y fase 4 (otra zona, compartir, mapa en la ficha y última copia) aprobadas en el iPhone el 2026-12-26 (`docs/plan-anadir.md`). Filtros que se recortan entre sí y lista para la IA: programados el 2026-12-26, pendientes de probar en el iPhone

> El repositorio será público: no incluir aquí datos personales ni la lista de sitios.

## Objetivo
App personal para iPhone que guarda y organiza sitios interesantes (restaurantes, bares, ocio, naturaleza, tiendas...) y permite ver los cercanos y filtrarlos.

## Decisiones confirmadas

### Base
- PWA instalada desde Safari, para un solo usuario, sin pasar por la App Store.
- Coste 0 € y sin depender de un ordenador encendido.
- Datos solo en el iPhone.
- React + TypeScript + Vite, con Dexie para la base de datos local.
- Nombre de la app: Rincones.
- Alojamiento en GitHub Pages, repositorio público: https://github.com/asiermhpsm/organizador-sitios.
- Commits con el correo anónimo de GitHub (ya configurado, solo en este repositorio) y el nombre Asier.
- Interfaz en español, código en inglés.
- Uso en PC: deseable, no prioritario.

### Sitios
- La app sustituye al método actual. Carga inicial a mano (unos 30, en Madrid), sin limitar la app a Madrid.
- Un sitio nuevo empieza como Pendiente y sin categoría elegida; si no se elige ninguna, se guarda en Otros.
- Cada sitio puede tener varias etiquetas, que se añaden de una en una.
- Solo el nombre es obligatorio. Los sitios sin ubicación salen al final de la lista.
- Campos: categoría, etiquetas, tipo de cocina, precio (€ a €€€€), valoración (1 a 5), notas, visitado/pendiente, web, interior/exterior, hace falta reservar, fechas opcionales para temporales.
- Rutas de montaña: punto de inicio, distancia, dificultad y enlace.
- Una categoría principal más etiquetas libres. Categorías iniciales, editables desde la app: Restaurante, Bar, Café, Pastelería, Tienda, Mercadillo, Cultura, Naturaleza, Ruta, Deporte y ocio, Evento temporal, Otros.
- El dibujo de cada categoría se elige entre 24: los 12 iniciales y otros 12 con el mismo estilo.

- Un sitio puede tener varias ubicaciones, cada una con un texto opcional, y sale una sola vez en la lista, con la distancia de la más cercana. Visitado, valoración, notas y fotos son del sitio entero.
- Al añadir un sitio se avisa si ya hay uno parecido: mismo nombre a cualquier distancia, o nombre parecido a menos de 200 m. Nunca impide guardar, y permite sumar la ubicación al sitio guardado.

### Uso
- Cercanía: los más próximos primero, sin límite de radio, en línea recta.
- Tocando el título se mide desde otra ciudad, barrio o dirección, también en el mapa. No se guarda: al abrir la app siempre es "Cerca de ti".
- Un sitio se comparte con su nombre, su dirección y su punto en Google Maps, nunca con notas, valoración ni fotos.
- "Sorpréndeme" elige entre los sitios que cumplen los filtros, visitados incluidos.
- Varias opciones dentro de un mismo filtro suman (Café o Bar); filtros distintos se combinan (Café y pendiente).
- Filtros combinables por cualquier campo, incluido "disponible ahora". Los sitios sin el dato filtrado se muestran aparte como "sin dato".
- Las etiquetas, los tipos de cocina y los filtros de rutas solo ofrecen lo que tienen los sitios que dejan los demás filtros y la búsqueda. Categoría, estado, precio y los demás salen siempre completos. Lo que ya está marcado sigue a la vista hasta que se quita. Los filtros de Ideas no cambian.
- Rutas con Google Maps (elegir otra app es opcional).
- Ficha de Google: botón "Ver en Google Maps", sin clave ni cuenta. La web de cada sitio va enlazada en su ficha.
- Sin conexión: bastan la lista y los filtros.
- No hacen falta horarios ni "abierto ahora".

### Servicios externos
- Mapa: OpenFreeMap con la librería MapLibre, cargado al abrir el mapa y al ver, añadir o editar un sitio con ubicación. Estilo claro en color. Al abrirse muestra al usuario y sus cinco sitios más cercanos. El servicio ve la zona que se mira o donde está el sitio, nunca su nombre ni el punto exacto.
- Google Maps: se pega el Plus Code o las coordenadas, sin servicio intermedio ni Atajos. El código se lee dentro de la app; si su pueblo no está en la lista, se envía solo el nombre del pueblo. Un botón abre Google Maps con el nombre escrito, y "Pegar" lo lee al volver.
- No se usan los resultados de búsqueda de Google: sus condiciones no lo permiten.
- Búsqueda por nombre: Photon (OpenStreetMap), aceptada como prueba. Solo busca al pulsar "Buscar". Envía el texto y la zona redondeada a unos 10 km. El resultado da el nombre y una categoría sugerida, pero nunca cambia lo que el usuario ha escrito o elegido.

### Ideas (regalos y webs)
- Sección aparte: para quién, precio en euros, enlace, ocasión, tienda, notas, comprado o no.
- La tienda se busca con el mismo cuadro que un sitio, y también puede tener solo el nombre.
- Si la idea tiene tienda física, también sale en "Cerca de ti" y en el mapa. Al comprarla se queda en gris.
- Los filtros de sitios ocultan las ideas, salvo "Pendientes".

### Fotos
- Opcionales, hasta dos por sitio o idea, reducidas. Sirven para reconocer el sitio.
- Miniatura a la derecha en las listas y en la tarjeta del mapa. El icono de categoría se queda.
- Al tocarlas, pantalla completa: se pasa de una a otra con un dedo y se amplía con dos.
- Copias con fotos o sin ellas. Restaurar una copia sin fotos conserva las del móvil.

### Viajes
- Solo viajes ya hechos: países, ciudades y fechas exactas, de mes o de año. Solo es obligatorio un país.
- También se marcan países sin crear un viaje. Cuentan 195; el resto de territorios se marcan aparte.
- América son dos continentes, Norte y Sur. Rojo para lo visitado.
- La lista de ciudades y el mapa de países van dentro de la app y funcionan sin conexión. Los pueblos y otros lugares se buscan por internet, sin enviar la zona del usuario.
- Los lugares que no son ciudades (cascadas, miradores) se añaden por su nombre o con su Plus Code y cuentan aparte, como "Otros lugares".
- Añadir un sitio de Rincones a un viaje lo marca como visitado. Borrar el sitio lo quita de sus viajes.
- El usuario elige una vez su ciudad, para saber lo más lejos que ha estado de casa.
- España por provincias: las de los viajes se marcan solas y las demás, a mano. Cuentan 50 provincias y 17 comunidades.
- Países a los que quiere ir, en azul, hasta que los visita.
- Cada viaje puede tener una foto, valoración y notas.
- En la línea temporal, cada viaje lleva las banderas de sus países y un nombre corto, nunca todas sus ciudades. El nombre se escribe en el primer campo del formulario y es opcional.
- Imagen para compartir con el mapa y las cifras, sin nada más de los viajes. El mapa grande se ve plano o como un globo.

### Lista para la IA
- En Ajustes, encima de la copia de seguridad: un archivo de texto (.txt) con los sitios, para preguntar a una IA.
- Empieza con todos los sitios y tiene sus propios filtros, que no son los de la lista. Los sitios sin dato para esos filtros no se incluyen, y la pantalla dice cuántos son.
- Lleva una explicación breve al principio y todos los datos de cada sitio: categoría, estado, valoración, direcciones, etiquetas, web, notas... No lleva fotos, ideas, viajes ni la ubicación del usuario.
- La app no envía nada a ninguna IA: el usuario guarda o comparte el archivo.

### Copias de seguridad
- Exportación manual, sin recordatorios: un archivo para restaurar, sin cifrar. Ajustes dice la fecha de la última.
- Al restaurar se puede elegir entre reemplazar todo o mezclar. Al mezclar, si un sitio está en ambos lados queda el modificado más recientemente.

## Alcance
- Versión mínima: añadir y editar sitios (a mano, ubicación actual o coordenadas), lista por cercanía con botón a Google Maps, filtros combinables, "Sorpréndeme", exportar y restaurar.
- Añadido después: búsqueda por nombre, mapa, ideas, fotos, registro de viajes (fases 1 a 3), varias ubicaciones por sitio con aviso de duplicados y Plus Codes.
- Descartado: archivo para Excel (decidido por el usuario el 2026-12-24) y pasar los viajes de Been (2026-12-25).

### Comportamiento
- La ubicación se pide sola al abrir. Si no la hay, lista por nombre y un aviso.
- Versión nueva: aviso con botón "Actualizar".
- Las listas vuelven a donde estaban. El gesto de volver desde el borde cierra la última pantalla abierta.
- Lo que se deja a medias en un sitio, una idea o un viaje se guarda en el móvil, fuera de las copias, hasta seguir o descartarlo.
- Borrar un sitio pide confirmación. Al borrar una categoría, sus sitios pasan a Otros.
- Fechas con opción de repetirse cada año. Sin fechas, siempre disponible.

### Forma de trabajo
- Todo código nuevo va cubierto por pruebas unitarias y funcionales. Plan de pruebas y cobertura mínima de `docs/plan.md` aprobados.
- Commit y publicación al terminar cada fase, si pasan las pruebas.
- El plan queda escrito en el repositorio para poder seguir en otro chat o con otro modelo (`AGENTS.md`).

## Diseño
- Navegación: barra inferior con Sitios, Viajes, Ideas y Ajustes, más un botón "+".
- Pantalla inicial: lista por cercanía, con un botón para cambiar entre lista y mapa.
- Cada sitio muestra en la lista: nombre, categoría, distancia, precio, valoración y si está visitado.
- Filtros: categoría, pendiente y precio a la vista; el resto en un panel.
- Añadir: primero se busca el sitio en un solo cuadro (nombre, Plus Code o coordenadas) y después se revisa. Mapa pequeño, nombre, categoría y estado a la vista; el resto, también las fotos, en "Más detalles".
- Claro u oscuro automático según el iPhone.
- Que no parezca un diseño típico hecho con IA.
- Estilo elegido: nativo de iPhone. Aprobadas las pantallas de lista, ficha, añadir y filtros, en claro y oscuro.
- Icono: ángulo negro con un punto rojo sobre gris claro.
- Buscador de sitios guardados en la lista.
- Botón del mapa más destacado (no prioritario).
- Maquetas: https://claude.ai/artifact/EKSUV8ZyfVuMTsDvgC77LY (privadas).

## Pendiente de decidir
- Nada.

## Riesgos
- Resuelto: la ubicación funciona en el iPhone, tanto en Safari como con la app instalada (probado el 2026-12-22). iOS no vuelve a pedir el permiso al reabrir la app.

## Siguiente paso
1. El usuario prueba en el iPhone los filtros que se recortan y la lista para la IA.
2. No hay nada más planificado.

El usuario ya puede cargar sus sitios reales. Desde ahora puede haber datos reales en su iPhone: ningún cambio puede perderlos.
