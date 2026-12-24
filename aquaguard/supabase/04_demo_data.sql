-- AQUAGUARD 04: SAMPLE (DEMO) RECORDS
-- Everything here is flagged is_demo = true and shown as "Demo" in the app.
-- Coordinates are approximate and flood susceptibility is ILLUSTRATIVE, not official data.

insert into public.tankers
  (code, plate_no, driver_name, driver_phone, capacity_litres, status, lat, lng, location_source, is_demo)
values
  ('TKR-001','DEMO-101','Demo Driver A','0000-0000001', 5000,'available',24.8607,67.0300,'demo',true),
  ('TKR-002','DEMO-102','Demo Driver B','0000-0000002',10000,'available',24.9056,67.0822,'demo',true),
  ('TKR-003','DEMO-103','Demo Driver C','0000-0000003', 8000,'available',24.8300,67.1300,'demo',true),
  ('TKR-004','DEMO-104','Demo Driver D','0000-0000004',12000,'available',24.9400,67.0500,'demo',true),
  ('TKR-005','DEMO-105','Demo Driver E','0000-0000005', 5000,'maintenance',24.8800,67.1600,'demo',true)
on conflict (code) do nothing;

insert into public.flood_zones (name, area, lat, lng, radius_m, susceptibility, is_demo)
values
  ('I.I. Chundrigar Road','Saddar',24.8500,67.0010,600,'high',true),
  ('Shahrah-e-Faisal (Nursery)','PECHS',24.8620,67.0680,500,'medium',true),
  ('Korangi Causeway','Korangi',24.8280,67.1050,800,'high',true),
  ('University Road','Gulshan-e-Iqbal',24.9180,67.0970,700,'medium',true),
  ('KDA Chowrangi','North Nazimabad',24.9370,67.0400,500,'medium',true),
  ('Khayaban-e-Ittehad','DHA',24.8050,67.0600,600,'low',true)
on conflict (name) do nothing;
