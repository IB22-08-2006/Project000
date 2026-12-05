// Starts setup from an empty database. With SQLite the database is a single file,
// so deleting it is the reset; prisma migrate deploy recreates it right after.
import { rmSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "file:./dev.db";
if (!url.startsWith("file:")) {
  console.error(`Not resetting ${url}: only a SQLite file database can be reset this way`);
  process.exit(1);
}

const file = url.slice("file:".length);
for (const path of [file, `${file}-journal`, `${file}-wal`, `${file}-shm`]) {
  rmSync(path, { force: true });
}
console.log(`Reset ${file}`);
