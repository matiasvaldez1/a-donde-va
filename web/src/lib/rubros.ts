export type Planilla = "funcion" | "economica";
export interface Rubro {
  id: string;
  nombre: string;
  corto: string;
  ayuda: string;
  planilla: Planilla;
  conceptos: string[];
  /** Variable de color. Un rubro conserva su color en todas las provincias y pantallas. */
  color: string;
  partes?: { id: string; nombre: string }[];
}
export interface Grupo {
  id: string;
  titulo: string;
  corto: string;
  verbo: string;
  rubros: Rubro[];
}

const hacer = (planilla: Planilla) => (id: string, corto: string, nombre: string, color: number, ayuda: string, partes?: [string, string][]): Rubro => ({
  id, corto, nombre, ayuda, planilla,
  color: color ? `var(--r${color})` : "var(--r-otros)",
  conceptos: partes?.map((p) => p[0]) ?? [id],
  partes: partes?.map(([i, n]) => ({ id: i, nombre: n })),
});
const f = hacer("funcion");
const e = hacer("economica");

export const TOTAL_GASTO = f("total", "Todo", "Gasto total", 0, "Todo lo que gastó el gobierno provincial en el año.");
export const TOTAL_INGRESOS = e("ingresos_totales", "Todo", "Ingresos totales", 0, "Todo lo que recaudó o recibió en el año.");

// Cada grupo reparte su total completo: las partes suman $100.
// El orden es el de los colores, que está validado para daltonismo entre vecinos.
export const GRUPOS: Grupo[] = [
  {
    id: "destino", titulo: "A qué va", corto: "A qué va", verbo: "gasta",
    rubros: [
      f("educacion_cultura", "Educación", "Educación y cultura", 1, "Escuelas, docentes, universidades provinciales y cultura."),
      f("seguridad_social", "Jubilaciones", "Jubilaciones y pensiones", 2, "Cajas previsionales de la provincia. Pesan poco o nada donde la caja pasó a la Nación."),
      f("salud", "Salud", "Salud", 3, "Hospitales, centros de salud y programas sanitarios."),
      f("ciudad", "Vivienda y agua", "Vivienda, agua y servicios urbanos", 4, "Fuera de CABA, buena parte de estos servicios está a cargo de los municipios, que acá no se cuentan.",
        [["vivienda_urbanismo", "Vivienda y urbanismo"], ["agua_alcantarillado", "Agua y cloacas"], ["otros_servicios_urbanos", "Otros servicios urbanos"]]),
      f("asistencia_social", "Asistencia social", "Asistencia social", 5, "Programas sociales, alimentarios y de niñez."),
      f("servicios_economicos", "Rutas y economía", "Rutas, energía y economía", 6, "Rutas, transporte, energía, producción y turismo."),
      f("administracion", "Administración", "Gobierno y Justicia", 7, "Gobierno, Legislatura y Justicia. Puede incluir plata que se pasa a los municipios, así que no mide burocracia."),
      f("seguridad", "Seguridad", "Seguridad", 8, "Policía provincial, servicio penitenciario y afines."),
      f("otros_gastos", "Otros", "Deuda y otros", 0, "Intereses de la deuda, trabajo, y ciencia y técnica.",
        [["deuda_publica", "Intereses de la deuda"], ["trabajo", "Trabajo"], ["ciencia_tecnica", "Ciencia y técnica"]]),
    ],
  },
  {
    id: "uso", titulo: "Cómo se usa", corto: "Cómo se usa", verbo: "gasta",
    rubros: [
      e("personal", "Sueldos", "Sueldos", 1, "Personal de la provincia, incluidos docentes, policías y salud."),
      e("prestaciones_seguridad_social", "Jubilaciones", "Jubilaciones y pensiones", 2, "Pagos de las cajas previsionales provinciales."),
      e("bienes_y_servicios", "Compras", "Compras y servicios", 3, "Insumos, contratos y servicios.", [["servicios", "Servicios"], ["bienes_consumo", "Insumos"]]),
      e("a_privado", "A privados", "Transferencias a personas y privados", 4, "Subsidios, ayudas a personas y escuelas de gestión privada.",
        [["transferencias_corrientes_privado", "Para gastos corrientes"], ["transferencias_capital_privado", "Para obras"]]),
      e("a_publico", "A otros organismos", "Transferencias a otros organismos públicos", 5, "Puede incluir a los municipios. La fuente no lo desagrega.",
        [["transferencias_corrientes_publico", "Para gastos corrientes"], ["transferencias_capital_publico", "Para obras"]]),
      e("inversion_real_directa", "Obras", "Obras y equipamiento", 6, "Inversión que ejecuta la provincia. No incluye las obras que pagan los municipios."),
      e("intereses_y_rentas", "Intereses", "Intereses de la deuda", 7, "Intereses y otras rentas pagadas. No incluye la devolución del capital."),
      e("otros_usos", "Otros", "Otros usos", 0, "Préstamos, aportes a empresas y pagos al exterior.",
        [["inversion_financiera", "Inversión financiera"], ["transferencias_corrientes_externo", "Al exterior, corrientes"], ["transferencias_capital_externo", "Al exterior, para obras"]]),
    ],
  },
  {
    id: "ingresos", titulo: "De dónde sale", corto: "De dónde sale", verbo: "recibe",
    rubros: [
      e("tributarios_provinciales", "Impuestos propios", "Impuestos propios", 1, "Ingresos Brutos, inmobiliario, patentes y sellos."),
      e("tributarios_nacionales", "Impuestos nacionales", "Impuestos nacionales", 2, "Coparticipación y otros impuestos que recauda la Nación y reparte."),
      e("contribuciones_seguridad_social", "Aportes jubilatorios", "Aportes jubilatorios", 3, "Aportes y contribuciones a la caja provincial."),
      e("regalias", "Regalías", "Regalías", 4, "Pagos por petróleo, gas, minería y energía."),
      e("transferencias_recibidas", "Transferencias", "Transferencias recibidas", 5, "Envíos por fuera de los impuestos que se reparten.",
        [["transferencias_corrientes_recibidas", "Para gastos corrientes"], ["transferencias_capital_recibidas", "Para obras"]]),
      e("rentas_cobradas", "Rentas", "Rentas financieras", 6, "Intereses y dividendos cobrados."),
      e("otros_ingresos", "Otros", "Otros ingresos", 0, "Tasas, multas, ventas y recursos de capital.",
        [["otros_no_tributarios", "Tasas, multas y otros"], ["venta_bienes_servicios", "Ventas"], ["recursos_propios_capital", "Venta de activos"], ["disminucion_inversion_financiera", "Recupero de préstamos"]]),
    ],
  },
];

export const totalDe = (g: Grupo) => (g.id === "ingresos" ? TOTAL_INGRESOS : TOTAL_GASTO);
export const RUBROS = [TOTAL_GASTO, TOTAL_INGRESOS, ...GRUPOS.flatMap((g) => g.rubros)];
/** Rubros más sus partes: todo lo que necesita el navegador. */
export const SERIES = [
  ...RUBROS.map((r) => ({ id: r.id, planilla: r.planilla, conceptos: r.conceptos })),
  ...RUBROS.flatMap((r) => (r.partes ?? []).map((p) => ({ id: p.id, planilla: r.planilla, conceptos: [p.id] }))),
];
