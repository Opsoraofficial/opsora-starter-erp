ALTER TABLE public.invoices
  ADD CONSTRAINT chk_invoices_amounts CHECK (
    grand_total >= 0 AND paid_amount >= 0 AND due_amount >= 0 AND subtotal >= 0
  );

ALTER TABLE public.invoice_items
  ADD CONSTRAINT chk_invoice_items_amounts CHECK (
    quantity >= 0 AND unit_price >= 0 AND price >= 0 AND discount >= 0 AND line_total >= 0 AND subtotal >= 0
  );

ALTER TABLE public.payments
  ADD CONSTRAINT chk_payments_amounts CHECK (paid_amount >= 0 AND due_amount >= 0);

ALTER TABLE public.products
  ADD CONSTRAINT chk_products_stock CHECK (stock_quantity >= 0);

ALTER TABLE public.products
  ADD CONSTRAINT chk_products_prices CHECK (buying_price >= 0 AND selling_price >= 0);

CREATE OR REPLACE FUNCTION public.decrement_stock(p_product_id uuid, p_qty integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.products
     SET stock_quantity = stock_quantity - p_qty
   WHERE id = p_product_id
     AND user_id = auth.uid()
     AND stock_quantity >= p_qty;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient stock';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_stock(p_product_id uuid, p_qty integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.products
     SET stock_quantity = stock_quantity + p_qty
   WHERE id = p_product_id
     AND user_id = auth.uid();
END;
$$;