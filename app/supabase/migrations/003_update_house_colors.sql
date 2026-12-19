-- Update house colors to match competition specification:
-- Bheesma: Yellow, Gurudrona: Blue, Hanuman: Orange,
-- Karan: Red, Vasista: Aerial Blue, Viswamitra: Purple
update public.houses set color_hex = '#eab308' where name = 'Bheesma';
update public.houses set color_hex = '#2563eb' where name = 'Gurudrona';
update public.houses set color_hex = '#f97316' where name = 'Hanuman';
update public.houses set color_hex = '#dc2626' where name = 'Karan';
update public.houses set color_hex = '#38bdf8' where name = 'Vasista';
update public.houses set color_hex = '#9333ea' where name = 'Viswamitra';
