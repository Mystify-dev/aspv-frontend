// ==========================================
// FUNCIÓN GLOBAL: TOASTS ANIMADOS
// ==========================================
function construirUrlArchivo(ruta) {
    const valor = String(ruta || '').trim().replace(/\\/g, '/');
    if (/^https?:\/\//i.test(valor)) return valor;
    return `https://api.aspv.com.mx/${valor.replace(/^\/+/, '')}`;
}

function escaparHtml(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[caracter]);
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

// ==========================================
// SEGURIDAD Y CONTROL DE ACCESO (ELENA, JOSÉ LLERGOS Y SUPERADMIN)
// ==========================================
const rolUsuario = localStorage.getItem('aspv_rol');
const nombreUsuario = localStorage.getItem('aspv_nombre') || '';
const miUsuarioIdGbl = localStorage.getItem('aspv_id');
const nombreNormalizado = nombreUsuario.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

const permitidoCobranza = rolUsuario === 'SuperAdmin' ||
    rolUsuario === 'Analista de Pagos' ||
    nombreNormalizado.includes('ELENA') ||
    nombreNormalizado.includes('LLERGOS');

if (!rolUsuario || !permitidoCobranza) {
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
// ACCESIBILIDAD Y UTILIDADES
// ==========================================
function sincronizarTemaFlatpickr(esOscuro) {
    const linkDark = document.getElementById('flatpickrDarkTheme');
    if (linkDark) linkDark.disabled = !esOscuro;
}

function aplicarPreferencias() {
    const temaGuardado = localStorage.getItem('aspv_tema');
    const textoGuardado = localStorage.getItem('aspv_texto');
    const esOscuro = temaGuardado === 'dark';
    if (esOscuro) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    sincronizarTemaFlatpickr(esOscuro);
    if (textoGuardado) document.documentElement.setAttribute('data-text', textoGuardado);
}
aplicarPreferencias();

function cambiarTema(tema) {
    if (tema === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('aspv_tema', 'dark');
        sincronizarTemaFlatpickr(true);
    } else {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('aspv_tema', 'light');
        sincronizarTemaFlatpickr(false);
    }
}
function cambiarTexto(tamano) {
    document.documentElement.setAttribute('data-text', tamano);
    localStorage.setItem('aspv_texto', tamano);
}

const fmtMXN = (valor) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(valor) || 0);
const ETIQUETAS_DOCUMENTOS_COBRANZA = {
    INVENTARIO: 'Inventario',
    RECUPERACION_DOCUMENTO_SIPAC: 'Recuperación de documento (SIPAC)',
    RECUPERACION_DOCUMENTO_TRADICIONAL: 'Recuperación de documento (Tradicional)'
};

function formatearFechaDDMMYYYY(fecha) {
    if (!fecha) return '-';
    const str = String(fecha).trim();
    const matchISO = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchISO) return `${matchISO[3]}/${matchISO[2]}/${matchISO[1]}`;
    const matchMX = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (matchMX) return str;
    const d = new Date(str);
    if (isNaN(d.getTime())) return str;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function formatearFechaInputISO(fecha) {
    if (!fecha) return '';
    if (fecha instanceof Date && !isNaN(fecha.getTime())) {
        return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
    }
    const str = String(fecha).trim();
    const matchISO = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchISO) return `${matchISO[1]}-${matchISO[2]}-${matchISO[3]}`;
    const matchMX = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (matchMX) return `${matchMX[3]}-${matchMX[2]}-${matchMX[1]}`;
    const d = new Date(str);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parsearFechaDDMMYYYYaISO(fechaTxt) {
    const str = String(fechaTxt || '').trim();
    if (!str) return null;
    const m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    return null;
}

// ==========================================
// DATOS GLOBALES DE COBRANZA Y EXPEDIENTES
// ==========================================
let baseCobranza = [];
let baseExpedientes = [];
let cobranzaFiltrada = [];
let pendientesFacturarLista = [];
let pendientesSeleccionados = new Set();
let siniestrosSeleccionadosFactura = [];
let agruparPorAjustador = false;
let fpFiltroFechaDesde = null;
let fpFiltroFechaHasta = null;

function obtenerAjustadorExpediente(exp) {
    const nombre = exp && (exp.AjustadorNombre || exp.ajustador_nombre || exp.Ajustador || exp.ajustador);
    return nombre && String(nombre).trim() !== '' ? String(nombre).trim().toUpperCase() : 'SIN ASIGNAR';
}

function obtenerFolioRealExp(exp) {
    const f = exp && (exp.FolioAseguradora || exp.folioAseguradora || exp.folio || exp.Folio || exp.NumeroSiniestro);
    if (f && String(f).trim() !== '') return String(f).trim().toUpperCase();
    const id = exp ? (exp.AjusteID ?? exp.ajusteId ?? exp.id ?? '') : '';
    return `SIN-${String(id).padStart(3, '0')}`;
}

function normalizarRegistroCobranza(r) {
    const folioSiniestro = r.Siniestro ??
        r.siniestro ??
        r.folio_siniestro ??
        r.folioSiniestro ??
        r.FolioSiniestro ??
        r.siniestro_folio ??
        r.SiniestroFolio ??
        r.folio_aseguradora ??
        r.FolioAseguradora ??
        r.folio ??
        r.Folio ??
        r.SINIESTRO ??
        '';
    return {
        id: r.ID ?? r.CobranzaFacturaID ?? r.cobranza_factura_id ??
            r.CobranzaID ?? r.cobranza_id ?? r.FacturaID ??
            r.factura_id ?? r.id_factura ?? r.id,
        clave: r.Clave ?? r.clave ?? r.CLAVE ?? '',
        fechaFactura: r.FechaFactura ?? r.fecha_factura ?? r.fechaFactura ?? '',
        compania: (r.Compania ?? r.compania ?? r.Seguro ?? r.COMPAÑÍA ?? '').toUpperCase(),
        siniestro: String(folioSiniestro ?? '').trim().toUpperCase(),
        ajusteId: r.AjusteID ?? r.siniestro_id ?? r.ajuste_id_vinculado ?? r.ajuste_id ?? r.ajusteId ?? null,
        ajustesIds: r.AjustesIDs ?? r.ajustes_ids ?? r.siniestros_ids ?? [],
        factura: String(r.Factura ?? r.factura ?? r.numero_factura ?? r.FACTURA ?? '').trim().toUpperCase(),
        folioFiscal: (r.FolioFiscal ?? r.folio_fiscal ?? r.UUID ?? r.uuid ?? '').toUpperCase(),
        km: parseFloat(r.KM ?? r.Kilometros ?? r.km ?? 0) || 0,
        subtotal: parseFloat(r.Subtotal ?? r.subtotal ?? 0) || 0,
        iva: parseFloat(r.IVA ?? r.iva ?? 0) || 0,
        total: parseFloat(r.Total ?? r.total ?? 0) || 0,
        tramite: (r.Tramite ?? r.tramite ?? '').toUpperCase(),
        ajustador: (r.ajustador_cobranza ?? r.AjustadorCobranza ?? r.AjustadorNombre ?? r.ajustador_nombre ?? r.Ajustador ?? r.ajustador ?? '').toString().trim().toUpperCase(),
        analista: (r.Analista ?? r.analista_compania ?? r.analista ?? '').toUpperCase(),
        sipac: (r.Sipac ?? r.SIPAC ?? r.sipac ?? '').toUpperCase(),
        estatus: String(r.Estatus ?? r.estatus ?? 'PENDIENTE').trim().toUpperCase().replace(/_/g, ' '),
        fechaPago: r.FechaPago ?? r.fecha_pago ?? r.fechaPago ?? '',
        numeroTransaccion: (r.NumeroTransaccion ?? r.numero_transaccion ?? r.transaccion ?? '').toUpperCase(),
        complemento: (r.Complemento ?? r.complemento ?? '').toUpperCase(),
        observaciones: r.Observaciones ?? r.observaciones ?? '',
        esPendienteFacturar: Boolean(r.es_pendiente_facturar ?? r.esPendienteFacturar),
        evidenciaCompleta: r.EvidenciaCompleta ?? r.evidencia_completa ?? null,
        totalFotos: r.TotalFotos ?? r.total_fotos ?? null
    };
}

function resolverAjustadorCobranza(reg) {
    if (reg.ajustador && reg.ajustador !== 'SIN ASIGNAR') return reg.ajustador;

    const encontrados = new Set();
    const idsBuscados = new Set();
    if (reg.ajusteId !== null && reg.ajusteId !== undefined && reg.ajusteId !== '') {
        idsBuscados.add(String(reg.ajusteId));
    }
    let arrIds = reg.ajustesIds;
    if (typeof arrIds === 'string' && arrIds.trim()) {
        try { arrIds = JSON.parse(arrIds); } catch (e) { arrIds = arrIds.split(','); }
    }
    if (Array.isArray(arrIds)) {
        arrIds.forEach(id => { if (id !== null && id !== undefined && String(id).trim()) idsBuscados.add(String(id).trim()); });
    }

    const foliosBuscados = new Set(
        (reg.siniestro || '').split(',').map(f => f.trim().toUpperCase()).filter(Boolean)
    );

    baseExpedientes.forEach(e => {
        const idStr = String(e.AjusteID);
        const folioAseg = String(e.FolioAseguradora || '').trim().toUpperCase();
        const folioSin = `SIN-${idStr.padStart(3, '0')}`;
        if (idsBuscados.has(idStr) || (folioAseg && foliosBuscados.has(folioAseg)) || foliosBuscados.has(folioSin)) {
            const aj = obtenerAjustadorExpediente(e);
            if (aj && aj !== 'SIN ASIGNAR') encontrados.add(aj);
        }
    });

    if (encontrados.size > 0) return Array.from(encontrados).join(', ');
    return reg.ajustador || 'SIN ASIGNAR';
}

function obtenerFechaCobranza(reg) {
    if (reg.fechaFactura) return reg.fechaFactura;

    const idsBuscados = new Set();
    if (reg.ajusteId !== null && reg.ajusteId !== undefined && reg.ajusteId !== '') {
        idsBuscados.add(String(reg.ajusteId));
    }
    let ids = reg.ajustesIds;
    if (typeof ids === 'string' && ids.trim()) {
        try { ids = JSON.parse(ids); } catch (e) { ids = ids.split(','); }
    }
    if (Array.isArray(ids)) {
        ids.forEach(id => {
            if (id !== null && id !== undefined && String(id).trim()) idsBuscados.add(String(id).trim());
        });
    }

    const foliosBuscados = new Set((reg.siniestro || '').split(',').map(f => f.trim().toUpperCase()).filter(Boolean));
    const expediente = baseExpedientes.find(exp => {
        const id = String(exp.AjusteID ?? exp.ajuste_id ?? '');
        const folioAseguradora = String(exp.FolioAseguradora || exp.folioAseguradora || '').trim().toUpperCase();
        const folioInterno = `SIN-${id.padStart(3, '0')}`;
        return idsBuscados.has(id) || (folioAseguradora && foliosBuscados.has(folioAseguradora)) || foliosBuscados.has(folioInterno);
    });
    return expediente ? (expediente.FechaOcurrencia ?? expediente.fecha_ocurrencia ?? '') : '';
}

function obtenerFechaCobranzaISO(reg) {
    return formatearFechaInputISO(obtenerFechaCobranza(reg));
}

function obtenerFolioFiscalVisible(reg) {
    if (!reg.folioFiscal) return '-';
    return reg.folioFiscal.length > 14
        ? `${reg.folioFiscal.slice(0, 8)}…${reg.folioFiscal.slice(-4)}`
        : reg.folioFiscal;
}

function obtenerObservacionesCobranza(reg) {
    return [
        reg.numeroTransaccion ? `[TX: ${reg.numeroTransaccion}]` : '',
        reg.observaciones || ''
    ].filter(Boolean).join(' ') || '-';
}

function poblarFiltroAjustadores() {
    const sel = document.getElementById('filtroAjustador');
    if (!sel) return;
    const valorPrevio = sel.value;
    const nombres = new Set();

    baseCobranza.forEach(r => {
        (r.ajustador || '').split(',').forEach(part => {
            const limpio = part.trim().toUpperCase();
            if (limpio && limpio !== 'SIN ASIGNAR') nombres.add(limpio);
        });
    });

    const ordenados = Array.from(nombres).sort((a, b) => a.localeCompare(b, 'es'));
    sel.innerHTML = '<option value=""> Todos los ajustadores</option>' +
        ordenados.map(n => `<option value="${n}">${n}</option>`).join('');

    if (valorPrevio && ordenados.includes(valorPrevio)) {
        sel.value = valorPrevio;
    }
}

function poblarFiltroMesesCobranza() {
    const sel = document.getElementById('filtroMesCobranza');
    if (!sel) return;
    const valorPrevio = sel.value;
    const meses = new Set();
    baseCobranza.forEach(reg => {
        const fechaISO = obtenerFechaCobranzaISO(reg);
        if (fechaISO) meses.add(fechaISO.slice(0, 7));
    });

    const opciones = Array.from(meses).sort((a, b) => b.localeCompare(a));
    sel.innerHTML = '<option value=""> Todos los meses</option>' + opciones.map(mes => {
        const [anio, numeroMes] = mes.split('-').map(Number);
        const etiquetaMes = new Date(anio, numeroMes - 1, 1)
            .toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
        const etiqueta = etiquetaMes.charAt(0).toLocaleUpperCase('es-MX') + etiquetaMes.slice(1);
        return `<option value="${mes}">${etiqueta}</option>`;
    }).join('');
    if (opciones.includes(valorPrevio)) sel.value = valorPrevio;
}

function evaluarIndicadorExpediente(reg) {
    // 1. Si el backend ya entrega EvidenciaCompleta o TotalFotos
    if (reg.evidenciaCompleta === true || reg.evidenciaCompleta === 1) {
        return { ok: true, title: 'Expediente completo (10+ fotos y documentos)' };
    }
    if (reg.evidenciaCompleta === false || reg.evidenciaCompleta === 0) {
        return { ok: false, title: 'Falta evidencia o documentos pendientes del ajustador' };
    }

    // 2. Cruzar con lista de expedientes cargada
    const exp = baseExpedientes.find(e =>
        (reg.ajusteId && String(e.AjusteID) === String(reg.ajusteId)) ||
        (reg.siniestro && (
            String(e.FolioAseguradora || '').toUpperCase() === reg.siniestro ||
            `SIN-${String(e.AjusteID).padStart(3, '0')}` === reg.siniestro
        ))
    );

    if (!exp) {
        return { ok: null, title: 'Sin expediente vinculado en lista' };
    }

    const fotosCount = Number(exp.TotalFotos ?? exp.total_fotos ?? exp.CantidadFotos ?? -1);
    const docsPendientes = Number(exp.DocumentosPendientes ?? exp.docs_pendientes ?? 0);

    if (fotosCount >= 0) {
        if (fotosCount >= 10 && docsPendientes === 0) {
            return { ok: true, title: `Expediente completo (${fotosCount} fotos y documentos OK)` };
        }
        return { ok: false, title: `Evidencia incompleta (${fotosCount}/10 fotos${docsPendientes > 0 ? `, ${docsPendientes} docs pendientes` : ''})` };
    }

    if (exp.Estado === 'Concluido') {
        return { ok: true, title: 'Expediente concluido y validado por auditoría' };
    }
    return { ok: false, title: `Expediente en estado "${exp.Estado}" — revisar evidencia/documentos` };
}

function tieneExpedienteAsociadoCobranza(reg) {
    if (baseExpedientes.length === 0) return true;

    const idsBuscados = new Set();
    if (reg.ajusteId !== null && reg.ajusteId !== undefined && reg.ajusteId !== '') {
        idsBuscados.add(String(reg.ajusteId));
    }
    let arrIds = reg.ajustesIds;
    if (typeof arrIds === 'string' && arrIds.trim()) {
        try { arrIds = JSON.parse(arrIds); } catch (e) { arrIds = arrIds.split(','); }
    }
    if (Array.isArray(arrIds)) {
        arrIds.forEach(id => {
            if (id !== null && id !== undefined && String(id).trim()) idsBuscados.add(String(id).trim());
        });
    }

    const foliosBuscados = new Set(
        (reg.siniestro || '').split(',').map(f => f.trim().toUpperCase()).filter(Boolean)
    );

    return baseExpedientes.some(exp => {
        const idStr = String(exp.AjusteID ?? exp.ajuste_id ?? '');
        const folioAseg = String(exp.FolioAseguradora || exp.folioAseguradora || '').trim().toUpperCase();
        const folioSin = `SIN-${idStr.padStart(3, '0')}`;
        return idsBuscados.has(idStr) || (folioAseg && foliosBuscados.has(folioAseg)) || foliosBuscados.has(folioSin);
    });
}

async function cargarDatosCobranza() {
    try {
        const [resCobranza, resExp] = await Promise.all([
            authFetch('https://api.aspv.com.mx/api/cobranza').catch(() => null),
            authFetch('https://api.aspv.com.mx/api/lista-expedientes').catch(() => null)
        ]);

        if (resExp && resExp.ok) {
            const dataExp = await resExp.json();
            baseExpedientes = Array.isArray(dataExp) ? dataExp : [];
        }

        if (resCobranza && resCobranza.ok) {
            const dataCob = await resCobranza.json();
            const lista = Array.isArray(dataCob) ? dataCob : (dataCob.facturas || dataCob.data || []);
            baseCobranza = lista
                .map(r => {
                    const norm = normalizarRegistroCobranza(r);
                    norm.ajustador = resolverAjustadorCobranza(norm);
                    return norm;
                })
                .filter(r => {
                    if (r.esPendienteFacturar) return true;
                    if (obtenerEstatusNormalizadoCobranza(r) === 'PENDIENTE' && !tieneExpedienteAsociadoCobranza(r)) {
                        return false;
                    }
                    return true;
                });
        } else {
            baseCobranza = [];
        }

        poblarFiltroAjustadores();
        poblarFiltroMesesCobranza();
        aplicarFiltrosCobranza();
    } catch (error) {
        console.error("Error cargando cobranza:", error);
        const tbody = document.getElementById('tbodyCobranza');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="18" style="text-align:center; padding:25px; color:#e74c3c;">Error al conectar con el módulo de cobranza.</td></tr>';
        }
    }
}

function aplicarFiltrosCobranza() {
    const q = (document.getElementById('buscadorCobranza')?.value || '').trim().toLowerCase();
    const comp = (document.getElementById('filtroCompania')?.value || '').toUpperCase();
    const aj = (document.getElementById('filtroAjustador')?.value || '').toUpperCase();
    const est = (document.getElementById('filtroEstatus')?.value || 'TODOS').toUpperCase();
    const mes = document.getElementById('filtroMesCobranza')?.value || '';
    const desde = parsearFechaDDMMYYYYaISO(document.getElementById('filtroFechaDesde')?.value);
    const hasta = parsearFechaDDMMYYYYaISO(document.getElementById('filtroFechaHasta')?.value);

    cobranzaFiltrada = baseCobranza.filter(r => {
        if (comp && r.compania !== comp) return false;
        const fechaFacturaISO = obtenerFechaCobranzaISO(r);
        if (mes && (!fechaFacturaISO || fechaFacturaISO.slice(0, 7) !== mes)) return false;
        if (desde && (!fechaFacturaISO || fechaFacturaISO < desde)) return false;
        if (hasta && (!fechaFacturaISO || fechaFacturaISO > hasta)) return false;
        if (est !== 'TODOS' && r.estatus !== est) return false;
        if (aj) {
            const listaAj = (r.ajustador || '').split(',').map(s => s.trim().toUpperCase());
            if (!listaAj.includes(aj)) return false;
        }
        if (q) {
            const haystack = `${r.clave} ${r.compania} ${r.siniestro} ${r.factura} ${r.folioFiscal} ${r.tramite} ${r.ajustador} ${r.analista} ${r.observaciones}`.toLowerCase();
            if (!haystack.includes(q)) return false;
        }
        return true;
    });

    actualizarKPIsCobranza(cobranzaFiltrada);
    renderizarTablaCobranza(cobranzaFiltrada);
    renderizarPendientesFacturar(comp, q, aj);
}

// ==========================================
// BANDEJA: SINIESTROS CONCLUIDOS PENDIENTES DE FACTURAR
// ==========================================
function obtenerIdsYFoliosFacturados() {
    const ids = new Set();
    const folios = new Set();

    baseCobranza.forEach(r => {
        if (r.estatus === 'CANCELADO' || r.esPendienteFacturar) return;
        if (r.ajusteId !== null && r.ajusteId !== undefined && r.ajusteId !== '') {
            ids.add(String(r.ajusteId));
        }
        let arrIds = r.ajustesIds;
        if (typeof arrIds === 'string' && arrIds.trim()) {
            try { arrIds = JSON.parse(arrIds); } catch (e) { arrIds = arrIds.split(','); }
        }
        if (Array.isArray(arrIds)) {
            arrIds.forEach(id => { if (id !== null && id !== undefined && String(id).trim()) ids.add(String(id).trim()); });
        }
        if (r.siniestro) {
            r.siniestro.split(',').forEach(f => {
                const limpio = f.trim().toUpperCase();
                if (limpio) folios.add(limpio);
            });
        }
    });

    return { ids, folios };
}

function renderizarPendientesFacturar(filtroCompania = '', filtroTexto = '', filtroAjustador = '') {
    const tbody = document.getElementById('tbodyPendientesFacturar');
    const contador = document.getElementById('contadorPendientesFacturar');
    const checkAll = document.getElementById('checkTodosPendientes');
    if (!tbody) return;

    const { ids, folios } = obtenerIdsYFoliosFacturados();

    pendientesFacturarLista = baseExpedientes.filter(exp => {
        if ((exp.Estado || '').toLowerCase() !== 'concluido') return false;

        const idStr = String(exp.AjusteID);
        const folioAseg = String(exp.FolioAseguradora || '').trim().toUpperCase();
        const folioSin = `SIN-${idStr.padStart(3, '0')}`;

        if (ids.has(idStr)) return false;
        if (folioAseg && folios.has(folioAseg)) return false;
        if (folios.has(folioSin)) return false;

        const compExp = (exp.Seguro || '').toUpperCase();
        if (filtroCompania && compExp !== filtroCompania) return false;

        const ajustadorExp = obtenerAjustadorExpediente(exp);
        if (filtroAjustador && ajustadorExp !== filtroAjustador) return false;

        if (filtroTexto) {
            const hay = `${folioAseg} ${folioSin} ${compExp} ${exp.nombre_asegurado || exp.NombreAsegurado || ''} ${ajustadorExp} ${exp.SIPAC || exp.Sipac || exp.sipac || ''}`.toLowerCase();
            if (!hay.includes(filtroTexto)) return false;
        }
        return true;
    });

    // Limpiar selecciones que ya no estén visibles
    const idsVisibles = new Set(pendientesFacturarLista.map(e => String(e.AjusteID)));
    pendientesSeleccionados.forEach(id => { if (!idsVisibles.has(id)) pendientesSeleccionados.delete(id); });
    if (checkAll) checkAll.checked = pendientesFacturarLista.length > 0 && pendientesSeleccionados.size === pendientesFacturarLista.length;
    actualizarBotonFacturarBloque();

    if (contador) contador.innerText = `${pendientesFacturarLista.length} pendiente(s)`;

    if (pendientesFacturarLista.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 18px; color: #2ecc71; font-weight: bold;"><i data-lucide=check-circle-2 aria-hidden=true></i> Todos los siniestros concluidos ya cuentan con factura.</td></tr>';
        window.refreshIcons?.(tbody);
        return;
    }

    tbody.innerHTML = pendientesFacturarLista.map(exp => {
        const idStr = String(exp.AjusteID);
        const folioMostrar = obtenerFolioRealExp(exp);
        const fechaTxt = formatearFechaDDMMYYYY(exp.FechaOcurrencia);
        const aseguradora = (exp.Seguro || 'N/A').toUpperCase();
        const asegurado = (exp.nombre_asegurado || exp.NombreAsegurado || 'N/A').toUpperCase();
        const ajustador = obtenerAjustadorExpediente(exp);
        const km = parseFloat(exp.Kilometros) || 0;
        const sipac = (exp.SIPAC || exp.Sipac || exp.sipac || '-').toString().toUpperCase();
        const checked = pendientesSeleccionados.has(idStr) ? 'checked' : '';

        return `
            <tr>
                <td style="text-align: center;">
                    <input type="checkbox" ${checked} onchange="toggleSeleccionPendiente('${idStr}', this.checked)" style="cursor: pointer; accent-color: var(--primary-color);">
                </td>
                <td style="font-weight: bold;">
                    ${folioMostrar}
                    <div style="font-size: 0.78em; color: var(--text-muted); font-weight: normal;">${fechaTxt}</div>
                </td>
                <td>${aseguradora}</td>
                <td>${asegurado}</td>
                <td style="font-weight: 600;">${ajustador}</td>
                <td style="text-align: right; font-weight: bold; color: ${km > 0 ? 'var(--primary-color)' : 'var(--text-muted)'};">${km} km</td>
                <td>${sipac}</td>
                <td style="text-align: center;">
                    <button type="button" onclick="facturarSiniestrosDirecto(['${idStr}'])" style="background: var(--primary-color); color: white; border: none; padding: 5px 12px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.85em;">
                        <i data-lucide=receipt aria-hidden=true></i> Facturar
                    </button>
                </td>
            </tr>
        `;
    }).join('');
    window.refreshIcons?.(tbody);
}

function toggleSeleccionPendiente(ajusteIdStr, checked) {
    if (checked) pendientesSeleccionados.add(String(ajusteIdStr));
    else pendientesSeleccionados.delete(String(ajusteIdStr));

    const checkAll = document.getElementById('checkTodosPendientes');
    if (checkAll) {
        checkAll.checked = pendientesFacturarLista.length > 0 && pendientesSeleccionados.size === pendientesFacturarLista.length;
    }
    actualizarBotonFacturarBloque();
}

function toggleTodosPendientes(checked) {
    pendientesSeleccionados.clear();
    if (checked) {
        pendientesFacturarLista.forEach(exp => pendientesSeleccionados.add(String(exp.AjusteID)));
    }
    renderizarPendientesFacturar(
        (document.getElementById('filtroCompania')?.value || '').toUpperCase(),
        (document.getElementById('buscadorCobranza')?.value || '').trim().toLowerCase(),
        (document.getElementById('filtroAjustador')?.value || '').toUpperCase()
    );
}

function actualizarBotonFacturarBloque() {
    const btn = document.getElementById('btnFacturarBloque');
    if (!btn) return;
    const n = pendientesSeleccionados.size;
    btn.innerHTML = `<i data-lucide=receipt aria-hidden=true></i> Facturar Seleccionados (${n})`;
    window.refreshIcons?.(btn);
    btn.disabled = n === 0;
    btn.style.background = n > 0 ? '#2ecc71' : '#95a5a6';
    btn.style.cursor = n > 0 ? 'pointer' : 'not-allowed';
}

function facturarSeleccionadosEnBloque() {
    if (pendientesSeleccionados.size === 0) return;
    facturarSiniestrosDirecto(Array.from(pendientesSeleccionados));
}

function facturarSiniestrosDirecto(idsArray) {
    const seleccionados = idsArray
        .map(id => baseExpedientes.find(e => String(e.AjusteID) === String(id)))
        .filter(Boolean);

    if (seleccionados.length === 0) return;

    const companiasUnicas = [...new Set(seleccionados.map(s => (s.Seguro || '').trim().toUpperCase()).filter(Boolean))];
    if (companiasUnicas.length > 1) {
        mostrarToast(`<i data-lucide=triangle-alert aria-hidden=true></i> Solo puedes agrupar en una misma factura siniestros de la misma aseguradora (${companiasUnicas.join(' vs ')}).`, 'warning');
        return;
    }

    abrirModalRegistrarFactura();
    siniestrosSeleccionadosFactura = [...seleccionados];

    const folios = seleccionados.map(s => obtenerFolioRealExp(s));
    document.getElementById('facSiniestro').value = folios.join(', ');

    const sumaKm = seleccionados.reduce((acc, s) => acc + (parseFloat(s.Kilometros) || 0), 0);
    document.getElementById('facKm').value = sumaKm;

    const primeraComp = (seleccionados[0].Seguro || '').trim().toUpperCase();
    const selComp = document.getElementById('facCompania');
    if (selComp && Array.from(selComp.options).some(o => o.value === primeraComp)) {
        selComp.value = primeraComp;
    }
    const selCompModal = document.getElementById('filtroCompaniaModal');
    if (selCompModal && Array.from(selCompModal.options).some(o => o.value === primeraComp)) {
        selCompModal.value = primeraComp;
    }

    const sipacs = seleccionados.map(s => (s.SIPAC || s.Sipac || s.sipac || '').toString().trim().toUpperCase()).filter(Boolean);
    if (sipacs.length > 0) {
        document.getElementById('facSipac').value = [...new Set(sipacs)].join(', ');
    }

    actualizarAjustadorModalDesdeSeleccion();
    renderizarListaSiniestrosModal('');
    renderizarChipsSiniestros();
}

function limpiarFiltrosCobranza() {
    document.getElementById('buscadorCobranza').value = '';
    document.getElementById('filtroCompania').value = '';
    document.getElementById('filtroMesCobranza').value = '';
    document.getElementById('filtroFechaDesde').value = '';
    document.getElementById('filtroFechaHasta').value = '';
    if (fpFiltroFechaDesde) fpFiltroFechaDesde.clear();
    if (fpFiltroFechaHasta) fpFiltroFechaHasta.clear();
    const selAj = document.getElementById('filtroAjustador');
    if (selAj) selAj.value = '';
    document.getElementById('filtroEstatus').value = 'TODOS';
    aplicarFiltrosCobranza();
}

function inicializarFiltrosFechaCobranza() {
    if (typeof flatpickr === 'undefined') return;
    const opciones = {
        locale: 'es',
        dateFormat: 'd/m/Y',
        allowInput: true,
        onChange: aplicarFiltrosCobranza
    };
    const desde = document.getElementById('filtroFechaDesde');
    const hasta = document.getElementById('filtroFechaHasta');
    if (desde && !fpFiltroFechaDesde) fpFiltroFechaDesde = flatpickr(desde, opciones);
    if (hasta && !fpFiltroFechaHasta) fpFiltroFechaHasta = flatpickr(hasta, opciones);
}

function toggleAgruparPorAjustador() {
    agruparPorAjustador = !agruparPorAjustador;
    const btn = document.getElementById('btnAgruparAjustador');
    if (btn) {
        if (agruparPorAjustador) {
            btn.innerHTML = '<i data-lucide=folder-open aria-hidden=true></i> Agrupado por Ajustador';
            window.refreshIcons?.(btn);
            btn.style.background = 'var(--primary-color)';
            btn.style.color = '#ffffff';
            btn.style.borderColor = 'var(--primary-color)';
        } else {
            btn.innerHTML = '<i data-lucide=folder aria-hidden=true></i> Agrupar por Ajustador';
            window.refreshIcons?.(btn);
            btn.style.background = 'transparent';
            btn.style.color = 'var(--text-color)';
            btn.style.borderColor = 'var(--border-color)';
        }
    }
    renderizarTablaCobranza(cobranzaFiltrada);
}

function obtenerEstatusNormalizadoCobranza(item) {
    return String(item?.estatus || '').trim().toUpperCase().replace(/_/g, ' ');
}

function actualizarKPIsCobranza(lista) {
    const activas = lista.filter(item => {
        const estatus = obtenerEstatusNormalizadoCobranza(item);
        return !item.esPendienteFacturar &&
            !['POR FACTURAR', 'CANCELADO', 'CANCELADA'].includes(estatus);
    });
    const pagadas = lista.filter(item => obtenerEstatusNormalizadoCobranza(item) === 'PAGADO');
    const pendientes = lista.filter(item => obtenerEstatusNormalizadoCobranza(item) === 'PENDIENTE');
    const incidencias = lista.filter(item =>
        ['PENALIZACION', 'CANCELADO', 'CANCELADA'].includes(obtenerEstatusNormalizadoCobranza(item))
    );

    const sum = (arr) => arr.reduce((acc, r) => acc + (Number(r.total) || 0), 0);

    document.getElementById('kpiFacturado').innerText = fmtMXN(sum(activas));
    document.getElementById('kpiFacturadoSub').innerText = `${activas.length} factura(s) activa(s)`;

    document.getElementById('kpiPagado').innerText = fmtMXN(sum(pagadas));
    document.getElementById('kpiPagadoSub').innerText = `${pagadas.length} pagada(s)`;

    document.getElementById('kpiPendiente').innerText = fmtMXN(sum(pendientes));
    document.getElementById('kpiPendienteSub').innerText = `${pendientes.length} por cobrar`;

    document.getElementById('kpiPenalizado').innerText = fmtMXN(sum(incidencias));
    document.getElementById('kpiPenalizadoSub').innerText = `${incidencias.length} incidencia(s)`;
}

function calcularDiasTranscurridosDesdeFecha(fecha) {
    const fechaISO = formatearFechaInputISO(fecha);
    if (!fechaISO) return null;
    const partes = fechaISO.split('-').map(Number);
    if (partes.length !== 3 || partes.some(Number.isNaN)) return null;
    const fechaFacturaLocal = new Date(partes[0], partes[1] - 1, partes[2]);
    const ahora = new Date();
    const hoyLocal = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const diffDias = Math.floor((hoyLocal.getTime() - fechaFacturaLocal.getTime()) / 86400000);
    return diffDias >= 0 ? diffDias : null;
}

function construirBadgeAntiguedadHTML(reg) {
    const estatusNorm = obtenerEstatusNormalizadoCobranza(reg);
    if (reg.esPendienteFacturar || estatusNorm !== 'PENDIENTE' || !reg.fechaFactura) return '';
    const dias = calcularDiasTranscurridosDesdeFecha(reg.fechaFactura);
    if (dias === null) return '';
    const clase = dias > 30
        ? 'badge-antiguedad-rojo'
        : (dias >= 15 ? 'badge-antiguedad-amarillo' : 'badge-antiguedad-normal');
    const texto = dias > 30 ? '+30 días' : (dias === 1 ? '1 día' : `${dias} días`);
    const titulo = `${dias} día${dias === 1 ? '' : 's'} transcurrido${dias === 1 ? '' : 's'} desde la fecha de factura`;
    return `<span class="badge-antiguedad ${clase}" title="${titulo}">${texto}</span>`;
}

function construirFilaCobranzaHTML(r) {
    const estatusNorm = obtenerEstatusNormalizadoCobranza(r);
    const esPorFacturar = Boolean(r.esPendienteFacturar || estatusNorm === 'POR FACTURAR');
    const claseBadge = estatusNorm === 'PAGADO' ? 'badge-pagado'
        : (estatusNorm === 'PENALIZACION' ? 'badge-penalizacion'
            : (estatusNorm === 'CANCELADO' ? 'badge-cancelado' : 'badge-pendiente'));
    const claseFila = estatusNorm === 'CANCELADO' ? 'row-cancelado' : '';
    const badgeAntiguedad = construirBadgeAntiguedadHTML(r);

    const ind = evaluarIndicadorExpediente(r);
    const iconoExp = ind.ok === true
        ? `<span title="${ind.title}" style="cursor: help; margin-right: 4px;"><i data-lucide=check-circle-2 aria-hidden=true></i></span>`
        : (ind.ok === false
            ? `<span title="${ind.title}" style="cursor: help; margin-right: 4px;"></span>`
            : `<span title="${ind.title}" style="cursor: help; margin-right: 4px;"><i data-lucide=circle aria-hidden=true></i></span>`);

    const accionesHtml = esPorFacturar
        ? (r.ajusteId !== null && r.ajusteId !== undefined && r.ajusteId !== ''
            ? `<button type="button" onclick="facturarSiniestrosDirecto(['${escaparHtml(r.ajusteId)}'])" title="Registrar factura para este siniestro" style="background: var(--primary-color); color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.82em;">
                    <i data-lucide=receipt aria-hidden=true></i> Registrar Factura
               </button>`
            : `<button type="button" disabled title="Primero debes registrar la factura de este siniestro" style="background: transparent; color: var(--text-muted); border: 1px solid var(--border-color); padding: 4px 10px; border-radius: 5px; cursor: not-allowed; font-weight: bold; font-size: 0.85em; opacity: 0.55;">
                    <i data-lucide=check-circle-2 aria-hidden=true></i> Conciliar
               </button>`)
        : `${r.id !== null && r.id !== undefined && estatusNorm !== 'CANCELADO' ? `
                <button type="button" onclick="editarFactura('${r.id}')" style="background: transparent; color: var(--primary-color); border: 1px solid var(--primary-color); padding: 4px 8px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.78em; margin-right: 4px;">
                    Editar
                </button>
           ` : ''}
           <button type="button" onclick="abrirModalConciliar('${r.id}')" style="background: transparent; color: var(--primary-color); border: 1px solid var(--primary-color); padding: 4px 10px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.85em;">
                <i data-lucide=check-circle-2 aria-hidden=true></i> Conciliar
           </button>`;

    return `
        <tr class="${claseFila}">
            <td>${formatearFechaDDMMYYYY(obtenerFechaCobranza(r))}</td>
            <td>${r.compania || '-'}</td>
            <td>${iconoExp}<strong>${r.siniestro || '-'}</strong></td>
            <td style="font-weight: bold; color: var(--primary-color);">${r.factura || '-'}</td>
            <td title="${r.folioFiscal || ''}" style="font-family: monospace; color: var(--text-muted);">${obtenerFolioFiscalVisible(r)}</td>
            <td style="text-align: right;">${r.km > 0 ? `${r.km} km` : '0'}</td>
            <td style="text-align: right;">${fmtMXN(r.subtotal)}</td>
            <td style="text-align: right;">${fmtMXN(r.iva)}</td>
            <td style="text-align: right; font-weight: bold;">${fmtMXN(r.total)}</td>
            <td>${r.tramite || '-'}</td>
            <td style="font-weight: 600;">${r.ajustador || 'SIN ASIGNAR'}</td>
            <td>${r.analista || '-'}</td>
            <td>${r.sipac || '-'}</td>
            <td class="no-strike">
                <div style="display: inline-flex; align-items: center; gap: 5px; flex-wrap: nowrap;">
                    <span class="badge-estatus ${claseBadge}">${r.estatus}</span>
                    ${badgeAntiguedad}
                </div>
            </td>
            <td>${r.fechaPago ? formatearFechaDDMMYYYY(r.fechaPago) : '-'}</td>
            <td>${r.complemento || '-'}</td>
            <td class="no-strike" style="max-width: 240px; white-space: normal; font-size: 0.78em; color: var(--text-muted);">${obtenerObservacionesCobranza(r)}</td>
            <td class="no-strike" style="text-align: center;">
                ${accionesHtml}
            </td>
        </tr>
    `;
}

function renderizarTablaCobranza(lista) {
    const tbody = document.getElementById('tbodyCobranza');
    const vistaPlana = document.getElementById('vistaPlanaCobranza');
    const vistaAgrupada = document.getElementById('vistaAgrupadaCobranza');
    const contador = document.getElementById('contadorRegistrosCobranza');
    if (contador) contador.innerText = `${lista.length} registro(s)`;
    if (!tbody) return;

    if (!agruparPorAjustador) {
        if (vistaPlana) vistaPlana.style.display = 'block';
        if (vistaAgrupada) vistaAgrupada.style.display = 'none';

        if (lista.length === 0) {
            tbody.innerHTML = '<tr><td colspan="18" style="text-align:center; padding:25px; color:var(--text-muted);">No hay facturas registradas con los filtros actuales.</td></tr>';
            return;
        }
        tbody.innerHTML = lista.map(construirFilaCobranzaHTML).join('');
        window.refreshIcons?.(tbody);
        return;
    }

    // Vista agrupada por carpetas de Ajustador
    if (vistaPlana) vistaPlana.style.display = 'none';
    if (vistaAgrupada) vistaAgrupada.style.display = 'flex';
    if (!vistaAgrupada) return;

    if (lista.length === 0) {
        vistaAgrupada.innerHTML = '<div style="text-align:center; padding:25px; color:var(--text-muted); border: 1px solid var(--border-color); border-radius: 8px;">No hay facturas registradas con los filtros actuales.</div>';
        return;
    }

    const grupos = lista.reduce((acc, r) => {
        const key = r.ajustador || 'SIN ASIGNAR';
        if (!acc[key]) acc[key] = [];
        acc[key].push(r);
        return acc;
    }, {});

    const encabezadosTabla = `
        <thead>
            <tr style="border-bottom: 2px solid var(--border-color); color: var(--text-muted); background: rgba(0,0,0,0.12);">
                <th>FECHA FACTURA</th>
                <th>COMPAÑÍA</th>
                <th>SINIESTRO</th>
                <th>FACTURA</th>
                <th>FOLIO FISCAL</th>
                <th style="text-align: right;">KM</th>
                <th style="text-align: right;">SUBTOTAL</th>
                <th style="text-align: right;">IVA</th>
                <th style="text-align: right;">TOTAL</th>
                <th>TRAMITE</th>
                <th>AJUSTADOR</th>
                <th>ANALISTA</th>
                <th>SIPAC</th>
                <th>ESTATUS</th>
                <th>FECHA DE PAGO</th>
                <th>COMPLEMENTO</th>
                <th>OBSERVACIONES</th>
                <th style="text-align: center;">ACCIONES</th>
            </tr>
        </thead>
    `;

    vistaAgrupada.innerHTML = Object.entries(grupos)
        .sort(([a], [b]) => a.localeCompare(b, 'es'))
        .map(([ajustador, items]) => {
            const activas = items.filter(x => x.estatus !== 'CANCELADO');
            const sumSubtotal = activas.reduce((acc, x) => acc + (Number(x.subtotal) || 0), 0);
            const sumTotal = activas.reduce((acc, x) => acc + (Number(x.total) || 0), 0);
            const sumPagado = items.filter(x => x.estatus === 'PAGADO').reduce((acc, x) => acc + (Number(x.total) || 0), 0);

            return `
                <details open style="border: 1px solid var(--border-color); border-radius: 8px; overflow: hidden; background: var(--bg-color);">
                    <summary style="cursor: pointer; list-style: none; padding: 12px 16px; background: rgba(52, 152, 219, 0.1); border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <strong style="font-size: 0.95em; color: var(--text-color);"><i data-lucide=folder aria-hidden=true></i> ${ajustador}</strong>
                            <span style="font-size: 0.78em; padding: 2px 8px; border-radius: 12px; background: rgba(52, 152, 219, 0.18); color: var(--primary-color); font-weight: bold;">${items.length} factura(s)</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 0.84em;">
                            <span style="color: var(--text-muted);">Subtotal: <strong style="color: var(--text-color);">${fmtMXN(sumSubtotal)}</strong></span>
                            <span style="color: var(--text-muted);">Facturado: <strong style="color: var(--primary-color);">${fmtMXN(sumTotal)}</strong></span>
                            <span style="color: var(--text-muted);">Cobrado: <strong style="color: #2ecc71;">${fmtMXN(sumPagado)}</strong></span>
                        </div>
                    </summary>
                    <div style="overflow-x: auto;">
                        <table class="cobranza-table" style="width: 100%; text-align: left; border-collapse: collapse; background: var(--bg-color);">
                            ${encabezadosTabla}
                            <tbody>
                                ${items.map(construirFilaCobranzaHTML).join('')}
                            </tbody>
                        </table>
                    </div>
                </details>
            `;
        }).join('');
    window.refreshIcons?.(vistaAgrupada);
}

function exportarSabanaOperativaExcel() {
    if (typeof XLSX === 'undefined') {
        mostrarToast('<i data-lucide=circle-x aria-hidden=true></i> No se pudo cargar el generador de Excel.', 'error');
        return;
    }

    const columnas = [
        'FECHA FACTURA', 'COMPAÑÍA', 'SINIESTRO', 'FACTURA', 'FOLIO FISCAL',
        'KM', 'SUBTOTAL', 'IVA', 'TOTAL', 'TRAMITE', 'AJUSTADOR', 'ANALISTA',
        'SIPAC', 'ESTATUS', 'FECHA DE PAGO', 'COMPLEMENTO', 'OBSERVACIONES'
    ];
    const filas = cobranzaFiltrada.map(r => [
        formatearFechaDDMMYYYY(obtenerFechaCobranza(r)),
        r.compania || '-',
        r.siniestro || '-',
        r.factura || '-',
        obtenerFolioFiscalVisible(r),
        Number(r.km) || 0,
        Number(r.subtotal) || 0,
        Number(r.iva) || 0,
        Number(r.total) || 0,
        r.tramite || '-',
        r.ajustador || 'SIN ASIGNAR',
        r.analista || '-',
        r.sipac || '-',
        r.estatus || 'PENDIENTE',
        r.fechaPago ? formatearFechaDDMMYYYY(r.fechaPago) : '-',
        r.complemento || '-',
        obtenerObservacionesCobranza(r)
    ]);

    const suma = indice => filas.reduce((total, fila) => total + (Number(fila[indice]) || 0), 0);
    filas.push(['TOTALES', '', '', '', '', suma(5), suma(6), suma(7), suma(8), '', '', '', '', '', '', '', '']);

    const ws = XLSX.utils.aoa_to_sheet([columnas, ...filas]);
    const formatoMoneda = '$#,##0.00;[Red]-$#,##0.00';
    const ultimaFila = filas.length + 1;
    for (let fila = 2; fila <= ultimaFila; fila++) {
        const celdaKm = ws[`F${fila}`];
        if (celdaKm) {
            celdaKm.t = 'n';
            celdaKm.z = '#,##0.##';
        }
        for (const col of ['G', 'H', 'I']) {
            const celda = ws[`${col}${fila}`];
            if (celda) {
                celda.t = 'n';
                celda.z = formatoMoneda;
            }
        }
    }
    ws['!cols'] = [
        { wch: 15 }, { wch: 25 }, { wch: 22 }, { wch: 16 }, { wch: 20 },
        { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 18 },
        { wch: 24 }, { wch: 22 }, { wch: 16 }, { wch: 18 }, { wch: 16 },
        { wch: 22 }, { wch: 40 }
    ];
    ws['!autofilter'] = { ref: `A1:Q${Math.max(1, filas.length)}` };

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sabana Operativa');

    const selCompania = document.getElementById('filtroCompania');
    const selAjustador = document.getElementById('filtroAjustador');
    const companiaSeleccionada = selCompania?.value || '';
    const nombreCompania = companiaSeleccionada
        ? companiaSeleccionada.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '')
        : 'Todas';
    const desdeISO = parsearFechaDDMMYYYYaISO(document.getElementById('filtroFechaDesde')?.value) || 'sin-limite';
    const hastaISO = parsearFechaDDMMYYYYaISO(document.getElementById('filtroFechaHasta')?.value) || 'sin-limite';
    const sufijoAjustador = selAjustador?.value
        ? `_${selAjustador.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')}`
        : '';
    XLSX.writeFile(wb, `Sabana_Cobranza_${nombreCompania}_${desdeISO}_a_${hastaISO}${sufijoAjustador}.xlsx`);
    mostrarToast('<i data-lucide=check-circle-2 aria-hidden=true></i> Sábana operativa exportada a Excel.', 'success');
}

// ==========================================
// EXPORTAR EXCEL COBRANZA (CON AJUSTADOR)
// ==========================================
async function exportarExcelCobranza() {
    const comp = document.getElementById('filtroCompania')?.value || '';
    const aj = document.getElementById('filtroAjustador')?.value || '';
    const est = document.getElementById('filtroEstatus')?.value || 'TODOS';
    const q = document.getElementById('buscadorCobranza')?.value || '';

    mostrarToast("<i data-lucide=hourglass aria-hidden=true></i> Generando Excel oficial de cobranza...", "info");

    // 1. Intentar descarga directa del backend si el endpoint existe
    try {
        const params = new URLSearchParams({ compania: comp, ajustador: aj, estatus: est, q });
        const res = await authFetch(`https://api.aspv.com.mx/api/cobranza/exportar-excel?${params.toString()}`);
        if (res.ok && (res.headers.get('content-type') || '').includes('spreadsheet')) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Cobranza_ASPV_${formatearFechaDDMMYYYY(new Date()).replace(/\//g, '-')}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Excel de cobranza descargado.", "success");
            return;
        }
    } catch (e) {}

    // 2. Fallback cliente con SheetJS incluyendo la columna AJUSTADOR
    if (typeof XLSX === 'undefined') {
        return mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> No se pudo cargar el generador de Excel.", "error");
    }

    const filas = cobranzaFiltrada.map(r => ({
        'CLAVE': r.clave || '',
        'FECHA FACTURA': formatearFechaDDMMYYYY(r.fechaFactura),
        'COMPAÑÍA': r.compania || '',
        'SINIESTRO': r.siniestro || '',
        'FACTURA': r.factura || '',
        'FOLIO FISCAL': r.folioFiscal || '',
        'KM': r.km || 0,
        'SUBTOTAL': r.subtotal || 0,
        'IVA': r.iva || 0,
        'TOTAL': r.total || 0,
        'TRAMITE': r.tramite || '',
        'AJUSTADOR': r.ajustador || 'SIN ASIGNAR',
        'ANALISTA': r.analista || '',
        'SIPAC': r.sipac || '',
        'ESTATUS': r.estatus || 'PENDIENTE',
        'FECHA DE PAGO': r.fechaPago ? formatearFechaDDMMYYYY(r.fechaPago) : '',
        'COMPLEMENTO': r.complemento || '',
        'OBSERVACIONES': [r.numeroTransaccion ? `[TX: ${r.numeroTransaccion}]` : '', r.observaciones || ''].filter(Boolean).join(' ')
    }));

    const ws = XLSX.utils.json_to_sheet(filas, {
        header: ['CLAVE', 'FECHA FACTURA', 'COMPAÑÍA', 'SINIESTRO', 'FACTURA', 'FOLIO FISCAL', 'KM', 'SUBTOTAL', 'IVA', 'TOTAL', 'TRAMITE', 'AJUSTADOR', 'ANALISTA', 'SIPAC', 'ESTATUS', 'FECHA DE PAGO', 'COMPLEMENTO', 'OBSERVACIONES']
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Cobranza ASPV');
    XLSX.writeFile(wb, `Cobranza_ASPV_${formatearFechaDDMMYYYY(new Date()).replace(/\//g, '-')}.xlsx`);
    mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Excel de cobranza exportado.", "success");
}

// ==========================================
// MODAL 1: REGISTRAR FACTURA + LECTURA DE XML CFDI
// ==========================================
let fpFechaFactura = null;
let facturaEnEdicion = null;

function actualizarModoModalFactura(esEdicion) {
    const titulo = document.getElementById('tituloModalFactura');
    const boton = document.getElementById('btnGuardarFactura');
    const selector = document.getElementById('seccionSeleccionSiniestrosFactura');
    if (titulo) {
        titulo.innerHTML = esEdicion
            ? '<i data-lucide=receipt aria-hidden=true></i> Editar Factura'
            : '<i data-lucide=receipt aria-hidden=true></i> Registrar Factura (Individual o Global)';
        window.refreshIcons?.(titulo);
    }
    if (boton) {
        boton.innerHTML = `<i data-lucide=save aria-hidden=true></i> ${esEdicion ? 'Guardar Cambios' : 'Guardar Factura'}`;
        window.refreshIcons?.(boton);
    }
    if (selector) selector.style.display = esEdicion ? 'none' : '';
}

function inicializarFlatpickrFactura() {
    const inputFecha = document.getElementById('facFecha');
    if (!inputFecha) return;
    if (typeof flatpickr !== 'undefined') {
        if (fpFechaFactura) return;
        fpFechaFactura = flatpickr(inputFecha, {
            locale: 'es',
            dateFormat: 'd/m/Y',
            defaultDate: new Date(),
            allowInput: true
        });
    } else if (!inputFecha.value) {
        inputFecha.value = formatearFechaDDMMYYYY(new Date());
    }
}

function establecerFechaFacturaUI(valorFecha) {
    inicializarFlatpickrFactura();
    const fechaISO = formatearFechaInputISO(valorFecha);
    const inputFecha = document.getElementById('facFecha');
    if (!fechaISO || !inputFecha) return;
    if (fpFechaFactura) {
        fpFechaFactura.setDate(fechaISO, true, 'Y-m-d');
    } else {
        inputFecha.value = formatearFechaDDMMYYYY(fechaISO);
    }
}

function abrirModalRegistrarFactura() {
    const form = document.getElementById('formRegistrarFactura');
    if (form) form.reset();
    facturaEnEdicion = null;
    actualizarModoModalFactura(false);
    const avisoError = document.getElementById('errorValidacionFactura');
    if (avisoError) {
        avisoError.textContent = '';
        avisoError.style.display = 'none';
    }
    siniestrosSeleccionadosFactura = [];
    const inputAnalista = document.getElementById('facAnalista');
    if (inputAnalista) {
        inputAnalista.value = (nombreUsuario || '').trim().toUpperCase();
    }
    establecerFechaFacturaUI(new Date());
    poblarFiltroCompaniaModal();
    const selCompModal = document.getElementById('filtroCompaniaModal');
    if (selCompModal) selCompModal.value = '';
    renderizarListaSiniestrosModal('');
    renderizarChipsSiniestros();
    document.getElementById('modalRegistrarFactura').style.display = 'flex';
}

function editarFactura(id) {
    const registro = baseCobranza.find((r) => String(r.id) === String(id));
    if (!registro) {
        mostrarToast('No se encontró la factura seleccionada.', 'error');
        return;
    }

    abrirModalRegistrarFactura();
    facturaEnEdicion = registro;
    actualizarModoModalFactura(true);
    siniestrosSeleccionadosFactura = [];

    const campos = {
        facSiniestro: registro.siniestro,
        facNumero: registro.factura,
        facKm: registro.km,
        facUuid: registro.folioFiscal,
        facSubtotal: registro.subtotal,
        facIva: registro.iva,
        facTotal: registro.total,
        facAjustador: registro.ajustador,
        facTramite: registro.tramite,
        facAnalista: registro.analista,
        facSipac: registro.sipac,
        facObservaciones: registro.observaciones
    };
    Object.entries(campos).forEach(([campoId, valor]) => {
        const campo = document.getElementById(campoId);
        if (campo) campo.value = valor ?? '';
    });
    const campoCompania = document.getElementById('facCompania');
    if (campoCompania && registro.compania) {
        if (!Array.from(campoCompania.options).some((opcion) => opcion.value === registro.compania)) {
            campoCompania.add(new Option(registro.compania, registro.compania));
        }
        campoCompania.value = registro.compania;
    }
    establecerFechaFacturaUI(registro.fechaFactura);
    renderizarListaSiniestrosModal('');
    renderizarChipsSiniestros();
}

function cerrarModalRegistrarFactura() {
    const modal = document.getElementById('modalRegistrarFactura');
    if (modal) modal.style.display = 'none';
    const form = document.getElementById('formRegistrarFactura');
    if (form) form.reset();
    facturaEnEdicion = null;
    siniestrosSeleccionadosFactura = [];
    actualizarModoModalFactura(false);
}

function recalcularMontosFactura() {
    const raw = document.getElementById('facSubtotal').value;
    if (raw === '' || raw === null || raw === undefined) {
        document.getElementById('facIva').value = '';
        document.getElementById('facTotal').value = '';
        return;
    }
    const sub = parseFloat(raw) || 0;
    const iva = Number((sub * 0.16).toFixed(2));
    const total = Number((sub * 1.16).toFixed(2));
    document.getElementById('facIva').value = iva.toFixed(2);
    document.getElementById('facTotal').value = total.toFixed(2);
}

function actualizarAjustadorModalDesdeSeleccion() {
    const inputAj = document.getElementById('facAjustador');
    if (!inputAj) return;
    if (siniestrosSeleccionadosFactura.length === 0) {
        inputAj.value = '';
        return;
    }
    const nombres = [...new Set(
        siniestrosSeleccionadosFactura
            .map(s => obtenerAjustadorExpediente(s))
            .filter(n => n && n !== 'SIN ASIGNAR')
    )];
    inputAj.value = nombres.length > 0 ? nombres.join(', ') : 'SIN ASIGNAR';
}

// Lector de XML CFDI (3.3 y 4.0) en navegador
const inputXmlFactura = document.getElementById('inputXmlFactura');
if (inputXmlFactura) {
    inputXmlFactura.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const parser = new DOMParser();
                const xmlDoc = parser.parseFromString(ev.target.result, 'text/xml');
                const comprobante = xmlDoc.getElementsByTagNameNS('*', 'Comprobante')[0] || xmlDoc.getElementsByTagName('cfdi:Comprobante')[0];
                const timbre = xmlDoc.getElementsByTagNameNS('*', 'TimbreFiscalDigital')[0] || xmlDoc.getElementsByTagName('tfd:TimbreFiscalDigital')[0];
                const impuestos = xmlDoc.getElementsByTagNameNS('*', 'Impuestos');

                if (!comprobante) {
                    return mostrarToast("<i data-lucide=triangle-alert aria-hidden=true></i> El XML no parece ser un CFDI válido.", "warning");
                }

                const serie = comprobante.getAttribute('Serie') || '';
                const folio = comprobante.getAttribute('Folio') || '';
                const fecha = comprobante.getAttribute('Fecha') || '';
                const subTotal = parseFloat(comprobante.getAttribute('SubTotal') || '0') || 0;
                const total = parseFloat(comprobante.getAttribute('Total') || '0') || 0;

                let iva = 0;
                for (let i = 0; i < impuestos.length; i++) {
                    const tras = impuestos[i].getAttribute('TotalImpuestosTrasladados');
                    if (tras !== null) {
                        iva = parseFloat(tras) || 0;
                        break;
                    }
                }
                if (iva === 0 && subTotal > 0) {
                    iva = Number((subTotal * 0.16).toFixed(2));
                }

                const uuid = timbre ? (timbre.getAttribute('UUID') || '') : '';
                const numFactura = [serie, folio].filter(Boolean).join('-').toUpperCase();

                if (numFactura) document.getElementById('facNumero').value = numFactura;
                if (uuid) document.getElementById('facUuid').value = uuid.toUpperCase();
                if (fecha) establecerFechaFacturaUI(fecha);
                if (subTotal > 0) document.getElementById('facSubtotal').value = subTotal.toFixed(2);
                document.getElementById('facIva').value = iva.toFixed(2);
                document.getElementById('facTotal').value = (total > 0 ? total : (subTotal + iva)).toFixed(2);

                mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> XML leído: Factura, UUID, Fecha y montos autocompletados.", "success");
            } catch (err) {
                mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> No se pudo leer el archivo XML.", "error");
            }
        };
        reader.readAsText(file);
    });
}

function obtenerExpedientesConcluidosParaModal() {
    const concluidos = baseExpedientes.filter(exp => (exp.Estado || '').toLowerCase() === 'concluido');
    return concluidos.length > 0 ? concluidos : baseExpedientes;
}

function poblarFiltroCompaniaModal() {
    const sel = document.getElementById('filtroCompaniaModal');
    if (!sel) return;
    const valorPrevio = sel.value;
    const { ids, folios } = obtenerIdsYFoliosFacturados();

    const companiasPendientes = new Set();
    const companiasConcluidas = new Set();

    obtenerExpedientesConcluidosParaModal().forEach(exp => {
        const comp = (exp.Seguro || '').trim().toUpperCase();
        if (!comp) return;
        companiasConcluidas.add(comp);

        const idStr = String(exp.AjusteID);
        const folioAseg = String(exp.FolioAseguradora || '').trim().toUpperCase();
        const folioSin = `SIN-${idStr.padStart(3, '0')}`;
        const yaFacturado = ids.has(idStr) || (folioAseg && folios.has(folioAseg)) || folios.has(folioSin);
        if (!yaFacturado) {
            companiasPendientes.add(comp);
        }
    });

    const fuente = companiasPendientes.size > 0 ? companiasPendientes : companiasConcluidas;
    const ordenadas = Array.from(fuente).sort((a, b) => a.localeCompare(b, 'es'));

    sel.innerHTML = '<option value=""> Todas las compañías</option>' +
        ordenadas.map(c => `<option value="${c}">${c}</option>`).join('');

    if (valorPrevio && ordenadas.includes(valorPrevio)) {
        sel.value = valorPrevio;
    }
}

function onChangeFiltroCompaniaModal() {
    const compModal = (document.getElementById('filtroCompaniaModal')?.value || '').trim().toUpperCase();
    if (compModal) {
        const selComp = document.getElementById('facCompania');
        if (selComp && Array.from(selComp.options).some(o => o.value === compModal)) {
            selComp.value = compModal;
        }
    }
    renderizarListaSiniestrosModal();
}

function renderizarListaSiniestrosModal(filtroOpcional) {
    const cont = document.getElementById('listaSiniestrosSeleccion');
    const aviso = document.getElementById('avisoBloqueoCompaniaModal');
    if (!cont) return;

    const inputBusq = document.getElementById('buscadorSiniestrosModal');
    const q = (typeof filtroOpcional === 'string' ? filtroOpcional : (inputBusq?.value || '')).trim().toLowerCase();
    const compFiltro = (document.getElementById('filtroCompaniaModal')?.value || '').trim().toUpperCase();
    const compBloqueada = siniestrosSeleccionadosFactura.length > 0
        ? (siniestrosSeleccionadosFactura[0].Seguro || '').trim().toUpperCase()
        : '';

    if (aviso) {
        if (compBloqueada) {
            aviso.style.display = 'block';
            aviso.replaceChildren();
            const iconoFiltro = document.createElement('i');
            iconoFiltro.setAttribute('data-lucide', 'lock');
            iconoFiltro.setAttribute('aria-hidden', 'true');
            aviso.append(iconoFiltro, document.createTextNode(` Filtrado por ${compBloqueada} (una factura solo puede agrupar servicios de la misma aseguradora)`));
            window.refreshIcons?.(aviso);
        } else {
            aviso.style.display = 'none';
            aviso.innerText = '';
        }
    }

    const candidatos = obtenerExpedientesConcluidosParaModal().filter(exp => {
        const expComp = (exp.Seguro || '').trim().toUpperCase();
        if (compFiltro && expComp !== compFiltro) return false;
        const texto = `SIN-${String(exp.AjusteID).padStart(3, '0')} ${exp.FolioAseguradora || ''} ${expComp} ${exp.nombre_asegurado || exp.NombreAsegurado || ''} ${obtenerAjustadorExpediente(exp)}`.toLowerCase();
        return q === '' || texto.includes(q);
    }).slice(0, 60);

    if (candidatos.length === 0) {
        cont.innerHTML = '<div style="padding: 10px; text-align: center; font-size: 0.8em; color: var(--text-muted);">No hay expedientes concluidos coincidentes.</div>';
        return;
    }

    cont.innerHTML = candidatos.map(exp => {
        const checked = siniestrosSeleccionadosFactura.some(s => String(s.AjusteID) === String(exp.AjusteID));
        const expComp = (exp.Seguro || '').trim().toUpperCase();
        const bloqueado = Boolean(compBloqueada && expComp !== compBloqueada);
        const folio = obtenerFolioRealExp(exp);
        const estiloBloqueo = bloqueado ? 'opacity: 0.45; pointer-events: none;' : '';

        return `
            <div class="sin-selector-item" style="${estiloBloqueo}">
                <label style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;">
                    <input type="checkbox" ${checked ? 'checked' : ''} ${bloqueado ? 'disabled' : ''} onchange="toggleSiniestroFactura(${exp.AjusteID})" style="accent-color: var(--primary-color);">
                    <span style="flex: 1;"><strong>${escaparHtml(folio)}</strong> — ${escaparHtml(expComp || 'N/A')} (${escaparHtml(exp.Kilometros || 0)} km) • <span style="color: var(--text-muted);">${escaparHtml(exp.Estado || '')}</span></span>
                </label>
                <button type="button" onclick="abrirModalDocumentosCobranza(${Number(exp.AjusteID)})" style="background: transparent; color: #3498db; border: 1px solid #3498db; padding: 5px 8px; border-radius: 5px; cursor: pointer; font-weight: bold; white-space: nowrap; font-size: 0.78em;">
                    <i data-lucide=folder aria-hidden=true></i> Archivos
                </button>
            </div>
        `;
    }).join('');
    window.refreshIcons?.(cont);
}

async function abrirModalDocumentosCobranza(ajusteId) {
    const modal = document.getElementById('modalDocumentosCobranza');
    const titulo = document.getElementById('tituloDocumentosCobranza');
    const contenido = document.getElementById('contenidoDocumentosCobranza');
    const id = Number(ajusteId);
    const expediente = baseExpedientes.find((item) => Number(item.AjusteID) === id);
    const folio = obtenerFolioRealExp(expediente || { AjusteID: id });

    titulo.replaceChildren();
    const iconoExpediente = document.createElement('i');
    iconoExpediente.setAttribute('data-lucide', 'folder');
    iconoExpediente.setAttribute('aria-hidden', 'true');
    titulo.append(iconoExpediente, document.createTextNode(` Expediente ${folio}`));
    window.refreshIcons?.(titulo);
    contenido.innerHTML = '<p style="text-align: center; color: var(--text-muted);">Cargando archivos...</p>';
    modal.style.display = 'flex';

    try {
        const respuesta = await authFetch(`https://api.aspv.com.mx/api/documentos/${id}`);
        if (!respuesta.ok) throw new Error('No se pudieron consultar los documentos.');
        const datos = await respuesta.json();
        const documentos = Array.isArray(datos.documentos)
            ? datos.documentos.filter((doc) => doc && doc.RutaArchivo && doc.RutaArchivo !== 'NO_REQUERIDO')
            : [];

        if (documentos.length === 0) {
            contenido.innerHTML = '<p style="text-align: center; color: var(--text-muted);">Este expediente aún no tiene archivos disponibles.</p>';
            return;
        }

        const listaHtml = documentos.map((doc) => {
            const tipoOriginal = String(doc.TipoDocumento || 'Documento');
            const tipo = escaparHtml(ETIQUETAS_DOCUMENTOS_COBRANZA[tipoOriginal] || tipoOriginal);
            const ruta = String(doc.RutaArchivo || '').replace(/\\/g, '/');
            const nombre = escaparHtml(ruta.split('/').pop() || tipo);
            const url = escaparHtml(construirUrlArchivo(ruta));
            const esFoto = /foto|evidencia|imagen/i.test(String(doc.TipoDocumento || ''));
            return `
                <div style="display: flex; align-items: center; gap: 12px; padding: 10px; background: var(--bg-color); border: 1px solid var(--border-color); border-radius: 8px; margin-bottom: 8px;">
                    ${esFoto ? `<a href="${url}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="${tipo}" style="width: 76px; height: 54px; object-fit: cover; border-radius: 5px;"></a>` : ''}
                    <div style="min-width: 0; flex: 1;">
                        <strong style="display: block; color: var(--primary-color);">${tipo}</strong>
                        <span style="font-size: 0.82em; color: var(--text-muted); word-break: break-all;">${nombre}</span>
                    </div>
                    <a href="${url}" target="_blank" rel="noopener noreferrer" style="color: #3498db; font-weight: bold; white-space: nowrap;">Ver archivo <i data-lucide=external-link aria-hidden=true></i></a>
                </div>
            `;
        }).join('');

        contenido.innerHTML = `
            <div>${listaHtml}</div>
            <div style="display: flex; justify-content: center; margin-top: 15px;">
                <button type="button" onclick="descargarArchivosMasivo(${id}, this)" style="background-color: transparent; color: #3498db; border: 2px solid #3498db; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-weight: bold; width: 100%;">
                    <i data-lucide=archive aria-hidden=true></i> Descargar Todos los Archivos (${documentos.length})
                </button>
            </div>
        `;
        window.refreshIcons?.(contenido);
    } catch (error) {
        console.error('Error al cargar archivos del expediente en cobranza:', error);
        contenido.innerHTML = '<p style="text-align: center; color: #e74c3c;">No se pudieron cargar los archivos del expediente.</p>';
    }
}

function cerrarModalDocumentosCobranza() {
    const modal = document.getElementById('modalDocumentosCobranza');
    if (modal) modal.style.display = 'none';
}

async function descargarArchivosMasivo(ajusteId, btnEl = null) {
    const folio = obtenerFolioRealExp(
        baseExpedientes.find((item) => Number(item.AjusteID) === Number(ajusteId)) || { AjusteID: ajusteId }
    );
    if (typeof window.descargarExpedienteZip === 'function') {
        await window.descargarExpedienteZip(ajusteId, folio, btnEl);
    } else {
        mostrarToast('<i data-lucide=circle-x aria-hidden=true></i> No se cargó el empaquetador ZIP.', 'error');
    }
}

function toggleSiniestroFactura(ajusteId) {
    const idx = siniestrosSeleccionadosFactura.findIndex(s => String(s.AjusteID) === String(ajusteId));
    if (idx > -1) {
        siniestrosSeleccionadosFactura.splice(idx, 1);
    } else {
        const exp = baseExpedientes.find(e => String(e.AjusteID) === String(ajusteId));
        if (!exp) return;

        if (siniestrosSeleccionadosFactura.length > 0) {
            const compActiva = (siniestrosSeleccionadosFactura[0].Seguro || '').trim().toUpperCase();
            const compNueva = (exp.Seguro || '').trim().toUpperCase();
            if (compActiva && compNueva && compActiva !== compNueva) {
                mostrarToast(`<i data-lucide=lock aria-hidden=true></i> Solo puedes agrupar siniestros de ${compActiva} en esta factura.`, 'warning');
                renderizarListaSiniestrosModal();
                return;
            }
        }
        siniestrosSeleccionadosFactura.push(exp);
    }

    renderizarListaSiniestrosModal();
    renderizarChipsSiniestros();

    if (siniestrosSeleccionadosFactura.length > 0) {
        const folios = siniestrosSeleccionadosFactura.map(s => obtenerFolioRealExp(s));
        document.getElementById('facSiniestro').value = folios.join(', ').toUpperCase();
        const sumaKm = siniestrosSeleccionadosFactura.reduce((acc, s) => acc + (parseFloat(s.Kilometros) || 0), 0);
        document.getElementById('facKm').value = sumaKm;

        const primeraComp = (siniestrosSeleccionadosFactura[0].Seguro || '').trim().toUpperCase();
        const selComp = document.getElementById('facCompania');
        if (selComp && Array.from(selComp.options).some(o => o.value === primeraComp)) {
            selComp.value = primeraComp;
        }
    } else {
        document.getElementById('facSiniestro').value = '';
        document.getElementById('facKm').value = 0;
    }
    actualizarAjustadorModalDesdeSeleccion();
}

function renderizarChipsSiniestros() {
    const cont = document.getElementById('chipsSiniestrosSeleccionados');
    if (!cont) return;
    cont.innerHTML = siniestrosSeleccionadosFactura.map(s => {
        const folio = obtenerFolioRealExp(s);
        return `<span class="sin-chip">${folio} <button type="button" onclick="toggleSiniestroFactura(${s.AjusteID})" style="background:none;border:none;color:#e74c3c;cursor:pointer;font-weight:bold;">×</button></span>`;
    }).join('');
}

const buscadorSinModal = document.getElementById('buscadorSiniestrosModal');
if (buscadorSinModal) {
    buscadorSinModal.addEventListener('input', (e) => renderizarListaSiniestrosModal(e.target.value));
}

const formRegistrarFactura = document.getElementById('formRegistrarFactura');
if (formRegistrarFactura) {
    const camposFacturaEtiquetas = {
        facCompania: 'Compañía',
        facFecha: 'Fecha de factura',
        facSiniestro: 'Número de siniestro',
        facNumero: 'Número de factura',
        facSubtotal: 'Subtotal',
        facTotal: 'Total'
    };
    const avisoValidacionFactura = document.getElementById('errorValidacionFactura');
    let avisoInvalidezMostrado = false;
    formRegistrarFactura.addEventListener('invalid', (e) => {
        if (avisoInvalidezMostrado) return;
        avisoInvalidezMostrado = true;
        const nombreCampo = camposFacturaEtiquetas[e.target.id] || e.target.name || 'un campo obligatorio';
        if (avisoValidacionFactura) {
            avisoValidacionFactura.textContent = `Falta completar o corregir: ${nombreCampo}.`;
            avisoValidacionFactura.style.display = 'block';
        }
        mostrarToast(`Falta completar o corregir: ${nombreCampo}.`, 'warning');
    }, true);
    formRegistrarFactura.addEventListener('input', () => {
        avisoInvalidezMostrado = false;
        if (avisoValidacionFactura) avisoValidacionFactura.style.display = 'none';
    });
    formRegistrarFactura.addEventListener('change', () => {
        avisoInvalidezMostrado = false;
        if (avisoValidacionFactura) avisoValidacionFactura.style.display = 'none';
    });
    formRegistrarFactura.addEventListener('reset', () => {
        avisoInvalidezMostrado = false;
        if (avisoValidacionFactura) {
            avisoValidacionFactura.textContent = '';
            avisoValidacionFactura.style.display = 'none';
        }
    });

    formRegistrarFactura.addEventListener('submit', async (e) => {
        e.preventDefault();
        const registroEdicion = facturaEnEdicion;
        const editandoFactura = Boolean(registroEdicion);
        const fechaISO = parsearFechaDDMMYYYYaISO(document.getElementById('facFecha').value);
        if (!fechaISO) {
            if (avisoValidacionFactura) {
                avisoValidacionFactura.textContent = 'Fecha de factura: usa el formato DD/MM/AAAA y una fecha válida.';
                avisoValidacionFactura.style.display = 'block';
            }
            return mostrarToast('Fecha de factura: usa el formato DD/MM/AAAA y una fecha válida.', 'warning');
        }

        const idsSeleccionados = siniestrosSeleccionadosFactura.map((s) => Number(s.AjusteID)).filter(Number.isInteger);
        const esFacturacionMasiva = idsSeleccionados.length > 1;
        const folioSiniestro = idsSeleccionados.length === 1
            ? obtenerFolioRealExp(siniestrosSeleccionadosFactura[0])
            : document.getElementById('facSiniestro').value.trim().toUpperCase();

        const formData = new FormData();
        formData.append('fecha_factura', fechaISO);
        formData.append('compania', document.getElementById('facCompania').value.toUpperCase());
        formData.append('folio_siniestro', folioSiniestro);
        formData.append('numero_factura', document.getElementById('facNumero').value.trim().toUpperCase());
        if (!editandoFactura) formData.append('siniestros_ids', JSON.stringify(idsSeleccionados));
        if (editandoFactura && registroEdicion.ajusteId) {
            formData.append('siniestro_id', registroEdicion.ajusteId);
        } else if (idsSeleccionados.length === 1) {
            formData.append('siniestro_id', idsSeleccionados[0]);
        }
        formData.append('folio_fiscal', document.getElementById('facUuid').value.trim().toUpperCase());
        formData.append('km', document.getElementById('facKm').value || 0);
        formData.append('subtotal', document.getElementById('facSubtotal').value || 0);
        formData.append('iva', document.getElementById('facIva').value || 0);
        formData.append('total', document.getElementById('facTotal').value || 0);
        formData.append('ajustador_cobranza', (document.getElementById('facAjustador')?.value || '').trim().toUpperCase());
        formData.append('tramite', document.getElementById('facTramite').value.trim().toUpperCase());
        formData.append('analista_compania', document.getElementById('facAnalista').value.trim().toUpperCase());
        formData.append('sipac', document.getElementById('facSipac').value.trim().toUpperCase());
        formData.append('estatus', editandoFactura ? registroEdicion.estatus : 'PENDIENTE');
        formData.append('observaciones', document.getElementById('facObservaciones').value.trim());

        const xmlFile = document.getElementById('inputXmlFactura').files[0];
        const pdfFile = document.getElementById('inputPdfFactura').files[0];
        if (xmlFile) formData.append('xml', xmlFile);
        if (pdfFile) formData.append('pdf', pdfFile);

        try {
            const endpoint = editandoFactura
                ? `https://api.aspv.com.mx/api/cobranza/${registroEdicion.id}`
                : (esFacturacionMasiva
                ? 'https://api.aspv.com.mx/api/cobranza/masivo'
                : 'https://api.aspv.com.mx/api/cobranza');
            const res = await authFetch(endpoint, {
                method: editandoFactura ? 'PUT' : 'POST',
                body: formData
            });
            if (res.ok) {
                mostrarToast(
                    editandoFactura
                        ? "<i data-lucide=check-circle-2 aria-hidden=true></i> Cambios de factura guardados exitosamente."
                        : "<i data-lucide=check-circle-2 aria-hidden=true></i> Factura registrada exitosamente.",
                    "success"
                );
                pendientesSeleccionados.clear();
                if (avisoValidacionFactura) avisoValidacionFactura.style.display = 'none';
                cerrarModalRegistrarFactura();
                cargarDatosCobranza();
            } else {
                const err = await res.json().catch(() => ({}));
                const mensaje = err.error || (editandoFactura
                    ? 'No se pudo actualizar la factura. Verifica los datos.'
                    : 'No se pudo registrar la factura. Verifica los datos.');
                if (avisoValidacionFactura) {
                    avisoValidacionFactura.textContent = mensaje;
                    avisoValidacionFactura.style.display = 'block';
                }
                mostrarToast(`${editandoFactura ? 'Error al actualizar' : 'Error al registrar'}: ${mensaje}`, 'error');
            }
        } catch (error) {
            mostrarToast(
                editandoFactura
                    ? "<i data-lucide=circle-x aria-hidden=true></i> Error de conexión al actualizar factura."
                    : "<i data-lucide=circle-x aria-hidden=true></i> Error de conexión al registrar factura.",
                "error"
            );
        }
    });
}

// ==========================================
// MODAL 2: ACTUALIZAR COBRO / CONCILIACIÓN
// ==========================================
function abrirModalConciliar(id) {
    const reg = baseCobranza.find(r => String(r.id) === String(id));
    if (!reg) return;

    const estatusNorm = obtenerEstatusNormalizadoCobranza(reg);
    if (reg.esPendienteFacturar || estatusNorm === 'POR FACTURAR') {
        if (reg.ajusteId !== null && reg.ajusteId !== undefined && reg.ajusteId !== '') {
            facturarSiniestrosDirecto([String(reg.ajusteId)]);
        } else {
            mostrarToast('<i data-lucide=triangle-alert aria-hidden=true></i> Primero debes registrar la factura antes de conciliar.', 'warning');
        }
        return;
    }

    document.getElementById('conciliarId').value = reg.id;
    const tieneFactura = reg.factura && reg.factura !== 'NULL';
    const textoFactura = tieneFactura ? `Factura ${reg.factura}` : 'Sin factura asignada';
    document.getElementById('conciliarSubtitulo').innerText = `${textoFactura} — ${reg.compania || 'Sin compañía'} (${fmtMXN(reg.total)})`;
    document.getElementById('conciliarEstatus').value = reg.estatus || 'PENDIENTE';
    document.getElementById('conciliarFechaPago').value = reg.fechaPago ? formatearFechaInputISO(reg.fechaPago) : '';
    document.getElementById('conciliarTransaccion').value = reg.numeroTransaccion || '';
    document.getElementById('conciliarComplemento').value = reg.complemento || '';
    document.getElementById('conciliarObservaciones').value = reg.observaciones || '';

    document.getElementById('modalConciliarCobro').style.display = 'flex';
}

function cerrarModalConciliar() {
    document.getElementById('modalConciliarCobro').style.display = 'none';
}

const formConciliarCobro = document.getElementById('formConciliarCobro');
if (formConciliarCobro) {
    formConciliarCobro.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('conciliarId').value;
        const fechaPagoRaw = document.getElementById('conciliarFechaPago').value.trim();
        const fechaPagoISO = fechaPagoRaw ? parsearFechaDDMMYYYYaISO(fechaPagoRaw) : null;

        const payload = {
            estatus: document.getElementById('conciliarEstatus').value,
            fecha_pago: fechaPagoISO,
            numero_transaccion: document.getElementById('conciliarTransaccion').value.trim().toUpperCase(),
            complemento: document.getElementById('conciliarComplemento').value.trim().toUpperCase(),
            observaciones: document.getElementById('conciliarObservaciones').value.trim()
        };

        try {
            const res = await authFetch(`https://api.aspv.com.mx/api/cobranza/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Cobro y conciliación actualizados.", "success");
                cerrarModalConciliar();
                cargarDatosCobranza();
            } else {
                const err = await res.json().catch(() => ({}));
                mostrarToast(`<i data-lucide=circle-x aria-hidden=true></i> Error al actualizar: ${err.error || 'Intenta nuevamente.'}`, "error");
            }
        } catch (error) {
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de conexión al actualizar cobro.", "error");
        }
    });
}

// ==========================================
// PERFIL DE USUARIO Y SOCKET.IO
// ==========================================
async function cargarDatosPerfil() {
    if (!miUsuarioIdGbl) return;
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/perfil/${miUsuarioIdGbl}`);
        if (res.ok) {
            const perfil = await res.json();
            const avatarUrl = perfil.FotoPerfil ? construirUrlArchivo(perfil.FotoPerfil) : 'assets/img/LogoASPV.jpg';
            const avatarHeader = document.getElementById('avatarHeader');
            if (avatarHeader) avatarHeader.src = avatarUrl;
            const previewFoto = document.getElementById('previewFotoPerfil');
            if (previewFoto) previewFoto.src = avatarUrl;
            const correoInput = document.getElementById('correoPerfil');
            if (correoInput) correoInput.value = perfil.Correo;
            const telInput = document.getElementById('telefonoPerfil');
            if (telInput) telInput.value = perfil.Telefono || '';
        }
    } catch (error) {}
}

function abrirModalPerfil() { const m = document.getElementById('modalPerfil'); if (m) m.style.display = 'flex'; }
function cerrarModalPerfil() { const m = document.getElementById('modalPerfil'); if (m) m.style.display = 'none'; }

const inputFoto = document.getElementById('inputFotoPerfil');
if (inputFoto) {
    inputFoto.addEventListener('change', function(e) {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = function(ev) { document.getElementById('previewFotoPerfil').src = ev.target.result; };
            reader.readAsDataURL(e.target.files[0]);
        }
    });
}

const formPerfil = document.getElementById('formPerfil');
if (formPerfil) {
    formPerfil.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('telefono', document.getElementById('telefonoPerfil').value.trim());
        const foto = document.getElementById('inputFotoPerfil').files[0];
        if (foto) formData.append('fotoPerfil', foto);
        try {
            const res = await authFetch(`https://api.aspv.com.mx/api/perfil/${miUsuarioIdGbl}`, { method: 'POST', body: formData });
            if (res.ok) { mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Perfil actualizado.", "success"); cargarDatosPerfil(); cerrarModalPerfil(); }
        } catch (error) {}
    });
}

document.addEventListener("DOMContentLoaded", () => {
    const nombreUI = document.getElementById('nombreUsuarioUI');
    if (nombreUI) nombreUI.innerText = `Hola, ${nombreUsuario}`;
    sincronizarTemaFlatpickr(localStorage.getItem('aspv_tema') === 'dark');
    inicializarFlatpickrFactura();
    inicializarFiltrosFechaCobranza();
    cargarDatosPerfil();
    cargarDatosCobranza();
});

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
        mostrarToast(mensaje, 'info');
        if (window.Notification && Notification.permission === 'granted') {
            new Notification('ASPV - Nueva Notificación', { body: mensaje });
        }
    });
}
