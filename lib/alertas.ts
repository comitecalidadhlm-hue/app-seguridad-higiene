
export type CategoriaAlerta =
  | "documentacion"
  | "inspecciones"
  | "actividades"
  | "capacitaciones"
  | "mediciones_ambientales"
  | "acciones_correctivas"
  | "renovaciones_contractuales";

export type EstadoAlerta =
  | "informativa"
  | "preventiva"
  | "prioritaria"
  | "vencida"
  | "resuelta"
  | "sin_fecha"
  | "deshabilitada";

export type ReglaAlerta = {
  categoria: CategoriaAlerta;
  dias_preventiva: number;
  dias_prioritaria: number;
  habilitada: boolean;
  mostrar_dashboard: boolean;
};

export type ResultadoAlerta = {
  estado: EstadoAlerta;
  etiqueta: string;
  color: string;
  fondo: string;
  diasRestantes: number | null;
  mostrarDashboard: boolean;
};

export const REGLAS_PREDETERMINADAS:
  Record<CategoriaAlerta, ReglaAlerta> = {

  documentacion: crearRegla(
    "documentacion", 30, 7
  ),

  inspecciones: crearRegla(
    "inspecciones", 7, 2
  ),

  actividades: crearRegla(
    "actividades", 3, 1
  ),

  capacitaciones: crearRegla(
    "capacitaciones", 15, 3
  ),

  mediciones_ambientales: crearRegla(
    "mediciones_ambientales", 30, 7
  ),

  acciones_correctivas: crearRegla(
    "acciones_correctivas", 7, 2
  ),

  renovaciones_contractuales: crearRegla(
    "renovaciones_contractuales", 30, 7
  ),
};

function crearRegla(
  categoria: CategoriaAlerta,
  preventiva: number,
  prioritaria: number
): ReglaAlerta {
  return {
    categoria,
    dias_preventiva: preventiva,
    dias_prioritaria: prioritaria,
    habilitada: true,
    mostrar_dashboard: true,
  };
}

export function obtenerRegla(
  categoria: CategoriaAlerta,
  reglas: ReglaAlerta[]
): ReglaAlerta {
  return (
    reglas.find(
      (regla) =>
        regla.categoria === categoria
    ) ||
    REGLAS_PREDETERMINADAS[categoria]
  );
}

export function obtenerFechaActual(
  zonaHoraria =
    "America/Argentina/Buenos_Aires"
): string {
  const partes = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: zonaHoraria,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const obtener = (tipo: string) =>
    partes.find(
      (parte) => parte.type === tipo
    )?.value || "";

  return `${obtener("year")}-${obtener("month")}-${obtener("day")}`;
}

function convertirDia(
  fecha: string
): number | null {
  const coincidencia = fecha.match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (!coincidencia) return null;

  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);

  const valor = Date.UTC(
    anio,
    mes - 1,
    dia
  );

  const comprobacion = new Date(valor);

  if (
    comprobacion.getUTCFullYear() !== anio ||
    comprobacion.getUTCMonth() !== mes - 1 ||
    comprobacion.getUTCDate() !== dia
  ) {
    return null;
  }

  return valor;
}

export function calcularDiasRestantes(
  fecha: string | null | undefined,
  hoy = obtenerFechaActual()
): number | null {

  if (!fecha) return null;

  const inicio = convertirDia(
    hoy.substring(0, 10)
  );

  const vencimiento = convertirDia(
    fecha.substring(0, 10)
  );

  if (
    inicio === null ||
    vencimiento === null
  ) {
    return null;
  }

  return Math.round(
    (vencimiento - inicio) / 86400000
  );
}

const ESTILOS: Record<
  EstadoAlerta,
  {
    etiqueta: string;
    color: string;
    fondo: string;
  }
> = {
  informativa: {
    etiqueta: "En plazo",
    color: "#475569",
    fondo: "#f1f5f9",
  },

  preventiva: {
    etiqueta: "Preventiva",
    color: "#1d4ed8",
    fondo: "#eff6ff",
  },

  prioritaria: {
    etiqueta: "Prioritaria",
    color: "#92400e",
    fondo: "#fffbeb",
  },

  vencida: {
    etiqueta: "Vencida",
    color: "#b91c1c",
    fondo: "#fef2f2",
  },

  resuelta: {
    etiqueta: "Resuelta",
    color: "#166534",
    fondo: "#f0fdf4",
  },

  sin_fecha: {
    etiqueta: "Sin vencimiento",
    color: "#64748b",
    fondo: "#f8fafc",
  },

  deshabilitada: {
    etiqueta: "Sin aviso",
    color: "#64748b",
    fondo: "#f8fafc",
  },
};

export function clasificarAlerta({
  categoria,
  fecha,
  resuelta = false,
  reglas = [],
  hoy = obtenerFechaActual(),
}: {
  categoria: CategoriaAlerta;
  fecha: string | null | undefined;
  resuelta?: boolean;
  reglas?: ReglaAlerta[];
  hoy?: string;
}): ResultadoAlerta {

  const regla = obtenerRegla(
    categoria,
    reglas
  );

  const dias = calcularDiasRestantes(
    fecha,
    hoy
  );

  let estado: EstadoAlerta;

  if (resuelta) {
    estado = "resuelta";

  } else if (dias === null) {
    estado = "sin_fecha";

  } else if (dias < 0) {
    estado = "vencida";

  } else if (!regla.habilitada) {
    estado = "deshabilitada";

  } else if (
    dias <= regla.dias_prioritaria
  ) {
    estado = "prioritaria";

  } else if (
    dias <= regla.dias_preventiva
  ) {
    estado = "preventiva";

  } else {
    estado = "informativa";
  }

  const requiereAtencion =
    estado === "preventiva" ||
    estado === "prioritaria" ||
    estado === "vencida";

  return {
    estado,
    ...ESTILOS[estado],

    diasRestantes: dias,

    mostrarDashboard:
      requiereAtencion &&
      regla.habilitada &&
      regla.mostrar_dashboard,
  };
}

export function describirVencimiento(
  dias: number | null
): string {

  if (dias === null) {
    return "Sin fecha válida";
  }

  if (dias === 0) {
    return "Vence hoy";
  }

  if (dias === 1) {
    return "Vence mañana";
  }

  if (dias === -1) {
    return "Venció ayer";
  }

  if (dias < 0) {
    return `Venció hace ${Math.abs(dias)} días`;
  }

  return `Vence en ${dias} días`;
}

export function prioridadAlerta(
  estado: EstadoAlerta
): number {

  switch (estado) {
    case "vencida":
      return 1;

    case "prioritaria":
      return 2;

    case "preventiva":
      return 3;

    case "informativa":
      return 4;

    case "deshabilitada":
      return 5;

    case "sin_fecha":
      return 6;

    case "resuelta":
      return 7;
  }
}
