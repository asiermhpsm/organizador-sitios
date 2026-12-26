# Plan: Ideas

Estado: programado y aprobado en el iPhone el 2026-12-24.

Desde el 2026-12-26, la tienda se busca y se cambia como dice `docs/plan-anadir.md` (fase 3). Los datos guardados no cambian.

## Objetivo
Apuntar regalos y webs interesantes (un libro, una web de barajas personalizadas, una tienda de espadas), encontrarlos por persona u ocasión y verlos cerca si se venden en una tienda física.

## Decidido antes de este plan
- Sección aparte, con para quién, precio, enlace, ocasión y comprado o no.
- Si la idea tiene tienda física, también sale en "Cerca de ti".

## Datos
**Idea:** `id` (UUID), `name`, `recipients` (lista), `occasions` (lista), `bought`, `createdAt`, `updatedAt`. Opcionales: `price` (euros, hasta dos decimales), `website`, `shop` (nombre de la tienda), `location`, `notes`.

Solo el nombre es obligatorio. Una web interesante que no es un regalo se apunta igual, sin rellenar para quién.

## Comportamiento
### Sección Ideas
- Sustituye al texto "Próximamente". Lista con buscador y filtros.
- Primero las ideas por comprar y después un grupo "Compradas". En cada grupo, las añadidas más recientemente primero.
- Cada fila muestra nombre, para quién, ocasión, precio y, si tiene ubicación, la distancia.
- El buscador mira nombre, para quién, ocasión y tienda, con las mismas reglas que el de sitios.
- Filtros: para quién, ocasión, precio (hasta 20, 50 o 100 €) y estado. Se combinan como los de sitios, y las ideas sin el dato filtrado salen aparte en "Sin dato".
- La búsqueda y los filtros de ideas son independientes de los de sitios. No se guardan al cerrar la app.

### Añadir, ver y editar
- El botón "+" añade una idea si se está en Ideas, y un sitio en el resto de la app.
- A la vista: nombre, para quién, precio y web. En "Más detalles": ocasión, tienda, ubicación, estado y notas.
- "Para quién" y "Ocasión" admiten varias, se añaden de una en una y proponen las ya usadas, como las etiquetas.
- La ubicación se rellena igual que en un sitio. "Buscar por nombre" empieza con el nombre de la tienda, no con el de la idea, y si la tienda está vacía se rellena con el resultado.
- La ficha tiene "Cómo llegar" si hay ubicación, "Ver en Google Maps" si hay nombre de tienda y "Web" si hay enlace. Sin ubicación, "Web" es el botón principal. El estado se cambia ahí mismo.
- Borrar una idea pide confirmación.

### En "Cerca de ti" y en el mapa
- Salen las ideas que tienen ubicación, ordenadas por distancia junto a los sitios y con el dibujo del regalo. Las compradas siguen saliendo, en gris, como los sitios visitados.
- El buscador de sitios también las encuentra.
- Los filtros son de sitios. Las ideas salen sin filtros o si el único es "Pendientes", que deja solo las que faltan por comprar. Con cualquier otro se ocultan, también con "Visitados".
- El contador del panel de filtros las incluye: "Ver 12 sitios y 2 ideas".
- "Sorpréndeme" sigue eligiendo solo sitios.
- En el mapa son círculos con el dibujo del regalo: rojos si faltan por comprar y grises si no. Al volver de la ficha se regresa a la lista o al mapa, según de dónde se viniera.

No incluye fotos (tendrán su plan), fechas ni avisos de cumpleaños, convertir un sitio en idea ni leer los datos de una web a partir de su enlace.

## Datos reales del usuario
Ya puede haber sitios reales en el iPhone. Es la primera vez que cambia el formato de la base de datos.

- La versión 2 solo añade la tabla `ideas`. No toca `places` ni `categories`.
- [Dexie conserva](https://dexie.org/docs/Tutorial/Design) las tablas que no se mencionan en la versión nueva.
- Comprobado el 2026-12-24 con la app publicada y sitios inventados, en los motores de Safari y Chrome: tras pasar a la versión 2, sitios y categorías quedan idénticos. La versión anterior también abre una base ya ampliada, por si hubiera que volver atrás.
- Repetido con el código definitivo y el botón "Actualizar": mismo resultado.
- Antes de actualizar se le pide al usuario que cree una copia de seguridad.

### Copias de seguridad
- El formato pasa a 2 e incluye las ideas. Las copias del formato 1 se siguen pudiendo restaurar: se leen como copias sin ideas.
- Mezclar: si una idea está en ambos lados, queda la modificada más recientemente.
- Reemplazar con una copia antigua borra las ideas. La pantalla y la confirmación dicen cuántas ideas hay en la copia y cuántas se perderían.
- Una copia nueva no se puede abrir con la app sin actualizar; ya existe un aviso para ese caso.

## Privacidad
No hay servicios nuevos. Los nombres de las personas se quedan en el iPhone y en las copias, que no van cifradas. "Buscar por nombre" envía solo el texto de la tienda y la zona redondeada, como hasta ahora.

## Código
- `src/domain/idea.ts`, `ideaForm.ts`, `ideaFilters.ts`: datos, formulario, búsqueda, filtros y orden. Funciones puras.
- `src/data/database.ts`: versión 2. `src/data/ideas.ts`: guardar, editar, marcar y borrar.
- `src/domain/backup.ts` y `library.ts`: formato 2, conversión del 1 y mezcla de ideas.
- `src/domain/spot.ts`: qué ideas salen con los sitios y qué se dice de cada uno.
- `src/domain/distance.ts` y `map.ts`: ordenan y agrupan sitios e ideas.
- `src/ui/IdeasScreen.tsx`, `IdeaScreen.tsx`, `IdeaFormScreen.tsx`, `IdeaFiltersScreen.tsx`. Se reutilizan los campos de ubicación, etiquetas, texto y opciones.

No hacen falta librerías nuevas.

## Pasos
Se publica todo junto al final, para no pasar dos veces por el cambio de datos.

1. Base de datos, copias y sus pruebas. Se comprueba primero, porque es lo único que puede afectar a los sitios guardados.
2. Sección Ideas: lista, ficha, formulario, buscador y filtros.
3. Ideas con tienda en "Cerca de ti" y en el mapa.
4. Todas las comprobaciones, capturas, publicación y prueba en el iPhone.

## Pruebas
| Tipo | Qué comprueba |
|---|---|
| Unitarias | Formulario con datos correctos y erróneos, precios con coma y punto, cada filtro solo y combinado, orden, buscador |
| Propiedades | Exportar y restaurar devuelve lo mismo; ninguna idea se pierde ni se repite al filtrar o mezclar; una idea sin ubicación nunca sale en "Cerca de ti" |
| Migraciones | Una base de datos y una copia de la versión 1 se abren sin perder ni cambiar nada. Se guardan muestras de la versión 2 |
| Datos | Guardar, editar, marcar, borrar, y restaurar entero o nada |
| Pantallas | Cada pantalla y cada mensaje; el "+" según la sección; volver a la lista, al mapa o a Ideas |
| Funcionales | Recorrido completo, idea con tienda en lista y mapa, comprarla y que quede en gris, copia en un móvil nuevo |
| Actualización | Una base de datos de la versión 1 se abre sin perder nada, en los motores de Safari y Chrome |
| Sin conexión | Añadir y ver ideas sin red |
| Volumen | 1.000 sitios y 1.000 ideas sin retrasos |
| Accesibilidad y visuales | Ideas, ficha, formulario, filtros, lista y mapa con ideas, en claro y oscuro |

Cambian las pruebas del comportamiento que cambia: la que esperaba "Próximamente" en Ideas, el texto de Ajustes sobre dónde están los datos y las del formato de las copias.

En el iPhone: crear una copia antes de actualizar, comprobar que siguen todos los sitios, añadir una idea con web y otra con tienda, verla en la lista y en el mapa, marcarla como comprada, filtrar por persona, y crear y restaurar una copia.

## Decidido por el usuario
1. Añadir dos campos que no estaban previstos, tienda y notas.
2. Precio en euros, en vez de € a €€€€.
3. Al comprar una idea, sigue en "Cerca de ti" y en el mapa, en gris.
4. Al filtrar sitios, las ideas se ocultan, salvo con "Pendientes".
