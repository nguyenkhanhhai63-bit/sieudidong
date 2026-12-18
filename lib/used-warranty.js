import { redisCommand } from "./redis.js";

export function normalizeReceiptPhone(value){
  return String(value??"").replace(/\D/g,"").replace(/^84(?=\d{9,10}$)/,"0");
}

export function receiptKey(phone){
  return "sdd:warranty:used:v1:"+phone;
}

export async function readUsedReceipts(phone){
  const rows=await redisCommand(["HVALS",receiptKey(phone)]);
  return rows.map(JSON.parse).filter(row=>!row.voided);
}
