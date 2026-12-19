import {it,expect} from 'vitest'
import {seed} from '../src/mock/seed'
import {stats} from '../src/domain/model'
import {mutate} from '../src/domain/commands'
import {allowed} from '../src/api'
function setup(){
const d=seed()
function run(action:string,p:unknown){mutate(d,action,p,'admin')}
run('products.create',{id:'',name:'A',sku:'A',threshold:5,stock:12,priceFen:8000,active:true,category:0,image:0})
const a=d.products[0],b=d.products.find(p=>p.stock>15)!
const line={productId:a.id,qty:10}
const draft={customerId:'C1',lines:[line]}
return {a,b,d,run,draft,line}
}
it('PRD A: 12 + 3, reserve nothing, ship once, count only completed revenue',()=>{
const {a,d,run,draft}=setup(),total=stats(d,30).total
run('inventory.in',{productId:a.id,qty:3,reason:'sample'})
expect(a.stock).toBe(15)
run('orders.create',draft)
const key=d.orders[0].id
expect(a.stock).toBe(15)
run('orders.ship',key)
expect(a.stock).toBe(5)
expect(stats(d,30).low).toContain(a)
expect(stats(d,30).total).toBe(total)
expect(()=>run('orders.ship',key)).toThrow('conflict')
expect(a.stock).toBe(5)
run('orders.complete',key)
expect(stats(d,30).total-total).toBe(80000)
expect(JSON.parse(JSON.stringify(d)).logs[0].after).toBe(5)
})
it('competing orders roll back every line',()=>{
const {a,b,d,run,draft,line}=setup()
run('orders.create',{...draft,lines:[{productId:b.id,qty:2},line]})
const target=d.orders[0]
run('orders.create',draft);run('orders.ship',d.orders[0].id)
const before=structuredClone(d)
expect(()=>run('orders.ship',target.id)).toThrow('stockError')
expect(d).toEqual(before)
expect(a.stock).toBe(2)
})
it('cancellation and linked delete',()=>{
const {d,a,run,draft}=setup()
run('orders.create',draft);run('orders.cancel',d.orders[0].id)
expect(a.stock).toBe(12)
expect(()=>run('products.delete',[a.id])).toThrow('blocked')
expect(()=>run('customers.delete','C1')).toThrow('blocked')
})
it('merge duplicate lines and reject overcommit, invalid inputs',()=>{
const {d,a,run,draft,line}=setup()
expect(()=>run('orders.create',{...draft,lines:[line,line]})).toThrow('stockError')
expect(()=>run('inventory.out',{productId:a.id,qty:13,reason:'x'})).toThrow('stockError')
expect(()=>run('products.create',{...a,id:'',sku:' a '})).toThrow('duplicate')
expect(()=>run('customers.create',{name:'x',email:'xx',phone:''})).toThrow('invalid')
run('orders.create',{...draft,lines:[line,{...line,qty:1}]})
expect(d.orders[0].lines[0].qty).toBe(11)
})
it('ledger matches stock and actors have distinct access',()=>{
const db=seed()
for(const p of db.products)expect(db.logs.filter(l=>l.productId===p.id).reduce((n,l)=>n+l.delta,0)).toBe(p.stock)
expect(allowed(db,'admin','roles')).toBe(true)
expect(allowed(db,'sales','orders.ship')).toBe(false)
expect(allowed(db,'warehouse','orders.ship')).toBe(true)
})
