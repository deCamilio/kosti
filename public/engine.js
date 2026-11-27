// Правила игры. Общий код: работает и в браузере, и на сервере.
(function(root){
const E={
 BASE:{1:1000,2:200,3:300,4:400,5:500,6:600}, // тройка; каждая следующая такая же кость удваивает
 STR:[[[1,2,3,4,5,6],1500],[[2,3,4,5,6],750],[[1,2,3,4,5],500]],
 solve(c){
  if(c.every((x,i)=>!i||!x))return 0;let best=-1;
  for(const[fs,p]of this.STR)if(fs.every(f=>c[f]>0)){const d=c.slice();fs.forEach(f=>d[f]--);const r=this.solve(d);if(r>=0)best=Math.max(best,r+p)}
  const f=c.findIndex((x,i)=>i&&x>0);
  for(let k=1;k<=c[f];k++){let p;if(k>=3)p=this.BASE[f]*2**(k-3);else if(f==1)p=100*k;else if(f==5)p=50*k;else continue;
   const d=c.slice();d[f]-=k;const r=this.solve(d);if(r>=0)best=Math.max(best,r+p)}
  return best},
 cnt(v){const c=[0,0,0,0,0,0,0];v.forEach(x=>c[x]++);return c},
 score(vals){return Math.max(0,this.solve(this.cnt(vals)))},
 canScore(vals){const c=this.cnt(vals);return c[1]>0||c[5]>0||c.some(x=>x>=3)}
};
if(typeof module!=='undefined')module.exports=E;else root.Engine=E;
})(this);
