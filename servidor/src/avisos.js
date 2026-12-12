// Cálculo de qué avisos tocan ahora, en hora de Madrid.

export const ZONA = 'Europe/Madrid';
const HORA_TODO_EL_DIA = '09:00';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const formato = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

// Instante -> partes de la fecha en Madrid
export function partesMadrid(instante) {
  const p = Object.fromEntries(formato.formatToParts(instante).map((x) => [x.type, x.value]));
  return { a: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute };
}

// Fecha y hora de Madrid -> instante (milisegundos)
export function instanteMadrid(a, m, d, h, min) {
  const deseado = Date.UTC(a, m - 1, d, h, min);
  let t = deseado;
  for (let i = 0; i < 3; i++) {
    const p = partesMadrid(new Date(t));
    t += deseado - Date.UTC(p.a, p.m - 1, p.d, p.h, p.min);
  }
  return t;
}

const clave = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Misma regla que la app: ¿ocurre el evento ese día?
export function ocurreEl(evento, a, m, d) {
  const [ai, mi, di] = evento.fecha.split('-').map(Number);
  const dia = Date.UTC(a, m - 1, d);
  const inicio = Date.UTC(ai, mi - 1, di);
  if (dia < inicio) return false;
  switch (evento.repeticion) {
    case 'semanal': return new Date(dia).getUTCDay() === new Date(inicio).getUTCDay();
    case 'mensual': {
      const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
      return d === Math.min(di, ultimo);
    }
    case 'anual': return m === mi && d === di;
    default: return dia === inicio;
  }
}

/**
 * Avisos cuyo momento cae en (ahora - ventana, ahora].
 * Devuelve [{ clave, evento, fecha, minutos, momento }].
 */
export function avisosPendientes(eventos, ahora, ventanaMin = 10) {
  const ventana = ventanaMin * 60000;
  const salida = [];
  for (const evento of eventos) {
    for (const minutos of evento.avisos ?? []) {
      const fechas = new Set();
      for (const t of [ahora + minutos * 60000, ahora - ventana + minutos * 60000]) {
        const p = partesMadrid(new Date(t));
        fechas.add(clave(p.a, p.m, p.d));
      }
      for (const fecha of fechas) {
        const [a, m, d] = fecha.split('-').map(Number);
        if (!ocurreEl(evento, a, m, d)) continue;
        const [h, min] = (evento.hora ?? HORA_TODO_EL_DIA).split(':').map(Number);
        const momento = instanteMadrid(a, m, d, h, min);
        const disparo = momento - minutos * 60000;
        if (disparo <= ahora && disparo > ahora - ventana) {
          salida.push({ clave: `${evento.id}|${fecha}|${minutos}`, evento, fecha, minutos, momento });
        }
      }
    }
  }
  return salida;
}

// Texto de la notificación
export function textoAviso({ evento, fecha, minutos }, ahora) {
  const hoy = partesMadrid(new Date(ahora));
  const manana = partesMadrid(new Date(instanteMadrid(hoy.a, hoy.m, hoy.d, 12, 0) + 86400000));
  const [a, m, d] = fecha.split('-').map(Number);
  let cuando;
  if (fecha === clave(hoy.a, hoy.m, hoy.d)) cuando = minutos === 0 ? 'Ahora' : 'Hoy';
  else if (fecha === clave(manana.a, manana.m, manana.d)) cuando = 'Mañana';
  else cuando = `El ${d} de ${MESES[m - 1]}${a !== hoy.a ? ` de ${a}` : ''}`;
  const hora = evento.hora ? `a las ${evento.hora}` : 'todo el día';
  return { titulo: evento.titulo, cuerpo: `${cuando} ${hora}`, etiqueta: `${evento.id}|${fecha}` };
}
