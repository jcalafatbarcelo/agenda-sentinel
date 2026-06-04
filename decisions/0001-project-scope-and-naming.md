# 0001 - Scope and naming baseline

## Estado
Aceptado provisionalmente

## Decisión
Se crea un proyecto separado para resolver de forma fiable los recordatorios y notificaciones de agenda gestionados por Kali.

El nombre interno recomendado para arrancar es:
- `Agenda Sentinel`

## Razón
- comunica vigilancia y fiabilidad sobre la agenda
- evita acoplar el nombre a un canal concreto como Telegram
- permite crecer desde recordatorios simples a tareas programadas y notificaciones operativas
- diferencia claramente este subsistema del producto más amplio Agent Operations Hub

## Impacto
- el proyecto nace como repo independiente
- Google Calendar sigue siendo la fuente de verdad del evento
- la entrega del recordatorio queda desacoplada en un motor determinista propio
- el naming final puede revisarse antes de crear el repo GitHub si conviene
