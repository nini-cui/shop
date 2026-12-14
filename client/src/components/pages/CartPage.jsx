
import { useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import "./CartPage.css";

function CartPage() {
  const auth = useAuth();

  const [cartItems, setCartItems] = useState([]);
  const [totalPrice, setTotalPrice] = useState(0);
  const [loading, setLoading] = useState(true);
  const [removingProductId, setRemovingProductId] = useState(null);
  const [updatingProductId, setUpdatingProductId] = useState(null);

  // Update the quantity of a cart item
  async function updateQuantity(productId, newQuantity) {
    const token = auth.user?.access_token;

    if (!token || newQuantity < 1) return;

    try {
      setUpdatingProductId(productId);

      const response = await fetch(
        `http://localhost:8000/cart/items/${productId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            quantity: newQuantity,
          }),
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }

      // Update the item quantity and subtotal
      const updatedItems = cartItems.map((item) => {
        if (item.product_id === productId) {
          return {
            ...item,
            quantity: newQuantity,
            subtotal: Number(item.price) * newQuantity,
          };
        }

        return item;
      });

      setCartItems(updatedItems);

      // Recalculate the cart total
      let updatedTotal = 0;

      for (const item of updatedItems) {
        updatedTotal += Number(item.subtotal);
      }

      setTotalPrice(updatedTotal);
    } catch (error) {
      console.error("Error updating cart quantity:", error);
    } finally {
      setUpdatingProductId(null);
    }
  }

  // Retrieve cart items
  useEffect(() => {
    const token = auth.user?.access_token;

    if (!token) {
      setLoading(false);
      return;
    }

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

  // Remove an item from the cart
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

      // Remove the item from the UI
      const updatedItems = cartItems.filter(
        (item) => item.product_id !== productId
      );

      setCartItems(updatedItems);

      // Recalculate the total
      let updatedTotal = 0;

      for (const item of updatedItems) {
        updatedTotal += Number(item.subtotal);
      }

      setTotalPrice(updatedTotal);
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
                    <img
                      src={item.images[0].image_url}
                      alt={item.name}
                    />
                  ) : (
                    <p>No image</p>
                  )}
                </div>

                <div className="cart-item-info">
                  <h3>{item.name}</h3>

                  <div className="cart-item-row">
                    <span>Price:</span>
                    <span>${Number(item.price).toFixed(2)}</span>
                  </div>

                  <div className="cart-item-row">
                    <span>Quantity:</span>

                    <div className="cart-quantity">
                      <button
                        onClick={() =>
                          updateQuantity(item.product_id, item.quantity - 1)
                        }
                        disabled={
                          item.quantity <= 1 ||
                          updatingProductId === item.product_id
                        }
                      >
                        -
                      </button>

                      <span>{item.quantity}</span>

                      <button
                        onClick={() =>
                          updateQuantity(item.product_id, item.quantity + 1)
                        }
                        disabled={updatingProductId === item.product_id}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="cart-item-row">
                    <span>Subtotal:</span>
                    <span>${Number(item.subtotal).toFixed(2)}</span>
                  </div>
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
