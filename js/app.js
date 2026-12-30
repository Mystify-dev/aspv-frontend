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

    setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3500);
}

// ==========================================
// SEGURIDAD Y CONTROL DE ACCESO
// ==========================================
const rolUsuario = localStorage.getItem('aspv_rol');
const nombreUsuario = localStorage.getItem('aspv_nombre');
const miUsuarioIdGbl = localStorage.getItem('aspv_id');
const TIPOS_RECUPERACION_DOCUMENTO = [
    'RECUPERACION_DOCUMENTO_SIPAC',
    'RECUPERACION_DOCUMENTO_TRADICIONAL'
];
const TIPOS_DOCUMENTOS_OFICIALES = [
    'DOA',
    'ORD',
    'PM',
    'INVENTARIO',
    ...TIPOS_RECUPERACION_DOCUMENTO
];

function esDocumentoOficial(tipoDocumento) {
    return TIPOS_DOCUMENTOS_OFICIALES.includes(tipoDocumento);
}

function obtenerEtiquetaDocumento(tipoDocumento) {
    const etiquetas = {
        DOA: 'DUA',
        ORD: 'ORD',
        PM: 'PM',
        INVENTARIO: 'Inventario',
        RECUPERACION_DOCUMENTO_SIPAC: 'Recuperación de documento (SIPAC)',
        RECUPERACION_DOCUMENTO_TRADICIONAL: 'Recuperación de documento (Tradicional)'
    };
    return etiquetas[tipoDocumento] || tipoDocumento;
}

function parsearFechaLocalOInstante(valor) {
    if (!valor) return null;
    if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
        return valor;
    }

    const texto = String(valor).trim();
    const fechaCalendario = texto.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (fechaCalendario) {
        const [, anio, mes, dia] = fechaCalendario;
        const fecha = new Date(Number(anio), Number(mes) - 1, Number(dia));
        if (
            fecha.getFullYear() !== Number(anio) ||
            fecha.getMonth() !== Number(mes) - 1 ||
            fecha.getDate() !== Number(dia)
        ) return null;
        return fecha;
    }

    const fecha = new Date(texto);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function claveFechaLocal(valor) {
    const fecha = parsearFechaLocalOInstante(valor);
    if (!fecha) return null;
    return Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

function calcularDiasDesdeAccidente(fechaAccidente, fechaReferencia = new Date()) {
    const fechaSiniestroLocal = claveFechaLocal(fechaAccidente);
    const fechaReferenciaLocal = claveFechaLocal(fechaReferencia);
    if (fechaSiniestroLocal === null || fechaReferenciaLocal === null) return 0;
    return Math.max(0, Math.floor((fechaReferenciaLocal - fechaSiniestroLocal) / 86400000));
}

function documentacionEntregadaATiempo(expediente) {
    const documentosCompletos = expediente?.docsCompletos ?? expediente?.DocsCompletos;
    if (![true, 1, '1', 'true'].includes(
        typeof documentosCompletos === 'string' ? documentosCompletos.toLowerCase() : documentosCompletos
    )) return false;

    const fechaInicio = parsearFechaLocalOInstante(
        expediente.FechaCreacion || expediente.fechaCreacion ||
        expediente.FechaOcurrencia || expediente.fechaOcurrencia
    );
    const fechaEntrega = parsearFechaLocalOInstante(
        expediente.FechaEntregaDocs || expediente.fechaEntregaDocs
    );
    if (!fechaInicio || !fechaEntrega) return false;

    const horasTranscurridas = (fechaEntrega.getTime() - fechaInicio.getTime()) / (60 * 60 * 1000);
    return horasTranscurridas >= 0 && horasTranscurridas <= 24;
}

function actualizarAvisoFechaAccidente() {
    const campoFecha = document.getElementById('fechaAccidente');
    const aviso = document.getElementById('alertaFechaFueraTiempo');
    if (!campoFecha || !aviso) return 0;
    const diasAtras = calcularDiasDesdeAccidente(campoFecha.value);
    aviso.style.display = diasAtras > 0 ? 'block' : 'none';
    aviso.textContent = diasAtras > 0
        ? `⚠️ FUERA DE TIEMPO: la fecha del accidente es de hace ${diasAtras} día(s).`
        : '';
    return diasAtras;
}

document.getElementById('fechaAccidente')?.addEventListener('change', actualizarAvisoFechaAccidente);
document.getElementById('fechaAccidente')?.addEventListener('input', actualizarAvisoFechaAccidente);

// Aquí quitamos la restricción de Ajustador. Ahora cualquier usuario logueado puede entrar.
if (!rolUsuario) window.location.href = 'login.html';
document.addEventListener("DOMContentLoaded", () => { document.getElementById('nombreUsuarioUI').innerText = `Hola, ${nombreUsuario}`; });
function cerrarSesion() { localStorage.clear(); window.location.href = 'login.html'; }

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
// ACCESIBILIDAD
// ==========================================
function aplicarPreferencias() {
    const temaGuardado = localStorage.getItem('aspv_tema');
    const textoGuardado = localStorage.getItem('aspv_texto');
    if (temaGuardado === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    if (textoGuardado) document.documentElement.setAttribute('data-text', textoGuardado);
}
aplicarPreferencias();
function cambiarTema(tema) {
    if (tema === 'dark') { document.documentElement.setAttribute('data-theme', 'dark'); localStorage.setItem('aspv_tema', 'dark'); }
    else { document.documentElement.removeAttribute('data-theme'); localStorage.setItem('aspv_tema', 'light'); }
}
function cambiarTexto(tamano) { document.documentElement.setAttribute('data-text', tamano); localStorage.setItem('aspv_texto', tamano); }

// ==========================================
// WEBSOCKETS (SOCKET.IO) - NOTIFICACIONES EN TIEMPO REAL
// ==========================================
// 1. Conectarnos al backend en el puerto 3000
const socket = window.socket || io("https://api.aspv.com.mx", { auth: { token: localStorage.getItem('token') } });
window.socket = socket;

socket.on("connect", () => {
    console.log("Conectado al servidor de chat de ASPV");
    // Le informamos al backend quién se conectó (usamos el ID de la sesión real)
    if (miUsuarioIdGbl) {
        socket.emit("registerUser", miUsuarioIdGbl);
    }
});

if (socket.connected && miUsuarioIdGbl) {
    socket.emit("registerUser", miUsuarioIdGbl);
}

socket.on('nuevaNotificacion', (noti) => {
    const mensaje = (noti && (noti.Mensaje || noti.mensaje)) || 'Tienes una nueva alerta operativa';
    revisarNotificaciones();
    mostrarToast(mensaje, 'info');
    if (window.Notification && Notification.permission === 'granted') {
        new Notification('ASPV - Nueva Notificación', { body: mensaje });
    }
});

// 3. Escuchar notificaciones para pintar el globo rojo
socket.on("updateUnreadBadge", (data) => {
    console.log("¡Alerta de nuevo mensaje de chat!", data);

    // Buscamos el ícono rojo en tu HTML (asegúrate de que el id coincida en tu vista, en index.html está como badgeNotificaciones)
    const badge = document.getElementById("badgeNotificaciones");

    if (badge) {
        badge.innerText = data.count; // Cambia el número
        badge.style.display = data.count > 0 ? "block" : "none"; // Hace visible el circulito
    }
});


// ==========================================
// LÓGICA DE NEGOCIO ASPV (CON 2DA ATENCIÓN)
// ==========================================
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

function construirLinkDUA(exp) {
    const params = new URLSearchParams({
        embed: '1',
        id: String(exp.AjusteID ?? exp.ajusteId ?? exp.id ?? ''),
        folio: obtenerFolioReal(exp),
        fecha: exp.FechaOcurrencia || exp.fechaOcurrencia || '',
        ciudad: exp.Lugar || exp.lugar || '',
        compania: exp.Seguro || exp.seguro || '',
        asegurado: exp.nombre_asegurado || exp.NombreAsegurado || exp.nombreAsegurado || '',
        ajustador: exp.AjustadorNombre || exp.ajustadorNombre || nombreUsuario || ''
    });
    return `dua.html?${params.toString()}`;
}

function abrirDUAModal(url = 'dua.html?embed=1') {
    const modal = document.getElementById('modalDUA');
    const iframe = document.getElementById('iframeDUA');
    if (!modal || !iframe) {
        window.location.href = url;
        return;
    }
    window.duaFocusBeforeModal = document.activeElement;
    const destino = new URL(url, window.location.href);
    destino.searchParams.set('embed', '1');
    iframe.src = destino.href;
    modal.hidden = false;
    document.body.classList.add('dua-modal-open');
    window.refreshIcons?.(modal);
    document.getElementById('cerrarModalDUA')?.focus();
}

function cerrarDUAModalAhora() {
    const modal = document.getElementById('modalDUA');
    const iframe = document.getElementById('iframeDUA');
    if (iframe) iframe.src = 'about:blank';
    if (modal) modal.hidden = true;
    document.body.classList.remove('dua-modal-open');
    window.duaFocusBeforeModal?.focus?.();
    window.duaFocusBeforeModal = null;
}

function solicitarCerrarDUAModal() {
    const iframe = document.getElementById('iframeDUA');
    if (!iframe?.contentWindow || !iframe.src || iframe.src === 'about:blank') {
        cerrarDUAModalAhora();
        return;
    }
    let terminado = false;
    const cerrar = () => {
        if (terminado) return;
        terminado = true;
        clearTimeout(timeout);
        window.removeEventListener('message', recibirConfirmacion);
        cerrarDUAModalAhora();
    };
    const recibirConfirmacion = event => {
        if (event.source === iframe.contentWindow && event.origin === window.location.origin && event.data?.type === 'dua:draft-flushed') cerrar();
    };
    const timeout = setTimeout(cerrar, 1800);
    window.addEventListener('message', recibirConfirmacion);
    try {
        iframe.contentWindow.postMessage({ type: 'dua:flush-draft' }, window.location.origin);
    } catch (error) {
        cerrar();
    }
}

window.abrirDUAModal = abrirDUAModal;
document.getElementById('cerrarModalDUA')?.addEventListener('click', solicitarCerrarDUAModal);
document.getElementById('modalDUA')?.addEventListener('click', event => {
    if (event.target.id === 'modalDUA') solicitarCerrarDUAModal();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.getElementById('modalDUA')?.hidden) solicitarCerrarDUAModal();
});
window.addEventListener('message', event => {
    const iframe = document.getElementById('iframeDUA');
    if (event.source !== iframe?.contentWindow || event.origin !== window.location.origin) return;

    if (event.data?.type === 'dua:document-attached') {
        const ajusteId = event.data.ajusteId;
        cargarTablaExpedientes();
        cargarResumenDashboard();
        const modalDetalle = document.getElementById('modalDetalle');
        if (
            ajusteId !== undefined &&
            modalDetalle?.style.display === 'flex' &&
            String(expedienteEditandoActual?.ajusteId) === String(ajusteId)
        ) {
            verDetalle(ajusteId);
        }
        return;
    }

    if (event.data?.type === 'dua:request-close') solicitarCerrarDUAModal();
});

// Conversión automática a MAYÚSCULAS en inputs de texto de siniestros
['numSiniestro', 'nombreAsegurado', 'municipio', 'poliza', 'relatoriaSiniestro'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('input', function () {
            const start = this.selectionStart;
            const end = this.selectionEnd;
            this.value = this.value.toUpperCase();
            if (start !== null && end !== null) this.setSelectionRange(start, end);
        });
    }
});

let expedienteActualId = null;

function abrirDUAActual() {
    const seleccion = typeof expedienteEditandoActual !== 'undefined' ? expedienteEditandoActual : null;
    const ajusteActivo = expedienteActualId || seleccion?.ajusteId;
    if (!ajusteActivo) {
        abrirDUAModal('dua.html?embed=1');
        return;
    }
    const info = seleccion && String(seleccion.ajusteId) === String(ajusteActivo) ? seleccion.info || {} : {};
    const esExpedienteEnCaptura = Boolean(expedienteActualId);
    const params = new URLSearchParams({
        embed: '1',
        id: String(ajusteActivo),
        folio: esExpedienteEnCaptura ? document.getElementById('numSiniestro')?.value || '' : info.folioAseguradora || info.FolioAseguradora || '',
        fecha: esExpedienteEnCaptura ? document.getElementById('fechaAccidente')?.value || '' : info.fechaOcurrencia || info.FechaOcurrencia || '',
        ciudad: esExpedienteEnCaptura ? [document.getElementById('municipio')?.value, document.getElementById('estadoLugar')?.value].filter(Boolean).join(', ') : info.lugar || info.Lugar || '',
        compania: esExpedienteEnCaptura ? document.getElementById('aseguradora')?.value || '' : info.seguro || info.Seguro || '',
        asegurado: esExpedienteEnCaptura ? document.getElementById('nombreAsegurado')?.value || '' : info.nombre_asegurado || info.nombreAsegurado || info.NombreAsegurado || '',
        ajustador: info.ajustadorNombre || info.AjustadorNombre || nombreUsuario || ''
    });
    abrirDUAModal(`dua.html?${params.toString()}`);
}

document.getElementById('btnLlenarDUA')?.addEventListener('click', abrirDUAActual);
document.getElementById('tablaExpedientes')?.addEventListener('click', event => {
    const action = event.target.closest('[data-dua-url]');
    if (!action) return;
    event.preventDefault();
    abrirDUAModal(action.dataset.duaUrl);
});

document.getElementById('formExpediente').addEventListener('submit', async (e) => {
    e.preventDefault();
    const diasDesdeAccidente = actualizarAvisoFechaAccidente();

    const checkComp = document.getElementById('checkComplementario');
    const municipioUpper = document.getElementById('municipio').value.trim().toUpperCase();
    const estadoUpper = document.getElementById('estadoLugar').value.trim().toUpperCase();
    const nombreAseguradoUpper = (document.getElementById('nombreAsegurado') ? document.getElementById('nombreAsegurado').value.trim() : '').toUpperCase();
    const polizaUpper = (document.getElementById('poliza') ? document.getElementById('poliza').value.trim() : '').toUpperCase();

    const datosSiniestro = {
        numSiniestro: document.getElementById('numSiniestro').value.trim().toUpperCase(),
        fechaAccidente: document.getElementById('fechaAccidente').value,
        nombre_asegurado: nombreAseguradoUpper,
        poliza: polizaUpper,
        municipio: municipioUpper,
        estadoLugar: estadoUpper,
        lugar: `${municipioUpper}, ${estadoUpper}`,
        seguro: document.getElementById('aseguradora').value.toUpperCase(),
        kilometros: document.getElementById('kmSiniestro').value,
        relatoria: document.getElementById('relatoriaSiniestro').value.trim().toUpperCase(),
        tipoCobertura: document.getElementById('tipoCobertura').value,
        tipoSiniestro: document.getElementById('tipoSiniestro').value,
        esComplementario: checkComp ? checkComp.checked : false // <-- LEEMOS LA CASILLA VIP
    };

    if (!datosSiniestro.numSiniestro || !datosSiniestro.fechaAccidente) return mostrarToast("Por favor, llena al menos el número de siniestro y la fecha.", "warning");

    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/ajustes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                AjustadorID: localStorage.getItem('aspv_id'),
                FolioAseguradora: datosSiniestro.numSiniestro,
                FechaOcurrencia: datosSiniestro.fechaAccidente,
                nombre_asegurado: datosSiniestro.nombre_asegurado,
                Poliza: datosSiniestro.poliza,
                Lugar: datosSiniestro.lugar,
                Seguro: datosSiniestro.seguro,
                Kilometros: datosSiniestro.kilometros,
                Relatoria: datosSiniestro.relatoria,
                TipoCobertura: datosSiniestro.tipoCobertura,
                TipoSiniestro: datosSiniestro.tipoSiniestro,
                esComplementario: datosSiniestro.esComplementario, // <-- ENVIAMOS EL PASE VIP AL PORTERO
                remitente: nombreUsuario
            })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            if (resultado.codigo === 'DUPLICADO') {
                mostrarToast(resultado.mensaje, "error");
                return;
            }
            mostrarToast(`Error del servidor: ${resultado.error || 'Intente de nuevo'}`, "error");
            return;
        }

        expedienteActualId = resultado.ajusteId;
        if (diasDesdeAccidente > 0) {
            mostrarToast(`Expediente creado. FUERA DE TIEMPO: accidente ocurrido hace ${diasDesdeAccidente} día(s).`, "warning");
        } else {
            mostrarToast(`¡Expediente ${datosSiniestro.numSiniestro} creado! Sube tus documentos.`, "success");
        }
        if (checkComp) checkComp.checked = false; // Limpiamos la casilla tras el éxito

        cargarResumenDashboard();
        cargarTablaExpedientes();
        revisarNotificaciones();

    } catch (error) { mostrarToast("No se pudo conectar con el servidor.", "error"); }
});

document.getElementById('formDocumentos').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!expedienteActualId) return mostrarToast("Primero debes 'Continuar a documentación' para crear un nuevo expediente.", "warning");

    const archivoDOA = document.getElementById('archivoDOA').files[0]; const naDOA = document.getElementById('naDOA_main').checked;
    const archivoORD = document.getElementById('archivoORD').files[0]; const naORD = document.getElementById('naORD_main').checked;
    const archivoPM = document.getElementById('archivoPM').files[0]; const naPM = document.getElementById('naPM_main').checked;
    const archivoInventario = document.getElementById('archivoInventario').files[0]; const naInventario = document.getElementById('naInventario_main').checked;
    const archivoRecuperacion = document.getElementById('archivoRecuperacion').files[0]; const naRecuperacion = document.getElementById('naRecuperacion_main').checked;
    const tipoRecuperacion = document.getElementById('tipoRecuperacionDocumento_main').value;

    if (!archivoDOA && !naDOA) return mostrarToast("Para DUA: Sube un archivo o marca N/A", "warning");
    if (!archivoORD && !naORD) return mostrarToast("Para ORD: Sube un archivo o marca N/A", "warning");
    if (!archivoPM && !naPM) return mostrarToast("Para PM: Sube un archivo o marca N/A", "warning");
    if (!archivoInventario && !naInventario) return mostrarToast("Para Inventario: sube un archivo o marca N/A", "warning");
    if (!archivoRecuperacion && !naRecuperacion) return mostrarToast("Para Recuperación de documento: sube el archivo o marca N/A", "warning");

    const subirArchivo = async (archivo, tipo, noAplica) => {
        const formData = new FormData();
        formData.append('expedienteId', expedienteActualId);
        formData.append('tipoDocumento', tipo);
        formData.append('noAplica', noAplica ? 'true' : 'false');
        if (archivo) formData.append('archivo', archivo);
        const respuesta = await authFetch('https://api.aspv.com.mx/api/documentos', { method: 'POST', body: formData });
        if (!respuesta.ok) {
            const error = await respuesta.json().catch(() => ({}));
            throw new Error(error.error || `No se pudo guardar el documento ${tipo}.`);
        }
    };

    const inputFotos = document.getElementById('archivosFotos');
    if (inputFotos && inputFotos.files.length > 70) {
        return mostrarToast("<i data-lucide=triangle-alert aria-hidden=true></i> El límite máximo es de 70 fotografías por expediente.", "error");
    }

    try {
        mostrarToast(`Procesando documentación del expediente ${expedienteActualId}...`, "info");
        await subirArchivo(archivoDOA, 'DOA', naDOA);
        await subirArchivo(archivoORD, 'ORD', naORD);
        await subirArchivo(archivoPM, 'PM', naPM);
        await subirArchivo(archivoInventario, 'INVENTARIO', naInventario);
        await subirArchivo(archivoRecuperacion, tipoRecuperacion, naRecuperacion);

        if (inputFotos && inputFotos.files.length > 0) {
            let contador = 1;
            for (const foto of inputFotos.files) {
                const formDataFotos = new FormData();
                formDataFotos.append('expedienteId', expedienteActualId);
                formDataFotos.append('tipoDocumento', `Evidencia_${contador}`);
                formDataFotos.append('noAplica', 'false');
                formDataFotos.append('archivo', foto);
                const respuestaFoto = await authFetch('https://api.aspv.com.mx/api/documentos', {
                    method: 'POST',
                    body: formDataFotos
                });
                if (!respuestaFoto.ok) {
                    const error = await respuestaFoto.json().catch(() => ({}));
                    throw new Error(error.error || 'No se pudieron guardar todas las fotografías.');
                }
                contador++;
            }
        }
    } catch (error) {
        return mostrarToast(error.message || "Error al subir la documentación del expediente.", "error");
    }

    mostrarToast(`¡Documentos guardados con éxito para el Expediente ${expedienteActualId}!`, "success");
    document.getElementById('formExpediente').reset();
    actualizarAvisoFechaAccidente();
    document.getElementById('formDocumentos').reset();
    document.getElementById('archivoDOA').disabled = false;
    document.getElementById('archivoORD').disabled = false;
    document.getElementById('archivoPM').disabled = false;
    document.getElementById('archivoInventario').disabled = false;
    document.getElementById('archivoRecuperacion').disabled = false;
    document.getElementById('tipoRecuperacionDocumento_main').disabled = false;
    if (inputFotos) inputFotos.value = "";
    expedienteActualId = null;
    cargarResumenDashboard();
});

// ==========================================
// DASHBOARD Y TABLAS
// ==========================================
async function cargarResumenDashboard() {
    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/lista-expedientes');
        if (respuesta.ok) {
            const expedientes = await respuesta.json();
            const misExpedientes = expedientes.filter(exp => exp.AjustadorNombre === nombreUsuario);
            const activos = misExpedientes.filter(exp => exp.Estado !== 'Concluido').length;
            document.getElementById('contadorExpedientes').innerText = activos;
            document.getElementById('contadorDocumentos').innerHTML = `${activos > 0 ? 'Revisar' : '0'} <span style="font-size: 0.4em; color: #ffb703;">Pendientes</span>`;
        }
    } catch (error) {}
}
cargarResumenDashboard();

async function cargarTablaExpedientes() {
    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/lista-expedientes');
        if (respuesta.ok) {
            const expedientes = await respuesta.json();
            const misExpedientes = expedientes.filter(exp => exp.AjustadorNombre === nombreUsuario);
            const tbody = document.getElementById('tablaExpedientes');
            tbody.innerHTML = '';

            misExpedientes.forEach((exp, index) => {
                const folioReal = obtenerFolioReal(exp);
                const folioRealEsc = folioReal.replace(/'/g, "\\'");
                const linkDUA = construirLinkDUA(exp);

                const fechaOcurrencia = formatearFechaDDMMYYYY(exp.FechaOcurrencia);
                const diasDesdeAccidente = calcularDiasDesdeAccidente(exp.FechaOcurrencia, exp.FechaCreacion || new Date());
                const etiquetaFueraTiempo = diasDesdeAccidente > 0 && !documentacionEntregadaATiempo(exp)
                    ? `<span title="Accidente ocurrido ${diasDesdeAccidente} día(s) antes del registro" style="display: inline-block; margin-top: 4px; background: rgba(231, 76, 60, 0.12); color: #e74c3c; border: 1px solid rgba(231, 76, 60, 0.45); padding: 2px 7px; border-radius: 10px; font-size: 0.72em; font-weight: bold;">⚠ Fuera de tiempo · ${diasDesdeAccidente} día(s)</span>`
                    : '';
                const aseguradoTxt = exp.nombre_asegurado || exp.NombreAsegurado || 'N/A';
                const colorEstado = exp.Estado === 'Concluido' ? '#2ecc71' : '#f39c12';

                // LA ETIQUETA VISUAL VIP
                const badgeComp = exp.EsComplementario ? `<span style="background: #8e44ad; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.7em; margin-left: 8px;">2da Atención</span>` : '';

                tbody.innerHTML += `
                    <tr style="border-bottom: 1px solid var(--border-color); transition: background 0.3s;">
                        <td style="padding: 15px 10px; font-weight: bold;">${folioReal} ${badgeComp}</td>
                        <td style="padding: 15px 10px;">${aseguradoTxt}</td>
                        <td style="padding: 15px 10px; color: var(--text-muted);">${fechaOcurrencia}<br>${etiquetaFueraTiempo}</td>
                        <td style="padding: 15px 10px;">
                            <span style="background-color: ${colorEstado}20; color: ${colorEstado}; padding: 5px 10px; border-radius: 20px; font-size: 0.85em; font-weight: bold;">
                                ${exp.Estado}
                            </span>
                        </td>
                        <td style="padding: 15px 10px;">
                            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                                <button onclick="folioVisualApp = '${folioRealEsc}'; verDetalle(${exp.AjusteID})" style="background: transparent; color: var(--primary-color); border: 1px solid var(--primary-color); padding: 5px 15px; border-radius: 5px; cursor: pointer; font-size: 0.85em;">
                                    Ver detalle
                                </button>
                                <button type="button" class="dua-compact-action dua-row-action" data-dua-url="${linkDUA}"><i data-lucide=file-signature aria-hidden=true></i> DUA Digital</button>
                            </div>
                        </td>
                    </tr>
                `;
            });
            window.refreshIcons?.(tbody);
        }
    } catch (error) {}
}
cargarTablaExpedientes();

// ==========================================
// MODAL DE DETALLE Y COMENTARIOS (VERTICAL ORIGINAL)
// ==========================================
let folioVisualApp = null;
let expedienteEditandoActual = null;
async function verDetalle(ajusteId) {
    const modal = document.getElementById('modalDetalle');
    const modalContenido = document.getElementById('modalContenido');

    // Regresamos el modal a su tamaño original delgado
    const tarjetaModal = modal.querySelector('.card');
    if (tarjetaModal) {
        tarjetaModal.style.width = '550px';
        tarjetaModal.style.maxWidth = '90%';
    }

    document.getElementById('modalExpId').innerText = folioVisualApp || `SIN-${String(ajusteId).padStart(3, '0')}`;
    modal.style.display = 'flex';
    modalContenido.innerHTML = '<p style="color: var(--text-muted); text-align: center;">Cargando información...</p>';

    try {
        const resDocs = await authFetch(`https://api.aspv.com.mx/api/documentos/${ajusteId}`);
        const resInfo = await authFetch(`https://api.aspv.com.mx/api/ajustes/${ajusteId}`);
        let htmlContenido = '';
        let documentosDetalle = [];
        let esDuenoExpediente = false;

        if (resInfo.ok) {
            const info = await resInfo.json();
            const creadorId = info.ajustador_id ?? info.ajustadorId ?? info.AjustadorID;
            esDuenoExpediente = creadorId !== undefined && creadorId !== null && String(creadorId) === String(miUsuarioIdGbl);
            expedienteEditandoActual = { ajusteId, info, esDueno: esDuenoExpediente };
            const colorAlerta = info.penalizado ? '#e74c3c' : '#2ecc71';
            const etiquetaComp = info.esComplementario ? `<span style="background: #8e44ad; color: white; padding: 3px 8px; border-radius: 5px; font-size: 0.8em; font-weight: bold;">Siniestro Complementario (2da Atención)</span>` : '';
            const aseguradoDetalle = info.nombre_asegurado || info.NombreAsegurado || 'N/A';
            const fechaDetalle = formatearFechaDDMMYYYY(info.fechaOcurrencia || info.FechaOcurrencia);

            htmlContenido += `
                <div style="background: var(--bg-color); padding: 15px; border-radius: 8px; margin-bottom: 15px; border: 1px solid var(--border-color);">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
                        <p style="margin: 0; font-size: 0.9em; color: var(--text-color);"><strong>Estado actual:</strong> ${info.estado}</p>
                        <div style="display: flex; gap: 8px; align-items: center;">
                            ${etiquetaComp}
                            ${esDuenoExpediente ? `<button type="button" onclick="abrirModalEditarExpediente()" style="background: #f39c12; color: white; border: none; padding: 5px 10px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 0.8em;"><i data-lucide=pencil aria-hidden=true></i> Editar Expediente</button>` : ''}
                        </div>
                    </div>
                    <p style="margin: 0 0 6px 0; font-size: 0.85em; color: var(--text-color);"><strong>Asegurado:</strong> ${aseguradoDetalle} &nbsp;|&nbsp; <strong>Fecha:</strong> ${fechaDetalle}</p>
                    <p style="margin: 0; font-size: 0.85em; color: ${colorAlerta}; font-weight: bold;">${info.alertaUI}</p>
                </div>
                
                <div style="background: var(--bg-color); padding: 15px; border-radius: 8px; margin-bottom: 15px; border: 1px solid var(--border-color);">
                    <p style="margin: 0 0 5px 0; font-size: 0.85em; font-weight: bold; color: var(--text-color);">Historial del reporte:</p>
                    <p style="margin: 0; font-size: 0.9em; color: var(--text-muted); font-style: italic; white-space: pre-wrap;">"${info.relatoria || 'Sin relatoría'}"</p>
                    
                    ${info.respuestaAnalista ? `
                        <hr style="border: 0; border-top: 1px dashed var(--border-color); margin: 10px 0;">
                        <p style="margin: 0 0 5px 0; font-size: 0.85em; font-weight: bold; color: #e74c3c;">El Analista respondió:</p>
                        <p style="margin: 0; font-size: 0.9em; color: var(--text-color); white-space: pre-wrap;">${info.respuestaAnalista}</p>
                    ` : ''}

                    ${(!info.respuestaAnalista && info.estado !== 'Concluido') ? `<hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;"><div style="background-color: #3498db20; border-left: 4px solid #3498db; padding: 10px; border-radius: 4px;"><p style="margin: 0; font-size: 0.85em; color: #3498db; font-weight: bold;"><i data-lucide=search aria-hidden=true></i> Expediente en revisión.</p></div>` : ''}
                    ${(info.respuestaAnalista && info.estado !== 'Concluido' && info.turno === 'Ajustador') ? `<hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;"><p style="margin: 0 0 5px 0; font-size: 0.85em; font-weight: bold; color: var(--text-color);">Responder al Analista (Tu turno):</p><textarea id="inputRespuestaAjustador" rows="2" placeholder="Ej. Ya subí el documento..." style="width: 100%; padding: 10px; border-radius: 5px; border: 1px solid var(--border-color); background: var(--panel-bg); color: var(--text-color); margin-bottom: 8px; box-sizing: border-box; resize: vertical;"></textarea><div style="display: flex; justify-content: flex-end;"><button onclick="enviarRespuestaAjustador(${ajusteId})" style="background-color: var(--primary-color); color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.85em;">Enviar respuesta <i data-lucide=arrow-right aria-hidden=true></i></button></div>` : ''}
                    ${(info.respuestaAnalista && info.estado !== 'Concluido' && info.turno === 'Analista') ? `<hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;"><div style="background-color: #f39c1220; border-left: 4px solid #f39c12; padding: 10px; border-radius: 4px;"><p style="margin: 0; font-size: 0.85em; color: #f39c12; font-weight: bold;"><i data-lucide=hourglass aria-hidden=true></i> Respuesta enviada. Esperando al Analista...</p></div>` : ''}
                </div>
                
                <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;">
                <h4 style="margin: 0 0 10px 0; color: var(--text-color);">Documentos Vinculados</h4>
            `;
        }

        if (resDocs.ok) {
            const datosDocs = await resDocs.json();
            documentosDetalle = datosDocs.documentos || [];
            let cantArchivos = 0;

            // 1. Mostrar documentos oficiales.
            const tiposMostrar = [
                'DOA',
                'ORD',
                'PM',
                'INVENTARIO',
                ...TIPOS_RECUPERACION_DOCUMENTO
            ];
            tiposMostrar.forEach(tipo => {
                const doc = documentosDetalle.find(d => d.TipoDocumento === tipo);
                if (doc) {
                    if (doc.RutaArchivo !== 'NO_REQUERIDO') cantArchivos++;

                    const nombreArchivo = doc.RutaArchivo === 'NO_REQUERIDO'
                        ? '<span style="color: #f39c12; font-style: italic;">No requerido</span>'
                        : doc.RutaArchivo.split('\\').pop().split('/').pop();

                    const docId = doc.DocumentoID ?? doc.ID ?? doc.id ?? '';
                    const btnEliminarDoc = (esDuenoExpediente && doc.RutaArchivo !== 'NO_REQUERIDO')
                        ? `<button type="button" onclick="eliminarArchivoExpediente(${ajusteId}, '${docId}', '${doc.TipoDocumento}')" title="Eliminar archivo" style="background: #e74c3c; color: white; border: none; padding: 4px 8px; border-radius: 5px; cursor: pointer; font-size: 0.78em; font-weight: bold; margin-left: 8px;"><i data-lucide=trash-2 aria-hidden=true></i></button>`
                        : '';

                    htmlContenido += `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); margin-bottom: 10px;">
                            <strong style="color: var(--primary-color);">${obtenerEtiquetaDocumento(doc.TipoDocumento)}</strong>
                            <div style="display: flex; align-items: center; justify-content: flex-end;">
                                <span style="color: var(--text-muted); font-size: 0.85em; text-align: right; word-break: break-all; margin-left: 15px;">
                                    ${nombreArchivo}
                                </span>
                                ${btnEliminarDoc}
                            </div>
                        </div>
                    `;
                }
            });

            // 2. Extraer y mostrar las Fotografías (límite 10 a 70).
            const fotos = documentosDetalle.filter(d => !esDocumentoOficial(d.TipoDocumento) && d.RutaArchivo !== 'NO_REQUERIDO');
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
                <h4 style="margin: 0 0 8px 0; color: var(--text-color);"><i data-lucide=camera aria-hidden=true></i> Fotografías del Siniestro</h4>
                <div style="${estiloContador} padding: 8px 12px; border-radius: 8px; font-size: 0.82em; font-weight: bold; margin-bottom: 10px;">
                    ${totalFotos} / 70 fotos — ${textoEstadoFotos}
                </div>
                ${esDuenoExpediente ? `
                    <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 12px; flex-wrap: wrap;">
                        <input type="file" id="inputAgregarFotosDetalle" accept="image/*" multiple ${limiteAlcanzado ? 'disabled' : ''} style="flex: 1; font-size: 0.8em; color: var(--text-color);">
                        <button type="button" onclick="agregarFotosExpediente(${ajusteId}, ${totalFotos})" ${limiteAlcanzado ? 'disabled' : ''} style="background: ${limiteAlcanzado ? '#95a5a6' : 'var(--primary-color)'}; color: white; border: none; padding: 7px 12px; border-radius: 6px; cursor: ${limiteAlcanzado ? 'not-allowed' : 'pointer'}; font-weight: bold; font-size: 0.8em;">
                            <i data-lucide=plus aria-hidden=true></i> Agregar Fotos
                        </button>
                    </div>
                ` : ''}
            `;

            if (fotos.length > 0) {
                cantArchivos += fotos.length;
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
                    const fotoId = foto.DocumentoID ?? foto.ID ?? foto.id ?? '';
                    const tipoFotoEsc = String(foto.TipoDocumento || '').replace(/'/g, "\\'");

                    const dispFoto = (foto.Dispositivo && foto.Dispositivo !== 'Sin datos EXIF')
                        ? foto.Dispositivo
                        : 'Dispositivo no identificado (Sin datos EXIF)';
                    const dispFotoEscapado = dispFoto.replace(/'/g, "\'");

                    htmlContenido += `
                        <div style="position: relative; border-radius: 8px; overflow: hidden; border: 1px solid var(--border-color); aspect-ratio: 16/9; background: #000;">
                            <a href="${urlCompleta}" target="_blank"
                               onmouseenter="const el = document.getElementById('exifDispositivoTexto'); if(el) el.textContent = '${tipoFotoEsc}: ${dispFotoEscapado}';"
                               onmouseleave="const el = document.getElementById('exifDispositivoTexto'); if(el) el.textContent = '${textoResumenEscapado}';"
                               style="display: block; width: 100%; height: 100%; text-decoration: none;">
                                <img src="${urlCompleta}" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.85; transition: 0.2s;" onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='0.85'">
                                <div style="position: absolute; bottom: 0; width: 100%; background: rgba(0,0,0,0.75); color: white; font-size: 0.7em; padding: 4px; text-align: center; font-weight: bold;">
                                    ${foto.TipoDocumento} <span style="font-weight: normal; opacity: 0.85;">(${dispFoto})</span>
                                </div>
                            </a>
                            ${esDuenoExpediente ? `<button type="button" onclick="event.stopPropagation(); eliminarArchivoExpediente(${ajusteId}, '${fotoId}', '${tipoFotoEsc}')" title="Eliminar fotografía" style="position: absolute; top: 6px; right: 6px; background: rgba(231, 76, 60, 0.92); color: white; border: none; border-radius: 50%; width: 26px; height: 26px; cursor: pointer; font-size: 0.75em; display: flex; align-items: center; justify-content: center;"><i data-lucide=trash-2 aria-hidden=true></i></button>` : ''}
                        </div>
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

            // 3. Botón de descarga masiva
            if (cantArchivos > 0) {
                htmlContenido += `
                    <div style="display: flex; justify-content: center; margin-top: 15px;">
                        <button type="button" onclick="descargarArchivosMasivo(${ajusteId}, this)" style="background-color: transparent; color: #3498db; border: 2px solid #3498db; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-weight: bold; width: 100%; transition: 0.3s; display: flex; align-items: center; justify-content: center; gap: 10px;">
                            <i data-lucide=archive aria-hidden=true></i> Descargar Todos los Archivos (${cantArchivos})
                        </button>
                    </div>
                `;
            }
        }

        const documentosFaltantes = [
            { id: 'DOA', etiqueta: 'DUA' },
            { id: 'ORD', etiqueta: 'ORD' },
            { id: 'PM', etiqueta: 'PM' },
            { id: 'INVENTARIO', etiqueta: 'Inventario' }
        ].filter((doc) => !documentosDetalle.some((actual) => actual.TipoDocumento === doc.id));
        if (!TIPOS_RECUPERACION_DOCUMENTO.some((tipo) => documentosDetalle.some((doc) => doc.TipoDocumento === tipo))) {
            documentosFaltantes.push({ id: 'RECUPERACION_DOCUMENTO', etiqueta: 'Recuperación de documento', esRecuperacion: true });
        }

        if (documentosFaltantes.length > 0) {
            htmlContenido += `<hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;"><h4 style="margin: 0 0 15px 0; color: var(--text-color);">Cargar Faltantes</h4><form id="formFaltantes" style="display: flex; flex-direction: column; gap: 12px;">`;
            const generarCampoFaltante = ({ id, etiqueta, esRecuperacion }) => `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <label style="font-weight: bold; font-size: 0.85em; color: var(--text-color);"><i data-lucide=file-text aria-hidden=true></i> ${etiqueta}</label>
                    <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                        ${esRecuperacion ? `<select id="tipoRecuperacion_modal" style="padding: 5px; border-radius: 5px; border: 1px solid var(--border-color); background: var(--bg-color); color: var(--text-color); font-size: 0.8em;"><option value="RECUPERACION_DOCUMENTO_SIPAC">SIPAC</option><option value="RECUPERACION_DOCUMENTO_TRADICIONAL">Tradicional</option></select>` : ''}
                        <label style="font-size: 0.75em; color: var(--text-muted);"><input type="checkbox" id="na${id}_modal" onchange="document.getElementById('modal${id}').disabled = this.checked; ${esRecuperacion ? "document.getElementById('tipoRecuperacion_modal').disabled = this.checked;" : ''}"> N/A</label>
                        <input type="file" id="modal${id}" accept=".pdf, image/*" style="width: 170px; font-size: 0.8em; color: var(--text-color);">
                    </div>
                </div>`;
            documentosFaltantes.forEach((doc) => { htmlContenido += generarCampoFaltante(doc); });
            htmlContenido += `<button type="button" onclick="subirDesdeModal(${ajusteId})" style="margin-top: 10px; background: transparent; color: var(--primary-color); border: 2px solid var(--primary-color); padding: 10px; border-radius: 8px; cursor: pointer; font-weight: bold; transition: 0.3s;"><i data-lucide=cloud-upload aria-hidden=true></i> Completar Expediente</button></form>`;
        }
        modalContenido.innerHTML = htmlContenido;
        window.refreshIcons?.(modalContenido);
    } catch (error) { modalContenido.innerHTML = '<p style="color: #e74c3c; text-align: center;">Error al conectar con el servidor.</p>'; }
}

async function subirDesdeModal(ajusteId) {
    const campos = [
        { id: 'DOA', etiqueta: 'DUA' },
        { id: 'ORD', etiqueta: 'ORD' },
        { id: 'PM', etiqueta: 'PM' },
        { id: 'INVENTARIO', etiqueta: 'Inventario' },
        { id: 'RECUPERACION_DOCUMENTO', etiqueta: 'Recuperación de documento', esRecuperacion: true }
    ].map((campo) => ({
        ...campo,
        input: document.getElementById(`modal${campo.id}`),
        checkbox: document.getElementById(`na${campo.id}_modal`)
    })).filter((campo) => campo.input);

    for (const campo of campos) {
        const noAplica = Boolean(campo.checkbox?.checked);
        if (!campo.input.files[0] && !noAplica) {
            return mostrarToast(`Para ${campo.etiqueta}: sube el archivo o marca N/A.`, 'warning');
        }
    }

    const subirArchivo = async (campo) => {
        const noAplica = Boolean(campo.checkbox?.checked);
        const tipo = campo.esRecuperacion
            ? document.getElementById('tipoRecuperacion_modal').value
            : campo.id;
        const archivo = campo.input.files[0];
        const formData = new FormData();
        formData.append('expedienteId', ajusteId);
        formData.append('tipoDocumento', tipo);
        formData.append('noAplica', noAplica ? 'true' : 'false');
        if (archivo) formData.append('archivo', archivo);
        const respuesta = await authFetch('https://api.aspv.com.mx/api/documentos', { method: 'POST', body: formData });
        if (!respuesta.ok) {
            const error = await respuesta.json().catch(() => ({}));
            throw new Error(error.error || `No se pudo guardar ${campo.etiqueta}.`);
        }
    };

    try {
        mostrarToast('Procesando expediente...', 'info');
        for (const campo of campos) await subirArchivo(campo);
        mostrarToast('¡Expediente actualizado exitosamente!', 'success');
    } catch (error) {
        return mostrarToast(error.message || 'No se pudo completar la documentación.', 'error');
    }
    verDetalle(ajusteId); cargarResumenDashboard();
}

function cerrarModal() { document.getElementById('modalDetalle').style.display = 'none'; }

// ==========================================
// EDICIÓN DE EXPEDIENTE Y GESTIÓN DE FOTOS/ARCHIVOS
// ==========================================
function parsearFechaDDMMYYYYaISO(fechaTxt) {
    const m = String(fechaTxt || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;
    return `${m[3]}-${m[2]}-${m[1]}`;
}

['editExpFolio', 'editExpAsegurado', 'editExpLugar', 'editExpRelatoria'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('input', function () {
            const s = this.selectionStart, e = this.selectionEnd;
            this.value = this.value.toUpperCase();
            if (s !== null && e !== null) this.setSelectionRange(s, e);
        });
    }
});

function abrirModalEditarExpediente() {
    if (!expedienteEditandoActual || !expedienteEditandoActual.esDueno) return;
    const { ajusteId, info } = expedienteEditandoActual;
    document.getElementById('editExpId').value = ajusteId;
    document.getElementById('editExpFolio').value = (info.folioAseguradora || info.FolioAseguradora || '').toUpperCase();
    document.getElementById('editExpAsegurado').value = (info.nombre_asegurado || info.NombreAsegurado || '').toUpperCase();
    document.getElementById('editExpFecha').value = formatearFechaDDMMYYYY(info.fechaOcurrencia || info.FechaOcurrencia);
    document.getElementById('editExpLugar').value = (info.lugar || info.Lugar || '').toUpperCase();
    document.getElementById('editExpKm').value = info.kilometros ?? info.Kilometros ?? 0;
    document.getElementById('editExpCobertura').value = info.tipoCobertura || info.TipoCobertura || 'Local';
    document.getElementById('editExpTipo').value = info.tipoSiniestro || info.TipoSiniestro || 'Colisión';
    document.getElementById('editExpRelatoria').value = (info.relatoria || info.Relatoria || '').toUpperCase();

    const selAseg = document.getElementById('editExpAseguradora');
    const segActual = (info.seguro || info.Seguro || '').toUpperCase();
    if (selAseg && Array.from(selAseg.options).some(o => o.value === segActual)) {
        selAseg.value = segActual;
    }
    document.getElementById('modalEditarExpediente').style.display = 'flex';
}

function cerrarModalEditarExpediente() {
    const m = document.getElementById('modalEditarExpediente');
    if (m) m.style.display = 'none';
}

const formEditarExpediente = document.getElementById('formEditarExpediente');
if (formEditarExpediente) {
    formEditarExpediente.addEventListener('submit', async (e) => {
        e.preventDefault();
        const ajusteId = document.getElementById('editExpId').value;
        const fechaISO = parsearFechaDDMMYYYYaISO(document.getElementById('editExpFecha').value);
        if (!fechaISO) return mostrarToast("<i data-lucide=triangle-alert aria-hidden=true></i> La fecha debe tener formato DD/MM/YYYY.", "warning");

        const payload = {
            FolioAseguradora: document.getElementById('editExpFolio').value.trim().toUpperCase(),
            Seguro: document.getElementById('editExpAseguradora').value.toUpperCase(),
            nombre_asegurado: document.getElementById('editExpAsegurado').value.trim().toUpperCase(),
            FechaOcurrencia: fechaISO,
            TipoCobertura: document.getElementById('editExpCobertura').value,
            Lugar: document.getElementById('editExpLugar').value.trim().toUpperCase(),
            Kilometros: document.getElementById('editExpKm').value,
            TipoSiniestro: document.getElementById('editExpTipo').value,
            Relatoria: document.getElementById('editExpRelatoria').value.trim().toUpperCase()
        };

        try {
            const res = await authFetch(`https://api.aspv.com.mx/api/siniestros/${ajusteId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Expediente actualizado (el reloj de 24h se mantiene).", "success");
                cerrarModalEditarExpediente();
                verDetalle(ajusteId);
                cargarTablaExpedientes();
            } else {
                const err = await res.json().catch(() => ({}));
                mostrarToast(`<i data-lucide=circle-x aria-hidden=true></i> Error al actualizar: ${err.error || 'Intenta de nuevo.'}`, "error");
            }
        } catch (error) {
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de conexión al guardar.", "error");
        }
    });
}

async function agregarFotosExpediente(ajusteId, fotosActuales) {
    const input = document.getElementById('inputAgregarFotosDetalle');
    const archivos = input ? Array.from(input.files || []) : [];
    if (archivos.length === 0) return mostrarToast("Selecciona al menos una fotografía.", "warning");

    if (fotosActuales + archivos.length > 70) {
        const disponibles = Math.max(0, 70 - fotosActuales);
        return mostrarToast(`<i data-lucide=triangle-alert aria-hidden=true></i> Límite máximo de 70 fotos excedido. Solo puedes agregar ${disponibles} foto(s) más.`, "error");
    }

    mostrarToast(`<i data-lucide=hourglass aria-hidden=true></i> Subiendo ${archivos.length} fotografía(s)...`, "info");
    try {
        for (let i = 0; i < archivos.length; i++) {
            const fd = new FormData();
            fd.append('expedienteId', ajusteId);
            fd.append('tipoDocumento', `Evidencia_${Date.now()}_${i + 1}`);
            fd.append('noAplica', 'false');
            fd.append('archivo', archivos[i]);
            await authFetch('https://api.aspv.com.mx/api/documentos', { method: 'POST', body: fd });
        }
        mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Fotografías agregadas al expediente.", "success");
        verDetalle(ajusteId);
    } catch (error) {
        mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error al subir fotografías.", "error");
    }
}

async function eliminarArchivoExpediente(ajusteId, docId, tipoDoc) {
    if (!confirm(`¿Eliminar "${tipoDoc}" de este expediente?`)) return;
    try {
        let res = null;
        if (docId) {
            res = await authFetch(`https://api.aspv.com.mx/api/documentos/${docId}`, { method: 'DELETE' });
        }
        if (!res || res.status === 404) {
            res = await authFetch(`https://api.aspv.com.mx/api/documentos/rechazar/${ajusteId}/${encodeURIComponent(tipoDoc)}`, { method: 'DELETE' });
        }
        if (res && res.ok) {
            mostrarToast(`<i data-lucide=trash-2 aria-hidden=true></i> Archivo "${tipoDoc}" eliminado.`, "success");
            verDetalle(ajusteId);
        } else {
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> No se pudo eliminar el archivo.", "error");
        }
    } catch (error) {
        mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de conexión al eliminar.", "error");
    }
}
function filtrarTabla() {
    const filtro = document.getElementById("buscadorExpedientes").value.toLowerCase();
    const filas = document.getElementById("tablaExpedientes").getElementsByTagName("tr");
    for (let i = 0; i < filas.length; i++) {
        filas[i].style.display = (filas[i].textContent || filas[i].innerText).toLowerCase().indexOf(filtro) > -1 ? "" : "none";
    }
}

async function enviarRespuestaAjustador(ajusteId) {
    const mensaje = document.getElementById('inputRespuestaAjustador').value.trim();
    if (!mensaje) return mostrarToast("Escribe un mensaje antes de enviar.", "warning");

    const formFaltantes = document.getElementById('formFaltantes'); let archivosASubir = [];
    if (formFaltantes) {
        const elDOA = document.getElementById('modalDOA'); const naDOA = document.getElementById('naDOA_modal') ? document.getElementById('naDOA_modal').checked : false;
        const elORD = document.getElementById('modalORD'); const naORD = document.getElementById('naORD_modal') ? document.getElementById('naORD_modal').checked : false;
        const elPM = document.getElementById('modalPM'); const naPM = document.getElementById('naPM_modal') ? document.getElementById('naPM_modal').checked : false;

        if (elDOA && !elDOA.files[0] && !naDOA) return mostrarToast("Falta DUA", "warning");
        if (elORD && !elORD.files[0] && !naORD) return mostrarToast("Falta ORD", "warning");
        if (elPM && !elPM.files[0] && !naPM) return mostrarToast("Falta PM", "warning");

        if (elDOA) archivosASubir.push({ archivo: elDOA.files[0], tipo: 'DOA', noAplica: naDOA });
        if (elORD) archivosASubir.push({ archivo: elORD.files[0], tipo: 'ORD', noAplica: naORD });
        if (elPM) archivosASubir.push({ archivo: elPM.files[0], tipo: 'PM', noAplica: naPM });
    }

    try {
        if (archivosASubir.length > 0) {
            mostrarToast("Subiendo documentos...", "info");
            for (const item of archivosASubir) {
                if (!item.archivo && !item.noAplica) continue;
                const formData = new FormData(); formData.append('expedienteId', ajusteId); formData.append('tipoDocumento', item.tipo); formData.append('noAplica', item.noAplica ? 'true' : 'false');
                if (item.archivo) formData.append('archivo', item.archivo);
                await authFetch('https://api.aspv.com.mx/api/documentos', { method: 'POST', body: formData });
            }
        }
        const res = await authFetch(`https://api.aspv.com.mx/api/ajustes/${ajusteId}/respuesta-ajustador`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nuevoMensaje: mensaje, remitente: nombreUsuario })
        });
        if (res.ok) {
            mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Respuesta enviada.", "success");
            verDetalle(ajusteId); cargarResumenDashboard(); revisarNotificaciones();
        }
    } catch (error) {}
}

// ==========================================
// NOTIFICACIONES, EXCEL Y PERFIL (UNIVERSAL)
// ==========================================
async function revisarNotificaciones() {
    const rol = localStorage.getItem('aspv_rol');
    if (!rol) return;
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/notificaciones/${rol}/${miUsuarioIdGbl || 0}`);
        if (res.ok) {
            const datos = await res.json();
            const badge = document.getElementById('badgeNotificaciones'); const listaUI = document.getElementById('listaNotificacionesUI');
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
                } else { badge.style.display = 'none'; listaUI.innerHTML = `<li style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 0.9em;">No tienes notificaciones nuevas</li>`; }
            }
        }
    } catch (error) {}
}

async function descargarMiExcel() {
    try {
        mostrarToast("<i data-lucide=hourglass aria-hidden=true></i> Generando tu historial...", "info");
        const res = await authFetch(`https://api.aspv.com.mx/api/exportar-excel/ajustador/${miUsuarioIdGbl}`);
        if (res.ok) {
            const blob = await res.blob(); const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url; a.download = `Mis_Siniestros_${new Date().toLocaleDateString('es-MX')}.xlsx`;
            document.body.appendChild(a); a.click(); a.remove(); window.URL.revokeObjectURL(url);
            mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Excel descargado.", "success");
        }
    } catch (error) { mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error al descargar.", "error"); }
}

async function cargarDatosPerfil() {
    if (!miUsuarioIdGbl) return;
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/perfil/${miUsuarioIdGbl}`);
        if (res.ok) {
            const perfil = await res.json();
            const avatarUrl = perfil.FotoPerfil ? construirUrlArchivo(perfil.FotoPerfil) : 'assets/img/LogoASPV.jpg';
            const avatarHeader = document.getElementById('avatarHeader'); if (avatarHeader) avatarHeader.src = avatarUrl;
            const previewFoto = document.getElementById('previewFotoPerfil'); if (previewFoto) previewFoto.src = avatarUrl;
            const correoInput = document.getElementById('correoPerfil'); if (correoInput) correoInput.value = perfil.Correo;
            const telInput = document.getElementById('telefonoPerfil'); if (telInput) telInput.value = perfil.Telefono || '';
        }
    } catch (error) {}
}

function abrirModalPerfil() { const m = document.getElementById('modalPerfil'); if (m) m.style.display = 'flex'; }
function cerrarModalPerfil() { const m = document.getElementById('modalPerfil'); if (m) m.style.display = 'none'; }

const inputFoto = document.getElementById('inputFotoPerfil');
if (inputFoto) {
    inputFoto.addEventListener('change', function(e) {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader(); reader.onload = function(ev) { document.getElementById('previewFotoPerfil').src = ev.target.result; };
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
            if (res.ok) { mostrarToast("<i data-lucide=check-circle-2 aria-hidden=true></i> Perfil guardado.", "success"); cargarDatosPerfil(); cerrarModalPerfil(); }
        } catch (error) {}
    });
}

document.addEventListener("DOMContentLoaded", () => {
    const marcarBtn = document.getElementById('marcarLeidasBtn');
    if (marcarBtn) {
        marcarBtn.addEventListener('click', async () => {
            const rol = localStorage.getItem('aspv_rol');
            try {
                await authFetch(`https://api.aspv.com.mx/api/notificaciones/leidas/${rol}/${miUsuarioIdGbl || 0}`, { method: 'PUT' });
                document.getElementById('badgeNotificaciones').style.display = 'none';
                document.getElementById('listaNotificacionesUI').innerHTML = `<li style="padding: 15px; text-align: center; color: var(--text-muted); font-size: 0.9em;">No tienes notificaciones nuevas</li>`;
            } catch(e) {}
        });
    }
    cargarDatosPerfil();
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
// FUNCIÓN: DESCARGAR TODOS LOS DOCUMENTOS EN UN SOLO .ZIP
// ==========================================
async function descargarArchivosMasivo(ajusteId, btnEl = null) {
    const folioActual = (document.getElementById('modalExpId')?.innerText || '').trim();
    if (typeof window.descargarExpedienteZip === 'function') {
        await window.descargarExpedienteZip(ajusteId, folioActual, btnEl);
    } else {
        mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> No se cargó el empaquetador ZIP.", "error");
    }
}
