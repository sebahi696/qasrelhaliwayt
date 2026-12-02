-- 0014 · DHL shipment documents (label / commercial invoice PDFs returned by the MyDHL API). Server key only.
create table if not exists public.dhl_docs (
  order_id   text not null,
  type       text not null,          -- label | invoice | waybillDoc …
  format     text,
  content    text not null,          -- base64
  created_at timestamptz not null default now(),
  primary key (order_id, type)
);
alter table public.dhl_docs enable row level security;   -- no policies: only /api/dhl/* (service key) can read or write
