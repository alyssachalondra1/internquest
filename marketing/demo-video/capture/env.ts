/* Loads .env, then demo.secret (same KEY=value format) for values .env leaves out.
   demo.secret exists because some tools refuse to write files named .env. */
import path from "node:path"
import { config } from "dotenv"

const ROOT = path.join(import.meta.dirname, "..")
config({ path: path.join(ROOT, ".env"), quiet: true })
config({ path: path.join(ROOT, "demo.secret"), quiet: true })
