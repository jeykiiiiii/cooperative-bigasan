import pg from "pg";
import supabaseCA from "./supabase-ca.server.js";
import { resolveActor } from "./coop.server.js";

const unpack = ({ body, id, created_date, updated_date }) => ({
  ...body,
  id,
  created_date: created_date.toISOString(),
  updated_date: updated_date.toISOString(),
});

export function repository(client) {
  function entity(kind) {
    async function rows(sql, ...params) {
      return (await client.query(sql, [kind, ...params])).rows.map(unpack);
    }
    return {
      async count() {
        return Number(
          (
            await client.query(
              "select count(*) from bigasan.records where kind=$1",
              [kind],
            )
          ).rows[0].count,
        );
      },
      async get(id) {
        return (
          await rows(
            "select * from bigasan.records where kind=$1 and id::text=$2",
            id,
          )
        )[0];
      },
      filter(query = {}, { sort = "-created_date", limit = null } = {}) {
        const field = sort.replace(/^-/, "");
        const order =
          field === "created_date" ? "created_date" : "body->>($4::text)";
        return rows(
          "select * from bigasan.records where kind=$1 and body @> $2::jsonb order by " +
            order +
            (sort.startsWith("-") ? " desc" : " asc") +
            " limit $3",
          JSON.stringify(query),
          limit,
          ...(field === "created_date" ? [] : [field]),
        );
      },
      list(options) {
        return this.filter({}, options);
      },
      async create(body) {
        return (
          await rows(
            "insert into bigasan.records(kind,body) values($1,$2) returning *",
            body,
          )
        )[0];
      },
      async update(id, patch) {
        const [record] = await rows(
          "update bigasan.records set body=body || $3::jsonb,updated_date=now() where kind=$1 and id=$2 returning *",
          id,
          patch,
        );
        if (!record) throw new Error("Record missing.");
        return record;
      },
      async updateMany(query, { $set }) {
        await client.query(
          "update bigasan.records set body=body || $3::jsonb,updated_date=now() where kind=$1 and body @> $2::jsonb",
          [kind, query, $set],
        );
      },
      async delete(id) {
        await client.query(
          "delete from bigasan.records where kind=$1 and id=$2",
          [kind, id],
        );
      },
    };
  }
  return { entities: new Proxy({}, { get: (_, kind) => entity(kind) }) };
}

export function databaseClient() {
  if (!process.env.DATABASE_URL)
    throw new Error("Missing server database connection.");
  const url = new URL(process.env.DATABASE_URL);
  if (!url.hostname.endsWith(".pooler.supabase.com"))
    return new pg.Client({ connectionString: url.href });
  // pg replaces the entire ssl object when sslmode appears in the URI.
  url.searchParams.delete("sslmode");
  return new pg.Client({
    connectionString: url.href,
    connectionTimeoutMillis: 10000,
    ssl: { ca: supabaseCA, rejectUnauthorized: true },
  });
}

export async function withDatabase(email, run) {
  const client = databaseClient();
  await client.connect();
  try {
    return await runTransaction(client, email, run);
  } finally {
    await client.end();
  }
}
export async function runTransaction(client, email, run) {
  try {
    await client.query("begin");
    // Serialize stock checks and writes across concurrent cooperative requests.
    await client.query("select pg_advisory_xact_lock(7442101)");
    const db = repository(client);
    const actor = await resolveActor(db, { email });
    if (actor.member?.status !== "active")
      throw new Error("Ask a cooperative officer to activate your membership.");
    const result = await run(db, actor);
    if (result?.error) throw result.error;
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
