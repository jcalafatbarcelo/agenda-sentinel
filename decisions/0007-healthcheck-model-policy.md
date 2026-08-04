# ADR 0007 — Healthcheck: OpenAI vía OAuth como primario y política de fallbacks

Fecha: 2026-08-04 22:54 (Europe/Madrid)
Estado: Accepted

## Contexto

El healthcheck diario de Agenda Sentinel (cron `agenda-sentinel-daily-healthcheck`,
jobId `53fc79b7-c6a1-4ca0-b192-2284dfffe4a9`, diario 09:15 Europe/Madrid) ejecuta un
turno de agente (LLM) que comprueba que el scheduler está vivo y, si está caído, lo
reintenta y reporta incidente.

El 2026-08-04 el job falló 4 veces seguidas (`FallbackSummaryError: All models failed (3)`):

- `deepseek/deepseek-v4-flash`: LLM idle timeout (60s) — transitorio, DeepSeek lento.
- `openai/gpt-5.5`: 401 Incorrect API key — la API key del perfil `openai:default` era inválida.
- `google/gemini-2.5-flash`: 429 prepayment credits depleted — proyecto de AI Studio sin crédito prepago.

Los dos fallbacks estaban rotos a la vez, así que no hubo redundancia cuando DeepSeek
se puso lento. Además, OpenAI puede autenticarse por OAuth (suscripción ChatGPT/Codex)
sin coste de API, mientras que DeepSeek siempre va por API key con coste por uso.

## Decisión

1. **Modelo primario del healthcheck: `openai/gpt-5.5` autenticado por OAuth**
   (perfil `openai:j.calafatbarcelo@gmail.com`; order override de auth para que OpenAI
   resuelva por OAuth y no por la API key).
2. **Fallback: `deepseek/deepseek-v4-flash`** — solo se usa si OpenAI no responde.
3. **Gemini fuera de todos los fallbacks**:
   - cadena global `agents.defaults.model.fallbacks` (eran 4 modelos google) → solo `openai/gpt-5.4`;
   - fallbacks del job de healthcheck → solo `deepseek/deepseek-v4-flash`.
   Gemini sigue configurado y disponible para uso puntual explícito, nunca por defecto
   sin autorización expresa del responsable.
4. **`openai/gpt-5.5` reincorporado al allowlist del agente** (`agents.defaults.models`),
   requisito para poder usarlo como modelo en jobs y sesiones (se había perdido en una
   actualización del sistema).

## Razón

- **Coste**: OpenAI vía OAuth no consume crédito de API (tarifa incluida en la
  suscripción; el healthcheck consume ~1.5k tokens por ejecución, irrelevante para el
  límite). DeepSeek vía API factura siempre.
- **Resiliencia**: se ordena por coste sin perder redundancia; si OpenAI falla
  (token caducado o límite de tarifa), DeepSeek cubre.
- **Política Gemini**: decisión explícita del responsable — disponible, no por defecto.

## Consecuencias

### Positivas

- Healthcheck a coste ~0 en el camino normal.
- Redundancia real: si OpenAI falla, DeepSeek asume.
- Sin dependencia del estado de crédito prepago de Google.

### Costes y trade-offs

- Dependencia del OAuth de OpenAI: el token expira el 2026-08-10 (refresh automático;
  si el refresh falla, re-login con `openclaw models auth login --provider openai`).
- El límite de tarifa de ChatGPT aplica a uso concurrente (riesgo bajo: uso puntual,
  1 ejecución diaria).

## Verificación

- 2026-08-04 22:55: ejecución forzada con el nuevo orden →
  `AGENDA_SENTINEL_HEALTHCHECK_OK` (`model: gpt-5.5`, `provider: openai`,
  `fallbackUsed: false`, ~19k tokens totales, 6.2s).
- Llamada directa a `openai/gpt-5.5` → `OAUTH_OK` (`authMode: auth-profile`).
- 2026-08-04 22:39 (antes del reorden): ejecución forzada con DeepSeek →
  `AGENDA_SENTINEL_HEALTHCHECK_OK`.
