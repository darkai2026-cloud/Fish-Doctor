import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

export interface ProductItem {
  id: string;
  sellerId: string;
  sellerName: string;
  name: string;
  price: string;
  description: string;
  phone: string;
  images: string[];
  createdAt: string;
}

// In-memory fallback only when DATABASE_URL is not configured locally
const memoryProducts: ProductItem[] = [];

export const Route = createFileRoute("/api/products")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const sellerId = url.searchParams.get("sellerId");

        const db = await ensureDb().catch(() => null);
        if (!db) {
          const list = sellerId ? memoryProducts.filter(p => p.sellerId === sellerId) : memoryProducts;
          return Response.json({ persisted: false, products: list });
        }

        try {
          const res = sellerId
            ? await db.query<{
                id: string;
                seller_id: string;
                seller_name: string;
                name: string;
                price: string;
                description: string;
                phone: string;
                images: string[];
                created_at: Date;
              }>(
                `SELECT id, seller_id, seller_name, name, price, description, phone, images, created_at
                 FROM products WHERE seller_id = $1 ORDER BY created_at DESC`,
                [sellerId]
              )
            : await db.query<{
                id: string;
                seller_id: string;
                seller_name: string;
                name: string;
                price: string;
                description: string;
                phone: string;
                images: string[];
                created_at: Date;
              }>(
                `SELECT id, seller_id, seller_name, name, price, description, phone, images, created_at
                 FROM products ORDER BY created_at DESC LIMIT 100`
              );

          const products: ProductItem[] = res.rows.map(r => ({
            id: r.id,
            sellerId: r.seller_id,
            sellerName: r.seller_name,
            name: r.name,
            price: r.price,
            description: r.description,
            phone: r.phone ?? "",
            images: Array.isArray(r.images) ? r.images : [],
            createdAt: r.created_at.toISOString(),
          }));
          return Response.json({ persisted: true, products });
        } catch (err) {
          console.error("Load products error:", err);
          return Response.json({ persisted: false, products: [] }, { status: 500 });
        }
      },

      POST: async ({ request }) => {
        let body: {
          sellerId?: string;
          sellerName?: string;
          name?: string;
          price?: string;
          description?: string;
          phone?: string;
          images?: string[];
        };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        const name = body.name?.trim();
        const price = body.price?.trim();
        const description = body.description?.trim() ?? "";
        const phone = body.phone?.trim() ?? "";
        const images = Array.isArray(body.images) ? body.images.slice(0, 1) : [];
        const sellerId = body.sellerId?.trim();
        const sellerName = body.sellerName?.trim() || "Fish Keeper";

        if (!sellerId || !name || !price || images.length === 0) {
          return Response.json(
            { error: "Product name, price, and at least 1 image are required." },
            { status: 400 }
          );
        }

        const id = randomUUID();
        const createdAt = new Date().toISOString();
        const item: ProductItem = { id, sellerId, sellerName, name, price, description, phone, images, createdAt };

        const db = await ensureDb().catch(() => null);
        if (!db) {
          memoryProducts.unshift(item);
          return Response.json({ ok: true, persisted: false, product: item });
        }

        try {
          await db.query(
            `INSERT INTO products (id, seller_id, seller_name, name, price, description, phone, images)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
            [id, sellerId, sellerName, name, price, description, phone, JSON.stringify(images)]
          );
          return Response.json({ ok: true, persisted: true, product: item });
        } catch (err) {
          console.error("Create product error:", err);
          return Response.json({ error: "Could not save product." }, { status: 500 });
        }
      },

      PUT: async ({ request }) => {
        let body: {
          id?: string;
          sellerId?: string;
          name?: string;
          price?: string;
          description?: string;
          phone?: string;
          images?: string[];
        };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        const id = body.id?.trim();
        const sellerId = body.sellerId?.trim();
        const name = body.name?.trim();
        const price = body.price?.trim();
        const description = body.description?.trim() ?? "";
        const phone = body.phone?.trim() ?? "";
        const images = Array.isArray(body.images) ? body.images.slice(0, 1) : [];

        if (!id || !sellerId || !name || !price || images.length === 0) {
          return Response.json({ error: "Missing required fields." }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) {
          const idx = memoryProducts.findIndex(p => p.id === id && p.sellerId === sellerId);
          if (idx === -1) return Response.json({ error: "Product not found" }, { status: 404 });
          memoryProducts[idx] = { ...memoryProducts[idx]!, name, price, description, phone, images };
          return Response.json({ ok: true, persisted: false, product: memoryProducts[idx] });
        }

        try {
          const res = await db.query(
            `UPDATE products
             SET name = $1, price = $2, description = $3, phone = $4, images = $5::jsonb, updated_at = NOW()
             WHERE id = $6 AND seller_id = $7
             RETURNING id, seller_id, seller_name, name, price, description, phone, images, created_at`,
            [name, price, description, phone, JSON.stringify(images), id, sellerId]
          );
          const r = res.rows[0] as
            | {
                id: string;
                seller_id: string;
                seller_name: string;
                name: string;
                price: string;
                description: string;
                phone: string;
                images: string[];
                created_at: Date;
              }
            | undefined;
          if (!r) return Response.json({ error: "Product not found" }, { status: 404 });
          return Response.json({
            ok: true,
            persisted: true,
            product: {
              id: r.id,
              sellerId: r.seller_id,
              sellerName: r.seller_name,
              name: r.name,
              price: r.price,
              description: r.description,
              phone: r.phone ?? "",
              images: Array.isArray(r.images) ? r.images : [],
              createdAt: r.created_at.toISOString(),
            },
          });
        } catch (err) {
          console.error("Update product error:", err);
          return Response.json({ error: "Could not update product." }, { status: 500 });
        }
      },

      DELETE: async ({ request }) => {
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const sellerId = url.searchParams.get("sellerId");
        if (!id || !sellerId) {
          return Response.json({ error: "id and sellerId required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) {
          const idx = memoryProducts.findIndex(p => p.id === id && p.sellerId === sellerId);
          if (idx !== -1) memoryProducts.splice(idx, 1);
          return Response.json({ ok: true, persisted: false });
        }

        try {
          await db.query(`DELETE FROM products WHERE id = $1 AND seller_id = $2`, [id, sellerId]);
          return Response.json({ ok: true, persisted: true });
        } catch (err) {
          console.error("Delete product error:", err);
          return Response.json({ error: "Could not delete product." }, { status: 500 });
        }
      },
    },
  },
});
