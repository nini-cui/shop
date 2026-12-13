
import { useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import "./CartPage.css";

function CartPage() {
  const auth = useAuth();

  const [cartItems, setCartItems] = useState([]);
  const [totalPrice, setTotalPrice] = useState(0);
  const [loading, setLoading] = useState(true);
  const [removingProductId, setRemovingProductId] = useState(null);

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

  async function removeCartItem(productId) {
    const token = auth.user?.access_token;

    if (!token) return;

    try {
      setRemovingProductId(productId);

      const response = await fetch(
        `http://localhost:8000/cart/items/${productId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to remove item from cart");
      }

      // Update the UI after successful deletion
      const updatedItems = cartItems.filter(
        (item) => item.product_id !== productId
      );

      setCartItems(updatedItems);

      // Recalculate the total using the remaining items
      const updatedTotal = updatedItems.reduce(
        (total, item) => total + Number(item.subtotal),
        0
      );

      setTotalPrice(Number(updatedTotal.toFixed(2)));

    } catch (error) {
      console.error("Error removing cart item:", error);
    } finally {
      setRemovingProductId(null);
    }
  }

  if (loading) {
    return <p>Loading cart...</p>;
  }

  return (
    <div className="cart-page">
      {cartItems.length === 0 ? (
        <p>Your cart is empty, add some products.</p>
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

                <button
                    className="remove-cart-btn"
                    onClick={() => removeCartItem(item.product_id)}
                    disabled={removingProductId === item.product_id}
                  >
                    {removingProductId === item.product_id
                      ? "Removing..."
                      : "Remove"}
                  </button>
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
