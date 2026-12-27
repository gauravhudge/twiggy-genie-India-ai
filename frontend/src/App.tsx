
import { useEffect, useState } from 'react'
import './App.css'
import MainLayout from './components/layout/MainLayout'
import ProfilePanel from './components/ProfilePanel'

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
).replace(/\/$/, '')

type Message = {
  role: 'user' | 'assistant'
  content: string
}

type Restaurant = {
  restaurant_id: string
  name: string
  city?: string
  cuisine?: string
  rating?: number
  is_open?: boolean
  address?: string
}

type Dish = {
  dish_id: string
  name: string
  price: number
  veg_type?: string
  is_jain_friendly?: boolean
  allergens?: string[]
  description?: string
}

type CartItem = Dish & {
  quantity: number
  subtotal: number
}

type OrderPreview = {
  confirmation_id: string
  restaurant: string
  items: {
    name: string
    quantity: number
    subtotal: number
  }[]
  total: number
  high_value_warning: boolean
}

const suggestions = [
  'Find vegetarian food under ₹300',
  'Show me Jain-friendly restaurants',
  'Find highly rated food in Pune',
]

const readStoredArray = <T,>(key: string, fallback: T[]): T[] => {
  try {
    const value = localStorage.getItem(key)
    const parsed = value ? JSON.parse(value) : fallback
    return Array.isArray(parsed) ? parsed as T[] : fallback
  } catch {
    return fallback
  }
}

const welcomeMessages: Message[] = [{
  role: 'assistant',
  content: "Hey! I'm Twiggy Genie 🌿 Set up your food preferences and let's find something delicious!",
}]

function App() {
  const [diet, setDiet] = useState('veg')
  const [city, setCity] = useState('Pune')
  const [budget, setBudget] = useState('500')
  const [allergens, setAllergens] = useState<string[]>([])
  const [token, setToken] = useState(() => localStorage.getItem('twiggy-access-token') || '')
  const [profileLoading, setProfileLoading] = useState(false)

 const validPages = [
  'discover',
  'assistant',
  'restaurants',
  'cart',
  'orders',
  'favourites',
  'settings',
]

const [activePage, setActivePage] = useState(() => {
  const saved = localStorage.getItem('twiggy-active-page')
  return saved && validPages.includes(saved) ? saved : 'discover'
})

useEffect(() => {
  localStorage.setItem('twiggy-active-page', activePage)
}, [activePage])
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.matchMedia('(max-width: 640px)').matches)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)')
    const handleViewportChange = (event: MediaQueryListEvent) => {
      setSidebarCollapsed(event.matches)
    }
    media.addEventListener('change', handleViewportChange)
    return () => media.removeEventListener('change', handleViewportChange)
  }, [])
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
  return localStorage.getItem('twiggy-theme') === 'light' ? 'light' : 'dark'
})

useEffect(() => {
  localStorage.setItem('twiggy-theme', theme)
}, [theme])
  const [messages, setMessages] = useState<Message[]>(() => readStoredArray<Message>('twiggy-chat-messages', welcomeMessages))

  const [input, setInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [error, setError] = useState('')

  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
 const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null)
 const [selectedRestaurantId, setSelectedRestaurantId] = useState(
  () => localStorage.getItem('twiggy-selected-restaurant') || ''
)
  const [dishes, setDishes] = useState<Dish[]>([])
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [cartTotal, setCartTotal] = useState(0)

  const [restaurantLoading, setRestaurantLoading] = useState(false)
const [menuLoading, setMenuLoading] = useState(false)
const [cartLoading, setCartLoading] = useState(false)
const [trackLoading, setTrackLoading] = useState(false)
  const [pageError, setPageError] = useState('')
  const [favourites, setFavourites] = useState<string[]>(() => readStoredArray<string>('twiggy-favourites', []))
  const [orderHistory, setOrderHistory] = useState<any[]>([])

  const [preview, setPreview] = useState<OrderPreview | null>(null)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [orderId, setOrderId] = useState('')
  const [trackedOrder, setTrackedOrder] = useState<any>(null)

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  useEffect(() => {
    if (token) localStorage.setItem('twiggy-access-token', token)
    else localStorage.removeItem('twiggy-access-token')
  }, [token])

  useEffect(() => {
    localStorage.setItem('twiggy-favourites', JSON.stringify(favourites))
  }, [favourites])

  useEffect(() => {
    localStorage.setItem('twiggy-chat-messages', JSON.stringify(messages.slice(-50)))
  }, [messages])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetch(`${API_BASE}/api/profile`, { headers: authHeaders })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (response.status === 401) {
          localStorage.removeItem('twiggy-access-token')
          if (!cancelled) {
            setToken('')
            setError('Your saved session expired. Please create your profile again.')
          }
          return
        }
        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Could not restore your profile.')
        }
        if (cancelled) return
        const profile = data.profile
        setDiet(profile.diet || 'veg')
        setCity(profile.city || 'Pune')
        setBudget(String(profile.budget || 500))
        setAllergens(Array.isArray(profile.allergens) ? profile.allergens : [])
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not restore your profile.')
      })
    return () => { cancelled = true }
  // authHeaders is intentionally represented by token; this runs on session changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const toggleAllergen = (allergen: string) => {
    setAllergens((current) =>
      current.includes(allergen)
        ? current.filter((item) => item !== allergen)
        : [...current, allergen],
    )
  }

  const createProfile = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    setError('')
    setProfileLoading(true)

    try {
      let updating = Boolean(token)
      const profileBody = JSON.stringify({ diet, allergens, city, budget: Number(budget) })
      let response = await fetch(`${API_BASE}${updating ? '/api/profile' : '/api/eval/token'}`, {
        method: updating ? 'PATCH' : 'POST',
        headers: updating ? authHeaders : { 'Content-Type': 'application/json' },
        body: profileBody,
      })
      let data = await response.json().catch(() => ({}))

      // If a restored token expired, transparently create a fresh evaluation session.
      if (updating && response.status === 401) {
        localStorage.removeItem('twiggy-access-token')
        setToken('')
        updating = false
        response = await fetch(`${API_BASE}/api/eval/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: profileBody,
        })
        data = await response.json().catch(() => ({}))
      }

      if (!response.ok || !data.success || (!updating && !data.token)) {
        throw new Error(data.error || data.message || `Could not save profile (HTTP ${response.status}).`)
      }

      if (!updating) setToken(data.token)
      setMessages([
        {
          role: 'assistant',
          content: `${updating ? 'Your profile has been updated' : 'Your profile is ready'}! 🌿

Diet: ${diet}
City: ${city}
Budget: ₹${budget}
Allergens: ${allergens.length ? allergens.join(', ') : 'None selected'}

What are you craving today?`,
        },
      ])
      setActivePage('assistant')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to connect to Twiggy Genie.',
      )
    } finally {
      setProfileLoading(false)
    }
  }

  const sendMessage = async (
    event?: React.FormEvent<HTMLFormElement>,
    text?: string,
  ) => {
    event?.preventDefault()
    const message = (text ?? input).trim()

    if (!message || !token || chatLoading) return

    setError('')
    setInput('')
    setMessages((current) => [...current, { role: 'user', content: message }])
    setChatLoading(true)

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ message }),
      })

      const data = await response.json()

      if (response.status === 401) {
        localStorage.removeItem('twiggy-access-token')
        setToken('')
        throw new Error('Your session expired. Please create your food profile again.')
      }
      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || `Genie could not respond (HTTP ${response.status}).`)
      }

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: data.reply || 'Please try again.',
        },
      ])
    } catch (err) {
      // Keep the message available for retry instead of silently losing it.
      setInput((current) => current || message)
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setChatLoading(false)
    }
  }

  const loadRestaurants = async () => {
    setRestaurantLoading(true)
    setPageError('')
    setSelectedRestaurant(null)
    setDishes([])

    try {
      const response = await fetch(
        `${API_BASE}/api/restaurants?city=${encodeURIComponent(city)}`,
      )
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not load restaurants.')
      }

      setRestaurants(data.restaurants || [])
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Restaurant loading failed.')
        } finally {
      setRestaurantLoading(false)
    }
  }

  
const loadMenu = async (restaurant: Restaurant) => {
  setSelectedRestaurant(restaurant)
  setSelectedRestaurantId(restaurant.restaurant_id)
  localStorage.setItem(
    'twiggy-selected-restaurant',
    restaurant.restaurant_id
  )

  setDishes([])
  setMenuLoading(true)
  setPageError('')

  try {
    const params = new URLSearchParams()

    if (diet === 'veg' || diet === 'jain') {
      params.set('veg_type', 'veg')
    }

    if (diet === 'jain') {
      params.set('jain_only', 'true')
    }

    const response = await fetch(
      `${API_BASE}/api/restaurants/${restaurant.restaurant_id}/menu?${params.toString()}`
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Could not load menu.')
    }

    setDishes(data.dishes || [])
  } catch (error) {
    setPageError(
      error instanceof Error ? error.message : 'Could not load menu.'
    )
  } finally {
    setMenuLoading(false)
  }
}


  const loadCart = async () => {
    if (!token) return

    setCartLoading(true)
    setPageError('')

    try {
      const response = await fetch(`${API_BASE}/api/cart`, {
        headers: authHeaders,
      })
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not load cart.')
      }

      setCartItems(data.items || [])
      setCartTotal(Number(data.total || 0))
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Cart loading failed.')
    } finally {
      setCartLoading(false)
    }
  }

  const addToCart = async (dish: Dish) => {
    if (!token) {
      setPageError('Create your food profile before adding dishes to your cart.')
      return
    }

    setPageError('')

    try {
      const response = await fetch(`${API_BASE}/api/cart/items`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dish_id: dish.dish_id, quantity: 1 }),
      })
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not add dish.')
      }

      await loadCart()
      setActivePage('cart')
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Could not add dish.')
    }
  }

  const removeFromCart = async (dishId: string) => {
    try {
      const response = await fetch(
        `${API_BASE}/api/cart/items/${encodeURIComponent(dishId)}`,
        {
          method: 'DELETE',
          headers: authHeaders,
        },
      )
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not remove dish.')
      }

      await loadCart()
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Could not remove dish.')
    }
  }

  const createOrderPreview = async () => {
    setPageError('')
    setPreview(null)

    try {
      const response = await fetch(`${API_BASE}/api/orders/preview`, {
        method: 'POST',
        headers: authHeaders,
      })
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not preview order.')
      }

      setPreview(data)
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Preview failed.')
    }
  }

  const placeOrder = async () => {
    if (!preview || !deliveryAddress.trim()) {
      setPageError('Enter your delivery address first.')
      return
    }

    if (!window.confirm(`Confirm your order of ₹${preview.total}?`)) return
    if (preview.high_value_warning && !window.confirm('Additional approval required: this order exceeds ₹2,000. Do you explicitly approve this high-value order?')) return

    try {
      const response = await fetch(`${API_BASE}/api/orders/place`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          confirmation_id: preview.confirmation_id,
          delivery_address: deliveryAddress.trim(),
          high_value_approved: Boolean(preview.high_value_warning),
        }),
      })
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not place order.')
      }

      setOrderId(data.order.id)
      setTrackedOrder(data)
      setPreview(null)
      setPageError('')
      setActivePage('orders')
      await loadCart()
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Order placement failed.')
    }
  }

  const trackOrderFor = async (id: string) => {
    setTrackLoading(true)
    setPageError('')
    try {
      const response = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(id)}`, { headers: authHeaders })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not find this order')
      setTrackedOrder(data)
      setOrderId(id)
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Order tracking failed')
    } finally {
      setTrackLoading(false)
    }
  }

  const loadOrderHistory = async () => {
    if (!token) return
    try {
      const response = await fetch(`${API_BASE}/api/orders`, { headers: authHeaders })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load orders')
      setOrderHistory(data.orders || [])
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Could not load order history')
    }
  }

  const trackOrder = async () => {
    if (!orderId.trim()) {
      setPageError('Enter your order ID.')
      return
    }

    setTrackLoading(true)
    setPageError('')
    setTrackedOrder(null)

    try {
      const response = await fetch(
        `${API_BASE}/api/orders/${encodeURIComponent(orderId.trim())}`,
        { headers: authHeaders },
      )
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not find this order.')
      }

      setTrackedOrder(data)
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Order tracking failed.')
    } finally {
      setTrackLoading(false)
    }
  }

  useEffect(() => {
    if (activePage === 'restaurants') {
      loadRestaurants()
    }
    if (activePage === 'cart' && token) loadCart()
    if (activePage === 'orders' && token) loadOrderHistory()
  }, [activePage, token])


useEffect(() => {
  if (
    activePage !== 'restaurants' ||
    restaurants.length === 0 ||
    !selectedRestaurantId ||
    selectedRestaurant
  ) {
    return
  }

  const savedRestaurant = restaurants.find(
    (restaurant) =>
      restaurant.restaurant_id === selectedRestaurantId
  )

  if (savedRestaurant) {
    loadMenu(savedRestaurant)
  } else {
    localStorage.removeItem('twiggy-selected-restaurant')
    setSelectedRestaurantId('')
  }
}, [activePage, restaurants, selectedRestaurantId, selectedRestaurant])


  const chatPanel = (
    <section className="chat-panel">
      <div className="chat-header">
        <div className="genie-avatar">🌿</div>
        <div>
          <h3>Twiggy Genie</h3>
          <p><span className="status-dot" /> Your AI food companion</p>
        </div>
        <span className="ai-label">AI ASSISTANT</span>
      </div>

      <div className="chat-messages" aria-live="polite">
        {messages.map((message, index) => (
          <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}>
            {message.role === 'assistant' && (
              <div className="message-avatar">🌿</div>
            )}
            <div className="message-bubble">{message.content}</div>
          </div>
        ))}

        {chatLoading && (
          <div className="message-row assistant">
            <div className="message-avatar">🌿</div>
            <div className="message-bubble typing">Genie is thinking...</div>
          </div>
        )}
      </div>

      {!token && (
        <div className="chat-notice">
          <span>Create your food profile to start chatting with Genie.</span>
          <button type="button" onClick={() => setActivePage('discover')}>Set up profile</button>
        </div>
      )}

      {token && (
        <div className="suggestions">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={chatLoading}
              onClick={() => sendMessage(undefined, suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <form className="chat-input" onSubmit={sendMessage}>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={token ? 'Ask Genie about food...' : 'Create your profile first'}
          disabled={!token || chatLoading}
        />
        <button
          className="send-button"
          type="submit"
          disabled={!token || !input.trim() || chatLoading}
        >
          Send ➤
        </button>
      </form>

      {error && <p className="error-message">{error}</p>}
      <p className="chat-disclaimer">
        Always verify ingredient information with the restaurant.
      </p>
    </section>
  )

  const pageStyle: React.CSSProperties = {
    padding: '24px',
    minHeight: '70vh',
  }

  const cardStyle: React.CSSProperties = {
    padding: '20px',
    borderRadius: '14px',
    border: '1px solid var(--border-color, #333)',
    marginBottom: '14px',
  }

  const renderPage = () => {
    switch (activePage) {
      case 'discover':
        return (
          <main>
            <section className="hero">
              <div className="hero-content">
                <span className="eyebrow">YOUR FOOD. YOUR RULES. YOUR AI.</span>
                <h1>Eat what you love.<br /><span>We'll handle the details.</span></h1>
                <p>
                  Discover meals, respect your dietary preferences and make
                  safer food choices with your personal AI food assistant.
                </p>
                <button className="hero-link" onClick={() => setActivePage('assistant')}>
                  Meet your Genie ↓
                </button>
              </div>
              <div className="hero-decoration" aria-hidden="true">
                <span>🥗</span><span>🥑</span><span>🍜</span>
              </div>
            </section>

            <section className="workspace" id="discover">
              <div className="section-heading">
                <span className="eyebrow">YOUR PERSONAL FOOD ASSISTANT</span>
                <h2>Let's find your next favourite meal.</h2>
                <p>Set your preferences, then chat naturally with Genie.</p>
              </div>

              <div className="workspace-grid">
                <ProfilePanel
                  diet={diet}
                  setDiet={setDiet}
                  city={city}
                  setCity={setCity}
                  budget={budget}
                  setBudget={setBudget}
                  allergens={allergens}
                  toggleAllergen={toggleAllergen}
                  profileLoading={profileLoading}
                  token={token}
                  onSubmit={createProfile}
                />
                {chatPanel}
              </div>
            </section>

            <section className="features-section">
              <div className="section-heading">
                <span className="eyebrow">MADE FOR YOUR FOOD JOURNEY</span>
                <h2>More than just food discovery.</h2>
              </div>
              <div className="feature-grid">
                <article className="feature-card">
                  <span>🤖</span><h3>Genie AI</h3>
                  <p>Chat naturally and discover meals.</p>
                </article>
                <article className="feature-card">
                  <span>🥗</span><h3>SafePlate</h3>
                  <p>Dietary and allergen checks help block unsuitable dishes.</p>
                </article>
                <article className="feature-card">
                  <span>🛒</span><h3>Smart Ordering</h3>
                  <p>Review your cart and preview before confirmation.</p>
                </article>
              </div>
            </section>
          </main>
        )

      case 'assistant':
        return (
          <main style={pageStyle}>
            <h2>AI Food Assistant</h2>
            <p style={{ marginBottom: 20 }}>Chat with Twiggy Genie about your next meal.</p>
            {chatPanel}
          </main>
        )

      case 'restaurants':
        return (
          <main style={pageStyle}>
            <h2>Restaurants in {city}</h2>
            <p style={{ marginBottom: 20 }}>Explore restaurants and view their menus.</p>

            {restaurantLoading && <p>Loading restaurants...</p>}
            {pageError && <p className="error-message">{pageError}</p>}

            {!restaurantLoading && !selectedRestaurant && restaurants.map((restaurant) => (
              <article key={restaurant.restaurant_id} style={cardStyle}>
                <h3>{restaurant.name}</h3>
                <p>{restaurant.cuisine || 'Restaurant'} · {restaurant.city || city}</p>
                <p>Rating: {restaurant.rating ?? 'Not available'} · {restaurant.is_open ? 'Open' : 'Closed'}</p>
                <button
                  type="button"
                  onClick={() => loadMenu(restaurant)}
                  disabled={!restaurant.is_open}
                >
                  View menu
                </button>
                <button
                  type="button"
                  onClick={() => setFavourites((current) =>
                    current.includes(restaurant.restaurant_id)
                      ? current.filter((id) => id !== restaurant.restaurant_id)
                      : [...current, restaurant.restaurant_id],
                  )}
                  style={{ marginLeft: 10 }}
                >
                  {favourites.includes(restaurant.restaurant_id) ? '♥ Saved' : '♡ Favourite'}
                </button>
              </article>
            ))}

            {selectedRestaurant && (
              <section style={{ marginTop: 28 }}>
                <h2>{selectedRestaurant.name} — Menu</h2>
                <button
  type="button"
  className="back-to-restaurants"
  style={{ marginBottom: 22 }}
  onClick={() => {
    setSelectedRestaurant(null)
    setSelectedRestaurantId('')
    setDishes([])
    setPageError('')
    localStorage.removeItem('twiggy-selected-restaurant')
  }}
>
  Back to restaurants
</button>
                {menuLoading && <p>Loading menu...</p>}
                {!menuLoading && dishes.map((dish) => (
                  <article key={dish.dish_id} style={cardStyle}>
                    <h3>{dish.name}</h3>
                    <p>₹{dish.price} · {dish.veg_type || 'Type not specified'}</p>
                    {dish.is_jain_friendly && <p>Jain-friendly</p>}
                    {dish.allergens?.length ? (
                      <p>Allergens: {dish.allergens.join(', ')}</p>
                    ) : null}
                    <p>{dish.description}</p>
                    <button type="button" onClick={() => addToCart(dish)}>
                      Add to cart
                    </button>
                  </article>
                ))}
              </section>
            )}
          </main>
        )

      case 'cart':
        return (
          <main style={pageStyle}>
            <h2>Your Cart</h2>
            {!token && <p>Create your profile before using your cart.</p>}
            {cartLoading && <p>Loading cart...</p>}
            {pageError && <p className="error-message">{pageError}</p>}

            {token && !cartLoading && cartItems.length === 0 && (
              <p>Your cart is empty. Visit Restaurants to add dishes.</p>
            )}

            {cartItems.map((item) => (
              <article key={item.dish_id} style={cardStyle}>
                <h3>{item.name}</h3>
                <p>₹{item.price} × {item.quantity} = ₹{item.subtotal}</p>
                <button type="button" onClick={() => removeFromCart(item.dish_id)}>
                  Remove
                </button>
              </article>
            ))}

            {token && cartItems.length > 0 && (
              <section style={cardStyle}>
                <h3>Cart total: ₹{cartTotal}</h3>
                <p>Your saved budget: ₹{budget}</p>
                <button type="button" onClick={createOrderPreview}>
                  Preview order
                </button>
              </section>
            )}

            {preview && (
              <section style={cardStyle}>
                <h2>Order Preview</h2>
                <p>Restaurant: {preview.restaurant}</p>
                {preview.items.map((item, index) => (
                  <p key={index}>{item.name} × {item.quantity} — ₹{item.subtotal}</p>
                ))}
                <h3>Total: ₹{preview.total}</h3>
                {preview.high_value_warning && (
                  <p className="error-message">
                    High-value order: an additional explicit approval will be requested before placement.
                  </p>
                )}
                <label htmlFor="delivery-address">Delivery address</label>
                <textarea
                  id="delivery-address"
                  value={deliveryAddress}
                  onChange={(event) => setDeliveryAddress(event.target.value)}
                  placeholder="Enter your delivery address"
                />
                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={deliveryAddress.trim().length < 5}
                >
                  Confirm and place order
                </button>
              </section>
            )}
          </main>
        )

      
      case 'orders':
        return (
          <main style={pageStyle}>
            <h2>My Orders</h2>
            <p>Your recent orders appear here. Select an order to track its status.</p>
            {orderHistory.map((order) => (
              <article key={order.id} style={cardStyle}>
                <h3>Order #{String(order.id).slice(0, 8)}</h3>
                <p>{order.status} · ₹{order.total_amount}</p>
                <p>{new Date(order.created_at).toLocaleString()}</p>
                <button type="button" onClick={() => { setOrderId(order.id); void trackOrderFor(order.id) }}>Track this order</button>
              </article>
            ))}
            {token && orderHistory.length === 0 && <p>No orders yet.</p>}
            <p>Or enter an order ID manually:</p>

            <input
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}
              placeholder="Paste your order ID"
              style={{
                display: 'block',
                margin: '16px 0',
                maxWidth: 450,
                width: '100%',
              }}
            />

            <button
              type="button"
              onClick={trackOrder}
              disabled={!token || trackLoading || !orderId.trim()}
            >
              {trackLoading ? 'Tracking...' : 'Track order'}
            </button>

            {trackLoading && <p>Checking your order status...</p>}

            {pageError && (
              <p className="error-message">{pageError}</p>
            )}

            {trackedOrder && (
              <section style={cardStyle}>
                <h3>Order details</h3>
                <p>
                  Order ID: {trackedOrder.order?.id || trackedOrder.order?.order?.id}
                </p>
                <p>
                  Status: {trackedOrder.order?.status || trackedOrder.status || 'Placed'}
                </p>
                <p>
                  Total: ₹{trackedOrder.order?.total_amount ?? '—'}
                </p>

                {trackedOrder.items?.map((item: any, index: number) => (
                  <p key={index}>
                    {item.dish_id} × {item.quantity}
                  </p>
                ))}
              </section>
            )}
          </main>
        )


      case 'favourites':
        return (
          <main style={pageStyle}>
            <h2>Your Favourites</h2>
            <p>Your saved restaurants are kept on this device.</p>
            {favourites.length === 0 && <p>No favourites yet. Save a restaurant from the Restaurants page.</p>}
            {restaurants
              .filter((restaurant) => favourites.includes(restaurant.restaurant_id))
              .map((restaurant) => (
                <article key={restaurant.restaurant_id} style={cardStyle}>
                  <h3>{restaurant.name}</h3>
                  <p>{restaurant.cuisine || 'Restaurant'}</p>
                  <button type="button" onClick={() => {
                    setActivePage('restaurants')
                    loadMenu(restaurant)
                  }}>
                    View menu
                  </button>
                  <button
                    type="button"
                    onClick={() => setFavourites((current) =>
                      current.filter((id) => id !== restaurant.restaurant_id),
                    )}
                  >
                    Remove favourite
                  </button>
                </article>
              ))}
          </main>
        )

      case 'settings':
        return (
          <main style={pageStyle}>
            <h2>Settings & Food Preferences</h2>
            <section style={{ ...cardStyle, maxWidth: 620 }}>
              <h3>Your food preferences</h3>
              <p>Profile status: {token ? 'Connected' : 'Not created'}</p>
              <ProfilePanel
                diet={diet}
                setDiet={setDiet}
                city={city}
                setCity={setCity}
                budget={budget}
                setBudget={setBudget}
                allergens={allergens}
                toggleAllergen={toggleAllergen}
                profileLoading={profileLoading}
                token={token}
                onSubmit={createProfile}
              />
            </section>
          </main>
        )

      default:
        return (
          <main style={pageStyle}>
            <h2>Page not found</h2>
            <button onClick={() => setActivePage('discover')}>Go to Discover</button>
          </main>
        )
    }
  }

  return (
    <MainLayout
      activePage={activePage}
      onNavigate={(page) => {
        setPageError('')
        setActivePage(page)
        if (window.matchMedia('(max-width: 640px)').matches) setSidebarCollapsed(true)
      }}
      collapsed={sidebarCollapsed}
      onToggleSidebar={() => setSidebarCollapsed((value) => !value)}
      theme={theme}
      onToggleTheme={() =>
        setTheme((current) => current === 'dark' ? 'light' : 'dark')
      }
      connected={Boolean(token)}
    >
      {pageError && activePage !== 'cart' && activePage !== 'restaurants' && (
        <p className="error-message" style={{ margin: 20 }}>{pageError}</p>
      )}
      {renderPage()}
      <footer>
        <a className="brand" href="#" onClick={(event) => {
          event.preventDefault()
          setActivePage('discover')
        }}>
          🌿 Twiggy Genie
        </a>
        <p>Your food. Your rules. Your AI.</p>
      </footer>
    </MainLayout>
  )
}

export default App
