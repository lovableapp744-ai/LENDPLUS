require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const path = require("path");
const app = express();
const port = Number(process.env.PORT || 3000);
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "../frontend")));
const products = [
 { id:"short-term", name:"Short-term loan", minAmountKes:1000, maxAmountKes:10000, minTermDays:7, maxTermDays:30, status:"terms_pending" },
 { id:"flexible", name:"Flexible loan", minAmountKes:5000, maxAmountKes:50000, minTermDays:30, maxTermDays:180, status:"terms_pending" }
];
app.get("/api/health", (_req,res)=>res.json({status:"ok",app:"FASTLEND"}));
app.get("/api/products", (_req,res)=>res.json({currency:"KES",products,notice:"Illustrative ranges only. Final pricing and availability require company approval."}));
app.post("/api/applications", (_req,res)=>res.status(503).json({error:"Online applications are not enabled yet.",message:"FASTLEND is completing its compliance and security setup."}));
app.get("*", (_req,res)=>res.sendFile(path.join(__dirname,"../frontend/index.html")));
app.listen(port,()=>console.log(`FASTLEND listening on ${port}`));
