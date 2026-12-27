import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { PRODUCTS, RARE_PARTS_REQUESTS, SHOPS } from '../data/mockData';
import { useAuth } from './AuthContext';
import { apiRequest } from '../services/apiClient';
import { marketplaceApi } from '../services/marketplaceApi';

const MarketplaceContext = createContext();

export const MarketplaceProvider = ({ children }) => {
  const { user, isLoggedIn, authSource, showToast } = useAuth();
  const isApiAuthenticated = Boolean(isLoggedIn && authSource === 'api');

  const [products, setProducts] = useState(() => {
    const saved = localStorage.getItem('partsbondhu_products');
    return saved ? JSON.parse(saved) : PRODUCTS;
  });
  const [shopsList, setShopsList] = useState(SHOPS);
  const [catalogSource, setCatalogSource] = useState('demo-fallback');

  const refreshCatalog = useCallback(async () => {
    try {
      const [firstProdRes, shopsRes] = await Promise.allSettled([
        apiRequest('/products?limit=100&page=1'),
        marketplaceApi.discoverShops(),
      ]);
      if (
        firstProdRes.status === 'fulfilled' &&
        firstProdRes.value?.success &&
        Array.isArray(firstProdRes.value.data) &&
        firstProdRes.value.data.length > 0
      ) {
        let allItems = [...firstProdRes.value.data];
        const totalPages = Math.min(10, Number(firstProdRes.value.meta?.totalPages || 1));
        if (totalPages > 1) {
          const rest = await Promise.allSettled(
            Array.from({ length: totalPages - 1 }, (_, i) =>
              apiRequest(`/products?limit=100&page=${i + 2}`)
            )
          );
          for (const r of rest) {
            if (r.status === 'fulfilled' && r.value?.success && Array.isArray(r.value.data)) {
              allItems = allItems.concat(r.value.data);
            }
          }
        }
        // Deduplicate by id in case pagination overlaps
        const seen = new Set();
        const uniqueItems = allItems.filter((item) => {
          if (!item?.id || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
        setProducts(uniqueItems);
        setCatalogSource('mysql-database');
      }
      if (shopsRes.status === 'fulfilled' && shopsRes.value?.success && Array.isArray(shopsRes.value.data?.shops) && shopsRes.value.data.shops.length > 0) {
        setShopsList(shopsRes.value.data.shops);
      }
    } catch {
      setCatalogSource('demo-fallback');
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Cart (empty by default for new guest visitors — never pre-populated with demo user items)
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('partsbondhu_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [serverCartSummary, setServerCartSummary] = useState(null);

  // Wishlist (empty by default for guests)
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('partsbondhu_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Saved addresses (never pre-seeded with a demo user's personal info)
  const [addresses, setAddresses] = useState([]);

  // Rare Parts Requests
  const [rareRequests, setRareRequests] = useState(() => {
    try {
      const saved = localStorage.getItem('partsbondhu_rare_requests');
      return saved ? JSON.parse(saved) : RARE_PARTS_REQUESTS;
    } catch {
      return RARE_PARTS_REQUESTS;
    }
  });

  // Orders history (never pre-seeded with a demo user's personal orders)
  const [orders, setOrders] = useState(() => {
    try {
      const saved = localStorage.getItem('partsbondhu_orders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [language, setLanguage] = useState(() => localStorage.getItem('partsbondhu_lang') || 'en');
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiInitialQuery, setAiInitialQuery] = useState('');

  // Public hydration of Rare Parts Requests
  const refreshRareRequests = useCallback(async () => {
    try {
      const res = await marketplaceApi.getRareRequests();
      if (res?.success && Array.isArray(res.data?.requests)) {
        setRareRequests(res.data.requests);
      }
    } catch {
      // keep local demo requests if offline
    }
  }, []);

  useEffect(() => {
    refreshRareRequests();
  }, [refreshRareRequests]);

  const prevAuthRef = React.useRef(isApiAuthenticated);

  // Sync user-owned resources from backend when authenticated via JWT
  const syncAuthenticatedUserData = useCallback(async () => {
    if (!isApiAuthenticated) {
      setServerCartSummary(null);
      setAddresses([]);
      setOrders([]);
      if (prevAuthRef.current) {
        setCart([]);
        setWishlist([]);
        localStorage.removeItem('partsbondhu_cart');
        localStorage.removeItem('partsbondhu_wishlist');
        localStorage.removeItem('partsbondhu_orders');
      }
      prevAuthRef.current = false;
      return;
    }
    prevAuthRef.current = true;

    try {
      const [cartRes, wishRes, addrRes, ordRes] = await Promise.allSettled([
        marketplaceApi.getCart(),
        marketplaceApi.getWishlist(),
        marketplaceApi.getAddresses(),
        marketplaceApi.getOrders(),
      ]);

      if (cartRes.status === 'fulfilled' && cartRes.value?.data) {
        const mapped = (cartRes.value.data.items || []).map((item) => ({
          cartItemId: item.id,
          product: item.product,
          quantity: item.quantity,
          isAvailable: item.isAvailable,
          stockExceeded: item.stockExceeded,
        }));
        setCart(mapped);
        setServerCartSummary(cartRes.value.data.summary || null);
      }

      if (wishRes.status === 'fulfilled' && wishRes.value?.data?.productIds) {
        setWishlist(wishRes.value.data.productIds);
      }

      if (addrRes.status === 'fulfilled' && Array.isArray(addrRes.value?.data?.addresses)) {
        setAddresses(addrRes.value.data.addresses);
      }

      if (ordRes.status === 'fulfilled' && Array.isArray(ordRes.value?.data?.orders)) {
        setOrders(ordRes.value.data.orders);
      }
    } catch {
      // fail silently to local fallback
    }
  }, [isApiAuthenticated]);

  useEffect(() => {
    syncAuthenticatedUserData();
  }, [syncAuthenticatedUserData, user?.id]);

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

  const applyServerCart = (cartData) => {
    const mapped = (cartData.items || []).map((item) => ({
      cartItemId: item.id,
      product: item.product,
      quantity: item.quantity,
      isAvailable: item.isAvailable,
      stockExceeded: item.stockExceeded,
    }));
    setCart(mapped);
    setServerCartSummary(cartData.summary || null);
  };

  // Cart operations
  const addToCart = async (product, quantity = 1) => {
    if (isApiAuthenticated) {
      try {
        const res = await marketplaceApi.addCartItem(product.id, quantity);
        if (res?.data) {
          applyServerCart(res.data);
          showToast(`Added "${product.name.slice(0, 28)}..." to cart!`);
          return true;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Unable to add item to cart.', 'error');
          return false;
        }
      }
    }

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.product.id === product.id);
      if (existingIndex > -1) {
        const updated = [...prevCart];
        updated[existingIndex] = { ...updated[existingIndex], quantity: updated[existingIndex].quantity + quantity };
        showToast(`Updated quantity for "${product.name.slice(0, 28)}..."`);
        return updated;
      }
      showToast(`Added "${product.name.slice(0, 28)}..." to cart!`);
      return [...prevCart, { product, quantity }];
    });
    return true;
  };

  const removeFromCart = async (productId) => {
    const existing = cart.find((item) => item.product.id === productId);
    if (isApiAuthenticated && existing?.cartItemId) {
      try {
        const res = await marketplaceApi.removeCartItem(existing.cartItemId);
        if (res?.data) {
          applyServerCart(res.data);
          showToast('Item removed from cart', 'info');
          return;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Could not remove item.', 'error');
          return;
        }
      }
    }

    setCart((prev) => prev.filter((item) => item.product.id !== productId));
    showToast('Item removed from cart', 'info');
  };

  const updateCartQuantity = async (productId, newQty) => {
    if (newQty <= 0) {
      return removeFromCart(productId);
    }

    const existing = cart.find((item) => item.product.id === productId);
    if (isApiAuthenticated && existing?.cartItemId) {
      try {
        const res = await marketplaceApi.updateCartItem(existing.cartItemId, newQty);
        if (res?.data) {
          applyServerCart(res.data);
          return;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Stock limit reached.', 'error');
          return;
        }
      }
    }

    setCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity: newQty } : item))
    );
  };

  const clearCart = async () => {
    if (isApiAuthenticated) {
      try {
        const res = await marketplaceApi.clearCart();
        if (res?.data) {
          applyServerCart(res.data);
          return;
        }
      } catch {
        // fallback local clear
      }
    }
    setCart([]);
    setServerCartSummary(null);
  };

  const cartSubtotal =
    serverCartSummary?.subtotal ?? cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const cartDeliveryFee =
    serverCartSummary?.deliveryFee ?? (cart.length > 0 ? (cartSubtotal >= 10000 ? 0 : 120) : 0);
  const cartTotal = serverCartSummary?.total ?? cartSubtotal + cartDeliveryFee;
  const cartCount = serverCartSummary?.itemCount ?? cart.reduce((acc, item) => acc + item.quantity, 0);

  // Wishlist operations
  const toggleWishlist = async (productId) => {
    const exists = wishlist.includes(productId);
    if (isApiAuthenticated) {
      try {
        const res = exists
          ? await marketplaceApi.removeWishlistItem(productId)
          : await marketplaceApi.addWishlistItem(productId);
        if (res?.data?.productIds) {
          setWishlist(res.data.productIds);
          showToast(exists ? 'Removed from Wishlist' : 'Added to your Wishlist!', exists ? 'info' : 'success');
          return;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Wishlist action failed.', 'error');
          return;
        }
      }
    }

    setWishlist((prev) => {
      if (prev.includes(productId)) {
        showToast('Removed from Wishlist', 'info');
        return prev.filter((id) => id !== productId);
      }
      showToast('Added to your Wishlist!');
      return [...prev, productId];
    });
  };

  const isWishlisted = (productId) => wishlist.includes(productId);

  // Addresses operations
  const addAddress = async (payload) => {
    if (isApiAuthenticated) {
      const res = await marketplaceApi.createAddress(payload);
      if (res?.data?.address) {
        await syncAuthenticatedUserData();
        showToast('Delivery address saved.');
        return res.data.address;
      }
    }
    const localAddr = { ...payload, id: Date.now() };
    setAddresses((prev) => (payload.isDefault ? [localAddr, ...prev.map((a) => ({ ...a, isDefault: false }))] : [...prev, localAddr]));
    showToast('Delivery address saved (demo mode).');
    return localAddr;
  };

  const updateAddress = async (id, payload) => {
    if (isApiAuthenticated) {
      const res = await marketplaceApi.updateAddress(id, payload);
      if (res?.data?.address) {
        await syncAuthenticatedUserData();
        showToast('Delivery address updated.');
        return res.data.address;
      }
    }
    setAddresses((prev) =>
      prev.map((a) => {
        if (a.id === id) return { ...a, ...payload };
        return payload.isDefault ? { ...a, isDefault: false } : a;
      })
    );
    return null;
  };

  const deleteAddress = async (id) => {
    if (isApiAuthenticated) {
      const res = await marketplaceApi.deleteAddress(id);
      if (res?.data?.addresses) {
        setAddresses(res.data.addresses);
        showToast('Address removed.', 'info');
        return;
      }
    }
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('Address removed.', 'info');
  };

  // Product management (merchant/seller)
  const addProduct = async (newProductData, { isIndividual = false } = {}) => {
    if (isApiAuthenticated && ['merchant', 'individual_seller', 'admin'].includes(user?.role)) {
      const res = isIndividual || user?.role === 'individual_seller'
        ? await marketplaceApi.createSellerListing(newProductData)
        : await marketplaceApi.createMerchantProduct(newProductData);
      if (res?.data?.product) {
        await refreshCatalog();
        showToast(res.message || `New spare part listed: ${res.data.product.name}`);
        return res.data.product;
      }
    }

    const createdProduct = {
      ...newProductData,
      id: `pb-${Date.now().toString().slice(-4)}`,
      rating: 5.0,
      reviewsCount: 0,
      inStock: true,
      isFeatured: false,
      isPopular: false,
    };
    setProducts((prev) => [createdProduct, ...prev]);
    showToast(`New spare part listed: ${createdProduct.name}`);
    return createdProduct;
  };

  const updateProduct = async (productId, updatedFields) => {
    if (isApiAuthenticated && ['merchant', 'individual_seller', 'admin'].includes(user?.role)) {
      const res =
        user?.role === 'individual_seller'
          ? await marketplaceApi.updateSellerListing(productId, updatedFields)
          : await marketplaceApi.updateMerchantProduct(productId, updatedFields);
      if (res?.data?.product) {
        await refreshCatalog();
        showToast('Product updated in database!');
        return res.data.product;
      }
    }

    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...updatedFields } : p)));
    showToast('Product updated successfully!');
    return null;
  };

  const deleteProduct = async (productId) => {
    if (isApiAuthenticated && ['merchant', 'individual_seller', 'admin'].includes(user?.role)) {
      try {
        if (user?.role === 'individual_seller') {
          await marketplaceApi.deleteSellerListing(productId);
        } else {
          await marketplaceApi.deleteMerchantProduct(productId);
        }
        await refreshCatalog();
        showToast('Product listing removed', 'info');
        return true;
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Unable to remove listing.', 'error');
          return false;
        }
      }
    }

    setProducts((prev) => prev.filter((p) => p.id !== productId));
    showToast('Product listing removed', 'info');
    return true;
  };

  // Rare Parts Requests Operations
  const addRareRequest = async (requestData) => {
    if (isApiAuthenticated) {
      try {
        const res = await marketplaceApi.createRareRequest(requestData);
        if (res?.data?.request) {
          await refreshRareRequests();
          showToast('Rare parts request published to nationwide seller network!');
          return res.data.request;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Failed to publish rare part request.', 'error');
          throw err;
        }
      }
    }

    const newReq = {
      ...requestData,
      id: `REQ-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toISOString().split('T')[0],
      status: 'pending',
      offers: [],
    };
    setRareRequests((prev) => [newReq, ...prev]);
    showToast('Rare parts request published to nationwide seller network!');
    return newReq;
  };

  const addOfferToRequest = async (requestId, offerData) => {
    if (isApiAuthenticated) {
      try {
        const res = await marketplaceApi.submitRareOffer(requestId, offerData);
        if (res?.data?.offer) {
          await refreshRareRequests();
          showToast('Your quote has been saved and sent to the buyer!');
          return res.data.offer;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Unable to submit offer.', 'error');
          throw err;
        }
      }
    }

    const newOffer = {
      ...offerData,
      id: `OFF-${Date.now().toString().slice(-4)}`,
      status: 'pending',
      date: new Date().toISOString().split('T')[0],
    };
    setRareRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, status: 'offers_received', offers: [...req.offers, newOffer] } : req
      )
    );
    showToast('Your offer has been sent to the buyer!');
    return newOffer;
  };

  const acceptRareOffer = async (offerId) => {
    if (isApiAuthenticated) {
      try {
        const res = await marketplaceApi.updateRareOffer(offerId, { action: 'accept' });
        if (res?.data?.offer) {
          await refreshRareRequests();
          showToast('Offer accepted! Request marked fulfilled.');
          return res.data.offer;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Only the request owner can accept this offer.', 'error');
          return null;
        }
      }
    }

    setRareRequests((prev) =>
      prev.map((req) => {
        if (!req.offers?.some((o) => o.id === offerId)) return req;
        return {
          ...req,
          status: 'fulfilled',
          offers: req.offers.map((o) => ({
            ...o,
            status: o.id === offerId ? 'accepted' : 'declined',
          })),
        };
      })
    );
    showToast('Offer accepted! Seller will contact you.');
    return null;
  };

  // Place & Cancel Order
  const placeOrder = async (orderData) => {
    if (isApiAuthenticated) {
      const payload = {
        addressId: orderData.addressId || undefined,
        deliveryAddress: orderData.address || orderData.deliveryAddress,
        shippingCity: orderData.shippingCity || orderData.district || 'Dhaka',
        recipientName: orderData.recipientName,
        recipientPhone: orderData.recipientPhone,
        paymentMethod: orderData.paymentMethod || 'cod',
        deliveryMethod: orderData.deliveryMethod || 'courier',
        notes: orderData.notes,
        items:
          cart.length > 0
            ? cart.map((i) => ({ productId: i.product.id, quantity: i.quantity }))
            : undefined,
      };
      const res = await marketplaceApi.createOrder(payload);
      if (res?.data?.order) {
        await Promise.all([syncAuthenticatedUserData(), refreshCatalog()]);
        showToast(`Order #${res.data.order.id} placed successfully!`);
        return res.data.order;
      }
    }

    const newOrder = {
      id: `ORD-${Math.floor(10000 + Math.random() * 90000)}`,
      date: new Date().toISOString().split('T')[0],
      items: cart.map((i) => ({
        name: i.product.name,
        price: i.product.price,
        quantity: i.quantity,
        partNumber: i.product.partNumber,
      })),
      subtotal: cartSubtotal,
      deliveryFee: cartDeliveryFee,
      total: cartTotal,
      status: 'pending',
      paymentMethod: orderData.paymentMethod || 'cod',
      paymentStatus: orderData.paymentMethod === 'cod' ? 'unpaid' : 'pending_verification',
      deliveryAddress: orderData.address || 'Dhaka, Bangladesh',
      trackingNumber: `PB-BD-${Math.floor(100000 + Math.random() * 900000)}`,
    };

    setOrders((prev) => [newOrder, ...prev]);
    clearCart();
    showToast(`Order #${newOrder.id} placed successfully!`);
    return newOrder;
  };

  const cancelOrder = async (orderId, reason = 'Cancelled by customer') => {
    if (isApiAuthenticated) {
      try {
        const res = await marketplaceApi.cancelOrder(orderId, reason);
        if (res?.data?.order) {
          await Promise.all([syncAuthenticatedUserData(), refreshCatalog()]);
          showToast(`Order #${orderId} cancelled and stock restored.`, 'info');
          return res.data.order;
        }
      } catch (err) {
        if (!err.isNetworkError) {
          showToast(err.message || 'Unable to cancel order.', 'error');
          throw err;
        }
      }
    }

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled', cancelledReason: reason } : o))
    );
    showToast(`Order #${orderId} cancelled.`, 'info');
    return null;
  };

  const toggleLanguage = () => setLanguage((prev) => (prev === 'en' ? 'bn' : 'en'));
  const formatPrice = (amount) => `৳${Number(amount || 0).toLocaleString('en-IN')}`;
  const openAiWithQuery = (query) => {
    setAiInitialQuery(query);
    setIsAiOpen(true);
  };

  return (
    <MarketplaceContext.Provider
      value={{
        products,
        catalogSource,
        refreshCatalog,
        shops: shopsList,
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
        addresses,
        addAddress,
        updateAddress,
        deleteAddress,
        addProduct,
        updateProduct,
        deleteProduct,
        rareRequests,
        refreshRareRequests,
        addRareRequest,
        addOfferToRequest,
        acceptRareOffer,
        orders,
        placeOrder,
        cancelOrder,
        syncAuthenticatedUserData,
        language,
        toggleLanguage,
        formatPrice,
        isAiOpen,
        setIsAiOpen,
        aiInitialQuery,
        setAiInitialQuery,
        openAiWithQuery,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
};

export const useMarketplace = () => useContext(MarketplaceContext);
