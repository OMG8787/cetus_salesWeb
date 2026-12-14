// 假 claude -p（測試用，CLAUDE_EXE 指到這支）：依提示詞內容回固定的結構化結果（stream-json）
let p='';process.stdin.on('data',d=>p+=d);process.stdin.on('end',()=>{
  let out;
  if(/潛在客戶/.test(p)) out={companies:[
    {name:'鑫堡股份有限公司',website:'https://cetus.com.tw',category:'c',products:'p',reason:'r',peerRisk:false,sourceUrl:'s',mailTemplate:'equip',mailSubject:'S1',mailBody:'B1',email:'a@x.com',emails:['b@x.com']},
    {name:'新公司',nameEn:'NewCo',website:'new.com',taxId:'111',category:'c',products:'p',reason:'r',peerRisk:true,sourceUrl:'s',mailTemplate:'user',mailSubject:'S2',mailBody:'B2'},
    {name:'丙',website:'c.com',category:'c',products:'p',reason:'r',peerRisk:false,sourceUrl:'s',mailTemplate:'zzz',mailSubject:'S3',mailBody:'B3'}],note:'n'};
  else if(/抽出每封信/.test(p)) out={items:[{mail:0,model:'CAM-500',listPrice:9000,currency:'nt'},{mail:0,model:'NEW-1',listPrice:100,currency:'TWD',note:'含稅'},{mail:1,model:'new-1',listPrice:120,currency:'TWD'},{mail:1,model:'',listPrice:5,currency:'TWD'},{mail:9,model:'X',listPrice:1,currency:'TWD'},{mail:1,model:'USD-2',listPrice:0,currency:'USD'},{mail:1,model:'OC-01',listPrice:50,currency:'USD'}]};
  else out={products:[{model:'NEW-1',found:true,supplierModel:'N1',category:'相機',specs:{Brand:'B',FPS:' '},specList:[{name:'n',value:'v'}],sourceUrl:'u'}]};
  console.log(JSON.stringify({type:'assistant',message:{content:[{type:'tool_use',name:'WebSearch',input:{query:'q'}}]}}));
  console.log(JSON.stringify({type:'result',structured_output:out,usage:{input_tokens:1,output_tokens:2},total_cost_usd:0.01,num_turns:1}));
});
