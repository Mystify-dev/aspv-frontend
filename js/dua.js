(() => {
    'use strict';

    const embeddedMode = new URLSearchParams(location.search).get('embed') === '1';
    if (embeddedMode) document.body.classList.add('dua-embedded');
    const API = 'https://api.aspv.com.mx/api';
    const USER_ID = localStorage.getItem('aspv_id') || '';
    const USER_NAME = localStorage.getItem('aspv_nombre') || '';
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
    const today = () => {
        const now = new Date();
        return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    };
    const todayISO = () => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    };
    const formatDate = raw => {
        const value = String(raw ?? '').trim();
        const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
        return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
    };
    const firstValue = (record, ...keys) => {
        for (const key of keys) {
            const value = record?.[key];
            if (value !== undefined && value !== null && String(value).trim()) return String(value);
        }
        return '';
    };
    const field = (key, label, options = {}) => ({ key, label, ...options });
    const VEHICLE_FIELDS = [
        field('fechaOcurrido', 'Fecha ocurrido'), field('horaOcurrido', 'Hora ocurrido'),
        field('fechaAtencion', 'Fecha de atención'), field('ciudad', 'Ciudad'),
        field('coloniaCruce', 'Colonia / crucero'), field('compania', 'Nombre de compañía'),
        field('numeroPoliza', 'No. de póliza'), field('numeroSiniestro', 'No. de siniestro'),
        field('numeroReporte', 'No. de reporte'), field('vigenciaDe', 'Vigencia de'),
        field('vigenciaA', 'Vigencia a'), field('cobertura', 'Cobertura'),
        field('cobranza', 'Cobranza', { options: ['Pagada', 'No pagada'] }),
        field('tipoPoliza', 'Tipo de póliza', { options: ['Póliza', 'Carta Cobertura'] }),
        field('causa', 'Causa'), field('asegurado', 'Asegurado — nombre'),
        field('telefonoAsegurado', 'Asegurado — teléfono', { type: 'tel' }),
        field('conductorNombre', 'Conductor — nombre'), field('conductorApellidos', 'Conductor — apellidos'),
        field('conductorEdad', 'Conductor — edad', { type: 'number' }),
        field('conductorSexo', 'Conductor — sexo', { options: ['Femenino', 'Masculino', 'Otro'] }),
        field('conductorDomicilio', 'Conductor — domicilio', { multiline: true }),
        field('conductorTelefono', 'Conductor — teléfono', { type: 'tel' }),
        field('conductorCorreo', 'Conductor — correo', { type: 'email' }),
        field('licenciaNumero', 'Licencia — número'), field('licenciaEntidad', 'Licencia — entidad'),
        field('licenciaTipo', 'Licencia — tipo'), field('licenciaValidaHasta', 'Licencia — válida hasta'),
        field('vehiculoMarca', 'Vehículo — marca'), field('vehiculoTipo', 'Vehículo — tipo'),
        field('vehiculoModelo', 'Vehículo — modelo'), field('vehiculoColor', 'Vehículo — color'),
        field('vehiculoPlacas', 'Vehículo — placas'), field('vehiculoClase', 'Vehículo — clase'),
        field('vehiculoVin', 'Vehículo — serie / VIN'), field('tipoVehiculo', 'Tipo de vehículo'),
        field('usoVehiculo', 'Uso del vehículo'),
        field('tipoRiesgo', 'Tipo de riesgo / circunstancia', { multiline: true }),
        field('narracion', 'Breve narración del accidente', { multiline: true }),
        field('horaArribo', 'Hora de arribo del ajustador'), field('horaTermino', 'Hora de término del ajustador'),
        field('danosApreciables', 'Descripción de daños apreciables', { multiline: true }),
        field('danosPreexistentes', 'Complementario de daños preexistentes', { multiline: true }),
        field('puntoChoque', 'Punto de choque', { options: ['Frontal', 'Posterior', 'Lateral izquierdo', 'Lateral derecho', 'Esquina delantera', 'Esquina trasera', 'Varios', 'Otro'] })
    ];
    const CIRCUMSTANCES = [
        'Circulaba en línea recta', 'Estaba estacionado', 'Iniciaba marcha',
        'Se incorporaba a la circulación', 'Daba vuelta a la derecha', 'Daba vuelta a la izquierda',
        'Retorno / vuelta en U', 'Rebasaba', 'Cambiaba de carril', 'Retrocedía',
        'Detenido / frenando', 'Salía de cochera o estacionamiento', 'Invadió carril', 'Otro'
    ];
    const PEOPLE_FIELDS = [
        ['nombre', 'Nombre'], ['apellidos', 'Apellidos'], ['edad', 'Edad', 'number'],
        ['sexo', 'Sexo', ['Femenino', 'Masculino', 'Otro']], ['telefono', 'Teléfono', 'tel'],
        ['correo', 'Correo electrónico', 'email'], ['paseMedico', 'Pase médico', ['Sí', 'No']],
        ['lesiones', 'Posibles lesiones', 'textarea'], ['requiereNarracion', 'Requiere narración del accidente', ['Sí', 'No']]
    ];
    const ESTIMATES = [
        { key: 'danosMateriales', label: 'Daños Materiales' },
        { key: 'equipoEspecial', label: 'Equipo Especial y/o' },
        { key: 'roboTotal', label: 'Robo total' },
        { key: 'rcBienes', label: 'Responsabilidad Civil Bienes' },
        { key: 'rcPersonas', label: 'Responsabilidad Civil Personas', count: true },
        { key: 'gastosMedicos', label: 'Gastos Médicos Ocupantes', count: true },
        { key: 'gastosLegales', label: 'Gastos Legales' },
        { key: 'accidentesPersonales', label: 'Accidentes Personales de Conductor y Ocupantes', count: true },
        { key: 'rcViajero', label: 'R.C. Viajero', count: true },
        { key: 'cristales', label: 'Cristales' }, { key: 'otro', label: 'Otro (Especificar)' }
    ];
    const SIGNERS = [
        { key: 'conductorA', label: 'Conductor A' }, { key: 'conductorB', label: 'Conductor B' },
        { key: 'responsable', label: 'Responsable' }, { key: 'ajustador', label: 'Ajustador' }
    ];
    const STEPS = ['Vehículo A', 'Vehículo B', 'Circunstancias', 'Involucrados', 'Informe', 'Firmas'];
    const REPORT_DEFAULTS = {
        entregamosRecibimos: '', volanteAdmision: '', orden: '', deducible: '', solicitoGrua: '',
        vehiculoCorralon: '', recuperacion: '', solicitoAmbulancia: '', solicitoAbogado: '',
        folio: '', informeAutoridad: '', abogadoAsignado: '', numeroActa: '', numeroReporte: '',
        supervisionCampo: '', supervisorAsignado: '', ajusteTerminado: '', pendiente: '', conclusion: '',
        otroEspecificar: ''
    };
    const emptyPerson = () => ({ nombre: '', apellidos: '', edad: '', sexo: '', telefono: '', correo: '', paseMedico: '', lesiones: '', requiereNarracion: '' });
    const emptyVehicle = () => Object.fromEntries(VEHICLE_FIELDS.map(item => [item.key, '']));
    const defaults = () => ({
        vehicles: { A: emptyVehicle(), B: emptyVehicle() },
        circumstances: { A: [], B: [] }, responsible: '', orderType: '', pendingOpinion: false,
        adjusterName: USER_NAME, adjusterKey: USER_ID,
        involved: { A: [emptyPerson(), emptyPerson(), emptyPerson()], B: [emptyPerson(), emptyPerson(), emptyPerson()] },
        report: { ...REPORT_DEFAULTS },
        estimates: ESTIMATES.map(item => ({ ...item, aplica: '', importe: '', numero: '' })),
        signatures: { conductorA: [], conductorB: [], responsable: [], ajustador: [] }
    });
    const state = { expedientes: [], id: '', folio: '', step: 0, data: defaults(), saveTimer: null, signatureIndex: null, signatureModalStrokes: {}, signatureCanvas: null, loaded: false, pendingFlush: false };
    const listRoot = $('#dua-list-view');
    const formRoot = $('#dua-form-view');

    function toast(message, type = '') {
        const node = $('#dua-toast');
        node.textContent = message;
        node.className = `dua-toast visible ${type}`;
        clearTimeout(toast.timer);
        toast.timer = setTimeout(() => node.classList.remove('visible'), 3200);
    }

    async function authFetch(path, options = {}) {
        const response = await fetch(`${API}${path}`, {
            ...options,
            headers: { ...(options.headers || {}), Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
        });
        if (response.status === 401) {
            localStorage.clear();
            window.location.href = 'login.html';
            throw new Error('La sesión expiró. Vuelve a iniciar sesión.');
        }
        return response;
    }

    function draftKey(id = state.id) { return `aspv_dua_draft_${id}`; }
    function flushDraftToParent() {
        clearTimeout(state.saveTimer);
        if (state.signatureIndex !== null && state.signatureCanvas) {
            try {
                const signer = SIGNERS[state.signatureIndex];
                const strokes = state.signatureCanvas.getStrokes();
                if (signer && signatureHasData(strokes)) state.data.signatures[signer.key] = strokes;
            } catch {}
        }
        if (state.id) {
            try { localStorage.setItem(draftKey(), JSON.stringify(state.data)); } catch {}
        }
        window.parent.postMessage({ type: 'dua:draft-flushed' }, location.origin);
    }
    if (embeddedMode) {
        window.addEventListener('message', event => {
            if (event.source !== window.parent || event.origin !== location.origin || event.data?.type !== 'dua:flush-draft') return;
            if (state.id && !state.loaded) {
                state.pendingFlush = true;
                return;
            }
            flushDraftToParent();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') window.parent.postMessage({ type: 'dua:request-close' }, location.origin);
        });
    }
    function isActive(item) {
        return !['concluido', 'finalizado', 'cancelado', 'cerrado'].includes(
            firstValue(item, 'Estado', 'estado').toLocaleLowerCase('es-MX')
        );
    }
    function expedienteId(item) { return firstValue(item, 'AjusteID', 'ajusteId', 'expedienteId', 'id'); }

    async function loadExpedientes() {
        if (!window.duaCanWork) return;
        listRoot.innerHTML = `<div class="dua-shell"><div class="dua-heading"><div><h1>DUA Digital</h1><p>Selecciona un expediente activo para completar la declaración.</p></div></div><div class="dua-card">Cargando expedientes…</div></div>`;
        try {
            const response = await authFetch('/lista-expedientes');
            if (!response.ok) throw new Error(`No se pudo cargar la lista (${response.status}).`);
            const body = await response.json();
            const list = Array.isArray(body) ? body : (body.expedientes || body.datos || []);
            const mine = list.filter(item => isActive(item) &&
                (!USER_ID || String(item.AjustadorID ?? item.ajustadorId ?? item.ajustador_id ?? '') === String(USER_ID)));
            state.expedientes = mine;
            renderList();
        } catch (error) {
            listRoot.innerHTML = `<div class="dua-shell"><div class="dua-heading"><div><h1>DUA Digital</h1><p>Consulta y completa declaraciones de accidente.</p></div></div><div class="dua-card"><div class="dua-alert">${esc(error.message || 'No se pudieron cargar los expedientes.')}</div><button class="dua-button" id="dua-retry">Reintentar</button></div></div>`;
            $('#dua-retry')?.addEventListener('click', loadExpedientes);
        }
    }

    function renderList() {
        const rows = state.expedientes.map(item => {
            const id = expedienteId(item);
            const folio = firstValue(item, 'FolioAseguradora', 'folioAseguradora', 'folio');
            const fecha = formatDate(firstValue(item, 'FechaOcurrencia', 'fechaOcurrencia', 'fecha_ocurrencia'));
            const asegurado = firstValue(item, 'nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado') || 'Asegurado no especificado';
            const details = [firstValue(item, 'Seguro', 'seguro'), fecha, firstValue(item, 'Lugar', 'lugar')].filter(Boolean).join(' · ');
            return `<button type="button" class="dua-expediente" data-open-id="${esc(id)}">
                <span class="dua-exp-icon"><i data-lucide=car-front aria-hidden=true></i></span>
                <span class="dua-exp-main"><strong>${esc(folio || `Expediente #${id}`)}</strong><span class="dua-exp-detail">${esc(asegurado)}</span><span class="dua-exp-detail">${esc(details || 'Datos del siniestro')}</span></span>
                <span class="dua-exp-status">${esc(firstValue(item, 'Estado', 'estado') || 'Activo')}</span>
            </button>`;
        }).join('');
        listRoot.innerHTML = `<div class="dua-shell">
            <div class="dua-heading"><div><h1>DUA Digital</h1><p>Completa la Declaración Universal del Accidente y genera el formato oficial.</p></div></div>
            <section class="dua-card dua-quick-card"><div><h2>¿No encuentras el expediente?</h2><p>Registra un siniestro y empieza su declaración en el mismo flujo.</p></div><button class="dua-button" type="button" id="dua-create"><i data-lucide=plus aria-hidden=true></i> Nuevo expediente rápido</button></section>
            <div class="dua-list-title"><h2>Expedientes activos</h2><span class="dua-count">${state.expedientes.length}</span></div>
            <section class="dua-expediente-list">${rows || `<div class="dua-card dua-empty"><h3>No hay expedientes activos</h3><p>Los expedientes activos asignados a tu usuario aparecerán aquí.</p></div>`}</section>
        </div>`;
        window.refreshIcons?.(listRoot);
        $('#dua-create')?.addEventListener('click', openQuickCreate);
        $$('[data-open-id]', listRoot).forEach(button => button.addEventListener('click', () => {
            const item = state.expedientes.find(exp => expedienteId(exp) === button.dataset.openId);
            if (item) openForm(item);
        }));
    }

    function openQuickCreate() {
        const root = $('#dua-dialog-root');
        root.innerHTML = `<div class="dua-signature-modal"><form class="dua-dialog dua-quick-form" id="dua-quick-form">
            <h2 class="wide">Nuevo expediente rápido</h2>
            <label>Folio del siniestro *<input name="folio" required autocomplete="off"></label>
            <label>Fecha del accidente *<input name="fecha" type="date" required value="${todayISO()}"></label>
            <label>Nombre del asegurado<input name="asegurado" autocomplete="name"></label>
            <label>Aseguradora<input name="seguro"></label>
            <label>Ciudad / lugar<input name="lugar"></label>
            <label>Tipo de cobertura<select name="cobertura"><option>Local</option><option>Carretero / Foráneo</option></select></label>
            <label>Tipo de siniestro<select name="tipo"><option>Colisión</option><option>Daños</option><option>No Localizado</option><option>Cancelado</option></select></label>
            <label>Kilometraje (km)<input name="km" type="number" min="0"></label>
            <label class="wide">Relatoría<textarea name="relatoria" rows="3"></textarea></label>
            <label class="wide"><span><input name="complementario" type="checkbox"> Siniestro complementario (2.ª atención / corralón)</span></label>
            <div class="dua-modal-actions wide"><button class="dua-button secondary" type="button" id="dua-cancel-quick">Cancelar</button><button class="dua-button" type="submit">Crear y continuar</button></div>
        </form></div>`;
        $('#dua-cancel-quick').addEventListener('click', () => { root.replaceChildren(); });
        $('#dua-quick-form').addEventListener('submit', async event => {
            event.preventDefault();
            const form = event.currentTarget;
            const button = $('button[type="submit"]', form);
            button.disabled = true;
            const values = new FormData(form);
            const payload = {
                AjustadorID: USER_ID,
                FolioAseguradora: String(values.get('folio') || '').trim().toUpperCase(),
                FechaOcurrencia: values.get('fecha'),
                nombre_asegurado: String(values.get('asegurado') || '').trim().toUpperCase(),
                Seguro: String(values.get('seguro') || '').trim().toUpperCase(),
                Lugar: String(values.get('lugar') || '').trim().toUpperCase(),
                TipoCobertura: values.get('cobertura'),
                TipoSiniestro: values.get('tipo'),
                Kilometros: values.get('km'),
                Relatoria: String(values.get('relatoria') || '').trim().toUpperCase(),
                esComplementario: values.get('complementario') === 'on',
                remitente: USER_NAME
            };
            try {
                const response = await authFetch('/ajustes', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
                });
                const result = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(result.mensaje || result.error || `No se pudo crear el expediente (${response.status}).`);
                $('#dua-dialog-root').replaceChildren();
                const created = { AjusteID: result.ajusteId, AjustadorID: USER_ID, FolioAseguradora: payload.FolioAseguradora, FechaOcurrencia: payload.FechaOcurrencia, Lugar: payload.Lugar, Seguro: payload.Seguro, nombre_asegurado: payload.nombre_asegurado, AjustadorNombre: USER_NAME };
                state.expedientes.unshift(created);
                openForm(created);
                toast('Expediente creado. Ya puedes completar la DUA.', 'success');
            } catch (error) {
                toast(error.message || 'No se pudo crear el expediente.', 'error');
                button.disabled = false;
            }
        });
    }

    function valueFromRecord(record, ...keys) { return firstValue(record, ...keys); }
    function mapExistingVehicle(record) {
        const aliases = {
            fechaOcurrido: ['FechaOcurrencia', 'fechaOcurrencia', 'FechaSiniestro'],
            horaOcurrido: ['HoraOcurrencia', 'horaOcurrencia', 'HoraSiniestro', 'horaSiniestro'],
            ciudad: ['Ciudad', 'ciudad', 'Lugar', 'lugar'], coloniaCruce: ['Colonia', 'colonia', 'Crucero', 'crucero'],
            compania: ['Seguro', 'seguro', 'Aseguradora', 'aseguradora'], numeroPoliza: ['NumeroPoliza', 'numeroPoliza', 'Poliza', 'poliza'],
            numeroSiniestro: ['NumeroSiniestro', 'numeroSiniestro', 'FolioAseguradora', 'folioAseguradora'],
            numeroReporte: ['NumeroReporte', 'numeroReporte'], cobertura: ['TipoCobertura', 'tipoCobertura', 'Cobertura', 'cobertura'],
            causa: ['TipoSiniestro', 'tipoSiniestro', 'Causa', 'causa'], asegurado: ['nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado', 'Asegurado'],
            conductorNombre: ['ConductorNombre', 'conductorNombre'], conductorApellidos: ['ConductorApellidos', 'conductorApellidos'],
            conductorTelefono: ['ConductorTelefono', 'conductorTelefono', 'TelefonoConductor'],
            vehiculoMarca: ['Marca', 'marca', 'VehiculoMarca', 'vehiculoMarca'], vehiculoModelo: ['Modelo', 'modelo', 'VehiculoModelo', 'vehiculoModelo'],
            vehiculoColor: ['Color', 'color', 'VehiculoColor', 'vehiculoColor'], vehiculoPlacas: ['Placas', 'placas', 'VehiculoPlacas', 'vehiculoPlacas'],
            vehiculoVin: ['Serie', 'serie', 'VIN', 'vin', 'NumeroSerie'], narracion: ['Relatoria', 'relatoria', 'RelatoriaAjustador', 'Narracion']
        };
        const mapped = {};
        VEHICLE_FIELDS.forEach(item => {
            const value = valueFromRecord(record, ...(aliases[item.key] || [item.key]));
            mapped[item.key] = item.key === 'fechaOcurrido' ? formatDate(value) : value;
        });
        return mapped;
    }

    function mergeData(base, saved) {
        const result = defaults();
        Object.assign(result, base || {}, saved || {});
        for (const vehicle of ['A', 'B']) {
            result.vehicles[vehicle] = { ...defaults().vehicles[vehicle], ...(base?.vehicles?.[vehicle] || {}), ...(saved?.vehicles?.[vehicle] || {}) };
            result.circumstances[vehicle] = saved?.circumstances?.[vehicle] || base?.circumstances?.[vehicle] || [];
            result.involved[vehicle] = Array.from({ length: 3 }, (_, index) => ({
                ...emptyPerson(), ...(base?.involved?.[vehicle]?.[index] || {}), ...(saved?.involved?.[vehicle]?.[index] || {})
            }));
        }
        result.report = { ...REPORT_DEFAULTS, ...(base?.report || {}), ...(saved?.report || {}) };
        result.estimates = ESTIMATES.map(meta => ({
            ...meta, ...(base?.estimates?.find(item => item.key === meta.key) || {}),
            ...(saved?.estimates?.find(item => item.key === meta.key) || {})
        }));
        result.signatures = { ...defaults().signatures, ...(base?.signatures || {}), ...(saved?.signatures || {}) };
        return result;
    }

    async function openForm(item) {
        state.id = expedienteId(item);
        state.loaded = false;
        state.pendingFlush = false;
        state.folio = firstValue(item, 'FolioAseguradora', 'folioAseguradora', 'folio');
        const formUrl = new URL(window.location.href);
        formUrl.search = new URLSearchParams({
            id: state.id,
            folio: state.folio,
            fecha: firstValue(item, 'FechaOcurrencia', 'fechaOcurrencia'),
            ciudad: firstValue(item, 'Lugar', 'lugar'),
            compania: firstValue(item, 'Seguro', 'seguro'),
            asegurado: firstValue(item, 'nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado'),
            ajustador: firstValue(item, 'AjustadorNombre', 'ajustadorNombre') || USER_NAME
        }).toString();
        history.replaceState(null, '', formUrl);
        state.step = 0;
        listRoot.hidden = true;
        formRoot.hidden = false;
        formRoot.innerHTML = `<div class="dua-shell"><div class="dua-card">Preparando el formulario…</div></div>`;
        let base = defaults();
        base.vehicles.A = {
            ...base.vehicles.A, folio: state.folio,
            fechaOcurrido: formatDate(firstValue(item, 'FechaOcurrencia', 'fechaOcurrencia')),
            fechaAtencion: today(),
            ciudad: firstValue(item, 'Lugar', 'lugar'), compania: firstValue(item, 'Seguro', 'seguro'),
            asegurado: firstValue(item, 'nombre_asegurado', 'NombreAsegurado', 'nombreAsegurado')
        };
        base.adjusterName = firstValue(item, 'AjustadorNombre', 'ajustadorNombre') || USER_NAME;
        base.adjusterKey = firstValue(item, 'AjustadorID', 'ajustadorId') || USER_ID;
        try {
            const response = await authFetch(`/ajustes/${encodeURIComponent(state.id)}`);
            if (response.ok) {
                const body = await response.json();
                const record = body.ajuste || body.datos || body;
                const mapped = mapExistingVehicle(record.vehiculoA || record.VehiculoA || record);
                mapped.folio = mapped.folio || firstValue(record, 'folioAseguradora', 'FolioAseguradora') || state.folio;
                base = mergeData(base, {
                    vehicles: { A: mapped },
                    adjusterName: firstValue(record, 'ajustadorNombre', 'AjustadorNombre') || base.adjusterName,
                    adjusterKey: firstValue(record, 'AjustadorID', 'ajustadorId') || base.adjusterKey
                });
                state.folio = mapped.folio || state.folio;
            } else if (response.status !== 404) {
                console.warn('No se pudo precargar el ajuste; se conservan los datos de la lista.');
            }
        } catch (error) {
            console.warn('La precarga del ajuste no está disponible; se conserva el borrador local.', error);
        }
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(draftKey()) || 'null'); } catch { /* borrador corrupto */ }
        state.data = mergeData(base, saved);
        state.folio = state.data.vehicles.A.folio || state.folio;
        state.loaded = true;
        renderForm();
        if (state.pendingFlush) flushDraftToParent();
    }

    function inputField(label, key, value, options = {}) {
        const wide = options.wide || options.multiline;
        const attr = `data-vehicle-field="${esc(key)}"`;
        let control;
        if (options.options) {
            control = `<div class="dua-option-group">${options.options.map(option => `<button type="button" class="dua-option ${value === option ? 'selected' : ''}" data-choice="vehicle" data-key="${esc(key)}" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div>`;
        } else if (options.multiline) {
            control = `<textarea ${attr} rows="3" placeholder="${esc(options.placeholder || '')}">${esc(value)}</textarea>`;
        } else {
            control = `<input ${attr} type="${options.type || 'text'}" value="${esc(value)}" placeholder="${options.date ? 'DD/MM/YYYY' : ''}" ${options.type === 'number' ? 'min="0"' : ''}>`;
        }
        return `<div class="dua-field ${wide ? 'wide' : ''}"><label>${esc(label)}</label>${control}</div>`;
    }

    function choiceField(label, value, options, path, wide = false) {
        return `<div class="dua-field ${wide ? 'wide' : ''}"><label>${esc(label)}</label><div class="dua-option-group">${options.map(option => `<button type="button" class="dua-option ${value === option ? 'selected' : ''}" data-choice="path" data-path="${esc(path)}" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div></div>`;
    }

    function textPathField(label, value, path, { multiline = false, type = 'text', wide = false } = {}) {
        const input = multiline
            ? `<textarea data-path="${esc(path)}" rows="3">${esc(value || '')}</textarea>`
            : `<input data-path="${esc(path)}" type="${type}" value="${esc(value || '')}" ${type === 'number' ? 'min="0"' : ''}>`;
        return `<div class="dua-field ${wide || multiline ? 'wide' : ''}"><label>${esc(label)}</label>${input}</div>`;
    }

    function vehicleStep(vehicle) {
        const data = state.data.vehicles[vehicle];
        const fields = VEHICLE_FIELDS.map(item => inputField(item.label, item.key, data[item.key] || '', {
            options: item.options, multiline: item.multiline, type: item.type,
            wide: item.multiline, date: item.key.includes('fecha') || item.key === 'licenciaValidaHasta'
        })).join('');
        return `${vehicle === 'A' ? `<h2 class="dua-section-title">Datos del siniestro y póliza</h2><div class="dua-fields">${inputField('Folio general', 'folio', state.folio, {})}</div>` : ''}
            <div class="dua-fields">${fields}</div>`;
    }

    function circumstancesStep() {
        const rows = CIRCUMSTANCES.map(item => `<tr><td>${esc(item)}</td>${['A', 'B'].map(vehicle => `<td><input type="checkbox" aria-label="${esc(item)} vehículo ${vehicle}" data-circumstance="${esc(item)}" data-vehicle="${vehicle}" ${state.data.circumstances[vehicle].includes(item) ? 'checked' : ''}></td>`).join('')}</tr>`).join('');
        return `<h2 class="dua-section-title">Maniobras del vehículo A y B</h2><p class="dua-exp-detail">Marca todas las circunstancias que describan el accidente.</p>
            <div style="overflow:auto"><table class="dua-check-table"><thead><tr><th>Circunstancia</th><th>A</th><th>B</th></tr></thead><tbody>${rows}</tbody></table></div>
            <h2 class="dua-section-title">Determinación</h2><div class="dua-fields">
            ${choiceField('Responsable', state.data.responsible, ['Vehículo A', 'Vehículo B', 'Compartida', 'Por determinar'], 'responsible')}
            ${choiceField('Tipo de orden', state.data.orderType, ['SIPAC', 'Tradicional'], 'orderType')}
            ${choiceField('En espera de dictamen', state.data.pendingOpinion ? 'Sí' : 'No', ['Sí', 'No'], 'pendingOpinion')}
            ${textPathField('Nombre del ajustador', state.data.adjusterName, 'adjusterName')}
            ${textPathField('Clave del ajustador', state.data.adjusterKey, 'adjusterKey')}</div>`;
    }

    function involvedStep() {
        return ['A', 'B'].map(vehicle => `<h2 class="dua-section-title">Vehículo ${vehicle}</h2>${state.data.involved[vehicle].map((person, index) => `
            <section class="dua-person-card"><h3>Involucrado ${index + 1}</h3><div class="dua-fields">
            ${PEOPLE_FIELDS.filter(([key]) => key !== 'requiereNarracion' || index > 0).map(([key, label, type]) => {
                const path = `involved.${vehicle}.${index}.${key}`;
                if (Array.isArray(type)) return choiceField(label, person[key], type, path);
                return textPathField(label, person[key], path, { type: type === 'textarea' ? 'text' : type, multiline: type === 'textarea' });
            }).join('')}</div></section>`).join('')}`).join('');
    }

    function reportStep() {
        const report = state.data.report;
        const estimates = state.data.estimates.map(item => {
            const meta = ESTIMATES.find(entry => entry.key === item.key);
            return `<section class="dua-estimate-card"><h3>${esc(item.label)}</h3><div class="dua-fields">
            ${item.key === 'otro' ? textPathField('Especificar', report.otroEspecificar, 'report.otroEspecificar') : ''}
            ${choiceField('¿Aplica?', item.aplica, ['Sí', 'No'], `estimate.${item.key}.aplica`)}
            ${meta.count ? textPathField('No.', item.numero, `estimate.${item.key}.numero`, { type: 'number' }) : ''}
            ${textPathField('Importe estimado ($)', item.importe, `estimate.${item.key}.importe`, { type: 'number' })}</div></section>`;
        }).join('');
        return `<h2 class="dua-section-title">Informe</h2><div class="dua-fields">
            ${choiceField('Entregamos / Recibimos', report.entregamosRecibimos, ['Entregamos', 'Recibimos'], 'report.entregamosRecibimos')}
            ${choiceField('ODA', report.volanteAdmision, ['Sí', 'No'], 'report.volanteAdmision')}
            ${choiceField('Orden tradicional / SIPAC', report.orden, ['Tradicional', 'SIPAC'], 'report.orden')}
            ${choiceField('Aplicó deducible', report.deducible, ['DM', 'RC', 'DM y RC', 'No aplica'], 'report.deducible')}
            ${choiceField('Solicitó grúa', report.solicitoGrua, ['Sí', 'No'], 'report.solicitoGrua')}
            ${choiceField('Vehículo en corralón', report.vehiculoCorralon, ['Sí', 'No'], 'report.vehiculoCorralon')}
            ${textPathField('Recuperación y/o', report.recuperacion, 'report.recuperacion')}
            ${choiceField('Solicitó ambulancia', report.solicitoAmbulancia, ['Sí', 'No'], 'report.solicitoAmbulancia')}
            ${choiceField('Solicitó abogado', report.solicitoAbogado, ['Sí', 'No'], 'report.solicitoAbogado')}
            ${textPathField('Folio', report.folio, 'report.folio')}
            ${textPathField('Informe de autoridad (MP, Juez Cívico, patrulla, etc.)', report.informeAutoridad, 'report.informeAutoridad', { multiline: true })}
            ${textPathField('Abogado asignado', report.abogadoAsignado, 'report.abogadoAsignado')}
            ${textPathField('Número de acta', report.numeroActa, 'report.numeroActa')}
            ${textPathField('Número de reporte', report.numeroReporte, 'report.numeroReporte')}</div>
            <h2 class="dua-section-title">Registro de estimaciones</h2><p class="dua-exp-detail">Marca si aplica e indica importe. Algunos conceptos incluyen contador.</p>${estimates}
            <h2 class="dua-section-title">Cierre</h2><div class="dua-fields">
            ${choiceField('Requirió supervisión de campo', report.supervisionCampo, ['Sí', 'No'], 'report.supervisionCampo')}
            ${textPathField('Supervisor asignado', report.supervisorAsignado, 'report.supervisorAsignado')}
            ${choiceField('Ajuste terminado', report.ajusteTerminado, ['Sí', 'No'], 'report.ajusteTerminado')}
            ${choiceField('Pendiente', report.pendiente, ['Sí', 'No'], 'report.pendiente')}
            ${textPathField('Conclusión del ajustador', report.conclusion, 'report.conclusion', { multiline: true })}</div>`;
    }

    function signatureHasData(strokes) { return Array.isArray(strokes) && strokes.some(stroke => Array.isArray(stroke) && stroke.length > 0); }
    function signatureSvg(strokes) {
        const paths = (strokes || []).map(points => {
            if (!points?.length) return '';
            const [first, ...rest] = points;
            const path = `M ${(first.x * 300).toFixed(1)} ${(first.y * 72).toFixed(1)} ${rest.map(point => `L ${(point.x * 300).toFixed(1)} ${(point.y * 72).toFixed(1)}`).join(' ')}`;
            return `<path d="${path}" fill="none" stroke="#0B1F3A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        }).join('');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="72" viewBox="0 0 300 72">${paths}</svg>`;
        return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
    }
    function signaturePreview(strokes) {
        return signatureHasData(strokes) ? `<img class="dua-signature-preview" alt="Firma capturada" src="${signatureSvg(strokes)}">` : `<div class="dua-signature-preview" style="display:grid;place-items:center;color:#64748b">Sin firma</div>`;
    }

    function signaturesStep() {
        return `<p class="dua-exp-detail">Las cuatro firmas se guardan en orden y se insertan como imágenes dentro del PDF.</p>
            <button type="button" class="dua-button dua-sign-sequence" id="dua-start-sequence"><i data-lucide=signature aria-hidden=true></i> Firmar uno por uno</button>
            ${SIGNERS.map((signer, index) => {
                const signed = signatureHasData(state.data.signatures[signer.key]);
                return `<section class="dua-signature-card"><div class="dua-signature-head"><h3>${esc(signer.label)}</h3><span>${signed ? '✓ Firma guardada' : 'Pendiente'}</span></div>
                ${signaturePreview(state.data.signatures[signer.key])}<div class="dua-signature-actions">
                <button class="dua-button" type="button" data-sign-index="${index}">${signed ? 'Volver a firmar' : 'Firmar'}</button>
                ${signed ? `<button class="dua-button secondary" type="button" data-clear-sign="${esc(signer.key)}">Borrar</button>` : ''}</div></section>`;
            }).join('')}
            <div class="dua-alert" id="dua-pdf-alert" hidden>Captura las firmas requeridas antes de generar la versión final.</div>
            <div class="dua-signature-actions"><button type="button" class="dua-button" id="dua-download-pdf"><i data-lucide=download aria-hidden=true></i> Generar, adjuntar y descargar PDF</button>
            <button type="button" class="dua-button secondary" id="dua-print-pdf"><i data-lucide=printer aria-hidden=true></i> Imprimir PDF</button>
            <button type="button" class="dua-button secondary" id="dua-attach-pdf"><i data-lucide=paperclip aria-hidden=true></i> Adjuntar DUA al expediente</button></div>`;
    }

    function setByPath(root, path, value) {
        const keys = path.split('.');
        let current = root;
        for (let index = 0; index < keys.length - 1; index++) current = current[keys[index]];
        current[keys[keys.length - 1]] = value;
    }
    function setValue(path, value) {
        if (path.startsWith('estimate.')) {
            const [, key, prop] = path.split('.');
            const estimate = state.data.estimates.find(item => item.key === key);
            if (estimate) estimate[prop] = value;
        } else setByPath(state.data, path, value);
        if (path === 'vehicles.A.folio') state.folio = value;
        queueSave();
    }
    function queueSave() {
        clearTimeout(state.saveTimer);
        state.saveTimer = setTimeout(() => {
            try { localStorage.setItem(draftKey(), JSON.stringify(state.data)); }
            catch { toast('No se pudo guardar el borrador local. Libera espacio en el navegador.', 'error'); }
            const label = $('#dua-save-status');
            if (label) label.textContent = 'Borrador guardado';
        }, 350);
        const label = $('#dua-save-status');
        if (label) label.textContent = 'Guardando…';
    }

    function renderForm() {
        const content = [
            vehicleStep('A'), vehicleStep('B'), circumstancesStep(), involvedStep(), reportStep(), signaturesStep()
        ][state.step];
        formRoot.innerHTML = `<div class="dua-shell">
            <div class="dua-form-top"><button class="dua-back" type="button" id="dua-back-list" aria-label="Volver a expedientes"><i data-lucide=arrow-left aria-hidden=true></i></button>
            <div class="dua-form-heading"><h1>DUA · ${esc(state.folio || `Expediente #${state.id}`)}</h1><p>Declaración Universal del Accidente</p></div></div>
            <nav class="dua-progress" aria-label="Pasos del formulario">${STEPS.map((title, index) => `<button type="button" class="dua-step-tab" data-step="${index}" ${state.step === index ? 'aria-current="step"' : ''}><span class="dua-step-number">${index + 1}</span><span>${esc(title)}</span></button>`).join('')}</nav>
            <section class="dua-card dua-step-panel"><div id="dua-step-content">${content}</div>
            <div class="dua-step-actions"><button type="button" class="dua-button secondary" id="dua-prev" ${state.step === 0 ? 'disabled' : ''}><i data-lucide=arrow-left aria-hidden=true></i> Anterior</button>
            <span class="dua-autosave" id="dua-save-status">Borrador local</span>
            ${state.step < 5 ? `<button type="button" class="dua-button" id="dua-next">Siguiente <i data-lucide=arrow-right aria-hidden=true></i></button>` : `<button type="button" class="dua-button secondary" id="dua-back-expedientes">Volver a expedientes</button>`}</div></section>
        </div>`;
        window.refreshIcons?.(formRoot);
        $('#dua-back-list').addEventListener('click', closeForm);
        $('#dua-back-expedientes')?.addEventListener('click', closeForm);
        $('#dua-prev').addEventListener('click', () => goStep(state.step - 1));
        $('#dua-next')?.addEventListener('click', () => goStep(state.step + 1));
        $$('[data-step]', formRoot).forEach(button => button.addEventListener('click', () => goStep(Number(button.dataset.step))));
        $('#dua-step-content').addEventListener('input', handleFormInput);
        $('#dua-step-content').addEventListener('change', handleFormInput);
        $('#dua-step-content').addEventListener('click', handleFormClick);
        $('#dua-start-sequence')?.addEventListener('click', startSignSequence);
        $$('[data-sign-index]').forEach(button => button.addEventListener('click', () => openSignature(Number(button.dataset.signIndex))));
        $$('[data-clear-sign]').forEach(button => button.addEventListener('click', () => {
            state.data.signatures[button.dataset.clearSign] = [];
            queueSave(); renderForm();
        }));
        $('#dua-download-pdf')?.addEventListener('click', () => buildPdf('download'));
        $('#dua-attach-pdf')?.addEventListener('click', () => buildPdf('attach'));
        $('#dua-print-pdf')?.addEventListener('click', printPdf);
    }

    function handleFormInput(event) {
        const target = event.target;
        if (target.matches('[data-circumstance]')) {
            const vehicle = target.dataset.vehicle;
            const circumstance = target.dataset.circumstance;
            const selected = state.data.circumstances[vehicle];
            state.data.circumstances[vehicle] = target.checked
                ? [...new Set([...selected, circumstance])]
                : selected.filter(item => item !== circumstance);
            queueSave();
            return;
        }
        if (target.matches('[data-vehicle-field]')) {
            let value = target.value;
            const key = target.dataset.vehicleField;
            if ((key === 'fechaOcurrido' || key === 'fechaAtencion' || key === 'licenciaValidaHasta') && /^\d{4}-\d{2}-\d{2}$/.test(value)) value = formatDate(value);
            const vehicle = state.step === 1 ? 'B' : 'A';
            state.data.vehicles[vehicle][key] = value;
            if (vehicle === 'A' && key === 'folio') state.folio = value;
            queueSave();
            return;
        }
        if (target.matches('[data-path]')) { setValue(target.dataset.path, target.value); }
    }
    function handleFormClick(event) {
        const button = event.target.closest('[data-choice]');
        if (!button) return;
        const { choice, path, key, value } = button.dataset;
        if (choice === 'vehicle') {
            const vehicle = state.step === 1 ? 'B' : 'A';
            state.data.vehicles[vehicle][key] = state.data.vehicles[vehicle][key] === value ? '' : value;
        } else if (path === 'pendingOpinion') {
            state.data.pendingOpinion = value === 'Sí';
        } else {
            const current = path.split('.').reduce((entry, part) => entry?.[part], state.data);
            setValue(path, current === value ? '' : value);
        }
        queueSave();
        renderForm();
    }
    function goStep(next) {
        state.step = Math.max(0, Math.min(5, next));
        renderForm();
        formRoot.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function closeForm() {
        clearTimeout(state.saveTimer);
        try { localStorage.setItem(draftKey(), JSON.stringify(state.data)); } catch {}
        formRoot.hidden = true;
        listRoot.hidden = false;
        state.id = '';
        const listUrl = new URL(window.location.href);
        listUrl.search = '';
        history.replaceState(null, '', listUrl);
        renderList();
    }

    function startSignSequence() {
        const pending = SIGNERS.findIndex(signer => !signatureHasData(state.data.signatures[signer.key]));
        openSignature(pending < 0 ? 0 : pending);
    }
    function openSignature(index) {
        state.signatureIndex = index;
        state.signatureModalStrokes = JSON.parse(JSON.stringify(state.data.signatures));
        const signer = SIGNERS[index];
        $('#dua-dialog-root').innerHTML = `<div class="dua-signature-modal" role="dialog" aria-modal="true" aria-labelledby="dua-sign-title"><section class="dua-signature-dialog">
            <h2 id="dua-sign-title">Firma ${index + 1} de ${SIGNERS.length} · ${esc(signer.label)}</h2>
            <p class="dua-exp-detail">Firma dentro del recuadro. Puedes usar mouse, lápiz o pantalla táctil.</p>
            <canvas class="dua-sign-canvas" id="dua-sign-canvas" aria-label="Área para dibujar firma"></canvas>
            <div class="dua-modal-actions"><button type="button" class="dua-button secondary" id="dua-sign-clear">Limpiar</button><button type="button" class="dua-button secondary" id="dua-sign-cancel">Cancelar</button><button type="button" class="dua-button" id="dua-sign-next">${index === SIGNERS.length - 1 ? 'Listo' : 'Siguiente'}</button></div>
            </section></div>`;
        state.signatureCanvas = setupSignatureCanvas($('#dua-sign-canvas'), state.signatureModalStrokes[signer.key] || []);
        $('#dua-sign-clear').addEventListener('click', () => state.signatureCanvas.clear());
        $('#dua-sign-cancel').addEventListener('click', () => $('#dua-dialog-root').replaceChildren());
        $('#dua-sign-next').addEventListener('click', saveSignatureAndAdvance);
    }
    function setupSignatureCanvas(canvas, existing) {
        const context = canvas.getContext('2d');
        let strokes = JSON.parse(JSON.stringify(existing || []));
        let active = null;
        function resize() {
            const bounds = canvas.getBoundingClientRect();
            const ratio = window.devicePixelRatio || 1;
            canvas.width = Math.max(1, Math.round(bounds.width * ratio));
            canvas.height = Math.max(1, Math.round(bounds.height * ratio));
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            draw();
        }
        function draw() {
            const bounds = canvas.getBoundingClientRect();
            context.clearRect(0, 0, bounds.width, bounds.height);
            context.strokeStyle = '#0B1F3A'; context.lineWidth = 2.7;
            context.lineCap = 'round'; context.lineJoin = 'round';
            [...strokes, ...(active ? [active] : [])].forEach(points => {
                if (!points.length) return;
                context.beginPath();
                points.forEach((point, index) => {
                    const x = point.x * bounds.width, y = point.y * bounds.height;
                    if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
                });
                if (points.length === 1) { context.lineTo(points[0].x * bounds.width + .2, points[0].y * bounds.height); }
                context.stroke();
            });
        }
        function position(event) {
            const rect = canvas.getBoundingClientRect();
            return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) };
        }
        canvas.addEventListener('pointerdown', event => {
            event.preventDefault(); canvas.setPointerCapture(event.pointerId);
            active = [position(event)]; draw();
        });
        canvas.addEventListener('pointermove', event => {
            if (!active) return; active.push(position(event)); draw();
        });
        const finish = () => { if (!active) return; strokes.push(active); active = null; draw(); };
        canvas.addEventListener('pointerup', finish);
        canvas.addEventListener('pointercancel', finish);
        requestAnimationFrame(resize);
        window.addEventListener('resize', resize, { once: true });
        return {
            clear() { strokes = []; active = null; draw(); },
            getStrokes() { return strokes; }
        };
    }
    function saveSignatureAndAdvance() {
        const index = state.signatureIndex;
        const signer = SIGNERS[index];
        const strokes = state.signatureCanvas.getStrokes();
        if (!signatureHasData(strokes)) { toast('Dibuja la firma para poder continuar.', 'error'); return; }
        state.data.signatures[signer.key] = strokes;
        queueSave();
        const next = index + 1;
        if (next >= SIGNERS.length) {
            $('#dua-dialog-root').replaceChildren();
            renderForm();
            return;
        }
        openSignature(next);
    }

    function safeText(value) { return esc(value || '—'); }
    function pdfVehicleTable(vehicle, includeFolio = false) {
        const items = VEHICLE_FIELDS.filter(item => includeFolio || item.key !== 'folio');
        const rows = items.map(item => {
            const value = vehicle[item.key] || '';
            const shown = item.options?.includes(value) ? `☒ ${safeText(value)}` : safeText(value);
            return `<tr><th>${esc(item.label)}</th><td>${shown}</td></tr>`;
        }).join('');
        return `<table>${rows}</table>`;
    }
    function makePdfHtml() {
        const data = state.data;
        const circumstanceRows = CIRCUMSTANCES.map(item => `<tr><td>${esc(item)}</td><td class="check">${data.circumstances.A.includes(item) ? '☒' : '☐'}</td><td class="check">${data.circumstances.B.includes(item) ? '☒' : '☐'}</td></tr>`).join('');
        const peopleRows = ['A', 'B'].flatMap(vehicle => data.involved[vehicle].map((person, index) =>
            `<tr><td>${vehicle}${index + 1}</td><td>${safeText(`${person.nombre} ${person.apellidos}`.trim())}</td><td>${safeText(person.edad)}</td><td>${safeText(person.sexo)}</td><td>${safeText(person.telefono)}</td><td>${safeText(person.correo)}</td><td>${person.paseMedico ? `☒ ${esc(person.paseMedico)}` : '—'}</td><td>${safeText(person.lesiones)}</td><td>${index > 0 && person.requiereNarracion ? `☒ ${esc(person.requiereNarracion)}` : '—'}</td></tr>`
        )).join('');
        const estimateRows = data.estimates.map(item => {
            const meta = ESTIMATES.find(entry => entry.key === item.key);
            return `<tr><td>${esc(item.label)}</td><td class="check">${item.aplica === 'Sí' ? '☒' : '☐'}</td><td>${item.importe ? `$${esc(item.importe)}` : '—'}</td><td>${meta?.count ? safeText(item.numero) : ''}</td><td>${item.key === 'otro' ? safeText(data.report.otroEspecificar) : ''}</td></tr>`;
        }).join('');
        const reportRows = [
            ['Entregamos / Recibimos', data.report.entregamosRecibimos], ['ODA', data.report.volanteAdmision],
            ['Orden Tradicional / SIPAC', data.report.orden], ['Aplicó deducible (DM / RC)', data.report.deducible],
            ['Solicitó grúa', data.report.solicitoGrua], ['Vehículo en corralón', data.report.vehiculoCorralon],
            ['Recuperación y/o', data.report.recuperacion], ['Solicitó ambulancia', data.report.solicitoAmbulancia],
            ['Solicitó abogado', data.report.solicitoAbogado], ['Folio', data.report.folio],
            ['Autoridad que tomó conocimiento', data.report.informeAutoridad], ['Abogado asignado', data.report.abogadoAsignado],
            ['Número de acta', data.report.numeroActa], ['Número de reporte', data.report.numeroReporte],
            ['Supervisión de campo', data.report.supervisionCampo], ['Supervisor asignado', data.report.supervisorAsignado],
            ['Ajuste terminado', data.report.ajusteTerminado], ['Pendiente', data.report.pendiente],
            ['Conclusión del ajustador', data.report.conclusion]
        ].map(([label, value]) => `<tr><th>${esc(label)}</th><td>${value === 'Sí' || value === 'No' ? `☒ ${esc(value)}` : safeText(value)}</td></tr>`).join('');
        const signatureRows = SIGNERS.map(({ key, label }) => {
            const img = signatureHasData(data.signatures[key]) ? `<img src="${signatureSvg(data.signatures[key])}">` : '<div class="empty-sign"></div>';
            return `<div class="sig"><div>${esc(label)}</div>${img}<small>Firma</small></div>`;
        }).join('');
        const vehicleA = { ...data.vehicles.A, folio: state.folio || data.vehicles.A.folio };
        return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
        *{box-sizing:border-box}html,body{margin:0;padding:0;font:8px Arial,sans-serif;color:#111827}
        .pdf-page{width:1122px;height:794px;padding:16px;overflow:hidden;background:#fff;page-break-after:always}
        .pdf-page:last-child{page-break-after:auto}.title{height:42px;border-bottom:2px solid #12356e;display:flex;justify-content:space-between}
        h1{font-size:17px;margin:0;color:#12356e}h2{font-size:10px;margin:0 0 5px;padding:5px;background:#e8eef8;color:#12356e;text-transform:uppercase}
        .muted{color:#475569}.vehicle-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding-top:8px}
        table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 6px}th,td{border:1px solid #94a3b8;padding:2px 3px;vertical-align:top;overflow-wrap:anywhere}
        th{width:34%;background:#f1f5f9;text-align:left}td{min-height:12px}
        .page2{display:grid;grid-template-columns:1.04fr 1.16fr;gap:10px;padding-top:8px}
        .page2 table th{width:auto}.page2 .report th{width:39%}.check{text-align:center;width:22px;font-size:9px}
        .people th{background:#e8eef8}.people td,.people th{font-size:6.4px;padding:2px}.people td:nth-child(2){width:17%}
        .estimate td,.estimate th{padding:2px}.sig-row{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:5px}
        .sig{height:71px;border:1px solid #94a3b8;text-align:center;padding:3px}.sig img{display:block;width:100%;height:43px;object-fit:contain;border-bottom:1px solid #94a3b8}
        .empty-sign{height:43px;border-bottom:1px solid #94a3b8}.sig small{font-size:5px;color:#475569}
        .circumstances th:first-child{width:auto}.circumstances th{width:24px}.folio{font-size:9px;font-weight:bold}
        .vehicle-note{font-size:7px;margin:0 0 4px;color:#475569}
        </style></head><body>
        <section class="pdf-page"><div class="title"><div><h1>DUA DIGITAL · DECLARACIÓN UNIVERSAL DEL ACCIDENTE</h1><div class="muted">ASPV · Formato de atención de siniestro</div></div><div class="folio">Folio: ${safeText(state.folio)}</div></div>
        <div class="vehicle-grid"><div><h2>Vehículo A</h2><p class="vehicle-note">Datos de póliza, asegurado, conductor, unidad y atención</p>${pdfVehicleTable(vehicleA, true)}</div>
        <div><h2>Vehículo B</h2><p class="vehicle-note">Datos de póliza, asegurado, conductor, unidad y atención</p>${pdfVehicleTable(data.vehicles.B)}</div></div></section>
        <section class="pdf-page"><div class="title"><div><h1>DUA DIGITAL · CIRCUNSTANCIAS, INFORME Y FIRMAS</h1><div class="muted">Folio: ${safeText(state.folio)} · Ajustador: ${safeText(data.adjusterName || USER_NAME)} · Clave: ${safeText(data.adjusterKey || '—')}</div></div><div class="folio">Página 2 de 2</div></div>
        <div class="page2"><div><h2>Circunstancias</h2><table class="circumstances"><tr><th>Maniobra / circunstancia</th><th>A</th><th>B</th></tr>${circumstanceRows}</table>
        <table><tr><th>Responsable</th><td>${safeText(data.responsible)}</td><th>Tipo de orden</th><td>${safeText(data.orderType)}</td></tr><tr><th>En espera de dictamen</th><td>${data.pendingOpinion ? '☒ Sí' : '☐ No'}</td><th>Ajustador</th><td>${safeText(data.adjusterName || USER_NAME)} / ${safeText(data.adjusterKey)}</td></tr></table>
        <h2>Informe y cierre</h2><table class="report">${reportRows}</table></div>
        <div><h2>Involucrados (hasta 3 por vehículo)</h2><table class="people"><tr><th>Veh.</th><th>Nombre</th><th>Edad</th><th>Sexo</th><th>Teléfono</th><th>Correo</th><th>Pase</th><th>Lesiones</th><th>Narr.</th></tr>${peopleRows}</table>
        <h2>Registro de estimaciones</h2><table class="estimate"><tr><th>Concepto</th><th>Aplica</th><th>Importe</th><th>No.</th><th>Especifique</th></tr>${estimateRows}</table>
        <h2>Firmas</h2><div class="sig-row">${signatureRows}</div></div></div></section></body></html>`;
    }

    async function renderPdfBlob() {
        if (!window.jspdf?.jsPDF || !window.html2canvas) throw new Error('No se cargaron las herramientas PDF. Revisa tu conexión a internet e inténtalo de nuevo.');
        const root = document.createElement('div');
        root.id = 'dua-pdf-print-root';
        root.style.cssText = 'position:fixed;left:-12000px;top:0;width:1122px;z-index:-1;background:#fff;';
        root.innerHTML = makePdfHtml();
        document.body.appendChild(root);
        try {
            await document.fonts?.ready;
            const pages = $$('.pdf-page', root);
            const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
            for (let index = 0; index < pages.length; index++) {
                const canvas = await window.html2canvas(pages[index], { scale: 1.5, backgroundColor: '#ffffff', useCORS: true });
                if (index > 0) pdf.addPage('a4', 'landscape');
                pdf.addImage(canvas.toDataURL('image/jpeg', .94), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
            }
            return pdf.output('blob');
        } finally {
            root.remove();
        }
    }
    function pdfFilename() {
        return `DUA_${state.folio || state.id}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');
    }
    async function buildPdf(action) {
        const button = action === 'attach' ? $('#dua-attach-pdf') : $('#dua-download-pdf');
        const original = button.innerHTML;
        button.disabled = true; button.textContent = 'Preparando PDF…';
        try {
            const blob = await renderPdfBlob();
            if (!state.id) throw new Error('Selecciona un expediente para adjuntar el DUA Digital.');

            const formData = new FormData();
            formData.append('expedienteId', String(state.id));
            formData.append('tipoDocumento', 'DOA');
            formData.append('noAplica', 'false');
            formData.append('reemplazar', 'true');
            formData.append('dispositivoCliente', 'ASPV Web · DUA Digital');
            formData.append('archivo', new File([blob], pdfFilename(), { type: 'application/pdf' }));
            const response = await authFetch('/documentos', { method: 'POST', body: formData });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || result.exito === false) throw new Error(result.mensaje || result.error || `No se pudo adjuntar el PDF (${response.status}).`);

            if (embeddedMode) {
                window.parent.postMessage(
                    { type: 'dua:document-attached', ajusteId: String(state.id) },
                    location.origin
                );
            }
            if (action === 'attach') {
                toast('DUA adjunta al expediente.', 'success');
                return;
            }

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url; link.download = pdfFilename(); link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            toast('PDF DUA adjunto al expediente y descargado.', 'success');
        } catch (error) { toast(error.message || 'No se pudo generar el PDF.', 'error'); }
        finally { button.disabled = false; button.innerHTML = original; window.refreshIcons?.(button); }
    }
    function printPdf() {
        const printWindow = window.open('', '_blank');
        if (!printWindow) { toast('Permite las ventanas emergentes para imprimir la DUA.', 'error'); return; }
        printWindow.document.open();
        printWindow.document.write(makePdfHtml().replace('</head>', '<style>@page{size:A4 landscape;margin:0}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.pdf-page{width:297mm;height:210mm;padding:4mm}</style></head>'));
        printWindow.document.close();
        printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
    }

    if (window.duaCanWork) {
        const params = new URLSearchParams(location.search);
        const id = params.get('id');
        if (id) {
            const item = {
                AjusteID: id, FolioAseguradora: params.get('folio') || '',
                FechaOcurrencia: params.get('fecha') || '', Lugar: params.get('ciudad') || '',
                Seguro: params.get('compania') || '', nombre_asegurado: params.get('asegurado') || '',
                AjustadorNombre: params.get('ajustador') || ''
            };
            openForm(item);
        } else loadExpedientes();
    }
})();
