---
description: Planifica una tarea y la delega a Cursor para que la construya; luego revisa el resultado
argument-hint: '[--model <modelo>] [--continuar <id>] [--ya] <qué quieres construir>'
allowed-tools: Read, Glob, Grep, Write, Bash(node:*), Bash(git:*), AskUserQuestion
---

Pedido de la persona:
$ARGUMENTS

Tú piensas, Cursor construye y tú revisas. Sigue estos pasos en orden.

1. **Entiende la tarea.** Lee solo los archivos necesarios del repo (y `AGENTS.md` si existe) para saber qué hay que tocar. Identifica el tipo de proyecto, el lenguaje y las versiones, y ponlos en el pedido. Si es un módulo de Odoo (hay `__manifest__.py`), carga la skill `odoo` y detecta su versión. Si el repo no tiene `AGENTS.md`, menciónalo una vez y sugiere `/puente:setup --init` al final; no bloquees la tarea por eso.
2. **Define la rama de trabajo.** Mira la rama actual con `git branch --show-current` y las ramas con `git branch -a`.
   - Si la persona, `AGENTS.md` o la conversación dicen en qué rama trabajar, usa esa.
   - Si no está claro, pregunta en qué rama hacer los cambios. Pregunta siempre si la rama actual parece de producción o principal (`main`, `master`, `PROD`, `produccion`, `production`, `live`) o si no hay rama (HEAD suelto).
   - Si la rama correcta no es la actual, no cambies de rama tú: dile a la persona que lo haga (o pide permiso), porque puede tener cambios sin guardar.
   Junta en una sola pregunta esto y cualquier otra duda que cambie el resultado.
3. **Escribe el pedido para Cursor** con la skill `pedidos-cursor`, incluyendo la rama. Si la tarea es grande (más de ~5 pasos, ~10 archivos o 2 capas), divídela en partes y delega una a la vez, revisando entre cada parte.
4. **Confirma antes de enviar.** Si los argumentos no incluyen `--ya`, muestra el pedido completo y usa `AskUserQuestion` una vez con las opciones `Enviar a Cursor (Recomendado)`, `Cambiar algo` y `Cancelar`. Recuerda en una línea la rama, que Cursor aplicará los cambios directamente y que se guarda un respaldo.
5. **Guarda el pedido** con `Write` en `.puente/pedidos/<fecha>-<tema-corto>.md` (ruta relativa a la raíz del repo).
6. **Delega** con una sola llamada a Bash, con `timeout: 600000`, desde la raíz del repo:
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" construir --pedido ".puente/pedidos/<archivo>.md" --rama "<rama>" [--model <modelo>] [--continuar <id>]
   ```
   Pasa siempre `--rama` con la rama acordada: el script se detiene si el repo está en otra rama o en una de `ramasProhibidas`. Pasa `--model` y `--continuar` solo si la persona los dio. No los incluyas en el texto del pedido. No pases `--ya` al script.
7. **Revisa tú el resultado** con la skill `manejo-resultados`: lee el diff de los archivos que tocó Cursor (`git diff` y los archivos nuevos), comprueba los criterios de aceptación y ejecuta la verificación del pedido si es segura.
8. **Informa:** qué hizo Cursor, en qué rama, si cumple o no, problemas encontrados y el id de la tarea para `/puente:deshacer`. Si algo falla, propone un pedido de corrección (con `--continuar <id>`) pero no lo envíes sin preguntar.

Reglas:
- No escribas tú el código de la tarea: ese es el trabajo de Cursor. Solo puedes hacer arreglos de una o dos líneas si la persona te lo pide.
- Nunca hagas commit ni push.
- Si `puente.mjs` dice que falta cursor-agent o la sesión, indica `/puente:setup` y detente.
- Si falla por el modelo, muestra la pista que da el script (ver ids con `/puente:setup --modelos`, cambiar con `/puente:modelo <id>`, o `auto` en el plan gratis). No reintentes con otro modelo sin preguntar.
