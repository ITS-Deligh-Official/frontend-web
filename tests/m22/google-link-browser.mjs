// Actual rendered native form, synthetic session and local mock upstream only.
// No live account, Google token, or production request.
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
const {chromium}=await import(pathToFileURL(process.env.M22_PLAYWRIGHT_PATH).href);

const origin="https://delighcampus.itsdeligh.com";
const local="http://127.0.0.1:3199";
const synthetic="synthetic.session.signature";
const password="m22-synthetic-password";
let received=0;
const backend=http.createServer(async(req,res)=>{
  if(req.url!=="/api/v1/users/me/google-link/initiate"||req.method!=="POST"){res.writeHead(404).end();return;}
  const chunks=[];for await(const c of req)chunks.push(c);
  if(req.headers.origin===origin&&req.headers.authorization==="Bearer "+synthetic&&Buffer.concat(chunks).toString()===password)received++;
  res.writeHead(403).end();
});
await new Promise(resolve=>backend.listen(3198,"127.0.0.1",resolve));
const server=spawn("node",["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3199"],{
  env:{...process.env,FRONTEND_ORIGIN:origin,BACKEND_API_URL:"http://127.0.0.1:3198/api",
    ROLE_COOKIE_SECRET:"synthetic-ci-only-secret-not-for-production-use",DELIGH_GOOGLE_LINK_ENABLED:"true",
    SESSION_COOKIE_NAME:"deligh_session",DELIGH_LOCAL_HTTP:"false"},
  stdio:"inherit"
});
let browser;
try{
  let ready=false;
  for(let i=0;i<60;i++){try{if((await fetch(local+"/login")).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,1000));}
  assert(ready,"Next server ready");
  for(const hostile of ["null","https://invalid.example"]){
    const response=await fetch(local+"/api/auth/google-link/initiate",{method:"POST",redirect:"manual",
      headers:{Origin:hostile,"Content-Type":"application/x-www-form-urlencoded",Cookie:"deligh_session="+synthetic},
      body:new URLSearchParams({password})});
    assert.equal(response.status,403,"Unsafe origin remains blocked");
  }
  assert.equal(received,0);
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({serviceWorkers:"block"});
  await context.addCookies([{name:"deligh_session",value:synthetic,url:origin,secure:true,httpOnly:true,sameSite:"Lax"}]);
  const page=await context.newPage();
  let posted=false;
  await page.route("**/*",async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==origin){await route.abort();return;}
    const headers=await request.allHeaders();
    delete headers.host; delete headers["content-length"];
    if(url.pathname==="/api/auth/google-link/initiate"&&request.method()==="POST"){
      assert.equal(headers.origin,origin,"Native form preserves exact same origin");
      posted=true;
    }
    const response=await route.fetch({url:local+url.pathname+url.search,headers,maxRedirects:0});
    if(url.pathname==="/api/auth/google-link/initiate"&&request.method()==="POST")assert.equal(response.status(),303);
    await route.fulfill({response});
  });
  await page.goto(origin+"/account-security/google");
  await page.locator("#link-password").fill(password);
  await page.getByRole("button",{name:"Continue to Google"}).click();
  await page.waitForURL(origin+"/account-security/google?result=denied");
  assert(posted);
  assert.equal(received,1,"Same-origin form reached the synthetic backend exactly once");
  console.log("PASS: rendered browser form reaches backend; foreign and null origin remain rejected.");
}finally{
  await browser?.close();server.kill("SIGTERM");backend.close();
}
