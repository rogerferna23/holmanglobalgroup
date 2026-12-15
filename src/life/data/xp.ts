// Puntos que otorga cada acción. La XP total se calcula a partir de los datos (no se guarda),
// así nunca se desincroniza: ver src/lib/game/.

/** Por cada día con entrada de diario. */
export const XP_DIARIO = 20;

/** Por cada lectura del plan bíblico marcada como leída. */
export const XP_LECTURA_BIBLIA = 15;

/** Valor por defecto de una meta nueva (cada meta guarda su propia xp). */
export const XP_META_DEFAULT = 100;

/** Por cada movimiento de finanzas registrado (máximo uno por día cuenta). */
export const XP_REGISTRO_FINANZAS = 5;
