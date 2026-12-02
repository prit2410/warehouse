# ASRS Warehouse System Design

## Architecture & Data Model
- **Backend (`backend/`)**: Django 5 + Django REST Framework using DRF TokenAuthentication for stateless cross-origin requests.
  - `Location`: 25 deterministic grid records (`A1`–`E5`). `A1` is a transfer point; `A2`–`E5` are storage slots.
  - `Pallet`: Tracks pallet number, barcode, item name, quantity, nullable location, and status.
  - `Shuttle`: One active shuttle record (`SH-01`) with status and battery telemetry.
  - `OccupancySnapshot`: Daily occupied/free counts across 24 storage slots.
  - `UserProfile`: Adds `ADMIN`, `AUDITOR`, or `TECHNICIAN` role enforcement.

## Concurrency, Validation & Transfer Point Semantics
- Loads use `transaction.atomic()` and `select_for_update()` on the destination and active pallet query.
- Loads reject `A1`, invalid quantities, blank fields, occupied slots, and duplicate active pallet numbers.
- Unloads use `transaction.atomic()` and immediately set status to `unloaded` and location to `None`.

## Real-Time Map Updates & 7-Day History Metric
- React polls `GET /api/warehouse/map/` every 2.5 seconds and refreshes immediately after mutations.
- History represents end-of-day occupancy across the 24 storage slots; live counts use active pallets.

## Trade-Offs & Deferred Work
- Chose polling over WebSockets for stateless compatibility and simple hosting.
- Deferred multi-shuttle pathfinding animations and detailed pallet movement history.
