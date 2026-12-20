
import { redisCommand } from "../redis.js";
import { isAdmin } from "../admin-auth.js";

const KEY="ai:chat:training:v3";

const DEFAULTS={
  chatRewriteMode:"always",
  chatVoicePreset:"casual",
  chatReasoningEnabled:true,
  chatInstructions:"Tư vấn ngắn gọn, bình dân, dễ hiểu. Luôn tự đọc hiểu kiến thức đã được đào tạo và suy luận theo đúng tình huống khách hỏi, tuyệt đối không copy-paste câu trả lời có sẵn một cách máy móc. Chủ động trả lời ngay khi hệ thống có dữ liệu. Hỏi thêm nhu cầu chỉ khi câu hỏi chưa đủ rõ. Không đẩy khách sang nhân viên nếu AI có thể trả lời từ dữ liệu website hoặc thông tin shop.",
  chatWelcomeMessage:"Chào bạn, cần tìm máy tầm giá nào hoặc muốn hỏi gì về Siêu Di Động?",
  chatWelcomeMessages:"Chào b nha, b đang cần tìm máy tầm giá nào á?\nHello b, cần mình tư vấn máy nào nè?\nChào b nha, b đang quan tâm máy nào để mình xem cho?\nB cần tìm máy tầm bao nhiêu tiền nè, mình tư vấn cho nha?\nChào b, cần hỏi gì về máy cứ nhắn mình nha.",
  chatWelcomePrompt:"Tự nghĩ 1 câu chào mở đầu ngắn gọn như nhân viên trẻ đang trực chat. Mỗi lần phải diễn đạt khác nhau, tự nhiên, thân thiện, có thể viết tắt nhẹ và hỏi khách đang cần tìm máy/tầm giá hoặc cần hỗ trợ gì. Không ghi tên nhân viên, không quảng cáo dài, không emoji.",
  chatStoreFacts:"Website: sieudidong.vn. Khu vực: Quy Nhơn. Zalo tư vấn: 0353105423. Shop có hỗ trợ trả góp qua công ty tài chính; thông tin đơn vị và hồ sơ lấy theo cấu hình Trả góp trong quản trị.",
  chatTechnicalKnowledge:"ROM / phần mềm: Khi khách hỏi ROM gốc, ROM Việt hóa, ROM quốc tế, OTA, bootloader, cập nhật hoặc hạ ROM thì phải trả lời đúng câu hỏi kỹ thuật trước; không tự báo giá, tồn kho hay cấu hình nếu khách không hỏi. Không được suy đoán khả năng can thiệp của từng model nếu kiến thức Shop chưa ghi rõ. Nếu còn phụ thuộc tình trạng ROM/bootloader hiện tại thì nói cần kiểm tra máy trước. Khi thao tác ROM có khả năng mất dữ liệu thì nhắc khách sao lưu nếu thật sự liên quan. Máy chưa có Tiếng Việt shop hỗ trợ cài miễn phí; up ROM quốc tế phí 500k.",
  chatHandoffRules:"Chỉ chuyển sang nhân viên khi khách chủ động yêu cầu gặp người thật, cần giữ/chốt máy, cần ảnh thực tế, thương lượng riêng, hoặc dữ liệu cần thiết thực sự không có trong hệ thống. Giá, tồn kho, bảo hành, trả góp, địa chỉ, giờ mở cửa và chính sách nếu đã có dữ liệu thì AI phải tự trả lời.",
  chatSuggestions:"Máy dưới 10 triệu | Tư vấn giúp tôi máy dưới 10 triệu đang còn hàng\nPin trâu | Máy nào pin trâu đang còn hàng?\nChụp ảnh đẹp | Tôi cần máy chụp ảnh đẹp, tư vấn giúp tôi\nThông tin shop | Siêu Di Động ở đâu và liên hệ mua hàng thế nào?",
  chatMessageStyle:"Nhắn như nhân viên trẻ đang trực shop: câu ngắn, tự nhiên, có thể viết tắt nhẹ như ko, đc, b, xíu; dùng nha, nè, á vừa phải; không văn phong tổng đài; mỗi ý ngắn tách thành một tin riêng.",
  chatBadge:"Trợ lý ảo",chatOnline:"Đang trực tuyến",
  chatStaffNames:"Hải\nMinh Đang\nTiến",
  chatTypingEnabled:true,
  chatInitialDelayMin:2800,
  chatInitialDelayMax:4500,
  chatBubbleDelayMin:1500,
  chatBubbleDelayMax:2800,
  chatInterMessageMin:900,
  chatInterMessageMax:1800
};

function clean(v,max){
  return String(v??"")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"")
    .replace(/\r\n?/g,"\n")
    .trim()
    .slice(0,max);
}

function clampNum(v,min,max,fallback){
  const n=Number(v);
  return Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n))):fallback;
}

function normalize(body={}){
  let initialMin=clampNum(body.chatInitialDelayMin,300,15000,DEFAULTS.chatInitialDelayMin);
  let initialMax=clampNum(body.chatInitialDelayMax,300,20000,DEFAULTS.chatInitialDelayMax);
  let bubbleMin=clampNum(body.chatBubbleDelayMin,250,10000,DEFAULTS.chatBubbleDelayMin);
  let bubbleMax=clampNum(body.chatBubbleDelayMax,250,12000,DEFAULTS.chatBubbleDelayMax);
  let interMin=clampNum(body.chatInterMessageMin,100,8000,DEFAULTS.chatInterMessageMin);
  let interMax=clampNum(body.chatInterMessageMax,100,10000,DEFAULTS.chatInterMessageMax);
  if(initialMax<initialMin) [initialMin,initialMax]=[initialMax,initialMin];
  if(bubbleMax<bubbleMin) [bubbleMin,bubbleMax]=[bubbleMax,bubbleMin];
  if(interMax<interMin) [interMin,interMax]=[interMax,interMin];
  const rewriteModes=["always","repeat","off"];
  const voicePresets=["casual","brief","formal","custom"];
  return {
    chatRewriteMode:rewriteModes.includes(String(body.chatRewriteMode))?String(body.chatRewriteMode):DEFAULTS.chatRewriteMode,
    chatVoicePreset:voicePresets.includes(String(body.chatVoicePreset))?String(body.chatVoicePreset):DEFAULTS.chatVoicePreset,
    chatReasoningEnabled:body.chatReasoningEnabled!==false,
    chatInstructions:clean(body.chatInstructions,4000)||DEFAULTS.chatInstructions,
    chatWelcomeMessage:clean(body.chatWelcomeMessage,500)||DEFAULTS.chatWelcomeMessage,
    chatWelcomeMessages:clean(body.chatWelcomeMessages,4000)||clean(body.chatWelcomeMessage,500)||DEFAULTS.chatWelcomeMessages,
    chatWelcomePrompt:clean(body.chatWelcomePrompt,3000)||DEFAULTS.chatWelcomePrompt,
    chatStoreFacts:clean(body.chatStoreFacts,2500)||DEFAULTS.chatStoreFacts,
    chatTechnicalKnowledge:clean(body.chatTechnicalKnowledge,6000)||DEFAULTS.chatTechnicalKnowledge,
    chatHandoffRules:clean(body.chatHandoffRules,1500)||DEFAULTS.chatHandoffRules,
    chatSuggestions:clean(body.chatSuggestions,4000)||DEFAULTS.chatSuggestions,
    chatMessageStyle:clean(body.chatMessageStyle,3000)||DEFAULTS.chatMessageStyle,
    chatBadge:clean(body.chatBadge,22)||"Trợ lý ảo",chatOnline:clean(body.chatOnline,36)||"Đang trực tuyến",
      chatStaffNames:clean(body.chatStaffNames,1000)||DEFAULTS.chatStaffNames,
    chatTypingEnabled:body.chatTypingEnabled!==false,
    chatInitialDelayMin:initialMin,
    chatInitialDelayMax:initialMax,
    chatBubbleDelayMin:bubbleMin,
    chatBubbleDelayMax:bubbleMax,
    chatInterMessageMin:interMin,
    chatInterMessageMax:interMax
  };
}

async function readSaved(){
  const raw=await redisCommand(["GET",KEY]);
  if(!raw) return {...DEFAULTS};
  try{
    return {...DEFAULTS,...JSON.parse(raw)};
  }catch(_){
    return {...DEFAULTS};
  }
}

export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, max-age=0");
  res.setHeader("Pragma","no-cache");

  if(!(await isAdmin(req))){
    return res.status(401).json({error:"Unauthorized"});
  }

  if(req.method==="GET"){
    return res.status(200).json({
      ok:true,
      settings:await readSaved(),
      storage:"ai:chat:training:v3"
    });
  }

  if(req.method==="POST"){
    try{
      const settings=normalize(req.body||{});
      const encoded=JSON.stringify(settings);

      await redisCommand(["SET",KEY,encoded]);

      const raw=await redisCommand(["GET",KEY]);
      if(!raw){
        return res.status(500).json({error:"Redis không đọc lại được dữ liệu AI chat vừa lưu."});
      }

      let saved;
      try{ saved=JSON.parse(raw); }
      catch(_){
        return res.status(500).json({error:"Dữ liệu AI chat trên Redis không hợp lệ."});
      }

      const fields=["chatRewriteMode","chatVoicePreset","chatReasoningEnabled","chatInstructions","chatWelcomeMessage","chatWelcomeMessages","chatWelcomePrompt","chatStoreFacts","chatTechnicalKnowledge","chatHandoffRules","chatSuggestions","chatMessageStyle","chatStaffNames","chatBadge","chatOnline","chatTypingEnabled","chatInitialDelayMin","chatInitialDelayMax","chatBubbleDelayMin","chatBubbleDelayMax","chatInterMessageMin","chatInterMessageMax"];
      const mismatch=fields.find(k=>String(saved[k]??"")!==String(settings[k]??""));
      if(mismatch){
        return res.status(500).json({
          error:"Redis chưa lưu đúng mục: "+mismatch,
          field:mismatch
        });
      }

      return res.status(200).json({
        ok:true,
        persisted:true,
        verified:true,
        settings:{...DEFAULTS,...saved},
        storage:"ai:chat:training:v3"
      });
    }catch(err){
      console.error("AI chat training save:",err?.message||err);
      return res.status(500).json({
        error:"Không lưu được Đào tạo AI: "+(err?.message||"Redis error")
      });
    }
  }

  if(req.method==="DELETE"){
    await redisCommand(["DEL",KEY]);
    return res.status(200).json({ok:true,settings:{...DEFAULTS}});
  }

  res.setHeader("Allow","GET, POST, DELETE");
  return res.status(405).json({error:"Method not allowed"});
}
