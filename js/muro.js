// ==========================================
// CONFIGURACIÓN INICIAL
// ==========================================
function construirUrlArchivo(ruta) {
    const valor = String(ruta || '').trim().replace(/\\/g, '/');
    if (/^https?:\/\//i.test(valor)) return valor;
    return `https://api.aspv.com.mx/${valor.replace(/^\/+/, '')}`;
}

const TIPOS_DOCUMENTOS_OFICIALES = [
    'DOA',
    'ORD',
    'PM',
    'INVENTARIO',
    'RECUPERACION_DOCUMENTO_SIPAC',
    'RECUPERACION_DOCUMENTO_TRADICIONAL'
];
const ETIQUETAS_DOCUMENTOS = {
    DOA: 'DUA',
    INVENTARIO: 'Inventario',
    RECUPERACION_DOCUMENTO_SIPAC: 'Recuperación de documento (SIPAC)',
    RECUPERACION_DOCUMENTO_TRADICIONAL: 'Recuperación de documento (Tradicional)'
};

const nombreUsuario = localStorage.getItem('aspv_nombre') || 'Usuario Desconocido';
const miUsuarioIdGbl = localStorage.getItem('aspv_id');

if (!localStorage.getItem('aspv_rol')) window.location.href = 'login.html';

document.getElementById('nombreUsuarioUI').innerText = `Hola, ${nombreUsuario}`;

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

function cambiarTema(tema) {
    document.documentElement.setAttribute('data-theme', tema === 'dark' ? 'dark' : '');
    localStorage.setItem('aspv_tema', tema);
}
function cambiarTexto(tamano) {
    document.documentElement.setAttribute('data-text', tamano);
    localStorage.setItem('aspv_texto', tamano);
}
const temaG = localStorage.getItem('aspv_tema');
if (temaG === 'dark') document.documentElement.setAttribute('data-theme', 'dark');

// Función auxiliar para dar color a las letras si no tienen foto
function obtenerColorPorNombre(nombre) {
    const colores = ['#e74c3c', '#8e44ad', '#3498db', '#16a085', '#f39c12', '#d35400', '#2c3e50'];
    let hash = 0;
    for (let i = 0; i < nombre.length; i++) {
        hash = nombre.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colores[Math.abs(hash) % colores.length];
}

// ==========================================
// LÓGICA DEL MURO SOCIAL
// ==========================================
function formatearFechaDDMMYYYY(fecha) {
    if (!fecha) return 'N/A';
    const str = String(fecha).trim();
    const matchISO = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchISO) return `${matchISO[3]}/${matchISO[2]}/${matchISO[1]}`;
    const d = new Date(str);
    if (isNaN(d.getTime())) return str;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

async function cargarMuro() {
    const contenedor = document.getElementById('feedSiniestros');

    try {
        const respuesta = await authFetch('https://api.aspv.com.mx/api/lista-expedientes');
        if (!respuesta.ok) throw new Error("Error de red");

        let expedientes = await respuesta.json();

        // Ordenar del más nuevo al más viejo (como una red social real)
        expedientes.sort((a, b) => b.AjusteID - a.AjusteID);

        contenedor.innerHTML = ''; // Limpiar

        for (const exp of expedientes) {
            const folio = exp.AjusteID;
            const folioReal = (exp.FolioAseguradora || exp.folioAseguradora || exp.folio || exp.Folio || `SIN-${String(folio).padStart(3, '0')}`).toString().trim().toUpperCase();
            const fecha = formatearFechaDDMMYYYY(exp.FechaOcurrencia);
            const aseguradoTxt = exp.nombre_asegurado || exp.NombreAsegurado || 'N/A';
            const autor = exp.AjustadorNombre || 'Usuario Desconocido';

            // 1. EVALUAR FOTO DEL AUTOR DEL POST
            let htmlAvatarAjustador = '';
            if (exp.AjustadorFoto) {
                htmlAvatarAjustador = `<img src="${construirUrlArchivo(exp.AjustadorFoto)}" style="width: 45px; height: 45px; border-radius: 50%; object-fit: cover; border: 2px solid var(--border-color); flex-shrink: 0;">`;
            } else {
                const inicial = autor.charAt(0).toUpperCase();
                const colorFondo = obtenerColorPorNombre(autor);
                htmlAvatarAjustador = `
                    <div style="width: 45px; height: 45px; border-radius: 50%; background-color: ${colorFondo}; color: white; display: flex; align-items: center; justify-content: center; font-size: 1.2em; font-weight: bold; flex-shrink: 0;">
                        ${inicial}
                    </div>`;
            }

            // Construir la tarjeta (Post)
            const card = document.createElement('div');
            card.className = 'card';
            card.style.cssText = 'padding: 20px; border-radius: 12px; background: var(--bg-color); border: 1px solid var(--border-color); box-shadow: 0 4px 6px rgba(0,0,0,0.05);';

            card.innerHTML = `
                <!-- Cabecera del Post -->
                <div style="display: flex; align-items: center; gap: 15px; margin-bottom: 15px;">
                    
                    ${htmlAvatarAjustador} <!-- Aquí va la foto o la inicial -->

                    <div>
                        <strong style="font-size: 1.1em; color: var(--text-color);">${autor}</strong>
                        <div style="color: var(--text-muted); font-size: 0.85em;">Subió el siniestro <strong>${folioReal}</strong> • ${fecha}</div>
                    </div>
                    <div style="margin-left: auto;">
                        <span style="background: ${exp.Estado === 'Concluido' ? '#2ecc7120' : '#3498db20'}; color: ${exp.Estado === 'Concluido' ? '#2ecc71' : '#3498db'}; padding: 5px 12px; border-radius: 20px; font-size: 0.8em; font-weight: bold;">
                            ${exp.Estado}
                        </span>
                    </div>
                </div>

                <!-- Detalles del Choque -->
                <p style="margin: 0 0 15px 0; font-size: 0.95em; color: var(--text-color);">
                    <i data-lucide=user aria-hidden=true></i> <strong>Asegurado:</strong> ${aseguradoTxt}<br>
                    <i data-lucide=map-pin aria-hidden=true></i> <strong>Lugar:</strong> ${exp.Lugar || 'No especificado'}<br>
                    <i data-lucide=shield aria-hidden=true></i> <strong>Aseguradora:</strong> ${exp.Seguro || 'N/A'}
                </p>

                <!-- Archivos Adjuntos -->
                <div style="background: var(--panel-bg); border: 1px solid var(--border-color); border-radius: 8px; padding: 15px; margin-bottom: 20px;">
                    <strong style="font-size: 0.9em; display: block; margin-bottom: 10px;"><i data-lucide=paperclip aria-hidden=true></i> Archivos del Expediente:</strong>
                    <div id="archivos-muro-${folio}" style="display: flex; gap: 10px; flex-wrap: wrap;">
                        <span style="font-size: 0.85em; color: var(--text-muted);">Cargando archivos...</span>
                    </div>
                </div>

                <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 15px 0;">

                <!-- Zona de Comentarios -->
                <strong style="font-size: 0.9em; display: block; margin-bottom: 10px;"><i data-lucide=message-square aria-hidden=true></i> Comentarios del equipo:</strong>
                <div id="comentarios-muro-${folio}" style="max-height: 250px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; margin-bottom: 15px; padding-right: 5px;">
                    <span style="font-size: 0.85em; color: var(--text-muted);">Cargando comentarios...</span>
                </div>

                <!-- Input para comentar -->
                <div style="display: flex; gap: 10px; align-items: center;">
                    <input type="text" id="input-comentario-${folio}" placeholder="Escribe un comentario público..." style="flex: 1; padding: 12px; border-radius: 25px; border: 1px solid var(--border-color); background: var(--panel-bg); color: var(--text-color); outline: none;">
                    <button onclick="enviarComentarioMuro(${folio})" style="background: var(--primary-color); color: white; border: none; padding: 10px 20px; border-radius: 25px; font-weight: bold; cursor: pointer; transition: 0.2s;">Publicar</button>
                </div>
            `;

            contenedor.appendChild(card);
            window.refreshIcons?.(card);

            // Cargar datos asíncronos para cada post
            cargarArchivosPost(folio);
            cargarComentariosPost(folio);
        }
    } catch (error) {
        contenedor.innerHTML = '<p style="text-align: center; color: #e74c3c;">Error al cargar el muro.</p>';
    }
}

async function cargarArchivosPost(folio) {
    const contenedor = document.getElementById(`archivos-muro-${folio}`);
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/documentos/${folio}`);
        if(res.ok) {
            const data = await res.json();
            let html = '';
            let htmlDocumentos = '';
            let htmlFotos = '';
            let cantArchivos = 0;

            const docsFiltro = data.documentos.filter(d => d.RutaArchivo !== 'NO_REQUERIDO');

            docsFiltro.forEach(doc => {
                cantArchivos++;
                const url = construirUrlArchivo(doc.RutaArchivo);

                // 1. Si es documento oficial, lo dejamos como botón de descarga.
                if (TIPOS_DOCUMENTOS_OFICIALES.includes(doc.TipoDocumento)) {
                    htmlDocumentos += `
                        <a href="${url}" target="_blank" download style="background: var(--bg-color); border: 1px solid var(--border-color); padding: 8px 12px; border-radius: 8px; text-decoration: none; color: var(--text-color); font-size: 0.85em; display: flex; align-items: center; gap: 5px; transition: 0.2s;">
                            <i data-lucide=file-text aria-hidden=true></i> ${ETIQUETAS_DOCUMENTOS[doc.TipoDocumento] || doc.TipoDocumento} <span style="color: var(--primary-color);"><i data-lucide=download aria-hidden=true></i></span>
                        </a>
                    `;
                }
                // 2. Si es cualquier otra cosa (Fotos), lo pintamos como imagen
                else {
                    htmlFotos += `
                        <a href="${url}" target="_blank" style="position: relative; border-radius: 8px; overflow: hidden; border: 1px solid var(--border-color); aspect-ratio: 16/9; background: #000; display: block; text-decoration: none;">
                            <img src="${url}" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.85; transition: 0.2s;" onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='0.85'">
                            <div style="position: absolute; bottom: 0; width: 100%; background: rgba(0,0,0,0.75); color: white; font-size: 0.7em; padding: 4px; text-align: center; font-weight: bold;">
                                ${doc.TipoDocumento}
                            </div>
                        </a>
                    `;
                }
            });

            // Ensamblamos todo en el contenedor
            if (htmlDocumentos !== '') {
                html += `<div style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; width: 100%;">${htmlDocumentos}</div>`;
            }
            if (htmlFotos !== '') {
                // Usamos un grid responsive para que las fotos se ajusten al ancho del post
                html += `<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; width: 100%; margin-bottom: 10px;">${htmlFotos}</div>`;
            }

            // 3. Botón Masivo al final
            if (cantArchivos > 0) {
                html += `
                    <div style="width: 100%; display: flex; justify-content: flex-end; margin-top: 5px; border-top: 1px dashed var(--border-color); padding-top: 10px;">
                        <button type="button" onclick="descargarArchivosMasivo(${folio}, this)" style="background: transparent; color: #3498db; border: 2px solid #3498db; cursor: pointer; font-weight: bold; font-size: 0.85em; display: flex; align-items: center; gap: 5px; padding: 8px 12px; border-radius: 5px; transition: background 0.2s;">
                            <i data-lucide=archive aria-hidden=true></i> Descargar Todos los Archivos (${cantArchivos})
                        </button>
                    </div>
                `;
            }

            contenedor.innerHTML = html || '<span style="font-size: 0.85em; color: var(--text-muted);">No hay archivos subidos aún.</span>';
            window.refreshIcons?.(contenedor);
        }
    } catch (error) { contenedor.innerHTML = '<span style="font-size: 0.85em; color: #e74c3c;">Error al cargar archivos.</span>'; }
}

async function cargarComentariosPost(folio) {
    const contenedor = document.getElementById(`comentarios-muro-${folio}`);
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/comentarios-muro/${folio}`);
        if (res.ok) {
            const comentarios = await res.json();
            let html = '';

            comentarios.forEach(c => {
                const fechaC = new Date(c.Fecha).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

                // 2. EVALUAR FOTO DE QUIEN COMENTA
                let htmlAvatarComentario = '';
                if (c.FotoPerfil) {
                    htmlAvatarComentario = `<img src="${construirUrlArchivo(c.FotoPerfil)}" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 1px solid var(--border-color); flex-shrink: 0; align-self: flex-start; margin-top: 2px;">`;
                } else {
                    const inicial = c.Autor.charAt(0).toUpperCase();
                    const colorFondo = obtenerColorPorNombre(c.Autor);
                    htmlAvatarComentario = `
                        <div style="width: 32px; height: 32px; border-radius: 50%; background-color: ${colorFondo}; color: white; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 0.8em; flex-shrink: 0; align-self: flex-start; margin-top: 2px;">
                            ${inicial}
                        </div>`;
                }

                html += `
                    <div style="display: flex; gap: 12px; margin-bottom: 10px;">
                        
                        ${htmlAvatarComentario}

                        <div style="background: var(--panel-bg); padding: 12px; border-radius: 12px; border-top-left-radius: 0; flex: 1; border: 1px solid var(--border-color);">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                                <strong style="font-size: 0.9em; color: var(--text-color);">${c.Autor}</strong>
                                <span style="font-size: 0.75em; color: var(--text-muted);">${fechaC}</span>
                            </div>
                            <div style="font-size: 0.9em; color: var(--text-color); line-height: 1.4;">${c.Mensaje}</div>
                        </div>
                    </div>
                `;
            });

            contenedor.innerHTML = html || '<span style="font-size: 0.85em; color: var(--text-muted); text-align: center; display: block; padding: 10px;">Sé el primero en comentar...</span>';
            contenedor.scrollTop = contenedor.scrollHeight;
        } else {
            contenedor.innerHTML = '<span style="font-size: 0.85em; color: var(--text-muted);">Aún no hay comentarios.</span>';
        }
        window.refreshIcons?.(contenedor);
    } catch (error) {
        contenedor.innerHTML = '<span style="font-size: 0.85em; color: var(--text-muted);">Los comentarios requieren conexión a la BD.</span>';
        window.refreshIcons?.(contenedor);
    }
}

async function enviarComentarioMuro(folio) {
    const input = document.getElementById(`input-comentario-${folio}`);
    const mensaje = input.value.trim();

    if(!mensaje) return;

    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/comentarios-muro/${folio}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ autor: nombreUsuario, mensaje: mensaje })
        });

        if(res.ok) {
            input.value = '';
            cargarComentariosPost(folio);
        }
    } catch (error) {
        alert("Error al enviar el comentario.");
    }
}

// ==========================================
// FUNCIÓN GLOBAL PARA MOSTRAR MENSAJITOS (TOAST)
// ==========================================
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

// Todas las vistas descargan el mismo ZIP del expediente.
async function descargarArchivosMasivo(ajusteId, btnEl = null) {
    if (typeof window.descargarExpedienteZip === 'function') {
        await window.descargarExpedienteZip(ajusteId, '', btnEl);
    } else {
        mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> No se cargó el empaquetador ZIP.", "error");
    }
}

// ==========================================
// PERFIL DE USUARIO (UNIVERSAL)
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
            if (res.ok) {
                cargarDatosPerfil();
                cerrarModalPerfil();
                cargarMuro(); // Para que las fotos se refresquen inmediatamente en el foro
            }
        } catch (error) {}
    });
}

// INICIO DEL FORO
document.addEventListener("DOMContentLoaded", () => {
    cargarDatosPerfil();
    cargarMuro();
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
        mostrarToast(mensaje, 'info');
        if (window.Notification && Notification.permission === 'granted') {
            new Notification('ASPV - Nueva Notificación', { body: mensaje });
        }
    });
}
