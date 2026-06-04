# FAQ

## ¿El arreglo de `default-chat` fue un bug del core de Agenda Sentinel?

No exactamente.

El backend de Agenda Sentinel ya exige `user_chat_id` en el contrato CLI de creación, por lo que el problema no estaba en la persistencia ni en el scheduler en sí.

La incidencia apareció en la capa de integración local que invocaba la wrapper con un destino por defecto incorrecto o insuficientemente explícito.

## Entonces, ¿qué se corrigió realmente?

Se corrigieron dos cosas:

1. **Integración/configuración local**
   - la integración quedó documentada y ajustada para resolver el chat real (`telegram:CHAT_ID`) en cada instancia
   - se dejó claro que el destino debe permanecer estable y no depender de aliases ambiguos

2. **Datos ya persistidos**
   - los reminders pendientes que habían quedado guardados con `default-chat` fueron saneados para que apunten al chat correcto

## ¿Afecta esto al proyecto `agenda-sentinel`?

Sí, pero sobre todo en su **capa de integración y documentación**, no como cambio funcional del motor principal.

En la práctica, el cambio sí forma parte del repo porque la integración, la wrapper y su documentación viven junto al proyecto.

## ¿Cómo sé si un deployment está bien configurado?

Comprobaciones mínimas:

- el flujo de creación termina persistiendo un `user_chat_id` real
- el reminder de prueba aparece con el chat esperado
- el dispatch real entrega en Telegram sin depender de un alias genérico como `default-chat`

## ¿Qué señal de mala configuración debo vigilar?

Si aparecen reminders con un `user_chat_id` genérico, vacío o no enrutable, el problema está en la integración que llama a Sentinel, no en el scheduler.

## ¿Qué regla operativa conviene mantener?

Esta:

- **`user_chat_id` debe tratarse como un dato explícito, estable y verificable**

Si el deployment quiere soportar un destino por defecto, ese fallback debe resolverse de forma determinista en la wrapper o en la configuración del entorno, nunca como alias ambiguo.
