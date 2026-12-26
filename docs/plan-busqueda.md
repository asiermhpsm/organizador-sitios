# Plan: búsqueda por nombre

Estado: programado el 2026-12-23. Aprobado por el usuario en el iPhone el 2026-12-24.

Desde el 2026-12-26, en los sitios se busca antes de rellenar el formulario, y todas las búsquedas usan el mismo cuadro (`docs/plan-anadir.md`). El servicio y lo que se le envía no cambian.

## Objetivo
Encontrar la ubicación de un sitio escribiendo su nombre, sin copiar coordenadas desde Google Maps.

## Servicio: Photon
Buscador gratuito sobre datos de OpenStreetMap, en `https://photon.komoot.io/api/`. No pide clave ni cuenta. Comprobado el 2026-12-22:

- Acepta llamadas desde la web de la app y responde en unas 3 décimas.
- Su servidor público es para búsquedas "muy ocasionales", puede frenar el uso intensivo y no garantiza estar disponible ([condiciones](https://github.com/komoot/photon#demo-server)).
- No admite español como idioma, pero `lang=default` devuelve los nombres locales ("Museo del Prado").
- Encuentra direcciones con número. No encuentra un sitio si su nombre en OpenStreetMap es muy distinto: "Casa Botín" falla y "Botín" funciona.
- Con nombres comunes ("Rastro") hace falta una zona o añadir la ciudad para que salgan los cercanos. Basta una zona redondeada a un decimal, unos 10 km.
- No se ha encontrado qué hace con los datos de las búsquedas.

Nominatim, la alternativa oficial de OpenStreetMap, sirve de recambio si Photon deja de funcionar. Prohíbe buscar mientras se escribe.

## Comportamiento
- En "Ubicación" del formulario hay un botón "Buscar por nombre". Abre una pantalla con un cuadro de búsqueda, ya relleno con el nombre del sitio.
- Solo busca al pulsar "Buscar" o Intro, nunca mientras se escribe: respeta el uso ocasional y envía menos datos.
- Muestra hasta 10 resultados con nombre, dirección, ciudad y distancia si se conoce la ubicación. No se filtran calles ni plazas, porque también pueden ser sitios.
- Al elegir uno se vuelve al formulario con las coordenadas puestas y un texto con el nombre y la dirección elegidos. El resto de lo escrito se conserva, y el nombre se rellena solo si estaba vacío.
- Mensajes distintos para: sin resultados (propone añadir la ciudad), sin conexión y servicio que no responde en 10 segundos. Pegar coordenadas y usar la ubicación actual siguen funcionando siempre.
- Al pie: "Resultados de OpenStreetMap", con enlace a su licencia.
- No cambia el formato de la base de datos ni el de las copias.

## Privacidad
- Se envía: el texto buscado y, si se conoce la ubicación, la zona redondeada a unos 10 km. Como en cualquier web, el servicio también ve la dirección IP y la dirección de la app.
- No se envía: la lista de sitios, las notas, las etiquetas ni la posición exacta.

## Código
- `src/domain/geocoding.ts`: forma la dirección de la consulta y convierte la respuesta, descartando lo que no sea válido.
- `src/platform/geocoder.ts`: única parte que llama al servicio, para poder cambiarlo.
- `src/ui/PlaceSearchScreen.tsx`: pantalla de búsqueda.

## Pruebas
Ninguna prueba llama al servicio real: las respuestas se simulan con sitios inventados.

| Tipo | Qué comprueba |
|---|---|
| Unitarias | Dirección de la consulta, redondeo de la zona, resultados sin nombre, sin calle o con datos erróneos |
| Propiedades | Ninguna respuesta, por rara que sea, rompe la app; la zona enviada nunca es la posición exacta |
| Pantallas | Buscar, elegir, cancelar, cada mensaje, y que una respuesta tardía no pisa una búsqueda posterior |
| Funcionales | Recorrido completo hasta guardar; no hay llamadas antes de pulsar "Buscar"; se envía exactamente lo descrito en "Privacidad" |
| Sin conexión | Aviso claro, y el sitio se puede guardar igualmente |
| Accesibilidad y visuales | Pantalla con resultados y sin ellos, en claro y oscuro |

En el iPhone: buscar cinco sitios conocidos, y repetir en modo avión.

## Decidido por el usuario
1. Se envía la zona redondeada a unos 10 km.
2. Al elegir un resultado se conserva el nombre escrito. Si está vacío, se rellena con el del resultado.
