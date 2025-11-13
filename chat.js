import axios from 'axios';

let ipCounts = {};
const WINDOW_MS = 60*1000;
const MAX_PER_WINDOW = 20;
setInterval(()=>{ipCounts={};}, WINDOW_MS);

export default async function handler(req,res){
  if(req.method!=='POST') return res.status(405).end();
  const { message } = req.body;
  if(!message) return res.status(400).json({ error:'message required' });

  const ip = req.headers['x-real-ip']||req.headers['x-forwarded-for']||req.socket.remoteAddress||'anon';
  ipCounts[ip]=(ipCounts[ip]||0)+1;
  if(ipCounts[ip]>MAX_PER_WINDOW) return res.status(429).json({ error:'rate limit' });

  const OPENAI_KEY = process.env.OPENAI_API_KEY;
  if(!OPENAI_KEY) return res.status(500).json({ error:'Server not configured' });

  try{
    const system = process.env.IGUANA_SYSTEM_PROMPT || "You are Iguana — helpful assistant.";

    const payload={
      model:"gpt-4o-mini",
      messages:[
        { role:"system", content:system },
        { role:"user", content:message }
      ],
      max_tokens:800,
      temperature:0.2
    };

    const apiRes = await axios.post('https://api.openai.com/v1/chat/completions', payload, {
      headers:{
        Authorization:`Bearer ${OPENAI_KEY}`,
        'Content-Type':'application/json'
      },
      timeout:30000
    });

    const reply = apiRes.data.choices?.[0]?.message?.content ?? "No reply";
    res.status(200).json({ reply });
  } catch(err){
    console.error(err.response?.data||err.message||err);
    res.status(500).json({ error:'LLM error' });
  }
}
