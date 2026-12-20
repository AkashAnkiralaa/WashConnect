# WashConnect online pilot

Android loads the Vercel site in a WebView. The site sends JSON requests to Render over HTTPS. Only Render connects to Supabase PostgreSQL. The shared queue refreshes every eight seconds.

## Deployment

1. Use a dedicated Supabase project. From Connect, copy its session pooler PostgreSQL URI (port 5432). URL-encode the password. Keep the URI only in Render secrets. The backend creates a private washconnect schema with users and state tables on first startup. Use the pooler with a trusted TLS certificate. DB_CA optionally accepts a PEM certificate if needed.
2. Import this repository as a Render Blueprint using render.yaml. Configure DATABASE_URL with the URI and ADMIN_PASSWORD, OWNER1_PASSWORD, OWNER2_PASSWORD and OWNER3_PASSWORD with different random passwords of 16–80 characters. The corresponding logins are admin, owner1, owner2 and owner3. These values only seed new accounts. Confirm GET /health returns ok. Never commit secrets.
3. Import the same repository root into Vercel. Set RENDER_URL to the actual public HTTPS Render origin and deploy. vercel.json builds dist from web. Only the public API origin is embedded. Confirm customer registration, queue entry and owner progress in separate browser sessions.
4. Install the online test APK on Android 8 or newer with current WebView. The APK opens https://washconnect-akash.vercel.app by default. This site runs in device-only mode until the connected frontend is deployed. Back returns to setup. To preconfigure a build, set DEFAULT_SITE in Main.java to the verified origin without a trailing slash. On iPhone open that site in Safari and choose Share, Add to Home Screen.
5. Android build requires Java 21, ECJ 3.38 jar, Android build tools 34, Android platform jar and zip. Set ECJ, BUILD_TOOLS and ANDROID_JAR paths then run bash build.sh. The script creates a temporary demo key unless TEST_KEY points to an existing compatible demo keystore. Use a protected release key for distribution.

## Testing and limitations

Node 24, npm ci and npm test run isolated API integration tests using embedded PostgreSQL (PGlite). Production uses pg. For a local disposable instance set NODE_ENV=test and the four password variables, run npm start and open localhost port 8080. Never use test mode for real data.

Sample shops, ratings, prices and vehicle timing rules are defined in web/core.js. One bay per shop and one active ticket per customer. No payment processing. Offline demo records do not migrate. Use a single Render instance. Login sessions are in memory and expire on restart or after 24 hours. Free hosting may sleep. This pilot uses one JSONB queue record locked during updates. Before public rollout implement data retention, account recovery, stronger endpoint rate limits and review access policies.
