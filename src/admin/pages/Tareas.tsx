import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { TareasTablero } from "@/components/tareas-tablero";

/** Torre → Clientes → Pendientes: lo que falta entregarle a cada cliente. */
export default function Tareas() {
  const { profile, user } = useAuth();
  useEffect(() => {
    document.title = "Pendientes · HGG Admin";
  }, []);
  return (
    <div className="adm-page">
      <header className="adm-page-head">
        <h1>Pendientes del equipo</h1>
        <p>Lo que falta entregarle a cada cliente, quién lo lleva y en qué va. Sol ve este mismo tablero en su panel del club.</p>
      </header>
      <TareasTablero email={user?.email} nombre={profile?.name?.split(" ")[0] || "Holman"} admin />
    </div>
  );
}
