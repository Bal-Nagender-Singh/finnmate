const { Client } = require('pg');

const db_url = "postgresql://neondb_owner:npg_icy2dk6VqjTW@ep-proud-unit-ahb3a41h-pooler.c-3.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

async function run() {
  const client = new Client({ connectionString: db_url });
  await client.connect();

  console.log("Saved Reports:");
  const resReports = await client.query("SELECT id, ticker, company_name, overall_score, recommendation, created_at FROM saved_reports ORDER BY created_at DESC LIMIT 5;");
  console.log(resReports.rows);

  console.log("\nSearch History:");
  const resHistory = await client.query("SELECT id, query, ticker, searched_at FROM search_history ORDER BY searched_at DESC LIMIT 10;");
  console.log(resHistory.rows);

  await client.end();
}

run().catch(console.error);
