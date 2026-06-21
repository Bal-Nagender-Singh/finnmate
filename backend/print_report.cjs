const { Client } = require('pg');
const db_url = "postgresql://neondb_owner:npg_icy2dk6VqjTW@ep-proud-unit-ahb3a41h-pooler.c-3.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

async function run() {
  const client = new Client({ connectionString: db_url });
  await client.connect();
  const res = await client.query("SELECT id, ticker, company_name, report_json FROM saved_reports WHERE id = 47;");
  if (res.rows.length > 0) {
    console.log(JSON.stringify(res.rows[0], null, 2));
  } else {
    console.log("No report found with ID 47");
  }
  await client.end();
}
run().catch(console.error);
