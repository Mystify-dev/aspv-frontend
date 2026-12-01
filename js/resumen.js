// ==========================================
// FUNCIÓN GLOBAL: TOASTS ANIMADOS
// ==========================================
function mostrarToast(mensaje, tipo = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    let icono = 'ℹ️';
    if (tipo === 'success') icono = '✅';
    if (tipo === 'error') icono = '❌';
    if (tipo === 'warning') icono = '⚠️';
    toast.innerHTML = `<span>${icono}</span> <span>${mensaje}</span>`;
    container.appendChild(toast);
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 3500);
}

const rolUsuario = localStorage.getItem('aspv_rol');
const nombreUsuario = localStorage.getItem('aspv_nombre');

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

async function cargarTablaAdmin() {
    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/lista-expedientes');
        if (respuesta.ok) {
            const expedientes = await respuesta.json();
            const contenedor = document.getElementById('contenedorTablasSiniestros');
            if(!contenedor) return;
            contenedor.innerHTML = '';

            const agrupados = expedientes.reduce((acc, exp) => {
                const ajustador = exp.AjustadorNombre || 'Sin asignar';
                if (!acc[ajustador]) acc[ajustador] = [];
                acc[ajustador].push(exp);
                return acc;
            }, {});

            for (const [ajustador, lista] of Object.entries(agrupados)) {
                let htmlTabla = `
                    <h4 style="margin: 25px 0 10px 0; color: var(--primary-color); border-bottom: 2px solid var(--border-color); padding-bottom: 5px;">
                        📁 Siniestros de: ${ajustador}
                    </h4>
                    <table style="width: 100%; text-align: left; border-collapse: collapse; font-size: 0.9em; margin-bottom: 20px;">
                        <thead>
                        <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted);">
                            <th style="padding: 12px 10px;">ID Siniestro</th>
                            <th style="padding: 12px 10px;">Asegurado</th>
                            <th style="padding: 12px 10px;">Lugar</th>
                            <th style="padding: 12px 10px;">Seguro</th>
                            <th style="padding: 12px 10px;">Kilometraje</th>
                            <th style="padding: 12px 10px;">Fecha</th>
                            <th style="padding: 12px 10px;">Estado</th>
                            <th style="padding: 12px 10px;">Monto</th>
                            <th style="padding: 12px 10px;">Acciones</th>
                        </tr>
                        </thead>
                        <tbody>
                `;

                lista.forEach((exp, index) => {
                    const folioPersonal = exp.AjusteID || (index + 1);

                    const fecha = formatearFechaDDMMYYYY(exp.FechaOcurrencia);
                    const asegurado = exp.nombre_asegurado || exp.NombreAsegurado || 'N/A';
                    let colorEstado = exp.Estado === 'Concluido' ? '#2ecc71' : (exp.Estado === 'En Análisis' ? '#f39c12' : '#3498db');
                    const lugar = exp.Lugar || 'N/A';
                    const seguro = exp.Seguro || 'N/A';
                    const kms = exp.Kilometros ? new Intl.NumberFormat('es-MX').format(exp.Kilometros) + ' km' : 'N/A';
                    const monto = exp.Monto ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(exp.Monto) : '$0.00';

                    htmlTabla += `
                        <tr style="border-bottom: 1px solid var(--border-color); transition: background 0.3s;">
                            <td style="padding: 12px 10px; font-weight: bold;">SIN-${folioPersonal.toString().padStart(3, '0')}</td>
                            <td style="padding: 12px 10px;">${asegurado}</td>
                            <td style="padding: 12px 10px;">${lugar}</td>
                            <td style="padding: 12px 10px;">${seguro}</td>
                            <td style="padding: 12px 10px; color: var(--text-muted);">${kms}</td>
                            <td style="padding: 12px 10px; color: var(--text-muted);">${fecha}</td>
                            <td style="padding: 12px 10px;">
                                <span style="background-color: ${colorEstado}20; color: ${colorEstado}; padding: 3px 10px; border-radius: 12px; font-size: 0.85em; font-weight: bold;">
                                    ${exp.Estado}
                                </span>
                            </td>
                            <td style="padding: 12px 10px; color: #2ecc71; font-weight: bold;">${monto}</td>
                            <td style="padding: 12px 10px; white-space: nowrap;">
                                <button onclick="folioVisualResumen = ${folioPersonal}; evaluarExpediente(${exp.AjusteID})" style="background: var(--primary-color); color: white; border: none; padding: 6px 15px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.85em;">
                                    Revisar y Cerrar
                                </button>
                                ${rolUsuario === 'SuperAdmin' ? `<button onclick="preguntarAccion(${exp.AjusteID}, 'SIN-${folioPersonal.toString().padStart(3, '0')}', 'eliminarExpediente')" style="background: #e74c3c; color: white; border: none; padding: 6px 12px; border-radius: 5px; cursor: pointer; font-weight: bold; font-size: 0.85em; margin-left: 6px;">🗑️ Eliminar</button>` : ''}
                            </td>
                        </tr>
                    `;
                });

                htmlTabla += `</tbody></table>`;
                contenedor.innerHTML += htmlTabla;
            }
        }
    } catch (error) { console.error("Error al cargar tabla:", error); }
}

let folioVisualResumen = null;
let expedienteEditandoActual = null;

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

    document.getElementById('modalAdminExpId').innerText = folioVisualResumen ? `SIN-${folioVisualResumen.toString().padStart(3, '0')}` : `#${ajusteId}`;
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
            expedienteEditandoActual = { ajusteId, info };
            const colorAlerta = info.penalizado ? '#e74c3c' : '#2ecc71';
            esConcluido = info.estado === 'Concluido';

            const montoFormateado = info.monto ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(info.monto) : '$0.00';
            const kmsFormateados = info.kilometros ? new Intl.NumberFormat('es-MX').format(info.kilometros) + ' km' : 'N/A';
            const aseguradoDetalle = info.nombre_asegurado || info.NombreAsegurado || 'N/A';
            const fechaAccidenteFmt = formatearFechaDDMMYYYY(info.fechaOcurrencia || info.FechaOcurrencia);

            htmlContenido += `
                <div style="display: flex; justify-content: flex-end; margin-bottom: 8px;">
                    <button type="button" onclick="abrirModalEditarExpediente()" style="background: #f39c12; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 0.82em;">✏️ Editar Expediente</button>
                </div>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; background: var(--panel-bg); padding: 12px; border-radius: 8px; margin-bottom: 15px; border: 1px solid var(--border-color);">
                    <div><span style="font-size: 0.8em; color: var(--text-muted);">Nombre del Asegurado</span><br><strong style="color: var(--text-color);">${aseguradoDetalle}</strong></div>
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
                            <p style="margin: 0; font-size: 0.85em; color: #2ecc71; font-weight: bold;">✅ Expediente terminado. Ya no se pueden enviar mensajes.</p>
                        </div>
                        <input type="hidden" id="textoRespuestaAdmin" value="">
                    ` : (info.turno === 'Analista' ? `
                        <label style="font-size: 0.85em; font-weight: bold;">Tu respuesta al Ajustador (Nuevo mensaje):</label>
                        <textarea id="textoRespuestaAdmin" rows="2" placeholder="Ej. Falta la firma en el documento ORD..." style="width: 100%; padding: 8px; border-radius: 5px; border: 1px solid var(--border-color); background: var(--bg-color); color: var(--text-color); margin-bottom: 15px; box-sizing: border-box;">${borradorTexto}</textarea>
                    ` : `
                        <div style="background-color: #f39c1220; border-left: 4px solid #f39c12; padding: 10px; border-radius: 4px; margin-bottom: 15px;">
                            <p style="margin: 0; font-size: 0.85em; color: #f39c12; font-weight: bold;">⏳ Bloqueado: Esperando que el Ajustador responda o suba archivos.</p>
                        </div>
                        <input type="hidden" id="textoRespuestaAdmin" value="">
                    `)}

                    <div style="display: flex; gap: 10px; align-items: center;">
                        <label style="font-size: 0.85em; font-weight: bold;">Modificar Estado:</label>
                        <select id="selectEstadoAdmin" style="padding: 8px; border-radius: 5px; border: 1px solid var(--border-color); background: var(--panel-bg); color: var(--text-color); flex: 1;" ${(esConcluido || info.turno === 'Ajustador') ? 'disabled' : ''}>
                            <option value="En Análisis" ${info.estado === 'En Análisis' ? 'selected' : ''}>En Análisis</option>
                            <option value="En Ajuste" ${info.estado === 'En Ajuste' ? 'selected' : ''}>En Ajuste</option>
                            <option value="Concluido" ${info.estado === 'Concluido' ? 'selected' : ''}>Concluido</option>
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

            // 1. Mostrar documentos oficiales (DOA, ORD, PM)
            ['DOA', 'ORD', 'PM'].forEach(tipo => {
                const doc = datosDocs.documentos.find(d => d.TipoDocumento === tipo);
                if (doc) {
                    if (doc.RutaArchivo === 'NO_REQUERIDO') {
                        htmlContenido += `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); margin-bottom: 10px;">
                                <strong style="color: var(--primary-color); width: 50px;">${doc.TipoDocumento}</strong>
                                <span style="color: #f39c12; font-style: italic; font-size: 0.85em; flex-grow: 1; text-align: center;">No requerido para este siniestro</span>
                                ${esConcluido ? '' : `<button onclick="preguntarAccion(${ajusteId}, '${tipo}', 'rechazar')" style="background: #e74c3c; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 0.8em; font-weight: bold;">Rechazar N/A</button>`}
                            </div>
                        `;
                    } else {
                        const nombreArchivo = doc.RutaArchivo.split('\\').pop().split('/').pop();
                        const rutaWeb = doc.RutaArchivo.replace(/\\/g, '/');
                        const urlCompleta = `https://api.aspv.com.mx/${rutaWeb}`;
                        urlsParaDescargar.push(`'${urlCompleta}'`);

                        htmlContenido += `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); margin-bottom: 10px;">
                                <strong style="color: var(--primary-color); width: 50px;">${doc.TipoDocumento}</strong>
                                <span style="color: var(--text-muted); font-size: 0.85em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; flex-grow: 1; text-align: center;">${nombreArchivo}</span>
                                <div style="display: flex; gap: 8px;">
                                    <a href="${urlCompleta}" target="_blank" style="background: var(--primary-color); color: white; padding: 5px 12px; border-radius: 5px; text-decoration: none; font-size: 0.8em; font-weight: bold; white-space: nowrap;">👁️ Ver</a>
                                    ${esConcluido ? '' : `<button onclick="preguntarAccion(${ajusteId}, '${tipo}', 'rechazar')" style="background: #e74c3c; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 0.8em; font-weight: bold;">✖ Rechazar</button>`}
                                </div>
                            </div>
                        `;
                    }
                } else {
                    htmlContenido += `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-color); border-radius: 8px; border: 1px dashed #e74c3c; margin-bottom: 10px;">
                            <strong style="color: #e74c3c; width: 50px;">${tipo}</strong>
                            <span style="color: #e74c3c; font-size: 0.85em; font-weight: bold; flex-grow: 1; text-align: right;">Faltante (Pendiente por el Ajustador)</span>
                        </div>
                    `;
                }
            });

            // 2. Extraer y mostrar las Fotografías (límite 15 a 70)
            const fotos = datosDocs.documentos.filter(d => !['DOA', 'ORD', 'PM'].includes(d.TipoDocumento) && d.RutaArchivo !== 'NO_REQUERIDO');
            const totalFotos = fotos.length;
            const faltanFotos = Math.max(0, 15 - totalFotos);
            const limiteAlcanzado = totalFotos >= 70;
            const estiloContador = totalFotos < 15
                ? 'background: rgba(231, 76, 60, 0.12); border: 1px solid #e74c3c; color: #e74c3c;'
                : (limiteAlcanzado
                    ? 'background: rgba(243, 156, 18, 0.15); border: 1px solid #f39c12; color: #f39c12;'
                    : 'background: rgba(46, 204, 113, 0.12); border: 1px solid #2ecc71; color: #2ecc71;');
            const textoEstadoFotos = totalFotos < 15
                ? `Mínimo requerido: 15 (Faltan ${faltanFotos})`
                : (limiteAlcanzado ? 'Límite máximo alcanzado (70)' : 'Mínimo requerido: 15 (✓ Completo)');

            htmlContenido += `
                <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;">
                <h4 style="margin: 0 0 8px 0;">📸 Fotografías del Siniestro</h4>
                <div style="${estiloContador} padding: 8px 12px; border-radius: 8px; font-size: 0.82em; font-weight: bold; margin-bottom: 10px;">
                    ${totalFotos} / 70 fotos — ${textoEstadoFotos}
                </div>
                <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 12px; flex-wrap: wrap;">
                    <input type="file" id="inputAgregarFotosDetalle" accept="image/*" multiple ${limiteAlcanzado ? 'disabled' : ''} style="flex: 1; font-size: 0.8em; color: var(--text-color);">
                    <button type="button" onclick="agregarFotosExpediente(${ajusteId}, ${totalFotos})" ${limiteAlcanzado ? 'disabled' : ''} style="background: ${limiteAlcanzado ? '#95a5a6' : 'var(--primary-color)'}; color: white; border: none; padding: 7px 12px; border-radius: 6px; cursor: ${limiteAlcanzado ? 'not-allowed' : 'pointer'}; font-weight: bold; font-size: 0.8em;">
                        ➕ Agregar Fotos
                    </button>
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
                    const urlCompleta = `https://api.aspv.com.mx/${rutaWeb}`;
                    urlsParaDescargar.push(`'${urlCompleta}'`);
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
                            <button type="button" onclick="event.stopPropagation(); eliminarArchivoExpediente(${ajusteId}, '${fotoId}', '${tipoFotoEsc}')" title="Eliminar fotografía" style="position: absolute; top: 6px; right: 6px; background: rgba(231, 76, 60, 0.92); color: white; border: none; border-radius: 50%; width: 26px; height: 26px; cursor: pointer; font-size: 0.75em; display: flex; align-items: center; justify-content: center;">🗑️</button>
                        </div>
                    `;
                });

                htmlContenido += `
                    </div>
                    <div style="background-color: rgba(46, 204, 113, 0.1); border: 1px solid #2ecc71; padding: 10px; border-radius: 6px; display: flex; align-items: center; gap: 12px; margin-bottom: 10px;">
                        <span style="font-size: 1.5em;">🛡️</span>
                        <div>
                            <strong style="font-size: 0.8em; color: #2ecc71; display: block; margin-bottom: 2px;">Metadatos EXIF Verificados</strong>
                            <span style="font-size: 0.75em; color: var(--text-color);">Dispositivo de captura: <span id="exifDispositivoTexto">${textoResumenExif}</span></span>
                        </div>
                    </div>
                `;
            }

            // 3. Botón de descarga masiva
            if (urlsParaDescargar.length > 0) {
                htmlContenido += `
                    <div style="display: flex; justify-content: center; margin-top: 15px;">
                        <button onclick="descargarArchivosMasivo([${urlsParaDescargar.join(',')}])" style="background-color: transparent; color: #3498db; border: 2px solid #3498db; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-weight: bold; width: 100%; transition: 0.3s; display: flex; align-items: center; justify-content: center; gap: 10px;">
                            📥 Descargar Todos los Archivos (${urlsParaDescargar.length})
                        </button>
                    </div>
                `;
            }
        }
        modalContenido.innerHTML = htmlContenido;
    } catch (error) { modalContenido.innerHTML = '<p style="color: #e74c3c;">Error al conectar con el servidor.</p>'; }
}

// ==========================================
// FUNCIÓN NUEVA: DESCARGA MASIVA
// ==========================================
async function descargarArchivosMasivo(urls) {
    if (!urls || urls.length === 0) return;

    mostrarToast(`⏳ Preparando la descarga de ${urls.length} archivo(s)...`, "info");

    for (let url of urls) {
        try {
            const res = await fetch(url);
            if (res.status === 401) { localStorage.clear(); window.location.href = 'login.html'; return; }
            if (!res.ok) throw new Error("No se pudo obtener el archivo");

            const blob = await res.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;

            // Extraer el nombre original o asignar uno por defecto
            a.download = url.split('/').pop() || 'documento_aspv';

            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(blobUrl);
        } catch (e) {
            console.error("Error descargando:", url);
            mostrarToast("❌ Error al descargar un archivo.", "error");
        }

        // Pausa ligera para asegurar que el navegador registre cada descarga independiente
        await new Promise(r => setTimeout(r, 400));
    }

    mostrarToast("✅ Todas las descargas han finalizado.", "success");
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
            filas.push([docInfo.TipoDocumento, estadoArchivo]);
        });

        doc.autoTable({ startY: 85, head: [['Tipo de Documento', 'Estado de Entrega']], body: filas, headStyles: { fillColor: [26, 35, 126] }, theme: 'grid' });
        doc.save(`Expediente_ASPV_Original_${ajusteId}.pdf`);
    } catch (error) { mostrarToast("El expediente se cerró, pero hubo un error generando el PDF.", "warning"); }
}

function cerrarModalAdmin() { document.getElementById('modalAdmin').style.display = 'none'; }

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
    if (!expedienteEditandoActual) return;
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
        if (!fechaISO) return mostrarToast("⚠️ La fecha debe tener formato DD/MM/YYYY.", "warning");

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
                mostrarToast("✅ Expediente actualizado (el reloj de 24h se mantiene).", "success");
                cerrarModalEditarExpediente();
                evaluarExpediente(ajusteId);
                cargarTablaAdmin();
            } else {
                const err = await res.json().catch(() => ({}));
                mostrarToast(`❌ Error al actualizar: ${err.error || 'Intenta de nuevo.'}`, "error");
            }
        } catch (error) {
            mostrarToast("❌ Error de conexión al guardar.", "error");
        }
    });
}

async function agregarFotosExpediente(ajusteId, fotosActuales) {
    const input = document.getElementById('inputAgregarFotosDetalle');
    const archivos = input ? Array.from(input.files || []) : [];
    if (archivos.length === 0) return mostrarToast("Selecciona al menos una fotografía.", "warning");

    if (fotosActuales + archivos.length > 70) {
        const disponibles = Math.max(0, 70 - fotosActuales);
        return mostrarToast(`⚠️ Límite máximo de 70 fotos excedido. Solo puedes agregar ${disponibles} foto(s) más.`, "error");
    }

    mostrarToast(`⏳ Subiendo ${archivos.length} fotografía(s)...`, "info");
    try {
        for (let i = 0; i < archivos.length; i++) {
            const fd = new FormData();
            fd.append('expedienteId', ajusteId);
            fd.append('tipoDocumento', `Evidencia_${Date.now()}_${i + 1}`);
            fd.append('noAplica', 'false');
            fd.append('archivo', archivos[i]);
            await authFetch('https://api.aspv.com.mx/api/documentos', { method: 'POST', body: fd });
        }
        mostrarToast("✅ Fotografías agregadas al expediente.", "success");
        evaluarExpediente(ajusteId);
    } catch (error) {
        mostrarToast("❌ Error al subir fotografías.", "error");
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
            mostrarToast(`🗑️ Archivo "${tipoDoc}" eliminado.`, "success");
            evaluarExpediente(ajusteId);
        } else {
            mostrarToast("❌ No se pudo eliminar el archivo.", "error");
        }
    } catch (error) {
        mostrarToast("❌ Error de conexión al eliminar.", "error");
    }
}

function filtrarTablaAdmin() {
    const textoBuscador = document.getElementById("buscadorAdmin").value.toLowerCase();
    const estadoSeleccionado = document.getElementById("filtroEstado").value.toLowerCase();
    const contenedor = document.getElementById("contenedorTablasSiniestros");
    if (!contenedor) return;

    const tablas = contenedor.getElementsByTagName("table");
    const titulos = contenedor.getElementsByTagName("h4");

    for (let t = 0; t < tablas.length; t++) {
        const filas = tablas[t].getElementsByTagName("tr");
        let filasVisibles = 0;
        for (let i = 1; i < filas.length; i++) {
            const textoFila = filas[i].textContent || filas[i].innerText;
            const columnaEstado = filas[i].getElementsByTagName("span")[0];
            const textoEstado = columnaEstado ? columnaEstado.textContent.toLowerCase() : "";

            if (textoFila.toLowerCase().indexOf(textoBuscador) > -1 && (estadoSeleccionado === "" || textoEstado.indexOf(estadoSeleccionado) > -1)) {
                filas[i].style.display = ""; filasVisibles++;
            } else { filas[i].style.display = "none"; }
        }
        tablas[t].style.display = filasVisibles === 0 ? "none" : "";
        if(titulos[t]) titulos[t].style.display = filasVisibles === 0 ? "none" : "";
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
                mostrarToast(`✅ Expediente ${datoExtra} eliminado permanentemente.`, "success");
                cargarTablaAdmin();
                cargarDashboardAdmin();
            } else {
                const err = await res.json().catch(() => ({}));
                mostrarToast(`❌ Error al eliminar: ${err.error || 'Sin permisos o fallo del servidor.'}`, "error");
            }
        } catch (error) {
            console.error("Error eliminando expediente:", error);
            mostrarToast("❌ Error de conexión al eliminar el expediente.", "error");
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
                        li.innerHTML = `<div style="font-size: 1.5em; flex-shrink: 0;">💬</div><div style="flex-grow: 1;"><p style="margin: 0 0 5px 0; font-size: 0.9em; color: var(--text-color);"><strong>${noti.Remitente}</strong> ${noti.Mensaje}</p><span style="font-size: 0.75em; color: var(--text-muted);">${fecha}</span></div><div class="punto-azul" style="width: 10px; height: 10px; background-color: var(--primary-color); border-radius: 50%; margin-top: 5px; flex-shrink: 0;"></div>`;
                        listaUI.appendChild(li);
                    });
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
        mostrarToast("⏳ Generando archivo Excel con diseño...", "info");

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
            mostrarToast("✅ Exportación a Excel completada.", "success");
        } else {
            mostrarToast("❌ Error al generar el Excel en el servidor.", "error");
        }
    } catch (error) {
        console.error("Error exportando a Excel:", error);
        mostrarToast("❌ Error de red al intentar descargar.", "error");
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
            btn.innerText = '🔔 Activar avisos de escritorio';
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
            const avatarUrl = perfil.FotoPerfil ? `https://api.aspv.com.mx/${perfil.FotoPerfil}` : 'assets/img/LogoASPV.jpg';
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
                mostrarToast("✅ Perfil actualizado.", "success");
                cargarDatosPerfil(); // Recarga la foto
                cerrarModalPerfil();
            } else {
                mostrarToast("❌ Error al guardar perfil.", "error");
            }
        } catch (error) {
            mostrarToast("❌ Error de red.", "error");
        }
    });
}

// Llamar automáticamente al entrar
document.addEventListener("DOMContentLoaded", () => {
    cargarDatosPerfil();
});