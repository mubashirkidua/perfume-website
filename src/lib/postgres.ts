import { promises as fs } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { crystalBottles, products } from "@/data/site";
import type {
  Order,
  OrderCustomer,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  ProductOverride,
} from "./db";

const PG_DEFAULT_STOCK = 50;

declare global {
  var _oceanPgPool: Pool | undefined;
  var _oceanPgSchemaPromise: Promise<void> | undefined;
}

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || !/^postgres(ql)?:\/\//i.test(url)) {
    throw new Error("PostgreSQL connection URL is not configured.");
  }
  return url;
}

function resolveSslConfig(connectionString: string): false | { rejectUnauthorized: boolean } {
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
    const host = parsed.hostname.toLowerCase();
    if (
      sslMode === "disable" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1"
    ) {
      return false;
    }
  } catch {
    // Default to TLS when URL cannot be parsed cleanly
  }
  return {
    rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED === "true",
  };
}

function getPool(): Pool {
  if (!globalThis._oceanPgPool) {
    const connectionString = getDatabaseUrl();
    globalThis._oceanPgPool = new Pool({
      connectionString,
      ssl: resolveSslConfig(connectionString),
      max: 10,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
    });
    globalThis._oceanPgPool.on("error", (err) => {
      console.error("PostgreSQL pool error:", err.message);
    });
  }
  return globalThis._oceanPgPool;
}

async function migrateLocalFileIfEmpty(pool: Pool) {
  const existing = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM ocean_orders"
  );
  if (Number(existing.rows[0]?.count ?? "0") > 0) return;

  const dataDir = process.env.VERCEL
    ? path.join("/tmp", "ocean-perfumes-data")
    : path.join(process.cwd(), "data");
  const dbFile = path.join(dataDir, "db.json");

  try {
    const raw = await fs.readFile(dbFile, "utf-8");
    const parsed = JSON.parse(raw) as {
      orders?: Order[];
      products?: Record<string, ProductOverride>;
    };

    if (parsed.products) {
      for (const [id, ov] of Object.entries(parsed.products)) {
        await pool.query(
          `INSERT INTO ocean_products (id, price, stock)
           VALUES ($1, $2, $3)
           ON CONFLICT (id) DO UPDATE
             SET price = COALESCE(EXCLUDED.price, ocean_products.price),
                 stock = COALESCE(EXCLUDED.stock, ocean_products.stock)`,
          [
            id,
            typeof ov.price === "number" ? Math.round(ov.price) : null,
            typeof ov.stock === "number" ? Math.floor(ov.stock) : PG_DEFAULT_STOCK,
          ]
        );
      }
    }

    if (Array.isArray(parsed.orders)) {
      for (const o of parsed.orders) {
        await pool.query(
          `INSERT INTO ocean_orders (
             id, item_id, item_name, item_price, quantity, size, image, items,
             amount, payment_method, customer, status, created_at, last4, transaction_id, email_sent
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           ON CONFLICT (id) DO NOTHING`,
          [
            o.id,
            o.itemId,
            o.itemName,
            o.itemPrice,
            o.quantity,
            o.size ?? null,
            o.image ?? null,
            o.items ? JSON.stringify(o.items) : null,
            o.amount,
            o.paymentMethod,
            JSON.stringify(o.customer),
            o.status,
            o.createdAt,
            o.last4 ?? null,
            o.transactionId ?? null,
            Boolean(o.emailSent),
          ]
        );
      }
    }
  } catch {
    // No local db.json to migrate
  }
}

async function ensureSchema(): Promise<Pool> {
  const pool = getPool();
  if (!globalThis._oceanPgSchemaPromise) {
    globalThis._oceanPgSchemaPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ocean_products (
          id TEXT PRIMARY KEY,
          price INTEGER,
          stock INTEGER NOT NULL DEFAULT 50,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS ocean_orders (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL,
          item_name TEXT NOT NULL,
          item_price INTEGER NOT NULL,
          quantity INTEGER NOT NULL,
          size TEXT,
          image TEXT,
          items JSONB,
          amount INTEGER NOT NULL,
          payment_method TEXT NOT NULL,
          customer JSONB NOT NULL,
          status TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last4 TEXT,
          transaction_id TEXT,
          email_sent BOOLEAN NOT NULL DEFAULT FALSE
        );
      `);

      for (const p of [...products, ...crystalBottles]) {
        await pool.query(
          `INSERT INTO ocean_products (id, price, stock)
           VALUES ($1, $2, $3)
           ON CONFLICT (id) DO NOTHING`,
          [p.id, p.price, PG_DEFAULT_STOCK]
        );
      }

      await migrateLocalFileIfEmpty(pool);
    })().catch((err) => {
      globalThis._oceanPgSchemaPromise = undefined;
      throw err;
    });
  }
  await globalThis._oceanPgSchemaPromise;
  return pool;
}

type PgOrderRow = {
  id: string;
  item_id: string;
  item_name: string;
  item_price: number;
  quantity: number;
  size: string | null;
  image: string | null;
  items: OrderLineItem[] | null;
  amount: number;
  payment_method: string;
  customer: OrderCustomer;
  status: string;
  created_at: Date | string;
  last4: string | null;
  transaction_id: string | null;
  email_sent: boolean | null;
};

function rowToOrder(row: PgOrderRow): Order {
  return {
    id: row.id,
    itemId: row.item_id,
    itemName: row.item_name,
    itemPrice: Number(row.item_price),
    quantity: Number(row.quantity),
    ...(row.size ? { size: row.size } : {}),
    ...(row.image ? { image: row.image } : {}),
    ...(Array.isArray(row.items) && row.items.length > 0 ? { items: row.items } : {}),
    amount: Number(row.amount),
    paymentMethod: row.payment_method as PaymentMethod,
    customer: row.customer,
    status: row.status as OrderStatus,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    ...(row.last4 ? { last4: row.last4 } : {}),
    ...(row.transaction_id ? { transactionId: row.transaction_id } : {}),
    ...(row.email_sent ? { emailSent: true } : {}),
  };
}

export async function pgCreateOrder(order: Order): Promise<Order> {
  try {
    const pool = await ensureSchema();
    const res = await pool.query<PgOrderRow>(
      `INSERT INTO ocean_orders (
         id, item_id, item_name, item_price, quantity, size, image, items,
         amount, payment_method, customer, status, created_at, last4, transaction_id, email_sent
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [
        order.id,
        order.itemId,
        order.itemName,
        order.itemPrice,
        order.quantity,
        order.size ?? null,
        order.image ?? null,
        order.items ? JSON.stringify(order.items) : null,
        order.amount,
        order.paymentMethod,
        JSON.stringify(order.customer),
        order.status,
        order.createdAt,
        order.last4 ?? null,
        order.transactionId ?? null,
        Boolean(order.emailSent),
      ]
    );
    return rowToOrder(res.rows[0]);
  } catch (err) {
    console.error("PostgreSQL createOrder failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while saving order.");
  }
}

export async function pgListOrders(): Promise<Order[]> {
  try {
    const pool = await ensureSchema();
    const res = await pool.query<PgOrderRow>(
      "SELECT * FROM ocean_orders ORDER BY created_at DESC"
    );
    return res.rows.map(rowToOrder);
  } catch (err) {
    console.error("PostgreSQL listOrders failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while loading orders.");
  }
}

export async function pgGetOrder(id: string): Promise<Order | undefined> {
  try {
    const pool = await ensureSchema();
    const res = await pool.query<PgOrderRow>(
      "SELECT * FROM ocean_orders WHERE UPPER(id) = UPPER($1) LIMIT 1",
      [id.trim()]
    );
    return res.rows[0] ? rowToOrder(res.rows[0]) : undefined;
  } catch (err) {
    console.error("PostgreSQL getOrder failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while looking up order.");
  }
}

export async function pgUpdateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<Order | null> {
  try {
    const pool = await ensureSchema();
    const res = await pool.query<PgOrderRow>(
      "UPDATE ocean_orders SET status = $2 WHERE id = $1 RETURNING *",
      [id, status]
    );
    return res.rows[0] ? rowToOrder(res.rows[0]) : null;
  } catch (err) {
    console.error("PostgreSQL updateOrderStatus failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while updating order status.");
  }
}

export async function pgGetProductOverride(
  id: string
): Promise<ProductOverride | undefined> {
  try {
    const pool = await ensureSchema();
    const res = await pool.query<{ price: number | null; stock: number }>(
      "SELECT price, stock FROM ocean_products WHERE id = $1 LIMIT 1",
      [id]
    );
    const row = res.rows[0];
    if (!row) return undefined;
    return {
      ...(row.price !== null ? { price: Number(row.price) } : {}),
      stock: Number(row.stock),
    };
  } catch (err) {
    console.error("PostgreSQL getProductOverride failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while loading product.");
  }
}

export async function pgSetProductOverride(
  id: string,
  patch: ProductOverride
): Promise<ProductOverride> {
  try {
    const pool = await ensureSchema();
    const res = await pool.query<{ price: number | null; stock: number }>(
      `INSERT INTO ocean_products (id, price, stock, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (id) DO UPDATE
         SET price = COALESCE($2, ocean_products.price),
             stock = COALESCE($4, ocean_products.stock),
             updated_at = NOW()
       RETURNING price, stock`,
      [
        id,
        patch.price !== undefined ? Math.round(patch.price) : null,
        patch.stock !== undefined ? Math.floor(patch.stock) : PG_DEFAULT_STOCK,
        patch.stock !== undefined ? Math.floor(patch.stock) : null,
      ]
    );
    const row = res.rows[0];
    return {
      ...(row.price !== null ? { price: Number(row.price) } : {}),
      stock: Number(row.stock),
    };
  } catch (err) {
    console.error("PostgreSQL setProductOverride failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while updating product.");
  }
}

export async function pgDeductStock(
  itemId: string,
  quantity: number
): Promise<{ ok: boolean; stock: number }> {
  try {
    const pool = await ensureSchema();
    await pool.query(
      `INSERT INTO ocean_products (id, stock) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`,
      [itemId, PG_DEFAULT_STOCK]
    );

    const res = await pool.query<{ stock: number }>(
      `UPDATE ocean_products
       SET stock = stock - $2, updated_at = NOW()
       WHERE id = $1 AND stock >= $2
       RETURNING stock`,
      [itemId, quantity]
    );

    if (res.rows[0]) {
      return { ok: true, stock: Number(res.rows[0].stock) };
    }

    const cur = await pool.query<{ stock: number }>(
      "SELECT stock FROM ocean_products WHERE id = $1 LIMIT 1",
      [itemId]
    );
    return { ok: false, stock: Number(cur.rows[0]?.stock ?? 0) };
  } catch (err) {
    console.error("PostgreSQL deductStock failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while checking inventory.");
  }
}

export async function pgRestoreStock(
  itemId: string,
  quantity: number
): Promise<number> {
  try {
    const pool = await ensureSchema();
    const res = await pool.query<{ stock: number }>(
      `UPDATE ocean_products
       SET stock = stock + $2, updated_at = NOW()
       WHERE id = $1
       RETURNING stock`,
      [itemId, quantity]
    );
    return Number(res.rows[0]?.stock ?? PG_DEFAULT_STOCK);
  } catch (err) {
    console.error("PostgreSQL restoreStock failed:", err instanceof Error ? err.message : "unknown");
    throw new Error("Database error while restoring inventory.");
  }
}
