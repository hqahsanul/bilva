// Run inside the API container that accepted the login request. No HTTP code lookup.
import {createHash} from "node:crypto";
import {readFile,unlink} from "node:fs/promises";
import {join} from "node:path";
const [role,identity]=process.argv.slice(2);
if(!["admin","shopper"].includes(role)||!identity||!process.env.OTP_LOCAL_DIR)throw Error("Expected admin or shopper, then email or mobile");
const target=identity.includes("@")?identity.trim().toLowerCase():"+91"+identity.replace(/\D/g,"").slice(-10);
const file=join(process.env.OTP_LOCAL_DIR,createHash("sha256").update(role+"_login:"+target).digest("hex"));
const value=JSON.parse(await readFile(file,"utf8"));
await unlink(file);
if(value.expires<=Date.now())throw Error("Expired. Request a new code.");
console.log(value.code);
