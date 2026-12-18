import { useClub } from "@/contexts/ClubContext";
import { TareasTablero } from "@/components/tareas-tablero";
import { useEsDelTablero } from "@/lib/tareas";

/**
 * «Pendientes del equipo» en el panel del club (dic 2026: Sol). Es el mismo
 * tablero de Torre → Clientes → Pendientes: lo que mueve ella lo ve Holman.
 */
export default function Tareas() {
  const { member } = useClub();
  const delTablero = useEsDelTablero();

  return (
    <div className="club-page">
      <header className="club-page-head">
        <p className="club-eyebrow">Equipo HGG</p>
        <h1>Pendientes del equipo</h1>
        <p className="club-page-sub">Lo que falta entregarle a cada cliente, quién lo lleva y en qué va. Holman ve este mismo tablero.</p>
      </header>
      {delTablero === null
        ? <p className="club-muted">Cargando…</p>
        : delTablero
        ? <TareasTablero email={member?.email} nombre={member?.name?.split(" ")[0] || "Yo"} />
        : <p className="club-muted">Este tablero es del equipo de HGG. Si te toca, Holman te agrega desde su panel.</p>}
    </div>
  );
}
