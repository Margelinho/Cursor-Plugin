---
description: Crea o modifica un módulo de Odoo (cualquier versión) planificado por Claude y construido por Cursor
argument-hint: '[--model <modelo>] <qué necesitas en Odoo>'
allowed-tools: Read, Glob, Grep, Write, Bash(node:*), Bash(git:*), AskUserQuestion
---

Pedido: $ARGUMENTS

1. Carga la skill `odoo` y revisa el repo: dónde están los addons, módulos existentes relacionados y de cuáles depende.
2. **Detecta la versión de Odoo** como indica la skill (manifest, `release.py`, rama) y **la rama de trabajo** como indica `/puente:construir` (en Odoo.sh nunca la rama de producción). Si alguna no queda clara, pregunta una vez por las dos. Dilas en tu resumen y escríbelas en el pedido para Cursor.
3. Diseña la solución para esa versión: modelos y campos, herencias (`_inherit`), vistas XML, permisos, menús/acciones y datos. Muéstralo en pocas líneas.
4. Sigue el flujo de `/puente:construir` (pedido con la skill `pedidos-cursor`, confirmación, delegación con `--rama`, revisión), dividiendo en partes si hace falta: primero modelos y seguridad, luego vistas y menús.
5. En la revisión comprueba especialmente: `__manifest__.py` (dependencias, `data` en orden correcto, versión con la serie del repo), `ir.model.access.csv` para cada modelo nuevo, ids XML únicos, y que la sintaxis de vistas corresponda a la versión (`attrs` hasta 16, `invisible=` directo desde 17, `<list>` desde 18).
6. Para revisar sintaxis de Python usa `python -B -m py_compile <archivo>` (con `-B` no deja carpetas `__pycache__`), y pide lo mismo en el pedido.
7. Termina diciendo cómo probarlo: reiniciar el servidor y actualizar el módulo (`-u nombre_modulo`) o desde Aplicaciones.
