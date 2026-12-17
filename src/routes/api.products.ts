import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

export interface ProductItem {
  id: string;
  sellerId: string;
  sellerName: string;
  category?: string;
  name: string;
  price: string;
  description: string;
  phone: string;
  callPhone?: string;
  location?: string;
  quantity?: string;
  images: string[];
  createdAt: string;
}

function parseMeta(images: string[]): { images: string[]; category?: string; callPhone?: string; location?: string; quantity?: string } {
  if (images.length > 0 && images[images.length - 1]?.startsWith("__meta:")) {
    try {
      const meta = JSON.parse(images[images.length - 1]!.slice(7)) as {
        category?: string; callPhone?: string; location?: string; quantity?: string;
      };
      return { images: images.slice(0, -1), ...meta };
    } catch {}
  }
  return { images };
}

function buildImages(images: string[], category?: string, callPhone?: string, location?: string, quantity?: string): string[] {
  const meta: { category?: string; callPhone?: string; location?: string; quantity?: string } = {};
  if (category) meta.category = category;
  if (callPhone) meta.callPhone = callPhone;
  if (location) meta.location = location;
  if (quantity) meta.quantity = quantity;
  if (Object.keys(meta).length === 0) return images;
  return [...images, `__meta:${JSON.stringify(meta)}`];
}

function mapRow(r: {
  id: string;
  seller_id: string;
  seller_name: string;
  name: string;
  price: string;
  description: string;
  phone: string;
  images: string[];
  created_at: Date;
}): ProductItem {
  const { images, category, callPhone, location, quantity } = parseMeta(Array.isArray(r.images) ? r.images : []);
  return {
    id: r.id,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    category,
    name: r.name,
    price: r.price,
    description: r.description,
    phone: r.phone ?? "",
    callPhone,
    location,
    quantity,
    images,
    createdAt: r.created_at.toISOString(),
  };
}

type ProductRow = {
  id: string;
  seller_id: string;
  seller_name: string;
  name: string;
  price: string;
  description: string;
  phone: string;
  images: string[];
  created_at: Date;
};

export const Route = createFileRoute("/api/products")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const sellerId = url.searchParams.get("sellerId");

        const db = await ensureDb().catch(() => null);
        if (!db) {
          // No database — return empty list rather than silently losing data
          return Response.json({ products: [] });
        }

        try {
          const res = sellerId
            ? await db.query<ProductRow>(
                `SELECT id, seller_id, seller_name, name, price, description, phone, images, created_at
                 FROM products WHERE seller_id = $1 ORDER BY created_at DESC`,
                [sellerId]
              )
            : await db.query<ProductRow>(
                `SELECT id, seller_id, seller_name, name, price, description, phone, images, created_at
                 FROM products ORDER BY created_at DESC LIMIT 200`
              );

          return Response.json({ products: res.rows.map(mapRow) });
        } catch (err) {
          console.error("Load products error:", err);
          return Response.json({ products: [] }, { status: 500 });
        }
      },

      POST: async ({ request }) => {
        let body: {
          sellerId?: string;
          sellerName?: string;
          category?: string;
          name?: string;
          price?: string;
          description?: string;
          phone?: string;
          callPhone?: string;
          location?: string;
          quantity?: string;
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
        const callPhone = body.callPhone?.trim() || undefined;
        const category = body.category?.trim() || undefined;
        const location = body.location?.trim() || undefined;
        const quantity = body.quantity?.trim() || undefined;
        const rawImages = Array.isArray(body.images) ? body.images.slice(0, 1) : [];
        const images = buildImages(rawImages, category, callPhone, location, quantity);
        const sellerId = body.sellerId?.trim();
        const sellerName = body.sellerName?.trim() || "Fish Keeper";

        if (!sellerId || !name || !price || rawImages.length === 0) {
          return Response.json(
            { error: "Product name, price, photo and at least 1 image are required." },
            { status: 400 }
          );
        }

        const db = await ensureDb().catch(() => null);
        if (!db) {
          return Response.json(
            { error: "Database unavailable. Product not saved." },
            { status: 503 }
          );
        }

        try {
          const id = randomUUID();
          await db.query(
            `INSERT INTO products (id, seller_id, seller_name, name, price, description, phone, images)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
            [id, sellerId, sellerName, name, price, description, phone, JSON.stringify(images)]
          );
          const item: ProductItem = {
            id, sellerId, sellerName, category, name, price, description,
            phone, callPhone, location, quantity, images: rawImages,
            createdAt: new Date().toISOString(),
          };
          return Response.json({ ok: true, product: item });
        } catch (err) {
          console.error("Create product error:", err);
          return Response.json({ error: "Could not save product." }, { status: 500 });
        }
      },

      PUT: async ({ request }) => {
        let body: {
          id?: string;
          sellerId?: string;
          category?: string;
          name?: string;
          price?: string;
          description?: string;
          phone?: string;
          callPhone?: string;
          location?: string;
          quantity?: string;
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
        const callPhone = body.callPhone?.trim() || undefined;
        const category = body.category?.trim() || undefined;
        const location = body.location?.trim() || undefined;
        const quantity = body.quantity?.trim() || undefined;
        const rawImages = Array.isArray(body.images) ? body.images.slice(0, 1) : [];
        const images = buildImages(rawImages, category, callPhone, location, quantity);

        if (!id || !sellerId || !name || !price || rawImages.length === 0) {
          return Response.json({ error: "Missing required fields." }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) {
          return Response.json(
            { error: "Database unavailable. Changes not saved." },
            { status: 503 }
          );
        }

        try {
          const res = await db.query<ProductRow>(
            `UPDATE products
             SET name = $1, price = $2, description = $3, phone = $4, images = $5::jsonb, updated_at = NOW()
             WHERE id = $6 AND seller_id = $7
             RETURNING id, seller_id, seller_name, name, price, description, phone, images, created_at`,
            [name, price, description, phone, JSON.stringify(images), id, sellerId]
          );
          const r = res.rows[0];
          if (!r) return Response.json({ error: "Product not found." }, { status: 404 });
          return Response.json({ ok: true, product: mapRow(r) });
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
          return Response.json(
            { error: "Database unavailable. Could not delete." },
            { status: 503 }
          );
        }

        try {
          await db.query(`DELETE FROM products WHERE id = $1 AND seller_id = $2`, [id, sellerId]);
          return Response.json({ ok: true });
        } catch (err) {
          console.error("Delete product error:", err);
          return Response.json({ error: "Could not delete product." }, { status: 500 });
        }
      },
    },
  },
});
