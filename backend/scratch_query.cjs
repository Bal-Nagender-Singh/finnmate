const { Client } = require('pg');

const db_url = "postgresql://neondb_owner:npg_icy2dk6VqjTW@ep-proud-unit-ahb3a41h-pooler.c-3.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

async function run() {
  const client = new Client({ connectionString: db_url });
  await client.connect();

  const res = await client.query("SELECT id, ticker, company_name, overall_score, recommendation, created_at FROM saved_reports ORDER BY created_at DESC;");
  console.log("Saved Reports list:");
  for (const row of res.rows) {
    console.log(`ID: ${row.id} | Ticker: ${row.ticker} | Name: ${row.company_name} | Score: ${row.overall_score} | Rec: ${row.recommendation} | Created: ${row.created_at}`);
  }

  await client.end();
}

run().catch(console.error);
