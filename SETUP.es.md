# Haz tu propio Apartment 207

> **La forma más fácil:** la [página de setup guiada](https://apartment-207.vercel.app/setup) hace casi todo por ti (escribe el SQL con sus nombres y su zona horaria, tiene enlaces directos a cada pantalla y un botón **Deploy** de un clic). Esta página es lo mismo, por escrito.

Unos **15–20 minutos** con la [página de setup](https://apartment-207.vercel.app/setup), o unos **30 minutos** siguiendo esta página a mano. Sin programar. Todo es **gratis**. Solo necesitas una computadora y un email.
Una persona hace la configuración; la otra solo recibe un link y una contraseña al final.

Vas a usar tres servicios gratuitos:
- **GitHub**: guarda tu copia del código
- **Supabase**: tu base de datos privada (cartas, notas, regalos, fotos) y el inicio de sesión
- **Vercel**: pone tu depa en internet, en una dirección como `nuestro-depa.vercel.app`

> Ve apuntando en una nota: tu **Project URL** de Supabase, tu **publishable key** y la dirección de tu sitio.

---

## 1. Crea tu base de datos privada (5 min)

**Crea el proyecto**
1. Entra a <https://supabase.com> → **Start your project** → regístrate (lo más fácil es "Continue with GitHub").
2. Si te pide crear una **organization** primero, ponle cualquier nombre y elige el plan **Free**.
3. Da clic en **New project** (o abre <https://supabase.com/dashboard/new/_>). Ponle nombre (por ejemplo `nuestro-depa`),
   da clic en **Generate a password** (no la vas a necesitar después), deja la región que sugiere y lo demás como está.
4. Espera unos 2 minutos.

## 2. Hazlo suyo (5 min)

**Crea sus dos cuentas**
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Escribe el email de la primera persona y una contraseña, marca **Auto Confirm User** y créala.
   Haz lo mismo con la segunda persona. (No uses "Send invitation": ese link no funciona aquí.)

**Construye el depa**
1. Abre [supabase/setup.sql](supabase/setup.sql) y da clic en **Copy raw file** (el ícono de dos cuadritos).
2. En Supabase, barra izquierda → **SQL Editor** → **New query** → pega. Todavía no lo corras.
3. Ve hasta el final de lo que pegaste y pega esto debajo, con sus dos emails y nombres:

```sql
insert into public.members (user_id, person, display_name)
select id, 'one', 'PRIMER NOMBRE' from auth.users where email = 'primera.persona@ejemplo.com';
insert into public.members (user_id, person, display_name)
select id, 'two', 'SEGUNDO NOMBRE' from auth.users where email = 'segunda.persona@ejemplo.com';
```

4. *Opcional*: los regalos se abren a medianoche de Navidad en Nueva York. Para escoger su propio día y hora (¡una en
   la que los dos estén despiertos!), busca `timestamp '2026-12-25 00:00:00' at time zone 'America/New_York'` en el
   texto (Ctrl/Cmd + F) y cambia la fecha, la hora (de 24 horas) y la zona horaria, por ejemplo
   `timestamp '2026-12-25 14:00:00' at time zone 'America/Mexico_City'`
   ([lista de zonas](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), columna "TZ identifier").
5. Da clic en **Run**, una sola vez. Debe salir **Success. No rows returned**.
6. Revisa que funcionó: en un **New query**, corre `select person, display_name from public.members;`. Deben salir **2 filas**.
   (Acuérdate de quién es `one` y quién es `two`: usarás el mismo orden para los nombres en el paso 3.)

**Cierra la puerta a extraños**
1. Barra izquierda → **Authentication** → **Sign In / Providers** (a veces se llama **Providers** o **Settings**).
2. **Apaga** "Allow new users to sign up" y guarda.

**Que "quién está en casa" sea privado**
1. Barra izquierda → **Realtime** → **Settings**.
2. **Apaga** "Allow public access to channels" y da clic en **Save changes** hasta abajo.
   Te pide confirmar: da clic en **Save changes** otra vez, o no se guarda.

**Copia tus dos llaves**
Barra izquierda → **Project Settings** (engrane) → **API** / **API Keys**. Copia en tu nota:
- la **Project URL** (se ve como `https://abcdefgh.supabase.co`)
- la **publishable** key (empieza con `sb_publishable_`; en proyectos viejos se llama **anon public**)

⚠️ Nunca copies la llave **service_role** / **secret** en ningún lado. La página no la necesita.

## 3. Ponlo en internet (5 min)

1. Abre [esta página de Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmafeerct%2Fapartment-207&project-name=our-apartment&repository-name=our-apartment&env=VITE_NAME_ONE%2CVITE_NAME_TWO%2CVITE_TIMEZONE%2CVITE_OPENS_AT%2CVITE_SUPABASE_URL%2CVITE_SUPABASE_PUBLISHABLE_KEY&envDefaults=%7B%22VITE_OPENS_AT%22%3A%222026-12-25%2000%3A00%22%7D&envDescription=Your+two+names%2C+when+presents+open%2C+and+the+two+values+you+copied+from+Supabase.+The+setup+page+shows+each+one+ready+to+copy.&envLink=https%3A%2F%2Fapartment-207.vercel.app%2Fsetup%23deploy) y elige **Continue with GitHub**.
   Vercel hace tu propia copia del código en GitHub (si no tienes cuenta, te pide crearla).
   Si te manda un código de 6 dígitos por email o te sugiere la verificación en dos pasos, es normal: escribe el código (o elige **Skip Setup** y luego **Remind Me in 1 Day**) y sigue.
2. En **Vercel Team**, elige tu cuenta **personal** (dice **Hobby**), no una del trabajo, y da clic en **Create**.
3. Llena los cuadritos:

| Key | Value |
|---|---|
| `VITE_NAME_ONE` | el primer nombre (la misma persona que `one` arriba) |
| `VITE_NAME_TWO` | el segundo nombre |
| `VITE_TIMEZONE` | la misma zona horaria del paso 2, por ejemplo `America/Mexico_City` (Nueva York es `America/New_York`) |
| `VITE_OPENS_AT` | el mismo día y hora del paso 2, por ejemplo `2026-12-25 14:00` |
| `VITE_SUPABASE_URL` | tu Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | tu publishable key |

4. Da clic en **Deploy** y espera un minuto. 🎉 Da clic en la imagen de tu sitio para abrirlo y copia su dirección
   (por ejemplo `https://nuestro-depa.vercel.app`) en tu nota.
5. Ábrelo, toca la puerta y entra con tu email y contraseña. Solo hay que hacerlo una vez por dispositivo.

**¿Algo no funcionó?** Si la puerta no te pide email, faltan las variables de Supabase o están mal escritas:
en Vercel, **Settings** → **Environment Variables**, corrígelas y luego **Deployments** → los tres puntitos del
último → **Redeploy**. (Cada vez que cambies una variable, vuelve a hacer Redeploy.)

## 4. Cuelga su foto (1 min)

No hay nada que configurar: ya adentro, hay un **marco vacío en la pared** junto a la ventana.
Tócalo y elige una foto de ustedes dos desde tu celular o tu compu. Listo.

- Para cambiarla después, toca la foto → **change photo**. Cualquiera de los dos puede, y gana la más reciente.
- Tu navegador la hace más ligera antes de guardarla, y solo ustedes dos la pueden ver
  (almacenamiento privado, links que caducan en una hora).
- Además, cada quien elige su propio retratito la primera vez que entra.

## 5. Su playlist de Spotify en el tocadiscos (opcional, 10 min)

Se necesita **Spotify Premium** para quien quiera escuchar música dentro del depa.

1. En Spotify, crea una playlist para ustedes, ábrela → **⋯** → **Invitar colaboradores** y mándale el link a la otra persona.
   Luego **⋯** → **Compartir** → **Copiar enlace de la playlist**.
2. Entra a <https://developer.spotify.com/dashboard> con tu cuenta de Spotify, acepta los términos y da clic en **Create app**:
   - App name: `Nuestro depa` · Description: lo que quieras
   - Redirect URI: la dirección de tu sitio + `/callback`, por ejemplo `https://nuestro-depa.vercel.app/callback` → **Add**
   - Marca **Web Playback SDK** y **Web API**, acepta y **Save**.
3. En la app → **Settings** → **User Management**: agrega a **los dos** (nombre + el email de cada cuenta de Spotify).
   Tiene que ser el email de la cuenta de Spotify, que puede ser distinto al que usan para entrar al depa.
4. Copia el **Client ID** (no hay "secret" que copiar: no hace falta).
5. En Vercel → **Settings** → **Environment Variables**, agrega:
   - `VITE_SPOTIFY_PLAYLIST` = el link de la playlist
   - `VITE_SPOTIFY_CLIENT_ID` = el Client ID
6. **Deployments** → ⋯ → **Redeploy**. Luego toca el tocadiscos → **Connect Spotify**.

La música nunca suena sola, y cada quien escucha en su propio dispositivo (no está sincronizada).

## 6. Notificaciones en el celular (opcional, 5 min)

Un avisito cuando la otra persona te deja un post-it, un regalo (sin decir qué es), un deseo en su carta
o una canción nueva, y uno cuando ya se pueden abrir los regalos.

1. En GitHub, abre tu copia → **supabase/functions/notify/index.ts** → da clic en el botón **Copy raw file**
   (dos cuadritos, arriba a la derecha del archivo).
2. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. Selecciona todo lo que hay en el editor y bórralo; luego pega lo que copiaste.
4. Abajo, en **Function name**: `notify` → **Deploy function**.
5. Cuando se abra, ve a la pestaña **Settings**, **apaga** "Verify JWT with legacy secret" → **Save changes**.
   (La función revisa sola quién la llama.)
6. *(Aviso de "ya se pueden abrir los regalos")* En GitHub abre **supabase/christmas-timer.sql**, cópialo, pégalo en
   Supabase → **SQL Editor** → **New query**, cambia `YOUR-PROJECT-REF` por las letras de tu dirección de
   Supabase (`supabase.com/dashboard/project/`**estas-letras**) y da clic en **Run**.

Ahora cada quien, en su celular: abre el sitio, toca el sobrecito **"alerts off"** de la esquina y permite
las notificaciones. Al instante llega un primer "Notifications are on 🎄".
- **iPhone/iPad:** primero agrega el sitio a la pantalla de inicio (Safari → Compartir → **Agregar a inicio**)
  y ábrelo desde ese ícono. Solo así funcionan las notificaciones (iOS 16.4 o más nuevo).
- Una canción nueva se avisa la próxima vez que quien la agregó abre el depa (Spotify no le avisa a los sitios web).

## 7. Invita a la otra persona 💌

Mándale en privado: la dirección del sitio, su email y su contraseña. Toca la puerta, entra una vez y ya está en casa.

---

### Bueno saber
- **¿De verdad es privado?** Sí. Todo lo revisan las reglas de su base de datos, no botones escondidos:
  los regalos no se pueden abrir antes, nadie puede editar la carta del otro y los extraños no pueden entrar.
  La dirección no es secreta (solo se ve la puerta), pero sin su contraseña no hay nada detrás.
- **¿Olvidaste una contraseña?** Supabase → Authentication → Users → la persona → **⋯** → resetea o pon una nueva.
- **Planes gratis**: Supabase pausa los proyectos después de una semana sin visitas; solo abre el sitio (o da clic en **Restore** en Supabase).
- **La próxima Navidad**: por ahora las fechas son de 2026. Viene una actualización.

### Cambiar cuándo se abren los regalos

Son dos lugares, con el mismo día, hora y zona horaria en los dos:
1. Supabase → **SQL Editor** → **New query** → pega esto con tu día, hora (de 24 horas) y zona horaria → **Run**:

```sql
create or replace function public.christmas_has_come()
returns boolean language sql stable set search_path = ''
as $$ select now() >= (timestamp '2026-12-25 14:00:00' at time zone 'America/Mexico_City') $$;
```

2. Vercel → **Settings** → **Environment Variables** → cambia `VITE_OPENS_AT` (por ejemplo `2026-12-25 14:00`) y `VITE_TIMEZONE`,
   y luego **Deployments** → ⋯ → **Redeploy**. Este es el reloj de la cuenta regresiva; el primero es el candado de verdad.
