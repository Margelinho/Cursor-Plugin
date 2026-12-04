---
description: Revisión adversarial con Cursor que cuestiona el enfoque, los supuestos y dónde puede fallar
argument-hint: '[--tarea <id>] [--base <rama>] [--model <modelo>] [enfoque en texto libre]'
allowed-tools: Read, Bash(node:*), Bash(git:*), AskUserQuestion
---

Separa las opciones (`--tarea`, `--base`, `--model`) del texto libre de los argumentos: `$ARGUMENTS`. El texto libre es el enfoque.

Ejecuta desde la raíz del repo, con `timeout: 600000`:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/puente.mjs" revisar --cuestionar [opciones] [--enfoque "<texto libre>"]
```

Muestra el resultado tal como viene. Después, DETENTE: no cambies archivos. Pregunta qué puntos quiere atender la persona. Puedes añadir tu opinión aparte ("Mi opinión:"), sin suavizar las críticas de Cursor.
