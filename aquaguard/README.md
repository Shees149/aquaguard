# AQUAGUARD – Smart Water & Rain Management System

Track water tankers, report leaks, and warn streets before they flood.
React + Vite, Supabase (Postgres, Auth, Storage, Realtime), Leaflet, Recharts.

**Start with [SETUP.md](SETUP.md).**

## Roles
- **Citizen:** book tankers, report leaks and flooding, receive alerts
- **Driver:** share GPS, start and complete deliveries
- **Admin:** manage users, tankers, bookings, complaints, streets, alerts, notifications

## How flood risk is estimated (`src/utils/riskRules.js`)
| Input | Points |
|---|---|
| Forecast rain, next 6 h: ≥7.5 / ≥20 / ≥40 mm | 15 / 30 / 45 |
| Rain, past 24 h: ≥10 / ≥30 / ≥60 mm | 10 / 20 / 30 |
| Intensity now: ≥2.5 / ≥7.6 / ≥15 mm/h | 5 / 15 / 25 |
| Rain points × street susceptibility | 0.8 / 1.0 / 1.25 |
| Citizen reports, last 6 h | verified 20 each (max 40), unverified 5 each (max 10) |

Score 60+ = HIGH, 30–59 = MEDIUM, under 30 = LOW. Without weather data a street shows UNKNOWN unless reports alone reach 30.
These thresholds are a prototype choice, not an official or validated flood model.

## Real vs. demo information
- **Real:** weather-model rainfall (Open-Meteo), records entered by users, driver GPS
- **User-submitted:** leak and water reports (flood reports are unverified until an admin checks them)
- **Demo:** rows flagged `is_demo`, "Simulate heavy rain", and "Run demo simulation" for tankers
