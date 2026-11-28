-- PlateBeam v2 Menu Item Images Migration (Additive / Zero-Drop)

ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS image_url text;
