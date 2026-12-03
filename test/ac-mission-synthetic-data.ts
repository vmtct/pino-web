/** Test-only generated data. No real catalogue or real asset keys. */
export const missions=["M1","M2","M3","M4"].flatMap((tier,i)=>Array.from({length:[16,8,8,4][i]},(_,n)=>({
 code:"VER-"+tier+"-"+String(n+1).padStart(2,"0"),tier,status:"Draft",title:"TEST ONLY",name:"TEST ONLY",subject:"illustration",format:"TEST",plsValue:[50,60,100,300][i],sessions:1,media:"TEST",brief:"TEST",challenge:"TEST",materialRequirement:"TEST"
})));
