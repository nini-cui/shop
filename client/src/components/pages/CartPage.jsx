import { useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import "./CartPage.css";

function CartPage() {
  const auth = useAuth();

  const [cartItems, setCartItems] = useState([]);
  const [totalPrice, setTotalPrice] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = auth.user?.access_token;

    if (!token) return;

    async function fetchCart() {
      try {
        const response = await fetch("http://localhost:8000/cart", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to retrieve cart");
        }

        const data = await response.json();

        setCartItems(data.items);
        setTotalPrice(Number(data.total_price));
      } catch (error) {
        console.error("Error fetching cart:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchCart();
  }, [auth.user?.access_token]);

  if (loading) {
    return <p>Loading cart...</p>;
  }

  return (
    <div className="cart-page">
      {cartItems.length === 0 ? (
        <p>Your cart is empty, add some products </p>
      ) : (
        <>
          <div className="cart-items">
            {cartItems.map((item) => (
              <div className="cart-item" key={item.product_id}>
                <div className="cart-item-image">
                  {item.images?.length > 0 ? (
                    <img src={item.images[0].image_url} alt={item.name} />
                  ) : (
                    <p>No image</p>
                  )}
                </div>

                <div className="cart-item-info">
                  <h3>{item.name}</h3>
                  <p>Price: ${Number(item.price).toFixed(2)}</p>
                  <p>Quantity: {item.quantity}</p>
                  <p>Subtotal: ${Number(item.subtotal).toFixed(2)}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="cart-total">
            <h3>Total: ${totalPrice.toFixed(2)}</h3>
          </div>
        </>
      )}
    </div>
  );
}

export default CartPage;
