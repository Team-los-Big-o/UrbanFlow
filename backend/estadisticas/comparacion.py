from collections import deque
from time import perf_counter

from backend.simulacion.vehiculos import agregar_vehiculos, avanzar_vehiculos
from backend.simulacion.tiempos import actualizar_tiempos_espera
from backend.simulacion.controlador import actualizar_semaforo

DIRECCIONES = ['norte', 'sur', 'este', 'oeste']
DURACION_SIMULACION = 36
REPETICIONES = 10


def generar_escenarios():
    escenarios = {'bajo': [1, 0, 0, 0], 'medio': [1, 1, 0, 0], 'alto': [1, 1, 1, 0]}
    return {
        nombre: [
            {direccion: patron[(turno + indice) % len(patron)]
             for indice, direccion in enumerate(DIRECCIONES)}
            for turno in range(DURACION_SIMULACION)
        ]
        for nombre, patron in escenarios.items()
    }


def simular_algoritmo(nombre, llegadas, capacidad=3, duracion_fija=3, minimo=2, maximo=5):
    colas = {d: 0 for d in DIRECCIONES}
    tiempos = {d: 0 for d in DIRECCIONES}
    llegadas_por_direccion = {d: deque() for d in DIRECCIONES}
    direccion_actual = None
    tiempo_verde = 0
    vehiculos_llegaron = vehiculos_atendidos = suma_esperas = cola_maxima = 0
    inicio = perf_counter()

    for turno, nuevas_llegadas in enumerate(llegadas, start=1):
        agregar_vehiculos(colas, nuevas_llegadas)
        for direccion, cantidad in nuevas_llegadas.items():
            vehiculos_llegaron += cantidad
            llegadas_por_direccion[direccion].extend([turno] * cantidad)

        if nombre == 'fijo':
            fase = ((turno - 1) // duracion_fija) % len(DIRECCIONES)
            direccion_nueva = DIRECCIONES[fase]
        else:
            direccion_nueva = actualizar_semaforo(
                colas, direccion_actual, tiempo_verde, tiempos, minimo, maximo
            )

        if direccion_nueva != direccion_actual:
            direccion_actual = direccion_nueva
            tiempo_verde = 1
        else:
            tiempo_verde += 1

        atendidos = (avanzar_vehiculos(colas, direccion_actual, capacidad)
                     if direccion_actual in DIRECCIONES else 0)
        vehiculos_atendidos += atendidos
        for _ in range(atendidos):
            suma_esperas += turno - llegadas_por_direccion[direccion_actual].popleft()

        actualizar_tiempos_espera(tiempos, direccion_actual, colas)
        cola_maxima = max(cola_maxima, sum(colas.values()))

    # Espera observada hasta el último turno, también para vehículos pendientes.
    # No se estima la espera que acumularían después del experimento.
    for direccion in DIRECCIONES:
        for turno_llegada in llegadas_por_direccion[direccion]:
            suma_esperas += len(llegadas) - turno_llegada

    tiempo_ejecucion = (perf_counter() - inicio) * 1000
    espera_promedio = suma_esperas / vehiculos_llegaron if vehiculos_llegaron else 0
    return {
        'algoritmo': nombre, 'turnos': len(llegadas),
        'vehiculos_llegaron': vehiculos_llegaron,
        'vehiculos_atendidos': vehiculos_atendidos,
        'vehiculos_pendientes': sum(colas.values()),
        'tiempo_espera_promedio': round(espera_promedio, 2),
        'cola_maxima': cola_maxima,
        'tiempo_ejecucion_ms': round(tiempo_ejecucion, 4)
    }


def promediar_resultados(resultados):
    campos = ['vehiculos_llegaron', 'vehiculos_atendidos', 'vehiculos_pendientes',
              'tiempo_espera_promedio', 'cola_maxima', 'tiempo_ejecucion_ms']
    promedio = {campo: round(sum(r[campo] for r in resultados) / len(resultados), 4)
                for campo in campos}
    promedio['turnos'] = resultados[0]['turnos']
    return promedio


def comparar_escenario(nombre, llegadas):
    fijos, adaptativos = [], []
    for _ in range(REPETICIONES):
        fijos.append(simular_algoritmo('fijo', llegadas))
        adaptativos.append(simular_algoritmo('adaptativo', llegadas))
    fijo = promediar_resultados(fijos)
    adaptativo = promediar_resultados(adaptativos)

    def reduccion(campo):
        base = fijo[campo]
        return round((base - adaptativo[campo]) / base * 100, 2) if base else 0

    return {
        'escenario': nombre, 'repeticiones': REPETICIONES,
        'ciclo_fijo': fijo, 'adaptativo': adaptativo,
        'mejoras_porcentuales': {
            'reduccion_espera': reduccion('tiempo_espera_promedio'),
            'reduccion_cola_maxima': reduccion('cola_maxima')
        }
    }


def comparar_algoritmos():
    escenarios = generar_escenarios()
    return {
        'condiciones': {
            'turnos_por_simulacion': DURACION_SIMULACION,
            'repeticiones': REPETICIONES, 'capacidad_por_turno': 3,
            'duracion_ciclo_fijo': 3, 'tiempo_minimo_adaptativo': 2,
            'tiempo_maximo_adaptativo': 5, 'orden_ciclo_fijo': DIRECCIONES,
            'intersecciones_por_simulacion': 1,
            'entradas_deterministas': True
        },
        'escenarios': {nombre: comparar_escenario(nombre, llegadas)
                       for nombre, llegadas in escenarios.items()}
    }
