---
description: Planifica una tarea y la delega a Cursor para que la construya; luego revisa el resultado
argument-hint: '[--model <modelo>] [--continuar <id>] [--ya] <qué quieres construir>'
allowed-tools: Read, Glob, Grep, Write, Bash(node:*), Bash(git:*), AskUserQuestion
---

Pedido de la persona:
$ARGUMENTS

Tú piensas, Cursor construye y tú revisas. Sigue estos pasos en orden.

1. **Entiende la tarea.** Lee solo los archivos necesarios del repo (y `AGENTS.md` si existe) para saber qué hay que tocar. Si falta algo que cambia el resultado, pregunta una sola vez.
2. **Escribe el pedido para Cursor** con la skill `pedidos-cursor`. Si la tarea es grande (más de ~5 pasos, ~10 archivos o 2 capas), divídela en partes y delega una a la vez, revisando entre cada parte.
3. **Confirma antes de enviar.** Si los argumentos no incluyen `--ya`, muestra el pedido completo y usa `AskUserQuestion` una vez con las opciones `Enviar a Cursor (Recomendado)`, `Cambiar algo` y `Cancelar`. Recuerda en una línea que Cursor aplicará los cambios directamente y que se guarda un respaldo.
4. **Guarda el pedido** con `Write` en `.puente/pedidos/<fecha>-<tema-corto>.md` (ruta relativa a la raíz del repo).
5. **Delega** con una sola llamada a Bash, con `timeout: 600000`, desde la raíz del repo:
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" construir --pedido ".puente/pedidos/<archivo>.md" [--model <modelo>] [--continuar <id>]
   ```
   Pasa `--model` y `--continuar` solo si la persona los dio. No los incluyas en el texto del pedido. No pases `--ya` al script.
6. **Revisa tú el resultado** con la skill `manejo-resultados`: lee el diff de los archivos que tocó Cursor (`git diff` y los archivos nuevos), comprueba los criterios de aceptación y ejecuta la verificación del pedido si es segura.
7. **Informa:** qué hizo Cursor, si cumple o no, problemas encontrados y el id de la tarea para `/puente:deshacer`. Si algo falla, propone un pedido de corrección (con `--continuar <id>`) pero no lo envíes sin preguntar.

Reglas:
- No escribas tú el código de la tarea: ese es el trabajo de Cursor. Solo puedes hacer arreglos de una o dos líneas si la persona te lo pide.
- Nunca hagas commit ni push.
- Si `puente.mjs` dice que falta cursor-agent o la sesión, indica `/puente:setup` y detente.
