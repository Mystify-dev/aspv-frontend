// ==========================================
// 0. SEGURIDAD Y CONTROL DE ACCESO
// ==========================================
function construirUrlArchivo(ruta) {
    const valor = String(ruta || '').trim().replace(/\\/g, '/');
    if (/^https?:\/\//i.test(valor)) return valor;
    return `https://api.aspv.com.mx/${valor.replace(/^\/+/, '')}`;
}

const rolUsuario = localStorage.getItem('aspv_rol');
const nombreUsuario = localStorage.getItem('aspv_nombre');
const miUsuarioIdGbl = localStorage.getItem('aspv_id');

if (!rolUsuario) {
    alert("Acceso denegado. Inicia sesión.");
    window.location.href = 'login.html';
}

document.addEventListener("DOMContentLoaded", () => {
    const nombreUI = document.getElementById('nombreUsuarioUI');
    if (nombreUI) nombreUI.innerText = `Hola, ${nombreUsuario}`;
    inicializarCalendario();
    cargarUsuariosInvitados();
    cargarDatosPerfil();
});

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
// 1. LÓGICA DEL CALENDARIO (SINIESTROS + EVENTOS/RECORDATORIOS)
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

function obtenerColorEventoCalendario(ev) {
    if (ev.Completado) return '#64748b';
    const tipo = (ev.Tipo || ev.tipo || 'Evento').toLowerCase();
    if (tipo === 'recordatorio') return '#f59e0b';
    return '#2563eb';
}

function inicializarCalendario() {
    const calendarEl = document.getElementById('calendar');

    const calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',
        locale: 'es',
        headerToolbar: {
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,listWeek'
        },
        buttonText: {
            today: 'Hoy',
            month: 'Mes',
            week: 'Semana',
            list: 'Agenda'
        },
        events: async function(info, successCallback, failureCallback) {
            try {
                const [resSiniestros, resCalendario] = await Promise.all([
                    authFetch('https://api.aspv.com.mx/api/lista-expedientes'),
                    authFetch('https://api.aspv.com.mx/api/calendario').catch(() => null)
                ]);

                const eventosVisuales = [];

                // 1. Siniestros
                if (resSiniestros && resSiniestros.ok) {
                    const expedientes = await resSiniestros.json();
                    if (Array.isArray(expedientes)) {
                        expedientes.forEach(exp => {
                            if (!exp.FechaOcurrencia) return;
                            let colorEvento = '#3498db';
                            if (exp.Estado === 'Concluido') colorEvento = '#2ecc71';
                            if (exp.Estado === 'En Análisis') colorEvento = '#f39c12';

                            const folioReal = (exp.FolioAseguradora || exp.folioAseguradora || exp.folio || exp.Folio || `SIN-${String(exp.AjusteID).padStart(3, '0')}`).toString().trim().toUpperCase();

                            eventosVisuales.push({
                                id: `sin-${exp.AjusteID}`,
                                title: `${folioReal} - ${exp.Lugar || 'Sin lugar'}`,
                                start: exp.FechaOcurrencia.split('T')[0],
                                allDay: true,
                                backgroundColor: colorEvento,
                                borderColor: colorEvento,
                                extendedProps: {
                                    origen: 'siniestro',
                                    estado: exp.Estado,
                                    seguro: exp.Seguro,
                                    ajustador: exp.AjustadorNombre,
                                    nombreAsegurado: exp.nombre_asegurado || exp.NombreAsegurado || 'N/A',
                                    fechaOcurrencia: exp.FechaOcurrencia,
                                    lugar: exp.Lugar
                                }
                            });
                        });
                    }
                }

                // 2. Eventos y Recordatorios de /api/calendario
                if (resCalendario && resCalendario.ok) {
                    const dataCal = await resCalendario.json();
                    const listaCal = Array.isArray(dataCal) ? dataCal : (dataCal.eventos || dataCal.data || []);

                    listaCal.forEach(ev => {
                        const fechaInicioRaw = ev.FechaInicio || ev.fechaInicio || ev.fecha_inicio;
                        if (!fechaInicioRaw) return;
                        const tipoNorm = ((ev.Tipo || ev.tipo || 'Evento').toLowerCase() === 'recordatorio') ? 'Recordatorio' : 'Evento';
                        const color = obtenerColorEventoCalendario({ ...ev, Tipo: tipoNorm });
                        const tituloBase = ev.Titulo || ev.titulo || 'Sin título';
                        const tituloFinal = ev.Completado ? `<i data-lucide=check aria-hidden=true></i> ${tituloBase}` : tituloBase;

                        eventosVisuales.push({
                            id: `cal-${ev.ID ?? ev.EventoID ?? ev.id}`,
                            title: tituloFinal,
                            start: fechaInicioRaw,
                            end: ev.FechaFin || ev.fechaFin || ev.fecha_fin || undefined,
                            allDay: Boolean(ev.TodoElDia ?? ev.todoElDia),
                            backgroundColor: color,
                            borderColor: tipoNorm === 'Recordatorio' ? '#d97706' : '#1d4ed8',
                            textColor: tipoNorm === 'Recordatorio' && !ev.Completado ? '#1f2937' : '#ffffff',
                            extendedProps: {
                                origen: 'calendario',
                                eventoId: ev.ID ?? ev.EventoID ?? ev.id,
                                tipo: tipoNorm,
                                tituloRaw: tituloBase,
                                notas: ev.Notas || ev.notas || ev.Descripcion || '',
                                ubicacion: ev.Ubicacion || ev.ubicacion || '',
                                categoria: ev.Categoria || ev.categoria || (tipoNorm === 'Recordatorio' ? 'Recordatorio' : 'Reunión'),
                                repetir: ev.Repetir || ev.repetir || 'Nunca',
                                visibilidad: ev.Visibilidad || ev.visibilidad || (ev.EsGlobal || ev.esGlobal ? 'global' : 'personal'),
                                esGlobal: Boolean(ev.EsGlobal ?? ev.esGlobal ?? (ev.Visibilidad === 'global' || ev.visibilidad === 'global')),
                                urgente: Boolean(ev.Urgente ?? ev.urgente),
                                completado: Boolean(ev.Completado ?? ev.completado),
                                todoElDia: Boolean(ev.TodoElDia ?? ev.todoElDia),
                                invitados: Array.isArray(ev.Invitados) ? ev.Invitados : [],
                                creador: ev.CreadorNombre || ''
                            }
                        });
                    });
                }

                successCallback(eventosVisuales);
            } catch (error) {
                console.error("Error al cargar eventos:", error);
                failureCallback(error);
            }
        },
        eventContent: function(arg) {
            const props = arg.event.extendedProps || {};
            if (props.origen !== 'calendario') return undefined;

            const esRec = props.tipo === 'Recordatorio';
            const badgeBg = esRec ? '#b45309' : '#1e40af';
            const badgeColor = '#ffffff';
            const badgeTexto = esRec ? (props.urgente ? '<i data-lucide=siren aria-hidden=true></i> REC' : 'REC') : 'EVENTO';
            const horaTxt = arg.timeText ? `<span style="opacity: 0.9; font-weight: 600; margin-right: 4px;">${arg.timeText}</span>` : '';

            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'display: flex; align-items: center; gap: 4px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding: 1px 3px; font-size: 0.85em;';
            wrapper.innerHTML = `<span style="background: ${badgeBg}; color: ${badgeColor}; font-size: 0.72em; font-weight: 800; padding: 1px 5px; border-radius: 4px; flex-shrink: 0; letter-spacing: 0.02em;">${badgeTexto}</span>${horaTxt}<span style="overflow: hidden; text-overflow: ellipsis; font-weight: 600;">${arg.event.title}</span>`;
            window.refreshIcons?.(wrapper);
            return { domNodes: [wrapper] };
        },
        dateClick: function(info) {
            abrirModalNuevoEvento(info.dateStr);
        },
        eventClick: function(info) {
            abrirModalDetalleEvento(info.event);
        },
        height: 'auto',
        contentHeight: 620,
        firstDay: 1
    });

    window.calendarioASPV = calendar;
    calendar.render();
}

// ==========================================
// 2. MODAL NUEVO EVENTO / RECORDATORIO E INVITADOS
// ==========================================
let usuariosDirectorio = [];
let invitadosSeleccionados = [];

async function cargarUsuariosInvitados() {
    try {
        const res = await authFetch('https://api.aspv.com.mx/api/usuarios');
        if (res.ok) {
            const lista = await res.json();
            if (Array.isArray(lista)) {
                usuariosDirectorio = lista.filter(u => String(u.UsuarioID) !== String(miUsuarioIdGbl));
            }
        }
    } catch (error) {
        console.error("Error cargando directorio de usuarios:", error);
    }
}

function formatearSoloFecha(fechaObj) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${fechaObj.getFullYear()}-${pad(fechaObj.getMonth() + 1)}-${pad(fechaObj.getDate())}`;
}

function formatearSoloHora(fechaObj) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(fechaObj.getHours())}:${pad(fechaObj.getMinutes())}`;
}

function combinarFechaHoraSQL(fecha, hora, todoElDia = false) {
    if (!fecha) return null;
    if (todoElDia) return `${fecha} 00:00:00`;
    const h = (hora && /^\d{2}:\d{2}/.test(hora)) ? hora.slice(0, 5) : '09:00';
    return `${fecha} ${h}:00`;
}

function abrirModalNuevoEvento(fechaStr = null) {
    const modal = document.getElementById('modalNuevoEvento');
    const form = document.getElementById('formNuevoEvento');
    if (form) form.reset();

    invitadosSeleccionados = [];
    renderizarChipsInvitados();
    const dropdown = document.getElementById('listaResultadosInvitados');
    if (dropdown) dropdown.style.display = 'none';

    cambiarTipoCalendario('Evento');
    seleccionarCategoria('Reunión');

    const selVis = document.getElementById('evVisibilidad');
    if (selVis) selVis.value = 'global';

    const inputTodoElDia = document.getElementById('evTodoElDia');
    if (inputTodoElDia) inputTodoElDia.checked = false;
    toggleTodoElDia();

    let inicio;
    if (fechaStr) {
        inicio = new Date(`${fechaStr.split('T')[0]}T09:00:00`);
    } else {
        inicio = new Date();
        inicio.setMinutes(0, 0, 0);
        inicio.setHours(inicio.getHours() + 1);
    }
    const fin = new Date(inicio.getTime() + 60 * 60 * 1000);

    const inputFecha = document.getElementById('evFecha');
    const inputHora = document.getElementById('evHora');
    const inputHoraFin = document.getElementById('evHoraFin');
    if (inputFecha) inputFecha.value = formatearSoloFecha(inicio);
    if (inputHora) inputHora.value = formatearSoloHora(inicio);
    if (inputHoraFin) inputHoraFin.value = formatearSoloHora(fin);

    if (modal) modal.style.display = 'flex';
}

function cerrarModalNuevoEvento() {
    const modal = document.getElementById('modalNuevoEvento');
    if (modal) modal.style.display = 'none';
}

function cambiarTipoCalendario(tipo) {
    document.getElementById('evTipo').value = tipo;
    const btnEvento = document.getElementById('segBtnEvento');
    const btnRec = document.getElementById('segBtnRecordatorio');
    const camposEvento = document.getElementById('camposEvento');
    const camposRec = document.getElementById('camposRecordatorio');
    const bloqueTodoElDia = document.getElementById('bloqueTodoElDia');
    const bloqueHoraInicio = document.getElementById('bloqueHoraInicio');
    const bloqueHoraFin = document.getElementById('bloqueHoraFin');
    const inputHora = document.getElementById('evHora');

    if (tipo === 'Recordatorio') {
        btnEvento.classList.remove('active');
        btnRec.classList.add('active');
        btnRec.style.background = '#f59e0b';
        btnRec.style.color = '#1f2937';
        btnEvento.style.background = '';
        btnEvento.style.color = '';
        camposEvento.style.display = 'none';
        camposRec.style.display = 'block';
        bloqueTodoElDia.style.display = 'none';
        if (bloqueHoraInicio) bloqueHoraInicio.style.display = 'block';
        if (bloqueHoraFin) bloqueHoraFin.style.display = 'none';
        if (inputHora) inputHora.required = true;
    } else {
        btnEvento.classList.add('active');
        btnRec.classList.remove('active');
        btnEvento.style.background = '#2563eb';
        btnEvento.style.color = '#ffffff';
        btnRec.style.background = '';
        btnRec.style.color = '';
        camposEvento.style.display = 'flex';
        camposRec.style.display = 'none';
        bloqueTodoElDia.style.display = 'flex';
        toggleTodoElDia();
    }
}

function toggleTodoElDia() {
    const todoElDia = document.getElementById('evTodoElDia')?.checked;
    const tipo = document.getElementById('evTipo')?.value || 'Evento';
    const bloqueHoraInicio = document.getElementById('bloqueHoraInicio');
    const bloqueHoraFin = document.getElementById('bloqueHoraFin');
    const inputHora = document.getElementById('evHora');

    if (tipo === 'Evento' && todoElDia) {
        if (bloqueHoraInicio) bloqueHoraInicio.style.display = 'none';
        if (bloqueHoraFin) bloqueHoraFin.style.display = 'none';
        if (inputHora) inputHora.required = false;
    } else {
        if (bloqueHoraInicio) bloqueHoraInicio.style.display = 'block';
        if (bloqueHoraFin) bloqueHoraFin.style.display = tipo === 'Evento' ? 'block' : 'none';
        if (inputHora) inputHora.required = true;
    }
}

function seleccionarCategoria(categoria) {
    document.getElementById('evCategoria').value = categoria;
    document.querySelectorAll('#grupoCategorias .cat-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cat === categoria);
    });
}

function renderizarChipsInvitados() {
    const cont = document.getElementById('chipsInvitados');
    if (!cont) return;
    cont.innerHTML = '';

    invitadosSeleccionados.forEach(u => {
        const chip = document.createElement('span');
        chip.className = 'guest-chip';
        chip.innerHTML = `${u.Nombre} <button type="button" onclick="quitarInvitado(${u.UsuarioID})" title="Quitar">×</button>`;
        cont.appendChild(chip);
    });
}

function agregarInvitado(usuarioId) {
    const user = usuariosDirectorio.find(u => String(u.UsuarioID) === String(usuarioId));
    if (!user) return;
    if (!invitadosSeleccionados.some(i => String(i.UsuarioID) === String(usuarioId))) {
        invitadosSeleccionados.push(user);
        renderizarChipsInvitados();
    }
    const buscador = document.getElementById('buscadorInvitados');
    const dropdown = document.getElementById('listaResultadosInvitados');
    if (buscador) buscador.value = '';
    if (dropdown) dropdown.style.display = 'none';
}

function quitarInvitado(usuarioId) {
    invitadosSeleccionados = invitadosSeleccionados.filter(i => String(i.UsuarioID) !== String(usuarioId));
    renderizarChipsInvitados();
}

const buscadorInvitados = document.getElementById('buscadorInvitados');
if (buscadorInvitados) {
    const mostrarOpcionesInvitados = () => {
        const dropdown = document.getElementById('listaResultadosInvitados');
        if (!dropdown) return;
        const q = buscadorInvitados.value.trim().toLowerCase();
        const filtrados = usuariosDirectorio.filter(u =>
            !invitadosSeleccionados.some(sel => String(sel.UsuarioID) === String(u.UsuarioID)) &&
            (q === '' || (u.Nombre || '').toLowerCase().includes(q) || (u.Correo || '').toLowerCase().includes(q))
        );

        if (filtrados.length === 0) {
            dropdown.innerHTML = '<div style="padding: 8px 12px; font-size: 0.8em; color: var(--text-muted);">Sin coincidencias</div>';
        } else {
            dropdown.innerHTML = filtrados.slice(0, 15).map(u => `
                <div class="guest-option" onclick="agregarInvitado(${u.UsuarioID})">
                    <span><strong>${u.Nombre}</strong> <span style="color: var(--text-muted); font-size: 0.85em;">(${u.Rol || ''})</span></span>
                    <span style="color: var(--primary-color); font-weight: bold;">+ Agregar</span>
                </div>
            `).join('');
        }
        dropdown.style.display = 'block';
    };

    buscadorInvitados.addEventListener('input', mostrarOpcionesInvitados);
    buscadorInvitados.addEventListener('focus', mostrarOpcionesInvitados);
}

const formNuevoEvento = document.getElementById('formNuevoEvento');
if (formNuevoEvento) {
    formNuevoEvento.addEventListener('submit', async (e) => {
        e.preventDefault();

        const tipo = document.getElementById('evTipo').value;
        const titulo = document.getElementById('evTitulo').value.trim();
        const notas = document.getElementById('evNotas').value.trim();
        const visibilidad = document.getElementById('evVisibilidad')?.value || 'global';
        const esGlobal = visibilidad === 'global';
        const fecha = document.getElementById('evFecha').value;
        const hora = document.getElementById('evHora').value;
        const horaFin = document.getElementById('evHoraFin')?.value || '';
        const todoElDia = tipo === 'Evento' ? document.getElementById('evTodoElDia').checked : false;

        if (!titulo || !fecha || (!todoElDia && !hora)) {
            mostrarToast("<i data-lucide=triangle-alert aria-hidden=true></i> Completa el título, la fecha y la hora.", "warning");
            return;
        }

        const fechaInicio = combinarFechaHoraSQL(fecha, hora, todoElDia);
        const fechaFin = (tipo === 'Evento' && !todoElDia && horaFin)
            ? combinarFechaHoraSQL(fecha, horaFin, false)
            : null;

        const payload = {
            tipo,
            titulo,
            notas,
            visibilidad,
            esGlobal,
            fechaInicio,
            fechaFin,
            todoElDia,
            repetir: tipo === 'Evento' ? document.getElementById('evRepetir').value : 'Nunca',
            ubicacion: tipo === 'Evento' ? document.getElementById('evUbicacion').value.trim() : '',
            categoria: tipo === 'Evento' ? document.getElementById('evCategoria').value : 'Recordatorio',
            urgente: tipo === 'Recordatorio' ? document.getElementById('evUrgente').checked : false,
            invitados: tipo === 'Evento' ? invitadosSeleccionados.map(u => u.UsuarioID) : []
        };

        try {
            const res = await authFetch('https://api.aspv.com.mx/api/calendario', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                mostrarToast(`<i data-lucide=check-circle-2 aria-hidden=true></i> ${tipo} guardado en el calendario.`, "success");
                cerrarModalNuevoEvento();
                if (window.calendarioASPV) window.calendarioASPV.refetchEvents();
            } else {
                const errData = await res.json().catch(() => ({}));
                mostrarToast(`<i data-lucide=circle-x aria-hidden=true></i> Error: ${errData.error || 'No se pudo guardar.'}`, "error");
            }
        } catch (error) {
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de conexión al guardar.", "error");
        }
    });
}

// ==========================================
// 3. MODAL DETALLE DE EVENTO / SINIESTRO
// ==========================================
function abrirModalDetalleEvento(fcEvent) {
    const props = fcEvent.extendedProps || {};
    const modal = document.getElementById('modalDetalleEvento');
    const tituloEl = document.getElementById('detalleEventoTitulo');
    const contenidoEl = document.getElementById('detalleEventoContenido');

    if (props.origen === 'siniestro') {
        tituloEl.replaceChildren();
        const iconoVehiculo = document.createElement('i');
        iconoVehiculo.setAttribute('data-lucide', 'car');
        iconoVehiculo.setAttribute('aria-hidden', 'true');
        tituloEl.append(iconoVehiculo, document.createTextNode(` ${fcEvent.title}`));
        window.refreshIcons?.(tituloEl);
        contenidoEl.innerHTML = `
            <div><strong>Tipo:</strong> <span style="background: rgba(52,152,219,0.15); color: #3498db; padding: 2px 8px; border-radius: 10px; font-weight: bold;">Siniestro</span></div>
            <div><strong>Fecha del Accidente:</strong> ${formatearFechaDDMMYYYY(props.fechaOcurrencia)}</div>
            <div><strong>Asegurado:</strong> ${props.nombreAsegurado || 'N/A'}</div>
            <div><strong>Estado:</strong> ${props.estado || 'N/A'}</div>
            <div><strong>Aseguradora:</strong> ${props.seguro || 'N/A'}</div>
            <div><strong>Ajustador:</strong> ${props.ajustador || 'N/A'}</div>
            <div><strong>Lugar:</strong> ${props.lugar || 'N/A'}</div>
        `;
    } else {
        tituloEl.innerText = props.tituloRaw || fcEvent.title;
        const fechaInicioTxt = fcEvent.start
            ? fcEvent.start.toLocaleString('es-MX', props.todoElDia ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' })
            : 'N/A';
        const fechaFinTxt = fcEvent.end
            ? fcEvent.end.toLocaleString('es-MX', props.todoElDia ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' })
            : '';

        const badgeUrgente = props.urgente
            ? '<span style="background: #e74c3c; color: white; padding: 2px 8px; border-radius: 10px; font-size: 0.8em; font-weight: bold;"><i data-lucide=siren aria-hidden=true></i> URGENTE</span>'
            : '';

        let ubicacionHtml = '';
        if (props.ubicacion) {
            const esLink = /^https?:\/\//i.test(props.ubicacion);
            ubicacionHtml = esLink
                ? `<div><strong><i data-lucide=map-pin aria-hidden=true></i> Enlace:</strong> <a href="${props.ubicacion}" target="_blank" style="color: var(--primary-color); word-break: break-all;">${props.ubicacion}</a></div>`
                : `<div><strong><i data-lucide=map-pin aria-hidden=true></i> Ubicación:</strong> ${props.ubicacion}</div>`;
        }

        let invitadosHtml = '';
        if (props.invitados && props.invitados.length > 0) {
            const nombres = props.invitados.map(inv => typeof inv === 'object' ? (inv.Nombre || inv.nombre || inv.UsuarioID) : inv);
            invitadosHtml = `
                <div>
                    <strong><i data-lucide=users aria-hidden=true></i> Invitados:</strong>
                    <div class="chips-container" style="margin-top: 6px;">
                        ${nombres.map(n => `<span class="guest-chip">${n}</span>`).join('')}
                    </div>
                </div>
            `;
        }

        let checkCompletadoHtml = '';
        if (props.tipo === 'Recordatorio' && props.eventoId) {
            checkCompletadoHtml = `
                <label style="display: flex; align-items: center; gap: 10px; padding: 10px 12px; background: var(--bg-color); border: 1px solid var(--border-color); border-radius: 8px; cursor: pointer; margin-top: 4px;">
                    <input type="checkbox" ${props.completado ? 'checked' : ''} onchange="marcarRecordatorioCompletado(${props.eventoId}, this.checked)" style="width: 18px; height: 18px; accent-color: #2ecc71;">
                    <strong>Marcar recordatorio como completado</strong>
                </label>
            `;
        }

        const esRecDetalle = props.tipo === 'Recordatorio';
        const badgeTipoHtml = esRecDetalle
            ? `<span style="background: rgba(245, 158, 11, 0.18); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.45); padding: 3px 10px; border-radius: 12px; font-weight: bold; font-size: 0.85em;"><i data-lucide=circle aria-hidden=true></i> Recordatorio</span>`
            : `<span style="background: rgba(37, 99, 235, 0.18); color: #3b82f6; border: 1px solid rgba(59, 130, 246, 0.45); padding: 3px 10px; border-radius: 12px; font-weight: bold; font-size: 0.85em;"><i data-lucide=circle aria-hidden=true></i> Evento • ${props.categoria}</span>`;
        const badgeVisibilidadHtml = props.esGlobal
            ? `<span style="background: rgba(46, 204, 113, 0.14); color: #2ecc71; border: 1px solid rgba(46, 204, 113, 0.35); padding: 3px 9px; border-radius: 12px; font-weight: 600; font-size: 0.8em;"><i data-lucide=globe aria-hidden=true></i> Global</span>`
            : `<span style="background: rgba(148, 163, 184, 0.15); color: var(--text-muted); border: 1px solid var(--border-color); padding: 3px 9px; border-radius: 12px; font-weight: 600; font-size: 0.8em;"><i data-lucide=lock aria-hidden=true></i> Solo para mí</span>`;

        contenidoEl.innerHTML = `
            <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
                ${badgeTipoHtml}
                ${badgeVisibilidadHtml}
                ${badgeUrgente}
            </div>
            <div><strong><i data-lucide=clock aria-hidden=true></i> Inicio:</strong> ${fechaInicioTxt}</div>
            ${fechaFinTxt ? `<div><strong><i data-lucide=flag aria-hidden=true></i> Termina:</strong> ${fechaFinTxt}</div>` : ''}
            ${props.repetir && props.repetir !== 'Nunca' ? `<div><strong><i data-lucide=repeat aria-hidden=true></i> Repetir:</strong> ${props.repetir}</div>` : ''}
            ${ubicacionHtml}
            ${props.notas ? `<div style="background: var(--bg-color); padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); white-space: pre-wrap;">${props.notas}</div>` : ''}
            ${invitadosHtml}
            ${checkCompletadoHtml}
        `;
        window.refreshIcons?.(contenidoEl);
    }

    if (modal) modal.style.display = 'flex';
}

function cerrarModalDetalleEvento() {
    const modal = document.getElementById('modalDetalleEvento');
    if (modal) modal.style.display = 'none';
}

async function marcarRecordatorioCompletado(eventoId, completado) {
    try {
        const res = await authFetch(`https://api.aspv.com.mx/api/calendario/${eventoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ completado })
        });
        if (res.ok) {
            mostrarToast(completado ? "<i data-lucide=check-circle-2 aria-hidden=true></i> Recordatorio completado." : "<i data-lucide=undo-2 aria-hidden=true></i> Recordatorio pendiente.", "success");
            if (window.calendarioASPV) window.calendarioASPV.refetchEvents();
        } else {
            mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> No se pudo actualizar el recordatorio.", "error");
        }
    } catch (error) {
        mostrarToast("<i data-lucide=circle-x aria-hidden=true></i> Error de conexión.", "error");
    }
}

// ==========================================
// 4. ACCESIBILIDAD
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
    if (window.calendarioASPV) {
        window.calendarioASPV.render();
    }
}

function cambiarTexto(tamano) {
    document.documentElement.setAttribute('data-text', tamano);
    localStorage.setItem('aspv_texto', tamano);
}

// ==========================================
// 5. PERFIL DE USUARIO (UNIVERSAL)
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

// ==========================================
// 6. SOCKET.IO: NOTIFICACIONES Y EVENTOS EN TIEMPO REAL
// ==========================================
function mostrarToast(mensaje, tipo = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    toast.innerHTML = `<span><i data-lucide=bell aria-hidden=true></i></span> <span>${mensaje}</span>`;
    container.appendChild(toast);
    window.refreshIcons?.(toast);
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 3500);
}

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

    socket.on('nuevoEventoCalendario', (data) => {
        if (window.calendarioASPV) {
            window.calendarioASPV.refetchEvents();
        }
        const titulo = data && (data.Titulo || data.titulo);
        if (titulo) {
            mostrarToast(`<i data-lucide=calendar aria-hidden=true></i> Nuevo evento en tu calendario: ${titulo}`, 'info');
            if (window.Notification && Notification.permission === 'granted') {
                new Notification('ASPV - Nuevo Evento en Calendario', { body: titulo });
            }
        }
    });
}
