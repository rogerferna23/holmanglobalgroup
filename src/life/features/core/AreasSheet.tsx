import { useState } from 'react';
import { Button, Sheet } from '../../components/ui';
import { AREAS } from '../../data/areas';
import { useAppData } from '../../lib/AppData';
import type { AreaId } from '../../lib/types';
import { AreaPicker } from './AreaPicker';

/** Hoja para activar o quitar áreas. Los hábitos de un área quitada se conservan, solo se ocultan. */
export function AreasSheet({ onClose }: { onClose: () => void }) {
  const { profile, store, refresh } = useAppData();
  const [sel, setSel] = useState<AreaId[]>(profile?.areas ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function guardar() {
    if (!profile || sel.length === 0) return;
    setBusy(true);
    setErr(null);
    try {
      const orden = AREAS.map((a) => a.id).filter((id) => sel.includes(id));
      // Mantiene el orden previo de las que ya estaban y agrega las nuevas al final.
      const areas = [...profile.areas.filter((a) => orden.includes(a)), ...orden.filter((a) => !profile.areas.includes(a))];
      await store.saveProfile({ ...profile, areas });
      await refresh();
      onClose();
    } catch {
      setErr('No se pudieron guardar tus áreas. Intenta de nuevo.');
      setBusy(false);
    }
  }

  return (
    <Sheet title="Mis áreas" onClose={onClose}>
      <p className="ui-muted">Elige las áreas que quieres trabajar. Si quitas una, sus hábitos se guardan y vuelven si la activas otra vez.</p>
      <AreaPicker value={sel} onChange={setSel} />
      {sel.length === 0 && <p className="core-error">Elige al menos un área.</p>}
      {err && <p className="core-error" role="alert">{err}</p>}
      <Button block onClick={guardar} disabled={busy || sel.length === 0}>
        {busy ? 'Guardando…' : 'Guardar áreas'}
      </Button>
    </Sheet>
  );
}
