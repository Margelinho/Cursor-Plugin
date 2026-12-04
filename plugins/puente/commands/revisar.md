---
description: Pide a Cursor una revisión de solo lectura de los cambios (sin commit, de una tarea o de la rama)
argument-hint: '[--tarea <id>] [--base <rama>] [--model <modelo>] [--enfoque "texto"]'
allowed-tools: Read, Bash(node:*), Bash(git:*), AskUserQuestion
---

Ejecuta desde la raíz del repo, con `timeout: 600000`:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" revisar $ARGUMENTS
```

Muestra el resultado tal como viene, con los hallazgos ordenados por severidad.

Después, DETENTE. No cambies ningún archivo ni arregles nada por tu cuenta, aunque el arreglo sea obvio. Pregunta a la persona cuáles hallazgos quiere corregir. Si elige alguno, puedes proponer un pedido de corrección para `/puente:construir`.

Si quieres dar tu opinión, sepárala claramente ("Mi opinión:") y di si estás de acuerdo o no con cada hallazgo importante.
