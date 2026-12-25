# Plan de la versión mínima

Las decisiones de producto están en `estado.md`. Este documento explica cómo se construye y cómo se prueba.

## Tecnología
Versiones comprobadas el 2026-12-22.

| Pieza | Uso |
|---|---|
| React 19, TypeScript 6.0, Vite 8 | Aplicación |
| Dexie 4 y dexie-react-hooks | Base de datos local (IndexedDB) |
| vite-plugin-pwa 2 | Instalación, uso sin conexión y aviso de versión nueva |
| Vitest 5, Testing Library, fake-indexeddb, fast-check | Pruebas de lógica, datos y pantallas |
| Playwright y axe | Pruebas funcionales y de accesibilidad |
| ESLint y typescript-eslint | Análisis del código |

- TypeScript se queda en 6.0: typescript-eslint 8.77 no admite la 7 (exige `<6.1.0`).
- jsdom se queda en 29: las versiones siguientes exigen Node 24.15 y el ordenador tiene 24.14.
- Cada librería se instala en la fase que la usa por primera vez.
- CSS propio, sin librería de componentes. Navegación con estado de React, sin librería de rutas.
- La app se sirve en `/organizador-sitios/`; Vite necesita esa ruta como `base`.

## Estructura
```
src/domain/       lógica pura: distancia, filtros, búsqueda, fechas, coordenadas, copias
src/data/         Dexie: esquema, versiones y operaciones
src/platform/     ubicación, imágenes, guardar archivos, almacenamiento persistente
src/ui/           pantallas y componentes
src/geo/          ciudades y contornos de países; los escribe `scripts/geography.py`
tests/e2e/        pruebas de Playwright
tests/fixtures/   datos inventados y copias de seguridad de cada formato antiguo
```
Las pruebas unitarias y de componentes van junto a su archivo (`filters.test.ts`).

## Modelo de datos
Las versiones 1 a 4 de la base de datos ya están publicadas: no se editan. Un cambio de formato añade una versión nueva con su migración en `src/data/database.ts`, y una muestra de la anterior en `tests/fixtures/`.

Un dato opcional sin rellenar no se guarda, para distinguirlo como "sin dato".

**Place:** `id` (UUID), `name`, `categoryId`, `tags` (lista), `visited`, `createdAt`, `updatedAt`. Opcionales: `location` (`lat`, `lng`, `label` opcional), `moreLocations` (las demás ubicaciones, si hay varias), `price` (1 a 4), `rating` (1 a 5), `setting` (interior o exterior), `needsBooking`, `cuisine`, `routeKm`, `routeDifficulty`, `dates` (`start`, `end`, `yearly`), `website`, `notes`.

**Idea:** sus campos están en `docs/plan-ideas.md`.

**Fotos:** los sitios y las ideas tienen un campo opcional `photos`, con uno o dos identificadores. Las imágenes van en dos tablas aparte, `photos` y `thumbnails` (`docs/plan-fotos.md`).

**Category:** `id`, `name`, `icon`, `order`. "Otros" no se puede borrar.

## Comportamiento
- **Ubicación:** se pide al abrir la app y cada vez que se vuelve a ella. La posición no se guarda. Mientras llega la nueva se mantiene la anterior. Si falla, la lista se ordena por nombre y se muestra un aviso con "Reintentar".
- **Orden:** distancia en línea recta; los sitios sin ubicación, al final y por nombre. El título es "Cerca de ti" si hay posición y "Sitios" si no.
- **Distancias:** metros de diez en diez hasta 1 km, un decimal hasta 10 km y kilómetros enteros a partir de ahí.
- **Google Maps:** "Cómo llegar" usa las coordenadas y solo sale si las hay. "Ver en Google Maps" busca por nombre, sin coordenadas: juntando ambas cosas Google no abre la ficha (comprobado el 2026-12-22). En una cadena con varios locales hay que elegir el correcto.
- **"Usar mi ubicación actual":** rellena las coordenadas e indica el margen de error. No se puede guardar mientras la busca; escribir coordenadas cancela la búsqueda.
- **Filtros:** dentro de un filtro, las opciones suman; entre filtros, se combinan. Si un sitio incumple algún filtro, se oculta. Si no incumple ninguno pero le falta un dato filtrado, va a "Sin dato".
  - Se aplican al pulsarlos y se combinan con la búsqueda. No se guardan al cerrar la app. "Limpiar" quita los filtros, no la búsqueda.
  - Hay filtros de categoría, estado, precio, valoración mínima, ambiente, reserva, disponible ahora, tipo de cocina, distancia de la ruta (hasta 5, 10 o 20 km), dificultad y etiquetas. Los de cocina, ruta y etiquetas solo salen si algún sitio tiene ese dato.
  - Un sitio de una categoría que no usa cocina o ruta no va a "Sin dato" al filtrar por ellas: se oculta. Así, un museo no aparece al buscar cocina japonesa.
  - Los botones "Categoría" y "Precio" de la lista abren el panel; "Pendientes" filtra directamente.
- **Fechas:** sin fechas, siempre disponible. `yearly` ignora el año y admite periodos que cruzan fin de año. El primer y el último día cuentan.
- **Búsqueda:** por nombre, categoría, cocina y etiquetas, sin distinguir mayúsculas ni acentos. Deben aparecer todas las palabras escritas, en cualquier orden. Se mantiene al abrir un sitio y volver, y se borra, igual que los filtros, al añadir uno nuevo, para que no quede oculto.
- **"Sorpréndeme":** al azar entre los sitios que cumplen la búsqueda y los filtros.
- **Borrar un sitio:** pide confirmación. **Borrar una categoría:** sus sitios pasan a "Otros". Si estaba elegida en los filtros, hay que quitarla de ellos.
- **Formulario:** el tipo de cocina sale en Restaurante, y la distancia y dificultad, en Ruta. Si ya tienen un dato, siguen visibles aunque cambie la categoría, para no ocultarlo ni perderlo.
- **Etiquetas:** una ya usada conserva su forma aunque se escriba con otras mayúsculas o acentos. La que quede escrita sin añadir se guarda también.
- **Coordenadas:** se redondean a 6 decimales (unos 11 cm).
- **Fechas:** se puede poner solo una; para repetirlas cada año hacen falta las dos.
- **Aviso de versión nueva:** no aparece mientras se escribe un sitio, porque actualizar borraría lo escrito.
- **Varias ubicaciones y aviso de duplicados:** un sitio sale una sola vez en la lista, por su ubicación más cercana. Al añadir uno parecido a otro guardado, se avisa. Su comportamiento está en `docs/plan-ubicaciones.md`.
- **Ideas:** sección propia; las que tienen ubicación salen también con los sitios. Su comportamiento está en `docs/plan-ideas.md`.
- **Fotos:** hasta dos por sitio o idea. Su comportamiento está en `docs/plan-fotos.md`.
- **Viajes:** pestaña propia, con un mapa de países que no usa ningún servicio. Su comportamiento está en `docs/plan-viajes.md`.
- **Mapa:** se abre con un botón en la cabecera de la lista. Su comportamiento está en `docs/plan-mapa.md`.
- **Versión nueva:** aviso con botón "Actualizar"; nunca se recarga sola.
- **Copia de seguridad:** archivo JSON sin cifrar con número de formato. Al restaurar se elige:
  - Reemplazar: borra lo actual y carga la copia, con confirmación.
  - Mezclar: añade lo que falte. Si un sitio o una idea está en ambos lados, queda lo modificado más recientemente. Lo borrado después de hacer la copia vuelve a aparecer. Las categorías actuales no cambian, y las que se llaman igual se unen.
  - El archivo se valida entero antes de tocar nada y se aplica en una sola transacción: o entra todo o no cambia nada.
  - Puede llevar las fotos o no. Una copia sin fotos no cambia las del móvil.
  - Al restaurar se borran la búsqueda y los filtros.
  - En el iPhone se guarda desde el menú de compartir; donde no existe, se descarga.
  - Un cambio en los campos de un sitio, una idea, un viaje o una categoría obliga a subir el número de formato en `src/domain/backup.ts`, convertir las copias antiguas y conservar una muestra en `tests/fixtures/`. Si falta comprobar un campo nuevo, no compila.
- **Categorías:** se crean y editan en Ajustes, con nombre y uno de los 24 dibujos de `src/ui/Icon.tsx`. No puede haber dos con el mismo nombre. Las nuevas van al final, antes de "Otros". No se pueden reordenar. "Otros" se puede renombrar.

## Fases
Cada fase termina publicada y probada por el usuario en su iPhone.

| Fase | Contenido | Pruebas principales | Comprobación en el iPhone |
|---|---|---|---|
| 1. Base | Proyecto, herramientas de pruebas, icono, barra inferior, sin conexión, aviso de versión y publicación. Se retira `location-test/` | Arranque, ruta base, abrir sin conexión, aviso de versión | Abre en modo avión |
| 2. Sitios | Base de datos, añadir, ficha, editar y borrar, etiquetas de una en una con sugerencias | Crear con solo el nombre, crear con todo, editar, borrar, los datos sobreviven a recargar | Los datos siguen tras cerrar la app |
| 3. Lista | Ubicación, distancia, orden, buscador, "Sorpréndeme", enlaces a Google Maps | Distancias conocidas, permiso concedido y denegado, sin acentos, enlaces correctos | Distancias correctas y Google Maps se abre |
| 4. Filtros | Todos los filtros y grupo "Sin dato" | Cada filtro solo y combinado, contador igual a la lista | Salen los sitios esperados |
| 5. Ajustes | Categorías, exportar, restaurar de ambas formas | Exportar y restaurar sin pérdida, archivo dañado, mezclar | Exportar, borrar la app, reinstalar y restaurar |

Las cinco fases están aprobadas en el iPhone desde el 2026-12-22.

## Pruebas
### En cada cambio (bloquean la publicación si fallan)
| Tipo | Qué protege |
|---|---|
| Tipos y análisis del código | Errores sin ejecutar nada |
| Unitarias | Cada función de `domain`, con casos normales, límite y erróneos |
| Basadas en propiedades (fast-check) | Reglas que deben cumplirse con cientos de datos aleatorios: exportar y restaurar devuelve lo mismo; ningún sitio está a la vez en "coincide" y "sin dato"; añadir un filtro nunca añade coincidencias |
| Datos (fake-indexeddb) | Guardar, editar, borrar y transacciones que se deshacen enteras si algo falla |
| Migraciones | Una base de datos o copia creada con una versión anterior se abre en la nueva sin perder nada |
| Componentes (Testing Library) | Cada pantalla usada como lo haría una persona |
| Funcionales (Playwright, motor WebKit, tamaño de iPhone) | Recorridos completos con ubicación simulada |
| Sin conexión (Playwright, Chromium) | La app abre y guarda sin red. Playwright solo controla los service workers en Chromium |
| Accesibilidad (axe) | Contraste, etiquetas y uso con lector, en claro y oscuro |

### Al terminar cada fase
- **Mutaciones (Stryker) sobre `src/domain/`**, con `npm run test:mutation` (varios minutos): introduce fallos a propósito y comprueba que alguna prueba los detecta. Mide si las pruebas sirven, no solo si pasan por el código.
- **Volumen:** buscar y filtrar con 1.000 sitios inventados. Las pruebas que miden tiempos llevan la etiqueta `@speed` y se ejecutan solas, de una en una, con `npm run test:speed`: a la vez que otras medirían la carga del ordenador, no la app. La búsqueda entre 1.000 sitios y 1.000 ideas va muy justa: su límite es 1 segundo, y en el portátil ha medido 0,98 unas veces y 1,55 otras, con batería y poca memoria libre, tanto en la versión publicada como en la siguiente.
- **Tras publicar:** la web pública responde y sirve la versión recién subida.
- **Lista manual en el iPhone:** instalación, GPS real, permisos, teclado, compartir archivos y persistencia. Ninguna herramienta de esta lista sustituye al iPhone real: WebKit de Playwright no es Safari de iOS.

### Visuales
Capturas de las pantallas principales en claro y oscuro, comparadas con las de `tests/e2e/visual/screenshots/`. Se generan y comparan solo en GitHub, porque las letras cambian entre sistemas. También bloquean la publicación.

Si cambia el diseño a propósito:
1. Sube los cambios a una rama llamada `screenshots`. GitHub añade a ella las capturas nuevas.
2. Descárgala y mira las capturas.
3. Pásalas a `main` con el resto del cambio y borra la rama.

### Cobertura mínima
| Carpeta | Líneas | Ramas |
|---|---|---|
| `src/domain/` y `src/data/` | 100 % | 95 % |
| Total | 90 % | 85 % |

La cobertura es un mínimo, no el objetivo: indica qué código se ejecuta, no si está bien comprobado.

### Ejecución
- Cada grupo tiene su propio comando y no depende de los demás, para lanzarlos en paralelo. `npm run check` los ejecuta todos. Las pruebas de navegador usan `dist`, así que antes hay que ejecutar `npm run build`.
- En GitHub Actions, cada grupo es un trabajo en paralelo y la publicación espera a que pasen todos. Los de navegador usan la imagen oficial de Playwright: al actualizar `@playwright/test`, hay que poner la misma versión en `.github/workflows/deploy.yml`.
- Reloj, azar y ubicación se simulan, para que el resultado sea siempre el mismo. Una prueba que falle a veces se arregla; no se repite hasta que pase.

## Después de la versión mínima
Mapa con OpenFreeMap (`docs/plan-mapa.md`), búsqueda por nombre con Photon (`docs/plan-busqueda.md`), sección de Ideas (`docs/plan-ideas.md`), fotos (`docs/plan-fotos.md`), viajes (`docs/plan-viajes.md`) y varias ubicaciones por sitio con aviso de duplicados (`docs/plan-ubicaciones.md`). Después, Plus Codes de Google Maps y otros lugares en los viajes (`docs/plan-google-maps.md`). El archivo para Excel se ha descartado.
