import React, { createContext, useContext, useState, useEffect } from 'react';
import { PRODUCTS, RARE_PARTS_REQUESTS, SHOPS } from '../data/mockData';
import { useAuth } from './AuthContext';

const MarketplaceContext = createContext();

export const MarketplaceProvider = ({ children }) => {
  const { showToast } = useAuth();

  // Products
  const [products, setProducts] = useState(() => {
    const saved = localStorage.getItem('partsbondhu_products');
    return saved ? JSON.parse(saved) : PRODUCTS;
  });

  // Cart
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem('partsbondhu_cart');
    return saved ? JSON.parse(saved) : [
      {
        product: PRODUCTS[0], // Yamaha brake pad
        quantity: 2
      },
      {
        product: PRODUCTS[2], // Honda horn
        quantity: 1
      }
    ];
  });

  // Wishlist
  const [wishlist, setWishlist] = useState(() => {
    const saved = localStorage.getItem('partsbondhu_wishlist');
    return saved ? JSON.parse(saved) : ['pb-001', 'pb-005'];
  });

  // Rare Parts Requests
  const [rareRequests, setRareRequests] = useState(() => {
    const saved = localStorage.getItem('partsbondhu_rare_requests');
    return saved ? JSON.parse(saved) : RARE_PARTS_REQUESTS;
  });

  // Orders history
  const [orders, setOrders] = useState(() => {
    const saved = localStorage.getItem('partsbondhu_orders');
    return saved ? JSON.parse(saved) : [
      {
        id: 'ORD-99201',
        date: '2026-11-20',
        items: [
          { name: 'Yamaha FZ-S V2/V3 Genuine Rear Disc Brake Pad Set', price: 1350, quantity: 1, partNumber: '2FB-W0046-00' }
        ],
        subtotal: 1350,
        deliveryFee: 120,
        total: 1470,
        status: 'Delivered',
        paymentMethod: 'bKash Online',
        deliveryAddress: 'House 14, Road 5, Mirpur DOHS, Dhaka',
        trackingNumber: 'REDX-DH-884920'
      },
      {
        id: 'ORD-98842',
        date: '2026-11-12',
        items: [
          { name: 'Bajaj Pulsar 150 Heavy-Duty Clutch Plate Kit', price: 1850, quantity: 1, partNumber: 'DH-101-081' },
          { name: 'Honda CB Hornet Loud Waterproof Electric Horn', price: 780, quantity: 2, partNumber: '38110-KVE-901' }
        ],
        subtotal: 3410,
        deliveryFee: 150,
        total: 3560,
        status: 'Processing',
        paymentMethod: 'Cash on Delivery',
        deliveryAddress: 'House 14, Road 5, Mirpur DOHS, Dhaka',
        trackingNumber: 'STEAD-BD-441092'
      }
    ];
  });

  // Language: 'en' | 'bn'
  const [language, setLanguage] = useState(() => {
    return localStorage.getItem('partsbondhu_lang') || 'en';
  });

  // AI Assistant Drawer
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiInitialQuery, setAiInitialQuery] = useState('');

  // Persist states
  useEffect(() => {
    localStorage.setItem('partsbondhu_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('partsbondhu_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('partsbondhu_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    localStorage.setItem('partsbondhu_rare_requests', JSON.stringify(rareRequests));
  }, [rareRequests]);

  useEffect(() => {
    localStorage.setItem('partsbondhu_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('partsbondhu_lang', language);
  }, [language]);

  // Cart operations
  const addToCart = (product, quantity = 1) => {
    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.product.id === product.id);
      if (existingIndex > -1) {
        const updated = [...prevCart];
        updated[existingIndex].quantity += quantity;
        showToast(`Updated quantity for "${product.name.slice(0, 28)}..."`);
        return updated;
      } else {
        showToast(`Added "${product.name.slice(0, 28)}..." to cart!`);
        return [...prevCart, { product, quantity }];
      }
    });
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
    showToast('Item removed from cart', 'info');
  };

  const updateCartQuantity = (productId, newQty) => {
    if (newQty <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity: newQty } : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  // Cart calculations
  const cartSubtotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const cartDeliveryFee = cart.length > 0 ? (cartSubtotal > 5000 ? 0 : 120) : 0;
  const cartTotal = cartSubtotal + cartDeliveryFee;
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Wishlist operations
  const toggleWishlist = (productId) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      if (exists) {
        showToast('Removed from Wishlist', 'info');
        return prev.filter((id) => id !== productId);
      } else {
        showToast('Added to your Wishlist!');
        return [...prev, productId];
      }
    });
  };

  const isWishlisted = (productId) => wishlist.includes(productId);

  // Product management (for merchants/sellers/admin)
  const addProduct = (newProductData) => {
    const createdProduct = {
      ...newProductData,
      id: `pb-${Date.now().toString().slice(-4)}`,
      rating: 5.0,
      reviewsCount: 0,
      inStock: true,
      isFeatured: false,
      isPopular: false
    };
    setProducts((prev) => [createdProduct, ...prev]);
    showToast(`New spare part listed: ${createdProduct.name}`);
    return createdProduct;
  };

  const updateProduct = (productId, updatedFields) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, ...updatedFields } : p))
    );
    showToast('Product updated successfully!');
  };

  const deleteProduct = (productId) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    showToast('Product listing removed', 'info');
  };

  // Rare Parts Requests Operations
  const addRareRequest = (requestData) => {
    const newReq = {
      ...requestData,
      id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toISOString().split('T')[0],
      status: 'pending',
      offers: []
    };
    setRareRequests((prev) => [newReq, ...prev]);
    showToast('Rare parts request published to nationwide seller network!');
    return newReq;
  };

  const addOfferToRequest = (requestId, offerData) => {
    const newOffer = {
      ...offerData,
      id: `OFF-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().split('T')[0]
    };
    setRareRequests((prev) =>
      prev.map((req) => {
        if (req.id === requestId) {
          return {
            ...req,
            status: 'offers_received',
            offers: [...req.offers, newOffer]
          };
        }
        return req;
      })
    );
    showToast('Your offer has been sent to the buyer!');
    return newOffer;
  };

  // Place Order
  const placeOrder = (orderData) => {
    const newOrder = {
      id: `ORD-${Math.floor(10000 + Math.random() * 90000)}`,
      date: new Date().toISOString().split('T')[0],
      items: cart.map(i => ({
        name: i.product.name,
        price: i.product.price,
        quantity: i.quantity,
        partNumber: i.product.partNumber
      })),
      subtotal: cartSubtotal,
      deliveryFee: cartDeliveryFee,
      total: cartTotal,
      status: 'Processing',
      paymentMethod: orderData.paymentMethod || 'Cash on Delivery',
      deliveryAddress: orderData.address || 'Dhaka, Bangladesh',
      trackingNumber: `PB-BD-${Math.floor(100000 + Math.random() * 900000)}`
    };

    setOrders((prev) => [newOrder, ...prev]);
    clearCart();
    showToast(`Order #${newOrder.id} placed successfully!`);
    return newOrder;
  };

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'en' ? 'bn' : 'en'));
  };

  const formatPrice = (amount) => {
    return `৳${Number(amount).toLocaleString('en-IN')}`;
  };

  const openAiWithQuery = (query) => {
    setAiInitialQuery(query);
    setIsAiOpen(true);
  };

  return (
    <MarketplaceContext.Provider
      value={{
        products,
        shops: SHOPS,
        cart,
        cartCount,
        cartSubtotal,
        cartDeliveryFee,
        cartTotal,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        wishlist,
        toggleWishlist,
        isWishlisted,
        addProduct,
        updateProduct,
        deleteProduct,
        rareRequests,
        addRareRequest,
        addOfferToRequest,
        orders,
        placeOrder,
        language,
        toggleLanguage,
        formatPrice,
        isAiOpen,
        setIsAiOpen,
        aiInitialQuery,
        setAiInitialQuery,
        openAiWithQuery
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
};

export const useMarketplace = () => useContext(MarketplaceContext);
