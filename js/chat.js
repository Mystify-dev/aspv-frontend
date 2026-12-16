function construirUrlArchivo(ruta) {
    const valor = String(ruta || '').trim().replace(/\\/g, '/');
    if (/^https?:\/\//i.test(valor)) return valor;
    return `https://api.aspv.com.mx/${valor.replace(/^\/+/, '')}`;
}

document.addEventListener("DOMContentLoaded", () => {
    // ---------------------------------------------------------
    // -2. CONTROL DE ACCESO Y PREFERENCIAS DE TEMA
    // ---------------------------------------------------------
    const miRolSesion = localStorage.getItem('aspv_rol') || 'Personal';
    const miNombreSesion = localStorage.getItem('aspv_nombre') || 'Usuario';
    const miUsuarioIdGbl = localStorage.getItem('aspv_id');

    if (!localStorage.getItem('aspv_rol')) {
        window.location.href = 'login.html';
        return;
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

    const temaGuardado = localStorage.getItem('aspv_tema');
    const escalaGuardada = parseInt(localStorage.getItem('aspv_font_scale') || '100', 10);
    if (temaGuardado === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    if (!isNaN(escalaGuardada) && escalaGuardada >= 90 && escalaGuardada <= 150) {
        document.documentElement.style.fontSize = `${(16 * escalaGuardada) / 100}px`;
    }

    // ---------------------------------------------------------
    // -1. MOSTRAR LA SESIÓN ACTUAL EN LA BARRA LATERAL
    // ---------------------------------------------------------
    const domNombre = document.getElementById('miNombreSesion');
    const domRol = document.getElementById('miRolSesion');
    const domInicial = document.getElementById('miInicialSesion');
    const miIndicadorEstado = document.getElementById('miIndicadorEstado');

    if (domNombre) domNombre.innerText = miNombreSesion;
    if (domRol) domRol.innerText = miRolSesion;
    if (domInicial) domInicial.innerText = miNombreSesion.charAt(0).toUpperCase();

    // ---------------------------------------------------------
    // INICIALIZACIÓN DE SOCKET.IO Y ESTADO DEL USUARIO
    // ---------------------------------------------------------
    const socket = window.socket || io("https://api.aspv.com.mx", { auth: { token: localStorage.getItem('token') } });
    window.socket = socket;

    let idContactoActual = null; // Para el estado (En línea/Última vez)
    let usuarioDestinoActual = null; // Para saber a quién le enviamos mensajes en la BD

    // Diccionario en memoria con el estado de cada usuario: { [userId]: { estado: 'online' | 'offline', ultimaVez: string | null } }
    const estadosUsuarios = {};

    const estadoContactoActivo = document.getElementById('estadoContactoActivo');
    const cabeceraPuntoEstado = document.getElementById('cabeceraPuntoEstado');
    const detallesBadgeEstado = document.getElementById('detallesBadgeEstado');

    // Registrar nuestro usuario en el servidor al conectar o reconectar
    socket.on('connect', () => {
        if (miUsuarioIdGbl) {
            socket.emit('registerUser', miUsuarioIdGbl);
        }
        if (miIndicadorEstado) {
            miIndicadorEstado.style.background = '#2ecc71';
            miIndicadorEstado.style.boxShadow = '0 0 5px #2ecc71';
            miIndicadorEstado.title = 'En línea';
        }
        if (idContactoActual) {
            socket.emit('consultarEstado', idContactoActual);
        }
    });

    socket.on('disconnect', () => {
        if (miIndicadorEstado) {
            miIndicadorEstado.style.background = '#e74c3c';
            miIndicadorEstado.style.boxShadow = 'none';
            miIndicadorEstado.title = 'Sin conexión al servidor';
        }
    });

    if (socket.connected && miUsuarioIdGbl) {
        socket.emit('registerUser', miUsuarioIdGbl);
    }

    // Marcar mensajes como leídos al abrir la ventana de chat
    async function marcarChatLeido(remitenteId = null) {
        try {
            const payload = remitenteId ? { remitenteId } : {};
            await authFetch('https://api.aspv.com.mx/api/chat/marcar-leido', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } catch (err) {}
    }
    marcarChatLeido();

    // Normalizar cualquier variante de payload que envíe el backend
    function normalizarDatosEstado(data) {
        if (!data) return null;
        const userId = data.userId ?? data.usuarioId ?? data.UsuarioID ?? data.id;
        if (userId === undefined || userId === null) return null;

        let estadoRaw = data.estado ?? data.status ?? data.enLinea ?? data.EnLinea ?? data.online;
        let esOnline = false;
        if (typeof estadoRaw === 'boolean') {
            esOnline = estadoRaw;
        } else if (typeof estadoRaw === 'number') {
            esOnline = estadoRaw === 1;
        } else if (typeof estadoRaw === 'string') {
            const val = estadoRaw.toLowerCase().trim();
            esOnline = (val === 'online' || val === 'en linea' || val === 'en línea' || val === 'activo' || val === 'true' || val === 'conectado');
        }

        const ultimaVez = data.ultimaVez ?? data.ultimaConexion ?? data.UltimaConexion ?? data.lastSeen ?? data.fechaDesconexion ?? null;
        return {
            userId: String(userId),
            estado: esOnline ? 'online' : 'offline',
            ultimaVez
        };
    }

    // Formatear tiempo transcurrido y fecha de última conexión
    function formatearTiempoUltimaConexion(ultimaVez) {
        if (!ultimaVez) return 'Desconectado';

        const fecha = new Date(ultimaVez);
        if (isNaN(fecha.getTime())) return 'Desconectado';

        const ahora = new Date();
        const diffMs = ahora - fecha;
        const diffSegundos = Math.floor(diffMs / 1000);
        const diffMinutos = Math.floor(diffSegundos / 60);
        const diffHoras = Math.floor(diffMinutos / 60);

        const horaFormateada = fecha.toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });

        // Si fue hace menos de 1 minuto
        if (diffSegundos < 60) {
            return 'Desconectado • hace unos momentos';
        }

        // Si fue hace menos de 60 minutos ("hace X minutos")
        if (diffMinutos < 60) {
            return `Desconectado • hace ${diffMinutos} ${diffMinutos === 1 ? 'minuto' : 'minutos'}`;
        }

        // Comparar días calendario (Hoy / Ayer / Fecha anterior)
        const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
        const ayer = new Date(hoy);
        ayer.setDate(hoy.getDate() - 1);
        const diaFecha = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());

        if (diaFecha.getTime() === hoy.getTime()) {
            return `Desconectado • hace ${diffHoras} ${diffHoras === 1 ? 'hora' : 'horas'} (últ. vez a las ${horaFormateada})`;
        } else if (diaFecha.getTime() === ayer.getTime()) {
            return `Desconectado • últ. vez ayer a las ${horaFormateada}`;
        } else {
            const fechaCorta = fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
            return `Desconectado • últ. vez el ${fechaCorta} a las ${horaFormateada}`;
        }
    }

    function formatearTextoCortoContacto(estadoInfo) {
        if (!estadoInfo) return 'Click para chatear';
        if (estadoInfo.estado === 'online') return '<i data-lucide=check-circle-2 aria-hidden=true></i> En línea';
        if (estadoInfo.ultimaVez) {
            return formatearTiempoUltimaConexion(estadoInfo.ultimaVez).replace('Desconectado • ', '');
        }
        return 'Desconectado';
    }

    // Actualizar indicadores visuales de un usuario en la lista lateral y en la ventana activa
    function aplicarEstadoUsuario(userId, estado, ultimaVez = null) {
        const idStr = String(userId);
        estadosUsuarios[idStr] = { estado, ultimaVez };

        // 1. Actualizar en la lista lateral de contactos (si está renderizado)
        const puntoSidebar = document.getElementById(`punto-estado-${idStr}`);
        const subtextoSidebar = document.getElementById(`subtexto-estado-${idStr}`);

        if (puntoSidebar) {
            puntoSidebar.style.backgroundColor = estado === 'online' ? '#2ecc71' : '#95a5a6';
            puntoSidebar.style.boxShadow = estado === 'online' ? '0 0 5px #2ecc71' : 'none';
            puntoSidebar.title = estado === 'online' ? 'En línea' : formatearTiempoUltimaConexion(ultimaVez);
        }
        if (subtextoSidebar) {
            subtextoSidebar.innerHTML = formatearTextoCortoContacto(estadosUsuarios[idStr]);
            window.refreshIcons?.(subtextoSidebar);
            subtextoSidebar.style.color = estado === 'online' ? '#2ecc71' : 'var(--text-muted)';
        }

        // 2. Si es el contacto del chat activo, actualizar cabecera y panel de detalles
        if (idContactoActual && String(idContactoActual) === idStr) {
            actualizarEstadoUI(estado, ultimaVez);
        }
    }

    function actualizarEstadoUI(estado, ultimaVez = null) {
        if (!estadoContactoActivo) return;

        if (estado === 'online') {
            estadoContactoActivo.innerText = 'En línea';
            estadoContactoActivo.style.color = '#2ecc71';

            if (cabeceraPuntoEstado) {
                cabeceraPuntoEstado.style.backgroundColor = '#2ecc71';
                cabeceraPuntoEstado.style.boxShadow = '0 0 5px #2ecc71';
            }
            if (detallesBadgeEstado) {
                detallesBadgeEstado.innerHTML = '<i data-lucide=check-circle-2 aria-hidden=true></i> En línea';
                window.refreshIcons?.(detallesBadgeEstado);
                detallesBadgeEstado.style.background = 'rgba(46, 204, 113, 0.1)';
                detallesBadgeEstado.style.borderColor = '#2ecc71';
                detallesBadgeEstado.style.color = '#2ecc71';
            }
        } else {
            const textoDesconectado = formatearTiempoUltimaConexion(ultimaVez);
            estadoContactoActivo.innerText = textoDesconectado;
            estadoContactoActivo.style.color = 'var(--text-muted)';

            if (cabeceraPuntoEstado) {
                cabeceraPuntoEstado.style.backgroundColor = '#95a5a6';
                cabeceraPuntoEstado.style.boxShadow = 'none';
            }
            if (detallesBadgeEstado) {
                detallesBadgeEstado.innerText = textoDesconectado;
                detallesBadgeEstado.style.background = 'rgba(149, 165, 166, 0.1)';
                detallesBadgeEstado.style.borderColor = '#95a5a6';
                detallesBadgeEstado.style.color = 'var(--text-muted)';
            }
        }
    }

    // Escuchar cambios de estado individuales desde el servidor
    socket.on('estadoUsuarioCambio', (data) => {
        const info = normalizarDatosEstado(data);
        if (info) {
            aplicarEstadoUsuario(info.userId, info.estado, info.ultimaVez);
        }
    });

    // Escuchar respuesta directa a consultarEstado (si el backend emite 'respuestaEstado' o 'estadoUsuario')
    socket.on('respuestaEstado', (data) => {
        const info = normalizarDatosEstado(data);
        if (info) {
            aplicarEstadoUsuario(info.userId, info.estado, info.ultimaVez);
        }
    });

    // Escuchar lista masiva de estados si el servidor la envía al conectar
    socket.on('listaEstadosUsuarios', (lista) => {
        if (Array.isArray(lista)) {
            lista.forEach(item => {
                const info = normalizarDatosEstado(item);
                if (info) aplicarEstadoUsuario(info.userId, info.estado, info.ultimaVez);
            });
        }
    });

    // Escuchar nuevos mensajes en tiempo real desde el servidor
    socket.on('nuevoMensaje', (msg) => {
        if (!msg) return;

        cargarContactos();

        if (usuarioDestinoActual !== null && usuarioDestinoActual !== undefined) {
            const contactoActivoStr = String(usuarioDestinoActual);
            if (String(msg.RemitenteID) === contactoActivoStr || String(msg.DestinatarioID) === contactoActivoStr) {
                cargarHistorialPrivado(usuarioDestinoActual);
            }
        }
    });

    function mostrarToastNotificacion(mensaje) {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = 'toast info';
        toast.innerHTML = `<span><i data-lucide=bell aria-hidden=true></i></span> <span>${mensaje}</span>`;
        container.appendChild(toast);
        window.refreshIcons?.(toast);
        setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 3500);
    }

    socket.on('nuevaNotificacion', (noti) => {
        const mensaje = (noti && (noti.Mensaje || noti.mensaje)) || 'Tienes una nueva alerta operativa';
        mostrarToastNotificacion(mensaje);
        if (window.Notification && Notification.permission === 'granted') {
            new Notification('ASPV - Nueva Notificación', { body: mensaje });
        }
    });

    // Refrescar dinámicamente el texto "hace X minutos" cada 30 segundos sin recargar
    setInterval(() => {
        Object.entries(estadosUsuarios).forEach(([userId, info]) => {
            if (info.estado !== 'online' && info.ultimaVez) {
                aplicarEstadoUsuario(userId, info.estado, info.ultimaVez);
            }
        });
    }, 30000);


    // ---------------------------------------------------------
    // 0. CARGAR CONTACTOS Y CHATS RECIENTES
    // ---------------------------------------------------------
    let listaContactosGlobal = [];
    let chatsRecientesIds = []; // <--- Ya está vacío, lo llenará la base de datos

    const contenedorDeContactos = document.getElementById('contenedorDeContactos');
    const inputBuscarContacto = document.getElementById('inputBuscarContacto');

    async function cargarContactos() {
        if (!contenedorDeContactos) return;

        try {
            // 1. Pedimos la lista completa de empleados
            const respuesta = await authFetch('https://api.aspv.com.mx/api/usuarios');

            // 2. Pedimos la lista REAL de tus chats recientes a la BD
            const respuestaRecientes = await authFetch(`https://api.aspv.com.mx/api/chat/recientes/${miUsuarioIdGbl}`);

            if (respuesta.ok && respuestaRecientes.ok) {
                const todosLosUsuarios = await respuesta.json();
                chatsRecientesIds = await respuestaRecientes.json();

                // NUEVO: Buscar tu propia foto en la base de datos y pintarla abajo a la izquierda
                const miInfo = todosLosUsuarios.find(u => u.UsuarioID.toString() === miUsuarioIdGbl.toString());
                if (miInfo && miInfo.FotoPerfil && miInfo.FotoPerfil !== '') {
                    const imgEl = document.getElementById('miFotoImg');
                    const iniEl = document.getElementById('miInicialSesion');
                    if (imgEl && iniEl) {
                        imgEl.src = construirUrlArchivo(miInfo.FotoPerfil);
                        imgEl.style.display = 'block';
                        iniEl.style.display = 'none';
                        document.getElementById('miFotoImg').parentElement.style.background = 'transparent';
                    }
                }

                listaContactosGlobal = todosLosUsuarios.filter(u => u.UsuarioID.toString() !== miUsuarioIdGbl.toString());

                // Inicializar estado desde la BD si el endpoint /api/usuarios incluye campos de presencia
                listaContactosGlobal.forEach(u => {
                    const infoBD = normalizarDatosEstado(u);
                    if (infoBD && (u.EstadoConexion !== undefined || u.EnLinea !== undefined || u.UltimaConexion !== undefined || u.ultimaVez !== undefined || u.estado !== undefined)) {
                        estadosUsuarios[String(u.UsuarioID)] = {
                            estado: infoBD.estado,
                            ultimaVez: infoBD.ultimaVez
                        };
                    }
                });

                renderizarChatsRecientes();
            }
        } catch (error) {
            contenedorDeContactos.innerHTML = '<p style="color:#e74c3c; text-align:center; font-size: 0.8em; margin-top: 20px;">Error al conectar con el directorio.</p>';
        }
    }

    // Función para pintar SOLO los chats con los que ya has hablado
    function renderizarChatsRecientes() {
        if (!contenedorDeContactos) return;
        contenedorDeContactos.innerHTML = '<div style="padding: 10px 15px; font-size: 0.8em; font-weight: bold; color: var(--text-muted); text-transform: uppercase;">Chats Recientes</div>';

        // SOLUCIÓN A PRUEBA DE BALAS: Extraer el ID sin importar si viene como texto, número o un objeto de MySQL
        const idsSeguros = chatsRecientesIds.map(item => {
            if (typeof item === 'object' && item !== null) {
                return String(item.ContactoID || Object.values(item)[0]);
            }
            return String(item);
        });

        const recientes = listaContactosGlobal.filter(u => idsSeguros.includes(String(u.UsuarioID)));

        if (recientes.length === 0) {
            contenedorDeContactos.innerHTML += `
                <div style="text-align: center; padding: 30px 15px; color: var(--text-muted);">
                    <p style="font-size: 0.9em; margin: 0;">No tienes chats recientes.</p>
                </div>
            `;
            return;
        }

        dibujarLista(recientes);
    }

    function renderizarBusqueda(terminoBusqueda) {
        if (!contenedorDeContactos) return;
        const termino = terminoBusqueda.toLowerCase().trim();

        if (termino === '') {
            renderizarChatsRecientes();
            return;
        }

        contenedorDeContactos.innerHTML = '<div style="padding: 10px 15px; font-size: 0.8em; font-weight: bold; color: var(--text-muted); text-transform: uppercase;">Directorio Global</div>';

        const filtrados = listaContactosGlobal.filter(u => {
            return u.Nombre.toLowerCase().includes(termino) ||
                u.Correo.toLowerCase().includes(termino) ||
                u.UsuarioID.toString().includes(termino);
        });

        if (filtrados.length === 0) {
            contenedorDeContactos.innerHTML += '<p style="text-align:center; color:gray; padding: 20px; font-size: 0.85em;">No se encontró a nadie en la institución.</p>';
            return;
        }

        dibujarLista(filtrados);
    }

    function dibujarLista(arregloUsuarios) {
        arregloUsuarios.forEach(u => {
            const idStr = String(u.UsuarioID);
            const estadoInfo = estadosUsuarios[idStr];
            const esOnline = estadoInfo && estadoInfo.estado === 'online';
            const colorPunto = esOnline ? '#2ecc71' : '#95a5a6';
            const sombraPunto = esOnline ? '0 0 5px #2ecc71' : 'none';
            const textoSub = formatearTextoCortoContacto(estadoInfo);
            const colorSub = esOnline ? '#2ecc71' : 'var(--text-muted)';

            // Evaluamos si el usuario tiene foto en la base de datos
            let avatarInternoHTML = '';
            if (u.FotoPerfil && u.FotoPerfil !== '') {
                avatarInternoHTML = `<img src="${construirUrlArchivo(u.FotoPerfil)}" style="width: 45px; height: 45px; border-radius: 50%; object-fit: cover; border: 1px solid var(--border-color);">`;
            } else {
                const inicial = u.Nombre.charAt(0).toUpperCase();
                avatarInternoHTML = `<div style="width: 45px; height: 45px; border-radius: 50%; background-color: var(--primary-color); color: white; display: flex; align-items: center; justify-content: center; font-weight: bold;">${inicial}</div>`;
            }

            const fotoHTML = `
                <div style="position: relative; width: 45px; height: 45px; flex-shrink: 0;">
                    ${avatarInternoHTML}
                    <span id="punto-estado-${idStr}" style="position: absolute; bottom: 0; right: 0; width: 12px; height: 12px; border-radius: 50%; background-color: ${colorPunto}; box-shadow: ${sombraPunto}; border: 2px solid var(--panel-bg);"></span>
                </div>
            `;

            contenedorDeContactos.innerHTML += `
                <div class="chat-item" style="display: flex; align-items: center; gap: 15px; padding: 15px; border-bottom: 1px solid var(--border-color); cursor: pointer; transition: background 0.2s;" onmouseover="this.style.background='var(--panel-bg)'" onmouseout="this.style.background='transparent'" onclick="abrirChatGlobal(${u.UsuarioID}, '${u.Nombre.replace(/'/g, "\\'")}')">
                    
                    ${fotoHTML}
                    
                    <div style="flex: 1; overflow: hidden;">
                        <div style="display: flex; justify-content: space-between; align-items: baseline;">
                            <strong style="color: var(--text-color);">${u.Nombre}</strong>
                            <span style="font-size: 0.75em; color: var(--text-muted);">${u.Rol}</span>
                        </div>
                        <p id="subtexto-estado-${idStr}" style="margin: 3px 0 0 0; font-size: 0.8em; color: ${colorSub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px;">
                            ${textoSub}
                        </p>
                    </div>
                </div>
            `;

            // Consultar el estado actual al servidor para mantener la lista sincronizada
            socket.emit('consultarEstado', u.UsuarioID);
        });
        window.refreshIcons?.(contenedorDeContactos);
    }

    if (inputBuscarContacto) {
        inputBuscarContacto.addEventListener('input', (e) => {
            renderizarBusqueda(e.target.value);
        });
    }

    cargarContactos();


    // ---------------------------------------------------------
    // 1. NAVEGACIÓN Y PANELES DEL CHAT
    // ---------------------------------------------------------
    const btnPerfil = document.getElementById('btnPerfilContacto');
    const btnCerrarDetalles = document.getElementById('btnCerrarDetalles');
    const columnaDetalles = document.getElementById('columnaDetalles');

    const pantallaInicio = document.getElementById('pantallaInicioChat');
    const chatActivo = document.getElementById('chatActivo');
    const btnCerrarChat = document.getElementById('btnCerrarChat');
    const btnVolverInicio = document.getElementById('btnVolverInicio');

    if (btnVolverInicio) {
        btnVolverInicio.addEventListener('click', () => {
            const rol = localStorage.getItem('aspv_rol');
            if (rol === 'SuperAdmin' || rol === 'Admin') window.location.href = 'admin.html';
            else if (rol === 'Analista') window.location.href = 'resumen.html';
            else if (rol === 'Analista de Pagos') window.location.href = 'pagos.html';
            else window.location.href = 'index.html';
        });
    }

    const volverAlInicioChat = () => {
        if(chatActivo) chatActivo.style.display = 'none';
        if(columnaDetalles) columnaDetalles.style.display = 'none';
        if(pantallaInicio) pantallaInicio.style.display = 'flex';
        idContactoActual = null;
        usuarioDestinoActual = null;
    };

    // Al hacer clic en un contacto de la lista
    window.abrirChatGlobal = (idDestino, nombreDestino) => {
        marcarChatLeido(idDestino);
        if (pantallaInicio) pantallaInicio.style.display = 'none';
        if (chatActivo) chatActivo.style.display = 'flex';
        if (columnaDetalles) columnaDetalles.style.display = 'none';

        // Pintar nombre en la cabecera central
        const nombreCabecera = document.getElementById('nombreUsuarioActivo');
        if (nombreCabecera) nombreCabecera.innerText = nombreDestino;

        // Pintar datos en el panel de Detalles y en la Cabecera Central
        const usuarioInfo = listaContactosGlobal.find(u => u.UsuarioID.toString() === idDestino.toString());
        if (usuarioInfo) {
            document.getElementById('detallesNombre').innerText = usuarioInfo.Nombre;
            document.getElementById('detallesCorreo').innerText = usuarioInfo.Correo;

            const imgDetalles = document.getElementById('detallesFotoImg');
            const inicialDetalles = document.getElementById('detallesInicialTexto');

            // Elementos de la cabecera central
            const imgCabecera = document.getElementById('cabeceraFotoImg');
            const inicialCabecera = document.getElementById('cabeceraInicialTexto');

            // Si el usuario tiene una foto guardada
            if (usuarioInfo.FotoPerfil && usuarioInfo.FotoPerfil !== '') {
                const urlFoto = construirUrlArchivo(usuarioInfo.FotoPerfil);

                // Pintamos en Detalles (Derecha)
                if (imgDetalles) { imgDetalles.src = urlFoto; imgDetalles.style.display = 'block'; inicialDetalles.style.display = 'none'; }

                // Pintamos en Cabecera (Centro)
                if (imgCabecera) { imgCabecera.src = urlFoto; imgCabecera.style.display = 'block'; inicialCabecera.style.display = 'none'; }

            } else {
                const inicial = usuarioInfo.Nombre.charAt(0).toUpperCase();

                // Mostramos inicial en Detalles (Derecha)
                if (imgDetalles) { imgDetalles.style.display = 'none'; inicialDetalles.innerText = inicial; inicialDetalles.style.display = 'block'; }

                // Mostramos inicial en Cabecera (Centro)
                if (imgCabecera) { imgCabecera.style.display = 'none'; inicialCabecera.innerText = inicial; inicialCabecera.style.display = 'block'; }
            }
        }

        idContactoActual = idDestino;
        usuarioDestinoActual = idDestino;

        // 1. Mostrar estado en caché si ya lo tenemos o consultar mediante Socket.io
        const estadoGuardado = estadosUsuarios[String(idDestino)];
        if (estadoGuardado) {
            actualizarEstadoUI(estadoGuardado.estado, estadoGuardado.ultimaVez);
        } else if (estadoContactoActivo) {
            estadoContactoActivo.innerText = 'Verificando conexión...';
            estadoContactoActivo.style.color = 'var(--text-muted)';
        }
        socket.emit('consultarEstado', idDestino);

        // 2. Cargar el historial desde la base de datos
        cargarHistorialPrivado(idDestino);
    };

    // Función para descargar solo los mensajes privados entre tú y él
    async function cargarHistorialPrivado(idDestino) {
        const contenedorMensajes = document.getElementById('contenedorMensajes');
        contenedorMensajes.innerHTML = '<p style="text-align:center; color:gray; font-size: 0.85em; margin-top: 20px;">Cargando chat seguro...</p>';

        try {
            const res = await authFetch(`https://api.aspv.com.mx/api/chat/${miUsuarioIdGbl}/${idDestino}`);
            if (res.ok) {
                const mensajes = await res.json();
                contenedorMensajes.innerHTML = '';

                if (mensajes.length === 0) {
                    contenedorMensajes.innerHTML = '<p style="text-align:center; color:gray; font-size: 0.85em; margin-top: 20px;">No hay mensajes aún. ¡Di hola!</p>';
                    return;
                }

                mensajes.forEach(msg => {
                    const soyYo = msg.RemitenteID.toString() === miUsuarioIdGbl.toString();
                    const hora = new Date(msg.Fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                    const alineacion = soyYo ? 'align-self: flex-end;' : 'align-self: flex-start;';
                    const colorFondo = soyYo ? 'background: var(--primary-color); color: white;' : 'background: var(--panel-bg); color: var(--text-color); border: 1px solid var(--border-color);';
                    const radioBordes = soyYo ? 'border-radius: 15px 0 15px 15px;' : 'border-radius: 0 15px 15px 15px;';
                    const ticks = soyYo ? '<i data-lucide=check-check aria-hidden=true></i>' : '';

                    let htmlArchivo = '';
                    if (msg.ArchivoRuta) {
                        const urlCompleta = construirUrlArchivo(msg.ArchivoRuta);
                        htmlArchivo = `
                            <a href="${urlCompleta}" target="_blank" style="background: rgba(0,0,0,0.1); padding: 8px; border-radius: 8px; display: flex; align-items: center; gap: 8px; font-size: 0.85em; color: inherit; text-decoration: none; margin-bottom: 5px;">
                                <span style="font-size: 1.5em;"><i data-lucide=file-text aria-hidden=true></i></span>
                                <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 150px;">${msg.ArchivoNombre}</span>
                            </a>
                        `;
                    }

                    let htmlTexto = msg.Texto ? `<p style="margin: 0;">${msg.Texto}</p>` : '';

                    contenedorMensajes.innerHTML += `
                        <div style="${alineacion} ${colorFondo} ${radioBordes} padding: 12px 18px; max-width: 70%; display: flex; flex-direction: column;">
                            ${htmlArchivo}
                            ${htmlTexto}
                            <div style="font-size: 0.7em; opacity: 0.7; text-align: right; margin-top: 4px;">${hora} ${ticks}</div>
                        </div>
                    `;
                });
                window.refreshIcons?.(contenedorMensajes);
                contenedorMensajes.scrollTop = contenedorMensajes.scrollHeight;

                // NUEVO: Enviamos los mensajes a la barra lateral para clasificarlos
                clasificarArchivosSidebar(mensajes);
            }
        } catch (error) {
            contenedorMensajes.innerHTML = '<p style="text-align:center; color:#e74c3c;">Error al cargar el historial.</p>';
        }
    }

    if (btnCerrarChat) btnCerrarChat.addEventListener('click', volverAlInicioChat);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') volverAlInicioChat();
    });

    if (btnPerfil && columnaDetalles) {
        btnPerfil.addEventListener('click', () => {
            columnaDetalles.style.display = (columnaDetalles.style.display === 'none' || columnaDetalles.style.display === '') ? 'flex' : 'none';
        });
    }
    if (btnCerrarDetalles && columnaDetalles) {
        btnCerrarDetalles.addEventListener('click', () => {
            columnaDetalles.style.display = 'none';
        });
    }

    // ---------------------------------------------------------
    // 2. MENÚ FLOTANTE Y PREVISUALIZACIÓN DE ARCHIVOS
    // ---------------------------------------------------------
    const btnClipAdjuntar = document.getElementById('btnClipAdjuntar');
    const menuAdjuntos = document.getElementById('menuAdjuntos');
    const optDocumento = document.getElementById('optDocumento');
    const optFotos = document.getElementById('optFotos');
    const optCamara = document.getElementById('optCamara');

    const inputDocumento = document.getElementById('inputDocumento');
    const inputFotos = document.getElementById('inputFotos');
    const inputCamara = document.getElementById('inputCamara');

    const previewAdjunto = document.getElementById('previewAdjunto');
    const previewNombre = document.getElementById('previewNombre');
    const previewIcono = document.getElementById('previewIcono');
    const btnCancelarAdjunto = document.getElementById('btnCancelarAdjunto');

    let archivoPendiente = null;

    if (btnClipAdjuntar && menuAdjuntos) {
        btnClipAdjuntar.addEventListener('click', (e) => {
            e.stopPropagation();
            menuAdjuntos.style.display = (menuAdjuntos.style.display === 'none' || menuAdjuntos.style.display === '') ? 'flex' : 'none';
        });
    }

    document.addEventListener('click', (e) => {
        if (menuAdjuntos && menuAdjuntos.style.display === 'flex' && !menuAdjuntos.contains(e.target) && !btnClipAdjuntar.contains(e.target)) {
            menuAdjuntos.style.display = 'none';
        }
    });

    const triggerClick = (elemento) => {
        if(elemento) { elemento.click(); menuAdjuntos.style.display = 'none'; }
    };

    if (optDocumento) optDocumento.addEventListener('click', () => triggerClick(inputDocumento));
    if (optFotos) optFotos.addEventListener('click', () => triggerClick(inputFotos));
    if (optCamara) optCamara.addEventListener('click', () => triggerClick(inputCamara));

    const manejarArchivosSeleccionados = (e) => {
        if (e.target.files.length > 0) {
            archivoPendiente = e.target.files[0];
            previewNombre.innerText = archivoPendiente.name;
            previewIcono.innerHTML = archivoPendiente.type.startsWith('image') || archivoPendiente.type.startsWith('video') ? '<i data-lucide=image aria-hidden=true></i>' : '<i data-lucide=file-text aria-hidden=true></i>';
            window.refreshIcons?.(previewIcono);

            if (previewAdjunto) previewAdjunto.style.display = 'flex';

            const inputTxt = document.getElementById('inputNuevoMensaje');
            if (inputTxt) inputTxt.focus();
        }
    };

    if(inputDocumento) inputDocumento.addEventListener('change', manejarArchivosSeleccionados);
    if(inputFotos) inputFotos.addEventListener('change', manejarArchivosSeleccionados);
    if(inputCamara) inputCamara.addEventListener('change', manejarArchivosSeleccionados);

    if (btnCancelarAdjunto) {
        btnCancelarAdjunto.addEventListener('click', () => {
            archivoPendiente = null;
            previewAdjunto.style.display = 'none';
            inputDocumento.value = '';
            inputFotos.value = '';
            inputCamara.value = '';
        });
    }

    // ---------------------------------------------------------
    // 3. ENVIAR MENSAJES (TEXTO Y/O ARCHIVOS) A LA BASE DE DATOS
    // ---------------------------------------------------------
    const btnEnviarMensaje = document.getElementById('btnEnviarMensaje');
    const inputNuevoMensaje = document.getElementById('inputNuevoMensaje');
    const contenedorMensajes = document.getElementById('contenedorMensajes');

    const enviarMensaje = async () => {
        const texto = inputNuevoMensaje.value.trim();

        if ((texto !== '' || archivoPendiente !== null) && usuarioDestinoActual) {
            const formData = new FormData();
            formData.append('remitenteId', miUsuarioIdGbl);
            formData.append('destinatarioId', usuarioDestinoActual);
            formData.append('texto', texto);

            if (archivoPendiente) {
                formData.append('archivo', archivoPendiente);
            }

            try {
                // Enviamos los datos reales al backend
                await authFetch('https://api.aspv.com.mx/api/chat', {
                    method: 'POST',
                    body: formData
                });

                // (Opcional) Avisamos por Socket.io para que el otro usuario reciba notificación
                socket.emit('sendMessage', { receiverId: usuarioDestinoActual });

                // Limpiamos los campos
                inputNuevoMensaje.value = '';
                archivoPendiente = null;
                const previewAdjunto = document.getElementById('previewAdjunto');
                if(previewAdjunto) previewAdjunto.style.display = 'none';

                // Recargamos el historial para ver el mensaje nuevo
                cargarHistorialPrivado(usuarioDestinoActual);

                // NUEVO: Recargar la barra lateral para que el chat aparezca en Recientes de inmediato
                cargarContactos();

            } catch (error) {
                alert("Error al enviar el mensaje. Intenta de nuevo.");
            }
        }
    };

    if (btnEnviarMensaje) btnEnviarMensaje.addEventListener('click', enviarMensaje);
    if (inputNuevoMensaje) {
        inputNuevoMensaje.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') enviarMensaje();
        });
    }

    // ---------------------------------------------------------
    // 4. LÓGICA DE PESTAÑAS Y VISOR MULTIMEDIA (ESTILO WHATSAPP)
    // ---------------------------------------------------------
    window.cambiarTab = (tab) => {
        ['Media', 'Docs', 'Links'].forEach(t => {
            document.getElementById(`tab${t}`).style.color = 'var(--text-muted)';
            document.getElementById(`tab${t}`).style.borderBottom = 'none';
            document.getElementById(`contenido${t}`).style.display = 'none';
        });

        document.getElementById(`tab${tab}`).style.color = '#2ecc71';
        document.getElementById(`tab${tab}`).style.borderBottom = '2px solid #2ecc71';

        const displayType = tab === 'Media' ? 'grid' : 'flex';
        document.getElementById(`contenido${tab}`).style.display = displayType;
    };

    window.abrirVisor = (url, tipo, nombreArchivo) => {
        const visor = document.getElementById('visorMultimedia');
        const img = document.getElementById('visorImg');
        const vid = document.getElementById('visorVid');
        const btnDescargar = document.getElementById('btnDescargarVisor');

        img.style.display = 'none';
        vid.style.display = 'none';

        if (tipo === 'imagen') {
            img.src = url;
            img.style.display = 'block';
        } else if (tipo === 'video') {
            vid.src = url;
            vid.style.display = 'block';
        }

        btnDescargar.href = url;
        btnDescargar.download = nombreArchivo;
        visor.style.display = 'flex';
    };

    window.cerrarVisor = () => {
        document.getElementById('visorMultimedia').style.display = 'none';
        document.getElementById('visorVid').pause();
    };

    function clasificarArchivosSidebar(mensajes) {
        const contMedia = document.getElementById('contenidoMedia');
        const contDocs = document.getElementById('contenidoDocs');
        const contLinks = document.getElementById('contenidoLinks');

        contMedia.innerHTML = ''; contDocs.innerHTML = ''; contLinks.innerHTML = '';
        const urlRegex = /(https?:\/\/[^\s]+)/g;

        mensajes.forEach(msg => {
            // 1. Extraer enlaces del texto
            if (msg.Texto) {
                const links = msg.Texto.match(urlRegex);
                if (links) {
                    links.forEach(link => {
                        contLinks.innerHTML += `
                            <a href="${link}" target="_blank" style="background: var(--bg-color); padding: 10px; border-radius: 8px; text-decoration: none; color: #3498db; word-break: break-all; font-size: 0.85em; border: 1px solid var(--border-color);">
                                <i data-lucide=link aria-hidden=true></i> ${link}
                            </a>
                        `;
                    });
                }
            }

            // 2. Clasificar archivos
            if (msg.ArchivoRuta) {
                const ext = msg.ArchivoNombre.split('.').pop().toLowerCase();
                const esImagen = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
                const esVideo = ['mp4', 'mov', 'webm'].includes(ext);
                const urlCompleta = construirUrlArchivo(msg.ArchivoRuta);
                const fechaFormat = new Date(msg.Fecha).toLocaleDateString();

                if (esImagen || esVideo) {
                    const tipo = esImagen ? 'imagen' : 'video';
                    const thumbnail = esImagen ? `<img src="${urlCompleta}" style="width: 100%; height: 100px; object-fit: cover; border-radius: 8px; cursor: pointer;">` : `<div style="width: 100%; height: 100px; background: #222; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: white;"><i data-lucide=play aria-hidden=true></i></div>`;

                    contMedia.innerHTML += `
                        <div onclick="abrirVisor('${urlCompleta}', '${tipo}', '${msg.ArchivoNombre}')" style="transition: opacity 0.2s;" onmouseover="this.style.opacity='0.8'" onmouseout="this.style.opacity='1'">
                            ${thumbnail}
                        </div>
                    `;
                } else {
                    // Documentos (PDF, DOCX, ZIP, etc.)
                    contDocs.innerHTML += `
                        <a href="${urlCompleta}" download="${msg.ArchivoNombre}" target="_blank" style="display: flex; gap: 10px; align-items: center; background: var(--bg-color); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color); text-decoration: none; color: var(--text-color);">
                            <span style="font-size: 1.8em; color: #e74c3c;"><i data-lucide=file-text aria-hidden=true></i></span>
                            <div style="flex: 1; overflow: hidden;">
                                <p style="margin: 0; font-size: 0.85em; font-weight: bold; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">${msg.ArchivoNombre}</p>
                                <span style="font-size: 0.7em; color: var(--text-muted);">${ext.toUpperCase()} • ${fechaFormat}</span>
                            </div>
                        </a>
                    `;
                }
            }
        });

        // Mensajes de vacío si no hay elementos
        if (contMedia.innerHTML === '') contMedia.innerHTML = '<p style="grid-column: span 3; text-align: center; color: gray; font-size: 0.85em; margin-top: 20px;">No hay archivos multimedia.</p>';
        if (contDocs.innerHTML === '') contDocs.innerHTML = '<p style="text-align: center; color: gray; font-size: 0.85em; margin-top: 20px;">No hay documentos.</p>';
        if (contLinks.innerHTML === '') contLinks.innerHTML = '<p style="text-align: center; color: gray; font-size: 0.85em; margin-top: 20px;">No hay enlaces.</p>';
        window.refreshIcons?.(contMedia);
        window.refreshIcons?.(contDocs);
        window.refreshIcons?.(contLinks);
    }

});
