# Edge Functions de ECOS

Tres funciones, versionadas aquí y desplegadas en Supabase.

| Función | Qué hace | JWT |
|---|---|---|
| `ecos-checkout` | Crea la sesión de pago (suscripción) para un usuario logueado | sí |
| `ecos-portal` | Abre el portal de Stripe para cambiar tarjeta o cancelar | sí |
| `ecos-webhook` | Recibe los avisos de Stripe y actualiza `ecos_members` | **no** (firma de Stripe) |
| `admin-correos` | Torre → Correos: contactos, listas, pruebas y envíos de marketing en Resend (solo `super`/`admin`) | sí |

## Secrets (Supabase → Edge Functions → Secrets)

```
STRIPE_SECRET_KEY            sk_test_… / sk_live_…
ECOS_STRIPE_PRICE_ID         price_…   (producto "ECOS Business Club", $47/mes recurrente)
ECOS_STRIPE_PRICE_ID_ANUAL   price_…   (mismo producto, $470/año recurrente)
ECOS_STRIPE_WEBHOOK_SECRET   whsec_…   (del endpoint ecos-webhook — distinto al de la tienda)
ECOS_TRIAL_END               2026-11-05T12:00:00-05:00   (solo respaldo: manda ecos_settings.trial_end)
ECOS_FOUNDER_CAP             50
SITE_URL                     https://holmanglobalgroup.com
ALLOWED_ORIGINS              https://holmanglobalgroup.com,https://www.holmanglobalgroup.com
RESEND_API_KEY               re_…  (correos del club; basta «Sending access»)
RESEND_MARKETING_KEY         re_…  (admin-correos; «Full access»: contactos, segmentos y broadcasts)
AGENDA_FEED_TOKEN            48 hex (agenda: enlace privado del calendario «HGG · Citas»; cambiarlo invalida el enlace viejo)
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` las inyecta Supabase.

Desde el 22 dic 2026 las funciones entran a la base con la clave secreta
**`hgg_servidor`** (Settings → API Keys), que leen con `claveServidor()` de
`SUPABASE_SECRET_KEYS`. **No borrarla sin crear antes otra** y cambiar el nombre
en `claveServidor()` (está en `_shared/ecos.ts`, `stripe-webhook`,
`create-payment-intent`, `admin-create-user` y `admin-delete-user`).

## Desplegar

```bash
supabase functions deploy ecos-checkout
supabase functions deploy ecos-portal
supabase functions deploy ecos-webhook --no-verify-jwt
supabase functions deploy ecos-bienvenida
supabase functions deploy ecos-recordatorios --no-verify-jwt
supabase functions deploy ecos-clases --no-verify-jwt
supabase functions deploy admin-correos
supabase functions deploy agenda --no-verify-jwt
supabase functions deploy ecos-entrar --no-verify-jwt     # botón «Entrar a la clase» (/ecos/clase)
supabase functions deploy life-probadoras                  # Torre → ECOS → ECOS Life (secrets LIFE_VIEJA_URL, LIFE_VIEJA_SERVICE_KEY)
supabase functions deploy asegurar-cuentas --no-verify-jwt # crea la cuenta sin contraseña de un correo al que se le asigna algo (lo llama la base)
supabase functions deploy academy-aviso --no-verify-jwt    # correo a Holman por cada persona que se anota en /academy (la llama la base)
supabase functions deploy ecos-invitado --no-verify-jwt   # registro a la masterclass (/masterclass)
supabase functions deploy ecos-acceso --no-verify-jwt     # «Entrar sin contraseña»
supabase functions deploy ecos-anuncio --no-verify-jwt    # anuncios puntuales a los miembros (secreto x-ecos-cron)
```

Sin la CLI instalada: `npx supabase login` una vez y luego cada comando con
`npx supabase … --project-ref ugaqokaqxyvuecyfcgso`. Si una función lee una
columna nueva, primero se corre la migración en el SQL Editor y después se
despliega la función.

## Stripe

1. Producto **ECOS Business Club** → dos precios recurrentes: **USD 47 / mes** → `ECOS_STRIPE_PRICE_ID`, y **USD 470 / año** → `ECOS_STRIPE_PRICE_ID_ANUAL`.
   Cuando el precio de lista suba, se crea un Price nuevo y se cambia el secret. Quien ya está suscrito sigue en su Price anterior mientras no se le migre a mano: es una decisión abierta, no una promesa hecha a nadie.
2. Developers → Webhooks → Add endpoint: `https://<proyecto>.supabase.co/functions/v1/ecos-webhook`
   Eventos: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.
   Copiar el signing secret a `ECOS_STRIPE_WEBHOOK_SECRET`.
3. Settings → Billing → Customer portal: activar cambio de método de pago y cancelación.
4. Settings → Billing → Subscriptions and emails → **"Cancel the subscription"** cuando fallen todos los reintentos (dentro de 2 semanas). Así nunca se acumulan dos cobros y la gracia de 14 días del avance coincide con los reintentos.

## Probar sin cobrar

- Tarjeta `4242 4242 4242 4242` (éxito) · `4000 0000 0000 0341` (falla al cobrar) · `4000 0025 0000 3155` (pide confirmación del banco).
- **Test clocks** (Developers → Test clocks): crear un reloj, un cliente dentro del reloj, suscribirlo con `trial_end` y adelantar al 1 de noviembre para ver el primer cobro y el webhook.
- `stripe listen --forward-to https://<proyecto>.supabase.co/functions/v1/ecos-webhook` en local para ver los eventos llegar.
