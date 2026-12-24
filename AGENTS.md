# Rincones: guía para continuar el proyecto

PWA personal para iPhone que guarda, organiza y filtra sitios interesantes. Un solo usuario, 0 € de coste, datos solo en el móvil.

## Antes de empezar
1. Lee `estado.md`: decisiones tomadas y punto exacto en que está el proyecto.
2. Lee `docs/plan.md`: fases, modelo de datos, comportamiento y pruebas.
3. Mira `docs/mockups/`: diseño aprobado. `Lista.dc.html` contiene las cuatro pantallas y su lógica; `ListaOscuro.dc.html`, los colores oscuros. Sirven como referencia de código fuente: no se ven bien abiertos directamente en el navegador.

## Cómo trabajar con el usuario
- Habla en español. La interfaz va en español y el código (nombres, comentarios y commits) en inglés.
- No tomes decisiones en silencio: si algo no está en `estado.md` o en el plan, pregunta y recomienda una opción.
- No añadas funciones que no se hayan pedido.
- No instales librerías fuera del plan sin preguntar. Consulta su documentación actual antes de usarlas.

## Reglas del código
- TypeScript estricto y comentarios JSDoc en las funciones exportadas.
- La lógica va en funciones puras en `src/domain/`, sin React ni base de datos.
- Todo código nuevo llega con sus pruebas en el mismo commit. Todo error corregido empieza por una prueba que lo reproduce.
- No se borra, omite ni rebaja una prueba para que pase. Si debe cambiar porque cambia el comportamiento, se le explica al usuario.

## Comandos
- `npm run dev`: abre la app en el ordenador.
- `npm run check`: todas las comprobaciones. Por separado: `typecheck`, `lint`, `test:unit`, `build`, y después `test:functional`, `test:accessibility`, `test:offline` y `test:speed`.
- `test:visual` solo funciona en GitHub; `docs/plan.md` explica cómo renovar las capturas.
- La primera vez: `npm ci` y `npx playwright install webkit chromium`.
- En Windows, si Vitest dice "failed to find the current suite", la carpeta está abierta como `c:\` en minúscula. Entra con `cd C:\...` y repite.

## Al terminar cada fase
1. Pasan todas las comprobaciones de `docs/plan.md`.
2. Se actualiza `estado.md`.
3. Commit y push a `main`, que publica la app. El usuario lo ha autorizado al acabar cada fase si pasan las pruebas.
4. Se le da al usuario la lista de comprobaciones del iPhone y se espera su resultado.

## Privacidad
El repositorio es público. No subas sitios reales, copias de seguridad, ubicaciones ni datos personales; en pruebas y ejemplos, solo datos inventados. Los commits usan el correo anónimo ya configurado en este repositorio; en otro ordenador hay que configurarlo antes del primer commit.
