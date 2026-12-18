import { randomUUID } from "node:crypto";
import { isAdmin } from "../admin-auth.js";
import { redisCommand } from "../redis.js";
import { normalizeReceiptPhone, receiptKey } from "../used-warranty.js";

const text=(value,max=160)=>String(value??"").trim().slice(0,max);

export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="POST") return res.status(405).json({error:"Phương thức không được hỗ trợ."});
  if(!(await isAdmin(req))) return res.status(401).json({error:"Vui lòng đăng nhập quản trị."});
  const body=req.body||{};
  if(body.action==="list"){
    try{
      const keys=new Set();
      let cursor="0";
      do{
        const [next, batch]=await redisCommand(["SCAN",cursor,"MATCH",receiptKey("*"),"TYPE","hash","COUNT","200"]);
        cursor=String(next);
        for(const key of batch)keys.add(key);
      }while(cursor!=="0");
      const all=[...keys];
      const receipts=[];
      for(let i=0;i<all.length;i+=25){
        const batches=await Promise.all(all.slice(i,i+25).map(key=>redisCommand(["HVALS",key])));
        for(const raw of batches.flat()){
          const doc=JSON.parse(raw);
          if(doc?.id&&doc?.phone)receipts.push(doc);
        }
      }
      receipts.sort((left,right)=>String(right.date||"").localeCompare(String(left.date||""))||right.id.localeCompare(left.id));
      return res.status(200).json({ok:true,receipts});
    }catch{
      return res.status(503).json({error:"Chưa tải được danh sách phiếu đã lưu. Hãy thử lại."});
    }
  }
  const phone=normalizeReceiptPhone(body.phone);
  const id=text(body.id,40).toLowerCase();
  if(!/^0[0-9]{8,10}$/.test(phone)||!/^mc-[0-9a-f]{32}$/.test(id)){
    return res.status(400).json({error:"Số điện thoại hoặc mã phiếu không hợp lệ."});
  }
  const key=receiptKey(phone);
  if(body.action==="get"){
    const raw=await redisCommand(["HGET",key,id]);
    const doc=raw&&JSON.parse(raw);
    if(!doc||doc.voided)return res.status(404).json({error:"Phiếu không tồn tại hoặc đã hủy."});
    return res.status(200).json({ok:true,receipt:doc});
  }
  const lock=key+":"+id+":write-lock";
  const lockId=randomUUID();
  const acquired=await redisCommand(["SET",lock,lockId,"NX","EX","60"]);
  if(!acquired)return res.status(409).json({error:"Phiếu đang được xử lý. Hãy thử lại sau."});
  try{
    if(body.action==="save"){
      const doc={id,phone};
      for(const field of ["customer","name","memory","color","rom","condition","battery","imei","accessories","note"]){
        doc[field]=text(body[field],field==="note"?1000:240);
      }
      doc.date=text(body.date,10);
      doc.months=Number(body.months);
      doc.price=Number(body.price);
      const purchase=new Date(doc.date+"T00:00:00Z");
      if(!doc.customer||!doc.name||!/^\d{4}-\d{2}-\d{2}$/.test(doc.date)||
        !Number.isFinite(+purchase)||purchase.toISOString().slice(0,10)!==doc.date||
        ![0,1,3,6,12].includes(doc.months)||!Number.isSafeInteger(doc.price)||doc.price<0){
        return res.status(400).json({error:"Kiểm tra họ tên, tên máy, ngày bán, giá và thời hạn bảo hành."});
      }
      const existing=await redisCommand(["HGET",key,id]);
      const saved=existing ? JSON.parse(existing) : doc;
      if(saved.voided)return res.status(404).json({error:"Phiếu đã hủy."});
      await redisCommand(["HSETNX",key,id,JSON.stringify(saved)]);
    }else if(body.action!=="get"&&body.action!=="void"){
      return res.status(400).json({error:"Thao tác không hợp lệ."});
    }

    const raw=await redisCommand(["HGET",key,id]);
    const doc=raw && JSON.parse(raw);
    if(!doc||doc.voided) return res.status(404).json({error:"Phiếu không tồn tại hoặc đã hủy."});
    if(body.action==="void"){
      const cancelled={...doc,voided:true};
      await redisCommand(["HSET",key,id,JSON.stringify(cancelled)]);
      return res.status(200).json({ok:true});
    }
    return res.status(200).json({ok:true,receipt:doc});
  }catch(error){
    return res.status(503).json({error:"Chưa lưu được phiếu. Hãy thử lại."});
  }finally{
    await redisCommand(["EVAL","if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",1,lock,lockId]).catch(()=>{});
  }
}
