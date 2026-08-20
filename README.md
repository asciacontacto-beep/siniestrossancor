# Denuncia de siniestros

Formulario web que, por **patente**, trae desde el **Portal de Intermediarios de Sancor**
las pólizas del vehículo y las muestra en nuestro propio formulario para armar la denuncia
de siniestro. **Es solo lectura**: no registra denuncias ni borradores en el portal.

## Cómo funciona (arquitectura)

```
Browser (nuestro formulario)
   │  login propio hardcodeado (fase 1) -> cookie de sesión firmada
   ▼
Backend Next.js (API routes, runtime nodejs)
   │  Playwright headless, UNA sesión persistente del portal, requests en cola
   ▼
portalintermediarios.gruposancorseguros.com
   login usuario de servicio (Auth0, 2 pasos) -> /NewLossSearch
   -> Búsqueda por "Patente" -> scrape de la tabla de resultados -> JSON
```

Puntos clave del diseño:

- **Solo lectura.** El scraper busca y lee; nunca selecciona un vehículo ni confirma nada
  en el portal, así que no crea denuncias ni borradores (verificado en campo).
- **Las credenciales del portal viven solo en el backend** (`.env.local`). Nunca viajan
  al browser ni aparecen en el HTML.
- **Una sola sesión del portal, reutilizada.** Playwright usa un contexto persistente
  (`.portal-state/`): las cookies sobreviven entre requests y reinicios, así no se re-loguea
  en cada búsqueda. Si la sesión expira, re-loguea solo.
- **Cola serial** (`src/lib/portal/queue.ts`): el portal usa una única sesión de usuario,
  así que las búsquedas se procesan de a una para no pisarse.
- **Los selectores del portal están todos en un solo archivo**
  (`src/lib/portal/selectors.ts`). Cuando Sancor cambie su HTML, se toca ahí y nada más.

## Puesta en marcha

```bash
npm install          # instala deps + Chromium de Playwright
cp .env.example .env.local
# editar .env.local: SANCOR_USER, SANCOR_PASS, SESSION_SECRET, APP_USERS
npm run dev
```

Abrir http://localhost:3000 y entrar con el usuario de `APP_USERS`
(por defecto `admin` / `cambiar123` — cambiar antes de producción).

## Variables de entorno (`.env.local`)

| Variable          | Qué es |
|-------------------|--------|
| `SANCOR_URL`      | URL del portal |
| `SANCOR_USER`     | Usuario de servicio del portal (lo proporcionás vos) |
| `SANCOR_PASS`     | Clave del usuario de servicio |
| `APP_USERS`       | Usuarios del formulario: `user:pass,user2:pass2` (fase 1, hardcodeado) |
| `SESSION_SECRET`  | Secreto para firmar la cookie de sesión (32+ caracteres) |
| `PORTAL_HEADLESS` | `true` = navegador invisible (recomendado). `false` puede fallar en Windows |
| `PORTAL_TIMEOUT`  | ms de espera máxima por navegación del portal |

## Calibrar los selectores contra el portal real

Los selectores de `src/lib/portal/selectors.ts` son **candidatos con fallbacks**. Si Sancor
cambia su HTML y algo deja de andar, hay una herramienta para volver a mapear:

```bash
npm run inspect:portal              # login + form de nueva denuncia
npm run inspect:portal -- AA469ST   # además busca esa patente
```

Abre Chromium, hace el recorrido real y vuelca a `scripts/out/`:

- `1-login…`, `2-home…`, `3-busqueda…`, `4-resultado…` — HTML + captura de cada pantalla
- `*-campos.json` — todos los inputs/selects/links visibles (para escribir selectores)

Con eso comparás y editás `selectors.ts` sin adivinar.

## Estructura

```
src/
  app/
    page.tsx                     login (redirige a /denuncia si hay sesión)
    denuncia/page.tsx            wizard protegido
    globals.css                  sistema de estilos
    api/
      auth/login|logout          sesión propia (JWT en cookie httpOnly)
      siniestro/buscar           POST { patente } -> pólizas del vehículo
      siniestro/denunciar        FASE 2 (stub 501): cargar la denuncia en el portal
  components/
    LoginForm, Barra, Logo       marca + login + barra superior
    Wizard + Paso*               wizard de 4 pasos
    TablaCertificados            tabla con "Ver: N", paginación y selección
  lib/
    auth.ts                      login hardcodeado + sesión firmada
    portal/
      selectors.ts               ← MAPA DEL DOM. Editar acá cuando Sancor cambie.
      session.ts                 browser persistente + login Auth0 + re-login automático
      queue.ts                   cola serial (una búsqueda a la vez)
      scrape.ts                  navegar + buscar por patente + leer la tabla
      types.ts                   modelo de datos tipado
scripts/inspect-portal.ts        herramienta de calibración de selectores
```

## Estado

- **Fase 1 (hecho):** login propio, búsqueda por patente, wizard de 4 pasos
  (buscar vehículo → elegir póliza → datos del siniestro → revisión), descarga de la
  denuncia como JSON. Todo solo lectura.
- **Fase 2 (pendiente):** cargar/enviar la denuncia de vuelta al portal. El endpoint
  `api/siniestro/denunciar` está stubbeado (501) con los requisitos anotados adentro
  (confirmación explícita, idempotencia, guardar el nro de siniestro devuelto).

### Cómo trabaja el scraper contra el portal real (aprendido en campo)

- **Login = Auth0 en DOS pasos** (`login.gruposancorseguros.com.ar`): usuario → "Continuar",
  después clave → "Continuar". Hay campos señuelo ocultos en la primera pantalla.
- **Búsqueda:** se navega directo a `/NewLossSearch`. "Búsqueda por" es un **select2**
  (jQuery). Se elige "Patente" (seteando el `<select>` nativo y disparando el `change` de
  select2, que es rápido), aparece `#plateInput`, se escribe la patente y se busca.
- **Resultado:** el portal devuelve una **tabla** con TODAS las pólizas donde aparece ese
  vehículo (referencia, certificado, ramo, cobertura, vigencia, estado, unidad, cliente,
  rol). Puede haber varias (Vigente / Anulada); el usuario elige la que corresponde.
  La tabla se pagina si hace falta.
- **Optimización:** esperar a que select2 termine de inicializar antes de tocarlo, y cargar
  la página con `load`, bajó la búsqueda de ~15 s a ~4 s (en caliente).

## Notas de seguridad

- La cookie de sesión es `httpOnly` + firmada (HS256). Cambiar `SESSION_SECRET` en prod.
- El login de fase 1 es hardcodeado a propósito. Antes de producción, reemplazar
  `APP_USERS` por usuarios reales con hash (ver `src/lib/auth.ts`).
- La carga en el portal (fase 2) todavía no existe. Cuando se implemente, debe pedir
  confirmación explícita del usuario antes de cada envío (acción irreversible).
