// Paneles extra que aparecen dentro del detalle de un área (pantalla Áreas).
// El agente de núcleo renderiza AREA_EXTRAS[areaId]; el agente de módulos implementa los paneles.
import type { ComponentType } from 'react';
import type { AreaId } from '../lib/types';
import FinanzasPanel from './finanzas/FinanzasPanel';
import EspiritualidadPanel from './estudio/EspiritualidadPanel';

export const AREA_EXTRAS: Partial<Record<AreaId, ComponentType>> = {
  finanzas: FinanzasPanel,
  espiritualidad: EspiritualidadPanel,
};
