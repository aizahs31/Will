// Print every record the live page uses. Run: npm run read
import { pub, name, KEYS } from "./common.ts";
console.log(name, "resolver", await pub.getEnsResolver({ name }));
for (const key of KEYS) console.log(key.padEnd(22), await pub.getEnsText({ name, key }));
