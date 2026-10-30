-- Migration 003: Create carts, cart_items, orders, and order_items tables

BEGIN;

-- 1. Carts table
CREATE TABLE IF NOT EXISTS public.carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Cart Items table
CREATE TABLE IF NOT EXISTS public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(cart_id, product_id)
);

-- 3. Orders table
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE NOT NULL,
  buyer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text,
  phone text,
  shipping_address text,
  total integer NOT NULL CHECK (total >= 0),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Order Items table
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable updated_at triggers
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'carts_set_updated_at') THEN
    CREATE TRIGGER carts_set_updated_at
    BEFORE UPDATE ON public.carts
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'cart_items_set_updated_at') THEN
    CREATE TRIGGER cart_items_set_updated_at
    BEFORE UPDATE ON public.cart_items
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'orders_set_updated_at') THEN
    CREATE TRIGGER orders_set_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- Enable Row Level Security
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Carts policies
DROP POLICY IF EXISTS "Users can read carts" ON public.carts;
CREATE POLICY "Users can read carts"
ON public.carts FOR SELECT
TO anon, authenticated
USING ((select auth.uid()) = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Users can insert carts" ON public.carts;
CREATE POLICY "Users can insert carts"
ON public.carts FOR INSERT
TO anon, authenticated
WITH CHECK ((select auth.uid()) = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Users can update carts" ON public.carts;
CREATE POLICY "Users can update carts"
ON public.carts FOR UPDATE
TO anon, authenticated
USING ((select auth.uid()) = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Users can delete carts" ON public.carts;
CREATE POLICY "Users can delete carts"
ON public.carts FOR DELETE
TO anon, authenticated
USING ((select auth.uid()) = user_id OR user_id IS NULL);

-- Cart items policies
DROP POLICY IF EXISTS "Users can access cart items" ON public.cart_items;
CREATE POLICY "Users can access cart items"
ON public.cart_items FOR ALL
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.carts c
    WHERE c.id = cart_items.cart_id
      AND ((select auth.uid()) = c.user_id OR c.user_id IS NULL)
  )
);

-- Orders policies
DROP POLICY IF EXISTS "Anyone can insert orders" ON public.orders;
CREATE POLICY "Anyone can insert orders"
ON public.orders FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can read orders" ON public.orders;
CREATE POLICY "Users can read orders"
ON public.orders FOR SELECT
TO anon, authenticated
USING (
  (select auth.uid()) = buyer_id
  OR buyer_id IS NULL
  OR EXISTS (
    SELECT 1 FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    JOIN public.stores s ON s.id = p.store_id
    WHERE oi.order_id = orders.id
      AND s.owner_id = (select auth.uid())
  )
);

DROP POLICY IF EXISTS "Sellers can update order status" ON public.orders;
CREATE POLICY "Sellers can update order status"
ON public.orders FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    JOIN public.stores s ON s.id = p.store_id
    WHERE oi.order_id = orders.id
      AND s.owner_id = (select auth.uid())
  )
  OR (select auth.uid()) = buyer_id
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    JOIN public.stores s ON s.id = p.store_id
    WHERE oi.order_id = orders.id
      AND s.owner_id = (select auth.uid())
  )
  OR (select auth.uid()) = buyer_id
);

-- Order items policies
DROP POLICY IF EXISTS "Anyone can insert order items" ON public.order_items;
CREATE POLICY "Anyone can insert order items"
ON public.order_items FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can read order items" ON public.order_items;
CREATE POLICY "Users can read order items"
ON public.order_items FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND (
        o.buyer_id = (select auth.uid())
        OR o.buyer_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.products p
          JOIN public.stores s ON s.id = p.store_id
          WHERE p.id = order_items.product_id
            AND s.owner_id = (select auth.uid())
        )
      )
  )
);

-- Helper RPC for raw SQL execution with service_role key
CREATE OR REPLACE FUNCTION public.execute_sql(sql_query text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
BEGIN
  EXECUTE sql_query;
END;
$func$;

-- Grants
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON TABLE
  public.carts,
  public.cart_items,
  public.orders,
  public.order_items,
  public.stores,
  public.categories,
  public.products,
  public.profiles
TO anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.execute_sql(text) TO service_role;

COMMIT;
