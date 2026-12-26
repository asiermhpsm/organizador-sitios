# Plan: varias ubicaciones y aviso de duplicados

Estado: plan rehecho el 2026-12-24 para añadir las varias ubicaciones, a petición del usuario. Preguntas respondidas el 2026-12-24. Maquetas aprobadas y fase programada el 2026-12-24. Aprobada en el iPhone el 2026-12-25.

Desde el 2026-12-26, las ubicaciones se ven y se cambian como dice `docs/plan-anadir.md`. Los datos guardados no cambian.

## Objetivo
1. Guardar un sitio con varios locales (una cadena, un parque con varias entradas) una sola vez, con todas sus ubicaciones.
2. Saber, al añadir un sitio, que ya estaba guardado.

Van juntos porque se necesitan: si se añade otro local de un sitio guardado, lo normal es sumarle la ubicación, no crear otro sitio.

## Decidido por el usuario
- Un sitio puede tener varias ubicaciones y sale una sola vez en la lista.
- Las dos funciones van en la misma fase.
- 131: visitado, valoración, notas y fotos son del sitio entero, no de cada ubicación.
- 132: cada ubicación tiene un texto opcional ("Sol"), que se rellena con la dirección al usar "Buscar por nombre".
- 133: "Cómo llegar" va a la más cercana, y una lista permite ir a cualquiera.
- 134: en el mapa, un círculo por ubicación.
- 135: el aviso sale mientras se escribe.
- 136: es parecido el mismo nombre a cualquier distancia, y un nombre parecido solo a menos de 200 m.
- 137: si se llama igual y está en otro lugar, se ofrece añadir la ubicación al sitio guardado.
- 138: ninguna de las dos funciones en Ideas.
- 139: los sitios ya guardados una vez por local se arreglan a mano; no hay función para unirlos.

Maquetas: https://claude.ai/artifact/Vtv5ub5PhpubRrdd7EDHPM (privadas, con sitios inventados).

## Aprobado con las maquetas
- El texto de cada ubicación se llama "Zona o dirección". El campo sale cuando ya hay coordenadas, igual que "Añadir otra ubicación".
- Al añadir otra, las anteriores se encogen a una fila con su texto, sus coordenadas y "Quitar". Al tocar la fila se vuelve a abrir.
- Una ubicación sin texto muestra sus coordenadas.
- Con una sola ubicación, su texto sale entre los datos de la ficha; con varias, en la sección "Ubicaciones".
- La tarjeta del mapa dice qué ubicación se ha pulsado, si el sitio tiene varias.

## Decidido al programar
- Elegir un resultado de "Buscar por nombre" sustituye el texto "Zona o dirección", porque describe la ubicación nueva.
- Mientras se busca la posición actual no se puede abrir, quitar ni añadir otra ubicación.
- Una ubicación que se deja vacía no se guarda.
- Un círculo del mapa que junta varias ubicaciones del mismo sitio dice "3 ubicaciones juntas" a los lectores de pantalla.
- Una foto que aún se está preparando también cuenta como algo que se pierde.
- El mapa agrupa los círculos comparando cada uno solo con los de alrededor: con 5.000 ubicaciones, compararlos todos tardaba casi un segundo por cada cambio de zoom. El resultado es el mismo, y una prueba lo comprueba.

## Varias ubicaciones
- **Lista:** el sitio sale una vez, con la distancia de su ubicación más cercana, y se ordena por ella. Si tiene varias, la fila dice cuántas: "Café · €€ · 3 ubicaciones".
- **Ficha:** "Cómo llegar" va a la más cercana. Debajo, si hay varias, una sección "Ubicaciones" con el texto y la distancia de cada una, de la más cercana a la más lejana; al tocar una se abre la ruta hasta ella. Sin la posición del usuario, van en el orden en que se añadieron y "Cómo llegar" usa la primera.
- **Formulario:** con una sola ubicación queda casi igual que ahora: se suman el texto opcional y el botón "Añadir otra ubicación". Cada una se rellena igual que hoy (ubicación actual, buscar por nombre o coordenadas) y se puede quitar. Sin máximo. No admite dos veces las mismas coordenadas.
- **Mapa:** un círculo por ubicación. Al pulsar uno sale la tarjeta del sitio con la distancia de esa ubicación. El número de un círculo que junta varios cuenta ubicaciones. Si no se pueden separar, la tarjeta muestra cada sitio una vez. La vista inicial sigue siendo el usuario y los cinco sitios más cercanos, cada uno por su ubicación más cercana.
- **"Sorpréndeme"** y los recuentos cuentan el sitio una vez.
- **Viajes:** se añade el sitio, no una ubicación. "A 1,2 km de Roma" se mide desde la más cercana a la ciudad.

## Aviso de duplicados
- Bajo "Nombre" aparece "Ya tienes un sitio parecido", con la misma fila que en las listas. La distancia es entre la ubicación escrita y la más cercana del sitio guardado.
- Nunca impide guardar.
- Se actualiza al cambiar el nombre o la ubicación y desaparece si dejan de parecerse. Solo sale al añadir un sitio, no al editarlo.
- **Tocar la fila** abre el sitio guardado y abandona el nuevo.
- **"Añadir esta ubicación a «Café Luna»"** sale si se llama igual y la ubicación escrita está a 200 m o más de todas las suyas, o si no tiene ninguna. La guarda en el sitio y abre su ficha.
- En los dos casos, si se había rellenado algo más que el nombre y la ubicación, antes pide confirmación porque se pierde. Al abrir el guardado, la ubicación escrita también cuenta como algo que se pierde.
- Salen tres como mucho: primero los del mismo nombre y, en cada grupo, los más cercanos. Los que no tienen distancia van al final, por orden alfabético.

### Qué es parecido
- **Mismo nombre:** sin contar mayúsculas, acentos, signos ni espacios de más.
- **Nombre parecido:** todas las palabras de un nombre están en el otro, como "Luna" y "Café Luna". Solo cuenta si están a menos de 200 m. El margen cubre la diferencia entre las coordenadas de Google Maps, las del buscador y las del GPS.
- Un nombre sin letras ni números, como "???", no se compara.
- No avisa por estar en el mismo lugar con nombres distintos, porque pasa en centros comerciales. Tampoco detecta erratas.

## No incluye
Elegir varios resultados de una sola búsqueda, buscar solo los locales de una cadena, horarios por local ni avisos en viajes.

## Datos reales del usuario
- `location` se queda como está y es la primera ubicación. Se añade `moreLocations`, opcional, con las demás. Cada ubicación puede tener `label`, el texto.
- Así no se reescribe ningún sitio guardado: uno con una sola ubicación queda idéntico, y la versión anterior de la app lo sigue leyendo. La alternativa, una lista única `locations`, es más limpia pero obliga a convertir todos los datos reales.
- No hay tablas ni índices nuevos, así que la base de datos sigue en la versión 4.
- Las copias pasan al formato 5. Las de los formatos 1 a 4 se siguen restaurando. Una copia nueva no se abre con la app sin actualizar; ya existe un aviso para ese caso.
- Al mezclar una copia, como hasta ahora, queda entera la versión más reciente del sitio: no se suman las ubicaciones de las dos.
- Antes de actualizar se le pide al usuario que cree una copia de seguridad.

## Privacidad
No hay servicios nuevos. "Buscar por nombre" envía lo mismo que hasta ahora. Los textos de las ubicaciones y la comparación de nombres se quedan en el iPhone. No hacen falta librerías nuevas.

## Código
- `src/domain/place.ts`: tipo de la ubicación guardada y una función que devuelve todas las de un sitio o idea.
- `src/domain/distance.ts`: distancia a la más cercana, usada por la lista, "Sorpréndeme", la ficha y los viajes.
- `src/domain/map.ts` y `src/ui/MapCanvas.tsx`: dibujan ubicaciones en lugar de sitios.
- `src/domain/locationForm.ts` (nuevo), `src/domain/placeForm.ts`, `src/ui/LocationsField.tsx` (nuevo), `src/ui/PlaceFormScreen.tsx` y `src/ui/PlaceScreen.tsx`: formulario y ficha.
- `src/domain/backup.ts`: formato 5.
- `src/domain/duplicates.ts` (nuevo): recibe los sitios, el nombre y la ubicación, y devuelve los parecidos con su distancia. `src/ui/SimilarPlaces.tsx` (nuevo) los muestra.
- `src/domain/text.ts`: recibe la función que deja solo letras y números, que hoy está en `cities.ts`.
- `src/data/places.ts`: añadir una ubicación a un sitio guardado.

## Pasos
1. Maquetas del formulario, la ficha y el aviso, para que el usuario las apruebe.
2. Datos y copias.
3. Lista, ficha, formulario y viajes.
4. Mapa.
5. Aviso de duplicados.
6. Todas las comprobaciones, capturas nuevas, publicar y probar en el iPhone.

Cada paso lleva sus pruebas. Se publica todo junto al final.

## Pruebas
| Tipo | Qué comprueba |
|---|---|
| Unitarias, ubicaciones | La más cercana entre varias; sin posición; sin ubicaciones; quitar la primera deja la siguiente en su lugar; coordenadas repetidas o erróneas en cualquiera de ellas |
| Unitarias, mapa | Dos ubicaciones del mismo sitio juntas y separadas; mezcladas con otros sitios; tarjeta sin repetidos |
| Unitarias, duplicados | Mayúsculas, acentos y signos; palabras en otro orden; "Lunares" no es "Luna"; 199 y 201 m; la ubicación cercana no es la primera; nombre vacío o sin letras; orden y máximo de tres |
| Propiedades | Exportar y restaurar devuelve lo mismo; un sitio sale una vez en la lista tenga las ubicaciones que tenga; añadir una ubicación nunca lo aleja; si A se parece a B, B se parece a A |
| Datos | Una base y una copia de la versión actual se abren y quedan idénticas; copias de los formatos 1 a 4; copia con ubicaciones dañadas rechazada entera |
| Pantallas | Añadir, rellenar y quitar ubicaciones; el aviso aparece, cambia y desaparece; confirmación solo si se pierde algo; un lector de pantalla lo anuncia |
| Funcionales | Sitio con tres ubicaciones de principio a fin: lista, ficha, ruta y mapa; moverse y que cambie la más cercana; añadir un local a un sitio guardado desde el aviso; guardar un duplicado de todas formas; copia y restauración en otro móvil |
| Sin conexión | Añadir una ubicación y ver el aviso sin red |
| Velocidad | Lista, mapa y aviso con 1.000 sitios de cinco ubicaciones |
| Accesibilidad y visuales | Formulario, ficha, lista, mapa y aviso, en claro y oscuro |
| Mutaciones | Sobre los archivos de `src/domain/` que cambian |

Las pruebas actuales de sitios con una ubicación deben seguir pasando sin tocarlas, salvo las que comprueban el número de formato de las copias, la que comprueba qué se guarda al elegir un resultado de la búsqueda (ahora también la dirección) y las capturas del formulario.
