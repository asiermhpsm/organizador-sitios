# Plan: rehacer «Añadir sitio» y otras mejoras

Estado: aprobado el 2026-12-26, con las maquetas. Fase 1 aprobada en el iPhone el 2026-12-26. Fase 2 aprobada en el iPhone el 2026-12-26. Fase 3 programada el 2026-12-26; el usuario pidió seguir con la 4 sin decir aún si la ha probado en el iPhone. Fase 4 programada el 2026-12-26; falta probarla en el iPhone.

Maquetas (privadas): https://claude.ai/artifact/TamW7pBi4Lzmhc65M1XtA7

## Problema
El usuario ve el formulario como «parches encima de parches».

- Hay cuatro formas de poner la ubicación, una debajo de otra, y dos usan el mismo icono.
- El punto se ve como coordenadas: no hay forma de comprobar que es el correcto.
- Los resultados del buscador no dicen qué es cada uno, aunque el servicio lo envía (`osm_key` y `osm_value`).
- Sitios, ideas y viajes buscan un lugar de tres maneras distintas.

## Opciones
- **A. Ordenar el formulario:** un solo botón de ubicación, que abre una pantalla con un único cuadro para nombre, dirección, Plus Code o coordenadas.
- **B. Primero el sitio (recomendada):** el botón + abre ese cuadro. Lo elegido rellena nombre, ubicación y categoría sugerida; después se revisa y se guarda. Al editar se usa la misma pantalla de ubicación que en A.
- **C. Desde el mapa:** el botón + abre el mapa y se mueve hasta el sitio. Necesita internet.

En A y B, sitios, ideas y viajes comparten la misma pieza. No cambian los datos guardados ni el formato de las copias. Se sigue buscando solo al pulsar «Buscar».

## Fallos comprobados el 2026-12-26 (corregidos en la fase 1)
- Al volver de una ficha, la lista empieza otra vez desde arriba (de 1.740 px a 0, con 40 sitios).
- Si la app se recarga mientras se escribe un sitio, se pierde lo escrito.
- La app no guarda historial de navegación, así que el gesto de volver de iOS no tiene adónde ir.

## Decidido por el usuario (preguntas 144 a 148)
- **144.** Opción B: primero el sitio.
- **145.** Mapa pequeño para comprobar el punto. Sin conexión, solo el texto. El servicio de mapas ve la zona del sitio.
- **146.** Categoría sugerida según el resultado del buscador. Siempre se puede cambiar.
- **147.** Arreglar los tres fallos, y lo primero.
- **148.** Las tres funciones, después: «Cerca de otra zona», compartir un sitio y fecha de la última copia en Ajustes (sin avisos).

## Fases
Cada una se publica y se prueba en el iPhone antes de empezar la siguiente. Cada fallo empieza por una prueba que lo reproduce.

1. **Los tres fallos.**
   - La lista vuelve a donde estaba. Mirar también Ideas y Viajes, que se desmontan igual.
   - Lo escrito en un formulario se recupera tras una recarga: aviso «Te quedó a medias», con «Seguir» y «Descartar» (maqueta E1).
   - Gesto de volver desde el borde, con el historial del navegador. `App.tsx` guarda hoy las pantallas abiertas solo en `useState`. El gesto no debe perder lo escrito en un formulario.
   - Se comprueba: posición igual al volver; recargar con un sitio a medias y seguir; volver con el historial desde cada pantalla.
2. **Añadir sitio, opción B** (maquetas Main, B1 a B4 y D1).
   - Una sola pantalla de ubicación, con un cuadro que distingue nombre, Plus Code y coordenadas, un botón «Pegar», «Estoy aquí ahora», «Buscar en Google Maps» y guardar solo con el nombre.
   - Resultados con su tipo, y aparte los que ya están guardados. Se conserva poder sumar la ubicación a un sitio guardado, cambiar de ciudad, «Zona o dirección» y varias ubicaciones.
   - Revisar y guardar: mapa pequeño, nombre, categoría sugerida, Pendiente o Visitado y «Más detalles».
   - Se comprueba: añadir por cada camino, con y sin conexión; los datos guardados son iguales que antes.
3. **La misma pieza en ideas y viajes** (maquetas D2 y D3). Se borran las piezas antiguas que queden sin uso.
4. **Funciones nuevas:** cerca de otra zona (maqueta E2; se elige tocando el título), compartir un sitio y mapa en la ficha (E3), y fecha de la última copia.

## Cómo quedó la fase 1
- **Listas:** `useScrollMemory` recuerda dónde estaba cada lista (Sitios, Ideas y las tres partes de Viajes). También al cambiar de pestaña. Con otra búsqueda u otros filtros se empieza por arriba.
- **Borradores:** `useDraft` guarda lo escrito con cada cambio, también las fotos elegidas. Van en una base de datos aparte, `rincones-drafts`: no cambian los datos guardados, y no salen en las copias.
  - El aviso sale bajo el título de Sitios, Mapa, Ideas y Viajes, y en la ficha de lo que se editaba. «Descartar» pide confirmación.
  - Puede haber varios: se ofrece el último y, al terminarlo o descartarlo, el anterior.
  - «Cancelar» sigue descartando sin preguntar, como antes.
  - Al seguir editando, los campos que no se tocaron se quedan con el valor actual, por si cambiaron entretanto.
- **Gesto de volver:** `backGesture.ts` mantiene en el historial un paso por cada pantalla abierta (`useBack`). `App.tsx` sigue decidiendo qué se ve; `behind` dice qué hay detrás de cada pantalla. Una pantalla nueva dentro de otra necesita su `useBack`.
  - En los formularios de sitios, ideas y viajes, el gesto sale y deja el borrador.
  - Las categorías y los sitios de un viaje no tienen borrador: si hay cambios, se pregunta antes de salir.
  - El gesto de avanzar no abre nada.

## Cómo quedó la fase 2
- **Pasos:** `PlaceFormScreen` tiene tres, uno encima de otro: buscar (`LocationScreen`), revisar y cambiar la ubicación (`LocationScreen` otra vez). El gesto de volver los cierra de uno en uno. Al volver a la búsqueda siguen los resultados.
- **El cuadro:** `readLocationText` decide si el texto es un nombre, un Plus Code o unas coordenadas. Lo que parece unas coordenadas mal escritas no se envía al buscador.
  - Al pegar un código con su ciudad, o unas coordenadas, se lee sin pulsar nada más. Un código sin ciudad espera a «Buscar».
  - «Pegar» sale con el cuadro vacío y al volver de Google Maps.
- **Resultados:** `describeKind` da el tipo y su dibujo. Los sitios guardados salen aparte después de «Buscar», cinco como mucho y solo por el nombre.
- **Lo que rellena la app:** el nombre y la categoría del resultado sustituyen solo a lo que puso la propia app. Cambiar la ubicación con un código nunca borra el nombre.
  - Si se va a Google Maps con un nombre buscado, el código que se traiga se queda con ese nombre. También se guarda como borrador, por si iOS cierra la app.
  - Si hay una categoría llamada como el tipo del resultado, se prefiere a la inicial.
- **Revisar:** tres categorías a la vista (la elegida o sugerida y las más usadas). Las fotos y «Añadir otra ubicación» están en «Más detalles». «Zona o dirección» y «Quitar esta ubicación» están en «Cambiar».
- **Mapa pequeño:** `LocationMap`. Sin conexión, o si el servicio falla, no sale y no deja hueco. Vuelve con la conexión.
- **Borradores de la versión anterior:** `upgradePlaceForm` los adapta.
- **Pruebas:** `tests/e2e/test.ts` hace que falle cualquier prueba que llame a un servicio real.

## Cómo quedó la fase 3
- **Piezas comunes:** `LocationBox` (el cuadro, con «Pegar»), `FoundPlaces` (los resultados con su tipo), `Actions` (las filas) y `useRequest` (lo que tarda y su mensaje). Las usan `LocationScreen` y `DestinationScreen`.
- **Tienda de una idea:** `ShopField` la enseña en una tarjeta, fuera de «Más detalles». «Cambiar» abre `LocationScreen`, donde también se cambia su nombre o se quita. Sin mapa, como en la maqueta D2.
  - Elegir otro resultado cambia la tienda entera. Si el nombre lo puso el usuario, o la tienda guardada aún no tenía ubicación, se conserva.
  - Un código o «Estoy aquí ahora» nunca cambian el nombre. Si no hay ninguno, se pide en el formulario y es opcional.
  - La dirección del resultado se ve al elegirlo, pero no se guarda: los datos de una idea no cambian.
  - Los sitios guardados no salen en esta búsqueda.
- **Lugares de un viaje:** todo está en «Dónde». La lista de la app sale al escribir; lo de internet, debajo y solo al pulsar «Buscar». `withoutListed` quita de internet los pueblos que ya están a la vista.
  - Un Plus Code o unas coordenadas piden el nombre ahí mismo (`PointForm`). Si se fue a Google Maps con un nombre buscado, ya sale puesto.
- **Tu ciudad:** la misma pantalla, solo con nombres.
- **Borradores de la versión anterior:** `upgradeIdeaForm` los adapta.
- Borrados: `LocationField`, `PlaceSearchScreen`, `CodePlaceForm`, `describeReading` y `explainLocation`.

## Cómo quedó la fase 4
- **Mapa en la ficha:** confirmado por el usuario el 2026-12-26. Es el mismo mapa pequeño del formulario (`LocationMap`), con todas las ubicaciones del sitio. Sin ubicación o sin conexión no sale ni deja hueco. Las ideas no lo llevan.
- **Cerca de otra zona:** la flecha junto al título, o el título entero, abre «Otra zona». Es `DestinationScreen` con `purpose="zone"`: ciudades de la app sin conexión y, con «Buscar», barrios y direcciones por internet. Solo por el nombre, sin Plus Code.
  - La zona no se guarda: se olvida al volver a abrir la app o con «Volver a mi ubicación».
  - También la usan el mapa grande, que se abre en ella, y las fichas abiertas desde la lista o el mapa («a 550 m de Sol»). Ideas, Viajes y lo que se añade siguen midiendo desde el usuario.
  - Funciona sin permiso de ubicación.
- **Compartir un sitio:** `shareText` abre el menú del móvil, o copia el texto si no lo hay. Van el nombre, la zona o dirección y un enlace de Google Maps al punto exacto. No van notas, valoración, etiquetas ni fotos. Con varias ubicaciones, va la misma a la que lleva «Cómo llegar».
- **Última copia:** la fecha va en `localStorage` (`rincones-last-copy`), aparte de los datos: es de cada móvil, no se copia ni se restaura. Solo cuenta una copia terminada. Las hechas antes de esta versión no constan.

## A tener en cuenta
- «Pegar» usa `navigator.clipboard.readText`: iOS enseña su propio botón de confirmación. Hay que probarlo en el iPhone; si no se da permiso, se pega a mano en el cuadro.
- Se sugiere una categoría solo si sigue existiendo: el usuario puede haberla borrado o cambiado.
- Las categorías a la vista son la sugerida y las más usadas; el resto, en «Ver todas».

## Buscador comprobado con respuestas reales (2026-12-26)
Con siete búsquedas de lugares públicos, los pueblos salen los primeros y el tipo distingue pueblo de otro lugar. No encontró una cascada de Galicia por su nombre: para eso sigue haciendo falta el Plus Code.
