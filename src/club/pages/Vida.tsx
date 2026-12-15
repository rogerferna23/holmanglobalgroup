import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import LifeApp from "@/life/LifeApp";
import { useAuth } from "@/contexts/AuthContext";
import { CLUB } from "@/lib/routes";

/** ECOS Life dentro del panel del club, con la sesión del sitio y la base del club. */
export default function Vida() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const salir = useCallback(async () => {
    await signOut();
    navigate(CLUB.entrar, { replace: true });
  }, [signOut, navigate]);

  if (!user) return null;
  return <LifeApp user={{ id: user.id, email: user.email ?? "" }} base={CLUB.vida} hoy={CLUB.panel} onSignOut={salir} />;
}
