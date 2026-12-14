from fastapi import APIRouter, Depends, HTTPException
from db import models, deps
from sqlalchemy.orm import Session, selectinload
from schema import user, product, cart
from api.auth import dependencies
from sqlalchemy import select
from api.routes import products
from decimal import Decimal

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


@router.get("/")
def get_cart(
    db: Session = Depends(deps.get_db),
    current_user: user.User = Depends(dependencies.get_current_user),
):
    user_id = current_user.id

    query = (
        select(cart.CartItem, product.Product)
        .join(
            product.Product,
            cart.CartItem.product_id == product.Product.id,
        )
        .options(selectinload(product.Product.images))
        .where(cart.CartItem.user_id == user_id)
    )
    cart_items = db.execute(query).all()
    print("retrieved cart items are: ", len(cart_items))

    items = []
    total_price = Decimal("0.00")

    for cart_item, cart_product in cart_items:
        subtotal = cart_item.quantity * cart_product.price
        total_price += subtotal

        images = [
            {
                "image_url": products.generate_presigned_url(image.image_key),
                "display_order": image.display_order,
            }
            for image in cart_product.images
        ]

        items.append(
            {
                "product_id": cart_product.id,
                "name": cart_product.name,
                "price": cart_product.price,
                "quantity": cart_item.quantity,
                "images": images,
                "subtotal": subtotal,
            }
        )

    return {
        "items": items,
        "total_price": total_price,
    }


@router.delete("/items/{product_id}")
def remove_cart_item(
    product_id: int,
    db: Session = Depends(deps.get_db),
    current_user: user.User = Depends(dependencies.get_current_user),
):
    user_id = current_user.id

    existing_cart_item = (
        db.query(cart.CartItem)
        .filter(
            cart.CartItem.user_id == user_id,
            cart.CartItem.product_id == product_id,
        )
        .first()
    )

    if not existing_cart_item:
        raise HTTPException(
            status_code=404,
            detail="Cart item not found",
        )

    try:
        db.delete(existing_cart_item)
        db.commit()
    except Exception:
        db.rollback()
        raise

    return {"message": "Cart item removed successfully"}


@router.patch("/items/{product_id}")
def update_cart_item(
    product_id: int,
    item_update: models.CartItemUpdate,
    db: Session = Depends(deps.get_db),
    current_user: user.User = Depends(dependencies.get_current_user),
):
    # Find the cart item belonging to the current user
    existing_cart_item = (
        db.query(cart.CartItem)
        .filter(
            cart.CartItem.user_id == current_user.id,
            cart.CartItem.product_id == product_id,
        )
        .first()
    )

    if not existing_cart_item:
        raise HTTPException(
            status_code=404,
            detail="Cart item not found",
        )

    # Find the product
    existing_product = (
        db.query(product.Product)
        .filter(product.Product.id == product_id)
        .first()
    )

    if not existing_product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    # Check available stock
    if item_update.quantity > existing_product.stock_quantity:
        raise HTTPException(
            status_code=400,
            detail="Requested quantity exceeds available stock",
        )

    try:
        existing_cart_item.quantity = item_update.quantity

        db.commit()
        db.refresh(existing_cart_item)

    except Exception:
        db.rollback()
        raise

    return {
        "message": "Cart quantity updated successfully",
        "product_id": product_id,
        "quantity": existing_cart_item.quantity,
    }
