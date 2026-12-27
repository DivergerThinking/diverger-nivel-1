<!-- diverger:aplicacion -->
## La aplicación

Los contextos de la aplicación, de `spec/manifiesto.json`. Diverger regenera este bloque al diseñar y al aplicar un cambio: no se edita a mano.

- `equipos`, Equipos: módulo `src/equipos/`, contrato `spec/contextos/equipos/api.openapi.json`.
- `prestamos`, Préstamos: módulo `src/prestamos/`, contrato `spec/contextos/prestamos/api.openapi.json`.

## Cómo se cambia

- Una funcionalidad nueva o un cambio de alcance se propone con `/diverger-architect:change`, y se aplica con `/diverger-architect:apply` cuando su PR se integra. No se cambia el código sin ese delta: `spec/` y `backlog.json` dejarían de describir la aplicación.
- Un fallo se corrige con `/diverger-dev:fix`: primero un test que lo reproduce y después el arreglo, dentro de su contexto. Si la causa es un criterio de aceptación o un contrato de `spec/`, no se toca el código: va por `/diverger-architect:change`.
- Una issue del repositorio se empieza con `/diverger:issue <n>`, que la lleva por uno de los dos caminos.
<!-- /diverger:aplicacion -->
