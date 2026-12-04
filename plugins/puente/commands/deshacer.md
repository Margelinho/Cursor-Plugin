---
description: Devuelve los archivos que tocó una tarea de Cursor a como estaban antes
argument-hint: '<id de la tarea>'
allowed-tools: Read, Bash(node:*), Bash(git:*), AskUserQuestion
---

Tarea a deshacer: $ARGUMENTS

1. Si no hay id, ejecuta `node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" historial` y pregunta cuál.
2. Lee `.puente/tareas/<id>.md` y muestra qué archivos se van a restaurar (los archivos nuevos se borran). Avisa que también se pierden los cambios hechos a mano en esos archivos después de la tarea.
3. Pide confirmación con `AskUserQuestion` (`Deshacer` / `Cancelar`).
4. Si confirma:
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" deshacer <id>
   ```
