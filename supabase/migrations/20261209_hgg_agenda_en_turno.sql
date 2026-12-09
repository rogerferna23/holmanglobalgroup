-- Turno general de /agendar (9 dic 2026).
--
-- Hoy los referidos los traen los embajadores y quien cierra es Holman: las
-- Sesiones de Claridad de /agendar (sin «?con=») van solo con él. Zack sigue
-- activo, pero solo por su enlace (/agendar?con=zack) y entra al turno cuando
-- haya campañas: se marca «Entra al turno de /agendar» en Torre → Agenda → Equipo.
--
-- Se puede correr más de una vez.

alter table hgg_agenda_anfitriones add column if not exists en_turno boolean not null default true;

update hgg_agenda_anfitriones set en_turno = false where id = 'zack';
