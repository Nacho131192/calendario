# Calendario y gastos — diseño

Fecha: 12 de diciembre de 2026

## Para qué es

Una app personal, solo para Nacho, que junta en un sitio **un calendario propio con avisos** y **el control de gastos e ingresos del mes**. Se usa sobre todo en el iPhone (16 Pro Max) y, de forma secundaria, desde el ordenador.

Éxito: apuntar algo (evento o gasto) en pocos segundos, que los avisos lleguen siempre y ver de un vistazo cuánto queda del mes y en qué se va el dinero.

## Qué hace

### Pantalla «Hoy» (inicio)
- Eventos de hoy y de los 2 o 3 días siguientes.
- Saldo del mes: ingresos, gastos y lo que queda.
- Botones «Nuevo evento» y «Nuevo movimiento».

### Calendario
- Vista mensual y vista semanal (semana actual, deslizando a la siguiente).
- Evento: título, fecha, hora o «todo el día», categoría con color, nota, repetición (semanal, mensual, anual).
- Avisos: atajos (a la hora, 15 min, 1 h, 1 día antes) y uno personalizado (cualquier cantidad de minutos, horas o días antes). Varios avisos por evento.

### Movimientos
- Gasto o ingreso, importe, fecha, categoría y nota libre («qué fue exactamente»).
- Categorías de partida editables: vivienda, comida, transporte, vehículos, ocio, suscripciones, seguros, préstamos, suministros, extra, nómina, otros ingresos.

### Fijos
- Gastos o ingresos que se repiten solos: alquiler/hipoteca, nómina, seguros, suscripciones, préstamos, luz, agua…
- Frecuencia: mensual, bimestral, trimestral o anual. El día de cobro lo elige Nacho.
- Importe opcional: puede quedar vacío y rellenarse al confirmar (luz, agua, seguros anuales).
- Al llegar el día aparecen como «previstos» en el calendario y en «Hoy», con aviso previo. Se confirman con un toque, ajustando el importe si cambia.
- Préstamos: fecha de fin o número de cuotas restantes. Se ve cuántas cuotas quedan y la suma pendiente (cuota × cuotas; no es el capital pendiente real del banco).
- Datos iniciales: seguro anual de coche, moto y autocaravana (sin importe); luz y agua mensuales de importe variable; hipoteca con unas 228 cuotas restantes.

### Resumen mensual
- Ingresos, gastos y saldo del mes.
- Gasto por categoría en un gráfico dibujado a mano (SVG).
- Comparación con el mes anterior.

## Fuera de alcance (por ahora)
Límites de presupuesto (se dejará preparado), conexión con el banco, varias cuentas o monedas, compartir con otras personas, integración con el Calendario de iOS.

## Aspecto
Estilo **Salvia** (elegido en la maqueta): fondo verde salvia `#ECEFE7`, tinta verde bosque `#1E3328`, acento albaricoque `#EFA673`, tarjetas blancas muy redondeadas, Fraunces para títulos y Manrope para texto. Iconos dibujados a mano en SVG.

## Cómo se construye

Enfoques considerados:
- **Aplicación web instalable (PWA) + Cloudflare** — elegido. Gratis, sin caducidad, avisos push reales en iPhone (iOS 16.4+ con la app añadida a la pantalla de inicio), sincroniza con el ordenador, sin pausas por inactividad.
- PWA + Supabase — descartado: el plan gratuito se pausa tras ~7 días sin uso y los avisos dejarían de llegar.
- App nativa iOS — descartada: o caduca cada 7 días o cuesta 99 USD/año, y exige compilar en macOS.
- PWA sin servidor — descartada: sin avisos con la app cerrada ni sincronización.

Piezas:
- **Web**: HTML, CSS y JavaScript sin paso de compilación (módulos ES), alojada en GitHub Pages desde este repositorio (público: el código no contiene datos ni claves).
- **Datos en el teléfono**: guardados en el navegador; la app funciona sin conexión.
- **Servidor** (fase posterior): Cloudflare Worker + base de datos D1 para sincronizar y una tarea programada cada pocos minutos que envía las notificaciones push. Acceso protegido con una clave propia que solo conoce Nacho.

## Pantallas elegidas en la maqueta
- Calendario: «eventos escritos en el mes» (cada día muestra los títulos), más vista semanal por días.
- Movimientos: fijos por confirmar arriba y lista por días debajo; los fijos se gestionan desde el botón «Fijos».

## Fases
1. Hecha. Esqueleto instalable con el estilo Salvia, pantalla «Hoy» y formularios de evento y movimiento.
2. Hecha. Servidor en Cloudflare: sincronización y avisos push (adelantada a petición de Nacho).
3. Hecha. Calendario mensual y semanal, movimientos, fijos (crear, editar, confirmar, «sin cargo este mes», cuotas restantes) y editar o borrar cualquier elemento.
4. Hecha. Resumen: gasto por categoría con barras comparadas con el mes anterior y evolución de seis meses.

## Periodos de dinero (de nómina a nómina)
El saldo de «Hoy», Movimientos y Resumen no usan meses de calendario: cada ingreso de la categoría «Nómina» abre un periodo que dura hasta el día antes de la siguiente nómina. El periodo lleva el nombre del mes que cubre (si se cobra después del día 15, el del mes siguiente). Un ingreso de nómina marcado como «Paga extra» suma al periodo actual sin abrir otro. La nómina es además un fijo de ingreso (el 27 de cada mes) que se confirma ajustando la cantidad y la fecha. Antes de la primera nómina apuntada se usan meses de calendario.

## Total en la cuenta
Encima del recuadro del periodo, «En tu cuenta» muestra el dinero total: el saldo que Nacho indica de su banco más los ingresos y menos los gastos apuntados después (sin contar los de fecha futura). «Ajustar» vuelve a cuadrarlo con el banco. Se sincroniza como elemento de ajustes.

## Añadidos tras el uso diario
- **Previsión hasta la próxima nómina** en Hoy: lo que quedará si no se gasta nada más, descontando los fijos pendientes hasta el día del cobro.
- **Apuntar más rápido**: la nota se autocompleta con las ya usadas y pone su categoría; botones con las 4 categorías más usadas en 90 días; el cursor empieza en el importe.
- **Límites por categoría** orientativos y por periodo (Resumen → Límites): marca en la barra, cartel en Hoy desde el 80 % y aviso al guardar el gasto que cruza el 80 % o el 100 %.
- **Buscador** de movimientos de cualquier fecha (por nota, categoría o importe, sin importar acentos).
- **Cartel de fijos sin completar** en Hoy, con «Recordar en una semana».
- **Resumen semanal** por notificación el domingo a las 21:00.
