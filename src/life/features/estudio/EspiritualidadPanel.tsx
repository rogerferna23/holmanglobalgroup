import { useAppData } from '../../lib/AppData';
import BibliaPanel from '../biblia/BibliaPanel';
import EstudioPanel from './EstudioPanel';

/** Paneles extra del área Espiritualidad: plan bíblico (si lo eligió) y mi estudio personal. */
export default function EspiritualidadPanel() {
  const { profile } = useAppData();
  return (
    <>
      {profile?.planBiblico && <BibliaPanel />}
      <EstudioPanel />
    </>
  );
}
