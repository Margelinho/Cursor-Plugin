---
description: Crea o modifica un módulo de Odoo 17 planificado por Claude y construido por Cursor
argument-hint: '[--model <modelo>] <qué necesitas en Odoo>'
allowed-tools: Read, Glob, Grep, Write, Bash(node:*), Bash(git:*), AskUserQuestion
---

Pedido: $ARGUMENTS

1. Carga la skill `odoo17` y revisa el repo: dónde están los addons, módulos existentes relacionados y de cuáles depende.
2. Diseña la solución: modelos y campos, herencias (`_inherit`), vistas XML, permisos, menús/acciones y datos. Muéstralo en pocas líneas.
3. Sigue el flujo de `/puente:construir` (pedido con la skill `pedidos-cursor`, confirmación, delegación, revisión), dividiendo en partes si hace falta: primero modelos y seguridad, luego vistas y menús.
4. En la revisión comprueba especialmente: `__manifest__.py` (dependencias, `data` en orden correcto, versión `17.0.x.y.z`), `ir.model.access.csv` para cada modelo nuevo, ids XML únicos, y que no se use sintaxis antigua (`attrs`/`states` en vistas de Odoo 17).
5. Termina diciendo cómo probarlo: reiniciar el servidor y actualizar el módulo (`-u nombre_modulo`) o desde Aplicaciones.
