# Denuncia de siniestros

Formulario web que, por **Nro. de referencia**, trae los datos de la póliza desde el
**Portal de Intermediarios de Sancor** y los muestra en nuestro propio formulario para
armar la denuncia de siniestro.

## Cómo funciona (arquitectura)

```
Browser (nuestro formulario)
   │  login propio hardcodeado (fase 1) -> cookie de sesión firmada
   ▼
Backend Next.js (API routes, runtime nodejs)
   │  Playwright headless, UNA sesión persistente del portal, requests en cola
   ▼
portalintermediarios.gruposancorseguros.com
   login usuario de servicio -> Siniestros -> Ingresar siniestros
   -> Búsqueda por "Nro. de referencia" -> scrape del DOM -> JSON
```

Puntos clave del diseño:

- **Las credenciales del portal viven solo en el backend** (`.env.local`). Nunca viajan
  al browser ni aparecen en el HTML.
- **Una sola sesión del portal, reutilizada.** El browser de Playwright usa un contexto
  persistente (`.portal-state/`): las cookies sobreviven entre requests y reinicios, así
  no se re-loguea en cada búsqueda. Si la sesión expira, re-loguea solo.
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
| `PORTAL_HEADLESS` | `false` para ver el browser (debug), `true` en producción |
| `PORTAL_TIMEOUT`  | ms de espera máxima por navegación del portal |

## Calibrar los selectores contra el portal real

Como no tengo acceso al HTML real del portal, los selectores de
`src/lib/portal/selectors.ts` son **candidatos con fallbacks**: probablemente haya que
ajustar alguno la primera vez. Para eso:

```bash
npm run inspect:portal            # login + navega a "Ingresar siniestros"
npm run inspect:portal -- 12345   # además busca esa referencia
```

Abre Chromium **visible**, hace el recorrido real y vuelca a `scripts/out/`:

- `1-login.html/.png`, `2-home…`, `3-busqueda…`, `4-resultado…` — HTML + captura de cada pantalla
- `*-campos.json` — todos los inputs/selects/links visibles (para escribir selectores)
- `cosecha.json` — los pares etiqueta→valor y tablas que ve el extractor

Con eso comparás y editás `selectors.ts` sin adivinar.

## Eststructura

```
src/
  app/
    page.tsx                     login (redirige a /denuncia si hay sesión)
    denuncia/page.tsx            wizard protegido
    api/
      auth/login|logout          sesión propia (JWT en cookie httpOnly)
      siniestro/buscar           POST { nroReferencia } -> datos del portal
      siniestro/denunciar        FASE 2 (stub 501): cargar la denuncia en el portal
  components/                    login, barra, wizard y sus 4 pasos
  lib/
    auth.ts                      login hardcodeado + sesión firmada
    portal/
      selectors.ts               ← MAPA DEL DOM. Editar acá cuando Sancor cambie.
      session.ts                 browser persistente + login + re-login automático
      queue.ts                   cola serial (una búsqueda a la vez)
      extraer.ts                 cosecha genérica del DOM (label->valor, tablas)
      scrape.ts                  navegar + buscar + mapear a nuestro modelo
      types.ts                   modelo de datos tipado
scripts/inspect-portal.ts        herramienta de calibración de selectores
```

## Estado

- **Fase 1 (hecho):** login propio, traer datos del portal por referencia, wizard de
  4 pasos (buscar → póliza → siniestro → revisión), descargar la denuncia como JSON.
- **Fase 2 (pendiente):** cargar/enviar la denuncia de vuelta al portal. El endpoint
  `api/siniestro/denunciar` está stubbeado (501) con los requisitos anotados adentro
  (confirmación explícita, idempotencia, guardar el nro de siniestro devuelto).

## Notas de seguridad

- La cookie de sesión es `httpOnly` + firmada (HS256). Cambiar `SESSION_SECRET` en prod.
- El login de fase 1 es hardcodeado a propósito. Antes de producción, reemplazar
  `APP_USERS` por usuarios reales con hash (ver `src/lib/auth.ts`).
- La carga en el portal (fase 2) es una acción irreversible: el front ya pide confirmación
  explícita antes de enviar.
