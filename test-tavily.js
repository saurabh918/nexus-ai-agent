
import "dotenv/config";
import { webSearch } from "./src/tools/webSearch.js";

const result = await webSearch("Latest AI news");

console.log(JSON.stringify(result, null, 2));
