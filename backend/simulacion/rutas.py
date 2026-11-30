from collections import deque


def carriles_reducidos(red, nombre, direccion):
    cruce = red[nombre]
    interno = cruce.get('estado_semaforo', {}).get('incidente', {}).get(direccion, 0)
    registro = cruce.get('incidentes', {}).get(direccion, 0)

    def reduccion(valor):
        if isinstance(valor, dict):
            if not valor.get('activo', True):
                return 0
            valor = valor.get('carriles_reducidos', 0)
        return max(0, int(valor or 0))

    return max(reduccion(interno), reduccion(registro))


def tramo_disponible(red, origen, destino, direccion, capacidad=3):
    # La direccion representa el sentido de circulación. Un cierre total
    # en cualquiera de los extremos impide usar el tramo en ese sentido.
    return (carriles_reducidos(red, origen, direccion) < capacidad
            and carriles_reducidos(red, destino, direccion) < capacidad)


def buscar_ruta(red, origen, destino, capacidad=3):
    if origen not in red or destino not in red:
        return {'error': 'Intersección inexistente'}
    if origen == destino:
        return {'ruta': [origen], 'pasos': 0}

    movimientos = {'norte': (-1, 0), 'sur': (1, 0),
                   'este': (0, 1), 'oeste': (0, -1)}
    cola = deque([origen])
    visitados = {origen}
    anteriores = {}

    while cola:
        actual = cola.popleft()
        fila, columna = int(actual[1]), int(actual[2])
        for direccion, (df, dc) in movimientos.items():
            vecino = f'I{fila + df}{columna + dc}'
            if vecino not in red or vecino in visitados:
                continue
            if not tramo_disponible(red, actual, vecino, direccion, capacidad):
                continue
            visitados.add(vecino)
            anteriores[vecino] = actual
            if vecino == destino:
                ruta = [destino]
                while ruta[-1] != origen:
                    ruta.append(anteriores[ruta[-1]])
                ruta.reverse()
                return {'ruta': ruta, 'pasos': len(ruta) - 1}
            cola.append(vecino)
    return {'ruta': None, 'mensaje': 'No existe una ruta disponible'}
