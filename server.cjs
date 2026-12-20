// Retirement notice for the original Render Node service. No data access.
require("node:http").createServer((req,res)=>{
 if(req.url==="/live")return res.end("Retired");
 res.writeHead(410).end("This endpoint is retired. Open https://washconnect-akash.vercel.app");
}).listen(process.env.PORT||8080)
