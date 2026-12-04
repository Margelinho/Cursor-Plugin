# puente

**Claude piensa, Cursor construye, Claude revisa.**

Plugin de Claude Code que delega tareas de código al agente de Cursor (`cursor-agent`). Claude entiende la tarea y escribe un pedido preciso. Cursor lo construye. Después Claude revisa el diff. Antes de cada tarea se guarda un respaldo, así que cualquier tarea se puede deshacer.

## Requisitos

- Claude Code
- Node.js 18 o superior y git
- El CLI de Cursor (`cursor-agent`) con la sesión iniciada

## Instalación (Windows, PowerShell)

1. Instala el CLI de Cursor e inicia sesión. Abre una terminal nueva después de instalarlo.
   ```powershell
   irm 'https://cursor.com/install?win32=true' | iex
   cursor-agent login
   ```
2. Descomprime `puente` donde quieras, por ejemplo en `C:\Users\<tú>\plugins\puente`. También puedes clonarlo desde tu GitHub.
3. En Claude Code:
   ```
   /plugin marketplace add C:\Users\<tú>\plugins\puente
   /plugin install puente@margelinho
   ```
   Reinicia Claude Code si te lo pide.
4. Abre Claude Code en la carpeta de tu proyecto, que debe ser un repo git, y ejecuta:
   ```
   /puente:setup --init
   ```
   Esto revisa que todo esté instalado y crea `AGENTS.md` (las reglas del proyecto para Cursor) y `.puente/config.json`.

## Comandos

| Comando | Para qué |
|---|---|
| `/puente:construir <tarea>` | Claude planifica y escribe el pedido, te lo muestra, Cursor lo construye y Claude revisa |
| `/puente:odoo <necesidad>` | Igual que construir, pero para módulos de Odoo: detecta la versión del repo (14 a 19) y aplica sus reglas |
| `/puente:revisar` | Cursor revisa los cambios en modo de solo lectura (`--tarea <id>`, `--base main`, `--enfoque "..."`) |
| `/puente:cuestionar [enfoque]` | Revisión adversarial: cuestiona el enfoque, los supuestos y dónde puede fallar |
| `/puente:preguntar <duda>` | Segunda opinión de Cursor, sin tocar archivos |
| `/puente:cuenta` | Con qué cuenta de GitHub, email y llave SSH trabaja el repo |
| `/puente:historial` | Las últimas tareas delegadas |
| `/puente:deshacer <id>` | Devuelve los archivos que tocó una tarea a como estaban antes |
| `/puente:modelo [modelo]` | Muestra o cambia el modelo por defecto (`/puente:modelo revision gpt` para las revisiones) |
| `/puente:setup [--init] [--modelos]` | Revisa el entorno y lista los modelos de tu cuenta |

### Opciones comunes

- `--model <modelo>`: el modelo de Cursor para esa tarea. Atajos: `auto`, `composer`, `rapido`, `sonnet`, `opus`, `gpt`, `gemini`, `grok`. Cualquier otro id se pasa tal cual.
- `--continuar <id>`: sigue en la misma sesión de Cursor de una tarea anterior, para pedir ajustes.
- `--ya`: en `construir`, envía la tarea sin pedirte confirmación.

## Modelo por defecto

Se busca en este orden:

1. `--model` en el comando.
2. `.puente/config.json` del proyecto (`modelo` y `modeloRevision`).
3. La variable de entorno `PUENTE_MODELO`.
4. `grok-4.7-high-fast` (Grok 4.7 High Fast, requiere plan de pago de Cursor). Con el plan gratis usa `/puente:modelo auto`.

Si Cursor responde que el modelo no existe o no está en tu plan, puente te dice cómo verlos (`/puente:setup --modelos`) y cambiarlo.

## Rama de trabajo

Antes de delegar, Claude revisa en qué rama estás y le dice a Cursor en cuál trabajar. Si no está claro, te pregunta. El script se detiene si el repo no está en la rama acordada.

Para bloquear ramas donde nunca se debe construir, agrégalas en `.puente/config.json`:

```json
"ramasProhibidas": ["PROD", "main"]
```

## Seguridad

- En modo automático, Cursor aplica los cambios sin preguntar en cada paso, porque usa `--force`. Por eso:
  - Claude te muestra el pedido antes de enviarlo.
  - Antes de cada tarea se guarda un respaldo en `refs/puente/<id>`. No toca tu historial ni tus commits.
  - Claude revisa el diff real.
  - Con `/puente:deshacer <id>` vuelves atrás.
- Las revisiones y consultas son de solo lectura (`--mode ask`, sin `--force`). Si algún archivo cambia durante una de ellas, el plugin te avisa.
- Usa `--trust`, que el modo automático de Cursor necesita. Úsalo solo en repos tuyos.
- El plugin nunca hace commit ni push.
- `.puente/` se agrega a `.git/info/exclude`, así que no se sube al repo.

## Archivos que crea en tu proyecto

- `AGENTS.md`: reglas fijas del proyecto. Las leen Cursor y Claude. Este sí conviene subirlo.
- `.puente/config.json`: el modelo por defecto del proyecto y las ramas prohibidas.
- `.puente/pedidos/`: los pedidos que se enviaron.
- `.puente/tareas/<id>.md`: el registro de cada tarea, con pedido, modelo, sesión, archivos, respuesta y respaldo.

## Créditos

Ver `NOTICE`. La búsqueda de `cursor-agent` en Windows está adaptada de freema/cursor-plugin-cc (MIT). Las ideas de diseño vienen de openai/codex-plugin-cc.
