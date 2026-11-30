// Panel independiente de la simulación en vivo.
(() => {
    const boton = document.getElementById('btnComparar');
    const mensaje = document.getElementById('estadoComparacion');
    const panel = document.getElementById('resultadosComparacion');
    const selector = document.getElementById('escenarioComparacion');
    const tabla = document.getElementById('tablaComparacion');
    const resumen = document.getElementById('resumenComparacion');
    const condiciones = document.getElementById('condicionesComparacion');
    let datos = null;

    const numero = (valor, decimales = 2) => Number(valor).toLocaleString('es-MX', {maximumFractionDigits: decimales});
    const porcentaje = valor => `${numero(valor)} %`;
    const color = valor => valor > 0 ? '#4ade80' : valor < 0 ? '#f87171' : 'var(--texto)';

    function mostrarEscenario() {
        const escenario = datos?.escenarios?.[selector.value];
        if (!escenario) return;
        const fijo = escenario.ciclo_fijo;
        const adaptativo = escenario.adaptativo;
        const mejoras = escenario.mejoras_porcentuales;
        const filas = [
            ['Vehículos que llegaron', 'vehiculos_llegaron', null, 0],
            ['Vehículos atendidos', 'vehiculos_atendidos', null, 0],
            ['Vehículos pendientes', 'vehiculos_pendientes', null, 0],
            ['Espera promedio (turnos)', 'tiempo_espera_promedio', mejoras.reduccion_espera, 2],
            ['Cola máxima (vehículos)', 'cola_maxima', mejoras.reduccion_cola_maxima, 0],
            ['Tiempo de ejecución (ms)', 'tiempo_ejecucion_ms', null, 4]
        ];
        tabla.replaceChildren();
        for (const [etiqueta, clave, mejora, decimales] of filas) {
            const tr = document.createElement('tr');
            for (const valor of [etiqueta, numero(fijo[clave], decimales), numero(adaptativo[clave], decimales), mejora === null ? '—' : porcentaje(mejora)]) {
                const td = document.createElement('td');
                td.textContent = valor;
                tr.append(td);
            }
            if (mejora !== null) tr.lastElementChild.style.color = color(mejora);
            tabla.append(tr);
        }
    }

    function mostrarResultados() {
        const c = datos.condiciones;
        condiciones.textContent = `${c.turnos_por_simulacion} turnos · ${c.repeticiones} repeticiones por algoritmo y escenario · capacidad de ${c.capacidad_por_turno} vehículos por turno · ciclo fijo de ${c.duracion_ciclo_fijo} turnos · adaptativo entre ${c.tiempo_minimo_adaptativo} y ${c.tiempo_maximo_adaptativo} turnos`;
        resumen.replaceChildren();
        for (const nombre of ['bajo', 'medio', 'alto']) {
            const mejora = datos.escenarios[nombre].mejoras_porcentuales.reduccion_espera;
            const tarjeta = document.createElement('article');
            tarjeta.className = 'dato';
            const titulo = document.createElement('span');
            titulo.textContent = `Reducción de espera · tráfico ${nombre}`;
            const valor = document.createElement('strong');
            valor.textContent = porcentaje(mejora);
            valor.style.color = color(mejora);
            tarjeta.append(titulo, valor);
            resumen.append(tarjeta);
        }
        mostrarEscenario();
        panel.hidden = false;
    }

    boton.addEventListener('click', async () => {
        boton.disabled = true;
        mensaje.textContent = 'Ejecutando los experimentos...';
        try {
            datos = await consultarAPI('/api/comparacion', 'GET');
            mostrarResultados();
            mensaje.textContent = 'Comparación completada. Selecciona un escenario para consultar sus resultados.';
        } catch (error) {
            panel.hidden = true;
            mensaje.textContent = `No se pudo ejecutar la comparación: ${error.message}. Verifica que la API esté actualizada.`;
            console.error(error);
        } finally {
            boton.disabled = false;
        }
    });
    selector.addEventListener('change', mostrarEscenario);
})();
