// ==========================================
// FUNCIÓN GLOBAL: TOASTS ANIMADOS
// ==========================================
function construirUrlArchivo(ruta) {
    const valor = String(ruta || '').trim().replace(/\\/g, '/');
    if (/^https?:\/\//i.test(valor)) return valor;
    return `https://api.aspv.com.mx/${valor.replace(/^\/+/, '')}`;
}

function mostrarToast(mensaje, tipo = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    let icono = '<i data-lucide=info aria-hidden=true></i>';
    if (tipo === 'success') icono = '<i data-lucide=check-circle-2 aria-hidden=true></i>';
    if (tipo === 'error') icono = '<i data-lucide=circle-x aria-hidden=true></i>';
    if (tipo === 'warning') icono = '<i data-lucide=triangle-alert aria-hidden=true></i>';
    toast.innerHTML = `<span>${icono}</span> <span>${mensaje}</span>`;
    container.appendChild(toast);
    window.refreshIcons?.(toast);
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 3500);
}

const rolUsuario = localStorage.getItem('aspv_rol');
const nombreUsuario = localStorage.getItem('aspv_nombre');
const TIPOS_RECUPERACION_DOCUMENTO = ['RECUPERACION_DOCUMENTO_SIPAC', 'RECUPERACION_DOCUMENTO_TRADICIONAL'];
const TIPOS_DOCUMENTOS_OFICIALES = ['DOA', 'ORD', 'PM', 'INVENTARIO', ...TIPOS_RECUPERACION_DOCUMENTO];
const ETIQUETAS_DOCUMENTOS = {
    DOA: 'DUA',
    INVENTARIO: 'Inventario',
    RECUPERACION_DOCUMENTO_SIPAC: 'Recuperación de documento (SIPAC)',
    RECUPERACION_DOCUMENTO_TRADICIONAL: 'Recuperación de documento (Tradicional)'
};

if (!rolUsuario || (rolUsuario !== 'SuperAdmin' && rolUsuario !== 'Admin' && rolUsuario !== 'Analista')) {
    window.location.href = 'login.html';
}

function cerrarSesion() {
    localStorage.clear();
    window.location.href = 'login.html';
}

async function authFetch(url, options = {}) {
    const headers = {
        ...(options.headers || {}),
        'Authorization': `Bearer ${localStorage.getItem('token')}`
    };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
        localStorage.clear();
        window.location.href = 'login.html';
        throw new Error('Sesión expirada');
    }
    return res;
}

// ==========================================
// ACCESIBILIDAD Y MEMORIA DE PREFERENCIAS
// ==========================================
function aplicarPreferencias() {
    const temaGuardado = localStorage.getItem('aspv_tema');
    const textoGuardado = localStorage.getItem('aspv_texto');

    if (temaGuardado === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }

    if (textoGuardado) {
        document.documentElement.setAttribute('data-text', textoGuardado);
    }
}

aplicarPreferencias();

function cambiarTema(tema) {
    if (tema === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('aspv_tema', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('aspv_tema', 'light');
    }
}

function cambiarTexto(tamano) {
    document.documentElement.setAttribute('data-text', tamano);
    localStorage.setItem('aspv_texto', tamano);
}


function obtenerFolioReal(exp) {
    const f = exp && (exp.FolioAseguradora || exp.folioAseguradora || exp.folio || exp.Folio || exp.NumeroSiniestro);
    if (f && String(f).trim() !== '') return String(f).trim().toUpperCase();
    const id = exp ? (exp.AjusteID ?? exp.ajusteId ?? exp.id ?? '') : '';
    return `SIN-${String(id).padStart(3, '0')}`;
}

function formatearFechaDDMMYYYY(fecha) {
    if (!fecha) return 'N/A';
    const str = String(fecha).trim();
    const matchISO = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchISO) return `${matchISO[3]}/${matchISO[2]}/${matchISO[1]}`;
    const d = new Date(str);
    if (isNaN(d.getTime())) return str;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

async function cargarDashboardAdmin() {
    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/dashboard/resumen');
        if (respuesta.ok) {
            const datos = await respuesta.json();
            document.getElementById('kpiActivos').innerText = datos.expedientesActivos;
            document.getElementById('kpiDocs').innerText = datos.documentosPendientes;
        }
        const resTabla = await authFetch('https://api.aspv.com.mx/api/lista-expedientes');
        if (resTabla.ok) {
            const expedientes = await resTabla.json();
            document.getElementById('kpiConcluidos').innerText = expedientes.filter(exp => exp.Estado === 'Concluido').length;
        }
    } catch (error) { console.error("Error al cargar KPIs:", error); }
}

// ==========================================
// BANDEJA DE REVISIÓN Y CIERRE
// (Acordeón por ajustador + pestañas Activos / En Revisión / Concluidos)
// ==========================================

// Estados de trabajo (orden unificado acordado) y su color de etiqueta.
const ORDEN_ESTADOS = ['En Ajuste', 'En Análisis', 'Pendiente', 'En Revisión', 'Concluido'];
const COLORES_ESTADO = {
    'En Ajuste': '#3498db',
    'En Análisis': '#f39c12',
    'Pendiente': '#95a5a6',
    'En Revisión': '#9b59b6',
    'Concluido': '#2ecc71'
};

function colorParaEstado(estado) {
    return COLORES_ESTADO[estado] || '#3498db';
}

// Un expediente solo cuenta como "Corregido / Pendiente de revisar" si NO está concluido.
// (Bug visual: los concluidos ya no deben mostrar badge ni fondo ámbar, ni subir al inicio como pendientes.)
function tieneCorreccionPendiente(exp) {
    return (!!(exp.PendienteRevision || exp.pendienteRevision)) && (exp.Estado !== 'Concluido');
}

// Misma condición de filtrado para la pestaña/contador "Pendientes / Activos"
// y el botón superior "Pendientes": expedientes en análisis o pendientes
// (excluye Nuevos "En Ajuste", "En Revisión" y "Concluido").
function esExpedientePendienteActivo(exp) {
    const estado = (exp && exp.Estado) || '';
    return estado !== 'Concluido' && estado !== 'En Revisión' && estado !== 'En Ajuste';
}

let expedientesCargados = [];
let vistaBandejaActual = 'nuevos';

function expedientesSegunVista(vista) {
    if (vista === 'nuevos') return expedientesCargados.filter(e => e.Estado === 'En Ajuste');
    if (vista === 'concluidos') return expedientesCargados.filter(e => e.Estado === 'Concluido');
    if (vista === 'revision') return expedientesCargados.filter(e => e.Estado === 'En Revisión');
    return expedientesCargados.filter(esExpedientePendienteActivo);
}

async function cargarTablaAdmin() {
    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/lista-expedientes');
        if (respuesta.ok) {
            expedientesCargados = await respuesta.json();

            // Ordenar: los pendientes de revisión (corregidos) primero, por fecha de última corrección.
            expedientesCargados.sort((a, b) => {
                const pa = tieneCorreccionPendiente(a) ? 1 : 0;
                const pb = tieneCorreccionPendiente(b) ? 1 : 0;
                if (pa !== pb) return pb - pa;
                const fa = a.FechaUltimaRevision || a.fechaUltimaRevision || '';
                const fb = b.FechaUltimaRevision || b.fechaUltimaRevision || '';
                if (fa && fb && fa !== fb) return fa < fb ? 1 : -1;
                return (b.AjusteID || 0) - (a.AjusteID || 0);
            });

            renderizarBandeja();
            filtrarTablaAdmin();
        }
    } catch (error) { console.error("Error al cargar tabla:", error); }
}

function actualizarEstiloBotonPendientes() {
    const btn = document.getElementById('filtroPendientes');
    if (!btn) return;
    btn.style.background = filtroPendientesActivo ? '#f39c12' : 'var(--panel-bg)';
    btn.style.color = filtroPendientesActivo ? '#fff' : 'var(--text-color)';
    btn.style.borderColor = filtroPendientesActivo ? '#f39c12' : 'var(--border-color)';
    btn.setAttribute('aria-pressed', filtroPendientesActivo ? 'true' : 'false');
}

function cambiarVistaBandeja(vista) {
    vistaBandejaActual = vista;
    if (vista !== 'activos' && filtroPendientesActivo) {
        filtroPendientesActivo = false;
        actualizarEstiloBotonPendientes();
    }
    document.querySelectorAll('#tabsBandeja .tab-bandeja').forEach(btn => {
        const activo = btn.getAttribute('data-vista') === vista;
        btn.classList.toggle('active', activo);
        btn.setAttribute('aria-selected', activo ? 'true' : 'false');
    });
    renderizarBandeja();
    // Reaplica filtros (búsqueda, estado, pendientes) sobre la pestaña recién mostrada.
    filtrarTablaAdmin();
}

function actualizarContadoresTabs() {
    const set = (id, n) => { const el = document.getElementById(id); if (el) el.innerText = String(n); };
    set('contadorTabNuevos', expedientesSegunVista('nuevos').length);
    set('contadorTabActivos', expedientesSegunVista('activos').length);
    set('contadorTabRevision', expedientesSegunVista('revision').length);
    set('contadorTabConcluidos', expedientesSegunVista('concluidos').length);
}

function textoHTMLSeguro(texto) {
    return String(texto == null ? '' : texto)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function construirGrupoAjustador(ajustador, lista) {
    const cantidad = lista.length;
    const ajustadorSeguro = textoHTMLSeguro(ajustador);

    let html = `
        <section class="grupo-ajustador" data-ajustador="${ajustadorSeguro}">
            <button type="button" class="acordeon-cabecera" onclick="alternarGrupoAjustador(this)" aria-expanded="false">
                <span class="acordeon-flecha" aria-hidden="true">&#9656;</span>
                <span class="acordeon-titulo"><i data-lucide=folder aria-hidden=true></i> Siniestros de: ${ajustadorSeguro}</span>
                <span class="acordeon-badge">${cantidad} siniestro${cantidad === 1 ? '' : 's'}</span>
            </button>
            <div class="acordeon-cuerpo" style="display: none;">
                <div class="acordeon-tabla-scroll">
                <table class="tabla-expedientes-agrupados" style="width: 100%; text-align: left; border-collapse: collapse; font-size: 0.9em;">
                    <colgroup>
                        <col style="width: 9%;">
                        <col style="width: 14%;">
                        <col style="width: 10%;">
                        <col style="width: 12%;">
                        <col style="width: 10%;">
                        <col style="width: 6%;">
                        <col style="width: 9%;">
                        <col style="width: 10%;">
                        <col style="width: 8%;">
                        <col style="width: 12%;">
                    </colgroup>
                    <thead>
                    <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted);">
                        <th style="padding: 8px 6px;">Folio Siniestro</th>
                        <th style="padding: 8px 6px;">Asegurado</th>
                        <th style="padding: 8px 6px;">Número de póliza</th>
                        <th style="padding: 8px 6px;">Lugar</th>
                        <th style="padding: 8px 6px;">Seguro</th>
                        <th style="padding: 8px 6px;">Kilometraje</th>
                        <th style="padding: 8px 6px;">Fecha</th>
                        <th style="padding: 8px 6px;">Estado</th>
                        <th style="padding: 8px 6px;">Monto</th>
                        <th style="padding: 8px 6px;">Acciones</th>
                    </tr>
                    </thead>
                    <tbody>
    `;

    lista.forEach((exp) => {
        const folioReal = obtenerFolioReal(exp);
        const folioRealEsc = folioReal.replace(/'/g, "\\'");

        const fecha = formatearFechaDDMMYYYY(exp.FechaOcurrencia);
        const asegurado = exp.nombre_asegurado || exp.NombreAsegurado || 'N/A';
        const poliza = exp.Poliza || exp.poliza || exp.NumeroPoliza || '-';
        const colorEstado = colorParaEstado(exp.Estado);
        const lugar = exp.Lugar || 'N/A';
        const seguro = exp.Seguro || 'N/A';
        const kms = exp.Kilometros ? new Intl.NumberFormat('es-MX').format(exp.Kilometros) + ' km' : 'N/A';
        const monto = exp.Monto ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(exp.Monto) : '$0.00';
        const esPendiente = tieneCorreccionPendiente(exp);
        const badgePendiente = esPendiente
            ? `<div style="margin-top: 4px;"><span style="background-color: #f39c12; color: #fff; padding: 2px 8px; border-radius: 10px; font-size: 0.72em; font-weight: bold; white-space: nowrap;">Corregido / Pendiente de revisión</span></div>`
            : '';

        html += `
            <tr data-estado="${exp.Estado}" data-pendiente="${esPendiente ? '1' : '0'}" style="border-bottom: 1px solid var(--border-color); transition: background 0.3s; ${esPendiente ? 'background-color: rgba(243, 156, 18, 0.12);' : ''}">
                <td style="padding: 8px 6px; font-weight: bold;">${folioReal}${badgePendiente}</td>
                <td class="celda-texto-largo" style="padding: 8px 6px;" title="${asegurado}">${asegurado}</td>
                <td style="padding: 8px 6px;">${poliza || '-'}</td>
                <td class="celda-texto-largo" style="padding: 8px 6px;" title="${lugar}">${lugar}</td>
                <td style="padding: 8px 6px;">${seguro}</td>
                <td style="padding: 8px 6px; color: var(--text-muted);">${kms}</td>
                <td style="padding: 8px 6px; color: var(--text-muted);">${fecha}</td>
                <td style="padding: 8px 6px;">
                    <span style="background-color: ${colorEstado}20; color: ${colorEstado}; padding: 3px 10px; border-radius: 12px; font-size: 0.85em; font-weight: bold;">
                        ${exp.Estado}
                    </span>
                </td>
                <td style="padding: 8px 6px; color: #2ecc71; font-weight: bold;">${monto}</td>
                <td class="celda-acciones-expediente celda-acciones-revision" style="padding: 8px 6px; white-space: nowrap;">
                    <button onclick="folioVisualResumen = '${folioRealEsc}'; evaluarExpediente(${exp.AjusteID})" style="background: var(--primary-color); color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.8em; white-space: nowrap;">
                        Revisar y Cerrar
                    </button>
                    ${rolUsuario === 'SuperAdmin' ? `<button onclick="preguntarAccion(${exp.AjusteID}, '${folioRealEsc}', 'eliminarExpediente')" style="background: #e74c3c; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.8em; margin-left: 4px; white-space: nowrap;"><i data-lucide=trash-2 aria-hidden=true></i> Eliminar</button>` : ''}
                </td>
            </tr>
        `;
    });

    html += `</tbody></table></div></div></section>`;
    return html;
}

function renderizarBandeja() {
    const contenedor = document.getElementById('contenedorTablasSiniestros');
    if (!contenedor) return;
    contenedor.innerHTML = '';

    const expedientesVista = expedientesSegunVista(vistaBandejaActual);

    if (expedientesVista.length === 0) {
        contenedor.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 24px 10px;">No hay expedientes en esta pestaña.</p>';
        actualizarContadoresTabs();
        return;
    }

    // Vista "Nuevos": bandeja de entrada estilo correo, sin acordeones.
    if (vistaBandejaActual === 'nuevos') {
        contenedor.innerHTML = construirListaNuevos(expedientesVista);
        window.refreshIcons?.(contenedor);
        actualizarContadoresTabs();
        return;
    }

    const agrupados = expedientesVista.reduce((acc, exp) => {
        const ajustador = exp.AjustadorNombre || 'Sin asignar';
        if (!acc[ajustador]) acc[ajustador] = [];
        acc[ajustador].push(exp);
        return acc;
    }, {});

    for (const [ajustador, lista] of Object.entries(agrupados)) {
        contenedor.innerHTML += construirGrupoAjustador(ajustador, lista);
    }

    window.refreshIcons?.(contenedor);
    actualizarContadoresTabs();
}

function setGrupoAbierto(grupo, abierto) {
    const cuerpo = grupo.querySelector('.acordeon-cuerpo');
    if (cuerpo) cuerpo.style.display = abierto ? '' : 'none';
    grupo.classList.toggle('abierto', abierto);
    const boton = grupo.querySelector('.acordeon-cabecera');
    if (boton) boton.setAttribute('aria-expanded', abierto ? 'true' : 'false');
}

function alternarGrupoAjustador(boton) {
    const grupo = boton.closest('.grupo-ajustador');
    if (!grupo) return;
    const cuerpo = grupo.querySelector('.acordeon-cuerpo');
    const abierto = cuerpo && cuerpo.style.display !== 'none';
    setGrupoAbierto(grupo, !abierto);
}

// ==========================================
// VISTA "NUEVOS" (bandeja de entrada tipo correo / Outlook)
// ==========================================
function inicialesDeNombre(nombre) {
    const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return '??';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function colorAvatarDe(nombre) {
    const paleta = ['#3498db', '#9b59b6', '#e67e22', '#2ecc71', '#e74c3c', '#1abc9c', '#f39c12', '#607d8b'];
    let hash = 0;
    const texto = String(nombre || '');
    for (let i = 0; i < texto.length; i++) hash = (hash * 31 + texto.charCodeAt(i)) >>> 0;
    return paleta[hash % paleta.length];
}

function inicioDelDia(fecha) {
    return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

function formatearFechaCorta(fecha) {
    if (!fecha) return 'Sin fecha';
    const d = new Date(fecha);
    if (isNaN(d.getTime())) return formatearFechaDDMMYYYY(fecha);
    const hoy = inicioDelDia(new Date());
    const dia = inicioDelDia(d);
    const diffDias = Math.round((hoy - dia) / 86400000);
    if (diffDias === 0) return 'Hoy';
    if (diffDias === 1) return 'Ayer';
    return formatearFechaDDMMYYYY(fecha);
}

function formatearHoraDerecha(fecha) {
    if (!fecha) return '';
    const d = new Date(fecha);
    if (isNaN(d.getTime())) return '';
    const mismoDia = d.toDateString() === new Date().toDateString();
    if (mismoDia) return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    return formatearFechaDDMMYYYY(fecha);
}

// Devuelve la lista de adjuntos si el expediente ya la trae en el objeto (defensivo).
function obtenerAdjuntos(exp) {
    const candidatos = [
        exp.adjuntos, exp.Adjuntos,
        exp.documentos, exp.Documentos,
        exp.archivos, exp.Archivos,
        exp.fotos, exp.Fotos,
        exp.docs, exp.Docs
    ];
    for (const lista of candidatos) {
        if (Array.isArray(lista) && lista.length > 0) return lista;
    }
    return [];
}

function construirChipsAdjuntos(adjuntos) {
    const lista = Array.isArray(adjuntos) ? adjuntos : [];
    if (lista.length === 0) return '';
    const cantidadVisible = 2;
    let chips = '';
    for (let i = 0; i < Math.min(cantidadVisible, lista.length); i++) {
        const item = lista[i] || {};
        const tipo = String(item.TipoDocumento || item.tipoDocumento || item.tipo || item.ext || '').toUpperCase();
        const ruta = item.RutaArchivo || item.rutaArchivo || item.url || item.Url || item.src || '';
        const esImagen = /\.(jpe?g|png|gif|webp|bmp|avif)$/i.test(String(ruta)) || item.esImagen || item.es_imagen;
        if (esImagen && ruta) {
            const imgUrl = construirUrlArchivo(String(ruta)).replace(/'/g, "%27");
            chips += `<span class="nuevo-chip nuevo-chip--img" title="${textoHTMLSeguro(tipo || 'IMG')}" style="background-image:url('${imgUrl}');"></span>`;
        } else {
            chips += `<span class="nuevo-chip" title="${textoHTMLSeguro(tipo || '')}">${textoHTMLSeguro(tipo === 'PDF' ? 'PDF' : (tipo || 'DOC'))}</span>`;
        }
    }
    const sobrantes = lista.length - cantidadVisible;
    if (sobrantes > 0) {
        chips += `<span class="nuevo-chip nuevo-chip--extra">+${sobrantes}</span>`;
    }
    return chips;
}

function construirTarjetaNuevo(exp) {
    const ajustadorNombre = exp.AjustadorNombre || 'Sin asignar';
    const iniciales = inicialesDeNombre(ajustadorNombre);
    const colorAvatar = colorAvatarDe(ajustadorNombre);
    const folioReal = obtenerFolioReal(exp);
    const folioEsc = folioReal.replace(/'/g, "\\'");
    const aseguradora = exp.Seguro || exp.seguro || 'Aseguradora N/D';
    const lugar = exp.Lugar || exp.TipoSiniestro || 'Sin descripción';
    const fechaCreacion = exp.FechaCreacion || exp.fechaCreacion || exp.FechaOcurrencia || exp.fechaOcurrencia;
    const horaDerecha = formatearHoraDerecha(fechaCreacion);
    const adjuntos = obtenerAdjuntos(exp);

    const clip = adjuntos.length > 0 ? '<span class="nuevo-clip" title="Tiene adjuntos">\u{1F4CE}</span>' : '';
    const filaAdjuntos = adjuntos.length > 0
        ? `<div class="nuevo-adjuntos">${construirChipsAdjuntos(adjuntos)}</div>`
        : '';

    return `
        <div class="nuevo-card" data-estado="${textoHTMLSeguro(exp.Estado)}" role="button" tabindex="0"
             onclick="abrirModalNuevo(${exp.AjusteID}, '${folioEsc}')"
             onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();abrirModalNuevo(${exp.AjusteID}, '${folioEsc}');}">
            <div class="nuevo-avatar" style="background-color: ${colorAvatar};" aria-hidden="true">${textoHTMLSeguro(iniciales)}</div>
            <div class="nuevo-contenido">
                <div class="nuevo-linea1">
                    <span class="nuevo-nombre">${textoHTMLSeguro(ajustadorNombre)}</span>
                    ${clip}
                    <span class="nuevo-hora">${textoHTMLSeguro(horaDerecha)}</span>
                </div>
                <div class="nuevo-linea2">
                    <span>${textoHTMLSeguro(aseguradora)}</span>
                    <span>&middot;</span>
                    <span class="nuevo-folio">${textoHTMLSeguro(folioReal)}</span>
                </div>
                <div class="nuevo-linea3" title="${textoHTMLSeguro(lugar)}">${textoHTMLSeguro(lugar)}</div>
                ${filaAdjuntos}
            </div>
        </div>
    `;
}

function construirListaNuevos(lista) {
    const ordenados = [...lista].sort((a, b) => {
        const fa = a.FechaCreacion || a.fechaCreacion || a.FechaOcurrencia || a.fechaOcurrencia || '';
        const fb = b.FechaCreacion || b.fechaCreacion || b.FechaOcurrencia || b.fechaOcurrencia || '';
        if (!fa && !fb) return 0;
        if (!fa) return 1;
        if (!fb) return -1;
        return fa < fb ? 1 : (fa > fb ? -1 : 0);
    });

    const grupos = new Map();
    for (const exp of ordenados) {
        const etiqueta = formatearFechaCorta(exp.FechaCreacion || exp.fechaCreacion || exp.FechaOcurrencia || exp.fechaOcurrencia);
        if (!grupos.has(etiqueta)) grupos.set(etiqueta, []);
        grupos.get(etiqueta).push(exp);
    }

    let html = '';
    for (const [etiqueta, exps] of grupos) {
        html += `<div class="nuevos-grupo"><div class="nuevos-encabezado-fecha">${textoHTMLSeguro(etiqueta)}</div>`;
        for (const exp of exps) html += construirTarjetaNuevo(exp);
        html += `</div>`;
    }
    return html;
}

function abrirModalNuevo(ajusteId, folio) {
    folioVisualResumen = folio;
    evaluarExpediente(ajusteId);
}

let folioVisualResumen = null;

// ==========================================
// MODAL DE DETALLE Y COMENTARIOS (VERTICAL CON FOTOS Y EXIF)
// ==========================================
async function evaluarExpediente(ajusteId, borradorTexto = '') {
    const modal = document.getElementById('modalAdmin');
    const modalContenido = document.getElementById('modalAdminContenido');

    // Restaurar ancho original vertical
    const tarjetaModal = modal.querySelector('.card');
    if (tarjetaModal) {
        tarjetaModal.style.width = '550px';
        tarjetaModal.style.maxWidth = '90%';
    }

    document.getElementById('modalAdminExpId').innerText = folioVisualResumen || `SIN-${String(ajusteId).padStart(3, '0')}`;
    modal.style.display = 'flex';
    modalContenido.innerHTML = '<p style="text-align: center;">Cargando expediente...</p>';

    try {
        const resDocs = await authFetch(`https://api.aspv.com.mx/api/documentos/${ajusteId}`);
        const resInfo = await authFetch(`https://api.aspv.com.mx/api/ajustes/${ajusteId}`);

        let htmlContenido = '';
        let esConcluido = false;
        let urlsParaDescargar = [];

        if (resInfo.ok) {
            const info = await resInfo.json();
            const colorAlerta = info.penalizado ? '#e74c3c' : '#2ecc71';
            esConcluido = info.estado === 'Concluido';

            const montoFormateado = info.monto ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(info.monto) : '$0.00';
            const kmsFormateados = info.kilometros ? new Intl.NumberFormat('es-MX').format(info.kilometros) + ' km' : 'N/A';
            const aseguradoDetalle = info.nombre_asegurado || info.NombreAsegurado || 'N/A';
            const polizaDetalle = info.poliza || info.Poliza || info.NumeroPoliza || '-';
            const fechaAccidenteFmt = formatearFechaDDMMYYYY(info.fechaOcurrencia || info.FechaOcurrencia);

            // Selector de estados con el orden unificado acordado.
            const opcionesEstadoAdmin = ORDEN_ESTADOS.map(est =>
                `<option value="${est}" ${info.estado === est ? 'selected' : ''}>${est}</option>`
            ).join('');

            htmlContenido += `
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; background: var(--panel-bg); padding: 12px; border-radius: 8px; margin-bottom: 15px; border: 1px solid var(--border-color);">
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Nombre del Asegurado</span><br><strong style="color: var(--text-color);">${aseguradoDetalle}</strong></div>
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Número de póliza</span><br><strong style="color: var(--text-color);">${polizaDetalle}</strong></div>
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Fecha del Accidente</span><br><strong style="color: var(--text-color);">${fechaAccidenteFmt}</strong></div>
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Lugar (Ciudad/Zona)</span><br><strong style="color: var(--text-color);">${info.lugar || 'N/A'}</strong></div>
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Tipo de Seguro</span><br><strong style="color: var(--text-color);">${info.seguro || 'N/A'}</strong></div>
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Monto Estimado</span><br><strong style="color: #2ecc71;">${montoFormateado}</strong></div>
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Kilometraje</span><br><strong style="color: var(--text-color);">${kmsFormateados}</strong></div>
                </div>

                <div style="background: var(--bg-color); padding: 15px; border-radius: 8px; margin-bottom: 15px; border: 1px solid var(--border-color);">
                    <p style="margin: 0 0 10px 0; font-size: 0.9em;"><strong>Tiempo y Penalización:</strong></p>
                    <p style="margin: 0 0 15px 0; font-size: 0.85em; color: ${colorAlerta}; font-weight: bold;">${info.alertaUI}</p>
                    
                    <p style="margin: 0 0 5px 0; font-size: 0.85em; font-weight: bold;">Historial de Reportes:</p>
                    <div style="background: var(--panel-bg); padding: 10px; border-radius: 5px; margin-bottom: 15px; max-height: 150px; overflow-y: auto; border: 1px solid var(--border-color);">
                        <p style="margin: 0; font-size: 0.9em; color: var(--text-muted); font-style: italic; white-space: pre-wrap;">"Ajustador: ${info.relatoria || 'Sin relatoría'}"</p>
                        ${info.respuestaAnalista ? `
                            <hr style="border: 0; border-top: 1px dashed var(--border-color); margin: 10px 0;">
                            <p style="margin: 0; font-size: 0.9em; color: var(--text-color); white-space: pre-wrap;">Analista: ${info.respuestaAnalista}</p>
                        ` : ''}
                    </div>

                    ${esConcluido ? `
                        <div style="background-color: #2ecc7120; border-left: 4px solid #2ecc71; padding: 10px; border-radius: 4px; margin-bottom: 15px;">
                            <p style="margin: 0; font-size: 0.85em; color: #2ecc71; font-weight: bold;"><i data-lucide=check-circle-2 aria-hidden=true></i> Expediente terminado. Ya no se pueden enviar mensajes.</p>
                        </div>
                        <input type="hidden" id="textoRespuestaAdmin" value="">
                    ` : (info.turno === 'Analista' ? `
                        <label style="font-size: 0.85em; font-weight: bold;">Tu respuesta al Ajustador (Nuevo mensaje):</label>
                        <textarea id="textoRespuestaAdmin" rows="2" placeholder="Ej. Falta la firma en el documento ORD..." style="width: 100%; padding: 8px; border-radius: 5px; border: 1px solid var(--border-color); background: var(--bg-color); color: var(--text-color); margin-bottom: 15px; box-sizing: border-box;">${borradorTexto}</textarea>
                    ` : `
                        <div style="background-color: #f39c1220; border-left: 4px solid #f39c12; padding: 10px; border-radius: 4px; margin-bottom: 15px;">
                            <p style="margin: 0; font-size: 0.85em; color: #f39c12; font-weight: bold;"><i data-lucide=hourglass aria-hidden=true></i> Bloqueado: Esperando que el Ajustador responda o suba archivos.</p>
                        </div>
                        <input type="hidden" id="textoRespuestaAdmin" value="">
                    `)}

                    <div style="display: flex; gap: 10px; align-items: center;">
                        <label style="font-size: 0.85em; font-weight: bold;">Modificar Estado:</label>
                        <select id="selectEstadoAdmin" style="padding: 8px; border-radius: 5px; border: 1px solid var(--border-color); background: var(--panel-bg); color: var(--text-color); flex: 1;" ${(esConcluido || info.turno === 'Ajustador') ? 'disabled' : ''}>
                            ${opcionesEstadoAdmin}
                        </select>
                        <button onclick="guardarEstadoAdmin(${ajusteId})" style="background: ${(esConcluido || info.turno === 'Ajustador') ? '#95a5a6' : '#2ecc71'}; color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: ${(esConcluido || info.turno === 'Ajustador') ? 'not-allowed' : 'pointer'}; font-weight: bold;" ${(esConcluido || info.turno === 'Ajustador') ? 'disabled' : ''}>
                            Guardar
                        </button>
                    </div>
                </div>
                <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;">
                <h4 style="margin: 0 0 10px 0;">Documentación Entregada</h4>
            `;
        }

        if (resDocs.ok) {
            const datosDocs = await resDocs.json();

            // 1. Mostrar documentos oficiales.
            TIPOS_DOCUMENTOS_OFICIALES.forEach(tipo => {
                const doc = datosDocs.documentos.find(d => d.TipoDocumento === tipo);
                if (doc) {
                    if (doc.RutaArchivo === 'NO_REQUERIDO') {
                        htmlContenido += `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); margin-bottom: 10px;">
                                <strong style="color: var(--primary-color); width: 50px;">${ETIQUETAS_DOCUMENTOS[tipo] || tipo}</strong>
                                <span style="color: #f39c12; font-style: italic; font-size: 0.85em; flex-grow: 1; text-align: center;">No requerido para este siniestro</span>
                                ${esConcluido ? '' : `<button onclick="preguntarAccion(${ajusteId}, '${tipo}', 'rechazar')" style="background: #e74c3c; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 0.8em; font-weight: bold;">Rechazar N/A</button>`}
                            </div>
                        `;
                    } else {
                        const nombreArchivo = doc.RutaArchivo.split('\\').pop().split('/').pop();
                        const rutaWeb = doc.RutaArchivo.replace(/\\/g, '/');
                        const urlCompleta = construirUrlArchivo(rutaWeb);
                        urlsParaDescargar.push(`'${urlCompleta}'`);

                        htmlContenido += `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); margin-bottom: 10px;">
                                <strong style="color: var(--primary-color); width: 50px;">${ETIQUETAS_DOCUMENTOS[tipo] || tipo}</strong>
                                <span style="color: var(--text-muted); font-size: 0.85em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; flex-grow: 1; text-align: center;">${nombreArchivo}</span>
                                <div style="display: flex; gap: 8px;">
                                    <a href="${urlCompleta}" target="_blank" style="background: var(--primary-color); color: white; padding: 5px 12px; border-radius: 5px; text-decoration: none; font-size: 0.8em; font-weight: bold; white-space: nowrap;"><i data-lucide=eye aria-hidden=true></i> Ver</a>
                                    ${esConcluido ? '' : `<button onclick="preguntarAccion(${ajusteId}, '${tipo}', 'rechazar')" style="background: #e74c3c; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 0.8em; font-weight: bold;"><i data-lucide=x aria-hidden=true></i> Rechazar</button>`}
                                </div>
                            </div>
                        `;
                    }
                } else {
                    htmlContenido += `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-color); border-radius: 8px; border: 1px dashed #e74c3c; margin-bottom: 10px;">
                            <strong style="color: #e74c3c; width: 50px;">${ETIQUETAS_DOCUMENTOS[tipo] || tipo}</strong>
                            <span style="color: #e74c3c; font-size: 0.85em; font-weight: bold; flex-grow: 1; text-align: right;">Faltante (Pendiente por el Ajustador)</span>
                        </div>
                    `;
                }
            });

            // 2. Extraer y mostrar las Fotografías (límite 10 a 70).
            const fotos = datosDocs.documentos.filter(d => !TIPOS_DOCUMENTOS_OFICIALES.includes(d.TipoDocumento) && d.RutaArchivo !== 'NO_REQUERIDO');
            const totalFotos = fotos.length;
            const faltanFotos = Math.max(0, 10 - totalFotos);
            const limiteAlcanzado = totalFotos >= 70;
            const estiloContador = totalFotos < 10
                ? 'background: rgba(231, 76, 60, 0.12); border: 1px solid #e74c3c; color: #e74c3c;'
                : (limiteAlcanzado
                    ? 'background: rgba(243, 156, 18, 0.15); border: 1px solid #f39c12; color: #f39c12;'
                    : 'background: rgba(46, 204, 113, 0.12); border: 1px solid #2ecc71; color: #2ecc71;');
            const textoEstadoFotos = totalFotos < 10
                ? `Mínimo requerido: 10 (Faltan ${faltanFotos})`
                : (limiteAlcanzado ? 'Límite máximo alcanzado (70)' : 'Mínimo requerido: 10 (<i data-lucide=check aria-hidden=true></i> Completo)');

            htmlContenido += `
                <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;">
                <h4 style="margin: 0 0 8px 0;"><i data-lucide=camera aria-hidden=true></i> Fotografías del Siniestro</h4>
                <div style="${estiloContador} padding: 8px 12px; border-radius: 8px; font-size: 0.82em; font-weight: bold; margin-bottom: 10px;">
                    ${totalFotos} / 70 fotos — ${textoEstadoFotos}
                </div>
            `;

            if (fotos.length > 0) {
                htmlContenido += `
                    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 10px;">
                `;

                const dispositivosUnicos = [...new Set(
                    fotos
                        .map(f => f.Dispositivo)
                        .filter(d => d && d !== 'Sin datos EXIF' && d !== 'Dispositivo no identificado')
                )];
                const textoResumenExif = dispositivosUnicos.length > 0
                    ? dispositivosUnicos.join(', ')
                    : (datosDocs.dispositivo || 'Dispositivo no identificado (Sin datos EXIF)');
                const textoResumenEscapado = textoResumenExif.replace(/'/g, "\'");

                fotos.forEach(foto => {
                    const rutaWeb = foto.RutaArchivo.replace(/\\/g, '/');
                    const urlCompleta = construirUrlArchivo(rutaWeb);
                    urlsParaDescargar.push(`'${urlCompleta}'`);
                    const tipoFotoEsc = String(foto.TipoDocumento || '').replace(/'/g, "\\'");
                    const dispFoto = (foto.Dispositivo && foto.Dispositivo !== 'Sin datos EXIF')
                        ? foto.Dispositivo
                        : 'Dispositivo no identificado (Sin datos EXIF)';
                    const dispFotoEscapado = dispFoto.replace(/'/g, "\'");

                    htmlContenido += `
                        <a href="${urlCompleta}" target="_blank"
                           onmouseenter="const el = document.getElementById('exifDispositivoTexto'); if(el) el.textContent = '${tipoFotoEsc}: ${dispFotoEscapado}';"
                           onmouseleave="const el = document.getElementById('exifDispositivoTexto'); if(el) el.textContent = '${textoResumenEscapado}';"
                           style="position: relative; border-radius: 8px; overflow: hidden; border: 1px solid var(--border-color); aspect-ratio: 16/9; background: #000; display: block; text-decoration: none;">
                            <img src="${urlCompleta}" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.85; transition: 0.2s;" onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='0.85'">
                            <div style="position: absolute; bottom: 0; width: 100%; background: rgba(0,0,0,0.75); color: white; font-size: 0.7em; padding: 4px; text-align: center; font-weight: bold;">
                                ${foto.TipoDocumento} <span style="font-weight: normal; opacity: 0.85;">(${dispFoto})</span>
                            </div>
                        </a>
                    `;
                });

                htmlContenido += `
                    </div>
                    <div style="background-color: rgba(46, 204, 113, 0.1); border: 1px solid #2ecc71; padding: 10px; border-radius: 6px; display: flex; align-items: center; gap: 12px; margin-bottom: 10px;">
                        <span style="font-size: 1.5em;"><i data-lucide=shield aria-hidden=true></i></span>
                        <div>
                            <strong style="font-size: 0.8em; color: #2ecc71; display: block; margin-bottom: 2px;">Metadatos EXIF Verificados</strong>
                            <span style="font-size: 0.75em; color: var(--text-color);">Dispositivo de captura: <span id="exifDispositivoTexto">${textoResumenExif}</span></span>
                        </div>
                    </div>
                `;
            }

            // 3. Botón de descarga masiva en ZIP
            if (urlsParaDescargar.length > 0) {
                htmlContenido += `
                    <div style="display: flex; justify-content: center; margin-top: 15px;">
                        <button type="button" onclick="descargarArchivosMasivo(${ajusteId}, this)" style="background-color: transparent; color: #3498db; border: 2px solid #3498db; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-weight: bold; width: 100%; transition: 0.3s; display: flex; align-items: center; justify-content: center; gap: 10px;">
                            <i data-lucide=download aria-hidden=true></i> Descargar Todos los Archivos (${urlsParaDescargar.length})
                        </button>
                    </div>
                `;
            }
        }
        modalContenido.innerHTML = htmlContenido;
        window.refreshIcons?.(modalContenido);
    } catch (error) { modalContenido.innerHTML = '<p style="color: #e74c3c;">Error al conectar con el servidor.</p>'; }
}

// ==========================================
// FUNCIÓN: DESCARGA MASIVA EN UN SOLO .ZIP
// ==========================================
async function descargarArchivosMasivo(ajusteId, btnEl = null) {
    const folioActual = (document.getElementById('modalAdminExpId')?.innerText || '').trim();
    if (typeof window.descargarExpedienteZip === 'function') {
        await window.descargarExpedienteZip(ajusteId, folioActual, btnEl);
    } else {
        mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> No se cargó el empaquetador ZIP.", "error");
    }
}

async function guardarEstadoAdmin(ajusteId) {
    const nuevoEstado = document.getElementById('selectEstadoAdmin').value;
    const comentarioObj = document.getElementById('textoRespuestaAdmin');
    const comentario = comentarioObj ? comentarioObj.value.trim() : null;

    try {
        const respuesta = await authFetch(`https://api.aspv.com.mx/api/ajustes/${ajusteId}/estado`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nuevoEstado: nuevoEstado, respuestaAnalista: comentario, remitente: nombreUsuario })
        });

        if (respuesta.ok) {
            mostrarToast(`Expediente actualizado a: ${nuevoEstado}`, "success");
            if (nuevoEstado === 'Concluido') {
                mostrarToast("Generando reporte PDF...", "info");
                await generarReportePDF(ajusteId);
            }
            cerrarModalAdmin();
            cargarTablaAdmin();
            cargarDashboardAdmin();
            revisarNotificaciones();
        } else { mostrarToast("Error al actualizar el estado.", "error"); }
    } catch (error) { console.error("Error de red:", error); }
}

async function generarReportePDF(ajusteId) {
    try {
        const resInfo = await authFetch(`https://api.aspv.com.mx/api/ajustes/${ajusteId}`);
        const resDocs = await authFetch(`https://api.aspv.com.mx/api/documentos/${ajusteId}`);
        const info = await resInfo.json();
        let datosDocs = { documentos: [] };
        if (resDocs.ok) datosDocs = await resDocs.json();

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.setTextColor(26, 35, 126);
        doc.text("ASPV - Reporte de Cierre de Siniestro", 20, 20);
        doc.setLineWidth(0.5); doc.setDrawColor(26, 35, 126); doc.line(20, 25, 190, 25);
        doc.setFontSize(12); doc.setTextColor(0, 0, 0);
        doc.text(`ID de Expediente Original: #${ajusteId}`, 20, 35);
        doc.text(`Fecha de Resolución: ${new Date().toLocaleDateString('es-MX')}`, 20, 45);
        doc.text(`Estado Final: ${info.estado}`, 20, 55);
        doc.setFont("helvetica", "italic"); doc.text(`Nota de Rendimiento:`, 20, 65);
        doc.setFont("helvetica", "normal"); doc.setTextColor(info.penalizado ? 231 : 46, info.penalizado ? 76 : 204, info.penalizado ? 60 : 113);
        doc.text(info.alertaUI, 20, 72, { maxWidth: 170 });

        const filas = [];
        datosDocs.documentos.forEach(docInfo => {
            const estadoArchivo = docInfo.RutaArchivo === 'NO_REQUERIDO' ? 'Omitido (N/A)' : 'Entregado (En BD)';
            filas.push([ETIQUETAS_DOCUMENTOS[docInfo.TipoDocumento] || docInfo.TipoDocumento, estadoArchivo]);
        });

        doc.autoTable({ startY: 85, head: [['Tipo de Documento', 'Estado de Entrega']], body: filas, headStyles: { fillColor: [26, 35, 126] }, theme: 'grid' });
        doc.save(`Expediente_ASPV_Original_${ajusteId}.pdf`);
    } catch (error) { mostrarToast("El expediente se cerró, pero hubo un error generando el PDF.", "warning"); }
}

function cerrarModalAdmin() { document.getElementById('modalAdmin').style.display = 'none'; }

let filtroPendientesActivo = false;

function toggleFiltroPendientes() {
    filtroPendientesActivo = !filtroPendientesActivo;
    actualizarEstiloBotonPendientes();
    if (filtroPendientesActivo && vistaBandejaActual !== 'activos') {
        cambiarVistaBandeja('activos');
        return;
    }
    filtrarTablaAdmin();
}

function normalizarTexto(texto) {
    return (texto || '').toString().toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

function filtrarTablaAdmin() {
    const buscadorEl = document.getElementById('buscadorAdmin');
    const textoBuscador = normalizarTexto(buscadorEl ? buscadorEl.value : '');
    const estadoSeleccionado = (document.getElementById('filtroEstado').value || '').toLowerCase();
    const contenedor = document.getElementById('contenedorTablasSiniestros');
    if (!contenedor) return;

    const hayTexto = textoBuscador !== '';
    const hayFiltroEstado = estadoSeleccionado !== '';
    const filtroActivo = hayTexto || hayFiltroEstado || filtroPendientesActivo;

    const grupos = contenedor.querySelectorAll('.grupo-ajustador');

    for (const grupo of grupos) {
        const nombreAjustador = normalizarTexto(grupo.getAttribute('data-ajustador') || '');
        const filas = grupo.querySelectorAll('tbody tr');
        let filasVisibles = 0;

        for (const fila of filas) {
            const textoFila = normalizarTexto(fila.textContent || fila.innerText);
            const textoCompleto = `${nombreAjustador} ${textoFila}`;
            const estadoFila = fila.getAttribute('data-estado') || '';
            const textoEstado = estadoFila.toLowerCase();
            const esPendienteActivo = esExpedientePendienteActivo({ Estado: estadoFila });

            const coincideTexto = !hayTexto || textoCompleto.indexOf(textoBuscador) > -1;
            const coincideEstado = !hayFiltroEstado || textoEstado.indexOf(estadoSeleccionado) > -1;
            const coincidePendiente = !filtroPendientesActivo || esPendienteActivo;

            if (coincideTexto && coincideEstado && coincidePendiente) {
                fila.style.display = '';
                filasVisibles++;
            } else {
                fila.style.display = 'none';
            }
        }

        // Ocultar los grupos que no tienen ninguna fila coincidente.
        grupo.style.display = filasVisibles === 0 ? 'none' : '';

        // Con un filtro activo, auto-expande solo los grupos con coincidencias para que el
        // resultado quede visible al instante; sin filtro, deja todo colapsado (acordeón por defecto).
        setGrupoAbierto(grupo, filtroActivo ? filasVisibles > 0 : false);
    }

    // Vista "Nuevos" (tarjetas tipo correo): filtra y oculta encabezados de fecha sin coincidencias.
    const tarjetasNuevos = contenedor.querySelectorAll('.nuevo-card');
    if (tarjetasNuevos.length > 0) {
        for (const tarjeta of tarjetasNuevos) {
            const textoCard = normalizarTexto(tarjeta.textContent || tarjeta.innerText);
            const estadoCard = tarjeta.getAttribute('data-estado') || '';
            const textoEstado = estadoCard.toLowerCase();
            const coincideTexto = !hayTexto || textoCard.indexOf(textoBuscador) > -1;
            const coincideEstado = !hayFiltroEstado || textoEstado.indexOf(estadoSeleccionado) > -1;
            const coincidePendiente = !filtroPendientesActivo || esExpedientePendienteActivo({ Estado: estadoCard });
            tarjeta.style.display = (coincideTexto && coincideEstado && coincidePendiente) ? '' : 'none';
        }
        contenedor.querySelectorAll('.nuevos-grupo').forEach(grupoNuevos => {
            const hayVisibles = Array.from(grupoNuevos.querySelectorAll('.nuevo-card')).some(c => c.style.display !== 'none');
            grupoNuevos.style.display = hayVisibles ? '' : 'none';
        });
    }
}

let accionPendiente = null;
let idObjetivo = null;
let datoExtra = null;

function preguntarAccion(id, dato, tipoAccion) {
    accionPendiente = tipoAccion; idObjetivo = id; datoExtra = dato;
    const btnConfirmar = document.getElementById('btnConfirmarAccion');
    if (tipoAccion === 'eliminarExpediente') {
        document.getElementById('textoConfirmacion').innerText = `¿Estás seguro de que deseas eliminar permanentemente el expediente ${dato} y todos sus archivos? Esta acción no se puede deshacer.`;
        if (btnConfirmar) btnConfirmar.innerText = 'Sí, eliminar';
    } else {
        document.getElementById('textoConfirmacion').innerText = `¿Estás seguro de que quieres rechazar el documento ${dato}? El Ajustador tendrá que subirlo obligatoriamente.`;
        if (btnConfirmar) btnConfirmar.innerText = 'Sí, Confirmar';
    }
    document.getElementById('modalConfirmacion').style.display = 'flex';
}

function cancelarAccion() {
    document.getElementById('modalConfirmacion').style.display = 'none';
    accionPendiente = null;
}

async function confirmarAccion() {
    document.getElementById('modalConfirmacion').style.display = 'none';
    if (accionPendiente === 'rechazar') {
        const textarea = document.getElementById('textoRespuestaAdmin');
        const textoGuardado = textarea ? textarea.value : '';
        try {
            const res = await authFetch(`https://api.aspv.com.mx/api/documentos/rechazar/${idObjetivo}/${datoExtra}`, { method: 'DELETE' });
            if(res.ok) {
                mostrarToast(`Documento ${datoExtra} rechazado.`, "success");
                evaluarExpediente(idObjetivo, textoGuardado);
                revisarNotificaciones();
            }
        } catch(error) { console.error("Error rechazando doc:", error); }
    } else if (accionPendiente === 'eliminarExpediente') {
        try {
            const res = await authFetch(`https://api.aspv.com.mx/api/ajustes/${idObjetivo}`, { method: 'DELETE' });
            if (res.ok) {
                mostrarToast(`<i data-lucide=check-circle-2 aria-hidden=true></i> Expediente ${datoExtra} eliminado permanentemente.`, "success");
                cargarTablaAdmin();
                cargarDashboardAdmin();
            } else {
                const err = await res.json().catch(() => ({}));
                mostrarToast(`<i data-lucide=circle-x aria-hidden=true></i> Error al eliminar: ${err.error || 'Sin permisos o fallo del servidor.'}`, "error");
            }
        } catch (error) {
            console.error("Error eliminando expediente:", error);
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de conexión al eliminar el expediente.", "error");
        }
    }
}

async function revisarNotificaciones() {
    const rol = localStorage.getItem('aspv_rol');
    const idUsuario = localStorage.getItem('aspv_id') || 0;
    if (!rol) return;
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/notificaciones/${rol}/${idUsuario}`);
        if (res.ok) {
            const datos = await res.json();
            const badge = document.getElementById('badgeNotificaciones');
            const listaUI = document.getElementById('listaNotificacionesUI');
            if (badge && listaUI) {
                if (datos.pendientes > 0) {
                    badge.innerText = datos.pendientes; badge.style.display = 'block'; listaUI.innerHTML = '';
                    datos.detalle.forEach(noti => {
                        const fecha = new Date(noti.Fecha).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                        const li = document.createElement('li');
                        li.style.cssText = 'padding: 15px; border-bottom: 1px solid var(--border-color); display: flex; gap: 15px; align-items: flex-start; transition: background 0.2s;';
                        li.innerHTML = `<div style="font-size: 1.5em; flex-shrink: 0;"><i data-lucide=message-square aria-hidden=true></i></div><div style="flex-grow: 1;"><p style="margin: 0 0 5px 0; font-size: 0.9em; color: var(--text-color);"><strong>${noti.Remitente}</strong> ${noti.Mensaje}</p><span style="font-size: 0.75em; color: var(--text-muted);">${fecha}</span></div><div class="punto-azul" style="width: 10px; height: 10px; background-color: var(--primary-color); border-radius: 50%; margin-top: 5px; flex-shrink: 0;"></div>`;
                        listaUI.appendChild(li);
                    });
                    window.refreshIcons?.(listaUI);
                } else {
                    badge.style.display = 'none';
                    listaUI.innerHTML = `<li style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 0.9em;">No tienes notificaciones nuevas</li>`;
                }
            }
        }
    } catch (error) {}
}

// ==========================================
// 3. EXCEL (NUEVO EXCELJS)
// ==========================================
async function exportarExcel() {
    try {
        mostrarToast("<i data-lucide=hourglass aria-hidden=true></i> Generando archivo Excel con diseño...", "info");

        const res = await authFetch('https://api.aspv.com.mx/api/exportar-excel');

        if (res.ok) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download = `Reporte_Detallado_ASPV_${new Date().toLocaleDateString('es-MX')}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();

            window.URL.revokeObjectURL(url);
            mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Exportación a Excel completada.", "success");
        } else {
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error al generar el Excel en el servidor.", "error");
        }
    } catch (error) {
        console.error("Error exportando a Excel:", error);
        mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de red al intentar descargar.", "error");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById('nombreUsuarioUI').innerText = `Hola, ${nombreUsuario}`;
    cargarDashboardAdmin();
    cargarTablaAdmin();

    const marcarBtn = document.getElementById('marcarLeidasBtn');
    if (marcarBtn) {
        marcarBtn.addEventListener('click', async () => {
            const rol = localStorage.getItem('aspv_rol');
            const idUsuario = localStorage.getItem('aspv_id') || 0;
            try {
                await authFetch(`https://api.aspv.com.mx/api/notificaciones/leidas/${rol}/${idUsuario}`, { method: 'PUT' });
                document.getElementById('badgeNotificaciones').style.display = 'none';
                document.getElementById('listaNotificacionesUI').innerHTML = `<li style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 0.9em;">No tienes notificaciones nuevas</li>`;
            } catch(e) {}
        });
    }

    revisarNotificaciones();
    setInterval(revisarNotificaciones, 10000);

    if ('Notification' in window) {
        const solicitarPermiso = () => {
            if (Notification.permission === 'default') {
                Notification.requestPermission().then((permiso) => {
                    const btnPermiso = document.getElementById('btnPermisoNotificaciones');
                    if (btnPermiso && permiso !== 'default') btnPermiso.remove();
                });
            }
        };
        const campana = document.getElementById('contenedorCampana');
        if (campana) campana.addEventListener('click', solicitarPermiso);

        const lista = document.getElementById('listaNotificacionesUI');
        if (lista && lista.parentNode && Notification.permission === 'default' && !document.getElementById('btnPermisoNotificaciones')) {
            const btn = document.createElement('button');
            btn.id = 'btnPermisoNotificaciones';
            btn.type = 'button';
            btn.innerHTML = '<i data-lucide=bell aria-hidden=true></i> Activar avisos de escritorio';
            btn.style.cssText = 'width: 100%; padding: 8px 12px; background: var(--primary-color); color: white; border: none; cursor: pointer; font-size: 0.8em; font-weight: bold;';
            btn.addEventListener('click', (e) => { e.stopPropagation(); solicitarPermiso(); });
            lista.parentNode.insertBefore(btn, lista);
        }
    }
});

// ==========================================
// SOCKET.IO: NOTIFICACIONES EN TIEMPO REAL
// ==========================================
if (typeof io !== 'undefined') {
    const socket = window.socket || io("https://api.aspv.com.mx", { auth: { token: localStorage.getItem('token') } });
    window.socket = socket;

    const registrarUsuarioSocket = () => {
        const uid = localStorage.getItem('aspv_id');
        if (uid) socket.emit("registerUser", uid);
    };
    socket.on("connect", registrarUsuarioSocket);
    if (socket.connected) registrarUsuarioSocket();

    socket.on('nuevaNotificacion', (noti) => {
        const mensaje = (noti && (noti.Mensaje || noti.mensaje)) || 'Tienes una nueva alerta operativa';
        revisarNotificaciones();
        mostrarToast(mensaje, 'info');
        if (window.Notification && Notification.permission === 'granted') {
            new Notification('ASPV - Nueva Notificación', { body: mensaje });
        }
    });

    // Recargar la Bandeja de Revisión cuando un ajustador resuba documentos (correcciones pendientes).
    socket.on('expedienteActualizado', () => {
        cargarTablaAdmin();
        cargarDashboardAdmin();
    });

    socket.on('siniestro:actualizado', () => {
        cargarTablaAdmin();
        cargarDashboardAdmin();
    });
}

// ==========================================
// PERFIL DE USUARIO (UNIVERSAL)
// ==========================================
const miUsuarioIdGbl = localStorage.getItem('aspv_id');

async function cargarDatosPerfil() {
    if (!miUsuarioIdGbl) return;
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/perfil/${miUsuarioIdGbl}`);
        if (res.ok) {
            const perfil = await res.json();

            // Actualizar la foto en el header (si existe)
            const avatarUrl = perfil.FotoPerfil ? construirUrlArchivo(perfil.FotoPerfil) : 'assets/img/LogoASPV.jpg';
            const avatarHeader = document.getElementById('avatarHeader');
            if (avatarHeader) avatarHeader.src = avatarUrl;

            // Llenar el modal (si existe en el DOM actual)
            const previewFoto = document.getElementById('previewFotoPerfil');
            if (previewFoto) previewFoto.src = avatarUrl;

            const correoInput = document.getElementById('correoPerfil');
            if (correoInput) correoInput.value = perfil.Correo;

            const telInput = document.getElementById('telefonoPerfil');
            if (telInput) telInput.value = perfil.Telefono || '';
        }
    } catch (error) { console.error("Error al cargar perfil", error); }
}

function abrirModalPerfil() {
    const modal = document.getElementById('modalPerfil');
    if (modal) modal.style.display = 'flex';
}

function cerrarModalPerfil() {
    const modal = document.getElementById('modalPerfil');
    if (modal) modal.style.display = 'none';
}

// Vista previa de la foto
const inputFoto = document.getElementById('inputFotoPerfil');
if (inputFoto) {
    inputFoto.addEventListener('change', function(e) {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = function(ev) { document.getElementById('previewFotoPerfil').src = ev.target.result; }
            reader.readAsDataURL(e.target.files[0]);
        }
    });
}

// Guardar en Base de Datos
const formPerfil = document.getElementById('formPerfil');
if (formPerfil) {
    formPerfil.addEventListener('submit', async (e) => {
        e.preventDefault();
        mostrarToast("Guardando perfil...", "info");

        const formData = new FormData();
        formData.append('telefono', document.getElementById('telefonoPerfil').value.trim());

        const foto = document.getElementById('inputFotoPerfil').files[0];
        if (foto) formData.append('fotoPerfil', foto);

        try {
            const res = await authFetch(`https://api.aspv.com.mx/api/perfil/${miUsuarioIdGbl}`, {
                method: 'POST',
                body: formData
            });

            if (res.ok) {
                mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Perfil actualizado.", "success");
                cargarDatosPerfil(); // Recarga la foto
                cerrarModalPerfil();
            } else {
                mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error al guardar perfil.", "error");
            }
        } catch (error) {
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de red.", "error");
        }
    });
}

// Llamar automáticamente al entrar
document.addEventListener("DOMContentLoaded", () => {
    cargarDatosPerfil();
});
