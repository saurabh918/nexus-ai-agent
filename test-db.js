
import "dotenv/config";
import pool from "./src/config/db.js";

try {
  const result = await pool.query("SELECT NOW() AS current_time");

  console.log("Neon PostgreSQL Connected Successfully!");
  console.log("Database Time:", result.rows[0].current_time);
} catch (error) {
  console.error("Database Connection Failed:", error.message);
} finally {
  await pool.end();
}
