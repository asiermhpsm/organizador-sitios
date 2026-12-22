# Estado del proyecto: Rincones

Última actualización: 2026-12-22
Fase: plan escrito en `docs/plan.md`; falta aprobar la parte de pruebas y empezar la fase 1 (app sin empezar)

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

### Uso
- Cercanía: los más próximos primero, sin límite de radio, en línea recta.
- "Sorpréndeme" elige entre los sitios que cumplen los filtros, visitados incluidos.
- Varias opciones dentro de un mismo filtro suman (Café o Bar); filtros distintos se combinan (Café y pendiente).
- Filtros combinables por cualquier campo, incluido "disponible ahora". Los sitios sin el dato filtrado se muestran aparte como "sin dato".
- Rutas con Google Maps (elegir otra app es opcional).
- Ficha de Google: botón "Ver en Google Maps", sin clave ni cuenta. La web de cada sitio va enlazada en su ficha.
- Sin conexión: bastan la lista y los filtros.
- No hacen falta horarios ni "abierto ahora".

### Servicios externos
- Mapa: OpenFreeMap, cargado solo al abrir el mapa.
- Enlaces de Google Maps: se pegan las coordenadas, sin servicio intermedio.
- Búsqueda por nombre: Photon (OpenStreetMap), aceptada como prueba.

### Ideas (regalos y webs)
- Sección aparte: para quién, precio, enlace, ocasión, comprado o no.
- Si la idea tiene tienda física, también sale en "cerca de mí".

### Copias de seguridad
- Exportación manual, sin recordatorios: un archivo para restaurar, sin cifrar, y otro para Excel.
- Al restaurar se puede elegir entre reemplazar todo o mezclar.

## Alcance
- Versión mínima: añadir y editar sitios (a mano, ubicación actual o coordenadas), lista por cercanía con botón a Google Maps, filtros combinables, "Sorpréndeme", exportar y restaurar.
- Después: mapa, búsqueda por nombre, ideas, fotos (también una foto característica de cada sitio en la lista), listas para viajes, aviso de duplicados, archivo para Excel.

### Comportamiento
- Mapa e Ideas se muestran como "Próximamente" hasta que existan.
- La ubicación se pide sola al abrir. Si no la hay, lista por nombre y un aviso.
- Versión nueva: aviso con botón "Actualizar".
- Borrar un sitio pide confirmación. Al borrar una categoría, sus sitios pasan a Otros.
- Fechas con opción de repetirse cada año. Sin fechas, siempre disponible.

### Forma de trabajo
- Todo código nuevo va cubierto por pruebas unitarias y funcionales.
- Commit y publicación al terminar cada fase, si pasan las pruebas.
- El plan queda escrito en el repositorio para poder seguir en otro chat o con otro modelo (`AGENTS.md`).

## Diseño
- Navegación: barra inferior con Sitios, Ideas y Ajustes, más un botón "+".
- Pantalla inicial: lista por cercanía; cuando haya mapa, botón para cambiar entre lista y mapa.
- Cada sitio muestra en la lista: nombre, categoría, distancia, precio, valoración y si está visitado.
- Filtros: categoría, pendiente y precio a la vista; el resto en un panel.
- Añadir: nombre, categoría y ubicación a la vista; el resto en "Más detalles".
- Claro u oscuro automático según el iPhone.
- Que no parezca un diseño típico hecho con IA.
- Estilo elegido: nativo de iPhone. Aprobadas las pantallas de lista, ficha, añadir y filtros, en claro y oscuro.
- Icono: ángulo negro con un punto rojo sobre gris claro.
- Buscador de sitios guardados en la lista.
- Botón del mapa más destacado (no prioritario).
- Maquetas: https://claude.ai/artifact/EKSUV8ZyfVuMTsDvgC77LY (privadas).

## Pendiente de decidir
- Propuesta de pruebas de `docs/plan.md`.
- Qué queda al mezclar una copia si un sitio está en ambos lados.
- Si las fotos se reducen o se guardan originales (segunda versión).

## Riesgos
- Resuelto: la ubicación funciona en el iPhone, tanto en Safari como con la app instalada (probado el 2026-12-22). iOS no vuelve a pedir el permiso al reabrir la app.

## Siguiente paso
1. Aprobar las pruebas del plan.
2. Fase 1 de `docs/plan.md`. La app sustituirá a `location-test/`, que es provisional, en la misma dirección.
