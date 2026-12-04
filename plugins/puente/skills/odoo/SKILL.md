---
name: odoo
description: Convenciones para crear o modificar módulos de Odoo de cualquier versión (14 a 19): detectar la versión del repo, manifest, modelos, vistas XML, seguridad y herencia. Usar al planificar o revisar cualquier cambio en un addon de Odoo.
---

# Módulos de Odoo (cualquier versión)

## 1. Detecta la versión antes de planificar
No supongas la versión: cada proyecto puede usar una distinta. Búscala en este orden:
1. `'version'` en el `__manifest__.py` de los módulos del repo: los dos primeros números son la serie (`16.0.1.2.0` es Odoo 16).
2. `odoo/release.py` (`version_info`) si el código de Odoo está en el repo, o el `Dockerfile`, `requirements.txt` u `odoo.conf`.
3. El nombre de la rama (`16.0`, `17.0-desarrollo`) o la configuración de Odoo.sh.
4. Si nada lo deja claro, pregunta una vez.

La rama también importa: en Odoo.sh cada rama es un entorno (producción, staging, desarrollo). Nunca construyas en la rama de producción; si no sabes cuál es la de trabajo, pregunta.

Escribe la versión detectada en el pedido para Cursor (por ejemplo: "Odoo 16: usar `attrs` en las vistas"), porque Cursor no la deduce solo. Si el código existente del repo hace las cosas de una forma, sigue esa forma.

## 2. Diferencias que más importan por versión

| Tema | 14 – 16 | 17 | 18 | 19 |
|---|---|---|---|---|
| Visibilidad en vistas | `attrs="{'invisible': [('state','!=','draft')]}"` y `states=` | Directo: `invisible="state != 'draft'"`, `readonly=`, `required=` (`attrs`/`states` ya no sirven) | Igual que 17 | Igual que 17 |
| Vista lista | `<tree>` | `<tree>` | `<list>` (y `view_mode` con `list`) | `<list>` |
| Chatter en el form | `<div class="oe_chatter">` con `message_follower_ids`, `message_ids` | Igual que 16 | `<chatter/>` | `<chatter/>` |
| Nombre mostrado | `name_get()` | `_compute_display_name` (`name_get` obsoleto) | `_compute_display_name` | `_compute_display_name` |
| Assets JS/CSS | 14: plantilla XML que hereda `web.assets_backend`. 15–16: clave `'assets'` del manifest | `'assets'` | `'assets'` | `'assets'` |
| Restricciones SQL | `_sql_constraints` | `_sql_constraints` | `_sql_constraints` | `models.Constraint(...)` |

Si una diferencia no está en la tabla y tienes dudas, busca un ejemplo en el código de Odoo de esa versión o en otro módulo del repo antes de decidir.

## 3. Lo que no cambia entre versiones

### Estructura
```
mi_modulo/
├── __init__.py            # from . import models (y controllers, wizard si hay)
├── __manifest__.py
├── models/__init__.py, mi_modelo.py
├── views/mi_modelo_views.xml, menus.xml
├── security/ir.model.access.csv (y security.xml si hay grupos/reglas)
├── data/ (secuencias, datos por defecto)
├── wizard/ (TransientModel)
├── report/ , static/ , i18n/es_419.po
```

### `__manifest__.py`
- `'version': '<serie>.1.0.0'` con la serie del repo (ej. `16.0.1.0.0`), `'license': 'LGPL-3'`, `'depends'` con todo lo que usa.
- `'data'` en orden: seguridad (grupos, `ir.model.access.csv`, reglas), datos, vistas, menús, reportes.

### Modelos
- `_name = 'modulo.cosa'` y `_description` obligatorio.
- Heredar: `_inherit = 'res.partner'` (extender) o `_name` + `_inherit` (copiar).
- `compute=` con `@api.depends`; `store=True` solo si hace falta buscar o agrupar.
- Validaciones con `@api.constrains` y `ValidationError` de `odoo.exceptions`; textos con `_()`.
- `@api.model_create_multi` para `create(self, vals_list)`.
- Chatter: `_inherit = ['mail.thread', 'mail.activity.mixin']` y `'mail'` en `depends`.

### Vistas
- Herencia con `inherit_id` y `xpath expr="//field[@name='x']" position="after"`.
- IDs XML únicos y con prefijo del modelo: `view_mi_modelo_form`, `action_mi_modelo`, `menu_mi_modelo`.

### Seguridad
- Cada modelo nuevo (también TransientModel) necesita su línea en `ir.model.access.csv`:
  `access_mi_modelo_user,mi.modelo.user,model_mi_modelo,base.group_user,1,1,1,0`

## 4. Probar
- Revisar sintaxis sin dejar basura: `python -B -m py_compile models/mi_modelo.py` (el `-B` evita las carpetas `__pycache__`).
- Reiniciar el servidor y actualizar: `odoo-bin -u mi_modulo -d base_de_datos`, o en Odoo.sh hacer push a una rama de desarrollo o staging.
- Revisar el log por errores de XML (`ParseError`) o de acceso.
- No probar contra la base de producción.
