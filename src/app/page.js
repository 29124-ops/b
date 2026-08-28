'use client';

import { useState, useEffect } from 'react';
import { initialProducts } from '../data/products';

export default function POSPage() {
  const [products, setProducts] = useState(initialProducts);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ทั้งหมด');

  const addToCart = (product) => {
    if (product.stock <= 0) return;
    setCart(prev => {
      const exist = prev.find(item => item.id === product.id);
      if (exist) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const filtered = products.filter(p => {
    const matchCat = category === 'ทั้งหมด' || p.category === category;
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.code.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const subtotal = cart.reduce((sum, i) => sum + (i.sale_price * i.quantity), 0);

  return (
    <div style={{ padding: '1.5rem', maxWidth: '1400px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1>🌿 BB Organic POS</h1>
        <div>ตะกร้า: {cart.length} รายการ (ยอดรวม ฿{subtotal})</div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1.2rem' }}>
        {filtered.map(p => (
          <div key={p.id} style={{ background: '#fff', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <img src={p.image} alt={p.name} style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '8px' }} />
            <h3 style={{ fontSize: '1rem', marginTop: '0.5rem' }}>{p.name}</h3>
            <p style={{ color: '#2d6a4f', fontWeight: 'bold' }}>฿{p.sale_price}</p>
            <button onClick={() => addToCart(p)} style={{ width: '100%', padding: '0.5rem', background: '#2d6a4f', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', marginTop: '0.5rem' }}>
              + ใส่ตะกร้า
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
