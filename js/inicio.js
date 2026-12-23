const rolInicio = localStorage.getItem('aspv_rol');
const nombreInicio = localStorage.getItem('aspv_nombre') || 'Usuario';
const idInicio = localStorage.getItem('aspv_id');
const correoInicio = (localStorage.getItem('aspv_correo') || '').trim().toLowerCase();
const esAjustadorSecundarioInicio = ['1', 'true'].includes((localStorage.getItem('aspv_es_ajustador') || '').toLowerCase());

if (!rolInicio) {
    window.location.href = 'login.html';
}

function aplicarPreferenciasInicio() {
    if (localStorage.getItem('aspv_tema') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
    const textoGuardado = localStorage.getItem('aspv_texto');
    if (textoGuardado) document.documentElement.setAttribute('data-text', textoGuardado);

    const escalas = [90, 100, 110, 120, 135, 150];
    const escalaGuardada = Number(localStorage.getItem('aspv_font_scale') || 100);
    const indiceGuardado = escalas.indexOf(escalaGuardada);
    aplicarEscalaTexto(indiceGuardado >= 0 ? indiceGuardado : 1);
}

function cambiarTema(tema) {
    if (tema === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('aspv_tema', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('aspv_tema', 'light');
    }
}

function aplicarEscalaTexto(indice) {
    const escalas = [90, 100, 110, 120, 135, 150];
    const idx = Math.max(0, Math.min(escalas.length - 1, Number(indice) || 0));
    const porcentaje = escalas[idx];
    document.documentElement.style.fontSize = `${(16 * porcentaje) / 100}px`;
    localStorage.setItem('aspv_font_scale', String(porcentaje));
    const etiqueta = document.getElementById('valorEscalaTexto');
    const slider = document.getElementById('sliderTamanoTexto');
    if (etiqueta) etiqueta.textContent = `${porcentaje}%`;
    if (slider) slider.value = String(idx);
}

function cerrarSesion() {
    localStorage.clear();
    window.location.href = 'login.html';
}

function nombreNormalizado(valor) {
    return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
}

function construirModulosPermitidos() {
    const nombreNorm = nombreNormalizado(nombreInicio);
    const esAdmin = rolInicio === 'SuperAdmin' || rolInicio === 'Admin';
    const esAnalista = rolInicio === 'Analista';
    const esPagos = rolInicio === 'Analista de Pagos';
    const esAjustador = rolInicio === 'Ajustador';
    const puedeMostrarAjustador = esAjustador || ((esAdmin || esAnalista || esPagos) && esAjustadorSecundarioInicio);
    const accesoCobranza = rolInicio === 'SuperAdmin' || esPagos || nombreNorm.includes('ELENA') || nombreNorm.includes('LLERGOS');
    const accesoRastreo = rolInicio === 'SuperAdmin' ||
        correoInicio === 'kevinarmando.nah@aspv.com.mx' ||
        correoInicio === 'josellergos.tejero@aspv.com.mx' ||
        (nombreNorm.includes('KEVIN') && nombreNorm.includes('NAH')) ||
        nombreNorm.includes('LLERGOS');

    const modulos = [
        { id: 'analisis', href: 'resumen.html', titulo: 'Panel de Análisis', descripcion: 'Revisa expedientes, documentación y cierres pendientes.', icono: 'chart-no-axes-column-increasing' },
        { id: 'pagos', href: 'pagos.html', titulo: 'Panel de Pagos', descripcion: 'Consulta comisiones, expedientes y tarifas del equipo.', icono: 'wallet' },
        { id: 'cobranza', href: 'cobranza.html', titulo: 'Cobranza y Facturación', descripcion: 'Da seguimiento a cobros y facturación operativa.', icono: 'file-text' },
        { id: 'ajustador', href: 'index.html', titulo: 'Mis Expedientes', descripcion: 'Gestiona tus siniestros y actualiza la información.', icono: 'folder' },
        { id: 'dua', href: 'dua.html', titulo: 'DUA Digital', descripcion: 'Completa la declaración del accidente y sus firmas.', icono: 'file-signature' },
        { id: 'muro', href: 'muro.html', titulo: 'Muro Global', descripcion: 'Comparte y consulta novedades del equipo.', icono: 'globe' },
        { id: 'calendario', href: 'calendario.html', titulo: 'Calendario', descripcion: 'Organiza eventos, recordatorios y actividades.', icono: 'calendar-days' },
        { id: 'admin', href: 'admin.html', titulo: 'Gerencia y Usuarios', descripcion: 'Administra personal, accesos y operación.', icono: 'settings' },
        { id: 'rastreo', href: '/rastreo', titulo: 'Rastreo en Vivo', descripcion: 'Consulta la ubicación operativa del equipo.', icono: 'map-pin' }
    ];

    return modulos.filter(modulo => {
        if (modulo.id === 'muro') return true;
        if (modulo.id === 'analisis') return esAdmin || esAnalista;
        if (modulo.id === 'pagos') return esAdmin || esPagos;
        if (modulo.id === 'cobranza') return accesoCobranza;
        if (modulo.id === 'ajustador') return puedeMostrarAjustador;
        if (modulo.id === 'dua') return puedeMostrarAjustador;
        if (modulo.id === 'calendario') return esAdmin || esAnalista || esPagos || esAjustador;
        if (modulo.id === 'admin') return esAdmin;
        if (modulo.id === 'rastreo') return accesoRastreo;
        return false;
    });
}

function aplicarNavegacion(modulos) {
    const menu = document.getElementById('navMenu');
    const idsPorModulo = {
        analisis: 'btnAnalista',
        pagos: 'btnPagos',
        cobranza: 'btnCobranza',
        ajustador: 'btnAjustador',
        dua: 'btnDUA',
        muro: 'btnMuro',
        calendario: 'btnCalendario',
        admin: 'btnAdmin',
        rastreo: 'btnRastreo'
    };

    modulos.forEach(modulo => {
        const enlace = document.getElementById(idsPorModulo[modulo.id]);
        if (enlace) enlace.style.display = 'block';
    });

    const paginaActual = window.location.pathname.split('/').pop() || 'inicio.html';
    menu.querySelectorAll('a').forEach(enlace => {
        if (enlace.getAttribute('href') === paginaActual) {
            enlace.style.color = 'var(--primary-color)';
            enlace.style.fontWeight = 'bold';
        }
    });

    const tarjetas = document.getElementById('tarjetasModulos');
    tarjetas.replaceChildren();
    modulos.forEach(modulo => {
        const enlace = document.createElement('a');
        enlace.className = 'inicio-module-card';
        enlace.href = modulo.href;

        const icono = document.createElement('span');
        icono.className = 'inicio-module-icon';
        icono.innerHTML = `<i data-lucide="${modulo.icono}" aria-hidden="true"></i>`;

        const titulo = document.createElement('strong');
        titulo.textContent = modulo.titulo;
        const descripcion = document.createElement('span');
        descripcion.className = 'inicio-module-description';
        descripcion.textContent = modulo.descripcion;
        const flecha = document.createElement('span');
        flecha.className = 'inicio-module-arrow';
        flecha.innerHTML = '<i data-lucide="arrow-up-right" aria-hidden="true"></i>';

        enlace.append(icono, titulo, descripcion, flecha);
        tarjetas.appendChild(enlace);
    });
    window.refreshIcons?.(tarjetas);
}

function configurarMenuLateral() {
    const sidebar = document.querySelector('.sidebar');
    const topbar = document.querySelector('.topbar');
    if (!sidebar || !topbar) return;

    const overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlay);

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn-menu-hamburguesa';
    boton.setAttribute('aria-label', 'Abrir menú');
    boton.setAttribute('aria-expanded', 'false');
    boton.innerHTML = '<i data-lucide="menu" aria-hidden="true"></i>';
    topbar.insertBefore(boton, topbar.firstChild);
    window.refreshIcons?.(boton);

    const establecerAbierto = abierto => {
        sidebar.classList.toggle('sidebar-open', abierto);
        overlay.classList.toggle('active', abierto);
        overlay.setAttribute('aria-hidden', String(!abierto));
        boton.setAttribute('aria-expanded', String(abierto));
        boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    };
    boton.addEventListener('click', () => establecerAbierto(!sidebar.classList.contains('sidebar-open')));
    overlay.addEventListener('click', () => establecerAbierto(false));
    window.addEventListener('resize', () => {
        if (window.innerWidth > 1024) establecerAbierto(false);
    });
}

function formatearFechaLocal(fecha) {
    if (!fecha) return null;
    const valor = String(fecha);
    const fechaSolo = valor.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (fechaSolo) return new Date(Number(fechaSolo[1]), Number(fechaSolo[2]) - 1, Number(fechaSolo[3]));
    const resultado = new Date(valor);
    return Number.isNaN(resultado.getTime()) ? null : resultado;
}

function agregarItemLista(lista, { titulo, detalle, fecha, icono = 'circle-dot' }) {
    const item = document.createElement('li');
    item.className = 'inicio-widget-item';
    const simbolo = document.createElement('span');
    simbolo.className = 'inicio-list-icon';
    simbolo.innerHTML = `<i data-lucide="${icono}" aria-hidden="true"></i>`;
    const contenido = document.createElement('span');
    contenido.className = 'inicio-list-content';
    const tituloEl = document.createElement('strong');
    tituloEl.textContent = titulo;
    const detalleEl = document.createElement('span');
    detalleEl.textContent = detalle || '';
    const fechaEl = document.createElement('small');
    fechaEl.textContent = fecha || '';
    contenido.append(tituloEl, detalleEl, fechaEl);
    item.append(simbolo, contenido);
    lista.appendChild(item);
}

async function cargarEventos() {
    const lista = document.getElementById('listaEventos');
    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/calendario');
        if (!respuesta.ok) throw new Error('No se pudo cargar la agenda');
        const data = await respuesta.json();
        const eventos = Array.isArray(data) ? data : (data.eventos || data.data || []);
        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);
        const proximos = eventos.map(evento => {
            const rawDate = evento.FechaInicio || evento.fechaInicio || evento.fecha_inicio;
            return { evento, fecha: formatearFechaLocal(rawDate) };
        }).filter(item => item.fecha && item.fecha >= hoy && !(item.evento.Completado || item.evento.completado))
            .sort((a, b) => a.fecha - b.fecha)
            .slice(0, 4);

        lista.replaceChildren();
        if (!proximos.length) {
            const vacio = document.createElement('li');
            vacio.className = 'inicio-widget-empty';
            vacio.textContent = 'No hay eventos próximos. Disfruta un espacio para organizar tu jornada.';
            lista.appendChild(vacio);
            return;
        }

        proximos.forEach(({ evento, fecha }) => {
            const titulo = evento.Titulo || evento.titulo || 'Evento sin título';
            const tipo = evento.Tipo || evento.tipo || 'Evento';
            const ubicacion = evento.Ubicacion || evento.ubicacion || evento.Categoria || evento.categoria || tipo;
            const fechaTexto = fecha.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
            agregarItemLista(lista, {
                titulo,
                detalle: ubicacion,
                fecha: fechaTexto,
                icono: String(tipo).toLowerCase() === 'recordatorio' ? 'bell-ring' : 'calendar-days'
            });
        });
        window.refreshIcons?.(lista);
    } catch (error) {
        lista.innerHTML = '<li class="inicio-widget-empty">No fue posible cargar la agenda por el momento.</li>';
    }
}

async function cargarActividad() {
    const lista = document.getElementById('listaActividad');
    try {
        const respuesta = await authFetch(`https://api.aspv.com.mx/api/notificaciones/${encodeURIComponent(rolInicio)}/${encodeURIComponent(idInicio || 0)}`);
        if (!respuesta.ok) throw new Error('No se pudo cargar la actividad');
        const datos = await respuesta.json();
        const detalle = Array.isArray(datos.detalle) ? datos.detalle : [];
        detalle.sort((a, b) => (formatearFechaLocal(b.Fecha || b.fecha)?.getTime() || 0) - (formatearFechaLocal(a.Fecha || a.fecha)?.getTime() || 0));
        lista.replaceChildren();

        if (!detalle.length) {
            const vacio = document.createElement('li');
            vacio.className = 'inicio-widget-empty';
            vacio.textContent = 'No tienes novedades recientes. Aquí aparecerán tus avisos operativos.';
            lista.appendChild(vacio);
            return;
        }

        detalle.slice(0, 4).forEach(noticia => {
            const fecha = formatearFechaLocal(noticia.Fecha || noticia.fecha);
            agregarItemLista(lista, {
                titulo: noticia.Remitente || noticia.remitente || 'Aviso operativo',
                detalle: noticia.Mensaje || noticia.mensaje || 'Nueva actividad disponible.',
                fecha: fecha ? fecha.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '',
                icono: 'bell'
            });
        });
        window.refreshIcons?.(lista);
    } catch (error) {
        lista.innerHTML = '<li class="inicio-widget-empty">No fue posible cargar la actividad por el momento.</li>';
    }
}

async function cargarAvatar() {
    if (!idInicio) return;
    try {
        const respuesta = await authFetch(`https://api.aspv.com.mx/api/perfil/${encodeURIComponent(idInicio)}`);
        if (!respuesta.ok) return;
        const perfil = await respuesta.json();
        if (perfil.FotoPerfil) {
            const ruta = String(perfil.FotoPerfil).trim().replace(/\\/g, '/');
            document.getElementById('avatarBienvenida').src = /^https?:\/\//i.test(ruta)
                ? ruta
                : `https://api.aspv.com.mx/${ruta.replace(/^\/+/, '')}`;
        }
    } catch (error) {
        // El logo institucional permanece como avatar de respaldo.
    }
}

const ubicacionClimaRespaldo = {
    latitud: 20.9674,
    longitud: -89.5926,
    ciudad: 'Mérida, Yucatán'
};

function obtenerCoordenadasClima() {
    if (!navigator.geolocation) return Promise.resolve({ ...ubicacionClimaRespaldo, esRespaldo: true });

    return new Promise(resolve => {
        let temporizador;
        const crearRespaldo = () => ({ ...ubicacionClimaRespaldo, esRespaldo: true });
        const tiempoLimite = new Promise(resolver => {
            temporizador = setTimeout(() => resolver(null), 3000);
        });
        const lecturaGps = new Promise(resolver => {
            navigator.geolocation.getCurrentPosition(
                posicion => resolver({
                    latitud: posicion.coords.latitude,
                    longitud: posicion.coords.longitude,
                    ciudad: '',
                    esRespaldo: false
                }),
                () => resolver(null),
                { enableHighAccuracy: false, maximumAge: 600000, timeout: 2500 }
            );
        });

        Promise.race([lecturaGps, tiempoLimite]).then(ubicacion => {
            clearTimeout(temporizador);
            resolve(ubicacion || crearRespaldo());
        }).catch(() => {
            clearTimeout(temporizador);
            resolve(crearRespaldo());
        });
    });
}

async function obtenerCiudadClima(latitud, longitud) {
    try {
        const controlador = new AbortController();
        const temporizador = setTimeout(() => controlador.abort(), 2500);
        try {
            const parametros = new URLSearchParams({
                format: 'jsonv2',
                lat: String(latitud),
                lon: String(longitud),
                zoom: '10',
                'accept-language': 'es'
            });
            const respuesta = await fetch(`https://nominatim.openstreetmap.org/reverse?${parametros}`, {
                signal: controlador.signal
            });
            if (!respuesta.ok) return 'Ubicación actual';
            const datos = await respuesta.json();
            const direccion = datos.address || {};
            const ciudad = direccion.city || direccion.town || direccion.village || direccion.municipality || direccion.county;
            const region = direccion.state;
            return ciudad ? (region && region !== ciudad ? `${ciudad}, ${region}` : ciudad) : 'Ubicación actual';
        } finally {
            clearTimeout(temporizador);
        }
    } catch (error) {
        return 'Ubicación actual';
    }
}

function describirCodigoClima(codigo) {
    const descripciones = {
        0: 'Despejado',
        1: 'Mayormente despejado',
        2: 'Parcialmente nublado',
        3: 'Nublado',
        45: 'Niebla',
        48: 'Niebla con escarcha',
        51: 'Llovizna ligera',
        53: 'Llovizna',
        55: 'Llovizna intensa',
        56: 'Llovizna helada',
        57: 'Llovizna helada',
        61: 'Lluvia ligera',
        63: 'Lluvia',
        65: 'Lluvia intensa',
        66: 'Lluvia helada',
        67: 'Lluvia helada intensa',
        71: 'Nieve ligera',
        73: 'Nieve',
        75: 'Nieve intensa',
        77: 'Granizo menudo',
        80: 'Chubascos',
        81: 'Chubascos',
        82: 'Chubascos intensos',
        85: 'Chubascos de nieve',
        86: 'Chubascos de nieve intensos',
        95: 'Tormenta eléctrica',
        96: 'Tormenta con granizo',
        99: 'Tormenta con granizo intenso'
    };
    return descripciones[codigo] || 'Clima variable';
}

async function cargarClima() {
    const tarjeta = document.getElementById('tarjetaClima');
    const ubicacion = await obtenerCoordenadasClima();
    const parametros = new URLSearchParams({
        latitude: String(ubicacion.latitud),
        longitude: String(ubicacion.longitud),
        current: 'temperature_2m,weather_code',
        timezone: 'auto'
    });
    const ciudadPromise = ubicacion.esRespaldo
        ? Promise.resolve(ubicacion.ciudad)
        : obtenerCiudadClima(ubicacion.latitud, ubicacion.longitud);
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 5000);

    try {
        const respuesta = await fetch(`https://api.open-meteo.com/v1/forecast?${parametros}`, {
            signal: controlador.signal
        });
        if (!respuesta.ok) throw new Error('No se pudo consultar el clima');
        const datos = await respuesta.json();
        const actual = datos.current || datos.current_weather || {};
        const temperatura = actual.temperature_2m ?? actual.temperature;
        const codigo = actual.weather_code ?? actual.weathercode;
        if (!Number.isFinite(Number(temperatura)) || codigo === undefined || codigo === null) {
            throw new Error('La respuesta del clima está incompleta');
        }

        const ciudad = await ciudadPromise;
        document.getElementById('climaCiudad').textContent = ciudad;
        document.getElementById('climaTemperatura').textContent = `${Math.round(Number(temperatura))}°C`;
        document.getElementById('climaDescripcion').textContent = describirCodigoClima(Number(codigo));
        tarjeta.hidden = false;
        window.refreshIcons?.(tarjeta);
    } catch (error) {
        // Si el servicio de clima falla, se conserva únicamente la tarjeta de fecha.
        tarjeta.hidden = true;
    } finally {
        clearTimeout(temporizador);
    }
}

function configurarBienvenida() {
    const hora = new Date().getHours();
    const saludo = hora < 12 ? 'Buenos días' : (hora < 19 ? 'Buenas tardes' : 'Buenas noches');
    document.getElementById('saludoBienvenida').textContent = `${saludo}, ${nombreInicio}`;
    document.getElementById('nombreUsuarioUI').textContent = `Hola, ${nombreInicio}`;
    document.getElementById('badgeRolPrincipal').textContent = rolInicio;

    const badgeSecundario = document.getElementById('badgeRolSecundario');
    if (esAjustadorSecundarioInicio && rolInicio !== 'Ajustador') {
        badgeSecundario.textContent = '+ Ajustador';
        badgeSecundario.hidden = false;
    }

    const mensajeJornada = esAjustadorSecundarioInicio && rolInicio !== 'Ajustador'
        ? 'Tienes tus espacios de gestión y operación listos para organizar la jornada.'
        : 'Aquí tienes tus accesos y avisos clave para organizar la jornada.';
    document.getElementById('resumenJornada').textContent = mensajeJornada;

    const fecha = new Date();
    const fechaTexto = new Intl.DateTimeFormat('es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    }).format(fecha);
    document.getElementById('fechaActual').textContent = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);
}

async function authFetch(url, options = {}) {
    const headers = {
        ...(options.headers || {}),
        Authorization: `Bearer ${localStorage.getItem('token') || ''}`
    };
    const respuesta = await fetch(url, { ...options, headers });
    if (respuesta.status === 401) {
        localStorage.clear();
        window.location.href = 'login.html';
        throw new Error('Sesión expirada');
    }
    return respuesta;
}

document.addEventListener('DOMContentLoaded', () => {
    if (!rolInicio) return;
    aplicarPreferenciasInicio();
    configurarBienvenida();
    configurarMenuLateral();
    const modulos = construirModulosPermitidos();
    aplicarNavegacion(modulos);
    cargarEventos();
    cargarActividad();
    cargarAvatar();
    cargarClima();
});
