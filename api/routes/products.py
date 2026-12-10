from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload
from schema import product
from db import deps, models
from sqlalchemy import select
from slugify import slugify
from typing import Annotated
import boto3
from api.auth import dependencies
from api import constants

router = APIRouter(prefix="/products", tags=["Products"])


def generate_presigned_url(image_key: str):
    s3_client = boto3.client("s3")

    return s3_client.generate_presigned_url(
        "get_object",
        Params={
            "Bucket": constants.BUCKET_NAME,
            "Key": image_key,
        },
        ExpiresIn=900,
    )

def check_category_ids(category_ids: list[int], db: Session):
    categories = (
        db.query(product.Category)
        .filter(product.Category.id.in_(category_ids))
        .all()
    )

    found_category_ids = {category.id for category in categories}
    missing_ids = set(category_ids) - found_category_ids

    if missing_ids:
        raise HTTPException(
            status_code=400,
            detail=f"Categories not found: {sorted(missing_ids)}",
        )

    return categories


@router.post(
    "/",
    dependencies=[
        Depends(dependencies.require_roles(constants.SELLER_ROLE, constants.ADMIN_ROLE))
    ],
)
def add_product(
    payload: models.ProductCreate,
    db: Session = Depends(deps.get_db),
):
    # Step 1: Check whether all passed category IDs exist
    check_category_ids(payload.category_ids, db)

    slug = slugify(payload.name)

    try:
        # step 2: insert into product table
        new_product = product.Product(
            name=payload.name,
            slug=slug,
            description=payload.description,
            price=payload.price,
            stock_quantity=payload.stock_quantity,
        )
        db.add(new_product)
        db.flush()
        print("product id is: ", new_product.id)

        for category_id in set(payload.category_ids):
            product_category = product.ProductCategory(
                product_id=new_product.id,
                category_id=category_id,
            )
            db.add(product_category)

        # step 3: insert into product image table
        image_keys = dict.fromkeys(payload.image_keys)
        for idx, image_key in enumerate(image_keys):
            product_image = product.ProductImages(
                product_id=new_product.id, image_key=image_key, display_order=idx
            )
            db.add(product_image)

        db.commit()
        db.refresh(new_product)

        return new_product

    except Exception:
        db.rollback()
        raise


@router.get("/", response_model=models.ProductListResponse)
def list_products(
    filters: Annotated[models.ProductList, Query()],
    db: Session = Depends(deps.get_db),
):
    query = select(product.Product).options(selectinload(product.Product.images))

    if filters.min_price is not None:
        query = query.where(product.Product.price >= filters.min_price)

    if filters.max_price is not None:
        query = query.where(product.Product.price <= filters.max_price)

    if filters.category_id is not None:
        query = query.join(
            product.ProductCategory,
            product.Product.id == product.ProductCategory.product_id,
        ).where(product.ProductCategory.category_id == filters.category_id)

    page_size = filters.page_size
    offset = (filters.page - 1) * page_size

    query = query.offset(offset).limit(page_size + 1)

    products = db.execute(query).scalars().all()

    has_next = len(products) > page_size
    products = products[:page_size]

    for item in products:
        for image in item.images:
            image.image_url = generate_presigned_url(image.image_key)

    return models.ProductListResponse(
        products=products,
        next=has_next,
        previous=filters.page > 1,
    )


@router.get("/{product_id}")
def get_product(product_id: int, db: Session = Depends(deps.get_db)):
    existing_product = db.execute(
        select(product.Product)
        .options(
            selectinload(product.Product.categories),
            selectinload(product.Product.images),
        )
        .where(product.Product.id == product_id)
    ).scalar_one_or_none()

    if existing_product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    print("Product:", existing_product.name)
    print("Categories:", existing_product.categories)
    print("Category IDs:", [
        category.id for category in existing_product.categories
    ])

    return {
        "id": existing_product.id,
        "name": existing_product.name,
        "slug": existing_product.slug,
        "description": existing_product.description,
        "price": existing_product.price,
        "stock_quantity": existing_product.stock_quantity,
        "category_ids": [
            category.id for category in existing_product.categories
        ],
    }


@router.patch(
    "/{product_id}",
    dependencies=[
        Depends(dependencies.require_roles(constants.SELLER_ROLE, constants.ADMIN_ROLE))
    ],
)
def update_product(
    product_id: int,
    product_data: models.ProductUpdate,
    db: Session = Depends(deps.get_db),
):
    # Find product in DB
    existing_product = db.get(product.Product, product_id)

    if not existing_product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    update_data = product_data.model_dump(exclude_unset=True)

    # Extract category IDs
    category_ids = update_data.pop("category_ids", None)

    # Validate required fields
    for field in ("name", "price", "stock_quantity"):
        if field in update_data and update_data[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null",
            )

    try:
        # Update normal product fields
        for field, value in update_data.items():
            setattr(existing_product, field, value)

        # Update categories if provided
        if category_ids is not None:
            categories = check_category_ids(category_ids, db)
            existing_product.categories = categories

        db.commit()
        db.refresh(existing_product)

        return existing_product

    except Exception:
        db.rollback()
        raise
