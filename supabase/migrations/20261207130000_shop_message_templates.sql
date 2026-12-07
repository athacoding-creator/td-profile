-- Configurable WhatsApp message templates for Shop Admin/Cashier.
INSERT INTO public.shop_settings(key, value)
VALUES
  ('shop_message_payment', 'Halo Cashier, saya {nama} sudah melakukan pembayaran untuk pesanan #{id}. Total {total}. Saya mengirimkan bukti pembayaran melalui WhatsApp. Mohon diperiksa. Terima kasih.'),
  ('shop_message_ready', 'Halo {nama}, pesanan Anda dengan ID #{id} sudah selesai disiapkan dan siap diambil. Terima kasih telah berbelanja di Teras Dakwah.'),
  ('shop_message_cancelled', 'Halo {nama}, kami ingin menginformasikan bahwa pesanan Anda dengan ID #{id} telah dibatalkan.{alasan} Silakan hubungi kami jika membutuhkan informasi lebih lanjut.')
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
