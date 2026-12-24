# Plan: fotos

Estado: programado y publicado el 2026-12-24. Falta que el usuario lo pruebe en el iPhone.

## Objetivo
Reconocer de un vistazo cada sitio o idea por su foto.

## Decidido por el usuario
- Fotos opcionales, como máximo dos por sitio o idea. La primera es la principal.
- En la lista, miniatura a la derecha, junto a la distancia. El icono de categoría se queda. Igual en Ideas y en la tarjeta del mapa.
- Reducidas, no originales.
- Al tocarlas, pantalla completa, pasar de una a otra con el dedo y ampliar con dos dedos.
- Copia con fotos (la normal) y copia sin fotos.
- Al restaurar una copia sin fotos, los sitios e ideas que estén en ella conservan las fotos que tengan en el móvil.
- Sin pegar imágenes copiadas.
- "Fotos" a la vista en el formulario, después de la ubicación.
- Quitar una foto en el formulario no pide confirmación, porque no se borra hasta pulsar "Guardar" y "Cancelar" la recupera.

Maquetas: https://claude.ai/artifact/34DYPdC1zDjDKVscj1P3C7 (privadas), página "Pantallas".

## Comportamiento
### Añadir y quitar
- "Añadir foto" abre el menú del iPhone: galería, cámara o archivos. Se elige una cada vez. Con dos fotos, el botón desaparece.
- Mientras se reduce una foto no se puede guardar. Si el archivo no se puede leer como imagen, sale un mensaje y el formulario sigue como estaba.
- "Hacer principal" cambia el orden. "Quitar" la retira. Con una sola foto no se habla de principal.
- En el formulario de una idea, "Fotos" va después de "Web", porque su ubicación está dentro de "Más detalles".
- Nada se guarda ni se borra hasta pulsar "Guardar".
- Borrar un sitio o una idea borra también sus fotos en Rincones, nunca las de la galería.

### Ver
- **Listas y tarjeta del mapa:** miniatura cuadrada de 52 píxeles con el centro de la foto principal. Sin foto, la fila queda como hasta ahora.
- **Ficha:** debajo del nombre. Una foto ocupa todo el ancho; dos van una al lado de la otra.
- **Pantalla completa:** la foto entera sobre fondo oscuro, con "1 de 2" y un botón para cerrar. Si solo hay una, pone "Foto". Mientras está ampliada, un dedo la mueve; para pasar a la otra hay que reducirla antes.
- El mapa sigue con sus iconos. Las fotos no llevan título ni fecha.

### Copias de seguridad
- "Crear una copia" incluye las fotos. "Crear una copia sin fotos" va debajo.
- El nombre de la copia sin fotos acaba en `-sin-fotos`, para que no sustituya por error a una del mismo día que sí las lleve.
- El iPhone solo deja abrir el menú de compartir justo después de pulsar un botón. Si preparar las fotos tarda demasiado y lo rechaza, la app dice que la copia está lista y ofrece "Guardar la copia".
- Copia con fotos: cada sitio o idea lleva las suyas. Al mezclar van con la versión que se conserva, la modificada más recientemente.
- Copia sin fotos: no dice nada sobre ellas, así que cada sitio o idea conserva las del móvil, tanto al reemplazar como al mezclar. Las de los que desaparecen se borran.
- Las copias antiguas (formatos 1 y 2) se tratan como copias sin fotos.
- La pantalla de restaurar dice cuántas fotos hay en la copia y cuántas en el móvil, o que la copia es sin fotos.

## Datos
**Place** e **Idea** ganan un campo opcional, `photos`: uno o dos identificadores, el de la principal primero.

La versión 3 de la base de datos añade dos tablas y no toca las demás:

| Tabla | Contenido | Se carga |
|---|---|---|
| `photos` | La foto reducida, por identificador | Al abrir la ficha, el formulario o la pantalla completa, y al crear una copia |
| `thumbnails` | Su miniatura cuadrada, por el mismo identificador | Con las listas |

- Van aparte para que la lista no cargue las fotos grandes.
- Una foto guardada no cambia nunca: otra foto es otro identificador.
- Guardar, borrar y restaurar cambian el sitio y sus fotos en una sola transacción. No quedan fotos sin dueño ni sitios que apunten a una foto inexistente.
- Se guardan como bytes, no como `Blob`: hay errores conocidos de Safari al guardar `Blob` en su base de datos ([188438](https://bugs.webkit.org/show_bug.cgi?id=188438), [268037](https://bugs.webkit.org/show_bug.cgi?id=268037), [292142](https://bugs.webkit.org/show_bug.cgi?id=292142)).
- [Dexie aconseja](https://dexie.org/docs/Version/Version.stores()) no indexar imágenes: solo se indexa el identificador.

### Tamaño
JPEG con calidad 0,8. Lado mayor de 1.600 píxeles, sin agrandar las más pequeñas. Miniatura de 168 × 168, el triple de los 52 píxeles en pantalla y algo más.

Medido el 2026-12-24 con 17 fotos libres en el motor de Safari para ordenador. Casi todas eran menores de 1.600 píxeles, así que su peso está calculado en proporción:

| | Resultado |
|---|---|
| Foto de 1.600 × 1.200 | 0,34 MB de media; entre 0,14 y 0,9 |
| Miniatura | 5 a 15 KB |
| Copia con 60 fotos (30 sitios con dos) | unos 27 MB |
| Crear una copia con 120 fotos | 2 segundos |
| Leerla | 1 segundo |

Faltan las medidas del iPhone real.

Con la app terminada, en el mismo motor: crear una copia con 120 fotos tarda 3 segundos y restaurarla, 6. La lista con 1.000 fotos se abre en 1,2 segundos. Para conseguirlo, las miniaturas se leen todas a la vez y solo se cargan las que se ven: leerlas de una en una tardaba 15 segundos, y cargarlas todas, 10.

### Formato de la copia
El formato pasa a 3. Sigue siendo un solo archivo JSON, con las fotos y miniaturas en base64: ocupan un tercio más, pero no hace falta ninguna librería. El archivo dice si lleva fotos. Se valida entero antes de tocar nada: que cada foto sea un JPEG, que no falte ninguna y que no sobre ninguna.

## Datos reales del usuario
Es el segundo cambio de formato con datos reales en el iPhone. Mismas precauciones que en Ideas: prueba de actualización desde la versión publicada, en los motores de Safari y Chrome, y copia de seguridad antes de actualizar.

## Privacidad
- Las fotos no salen del iPhone, salvo en las copias, que no van cifradas.
- Al reducirlas se pierden los datos ocultos del original, como dónde y cuándo se hizo. Una prueba lo comprueba.
- En las pruebas solo se usan imágenes generadas, no fotos reales.

## Código
- `src/domain/photo.ts`: medidas al reducir, recorte de la miniatura, máximo, añadir, quitar y ordenar. Funciones puras.
- `src/domain/zoom.ts`: cálculos de ampliar y desplazar.
- `src/platform/images.ts`: lee el archivo, lo gira si hace falta, lo reduce y crea la miniatura.
- `src/data/database.ts`: versión 3. `src/data/photos.ts`: leer fotos y miniaturas. `places.ts`, `ideas.ts` y `library.ts`: guardar, borrar y restaurar con sus fotos.
- `src/domain/backup.ts` y `library.ts`: formato 3, conversión de los anteriores y mezcla.
- `src/ui/PhotoField.tsx` y `usePhotoDraft.ts` (formularios), `Photos.tsx` (fichas), `PhotoViewer.tsx` y `useZoom.ts` (pantalla completa), `Thumbnail.tsx` y `useThumbnails.ts` (listas).

No hacen falta librerías nuevas.

## Pasos
Se publica todo junto al final, para no pasar dos veces por el cambio de datos.

1. Base de datos, copias y sus pruebas, incluida la actualización desde la versión publicada.
2. Reducir fotos, y añadirlas y quitarlas en los formularios.
3. Miniaturas en las listas y la tarjeta del mapa, fichas y pantalla completa.
4. Los dos botones de copia y la pantalla de restaurar.
5. Todas las comprobaciones, capturas, publicación y prueba en el iPhone.

## Pruebas
| Tipo | Qué comprueba |
|---|---|
| Unitarias | Medidas con fotos horizontales, verticales, cuadradas y pequeñas; recorte; máximo de dos; cambiar la principal; límites al ampliar |
| Propiedades | Exportar y restaurar devuelve las mismas fotos byte a byte; tras cualquier restauración no hay fotos sin dueño ni sitios que apunten a una inexistente; reducir nunca deforma ni agranda |
| Migraciones | Una base de datos y una copia de las versiones 1 y 2 se abren sin perder ni cambiar nada. Se guardan muestras de la versión 3 |
| Datos | Guardar, cambiar, quitar y borrar con fotos; si algo falla o no queda espacio, no cambia nada |
| Copias | Con y sin fotos, reemplazar y mezclar, foto cambiada después de la copia, archivo dañado o con una foto que falta |
| Pantallas | Cada mensaje; cancelar no guarda ni borra; el botón desaparece con dos; copia lista para guardar si el iPhone rechaza el primer intento |
| Funcionales | Añadir con un archivo de imagen, verla en la lista, la ficha, el mapa e Ideas, cambiar la principal, quitarla, y llevar la copia a un móvil nuevo |
| Imágenes | Una foto girada sale derecha; la guardada no lleva ubicación ni fecha; un archivo que no es una imagen da un mensaje |
| Actualización | Una base de datos de la versión 2 se abre sin perder nada, en los motores de Safari y Chrome |
| Sin conexión | Añadir y ver fotos sin red |
| Volumen | Lista con 1.000 sitios con miniatura sin retrasos; crear y restaurar una copia con 120 fotos |
| Accesibilidad y visuales | Lista, Ideas, fichas, formularios, pantalla completa, Ajustes y restaurar, en claro y oscuro |

Los gestos con uno y dos dedos se prueban en el motor de Chrome, el único que permite simularlos.

Cambian las pruebas del comportamiento que cambia: el formato de las copias, los textos de Ajustes y de restaurar, y las capturas de esas pantallas y de los formularios.

## Riesgos que solo se pueden comprobar en el iPhone
- Que la app se recargue al volver de la cámara por falta de memoria y se pierda lo escrito.
- La memoria y el tiempo al crear y restaurar una copia grande.
- El tacto al ampliar y al pasar de foto.

En el iPhone: crear una copia antes de actualizar; comprobar que siguen los sitios y las ideas; añadir una foto de la galería y otra de la cámara, una de ellas vertical; verlas en la lista, la ficha y el mapa; ampliar y pasar de una a otra; cambiar la principal; quitar una y cancelar; crear las dos copias y restaurarlas; modo oscuro y modo avión.
