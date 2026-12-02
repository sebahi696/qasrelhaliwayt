-- 0012 · (2 Dec 2026) The interim "Qasr Staff" Android app was withdrawn (staff use iPhones). Remove its device table.
-- The staff-table owner-only policies from 0011 stay.
drop table if exists public.ring_devices;
