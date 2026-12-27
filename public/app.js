const API = '/api';
let token = localStorage.getItem('shopToken') || '';
let cart = JSON.parse(localStorage.getItem('shopCart') || '[]');
let products = [];
const $ = (id) => document.getElementById(id);
function message(text) { $('message').textContent = text; }
function saveCart() { localStorage.setItem('shopCart', JSON.stringify(cart)); $('cartCount').textContent = cart.reduce((n,x)=>n+x.quantity,0); }
async function request(url, options={}) {
  const res = await fetch(API+url, { ...options, headers:{ 'Content-Type':'application/json', ...(token?{Authorization:'Bearer '+token}:{}), ...(options.headers||{}) }});
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}
async function loadProducts() {
  try {
    products = await request('/products');
    $('products').innerHTML = products.map(p=>`
      <article class="card">
        <img class="product-image" src="${p.image || ''}" alt="${p.name}" onerror="this.style.display='none'">
        <p class="muted">${p.category} · ${p.stock} in stock</p>
        <h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description)}</p>
        <strong>₹${p.price}</strong>
        <p><button onclick="addToCart('${p._id}')">Add to cart</button></p>
      </article>`).join('') || '<p>No products yet. Click “Load sample products”.</p>';
  } catch(e) { message(e.message); }
}
function escapeHtml(s='') { return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function addToCart(id) {
  const p=products.find(x=>x._id===id); if(!p) return;
  const existing=cart.find(x=>x.productId===id);
  if(existing) existing.quantity++; else cart.push({productId:id, name:p.name, price:p.price, quantity:1});
  saveCart(); renderCart(); message(p.name+' added to cart.');
}
function changeQty(id, delta) {
  const item=cart.find(x=>x.productId===id); if(!item) return;
  item.quantity+=delta; if(item.quantity<1) cart=cart.filter(x=>x.productId!==id);
  saveCart(); renderCart();
}
function renderCart() {
  $('cartItems').innerHTML=cart.map(x=>`<div class="row"><span>${escapeHtml(x.name)} × ${x.quantity}</span><span>₹${x.price*x.quantity}</span><span><button class="secondary" onclick="changeQty('${x.productId}',-1)">−</button> <button class="secondary" onclick="changeQty('${x.productId}',1)">+</button></span></div>`).join('') || '<p class="muted">Your cart is empty.</p>';
  $('cartTotal').textContent='Total: ₹'+cart.reduce((n,x)=>n+x.price*x.quantity,0);
}
$('authForm').addEventListener('submit', async e=>{
  e.preventDefault();
  try {
    const data=await request('/auth/'+$('authMode').value,{method:'POST',body:JSON.stringify({name:$('name').value,email:$('email').value,password:$('password').value})});
    token=data.token; localStorage.setItem('shopToken',token); $('authStatus').textContent='Logged in as '+data.user.name; message('Login successful.');
  } catch(err){ message(err.message); }
});
$('authMode').addEventListener('change',e=>$('nameWrap').classList.toggle('hidden',e.target.value==='login'));
$('logout').onclick=()=>{token='';localStorage.removeItem('shopToken');$('authStatus').textContent='Not logged in';message('Logged out.');};
$('seed').onclick=async()=>{try{const d=await request('/products/seed',{method:'POST'});message(d.message);loadProducts();}catch(e){message(e.message);}};
$('search').addEventListener('input',async e=>{
  try { products=await request('/products?search='+encodeURIComponent(e.target.value)); $('products').innerHTML=products.map(p=>`<article class="card"><img class="product-image" src="${p.image}" alt=""><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description)}</p><strong>₹${p.price}</strong><p><button onclick="addToCart('${p._id}')">Add to cart</button></p></article>`).join(''); } catch(err){message(err.message);}
});
$('checkout').onclick=async()=>{
  if(!token){message('Please log in before checkout.');return;}
  if(!cart.length){message('Your cart is empty.');return;}
  const address=$('address').value.trim(); if(!address){message('Enter your delivery address.');return;}
  try {const data=await request('/orders',{method:'POST',body:JSON.stringify({items:cart.map(x=>({productId:x.productId,quantity:x.quantity})),address})});cart=[];saveCart();renderCart();message(data.message);loadProducts();}
  catch(e){message(e.message);}
};
if(token) $('authStatus').textContent='You have an active saved session';
saveCart(); renderCart(); loadProducts();
