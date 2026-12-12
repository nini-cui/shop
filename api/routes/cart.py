from fastapi import APIRouter, Depends, HTTPException
from db import models, deps
from sqlalchemy.orm import Session
from schema import user, product, cart
from api.auth import dependencies

router = APIRouter(prefix="/cart", tags=["Cart"])


@router.post("/items")
def add_to_cart(
    payload: models.CartItemCreate,
    db: Session = Depends(deps.get_db),
    current_user: user.User = Depends(dependencies.get_current_user),
):
    payload_product_id = payload.product_id
    payload_quantity = payload.quantity

    # check if product exist
    existing_product = db.get(product.Product, payload_product_id)
    if not existing_product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    # check if the requested quantity > stock
    if payload_quantity > existing_product.stock_quantity:
        raise HTTPException(status_code=400, detail="Not enough stock available")

    # check if user already have this item added to cart
    # true -> increment quantity
    # false -> insert data into cartItem table
    existing_cart_item = (
        db.query(cart.CartItem)
        .filter(
            cart.CartItem.user_id == current_user.id,
            cart.CartItem.product_id == payload_product_id,
        )
        .first()
    )

    try:
        if existing_cart_item:
            new_quantity = existing_cart_item.quantity + payload_quantity

            if new_quantity > existing_product.stock_quantity:
                raise HTTPException(
                    status_code=400,
                    detail="Not enough stock available",
                )

            existing_cart_item.quantity = new_quantity
        else:
            new_cart_item = cart.CartItem(
                user_id=current_user.id,
                product_id=payload_product_id,
                quantity=payload_quantity,
            )

            db.add(new_cart_item)

        # submit to DB
        db.commit()
    except Exception:
        db.rollback()
        raise

    return {"message": "Product added to cart successfully"}
