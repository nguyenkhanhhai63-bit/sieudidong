import { S3Client, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { isAdmin } from '../admin-auth.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!(await isAdmin(req))) return res.status(401).json({error:'Unauthorized'});
 const {R2_ACCOUNT_ID:a,R2_ACCESS_KEY_ID:k,R2_SECRET_ACCESS_KEY:s,R2_BUCKET_NAME:b,R2_PUBLIC_URL:u}=process.env;
 if(![a,k,s,b,u].every(x=>x?.trim())) return res.status(503).json({error:'Thiếu cấu hình R2'});
 const client=new S3Client({region:'auto',endpoint:`https://${a.trim()}.r2.cloudflarestorage.com`,credentials:{accessKeyId:k.trim(),secretAccessKey:s.trim()},maxAttempts:2});
 try{
 if(req.method==='GET'){await client.send(new ListObjectsV2Command({Bucket:b.trim(),MaxKeys:1}));return res.json({ok:true,configured:true,cloudName:b.trim()});}
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
 const data=Buffer.from(String(body?.data||''),'base64');
 if(data.length<12||data.length>2500000)return res.status(400).json({error:'Ảnh vượt giới hạn 2,5 MB hoặc không hợp lệ'});
 const webp=data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP';
 const jpeg=data[0]===255&&data[1]===216&&data[2]===255;
 if(!webp&&!jpeg)return res.status(400).json({error:'Chỉ hỗ trợ WebP hoặc JPEG'});
 const key=`images/${randomUUID()}.${webp?'webp':'jpg'}`;
 await client.send(new PutObjectCommand({Bucket:b.trim(),Key:key,Body:data,ContentType:webp?'image/webp':'image/jpeg',CacheControl:'public, max-age=31536000, immutable'}));
 return res.json({ok:true,secure_url:u.trim().replace(/\/+$/,'')+'/'+key,public_id:'r2:'+key,bytes:data.length});
 }catch(e){console.error('R2 image operation:',e.name);return res.status(502).json({error:'R2 không phản hồi hoặc quyền truy cập chưa đúng: '+(e.name||'Error')});}finally{client.destroy()}
}
