export type Planilla = "funcion" | "economica";
export interface Rubro {
  id: string;
  nombre: string;
  ayuda: string;
  planilla: Planilla;
  conceptos: string[];
}
export interface Grupo {
  id: string;
  titulo: string;
  corto: string;
  unidad: string;
  rubros: Rubro[];
}

const r = (planilla: Planilla) => (id: string, nombre: string, ayuda: string, conceptos = [id]): Rubro => ({
  id, nombre, ayuda, planilla, conceptos,
});
const f = r("funcion");
const e = r("economica");

export const TOTAL_GASTO = f("total", "Gasto total", "Todo lo que gastó el gobierno provincial en el año.");
export const TOTAL_INGRESOS = e("ingresos_totales", "Ingresos totales", "Todo lo que recaudó o recibió en el año.");

// Cada grupo reparte su total completo: las partes suman $100
export const GRUPOS: Grupo[] = [
  {
    id: "destino",
    titulo: "¿En qué se gasta?",
    corto: "Destino del gasto",
    unidad: "gastados",
    rubros: [
      f("educacion_cultura", "Educación y cultura", "Escuelas, docentes, universidades provinciales y cultura."),
      f("salud", "Salud", "Hospitales, centros de salud y programas sanitarios."),
      f("seguridad", "Seguridad", "Policía provincial, servicio penitenciario y afines."),
      f("seguridad_social", "Jubilaciones y pensiones", "Cajas previsionales provinciales. Es cero donde la caja pasó a la Nación."),
      f("administracion", "Administración gubernamental", "Gobierno, Legislatura y Justicia. Puede incluir plata que se pasa a los municipios, así que no mide burocracia."),
      f("servicios_economicos", "Servicios económicos", "Rutas, transporte, energía, producción y turismo."),
      f("asistencia_social", "Asistencia social", "Programas sociales, alimentarios y de niñez."),
      f("vivienda_urbanismo", "Vivienda y urbanismo", "Construcción de viviendas y obras urbanas de la provincia."),
      f("otros_servicios_urbanos", "Otros servicios urbanos", "Limpieza, alumbrado y similares. Fuera de CABA suelen estar a cargo de los municipios, que acá no se cuentan."),
      f("agua_alcantarillado", "Agua y cloacas", "Redes de agua potable y saneamiento."),
      f("deuda_publica", "Intereses de la deuda", "Intereses y gastos de la deuda. No incluye la devolución del capital."),
      f("trabajo", "Trabajo", "Políticas de empleo y relaciones laborales."),
      f("ciencia_tecnica", "Ciencia y técnica", "Investigación y desarrollo."),
    ],
  },
  {
    id: "uso",
    titulo: "¿En qué forma se gasta?",
    corto: "Forma del gasto",
    unidad: "gastados",
    rubros: [
      e("personal", "Sueldos", "Personal de la administración provincial, incluidos docentes, policías y salud."),
      e("bienes_y_servicios", "Compras y servicios", "Insumos, contratos y servicios.", ["bienes_consumo", "servicios"]),
      e("prestaciones_seguridad_social", "Jubilaciones y pensiones", "Pagos de las cajas previsionales provinciales."),
      e("a_publico", "Transferencias a otros organismos públicos", "Puede incluir a los municipios. La fuente no lo desagrega.", ["transferencias_corrientes_publico", "transferencias_capital_publico"]),
      e("a_privado", "Transferencias al sector privado", "Subsidios, ayudas a personas y escuelas de gestión privada.", ["transferencias_corrientes_privado", "transferencias_capital_privado"]),
      e("inversion_real_directa", "Obras y equipamiento", "Inversión que ejecuta la provincia. No incluye las obras que pagan los municipios."),
      e("intereses_y_rentas", "Intereses de la deuda", "Intereses y otras rentas pagadas."),
      e("inversion_financiera", "Inversión financiera", "Préstamos otorgados y aportes a empresas o fondos."),
      e("a_externo", "Transferencias al exterior", "Pagos a organismos de otros países.", ["transferencias_corrientes_externo", "transferencias_capital_externo"]),
    ],
  },
  {
    id: "ingresos",
    titulo: "¿De dónde sale la plata?",
    corto: "Origen de los ingresos",
    unidad: "que ingresan",
    rubros: [
      e("tributarios_provinciales", "Impuestos propios", "Ingresos Brutos, inmobiliario, patentes y sellos."),
      e("tributarios_nacionales", "Impuestos nacionales", "Coparticipación y otros impuestos que recauda la Nación y reparte."),
      e("contribuciones_seguridad_social", "Aportes jubilatorios", "Aportes y contribuciones a la caja provincial."),
      e("regalias", "Regalías", "Pagos por petróleo, gas, minería y energía."),
      e("transferencias_recibidas", "Transferencias recibidas", "Envíos corrientes y para obras, por fuera de los impuestos que se reparten.", ["transferencias_corrientes_recibidas", "transferencias_capital_recibidas"]),
      e("rentas_cobradas", "Rentas financieras", "Intereses y dividendos cobrados."),
      e("otros_ingresos", "Otros ingresos", "Tasas, multas, ventas y recursos de capital.", ["otros_no_tributarios", "venta_bienes_servicios", "recursos_propios_capital", "disminucion_inversion_financiera"]),
    ],
  },
];

export const totalDe = (g: Grupo) => (g.id === "ingresos" ? TOTAL_INGRESOS : TOTAL_GASTO);
export const RUBROS = [TOTAL_GASTO, TOTAL_INGRESOS, ...GRUPOS.flatMap((g) => g.rubros)];
