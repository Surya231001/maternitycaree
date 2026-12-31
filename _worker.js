var c=`You turn a question about a group of clinics into keywords. Answer with one short line of keywords and nothing else.
Use only these words:
numbers: revenue, leads, lead to book, bookings, book to done, no shows, rescheduled, cancellations, patients seen, done to purchase, lead to purchase, revenue per visit, slots booked, doctor hours, days worked, medicines bought, tests bought, therapy, came back
cuts: by clinic, by doctor, by diagnosis, by concern, by source, by weekday, by consultation type
shape: highest, lowest, trend, daily, weekly, monthly, why, compare, insights, reasons leads not booked
Copy any clinic name, doctor name, condition or dates from the question unchanged.
If the question is not about clinic performance, answer: none
Examples:
"are we losing people after they ring us" -> lead to book trend
"who is sitting idle in Kengeri" -> lowest slots booked by doctor Kengeri
"is my ad money wasted" -> lead to purchase by source
"write me a poem" -> none`,d=/[^a-z0-9 .,-]/gi;function l(o){let n=String(o??"").split(`
`)[0].replace(/^.*->/,"").replace(d,"").trim().slice(0,120);return!n||/^none\b/i.test(n)?null:n}var p="@cf/meta/llama-3.1-8b-instruct-fast",m={async fetch(o,n){let s=new URL(o.url),e=(r,a)=>Response.json(a,{status:r,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});if(s.pathname!=="/api/understand")return e(404,{error:"Not found."});if(o.method!=="POST"||o.headers.get("origin")!==s.origin)return e(403,{error:"Not allowed."});let i=await o.text();if(i.length>1e3)return e(413,{error:"That is too long."});let t="";try{t=String(JSON.parse(i).question??"").trim().slice(0,300)}catch{return e(400,{error:"Send a question."})}if(!t||!n.AI)return e(200,{keywords:null});try{let r=await Promise.race([n.AI.run(p,{max_tokens:40,temperature:0,messages:[{role:"system",content:c},{role:"user",content:t}]}),new Promise((a,u)=>setTimeout(()=>u(new Error("slow")),6e3))]);return e(200,{keywords:l(r.response)})}catch{return e(200,{keywords:null})}}};export{m as default};
