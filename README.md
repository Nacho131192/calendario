# Calendario y gastos

App personal de calendario con avisos y control de gastos e ingresos mensuales. Es una aplicación web instalable (PWA) pensada para iPhone.

El diseño completo está en [docs/diseno.md](docs/diseno.md).

## Instalarla en el iPhone

1. Abre el enlace de GitHub Pages en **Safari**.
2. Pulsa el botón de compartir y elige **«Añadir a pantalla de inicio»**.
3. Ábrela siempre desde ese icono: así funciona a pantalla completa, sin conexión y, más adelante, con avisos.

## Estructura

- `index.html`: la página y los formularios.
- `css/estilos.css`: el estilo «Salvia».
- `js/app.js`: pantallas y navegación.
- `js/datos.js`: datos guardados en el teléfono.
- `js/fechas.js`: fechas, repeticiones e importes.
- `sw.js`: funcionamiento sin conexión. Cambia `VERSION` al publicar cambios.

## Probarla en el ordenador

```bash
py -m http.server 8000
```

Y abre http://localhost:8000.
