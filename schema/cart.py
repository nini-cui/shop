from schema.base import Base
from sqlalchemy import (
    Column,
    Integer,
    ForeignKey,
    Identity,
    CheckConstraint,
    UniqueConstraint,
)


class CartItem(Base):
    __tablename__ = "cart_item"

    id = Column(Integer, Identity(), primary_key=True, nullable=False)

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    product_id = Column(
        Integer,
        ForeignKey("product.id", ondelete="CASCADE"),
        nullable=False,
    )

    quantity = Column(Integer, nullable=False)

    __table_args__ = (
        UniqueConstraint("user_id", "product_id"),
        CheckConstraint("quantity > 0"),
    )
