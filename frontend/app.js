const amount=document.querySelector("#amount"),range=document.querySelector("#range"),term=document.querySelector("#term");
const fmt=n=>new Intl.NumberFormat("en-KE",{maximumFractionDigits:0}).format(n);
function calculate(source){
 let value=Number(source==="range"?range.value:amount.value);
 value=Math.min(50000,Math.max(1000,Number.isFinite(value)?value:1000));
 amount.value=value;range.value=value;
 const days=Number(term.value);
 // Illustrative simple interest, prorated at 18% per 30-day month. Not an approved customer rate.
 const interest=value*0.18*(days/30);
 document.querySelector("#principal").textContent="KES "+fmt(value);
 document.querySelector("#total").textContent="KES "+fmt(value+interest);
 document.querySelector("#interest").textContent="KES "+fmt(interest);
 document.querySelector("#days").textContent=days+" days";
}
if(amount&&range&&term){amount.addEventListener("input",()=>calculate("amount"));range.addEventListener("input",()=>calculate("range"));term.addEventListener("change",()=>calculate("amount"));calculate("amount");}
const year=document.querySelector("#year");if(year)year.textContent=new Date().getFullYear();