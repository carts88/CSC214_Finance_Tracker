import { readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { Client } from "@neondatabase/serverless";

const requestedPath = process.argv[2];
if (!requestedPath) {
	throw new Error("Usage: node db/run-sql.mjs <db SQL file>");
}

const dbDirectory = resolve("db");
const sqlPath = resolve(requestedPath);
const relativePath = relative(dbDirectory, sqlPath);
if (
	isAbsolute(relativePath) ||
	relativePath === ".." ||
	relativePath.startsWith(`..${sep}`)
) {
	throw new Error("SQL file must be inside the db directory");
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
	throw new Error("DATABASE_URL is not set");
}

const sql = await readFile(sqlPath, "utf8");
const client = new Client(connectionString);
let connected = false;

try {
	await client.connect();
	connected = true;
	await client.query(sql);
	console.info(`Executed db/${relativePath} successfully.`);
} catch (error) {
	const message =
		error instanceof Error
			? error.message.replaceAll(connectionString, "[redacted database URL]")
			: "Unknown database error";
	console.error(`Failed to execute db/${relativePath}: ${message}`);
	process.exitCode = 1;
} finally {
	if (connected) await client.end();
}
