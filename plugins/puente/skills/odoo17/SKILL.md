---
name: odoo17
description: Convenciones para crear o modificar módulos de Odoo 17 (manifest, modelos, vistas XML, seguridad, herencia). Usar al planificar o revisar cualquier cambio en un addon de Odoo.
---

# Módulos de Odoo 17

## Estructura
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

## `__manifest__.py`
- `'version': '17.0.1.0.0'`, `'license': 'LGPL-3'`, `'depends'` con todo lo que usa (`base`, `mail`, `account`, `sale`...).
- `'data'` en orden: seguridad (grupos → `ir.model.access.csv` → reglas) → datos → vistas → menús → reportes.
- Assets JS/CSS en `'assets': {'web.assets_backend': [...]}`.

## Modelos
- Nombre técnico `modulo.cosa` en `_name`; `_description` obligatorio.
- Heredar: `_inherit = 'res.partner'` (extender) o `_name` + `_inherit` (copiar).
- `fields.Many2one(..., ondelete='...')`, `compute=` con `@api.depends`, `store=True` solo si hace falta buscar/agrupar.
- Validaciones con `@api.constrains` y `ValidationError` de `odoo.exceptions`; textos con `_()`.
- `@api.model_create_multi` para `create(self, vals_list)`.
- Si usa chatter: `_inherit = ['mail.thread', 'mail.activity.mixin']` y `depends: ['mail']`.

## Vistas (cambios de Odoo 17)
- **No** usar `attrs` ni `states`: en 17 se escriben directo `invisible="state != 'draft'"`, `readonly="..."`, `required="..."`.
- Vista lista: `<tree>` (en 17 todavía es `tree`, no `list`).
- Herencia con `inherit_id` y `xpath expr="//field[@name='x']" position="after"`.
- IDs XML únicos y con prefijo del modelo: `view_mi_modelo_form`, `action_mi_modelo`, `menu_mi_modelo`.

## Seguridad
- Cada modelo nuevo (también TransientModel) necesita su línea en `ir.model.access.csv`:
  `access_mi_modelo_user,mi.modelo.user,model_mi_modelo,base.group_user,1,1,1,0`
- Sin esa línea el modelo no aparece y sale un warning en el log.

## Probar
- Reiniciar el servidor y actualizar: `odoo-bin -u mi_modulo -d base_de_datos` (o en Odoo.sh, hacer push a la rama de staging/desarrollo).
- Revisar el log por errores de XML (`ParseError`) o de acceso.
- No probar contra la base de producción.
