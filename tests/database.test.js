import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { repository, runTransaction } from "../src/lib/database.server.js";
test("Supabase schema, membership gate and atomic writes", async (t) => {
  const client = new PGlite();
  t.after(() => client.close());
  await client.exec("create role anon; create role authenticated;");
  await client.exec(
    readFileSync("supabase/migrations/202612140001_cooperative.sql", "utf8"),
  );
  const { entities } = repository(client);
  const email = "test@example.invalid";
  await assert.rejects(
    runTransaction(client, email, () => {}),
    /activate/,
  );
  const member = await entities.Member.create({
    member_id: "CB-0001",
    user_email: email,
    position: "president",
    status: "active",
  });
  await assert.rejects(
    entities.Member.create({ user_email: email.toUpperCase() }),
    /duplicate/,
  );
  await runTransaction(client, email, async (db, actor) => {
    assert.equal(actor.position, "president");
    assert.equal(actor.member.id, member.id);
    await db.entities.RiceProduct.create({ name: "Jasmine", stock_sacks: 12 });
  });
  const [product] = await entities.RiceProduct.list({ sort: "name", limit: 1 });
  await assert.rejects(
    runTransaction(client, email, async (db) => {
      await db.entities.RiceProduct.update(product.id, { stock_sacks: 2 });
      await db.entities.AuditLog.create({ action: "test" });
      throw new Error("cancel");
    }),
    /cancel/,
  );
  assert.equal((await entities.RiceProduct.get(product.id)).stock_sacks, 12);
  assert.equal(await entities.AuditLog.count(), 0);
  await entities.Member.update(member.id, { status: "inactive" });
  await assert.rejects(
    runTransaction(client, email, () => {}),
    /activate/,
  );
  await client.exec("set role authenticated");
  await assert.rejects(
    client.query("select * from bigasan.records"),
    /permission denied/,
  );
});
